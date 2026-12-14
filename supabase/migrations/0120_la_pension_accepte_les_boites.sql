-- ════════════════════════════════════════════════════════════════════
--  0120 · La pension accepte les boîtes, et rend sa place
--
--  « Il faudrait pouvoir mettre les pokémons que l'on veut en pension,
--  que ça vienne de l'équipe ou des boîtes » — 14 décembre, et c'est
--  la suite directe du 7 : « j'aime pas l'idée que pendant un certain
--  temps, on ne puisse pas jouer un pokémon de son équipe. »
--
--  ── LE REFUS N'ÉTAIT PAS UNE RÈGLE DE JEU ───────────────────────────
--
--  `confier_un_pokemon` rendait `PAS_EN_EQUIPE`. Ce n'était pas une
--  décision : c'était la trace du formulaire. Le sujet disait
--  « remplacez 1 par la case de votre équipe, de 1 à 6 », et une case
--  de boîte n'a pas de numéro d'équipe — le refus protégeait la
--  fonction d'un appel qu'elle ne savait pas lire.
--
--  La planche qui remplace ce formulaire désigne un POKÉMON. La
--  fonction sait déjà prendre un `pokemonId` depuis la 0108 ;
--  seule la contrainte restait.
--
--  ── ET IL RETROUVE SA PLACE ─────────────────────────────────────────
--
--  La 0065 rendait le Pokémon TOUJOURS en boîte, position nulle, et
--  son commentaire disait pourquoi : « la 0035 avait trouvé que
--  `rendre_pension` remettait un Pokémon à une place désormais prise ».
--
--  LA LEÇON N'ÉTAIT PAS « NE JAMAIS LE REMETTRE OÙ IL ÉTAIT » — elle
--  était « ne pas le remettre sans regarder ». On regarde, et on ne le
--  remet que si la case est encore libre. Trois nouvelles colonnes
--  portent d'où il vient ; un séjour ouvert avant cette migration ne
--  les a pas, et retombe sur l'ancien comportement.
--
--  PAS DE BOUSCULADE. `ranger()` échange deux Pokémon parce que le
--  joueur l'a demandé en déposant l'un sur l'autre. Ici personne n'a
--  rien demandé : si la case est prise, le revenant va en boîte.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · d'où il vient ───────────────────────────────────────────────

alter table pension add column if not exists venait_de text
  check (venait_de in ('equipe', 'boite'));
alter table pension add column if not exists venait_boite smallint;
alter table pension add column if not exists venait_position smallint;

comment on column pension.venait_de is
  'L''emplacement d''où le Pokémon a été confié (0120). Nul pour les '
  'séjours ouverts avant : ceux-là reviennent en boîte, comme avant.';
comment on column pension.venait_position is
  'Sa case au moment du dépôt. `rendre_pension` l''y remet SI elle est '
  'encore libre — et seulement si (0120).';

-- ── 2 · confier, depuis l'équipe ou la boîte ────────────────────────
create or replace function confier_un_pokemon(p jsonb)
returns jsonb as $$
declare
  v_sujet    integer := (p->>'sujetId')::integer;
  v_message  bigint  := (p->>'messageId')::bigint;
  v_joueur   uuid    := nullif(p->>'joueurId', '')::uuid;
  v_pokemon  uuid    := nullif(p->>'pokemonId', '')::uuid;
  v_position integer := nullif(p->>'position', '')::integer;
  v_g        pension_gerance%rowtype;
  v_pk       pokemon%rowtype;
  v_deja     pension%rowtype;
  v_id       uuid;
  v_nb       integer;
begin
  if v_sujet is null or v_message is null or v_joueur is null then
    raise exception 'confier_un_pokemon : paramètres manquants dans %', p::text;
  end if;

  select * into v_deja from pension where message_id = v_message;
  if found then
    return jsonb_build_object(
      'confie', false, 'raison', 'DEJA_LU', 'pensionId', v_deja.id
    );
  end if;

  --  ── LA CASE D'ÉQUIPE, SI C'EST PAR LÀ QU'ON ARRIVE ───────────────
  --
  --  L'IDENTIFIANT PASSE DEVANT : les contrats de la 0065 l'utilisent,
  --  et un appel qui porte les deux doit se comporter comme avant.
  if v_pokemon is null then
    if v_position is null then
      raise exception 'confier_un_pokemon : ni pokemonId ni position dans %', p::text;
    end if;
    select id into v_pokemon from pokemon
     where joueur_id = v_joueur and emplacement = 'equipe' and position = v_position;
    if v_pokemon is null then
      return jsonb_build_object(
        'confie', false, 'raison', 'CASE_VIDE', 'position', v_position);
    end if;
  end if;

  select * into v_g from pension_gerance
   where sujet_id = v_sujet and fermee_le is null;
  if not found then
    return jsonb_build_object('confie', false, 'raison', 'PAS_DE_PENSION_ICI');
  end if;

  --  ON NE DÉPOSE PAS CHEZ SOI. Un gérant qui se confie ses propres
  --  Pokémon se paierait lui-même et gagnerait des niveaux gratuits : la
  --  base le refuse, parce que c'est une règle du jeu et pas un détail
  --  d'affichage. Chez Aulne la question ne se pose pas — personne n'est
  --  Aulne.
  if v_g.gerant_id is not null and v_g.gerant_id = v_joueur then
    return jsonb_build_object('confie', false, 'raison', 'C_EST_LA_TIENNE');
  end if;

  select * into v_pk from pokemon
   where id = v_pokemon and joueur_id = v_joueur for update;
  if not found then
    return jsonb_build_object('confie', false, 'raison', 'PAS_LE_TIEN');
  end if;
  --  ── L'ÉQUIPE OU LA BOÎTE, DEPUIS LA 0120 ────────────────────────
  --
  --  « J'aime pas l'idée que pendant un certain temps, on ne puisse pas
  --  jouer un pokémon de son équipe. Il faut pouvoir déposer un pokémon
  --  de sa boîte ou de son équipe » — 7 décembre, puis « il faudrait
  --  pouvoir mettre les pokémons que l'on veut en pension, que ça
  --  vienne de l'équipe ou des boîtes » — 14 décembre.
  --
  --  CE REFUS N'ÉTAIT PAS UNE RÈGLE DE JEU, c'était la trace du
  --  formulaire : le bloc d'action désignait une CASE D'ÉQUIPE, de 1 à
  --  6, et une case de boîte n'a pas de numéro d'équipe. La planche de
  --  la 0120 désigne un pokémon ; la contrainte tombe avec elle.
  --
  --  LA PENSION RESTE UN REFUS : on ne redépose pas ce qui est déjà
  --  déposé, et c'est le contrôle juste en dessous.
  if v_pk.emplacement = 'pension' then
    return jsonb_build_object('confie', false, 'raison', 'DEJA_EN_PENSION');
  end if;

  --  ── NI AU COMBAT, NI DÉJÀ EN PENSION ─────────────────────────────
  --
  --  Au combat : ses PV et son espèce sont relus à chaque frappe, et le
  --  sortir du jeu en pleine partie laisserait un combat sans
  --  combattant. Même refus que pour l'évolution (0063).
  if exists (
    select 1 from combat
     where etat = 'ouvert'
       and (pokemon_id = v_pokemon or adverse_pokemon_id = v_pokemon)
  ) then
    return jsonb_build_object('confie', false, 'raison', 'EN_COMBAT');
  end if;
  if exists (
    select 1 from pension where pokemon_id = v_pokemon and recupere_le is null
  ) then
    return jsonb_build_object('confie', false, 'raison', 'DEJA_EN_PENSION');
  end if;

  --  DEUX AU MAXIMUM, TOUTES PENSIONS CONFONDUES — publique et privées.
  --  Le déclencheur de la 0002 le tient déjà ; on le dit ici pour que le
  --  joueur lise « tu en as déjà deux » au lieu d'une exception.
  select count(*) into v_nb from pension
   where joueur_id = v_joueur and recupere_le is null;
  if v_nb >= 2 then
    return jsonb_build_object('confie', false, 'raison', 'PENSION_PLEINE', 'combien', v_nb);
  end if;

  insert into pension (
    joueur_id, gerant_id, pokemon_id, niveau_au_depot, tarif,
    sujet_id, message_id,
    --  ── D'OÙ IL VIENT, POUR POUVOIR L'Y REMETTRE (0120) ────────────
    --
    --  La 0065 le rendait TOUJOURS en boîte, sans position, et son
    --  commentaire dit pourquoi : « la 0035 avait trouvé que
    --  `rendre_pension` remettait un Pokémon à une place désormais
    --  prise ». La leçon n'était pas « ne jamais le remettre où il
    --  était » — c'était « ne pas le remettre sans regarder ».
    venait_de, venait_boite, venait_position,
    --  ── CHEZ AULNE, ACCEPTÉ TOUT DE SUITE ──────────────────────────
    --
    --  « On dépose, on repart, personne à attendre. » L'horloge part
    --  donc immédiatement, et il n'y a pas de `prendre` à écrire.
    accepte_le
  ) values (
    v_joueur, v_g.gerant_id, v_pokemon, v_pk.niveau, v_g.tarif,
    v_sujet, v_message,
    v_pk.emplacement, v_pk.boite_no, v_pk.position,
    case when v_g.gerant_id is null then now() else null end
  ) returning id into v_id;

  --  IL SORT DU JEU PENDANT LE SÉJOUR. `emplacement = 'pension'` est
  --  une valeur permise depuis la 0001 et que personne n'écrivait
  --  jamais ; la voici écrite. Sa position se libère — l'équipe a six
  --  cases, et en garder une pour un absent serait la perdre.
  update pokemon set emplacement = 'pension', position = null
   where id = v_pokemon;

  return jsonb_build_object(
    'confie', true, 'pensionId', v_id,
    'tarif', v_g.tarif,
    'publique', v_g.gerant_id is null,
    'accepte', v_g.gerant_id is null,
    'joursParNiveau', pension_jours_par_niveau(v_g.gerant_id),
    'surnom', v_pk.surnom, 'especeId', v_pk.espece_id, 'niveau', v_pk.niveau
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function confier_un_pokemon(jsonb) from public, anon, authenticated;
grant execute on function confier_un_pokemon(jsonb) to service_role;

comment on function confier_un_pokemon(jsonb) is
  'Confie un Pokémon à la pension du sujet. Depuis l''ÉQUIPE OU UNE '
  'BOÎTE (0120) ; refuse s''il est au combat, déjà en pension, ou si '
  'le joueur en a déjà deux. Retient d''où il vient pour l''y remettre.';

-- ── 3 · rendre, à sa place si elle est libre ────────────────────────
--
--  CETTE FONCTION EST REPRISE DE LA 0108, PAS DE LA 0065. La 0065 l'a
--  écrite ; la 0108 l'a réécrite pour qu'elle sache résoudre le dépôt
--  depuis le sujet seul, quand le marqueur `reprendre` n'avait pas
--  d'argument. Repartir de la 0065 aurait effacé cette résolution —
--  et deux essais de contrat l'ont dit tout de suite, ce qui est
--  exactement leur travail.
create or replace function rendre_pension(p jsonb)
returns jsonb as $$
declare
  v_pension uuid   := nullif(p->>'pensionId', '')::uuid;
  v_joueur  uuid   := nullif(p->>'joueurId', '')::uuid;
  v_sujet   integer := nullif(p->>'sujetId', '')::integer;
  v_message bigint := (p->>'messageId')::bigint;
  v_d       pension%rowtype;
  v_jours   integer;
  v_pas     integer;
  v_gagnes  smallint;
  v_solde   integer;
  v_niveau  smallint;
  --  Sa case d'origine est-elle encore libre ? Voir plus bas (0120).
  v_libre   boolean;
begin
  --  ── LE DÉPÔT SE RÉSOUT, OU SE NOMME ──────────────────────────────
  --
  --  L'IDENTIFIANT PASSE DEVANT, comme pour `confier` : les contrats de
  --  la 0065 le donnent, et ils doivent se comporter comme avant.
  if v_pension is null then
    if v_sujet is null or v_joueur is null then
      raise exception 'rendre_pension : ni pensionId ni (sujetId, joueurId) dans %', p::text;
    end if;
    v_pension := pension_a_reprendre(p);
    if v_pension is null then
      --  RIEN À REPRENDRE ICI, et c'est un cas du jeu : le joueur a
      --  peut-être déjà repris, ou son dépôt attend encore chez un
      --  gérant qui ne l'a pas pris.
      return jsonb_build_object('rendu', false, 'raison', 'RIEN_EN_PENSION_ICI');
    end if;
  end if;

  select * into v_d from pension where id = v_pension and recupere_le is null for update;
  if not found then
    return jsonb_build_object('rendu', false, 'raison', 'DEJA_RENDU');
  end if;
  if v_joueur is not null and v_d.joueur_id <> v_joueur then
    return jsonb_build_object('rendu', false, 'raison', 'PAS_LE_TIEN');
  end if;
  --  PAS ENCORE PRIS : il attend à la porte du gérant. Le rendre
  --  maintenant serait le rendre sans séjour — et sans rien à payer,
  --  ce qui est juste, mais le joueur doit savoir pourquoi il ne gagne
  --  rien.
  if v_d.accepte_le is null then
    return jsonb_build_object('rendu', false, 'raison', 'PAS_ENCORE_PRIS');
  end if;

  --  ── L'ARITHMÉTIQUE DE LA 0002, AVEC LE RYTHME DE LA PENSION ───────
  v_pas   := pension_jours_par_niveau(v_d.gerant_id);
  v_jours := greatest(0, (now()::date - v_d.accepte_le::date));
  v_gagnes := least(pension_plafond(), (v_jours / v_pas))::smallint;

  --  ── ON PAIE CE QU'ON A OBTENU, ET SEULEMENT SI ON A OBTENU ────────
  --
  --  Zéro niveau, zéro pokédollar. Un séjour de trois jours chez un
  --  gérant à sept jours par niveau n'a rien donné : le faire payer
  --  serait faire payer l'attente, et l'annexe V1 dit l'inverse —
  --  « régler ainsi la somme demandée » vient APRÈS « lorsque les
  --  niveaux sont atteints ».
  if v_gagnes > 0 then
    select pokedollars into v_solde from joueur where id = v_d.joueur_id for update;
    if v_solde < v_d.tarif then
      --  UN REFUS, PAS UNE LEVÉE : le Pokémon reste en pension, et le
      --  joueur reviendra avec l'argent. Un `raise` annulerait la
      --  transaction et donc la trace du refus — la forme de
      --  `boutique_servir` (0011).
      return jsonb_build_object(
        'rendu', false, 'raison', 'ARGENT_INSUFFISANT',
        'tarif', v_d.tarif, 'solde', v_solde, 'niveaux', v_gagnes
      );
    end if;
    update joueur set pokedollars = pokedollars - v_d.tarif where id = v_d.joueur_id;
    --  LE GÉRANT TOUCHE. Chez Aulne, `gerant_id` est nul et l'argent
    --  disparaît : il n'a pas de porte-monnaie, et lui en inventer un
    --  ferait une ligne de joueur qui n'est pas un joueur.
    if v_d.gerant_id is not null then
      update joueur set pokedollars = pokedollars + v_d.tarif where id = v_d.gerant_id;
    end if;
  end if;

  --  ── LE POKÉMON REVIENT D'OÙ IL VENAIT, SI LA PLACE EST LIBRE ──────
  --
  --  La 0065 le rendait TOUJOURS en boîte, et elle avait raison de s'en
  --  méfier : « la 0035 avait trouvé que `rendre_pension` remettait un
  --  Pokémon à une place désormais prise ». La leçon n'était pas « ne
  --  jamais le remettre où il était » — c'était « ne pas le remettre
  --  SANS REGARDER ». On regarde.
  --
  --  TROIS CAS, ET UN SEUL EST NOUVEAU :
  --
  --  1. sa case d'origine est encore libre → il la retrouve ;
  --  2. elle est prise, ou on ne sait pas d'où il venait (un séjour
  --     ouvert avant la 0120) → en boîte, sans position, comme avant ;
  --  3. il venait de l'équipe et quelqu'un s'y est installé → en boîte
  --     aussi. Pas de bousculade : `ranger()` échange parce que le
  --     joueur l'a demandé, ici personne n'a rien demandé.
  select not exists (
    select 1 from pokemon
     where joueur_id = v_d.joueur_id
       and id <> v_d.pokemon_id
       and emplacement = v_d.venait_de
       and position = v_d.venait_position
       and (v_d.venait_de <> 'boite' or boite_no = v_d.venait_boite)
  ) and v_d.venait_position is not null
    and v_d.venait_de in ('equipe', 'boite')
    into v_libre;

  update pokemon
     set niveau = least(100, niveau + v_gagnes),
         xp = greatest(xp, seuil(least(100, niveau + v_gagnes)::smallint)),
         emplacement = case when v_libre then v_d.venait_de else 'boite' end,
         boite_no = case
           when v_libre and v_d.venait_de = 'boite' then v_d.venait_boite
           else boite_no
         end,
         position = case when v_libre then v_d.venait_position else null end
   where id = v_d.pokemon_id
  returning niveau into v_niveau;

  update pension
     set recupere_le = now(),
         niveaux_gagnes = v_gagnes,
         paye = case when v_gagnes > 0 then v_d.tarif else 0 end,
         rendu_par = v_message
   where id = v_pension;

  return jsonb_build_object(
    'rendu', true, 'pensionId', v_pension,
    'niveaux', v_gagnes, 'jours', v_jours, 'joursParNiveau', v_pas,
    'paye', case when v_gagnes > 0 then v_d.tarif else 0 end,
    'niveau', v_niveau,
    'publique', v_d.gerant_id is null,
    'gerant', (select pseudo from joueur where id = v_d.gerant_id),
    'surnom', (select surnom from pokemon where id = v_d.pokemon_id),
    'especeId', (select espece_id from pokemon where id = v_d.pokemon_id),
    --  OÙ IL ATTERRIT (0120), pour que le message du Maître du Jeu le
    --  dise : « il a retrouvé sa place dans ton équipe » n'est pas
    --  « il t'attend dans ta boîte ».
    'ou', case when v_libre then v_d.venait_de else 'boite' end,
    'place', case when v_libre then v_d.venait_position else null end
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function rendre_pension(jsonb) from public, anon, authenticated;
grant execute on function rendre_pension(jsonb) to service_role;

comment on function rendre_pension(jsonb) is
  'Rend un Pokémon de pension : compte les niveaux au rythme de la '
  'pension, débite le tarif et le verse au gérant, et le remet À SA '
  'PLACE D''ORIGINE si elle est encore libre, en boîte sinon (0120). '
  'Zéro niveau, zéro pokédollar. Refuse en valeur de retour si '
  'l''argent manque : le Pokémon reste, et le joueur revient.';

notify pgrst, 'reload schema';

-- ── 4 · ce que la planche a besoin de savoir ────────────────────────
--
--  « Du coup, pas de formulaire. » — 14 décembre.
--
--  Le sujet demandait « remplacez 1 par la case de votre équipe ».
--  Pour qu'une planche remplace ce numéro, il lui faut la liste des
--  Pokémon qu'on peut confier — et elle n'existait nulle part :
--  `mon_sujet` rend l'équipe, pas les boîtes.
--
--  ── POURQUOI PAS DANS `mon_sujet` ───────────────────────────────────
--
--  Parce qu'il est appelé sur TOUS les sujets du forum, et que les
--  boîtes n'intéressent que celui-ci. Lui ajouter quinze boîtes de
--  Pokémon ferait grossir chaque chargement de chaque RP pour une page
--  qui en a besoin. Une lecture dédiée, appelée là où elle sert.
--
--  ── ELLE REND AUSSI LES SÉJOURS EN COURS ────────────────────────────
--
--  « Quand on a mis un pokémon en pension, avoir un bouton pour le
--  faire sortir. » Un bouton par séjour, et il doit nommer le Pokémon
--  et dire le tarif : les deux sont ici, dans le même appel. Deux
--  requêtes pour une page qui montre une liste et ses boutons seraient
--  deux occasions de les voir se contredire.
--
--  ── CE QU'ELLE NE REND PAS ──────────────────────────────────────────
--
--  Rien des autres joueurs, et rien que le joueur ne voie déjà dans
--  son carnet. `joueur_courant()` décide de qui on parle ; un appel
--  sans laissez-passer rend des listes vides, pas une erreur.

create or replace function ma_pension(p jsonb)
returns jsonb as $$
declare
  v_sujet integer := (p->>'sujetId')::integer;
  v_moi   uuid    := joueur_courant();
  v_g     pension_gerance%rowtype;
  v_pas   integer;
begin
  if v_moi is null then
    return jsonb_build_object('aConfier', '[]'::jsonb, 'sejours', '[]'::jsonb);
  end if;

  select * into v_g from pension_gerance
   where sujet_id = v_sujet and fermee_le is null;
  v_pas := pension_jours_par_niveau(v_g.gerant_id);

  return jsonb_build_object(
    --  ── CE QU'ON PEUT CONFIER ─────────────────────────────────────
    --
    --  L'ÉQUIPE ET LES BOÎTES ENSEMBLE, dans une seule liste : c'est
    --  une planche de Pokémon, pas deux. `ou` dit d'où il vient pour
    --  que la planche puisse le ranger sous le bon titre.
    --
    --  CE QUI NE PEUT PAS PARTIR EST QUAND MÊME RENDU, avec sa raison.
    --  Un Pokémon qui disparaît de la liste fait chercher ; un Pokémon
    --  grisé qui dit « il est au combat » répond tout de suite.
    'aConfier', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',        k.id,
        'especeId',  k.espece_id,
        'surnom',    k.surnom,
        'niveau',    k.niveau,
        'ou',        k.emplacement,
        'boite',     case when k.emplacement = 'boite' then k.boite_no else 0 end,
        'place',     k.position,
        'empeche',   case
          when exists (select 1 from combat
                        where etat = 'ouvert'
                          and (pokemon_id = k.id or adverse_pokemon_id = k.id))
            then 'EN_COMBAT'
          else null
        end
      ) order by
        --  L'ÉQUIPE D'ABORD, puis les boîtes dans l'ordre : c'est
        --  celui du carnet, et un joueur ne doit pas apprendre deux
        --  rangements pour les mêmes Pokémon.
        case when k.emplacement = 'equipe' then 0 else 1 end,
        k.boite_no, k.position, k.id)
      from pokemon k
      where k.joueur_id = v_moi
        and k.emplacement in ('equipe', 'boite')
    ), '[]'::jsonb),

    --  ── LES SÉJOURS EN COURS, ICI OU AILLEURS ─────────────────────
    --
    --  TOUS, pas seulement ceux de ce sujet : le plafond de deux se
    --  compte toutes pensions confondues, et un joueur qui ne voit pas
    --  son dépôt chez un autre gérant ne comprend pas pourquoi on lui
    --  refuse le troisième.
    --
    --  `reprenableIci` DIT LESQUELS CE SUJET PEUT RENDRE. On reprend
    --  son Pokémon là où on l'a laissé.
    'sejours', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pensionId',  d.id,
        'pokemonId',  d.pokemon_id,
        'especeId',   k.espece_id,
        'surnom',     k.surnom,
        'niveau',     k.niveau,
        'tarif',      d.tarif,
        'publique',   d.gerant_id is null,
        'gerant',     (select pseudo from joueur where id = d.gerant_id),
        'accepte',    d.accepte_le is not null,
        --  LES JOURS ET LES NIVEAUX, exactement comme `rendre_pension`
        --  les comptera. Deux arithmétiques pour le même chiffre
        --  finiraient par donner deux chiffres.
        'jours',      case when d.accepte_le is null then 0
                      else greatest(0, (now()::date - d.accepte_le::date)) end,
        'niveaux',    case when d.accepte_le is null then 0
                      else least(pension_plafond(),
                        greatest(0, (now()::date - d.accepte_le::date))
                        / pension_jours_par_niveau(d.gerant_id)) end,
        'reprenableIci', d.sujet_id = v_sujet
      ) order by d.depose_le)
      from pension d
      join pokemon k on k.id = d.pokemon_id
      where d.joueur_id = v_moi and d.recupere_le is null
    ), '[]'::jsonb),

    --  LE RYTHME DE CETTE PENSION, pour que la planche puisse dire
    --  « un niveau tous les dix jours » sans le recopier du texte.
    'joursParNiveau', v_pas,
    'tarif', v_g.tarif,
    'plafond', pension_plafond()
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function ma_pension(jsonb) from public;
grant execute on function ma_pension(jsonb) to anon, authenticated;

comment on function ma_pension(jsonb) is
  'Ce que la planche de dépôt a besoin de savoir : les Pokémon qu''on '
  'peut confier (équipe ET boîtes depuis la 0120), les séjours en '
  'cours avec leurs jours et leurs niveaux, et le rythme de la '
  'pension. Rien des autres joueurs ; sans laissez-passer, des listes '
  'vides.';

notify pgrst, 'reload schema';
