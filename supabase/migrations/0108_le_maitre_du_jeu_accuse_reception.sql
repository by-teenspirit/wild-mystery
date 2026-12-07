-- ════════════════════════════════════════════════════════════════════
--  0108 — le Maître du Jeu accuse réception à la pension
--
--  « Le Maître du Jeu doit passer dans la Pension d'Aulne juste après
--  le message d'un joueur simplement pour l'informer que sa demande a
--  bien été prise en compte. Mais la pension l'accepte toute seule. »
--  — Callista, 7 décembre 2026.
--
--  ── CE QUI MANQUAIT, ET CE N'ÉTAIT PAS LE MESSAGE ───────────────────
--
--  La pension marche en base depuis la 0065 : `confier_un_pokemon`,
--  `prendre_en_pension`, `rendre_pension` existent, sont testées, et
--  rendent des verdicts complets. Les verbes `gerer`, `confier`,
--  `prendre` et `reprendre` sont lus par `src/domaine/action.ts` depuis
--  le 23 novembre.
--
--  ET PERSONNE NE LES APPELAIT. Relevé le 7 décembre : aucune ligne de
--  TypeScript du dépôt n'appelle `confier_un_pokemon`. Un joueur qui
--  postait son bloc dans t1028 ne voyait donc rien se passer — ni
--  dépôt, ni refus, ni réponse. La demande d'aujourd'hui porte sur le
--  message du Maître du Jeu ; ce qui manquait, c'était toute la chaîne.
--
--  ── DEUX COMMODITÉS QUE LES BLOCS IMPOSENT ──────────────────────────
--
--  Les fonctions de la 0065 ont été écrites avant les blocs d'action,
--  et elles demandent ce qu'un bloc ne porte pas :
--
--  · `confier_un_pokemon` veut un `pokemonId`. Le bloc porte une
--    POSITION, de 1 à 6 : « c'est la case que le joueur a cliquée ».
--    Résoudre la case en identifiant côté relève demanderait un
--    aller-retour de plus et une lecture d'équipe que la base fait
--    déjà. Elle accepte donc les deux.
--  · `rendre_pension` veut un `pensionId`. Le bloc `reprendre` n'a
--    aucun argument — « la base prend le plus ancien dépôt en
--    attente ». Elle le résout donc depuis le sujet et le joueur.
--
--  AUCUNE DES DEUX NE CHANGE UN COMPORTEMENT EXISTANT : les anciens
--  paramètres passent devant, et les contrats de la 0065 les
--  utilisent.
--
--  ── POURQUOI UNE FILE, ET PAS UN MESSAGE POSTÉ SUR PLACE ────────────
--
--  La même raison que la fouille (0095) et le laboratoire (0017) :
--  INSCRIRE LE DÉPÔT EST LE POINT DE NON-RETOUR, poster est une tâche
--  qu'on repasse. Un joueur dont le message ne part pas garde son
--  dépôt — il est en base — et le Maître du Jeu passe au tour suivant.
--
--  LA CLÉ EST LE MESSAGE DU JOUEUR, et elle est unique : la relève
--  relit un sujet chaque fois qu'un incident l'empêche d'avancer son
--  curseur, et un sujet relu ne doit pas donner deux accusés.
--
--  ── LA CHARGE SE CALCULE EN BASE, PAS À L'APPEL ─────────────────────
--
--  `pension_dire` lit la ligne de pension et compose elle-même ce que
--  le message dira. C'est ce qui rend l'accusé rattrapable : quand
--  `confier_un_pokemon` répond `DEJA_LU` — le cas normal d'un sujet
--  relu —, il ne rend que le `pensionId`, pas le surnom ni le tarif. La
--  relève peut quand même demander l'accusé, et il sera complet.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · CE QUI RESTE À DIRE ──────────────────────────────────────────

create table if not exists pension_annonce (
  id         uuid primary key default gen_random_uuid(),
  --  LE MESSAGE DU JOUEUR, et la clé de l'idempotence.
  message_id bigint not null unique,
  sujet_id   integer not null,
  joueur_id  uuid    not null references joueur (id) on delete cascade,
  --  LE DÉPÔT CONCERNÉ. Nul pour une pension qu'on ouvre : il n'y a pas
  --  encore de Pokémon dedans.
  pension_id uuid references pension (id) on delete cascade,
  --  CE QU'ON ANNONCE. Quatre gestes, les quatre verbes de la pension.
  quoi       text not null
             check (quoi in ('confie', 'pris', 'rendu', 'ouverte')),
  --  CE QUE LE MESSAGE DIRA, composé par `pension_dire`. En jsonb parce
  --  que les quatre gestes ne disent pas les mêmes choses : un dépôt
  --  dit un rythme, une reprise dit des niveaux et une somme.
  charge     jsonb not null default '{}'::jsonb,
  dit_le     timestamptz not null default now(),
  --  LES QUATRE COLONNES DE PUBLICATION, comme `fouille` (0095).
  poste_le         timestamptz,
  poste_message_id bigint,
  essais           integer not null default 0,
  derniere_erreur  text
);

create index if not exists pension_annonce_a_poster_idx
  on pension_annonce (dit_le) where poste_le is null;

comment on table pension_annonce is
  'Ce que le Maître du Jeu doit dire à la pension, et le message qui '
  'l''a dit. « Juste après le message d''un joueur simplement pour '
  'l''informer que sa demande a bien été prise en compte » — 7 déc. '
  '2026. La pension, elle, accepte toute seule (0108).';

--  PERSONNE D'AUTRE QUE LA RELÈVE. Le joueur lit le MESSAGE dans son
--  sujet, et son séjour dans son carnet : il n'a rien à lire ici.
alter table pension_annonce enable row level security;
revoke all on pension_annonce from anon, authenticated;
grant select, insert, update on table pension_annonce to service_role;

-- ── 2 · DIRE, ET NE LE DIRE QU'UNE FOIS ──────────────────────────────

create or replace function pension_dire(p jsonb)
returns jsonb as $$
declare
  v_message bigint := (p->>'messageId')::bigint;
  v_sujet   integer := (p->>'sujetId')::integer;
  v_joueur  uuid    := nullif(p->>'joueurId', '')::uuid;
  v_quoi    text    := p->>'quoi';
  v_pension uuid    := nullif(p->>'pensionId', '')::uuid;
  v_d       pension%rowtype;
  v_charge  jsonb;
  v_id      uuid;
begin
  if v_message is null or v_sujet is null or v_joueur is null or v_quoi is null then
    raise exception 'pension_dire : paramètres manquants dans %', p::text;
  end if;

  --  DÉJÀ DIT ? On rend la ligne existante. Un sujet relu ne donne pas
  --  deux accusés, et l'appelant n'a pas à savoir s'il est le premier.
  select id into v_id from pension_annonce where message_id = v_message;
  if found then
    return jsonb_build_object('dit', true, 'annonceId', v_id, 'deja', true);
  end if;

  if v_quoi = 'ouverte' then
    --  UNE PENSION QU'ON OUVRE N'A PAS DE PENSIONNAIRE. Ce qu'on dit,
    --  c'est le tarif et le rythme — les deux chiffres qu'un joueur
    --  vient lire avant de déposer chez quelqu'un.
    select jsonb_build_object(
             'tarif', g.tarif,
             'joursParNiveau', pension_jours_par_niveau(g.gerant_id),
             'plafond', pension_plafond(),
             'gerant', (select pseudo from joueur where id = g.gerant_id))
      into v_charge
      from pension_gerance g
     where g.sujet_id = v_sujet and g.fermee_le is null;
    if v_charge is null then
      raise exception 'pension_dire : aucune pension ouverte sur le sujet %', v_sujet;
    end if;
  else
    if v_pension is null then
      raise exception 'pension_dire : pensionId manquant pour « % »', v_quoi;
    end if;
    select * into v_d from pension where id = v_pension;
    if not found then
      raise exception 'pension_dire : dépôt % introuvable', v_pension;
    end if;
    --  TOUT CE QUE LE MESSAGE DIRA, lu ici et gardé : le surnom peut
    --  changer, le tarif de la pension peut changer, et un accusé doit
    --  dire ce qui était vrai au moment du geste.
    select jsonb_build_object(
             'pokemon', coalesce(k.surnom, e.nom_fr),
             'espece', e.nom_fr,
             'especeId', e.id,
             'niveau', k.niveau,
             'tarif', v_d.tarif,
             'joursParNiveau', pension_jours_par_niveau(v_d.gerant_id),
             'plafond', pension_plafond(),
             'publique', v_d.gerant_id is null,
             'gerant', (select pseudo from joueur where id = v_d.gerant_id),
             --  POUR UNE REPRISE SEULEMENT, et déjà calculés par
             --  `rendre_pension` : on ne recompte pas, on relit.
             'niveaux', v_d.niveaux_gagnes,
             'paye', v_d.paye,
             'jours', case
                        when v_d.accepte_le is null then null
                        else greatest(
                          0,
                          coalesce(v_d.recupere_le, now())::date - v_d.accepte_le::date)
                      end)
      into v_charge
      from pokemon k
      join espece e on e.id = k.espece_id
     where k.id = v_d.pokemon_id;
  end if;

  insert into pension_annonce (message_id, sujet_id, joueur_id, pension_id, quoi, charge)
  values (v_message, v_sujet, v_joueur, v_pension, v_quoi, v_charge)
  returning id into v_id;

  return jsonb_build_object('dit', true, 'annonceId', v_id, 'deja', false);
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function pension_dire(jsonb) from public, anon, authenticated;
grant execute on function pension_dire(jsonb) to service_role;

-- ── 3 · CE QUI RESTE À POSTER ────────────────────────────────────────

create or replace function pensions_a_annoncer(p jsonb default '{}'::jsonb)
returns jsonb as $$
  select coalesce(jsonb_agg(x order by x->>'ditLe'), '[]'::jsonb)
    from (
      select jsonb_build_object(
        'messageId', a.message_id,
        'sujetId',   a.sujet_id,
        'essais',    a.essais,
        'ditLe',     a.dit_le,
        --  LE PSEUDO POUR LA MENTION, comme les trois autres files.
        'mentionne', j.pseudo,
        'quoi',      a.quoi,
        'charge',    a.charge
      ) as x
      from pension_annonce a
      join joueur j on j.id = a.joueur_id
     where a.poste_le is null
     order by a.dit_le
     limit greatest(1, least(coalesce((p->>'combien')::int, 10), 50))
    ) s
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function pensions_a_annoncer(jsonb) from public, anon, authenticated;
grant execute on function pensions_a_annoncer(jsonb) to service_role;

create or replace function pension_annoncee(p jsonb)
returns void as $$
  update pension_annonce
     set poste_le = now(),
         poste_message_id = (p->>'messageId')::bigint,
         derniere_erreur = null
   where message_id = (p->>'pensionMessageId')::bigint;
$$ language sql security definer set search_path = public, extensions;

revoke all on function pension_annoncee(jsonb) from public, anon, authenticated;
grant execute on function pension_annoncee(jsonb) to service_role;

--  ELLE REND LE COMPTEUR, comme `fouille_a_echoue` (0095) : sans ça, la
--  tâche lit zéro à chaque échec et ne crie jamais.
create or replace function pension_annonce_a_echoue(p jsonb)
returns integer as $$
declare
  v_essais integer;
begin
  --  `erreur` ET PAS `raison` : c'est le nom que `fouille_a_echoue`
  --  emploie, et les deux files se lisent côte à côte dans le journal.
  update pension_annonce
     set essais = essais + 1,
         derniere_erreur = left(coalesce(p->>'erreur', 'sans raison'), 500)
   where message_id = (p->>'pensionMessageId')::bigint
     and poste_le is null
  returning essais into v_essais;
  --  Zéro et pas null : l'accusé était déjà posté, donc cet échec n'en
  --  est pas un — c'est un envoi en double qui a été refusé.
  return coalesce(v_essais, 0);
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function pension_annonce_a_echoue(jsonb) from public, anon, authenticated;
grant execute on function pension_annonce_a_echoue(jsonb) to service_role;

-- ── 4 · CONFIER PAR LA CASE D'ÉQUIPE ─────────────────────────────────
--
--  LE BLOC PORTE UNE POSITION, pas un identifiant. Le reste de la
--  fonction est celui de la 0065, au caractère près : on ne réécrit pas
--  une règle de jeu pour ajouter une commodité d'appel.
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
  --  L'ÉQUIPE, PAS LA BOÎTE : on confie un Pokémon qu'on a avec soi, et
  --  c'est une case d'équipe que le bloc d'action désigne.
  if v_pk.emplacement <> 'equipe' then
    return jsonb_build_object('confie', false, 'raison', 'PAS_EN_EQUIPE');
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
    --  ── CHEZ AULNE, ACCEPTÉ TOUT DE SUITE ──────────────────────────
    --
    --  « On dépose, on repart, personne à attendre. » L'horloge part
    --  donc immédiatement, et il n'y a pas de `prendre` à écrire.
    accepte_le
  ) values (
    v_joueur, v_g.gerant_id, v_pokemon, v_pk.niveau, v_g.tarif,
    v_sujet, v_message,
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

-- ── 5 · REPRENDRE SANS NOMMER LEQUEL ─────────────────────────────────
--
--  LE BLOC `reprendre` N'A AUCUN ARGUMENT, et c'était une décision :
--  « nommer lequel aurait demandé une liste au joueur, et une liste qui
--  change entre l'affichage et l'envoi ». La base prend donc le plus
--  ancien dépôt en attente de ce joueur DANS CE SUJET — le sujet
--  désigne la pension, exactement comme pour `confier`.
create or replace function pension_a_reprendre(p jsonb)
returns uuid as $$
  select id from pension
   where sujet_id = (p->>'sujetId')::integer
     and joueur_id = nullif(p->>'joueurId', '')::uuid
     and recupere_le is null
     and accepte_le is not null
   order by accepte_le
   limit 1;
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function pension_a_reprendre(jsonb) from public, anon, authenticated;
grant execute on function pension_a_reprendre(jsonb) to service_role;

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

  --  ── LE POKÉMON REVIENT, EN BOÎTE ──────────────────────────────────
  --
  --  Jamais en équipe : c'est au joueur de l'y remettre depuis son
  --  carnet, comme pour une capture. Et sa position reste nulle — la
  --  0035 avait trouvé que `rendre_pension` remettait un Pokémon à une
  --  place désormais prise.
  update pokemon
     set niveau = least(100, niveau + v_gagnes),
         xp = greatest(xp, seuil(least(100, niveau + v_gagnes)::smallint)),
         emplacement = 'boite',
         position = null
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
    'especeId', (select espece_id from pokemon where id = v_d.pokemon_id)
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function rendre_pension(jsonb) from public, anon, authenticated;
grant execute on function rendre_pension(jsonb) to service_role;

comment on function rendre_pension(jsonb) is
  'Rend un Pokémon de pension : compte les niveaux au rythme de la '
  'pension, débite le tarif et le verse au gérant, et le remet en '
  'boîte. Zéro niveau, zéro pokédollar — on paie ce qu''on a obtenu. '
  'Refuse en valeur de retour si l''argent manque : le Pokémon reste, '
  'et le joueur revient (0065). Depuis la 0108, il se résout aussi '
  'depuis (sujetId, joueurId) : le bloc « reprendre » ne nomme rien.';

-- ── 6 · OUVRIR SA PENSION DEPUIS UN MESSAGE ──────────────────────────
--
--  `ouvrir_une_pension` existe depuis la 0065 et ne portait ni message
--  ni joueur : elle servait à déclarer la pension d'Aulne, qui est une
--  ligne de configuration. Le verbe `gerer` arrive, lui, d'un message —
--  et la seule chose qui manquait pour l'accuser, c'est de savoir
--  lequel.
create or replace function ouvrir_une_pension_par_message(p jsonb)
returns jsonb as $$
declare
  v_message bigint := (p->>'messageId')::bigint;
  v_joueur  uuid   := nullif(p->>'joueurId', '')::uuid;
  v_sujet   integer := (p->>'sujetId')::integer;
  v_r       jsonb;
begin
  if v_message is null or v_joueur is null or v_sujet is null then
    raise exception 'ouvrir_une_pension_par_message : paramètres manquants dans %', p::text;
  end if;

  --  ELLE FAIT LE TRAVAIL, Y COMPRIS LE « DÉJÀ LU » : `pension_gerance`
  --  porte le message, donc un sujet relu ne réouvre rien. On ne
  --  duplique pas cette garde ici.
  v_r := ouvrir_une_pension(p);

  --  ── ON ACCUSE AUSSI UN « DÉJÀ LU » ───────────────────────────────
  --
  --  Et c'est voulu : la pension est bien ouverte, c'est juste que
  --  c'est un autre passage qui l'a ouverte. Si le message du Maître du
  --  Jeu n'était pas parti ce jour-là, ne rien dire ici le perdrait
  --  pour toujours. `pension_dire` est idempotent sur le message du
  --  joueur, donc redemander ne donne pas deux accusés.
  if coalesce((v_r->>'ouverte')::boolean, false)
     or v_r->>'raison' in ('DEJA_LU', 'DEJA_LA_TIENNE')
  then
    perform pension_dire(jsonb_build_object(
      'messageId', v_message, 'sujetId', v_sujet,
      'joueurId', v_joueur, 'quoi', 'ouverte'));
  end if;
  return v_r;
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function ouvrir_une_pension_par_message(jsonb) from public, anon, authenticated;
grant execute on function ouvrir_une_pension_par_message(jsonb) to service_role;
