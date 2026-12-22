-- ════════════════════════════════════════════════════════════════════
--  0137 — un Pokémon qui sort de la pension retrouve sa case
--
--  La 0120 le rendait à sa case d'origine quand elle était libre, et
--  disait où il avait atterri (`ou`, `place`). La 0130, qui a fait
--  payer la pension au jour, a réécrit `rendre_pension` depuis la 0108 :
--  le retour à la case a disparu, et le Pokémon revenait toujours en
--  boîte, sans place.
--
--  Celle-ci garde le tarif par jour de la 0130 et remet le retour de la
--  0120. Et l'annonce du Maître du Jeu dit maintenant où il est revenu.
-- ════════════════════════════════════════════════════════════════════

--  repart de la 0130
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
  v_du       integer;
  v_libre    boolean;
  v_factures integer;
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

  --  ── CE QUE ÇA COÛTE, PAR JOUR (0130) ──────────────────────────────
  --
  --  `tarif` est un prix par JOUR depuis le 18 décembre. Les jours
  --  facturables sortent de `pension_jours_factures`, qui tient les
  --  deux règles : rien avant le premier niveau, et plus rien après le
  --  plafond.
  v_factures := pension_jours_factures(v_d.gerant_id, v_jours, v_gagnes);
  v_du       := v_d.tarif * v_factures;

  --  ── ON PAIE CE QU'ON A OBTENU, ET SEULEMENT SI ON A OBTENU ────────
  --
  --  Zéro niveau, zéro pokédollar. Un séjour de trois jours chez un
  --  gérant à sept jours par niveau n'a rien donné : le faire payer
  --  serait faire payer l'attente, et l'annexe V1 dit l'inverse —
  --  « régler ainsi la somme demandée » vient APRÈS « lorsque les
  --  niveaux sont atteints ».
  if v_du > 0 then
    select pokedollars into v_solde from joueur where id = v_d.joueur_id for update;
    if v_solde < v_du then
      --  UN REFUS, PAS UNE LEVÉE : le Pokémon reste en pension, et le
      --  joueur reviendra avec l'argent. Un `raise` annulerait la
      --  transaction et donc la trace du refus — la forme de
      --  `boutique_servir` (0011).
      return jsonb_build_object(
        'rendu', false, 'raison', 'ARGENT_INSUFFISANT',
        'tarif', v_du, 'solde', v_solde, 'niveaux', v_gagnes,
        'jours', v_jours, 'joursFactures', v_factures
      );
    end if;
    update joueur set pokedollars = pokedollars - v_du where id = v_d.joueur_id;
    --  LE GÉRANT TOUCHE. Chez Aulne, `gerant_id` est nul et l'argent
    --  disparaît : il n'a pas de porte-monnaie, et lui en inventer un
    --  ferait une ligne de joueur qui n'est pas un joueur.
    if v_d.gerant_id is not null then
      update joueur set pokedollars = pokedollars + v_du where id = v_d.gerant_id;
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
         paye = v_du,
         rendu_par = v_message
   where id = v_pension;

  return jsonb_build_object(
    'rendu', true, 'pensionId', v_pension,
    'niveaux', v_gagnes, 'jours', v_jours, 'joursParNiveau', v_pas,
    'paye', v_du, 'parJour', v_d.tarif, 'joursFactures', v_factures,
    'niveau', v_niveau,
    'publique', v_d.gerant_id is null,
    'gerant', (select pseudo from joueur where id = v_d.gerant_id),
    'surnom', (select surnom from pokemon where id = v_d.pokemon_id),
    'especeId', (select espece_id from pokemon where id = v_d.pokemon_id),
    'ou', case when v_libre then v_d.venait_de else 'boite' end,
    'place', case when v_libre then v_d.venait_position else null end
  );
end $$ language plpgsql security definer set search_path = public, extensions;


--  repart de la 0108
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
                      end,
             --  OÙ IL ATTERRIT, pour une reprise (0137) : sa case
             --  d'origine s'il l'a retrouvée, sinon une boîte sans place.
             'ou', case when v_quoi = 'rendu' and k.emplacement in ('equipe', 'boite')
                        then k.emplacement end,
             'place', case when v_quoi = 'rendu' then k.position end,
             'boite', case when v_quoi = 'rendu' and k.emplacement = 'boite'
                           then k.boite_no end)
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
