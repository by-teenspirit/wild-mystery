-- ════════════════════════════════════════════════════════════════════
--  0149 — l'échange miracle (t93)
--
--  « pouvoir échanger 1 de ses pokémons tous les 15j, le MJ passe après
--  notre demande » — 23 décembre 2026.
--
--  ── LES RÈGLES, TELLES QU'ELLE LES A TRANCHÉES ──────────────────────
--
--   1. ce qu'on reçoit vient du Pokédex de Rhode, du PALIER DU JOUEUR,
--      pondéré 6/3/1 comme dans les zones ;
--   2. il arrive au niveau de sa zone d'origine ;
--   3. on ne peut pas envoyer son dernier Pokémon, un Obscur, ni un
--      Pokémon en pension, en combat ou annoncé au marché ; le starter
--      peut partir ;
--   4. quinze jours par personnage, depuis le dernier échange RÉUSSI.
--
--  ── LE TIRAGE N'EST PAS ICI ─────────────────────────────────────────
--
--  La relève tire un Pokémon PAR PALIER, avec le numéro du message pour
--  graine (`src/domaine/miracle.ts`), et les passe tous les trois.
--  C'est la base qui sait le palier du joueur, donc c'est elle qui
--  choisit. Un seul appel, et aucun moment où le palier lu par la relève
--  et celui de la base pourraient ne pas être les mêmes.
--
--  ── LE POKÉMON ENVOYÉ PART VRAIMENT ─────────────────────────────────
--
--  Sa ligne est supprimée : il s'en va chez quelqu'un d'autre, ailleurs
--  dans le monde. Les combats passés le perdent (`on delete set null`,
--  prévu depuis la 0046 pour un Pokémon relâché), ses attaques et ses
--  PV de sujet partent avec lui. Ce qu'il était reste écrit dans le
--  verdict, que le Maître du Jeu cite.
--
--  LE NOUVEAU PREND SA PLACE : même équipe et même rang, ou même boîte
--  et même case. Rien ne bouge autour.
--
--  ── UN MESSAGE NE COMPTE QU'UNE FOIS ────────────────────────────────
--
--  Le verdict est gardé, refus compris. Une relecture le rend au lieu de
--  recommencer : pas de second Pokémon, pas de second refus différent.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · la table ───────────────────────────────────────────────────

create table if not exists miracle (
  message_id bigint  primary key check (message_id > 0),
  sujet_id   integer not null check (sujet_id > 0),
  joueur_id  uuid    not null references joueur(id) on delete cascade,
  etat       text    not null check (etat in ('echange', 'refus')),
  verdict    jsonb   not null,
  fait_le    timestamptz not null default now()
);
create index if not exists miracle_par_joueur
  on miracle (joueur_id, fait_le) where etat = 'echange';

comment on table miracle is
  'Le verdict rendu sur chaque demande d''échange miracle. C''est lui qui '
  'empêche une relecture d''échanger deux fois, et qui compte les quinze jours.';

alter table miracle enable row level security;
revoke all on miracle from anon, authenticated;

--  UN POKÉMON REÇU AU MIRACLE LE DIT DANS LE CARNET.
alter table pokemon drop constraint if exists pokemon_origine_connue;
alter table pokemon add constraint pokemon_origine_connue check (origine in
  ('capture', 'starter', 'oeuf', 'fossile', 'ancienne_equipe', 'autre', 'echange',
   'miracle'));

-- ── 2 · les quinze jours ───────────────────────────────────────────

create or replace function miracle_delai() returns interval as $$
  select interval '15 days';
$$ language sql immutable set search_path = public;

--  LE JOUR OÙ LE PROCHAIN ÉCHANGE S'OUVRE, ou `null` s'il l'est déjà.
create or replace function miracle_prochain(p_joueur uuid) returns timestamptz as $$
  select d from (
    select max(fait_le) + miracle_delai() as d
      from miracle where joueur_id = p_joueur and etat = 'echange'
  ) x where d > now();
$$ language sql stable security definer set search_path = public;

-- ── 3 · l'échange ──────────────────────────────────────────────────

create or replace function miracle_refus(p_motif text, p_plus jsonb default '{}'::jsonb)
returns jsonb as $$
  select jsonb_build_object('etat', 'refus', 'motif', p_motif) || p_plus;
$$ language sql immutable set search_path = public;

create or replace function miracle_echanger(p jsonb) returns jsonb as $$
declare
  v_message bigint  := nullif(p->>'messageId', '')::bigint;
  v_sujet   integer := nullif(p->>'sujetId', '')::integer;
  v_compte  integer := nullif(p->>'forumUserId', '')::integer;
  v_donne   uuid;
  v_deja    jsonb;
  v_joueur  joueur%rowtype;
  v_k       pokemon%rowtype;
  v_motif   text;
  v_prochain timestamptz;
  v_tirage  jsonb;
  v_espece  integer;
  v_niveau  smallint;
  v_carte   jsonb;
  v_nouveau uuid;
  v_verdict jsonb;
begin
  if v_message is null or v_sujet is null or v_compte is null then
    raise exception 'miracle_echanger : paramètres manquants dans %', p::text;
  end if;

  --  ── DÉJÀ TRAITÉ : on redit la même chose ──────────────────────────
  select verdict into v_deja from miracle where message_id = v_message;
  if found then return v_deja; end if;

  select * into v_joueur from joueur where forum_user_id = v_compte for update;
  if not found then raise exception 'COMPTE_NON_LIE'; end if;

  --  UN IDENTIFIANT ABÎMÉ EST UN POKÉMON QUI N'EST PAS À LUI : la page
  --  l'a écrit, donc n'importe qui.
  begin
    v_donne := nullif(p->>'pokemonId', '')::uuid;
  exception when invalid_text_representation then
    v_donne := null;
  end;

  select * into v_k from pokemon where id = v_donne and joueur_id = v_joueur.id for update;
  if not found then
    v_verdict := miracle_refus('PAS_LE_TIEN');
  else
    v_carte := marche_carte(v_k.id);
    v_motif := marche_empeche(v_k.id, false);
    v_prochain := miracle_prochain(v_joueur.id);
    if v_motif is not null then
      v_verdict := miracle_refus(v_motif, jsonb_build_object('carte', v_carte));
    elsif v_prochain is not null then
      v_verdict := miracle_refus('TROP_TOT', jsonb_build_object(
        'carte', v_carte, 'prochain', v_prochain));
    end if;
  end if;

  if v_verdict is null then
    v_tirage := p->'tirages'->(v_joueur.palier::text);
    v_espece := nullif(v_tirage->>'especeId', '')::integer;
    v_niveau := nullif(v_tirage->>'niveau', '')::smallint;
    if v_espece is null or v_niveau is null
       or not exists (select 1 from espece where id = v_espece) then
      --  UN DÉFAUT DE LA RELÈVE, pas un refus : on lève, rien n'est
      --  gardé, et la demande sera relue au passage suivant.
      raise exception 'miracle_echanger : tirage du palier % invalide dans %',
        v_joueur.palier, coalesce(p->>'tirages', 'rien');
    end if;

    delete from pokemon where id = v_k.id;

    insert into pokemon (
      joueur_id, espece_id, niveau, xp, sexe, nature, talent_id, chromatique,
      emplacement, position, boite_no, capture_dans, origine
    ) values (
      v_joueur.id, v_espece, v_niveau, 0,
      coalesce(nullif(v_tirage->>'sexe', ''), 'inconnu'),
      nullif(v_tirage->>'nature', ''),
      nullif(nullif(v_tirage->>'talentId', '')::integer, 0),
      coalesce((v_tirage->>'chromatique')::boolean, false),
      v_k.emplacement, v_k.position, v_k.boite_no, v_message, 'miracle'
    ) returning id into v_nouveau;

    perform poser_les_capacites(v_nouveau);

    insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
    values (v_joueur.id, v_espece, now(), now())
        on conflict (joueur_id, espece_id)
        do update set croise_le  = least(pokedex.croise_le, excluded.croise_le),
                      attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);

    v_verdict := jsonb_build_object(
      'etat', 'echange',
      'donne', v_carte,
      'recu', marche_carte(v_nouveau),
      'ou', jsonb_build_object(
        'equipe', v_k.emplacement = 'equipe',
        'boite', case when v_k.emplacement = 'boite' then v_k.boite_no else 0 end),
      'prochain', now() + miracle_delai());
  end if;

  insert into miracle (message_id, sujet_id, joueur_id, etat, verdict)
  values (v_message, v_sujet, v_joueur.id, v_verdict->>'etat', v_verdict);
  return v_verdict;
end $$ language plpgsql security definer set search_path = public;

-- ── 4 · ce que la page lit ─────────────────────────────────────────

--  PLUSIEURS PERSONNAGES SOUS UNE CONNEXION : celui du compte qui
--  regarde la page, s'il est bien à elle. Même règle que `mon_marche`.
create or replace function mon_miracle(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi uuid;
begin
  select id into v_moi from joueur
   where id in (select mes_joueurs())
     and forum_user_id = (p->>'forumUserId')::integer;
  v_moi := coalesce(v_moi, joueur_courant());
  if v_moi is null then return null; end if;
  return jsonb_build_object(
    'forumUserId', (select forum_user_id from joueur where id = v_moi),
    'palier', (select palier from joueur where id = v_moi),
    'prochain', miracle_prochain(v_moi),
    'pokemon', coalesce((
      select jsonb_agg(marche_carte(k.id) || jsonb_build_object(
        'id', k.id, 'ou', k.emplacement,
        'boite', case when k.emplacement = 'boite' then k.boite_no else 0 end,
        'empeche', marche_empeche(k.id, false)
      ) order by case k.emplacement when 'equipe' then 0 when 'boite' then 1 else 2 end,
                 k.boite_no, k.position, k.id)
      from pokemon k where k.joueur_id = v_moi), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public;

-- ── 5 · les droits ─────────────────────────────────────────────────

revoke all on function miracle_delai(), miracle_prochain(uuid), miracle_refus(text, jsonb),
  miracle_echanger(jsonb), mon_miracle(jsonb)
  from public, anon, authenticated;
grant execute on function miracle_echanger(jsonb) to service_role;
grant execute on function mon_miracle(jsonb) to authenticated, service_role;
