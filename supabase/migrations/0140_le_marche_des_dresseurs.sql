-- ════════════════════════════════════════════════════════════════════
--  0140 — le marché des dresseurs (t92)
--
--  « j'aimerai qu'on puisse proposer un de nos pokémons en échange. […]
--  on peut aussi proposer un de nos pokémons à la vente ou en don et ça
--  doit s'afficher dans le sujet. » — 23 décembre 2026.
--
--  ── LES RÈGLES, TELLES QU'ELLE LES A TRANCHÉES ──────────────────────
--
--   1. un échange se fait TOUJOURS après l'accord du propriétaire, même
--      quand le Pokémon proposé est exactement celui demandé ;
--   2. une vente ou un don part au PREMIER qui le demande ;
--   3. on peut céder son starter, pas son dernier Pokémon ;
--   4. une annonce tient trente jours, et se retire avant ;
--   5. un Pokémon Obscur ne se vend ni ne s'échange (annexes).
--
--  ── TOUT PASSE PAR UN MESSAGE ───────────────────────────────────────
--
--  Le navigateur n'écrit rien ici : il lit `marche_du_sujet` et
--  `mon_marche`. Chaque geste est un message du sujet, que la relève
--  confie à `marche_traiter`. UN MESSAGE NE COMPTE QU'UNE FOIS : son
--  verdict est gardé, et une relecture le rend au lieu de recommencer.
--
--  ── LE SOUHAIT NE BLOQUE RIEN ───────────────────────────────────────
--
--  « Contre un Kabuto » est affiché, pas vérifié : on peut proposer
--  autre chose, et le propriétaire dit oui ou non.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · les tables ─────────────────────────────────────────────────

create table if not exists marche_annonce (
  id          uuid primary key default gen_random_uuid(),
  sujet_id    integer not null check (sujet_id > 0),
  message_id  bigint  not null unique check (message_id > 0),
  joueur_id   uuid    not null references joueur(id)  on delete cascade,
  pokemon_id  uuid    not null references pokemon(id) on delete cascade,
  sorte       text    not null check (sorte in ('echange', 'vente', 'don')),
  voeu_espece integer references espece(id),
  voeu_niveau smallint check (voeu_niveau between 1 and 100),
  voeu_type   text,
  prix        integer check (prix between 1 and 9999999),
  mot         text    not null default '' check (length(mot) <= 300),
  etat        text    not null default 'ouverte'
    check (etat in ('ouverte', 'conclue', 'retiree', 'perimee')),
  cree_le     timestamptz not null default now(),
  expire_le   timestamptz not null,
  clos_le     timestamptz,
  --  LE PRIX N'EXISTE QUE POUR UNE VENTE, et une vente en a un.
  check ((sorte = 'vente') = (prix is not null)),
  check ((etat = 'ouverte') = (clos_le is null))
);

--  UN POKÉMON, UNE ANNONCE.
create unique index if not exists marche_annonce_une_par_pokemon
  on marche_annonce (pokemon_id) where etat = 'ouverte';

create table if not exists marche_proposition (
  message_id bigint primary key check (message_id > 0),
  annonce_id uuid not null references marche_annonce(id) on delete cascade,
  joueur_id  uuid not null references joueur(id)  on delete cascade,
  pokemon_id uuid not null references pokemon(id) on delete cascade,
  --  `caduque` : l'annonce s'est fermée avant la réponse.
  etat       text not null default 'attend'
    check (etat in ('attend', 'acceptee', 'refusee', 'caduque')),
  cree_le    timestamptz not null default now()
);
create index if not exists marche_proposition_par_annonce
  on marche_proposition (annonce_id);

create table if not exists marche_geste (
  message_id bigint primary key check (message_id > 0),
  sujet_id   integer not null,
  verdict    jsonb not null,
  cree_le    timestamptz not null default now()
);

comment on table marche_geste is
  'Le verdict rendu sur chaque message du marché. C''est lui qui empêche '
  'une relecture de débiter ou d''échanger deux fois.';

alter table marche_annonce     enable row level security;
alter table marche_proposition enable row level security;
alter table marche_geste       enable row level security;
revoke all on marche_annonce, marche_proposition, marche_geste from anon, authenticated;

--  UN POKÉMON REÇU LE DIT DANS LE CARNET : « Reçu le », pas « Attrapé le ».
alter table pokemon drop constraint if exists pokemon_origine_connue;
alter table pokemon add constraint pokemon_origine_connue check (origine in
  ('capture', 'starter', 'oeuf', 'fossile', 'ancienne_equipe', 'autre', 'echange'));

-- ── 2 · les petites règles, écrites une fois ───────────────────────

create or replace function marche_duree() returns interval as $$
  select interval '30 days';
$$ language sql immutable set search_path = public;

create or replace function au_marche(p_pokemon uuid) returns boolean as $$
  select exists (
    select 1 from marche_annonce
     where pokemon_id = p_pokemon and etat = 'ouverte' and expire_le > now());
$$ language sql stable security definer set search_path = public;

--  POURQUOI CE POKÉMON NE PEUT PAS CHANGER DE MAINS, ou `null`.
--
--  `p_dans_annonce` : on parle du Pokémon de l'annonce elle-même, au
--  moment de conclure. Être « déjà au marché » n'est alors pas un motif.
create or replace function marche_empeche(p_pokemon uuid, p_dans_annonce boolean)
returns text as $$
declare
  v pokemon%rowtype;
begin
  select * into v from pokemon where id = p_pokemon;
  if not found then return 'PAS_LE_TIEN'; end if;
  if v.obscur then return 'OBSCUR'; end if;
  if v.emplacement = 'pension' or exists (
    select 1 from pension where pokemon_id = v.id and recupere_le is null
  ) then
    return 'EN_PENSION';
  end if;
  if exists (
    select 1 from combat
     where etat = 'ouvert' and (pokemon_id = v.id or adverse_pokemon_id = v.id)
  ) then
    return 'EN_COMBAT';
  end if;
  if not p_dans_annonce and au_marche(v.id) then return 'AU_MARCHE'; end if;
  --  LE DERNIER, une fois retirés ceux qui sont déjà promis en vente ou
  --  en don : deux Pokémon et deux ventes laisseraient les mains vides.
  if (select count(*) from pokemon k
       where k.joueur_id = v.joueur_id and k.id <> v.id
         and not exists (
           select 1 from marche_annonce a
            where a.pokemon_id = k.id and a.etat = 'ouverte'
              and a.expire_le > now() and a.sorte <> 'echange')) = 0 then
    return 'DERNIER';
  end if;
  return null;
end $$ language plpgsql stable security definer set search_path = public;

--  L'ÉTAT CIVIL D'UN POKÉMON, tel que les cartes le montrent.
create or replace function marche_carte(p_pokemon uuid) returns jsonb as $$
  select jsonb_build_object(
    'especeId', k.espece_id, 'espece', e.nom_fr, 'types', to_jsonb(e.types),
    'surnom', k.surnom, 'niveau', k.niveau, 'sexe', k.sexe,
    'chromatique', k.chromatique)
    from pokemon k join espece e on e.id = k.espece_id
   where k.id = p_pokemon;
$$ language sql stable security definer set search_path = public;

create or replace function marche_refus(p_motif text, p_plus jsonb default '{}'::jsonb)
returns jsonb as $$
  select jsonb_build_object('etat', 'refus', 'motif', p_motif) || p_plus;
$$ language sql immutable set search_path = public;

--  UN POKÉMON ARRIVE CHEZ QUELQU'UN : la date, l'origine, le pokédex.
--  Son niveau, son surnom, son talent et ses attaques le suivent sans
--  qu'on y touche : c'est la même ligne.
create or replace function marche_arrivee(p_pokemon uuid, p_joueur uuid)
returns void as $$
begin
  update pokemon
     set capture_le = now(), capture_dans = null, origine = 'echange'
   where id = p_pokemon;
  insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
  select p_joueur, k.espece_id, now(), now() from pokemon k where k.id = p_pokemon
      on conflict (joueur_id, espece_id)
      do update set croise_le  = least(pokedex.croise_le, excluded.croise_le),
                    attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);
end $$ language plpgsql security definer set search_path = public;

--  UNE ANNONCE SE FERME, et les propositions qui attendaient avec elle.
create or replace function marche_fermer(p_annonce uuid, p_etat text)
returns void as $$
begin
  update marche_annonce set etat = p_etat, clos_le = now()
   where id = p_annonce and etat = 'ouverte';
  update marche_proposition set etat = 'caduque'
   where annonce_id = p_annonce and etat = 'attend';
end $$ language plpgsql security definer set search_path = public;

-- ── 3 · les cinq gestes ────────────────────────────────────────────

create or replace function marche_annoncer(p jsonb, p_joueur uuid) returns jsonb as $$
declare
  v_pokemon uuid    := (p->>'pokemonId')::uuid;
  v_sorte   text    := p->>'sorte';
  v_prix    integer := (p->>'prix')::integer;
  v_espece  integer := (p->>'voeuEspeceId')::integer;
  v_motif   text;
  v_a       marche_annonce%rowtype;
begin
  if not exists (select 1 from pokemon where id = v_pokemon and joueur_id = p_joueur) then
    return marche_refus('PAS_LE_TIEN');
  end if;
  v_motif := marche_empeche(v_pokemon, false);
  if v_motif is not null then
    return marche_refus(v_motif, jsonb_build_object('carte', marche_carte(v_pokemon)));
  end if;
  if v_sorte = 'vente' and (v_prix is null or v_prix < 1 or v_prix > 9999999) then
    return marche_refus('PRIX');
  end if;
  if v_espece is not null and not exists (select 1 from espece where id = v_espece) then
    v_espece := null;
  end if;
  insert into marche_annonce (
    sujet_id, message_id, joueur_id, pokemon_id, sorte,
    voeu_espece, voeu_niveau, voeu_type, prix, mot, expire_le
  ) values (
    (p->>'sujetId')::integer, (p->>'messageId')::bigint, p_joueur, v_pokemon, v_sorte,
    case when v_sorte = 'echange' then v_espece end,
    case when v_sorte = 'echange' and v_espece is not null
         then (p->>'voeuNiveau')::smallint end,
    case when v_sorte = 'echange' and v_espece is null then p->>'voeuType' end,
    case when v_sorte = 'vente' then v_prix end,
    left(coalesce(p->>'mot', ''), 300), now() + marche_duree()
  ) returning * into v_a;
  return jsonb_build_object('etat', 'annoncee', 'annonceId', v_a.id);
end $$ language plpgsql security definer set search_path = public;

create or replace function marche_proposer(p jsonb, p_joueur uuid) returns jsonb as $$
declare
  v_pokemon uuid := (p->>'pokemonId')::uuid;
  v_motif   text;
  v_a       marche_annonce%rowtype;
begin
  select * into v_a from marche_annonce where id = (p->>'annonceId')::uuid;
  if not found or v_a.etat <> 'ouverte' then return marche_refus('ANNONCE_CLOSE'); end if;
  if v_a.sorte <> 'echange' then return marche_refus('PAS_UN_ECHANGE'); end if;
  if v_a.joueur_id = p_joueur then return marche_refus('C_EST_LA_TIENNE'); end if;
  if not exists (select 1 from pokemon where id = v_pokemon and joueur_id = p_joueur) then
    return marche_refus('PAS_LE_TIEN');
  end if;
  v_motif := marche_empeche(v_pokemon, false);
  if v_motif is not null then
    return marche_refus(v_motif, jsonb_build_object('carte', marche_carte(v_pokemon)));
  end if;
  insert into marche_proposition (message_id, annonce_id, joueur_id, pokemon_id)
  values ((p->>'messageId')::bigint, v_a.id, p_joueur, v_pokemon);
  return jsonb_build_object('etat', 'proposee', 'annonceId', v_a.id);
end $$ language plpgsql security definer set search_path = public;

--  UNE VENTE OU UN DON : au premier qui le demande.
create or replace function marche_prendre(p jsonb, p_joueur uuid) returns jsonb as $$
declare
  v_a     marche_annonce%rowtype;
  v_motif text;
  v_solde integer;
  v_prix  integer;
  v_boite smallint;
  v_case  smallint;
begin
  select * into v_a from marche_annonce where id = (p->>'annonceId')::uuid;
  if not found or v_a.etat <> 'ouverte' then return marche_refus('ANNONCE_CLOSE'); end if;
  if v_a.sorte = 'echange' then return marche_refus('C_EST_UN_ECHANGE'); end if;
  if v_a.joueur_id = p_joueur then return marche_refus('C_EST_LA_TIENNE'); end if;
  if not exists (select 1 from pokemon where id = v_a.pokemon_id and joueur_id = v_a.joueur_id) then
    perform marche_fermer(v_a.id, 'retiree');
    return marche_refus('ANNONCE_CLOSE');
  end if;
  v_motif := marche_empeche(v_a.pokemon_id, true);
  if v_motif is not null then
    return marche_refus('INDISPONIBLE', jsonb_build_object('carte', marche_carte(v_a.pokemon_id)));
  end if;

  v_prix := coalesce(v_a.prix, 0);
  --  DANS L'ORDRE DES IDENTIFIANTS : deux ventes croisées ne s'attendent pas.
  perform 1 from joueur where id in (p_joueur, v_a.joueur_id) order by id for update;
  select pokedollars into v_solde from joueur where id = p_joueur;
  if v_solde < v_prix then
    return marche_refus('ARGENT_INSUFFISANT',
      jsonb_build_object('prix', v_prix, 'solde', v_solde));
  end if;
  select l.boite_no, l.case_no into v_boite, v_case
    from case_libre_pour(p_joueur, 1::smallint, v_a.pokemon_id) l;
  if v_case is null then return marche_refus('BOITES_PLEINES'); end if;

  update pokemon
     set joueur_id = p_joueur, emplacement = 'boite', boite_no = v_boite, position = v_case
   where id = v_a.pokemon_id;
  perform marche_arrivee(v_a.pokemon_id, p_joueur);
  update joueur set pokedollars = pokedollars - v_prix where id = p_joueur;
  update joueur set pokedollars = pokedollars + v_prix where id = v_a.joueur_id;
  perform marche_fermer(v_a.id, 'conclue');

  return jsonb_build_object(
    'etat', case when v_prix > 0 then 'vendu' else 'donne' end,
    'annonceId', v_a.id,
    'carte', marche_carte(v_a.pokemon_id), 'prix', v_prix, 'boite', v_boite,
    'de', (select pseudo from joueur where id = v_a.joueur_id),
    'a',  (select pseudo from joueur where id = p_joueur));
end $$ language plpgsql security definer set search_path = public;

--  LE PROPRIÉTAIRE RÉPOND. `p->>'reponse'` : 'accepte' ou 'refuse'.
create or replace function marche_repondre(p jsonb, p_joueur uuid) returns jsonb as $$
declare
  v_p     marche_proposition%rowtype;
  v_a     marche_annonce%rowtype;
  v_mien  pokemon%rowtype;
  v_sien  pokemon%rowtype;
  v_boite smallint;
  v_case  smallint;
begin
  select * into v_p from marche_proposition where message_id = (p->>'propositionId')::bigint;
  if not found then return marche_refus('PROPOSITION_INCONNUE'); end if;
  select * into v_a from marche_annonce where id = v_p.annonce_id;
  if v_a.joueur_id <> p_joueur then return marche_refus('PAS_TON_ANNONCE'); end if;
  if v_p.etat <> 'attend' then return marche_refus('DEJA_REPONDU'); end if;
  if v_a.etat <> 'ouverte' then return marche_refus('ANNONCE_CLOSE'); end if;

  if p->>'reponse' = 'refuse' then
    update marche_proposition set etat = 'refusee' where message_id = v_p.message_id;
    return jsonb_build_object('etat', 'refusee', 'annonceId', v_a.id);
  end if;

  select * into v_mien from pokemon
   where id = v_a.pokemon_id and joueur_id = v_a.joueur_id for update;
  if not found then
    perform marche_fermer(v_a.id, 'retiree');
    return marche_refus('ANNONCE_CLOSE');
  end if;
  select * into v_sien from pokemon
   where id = v_p.pokemon_id and joueur_id = v_p.joueur_id for update;
  --  « LE DERNIER » NE SE REGARDE PLUS ICI : à la fin d'un échange,
  --  chacun a autant de Pokémon qu'au début.
  if not found or coalesce(marche_empeche(v_sien.id, false), 'DERNIER') <> 'DERNIER' then
    update marche_proposition set etat = 'caduque' where message_id = v_p.message_id;
    return marche_refus('PLUS_PROPOSABLE',
      jsonb_build_object('carte', marche_carte(v_p.pokemon_id)));
  end if;
  if coalesce(marche_empeche(v_mien.id, true), 'DERNIER') <> 'DERNIER' then
    return marche_refus('INDISPONIBLE', jsonb_build_object('carte', marche_carte(v_mien.id)));
  end if;

  --  CHACUN PREND LA CASE DE L'AUTRE. Les places passent par `null` :
  --  les index uniques refuseraient deux Pokémon au même endroit, même
  --  un instant.
  update pokemon set position = null where id in (v_mien.id, v_sien.id);
  update pokemon set joueur_id = v_p.joueur_id, emplacement = v_sien.emplacement,
                     boite_no = v_sien.boite_no, position = v_sien.position
   where id = v_mien.id;
  update pokemon set joueur_id = v_a.joueur_id, emplacement = v_mien.emplacement,
                     boite_no = v_mien.boite_no, position = v_mien.position
   where id = v_sien.id;
  --  UN VIEUX POKÉMON SANS CASE (avant la 0138) n'en a pas à donner.
  if v_sien.position is null then
    select l.boite_no, l.case_no into v_boite, v_case
      from case_libre_pour(v_p.joueur_id, v_sien.boite_no, v_mien.id) l;
    update pokemon set boite_no = coalesce(v_boite, boite_no), position = v_case
     where id = v_mien.id;
  end if;
  if v_mien.position is null then
    select l.boite_no, l.case_no into v_boite, v_case
      from case_libre_pour(v_a.joueur_id, v_mien.boite_no, v_sien.id) l;
    update pokemon set boite_no = coalesce(v_boite, boite_no), position = v_case
     where id = v_sien.id;
  end if;
  perform marche_arrivee(v_mien.id, v_p.joueur_id);
  perform marche_arrivee(v_sien.id, v_a.joueur_id);

  update marche_proposition set etat = 'acceptee' where message_id = v_p.message_id;
  perform marche_fermer(v_a.id, 'conclue');

  return jsonb_build_object(
    'etat', 'echange', 'annonceId', v_a.id,
    'de', (select pseudo from joueur where id = v_a.joueur_id),
    'a',  (select pseudo from joueur where id = v_p.joueur_id),
    'carte', marche_carte(v_mien.id),
    'ou',  (select jsonb_build_object('equipe', emplacement = 'equipe', 'boite', boite_no)
              from pokemon where id = v_mien.id),
    'carteRecue', marche_carte(v_sien.id),
    'ouRecue', (select jsonb_build_object('equipe', emplacement = 'equipe', 'boite', boite_no)
              from pokemon where id = v_sien.id));
end $$ language plpgsql security definer set search_path = public;

create or replace function marche_retirer(p jsonb, p_joueur uuid) returns jsonb as $$
declare
  v_a marche_annonce%rowtype;
begin
  select * into v_a from marche_annonce where id = (p->>'annonceId')::uuid;
  if not found or v_a.etat <> 'ouverte' then return marche_refus('ANNONCE_CLOSE'); end if;
  if v_a.joueur_id <> p_joueur then return marche_refus('PAS_TON_ANNONCE'); end if;
  perform marche_fermer(v_a.id, 'retiree');
  return jsonb_build_object('etat', 'retiree', 'annonceId', v_a.id);
end $$ language plpgsql security definer set search_path = public;

-- ── 4 · la porte de la relève ──────────────────────────────────────

create or replace function marche_traiter(p jsonb) returns jsonb as $$
declare
  v_message bigint := (p->>'messageId')::bigint;
  v_joueur  uuid;
  v_verdict jsonb;
  v_a       uuid;
begin
  if v_message is null or p->>'sujetId' is null then
    raise exception 'marche_traiter : paramètres manquants dans %', p::text;
  end if;
  --  UN SEUL GESTE À LA FOIS SUR LE MARCHÉ : c'est ce qui fait que « le
  --  premier qui demande » veut dire quelque chose.
  perform pg_advisory_xact_lock(hashtext('marche_traiter'));

  select verdict into v_verdict from marche_geste where message_id = v_message;
  if found then return v_verdict || jsonb_build_object('deja', true); end if;

  select id into v_joueur from joueur where forum_user_id = (p->>'forumUserId')::integer;
  if v_joueur is null then
    raise exception 'COMPTE_NON_LIE %', coalesce(p->>'forumUserId', 'null');
  end if;

  --  LES ANNONCES DE PLUS DE TRENTE JOURS. Elles ne s'affichent déjà
  --  plus ; ici on libère leur Pokémon pour une autre annonce.
  for v_a in select id from marche_annonce where etat = 'ouverte' and expire_le <= now() loop
    perform marche_fermer(v_a, 'perimee');
  end loop;

  v_verdict := case p->>'quoi'
    when 'annonce' then marche_annoncer(p, v_joueur)
    when 'propose' then marche_proposer(p, v_joueur)
    when 'prend'   then marche_prendre(p, v_joueur)
    when 'repond'  then marche_repondre(p, v_joueur)
    when 'retire'  then marche_retirer(p, v_joueur)
  end;
  if v_verdict is null then
    raise exception 'marche_traiter : geste inconnu dans %', p::text;
  end if;

  insert into marche_geste (message_id, sujet_id, verdict)
  values (v_message, (p->>'sujetId')::integer, v_verdict);
  return v_verdict || jsonb_build_object('deja', false);
end $$ language plpgsql security definer set search_path = public;

-- ── 5 · ce que la page lit ─────────────────────────────────────────
--
--  OUVERTE À TOUS : le sujet l'est. Elle ne rend que ce qu'on écrirait
--  dans un message.

create or replace function marche_du_sujet(p jsonb) returns jsonb as $$
declare
  v_sujet    integer := (p->>'sujetId')::integer;
  v_messages bigint[];
begin
  --  LES MESSAGES DE LA PAGE, cent au plus, et rien que des nombres.
  v_messages := coalesce((
    select (array_agg(x::bigint))[1:100]
      from jsonb_array_elements_text(
        case jsonb_typeof(p->'messages') when 'array' then p->'messages' else '[]'::jsonb end) t(x)
     where x ~ '^[0-9]{1,15}$'), '{}');

  return jsonb_build_object(
    'annonces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'messageId', a.message_id, 'sorte', a.sorte,
        'pseudo', j.pseudo, 'forumUserId', j.forum_user_id,
        'carte', marche_carte(a.pokemon_id),
        'voeuEspeceId', a.voeu_espece,
        'voeuEspece', (select nom_fr from espece where id = a.voeu_espece),
        'voeuNiveau', a.voeu_niveau, 'voeuType', a.voeu_type,
        'prix', a.prix, 'mot', a.mot,
        'jusquAu', to_char(a.expire_le at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'propositions', (select count(*) from marche_proposition q
                          where q.annonce_id = a.id and q.etat = 'attend')
      ) order by a.cree_le desc, a.message_id desc)
      from marche_annonce a join joueur j on j.id = a.joueur_id
     where a.sujet_id = v_sujet and a.etat = 'ouverte' and a.expire_le > now()
       --  PARTI AUTREMENT (le staff l'a déplacé) : plus rien à céder.
       and exists (select 1 from pokemon k
                    where k.id = a.pokemon_id and k.joueur_id = a.joueur_id)
    ), '[]'::jsonb),
    --  OÙ EN EST CHAQUE MESSAGE DE LA PAGE, pour que sa carte le dise.
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'messageId', g.message_id,
        'etat', coalesce(
          (select case when a.etat = 'ouverte' and a.expire_le <= now() then 'perimee'
                       else a.etat end
             from marche_annonce a where a.message_id = g.message_id),
          (select case when q.etat = 'attend' and (a.etat <> 'ouverte' or a.expire_le <= now())
                       then 'caduque' else q.etat end
             from marche_proposition q join marche_annonce a on a.id = q.annonce_id
            where q.message_id = g.message_id),
          g.verdict->>'etat'),
        --  À QUI DE RÉPONDRE, sur une proposition.
        'reponseDe', (select j.forum_user_id
             from marche_proposition q
             join marche_annonce a on a.id = q.annonce_id
             join joueur j on j.id = a.joueur_id
            where q.message_id = g.message_id)))
      from marche_geste g where g.message_id = any (v_messages)
    ), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public;

--  MES POKÉMON, avec la raison pour laquelle l'un d'eux ne peut pas
--  partir. Un Pokémon qui disparaît de la liste fait chercher ; un
--  Pokémon grisé qui dit « c'est ton dernier » répond tout de suite.
create or replace function mon_marche(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi uuid;
begin
  --  PLUSIEURS PERSONNAGES SOUS UNE CONNEXION : celui du compte qui
  --  regarde la page, s'il est bien à elle. Sinon le premier venu.
  select id into v_moi from joueur
   where id in (select mes_joueurs())
     and forum_user_id = (p->>'forumUserId')::integer;
  v_moi := coalesce(v_moi, joueur_courant());
  if v_moi is null then return null; end if;
  return jsonb_build_object(
    'forumUserId', (select forum_user_id from joueur where id = v_moi),
    'pokedollars', (select pokedollars from joueur where id = v_moi),
    'pokemon', coalesce((
      select jsonb_agg(marche_carte(k.id) || jsonb_build_object(
        'id', k.id, 'ou', k.emplacement,
        'boite', case when k.emplacement = 'boite' then k.boite_no else 0 end,
        'empeche', marche_empeche(k.id, false)
      ) order by case k.emplacement when 'equipe' then 0 when 'boite' then 1 else 2 end,
                 k.boite_no, k.position, k.id)
      from pokemon k where k.joueur_id = v_moi), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public;

-- ── 6 · les droits ─────────────────────────────────────────────────

revoke all on function marche_duree(), au_marche(uuid), marche_empeche(uuid, boolean),
  marche_carte(uuid), marche_refus(text, jsonb), marche_arrivee(uuid, uuid),
  marche_fermer(uuid, text), marche_annoncer(jsonb, uuid), marche_proposer(jsonb, uuid),
  marche_prendre(jsonb, uuid), marche_repondre(jsonb, uuid), marche_retirer(jsonb, uuid),
  marche_traiter(jsonb), marche_du_sujet(jsonb), mon_marche(jsonb)
  from public, anon, authenticated;
grant execute on function marche_traiter(jsonb), au_marche(uuid) to service_role;
grant execute on function marche_du_sujet(jsonb) to anon, authenticated, service_role;
grant execute on function mon_marche(jsonb) to authenticated, service_role;

-- ── 7 · la pension ne prend pas un Pokémon annoncé ─────────────────

--  repart de la 0129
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

  if v_pokemon is not null then
    select * into v_deja from pension
     where message_id = v_message and pokemon_id = v_pokemon;
  else
    select * into v_deja from pension where message_id = v_message;
  end if;
  if found then
    return jsonb_build_object(
      'confie', false, 'raison', 'DEJA_LU', 'pensionId', v_deja.id
    );
  end if;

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
  if v_g.gerant_id is not null and v_g.gerant_id = v_joueur then
    return jsonb_build_object('confie', false, 'raison', 'C_EST_LA_TIENNE');
  end if;

  select * into v_pk from pokemon
   where id = v_pokemon and joueur_id = v_joueur for update;
  if not found then
    return jsonb_build_object('confie', false, 'raison', 'PAS_LE_TIEN');
  end if;
  if v_pk.emplacement = 'pension' then
    return jsonb_build_object('confie', false, 'raison', 'DEJA_EN_PENSION');
  end if;
  --  AU MARCHÉ, IL RESTE CHEZ SOI (0140) : le confier laisserait une
  --  annonce que personne ne peut plus honorer.
  if au_marche(v_pokemon) then
    return jsonb_build_object('confie', false, 'raison', 'AU_MARCHE');
  end if;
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

  --  LE PLAFOND SE COMPTE À CHAQUE APPEL, et c'est ce qui fait que deux
  --  dépôts dans un message respectent quand même « deux à la fois » :
  --  le second voit la ligne que le premier vient d'écrire.
  select count(*) into v_nb from pension
   where joueur_id = v_joueur and recupere_le is null;
  if v_nb >= pension_depots_max() then
    return jsonb_build_object('confie', false, 'raison', 'PENSION_PLEINE', 'combien', v_nb);
  end if;

  insert into pension (
    joueur_id, gerant_id, pokemon_id, niveau_au_depot, tarif,
    sujet_id, message_id,
    venait_de, venait_boite, venait_position,
    accepte_le
  ) values (
    v_joueur, v_g.gerant_id, v_pokemon, v_pk.niveau, v_g.tarif,
    v_sujet, v_message,
    v_pk.emplacement, v_pk.boite_no, v_pk.position,
    case when v_g.gerant_id is null then now() else null end
  ) returning id into v_id;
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

--  repart de la 0127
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
        --  ── LE SEXE, POUR LA CARTE DU MESSAGE (0127) ──────────────
        --
        --  « Affiche plutôt la carte comme pour quand on reçoit un
        --  fossile : nom en avant, niveau actuel, sexe, surnom » —
        --  18 décembre. Le sexe ne sortait d'ici pour personne, donc
        --  la planche ne pouvait pas l'écrire dans le marqueur, donc
        --  l'encart ne pouvait pas le montrer.
        --
        --  IL VA DANS LE MARQUEUR, et c'est pour ça qu'il faut qu'il
        --  sorte : l'encart se dessine chez TOUS ceux qui lisent le
        --  sujet, et un visiteur n'a pas le droit d'interroger la
        --  boîte de l'auteur.
        'sexe',      k.sexe,
        'ou',        k.emplacement,
        'boite',     case when k.emplacement = 'boite' then k.boite_no else 0 end,
        'place',     k.position,
        'empeche',   case
          when exists (select 1 from combat
                        where etat = 'ouvert'
                          and (pokemon_id = k.id or adverse_pokemon_id = k.id))
            then 'EN_COMBAT'
          when au_marche(k.id) then 'AU_MARCHE'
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
    'plafond', pension_plafond(),

    --  ── CE QUE LA PLANCHE DOIT SAVOIR POUR BORNER SON CHOIX (0126) ──
    --
    --  `plafond` CI-DESSUS EST CELUI DES NIVEAUX D'UN SÉJOUR — dix. Le
    --  nom était déjà pris quand le plafond du NOMBRE de dépôts a eu
    --  besoin de sortir, d'où `depotsMax`, qui ne se confond avec rien.
    --
    --  `sejours` AU-DESSUS DONNE DÉJÀ LE COMPTE, toutes pensions
    --  confondues : la planche soustrait et sait combien il lui reste
    --  de places. On ne renvoie donc pas le reste tout calculé — ce
    --  serait la même donnée deux fois, et c'est le genre de paire qui
    --  finit par ne plus être d'accord.
    'depotsMax', pension_depots_max()
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;
