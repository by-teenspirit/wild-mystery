-- ════════════════════════════════════════════════════════════════════
--  0155 — le refuge de Rhode (t215)
--
--  « En début de mois, les pokémons changent. Pas de dés à tirer du
--  coup, tu passes tous les mois les changer. Et quand on vient demander
--  un pokémon, on le paye et forcément, le MJ doit passer pour valider.
--  On va faire un achat par personnage par mois » — 23 décembre 2026.
--
--  ── LES RÈGLES, TELLES QU'ELLE LES A TRANCHÉES ──────────────────────
--
--   1. huit Pokémon PAR PALIER chaque mois, des espèces de base de
--      n'importe quelle région (la liste des starters : ni légendaire,
--      ni fabuleux, ni unique, ni fossile) ;
--   2. le prix dépend du palier ;
--   3. un dresseur adopte dans son palier ET CEUX EN DESSOUS ;
--   4. le niveau est celui de la zone de l'espèce si elle vit à Rhode,
--      sinon celui du palier ; le sexe et l'éclat sont tirés à
--      l'adoption, avec le message pour graine ;
--   5. une adoption par personnage et par mois ; le premier qui demande
--      l'a, pas de réservation.
--
--  ── LE TIRAGE N'EST PAS ICI ─────────────────────────────────────────
--
--  La relève tire les huit de chaque palier (`src/domaine/refuge.ts`),
--  avec le mois pour graine, et les dépose. La base garde ce qu'on lui
--  donne, une fois par mois : une seconde relève qui tirerait la même
--  chose ne change rien.
--
--  ── LE MOIS EST CELUI DE RHODE ──────────────────────────────────────
--
--  Le 1er à minuit, heure de Paris, et pas à minuit UTC. C'est la base
--  qui le dit, pour qu'il n'y ait qu'une horloge.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · les tables ─────────────────────────────────────────────────

create table if not exists refuge_mois (
  mois       date primary key check (extract(day from mois) = 1),
  garni_le   timestamptz not null default now(),
  annonce_le timestamptz
);

create table if not exists refuge_offre (
  id          uuid primary key default gen_random_uuid(),
  mois        date     not null references refuge_mois(mois) on delete cascade,
  palier      smallint not null check (palier between 1 and 3),
  rang        smallint not null check (rang between 1 and 8),
  espece_id   integer  not null references espece(id),
  niveau      smallint not null check (niveau between 1 and 100),
  prix        integer  not null check (prix > 0),
  adoptee_par uuid references joueur(id) on delete set null,
  adoptee_le  timestamptz,
  unique (mois, palier, rang),
  --  UNE ESPÈCE UNE FOIS PAR MOIS, tous paliers confondus.
  unique (mois, espece_id)
);

create table if not exists refuge_adoption (
  message_id bigint  primary key check (message_id > 0),
  sujet_id   integer not null check (sujet_id > 0),
  joueur_id  uuid    not null references joueur(id) on delete cascade,
  mois       date    not null,
  etat       text    not null check (etat in ('adoption', 'refus')),
  verdict    jsonb   not null,
  fait_le    timestamptz not null default now()
);
--  LA RÈGLE D'UNE PAR MOIS EST AUSSI UNE CONTRAINTE : deux relèves en
--  même temps ne peuvent pas en écrire deux.
create unique index if not exists refuge_une_par_mois
  on refuge_adoption (joueur_id, mois) where etat = 'adoption';

comment on table refuge_offre is
  'Les huit Pokémon de chaque palier pour un mois du refuge (t215), et qui les a adoptés.';
comment on table refuge_adoption is
  'Le verdict rendu sur chaque demande d''adoption. Une relecture le rend au lieu de recommencer.';

alter table refuge_mois enable row level security;
alter table refuge_offre enable row level security;
alter table refuge_adoption enable row level security;
revoke all on refuge_mois, refuge_offre, refuge_adoption from anon, authenticated;

--  UN POKÉMON ADOPTÉ LE DIT DANS LE CARNET.
alter table pokemon drop constraint if exists pokemon_origine_connue;
alter table pokemon add constraint pokemon_origine_connue check (origine in
  ('capture', 'starter', 'oeuf', 'fossile', 'ancienne_equipe', 'autre', 'echange',
   'miracle', 'refuge'));

-- ── 2 · le mois ────────────────────────────────────────────────────

create or replace function refuge_mois_courant() returns date as $$
  select date_trunc('month', now() at time zone 'Europe/Paris')::date;
$$ language sql stable set search_path = public;

--  CE QUE LA RELÈVE DOIT SAVOIR EN ARRIVANT : le mois, s'il est garni,
--  si le Maître du Jeu l'a annoncé, et ses offres.
create or replace function refuge_etat(p jsonb default '{}'::jsonb) returns jsonb as $$
  select jsonb_build_object(
    'mois', to_char(refuge_mois_courant(), 'YYYY-MM-DD'),
    'garni', m.mois is not null,
    'annonce', m.annonce_le is not null,
    'offres', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', o.id, 'palier', o.palier, 'rang', o.rang,
               'especeId', o.espece_id, 'espece', e.nom_fr,
               'niveau', o.niveau, 'prix', o.prix)
             order by o.palier, o.rang)
        from refuge_offre o join espece e on e.id = o.espece_id
       where o.mois = refuge_mois_courant()), '[]'::jsonb))
    from (select 1) x
    left join refuge_mois m on m.mois = refuge_mois_courant();
$$ language sql stable security definer set search_path = public;

--  LES HUIT DE CHAQUE PALIER, une fois par mois. Un mois déjà garni ne
--  bouge plus : la relève qui repasse ne remplace rien.
create or replace function refuge_garnir(p jsonb) returns jsonb as $$
declare
  v_mois date := refuge_mois_courant();
begin
  if nullif(p->>'mois', '')::date is distinct from v_mois then
    raise exception 'refuge_garnir : le mois % n''est pas le mois courant %', p->>'mois', v_mois;
  end if;
  if jsonb_typeof(p->'offres') is distinct from 'array' then
    raise exception 'refuge_garnir : « offres » doit être un tableau';
  end if;
  insert into refuge_mois (mois) values (v_mois) on conflict do nothing;
  if not found then
    return jsonb_build_object('garni', false);
  end if;
  insert into refuge_offre (mois, palier, rang, espece_id, niveau, prix)
  select v_mois, (o->>'palier')::smallint, (o->>'rang')::smallint,
         (o->>'especeId')::integer, (o->>'niveau')::smallint, (o->>'prix')::integer
    from jsonb_array_elements(p->'offres') o;
  return jsonb_build_object('garni', true);
end $$ language plpgsql security definer set search_path = public;

create or replace function refuge_annonce(p jsonb) returns jsonb as $$
begin
  update refuge_mois set annonce_le = coalesce(annonce_le, now())
   where mois = nullif(p->>'mois', '')::date;
  return jsonb_build_object('ok', found);
end $$ language plpgsql security definer set search_path = public;

-- ── 3 · l'adoption ─────────────────────────────────────────────────

create or replace function refuge_refus(p_motif text, p_plus jsonb default '{}'::jsonb)
returns jsonb as $$
  select jsonb_build_object('etat', 'refus', 'motif', p_motif) || p_plus;
$$ language sql immutable set search_path = public;

create or replace function refuge_adopter(p jsonb) returns jsonb as $$
declare
  v_message bigint  := nullif(p->>'messageId', '')::bigint;
  v_sujet   integer := nullif(p->>'sujetId', '')::integer;
  v_compte  integer := nullif(p->>'forumUserId', '')::integer;
  v_mois    date    := refuge_mois_courant();
  v_offre_id uuid;
  v_deja    jsonb;
  v_joueur  joueur%rowtype;
  v_o       refuge_offre%rowtype;
  v_carte   jsonb;
  v_tirage  jsonb := coalesce(p->'tirage', '{}'::jsonb);
  v_nouveau uuid;
  v_place   smallint;
  v_boite   smallint;
  v_case    smallint;
  v_verdict jsonb;
begin
  if v_message is null or v_sujet is null or v_compte is null then
    raise exception 'refuge_adopter : paramètres manquants dans %', p::text;
  end if;

  --  ── DÉJÀ TRAITÉ : on redit la même chose ──────────────────────────
  select verdict into v_deja from refuge_adoption where message_id = v_message;
  if found then return v_deja; end if;

  select * into v_joueur from joueur where forum_user_id = v_compte for update;
  if not found then raise exception 'COMPTE_NON_LIE'; end if;

  --  UN IDENTIFIANT ABÎMÉ EST UNE OFFRE QUI N'EXISTE PAS : la page l'a
  --  écrit, donc n'importe qui.
  begin
    v_offre_id := nullif(p->>'offreId', '')::uuid;
  exception when invalid_text_representation then
    v_offre_id := null;
  end;

  select * into v_o from refuge_offre where id = v_offre_id for update;
  if not found or v_o.espece_id is distinct from nullif(p->>'especeId', '')::integer then
    v_verdict := refuge_refus('OFFRE_INCONNUE');
  else
    v_carte := jsonb_build_object('especeId', v_o.espece_id,
      'espece', (select nom_fr from espece where id = v_o.espece_id),
      'niveau', v_o.niveau, 'prix', v_o.prix, 'palier', v_o.palier);
    if v_o.mois <> v_mois then
      v_verdict := refuge_refus('MOIS_PASSE', jsonb_build_object('carte', v_carte));
    elsif v_o.adoptee_le is not null then
      v_verdict := refuge_refus('DEJA_ADOPTE', jsonb_build_object('carte', v_carte,
        'par', (select pseudo from joueur where id = v_o.adoptee_par)));
    elsif v_o.palier > v_joueur.palier then
      v_verdict := refuge_refus('TROP_HAUT', jsonb_build_object('carte', v_carte,
        'palier', v_joueur.palier));
    elsif exists (select 1 from refuge_adoption
                   where joueur_id = v_joueur.id and mois = v_mois and etat = 'adoption') then
      v_verdict := refuge_refus('DEJA_CE_MOIS', jsonb_build_object('carte', v_carte));
    elsif v_joueur.pokedollars < v_o.prix then
      v_verdict := refuge_refus('PAS_ASSEZ', jsonb_build_object('carte', v_carte,
        'solde', v_joueur.pokedollars));
    end if;
  end if;

  --  ── LA PLACE : l'équipe d'abord, puis la première case libre ──────
  --
  --  Comme un fossile rendu (0134). Tout plein : on refuse AVANT de
  --  prendre l'argent, et l'offre reste au refuge.
  if v_verdict is null then
    select min(n) into v_place
      from generate_series(1, 6) as n
     where not exists (select 1 from pokemon k
                        where k.joueur_id = v_joueur.id
                          and k.emplacement = 'equipe' and k.position = n);
    if v_place is null then
      select c.boite_no, c.case_no into v_boite, v_case
        from premiere_case_libre(v_joueur.id) as c;
      if v_boite is null then
        v_verdict := refuge_refus('PLUS_UNE_PLACE', jsonb_build_object('carte', v_carte));
      end if;
    end if;
  end if;

  if v_verdict is null then
    update joueur set pokedollars = pokedollars - v_o.prix where id = v_joueur.id;

    insert into pokemon (
      joueur_id, espece_id, niveau, xp, sexe, nature, talent_id, chromatique,
      emplacement, position, boite_no, capture_dans, origine
    ) values (
      v_joueur.id, v_o.espece_id, v_o.niveau, 0,
      case when v_tirage->>'sexe' in ('m', 'f') then v_tirage->>'sexe' else 'inconnu' end,
      nullif(v_tirage->>'nature', ''),
      nullif(nullif(v_tirage->>'talentId', '')::integer, 0),
      coalesce((v_tirage->>'chromatique')::boolean, false),
      case when v_place is not null then 'equipe' else 'boite' end,
      coalesce(v_place, v_case), coalesce(v_boite, 1), v_message, 'refuge'
    ) returning id into v_nouveau;

    perform poser_les_capacites(v_nouveau);

    insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
    values (v_joueur.id, v_o.espece_id, now(), now())
        on conflict (joueur_id, espece_id)
        do update set croise_le  = least(pokedex.croise_le, excluded.croise_le),
                      attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);

    update refuge_offre set adoptee_par = v_joueur.id, adoptee_le = now() where id = v_o.id;

    v_verdict := jsonb_build_object(
      'etat', 'adoption',
      'recu', marche_carte(v_nouveau),
      'prix', v_o.prix,
      'solde', v_joueur.pokedollars - v_o.prix,
      'ou', jsonb_build_object('equipe', v_place is not null,
                               'boite', coalesce(v_boite, 0)));
  end if;

  insert into refuge_adoption (message_id, sujet_id, joueur_id, mois, etat, verdict)
  values (v_message, v_sujet, v_joueur.id, v_mois, v_verdict->>'etat', v_verdict);
  return v_verdict;
end $$ language plpgsql security definer set search_path = public;

-- ── 4 · ce que la page lit ─────────────────────────────────────────

--  LES OFFRES DU MOIS, pour tout le monde, invités compris : on voit le
--  refuge avant de s'inscrire. Qui a adopté se dit par son pseudo.
create or replace function refuge_du_mois(p jsonb default '{}'::jsonb) returns jsonb as $$
  select jsonb_build_object(
    'mois', to_char(refuge_mois_courant(), 'YYYY-MM-DD'),
    'offres', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', o.id, 'palier', o.palier, 'especeId', o.espece_id,
               'espece', e.nom_fr, 'niveau', o.niveau, 'prix', o.prix,
               'adopteePar', j.pseudo, 'adoptee', o.adoptee_le is not null)
             order by o.palier, o.rang)
        from refuge_offre o
        join espece e on e.id = o.espece_id
        left join joueur j on j.id = o.adoptee_par
       where o.mois = refuge_mois_courant()), '[]'::jsonb));
$$ language sql stable security definer set search_path = public;

--  PLUSIEURS PERSONNAGES SOUS UNE CONNEXION : celui du compte qui
--  regarde la page, s'il est bien à elle. Même règle que `mon_miracle`.
create or replace function mon_refuge(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi uuid;
begin
  select id into v_moi from joueur
   where id in (select mes_joueurs())
     and forum_user_id = (p->>'forumUserId')::integer;
  v_moi := coalesce(v_moi, joueur_courant());
  if v_moi is null then return null; end if;
  return (select jsonb_build_object(
    'forumUserId', j.forum_user_id,
    'palier', j.palier,
    'pokedollars', j.pokedollars,
    'adopteCeMois', exists (select 1 from refuge_adoption a
                             where a.joueur_id = j.id and a.mois = refuge_mois_courant()
                               and a.etat = 'adoption'))
    from joueur j where j.id = v_moi);
end $$ language plpgsql stable security definer set search_path = public;

-- ── 5 · les droits ─────────────────────────────────────────────────

revoke all on function refuge_mois_courant(), refuge_etat(jsonb), refuge_garnir(jsonb),
  refuge_annonce(jsonb), refuge_refus(text, jsonb), refuge_adopter(jsonb),
  refuge_du_mois(jsonb), mon_refuge(jsonb)
  from public, anon, authenticated;
grant execute on function refuge_etat(jsonb), refuge_garnir(jsonb), refuge_annonce(jsonb),
  refuge_adopter(jsonb) to service_role;
grant execute on function refuge_du_mois(jsonb) to anon, authenticated, service_role;
grant execute on function mon_refuge(jsonb) to authenticated, service_role;
