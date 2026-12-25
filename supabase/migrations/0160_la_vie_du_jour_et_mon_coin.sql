-- ════════════════════════════════════════════════════════════════════
--  0160 · LA VIE DU JOUR, ET MON COIN
--
--  « J'aimerais améliorer cet encart pour qu'il permette à tout le monde
--  de voir les activités de la journée ou de la veille » — 24 décembre
--  2026.
--
--  ── POURQUOI ON NE LIT PLUS `journal` ───────────────────────────────
--
--  Depuis la 0014, seul le comptoir y écrivait : l'encart annonçait
--  « aujourd'hui » sur un achat vieux de seize jours, pendant que les
--  œufs éclosaient et que les fossiles se réveillaient sans lui. Donner
--  un écrivain à chaque système, c'est autant d'oublis possibles. Ici on
--  lit les tables où l'événement EST DÉJÀ : rien à écrire, rien à
--  oublier, et les derniers jours sont là dès la première lecture.
--
--  ── CE QUI EST PUBLIC, ET CE QUI NE L'EST PAS ───────────────────────
--
--  Tout ce qui sort se lit déjà dans un sujet du forum : un pseudo, un
--  avatar, une espèce, un lieu. Un achat dit le NOMBRE d'objets, jamais
--  la liste ni le prix (0014). Ni courriel, ni solde, ni identifiant de
--  joueur.
-- ════════════════════════════════════════════════════════════════════

create or replace function vie_de_rhode(p jsonb default '{}'::jsonb)
returns jsonb as $$
declare
  v_heures integer := least(greatest(coalesce((p->>'heures')::integer, 72), 1), 168);
  v_lignes jsonb;
begin
  with evenements as (
    --  une personne validée : sa ligne de joueur naît à la validation
    select 'bienvenue'::text as quoi, j.id as joueur, j.pseudo, j.avatar,
           null::integer as espece, false as chromatique, null::integer as nombre,
           j.groupe as detail, null::text as lieu,
           (select s.sujet_id from presentation_suivie s
             where s.forum_user_id = j.forum_user_id
             order by s.sujet_id desc limit 1)::bigint as sujet,
           j.cree_le as quand
      from joueur j
    union all
    --  une capture, au moment où elle se joue
    select 'capture', g.joueur_id, null, null,
           (g.charge->>'especeId')::integer,
           coalesce((g.charge->>'chromatique')::boolean, false), null,
           null, z.nom, g.sujet_id, g.cree_le
      from registre g left join zone z on z.id = g.zone_id
     where g.type = 'capture'
    union all
    --  une éclosion : l'annonce garde l'espèce même si le Pokémon est
    --  parti depuis
    select 'eclosion', o.joueur_id, null, null,
           coalesce(k.espece_id, (a.charge->>'especeId')::integer),
           coalesce(k.chromatique, (a.charge->>'chromatique')::boolean, false), null,
           null, null, a.sujet_id::bigint, o.eclos_le
      from oeuf o
      left join pokemon k on k.id = o.pokemon_id
      left join pension_annonce a on a.message_id = o.eclos_dans and a.quoi = 'eclosion'
     where o.eclos_le is not null
    union all
    select 'fossile', f.joueur_id, null, null, f.espece_obtenue, false, null,
           null, null, f.sujet_id, coalesce(f.annonce_le, f.cree_le)
      from analyse_fossile f
     where f.etat = 'rendue' and f.espece_obtenue is not null
    union all
    select 'achat', c.joueur_id, null, null, null, false,
           (select sum((l->>'quantite')::integer)::integer
              from jsonb_array_elements(c.lignes) l),
           null, null, null, c.cree_le
      from commande c where c.etat = 'servie'
    union all
    --  le marché : l'annonce, puis ce qu'elle devient
    select 'marche_' || m.sorte, m.joueur_id, null, null, k.espece_id,
           coalesce(k.chromatique, false), null, null, null,
           m.sujet_id::bigint, m.cree_le
      from marche_annonce m join pokemon k on k.id = m.pokemon_id
     where m.etat in ('ouverte', 'conclue')
    union all
    select 'marche_conclu', q.joueur_id, null, null, k.espece_id,
           coalesce(k.chromatique, false), null, m.sorte, null,
           m.sujet_id::bigint, m.clos_le
      from marche_annonce m
      join marche_proposition q on q.annonce_id = m.id and q.etat = 'acceptee'
      join pokemon k on k.id = m.pokemon_id
     where m.etat = 'conclue'
    union all
    select 'miracle', x.joueur_id, null, null,
           (x.verdict->'recu'->>'especeId')::integer,
           coalesce((x.verdict->'recu'->>'chromatique')::boolean, false), null,
           null, null, x.sujet_id::bigint, x.fait_le
      from miracle x where x.etat = 'echange'
    union all
    select 'refuge', r.joueur_id, null, null,
           (r.verdict->'recu'->>'especeId')::integer,
           coalesce((r.verdict->'recu'->>'chromatique')::boolean, false), null,
           null, null, r.sujet_id::bigint, r.fait_le
      from refuge_adoption r where r.etat = 'adoption'
    union all
    --  les demandes de RP encore ouvertes : répondre à une demande déjà
    --  prise ne sert à rien
    select case d.quoi when 'libre' then 'rp_libre' else 'rp_demande' end,
           j.id, d.pseudo, coalesce(j.avatar, d.avatar), null, false, null,
           d.type, d.rp_lieu,
           coalesce(d.rp_sujet_id, d.sujet_id)::bigint, d.depose_le
      from rp_demande d left join joueur j on j.forum_user_id = d.forum_user_id
     where d.retire_le is null and d.trouve_le is null and d.rejoint_le is null
    union all
    select 'badge', b.joueur_id, null, null, null, false, null,
           b.arene, null, null, b.obtenu_le
      from badge b
    union all
    select 'evolution', v.joueur_id, null, null, v.vers_espece, false, null,
           null, null, v.sujet_id::bigint, v.faite_le
      from evolution_faite v
  ),
  --  LES RÉCENTES, ET AU MOINS LA DERNIÈRE : un forum calme montre sa
  --  dernière activité avec sa date, il ne montre pas un cadre vide.
  rangees as (
    select e.*, row_number() over (order by e.quand desc, e.quoi) as rang
      from evenements e where e.quand is not null and e.quand <= now()
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'quoi', r.quoi,
           'pseudo', coalesce(r.pseudo, j.pseudo),
           'avatar', coalesce(r.avatar, j.avatar),
           'compte', j.forum_user_id,
           'especeId', r.espece,
           'espece', s.nom_fr,
           'chromatique', r.chromatique,
           'nombre', r.nombre,
           'detail', r.detail,
           'lieu', r.lieu,
           'sujetId', r.sujet,
           'quand', r.quand) order by r.rang), '[]'::jsonb)
    into v_lignes
    from rangees r
    left join joueur j on j.id = r.joueur
    left join espece s on s.id = r.espece
   where r.rang = 1
      or (r.rang <= 200 and r.quand > now() - make_interval(hours => v_heures));

  return jsonb_build_object('maintenant', now(), 'lignes', v_lignes);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function vie_de_rhode(jsonb) from public;
grant execute on function vie_de_rhode(jsonb) to anon, authenticated, service_role;

comment on function vie_de_rhode(jsonb) is
  'Les activités des derniers jours, lues là où elles se passent. '
  'Publique : rien qui ne soit déjà dans un sujet du forum (0160).';

-- ════════════════════════════════════════════════════════════════════
--  MON COIN — un bloc-notes et des favoris, à soi
--
--  « un petit bloc-notes + un endroit où elle garde ses propres liens
--  utiles ». PAR PERSONNAGE, comme le carnet.
--
--  FERMÉES AU NAVIGATEUR : les deux tables ne s'atteignent que par les
--  fonctions, qui partent du jeton. Personne ne lit les notes d'un
--  autre membre.
-- ════════════════════════════════════════════════════════════════════

create table if not exists coin_note (
  joueur_id  uuid primary key references joueur(id) on delete cascade,
  corps      text    not null default '' check (length(corps) <= 20000),
  --  LE NUMÉRO DE LA VERSION, contre l'écrasement : deux onglets ouverts
  --  ne doivent pas s'effacer l'un l'autre sans rien dire.
  version    integer not null default 1 check (version > 0),
  modifie_le timestamptz not null default now()
);

create table if not exists coin_favori (
  id        uuid primary key default gen_random_uuid(),
  joueur_id uuid not null references joueur(id) on delete cascade,
  nom       text not null check (length(nom) between 1 and 80),
  --  `https://`, `http://`, ou une page du forum. Jamais `javascript:`.
  adresse   text not null check (
    length(adresse) <= 500
    and (adresse ~ '^https?://[^[:space:]"''<>]+$'
         or adresse ~ '^/([^/[:space:]"''<>\\][^[:space:]"''<>\\]*)?$')),
  cree_le   timestamptz not null default now(),
  unique (joueur_id, adresse)
);

alter table coin_note enable row level security;
alter table coin_favori enable row level security;
revoke all on coin_note, coin_favori from public, anon, authenticated;

/** De quel personnage on parle : celui du compte de la page s'il est à
 *  l'appelant, sinon celui de la session. */
create or replace function coin_de_qui(p jsonb) returns uuid as $$
  select coalesce(
    (select id from joueur
      where id in (select mes_joueurs())
        and forum_user_id = nullif(p->>'forumUserId', '')::integer),
    case when nullif(p->>'forumUserId', '') is null then joueur_courant() end);
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function mon_coin(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi uuid := coin_de_qui(p);
begin
  if v_moi is null then return null; end if;
  return jsonb_build_object(
    'note', coalesce((select corps from coin_note where joueur_id = v_moi), ''),
    'version', coalesce((select version from coin_note where joueur_id = v_moi), 0),
    'favoris', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'nom', f.nom, 'adresse', f.adresse)
                       order by f.cree_le, f.id)
        from coin_favori f where f.joueur_id = v_moi), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** Garde la note, si personne ne l'a changée depuis `version`. Sinon
 *  rend l'autre texte et n'écrit rien : c'est au joueur de choisir. */
create or replace function coin_noter(p jsonb) returns jsonb as $$
declare
  v_moi     uuid    := coin_de_qui(p);
  v_corps   text    := coalesce(p->>'corps', '');
  v_version integer := coalesce((p->>'version')::integer, 0);
  v_la      coin_note%rowtype;
begin
  if v_moi is null then raise exception 'PAS_DE_PERSONNAGE'; end if;
  if length(v_corps) > 20000 then raise exception 'NOTE_TROP_LONGUE'; end if;

  insert into coin_note (joueur_id, corps, version) values (v_moi, v_corps, 1)
    on conflict (joueur_id) do nothing
    returning * into v_la;
  if found then
    return jsonb_build_object('garde', true, 'version', v_la.version);
  end if;

  select * into v_la from coin_note where joueur_id = v_moi for update;
  if v_la.corps = v_corps then
    return jsonb_build_object('garde', true, 'version', v_la.version);
  end if;
  if v_la.version <> v_version then
    return jsonb_build_object('garde', false, 'version', v_la.version, 'note', v_la.corps);
  end if;
  update coin_note
     set corps = v_corps, version = v_la.version + 1, modifie_le = now()
   where joueur_id = v_moi;
  return jsonb_build_object('garde', true, 'version', v_la.version + 1);
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Ajoute un favori, ou change celui dont on donne l'`id`. La même
 *  adresse deux fois n'en fait qu'un. */
create or replace function coin_garder(p jsonb) returns jsonb as $$
declare
  v_moi     uuid := coin_de_qui(p);
  v_id      uuid := nullif(p->>'id', '')::uuid;
  v_nom     text := left(btrim(regexp_replace(coalesce(p->>'nom', ''), '\s+', ' ', 'g')), 80);
  v_adresse text := btrim(coalesce(p->>'adresse', ''));
begin
  if v_moi is null then raise exception 'PAS_DE_PERSONNAGE'; end if;
  if v_nom = '' then raise exception 'NOM_VIDE'; end if;
  if v_id is not null then
    update coin_favori set nom = v_nom, adresse = v_adresse
     where id = v_id and joueur_id = v_moi;
    if not found then raise exception 'FAVORI_INCONNU'; end if;
  else
    --  Verrou sur le personnage : deux ajouts en même temps ne passent
    --  pas la limite ensemble.
    perform 1 from joueur where id = v_moi for update;
    if (select count(*) from coin_favori where joueur_id = v_moi) >= 60
       and not exists (select 1 from coin_favori
                        where joueur_id = v_moi and adresse = v_adresse) then
      raise exception 'TROP_DE_FAVORIS';
    end if;
    insert into coin_favori (joueur_id, nom, adresse) values (v_moi, v_nom, v_adresse)
      on conflict (joueur_id, adresse) do update set nom = excluded.nom;
  end if;
  return mon_coin(p);
end $$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function coin_retirer(p jsonb) returns jsonb as $$
declare
  v_moi uuid := coin_de_qui(p);
begin
  if v_moi is null then raise exception 'PAS_DE_PERSONNAGE'; end if;
  delete from coin_favori where joueur_id = v_moi and id = nullif(p->>'id', '')::uuid;
  return mon_coin(p);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function coin_de_qui(jsonb), mon_coin(jsonb), coin_noter(jsonb),
  coin_garder(jsonb), coin_retirer(jsonb) from public, anon, authenticated;
grant execute on function mon_coin(jsonb), coin_noter(jsonb), coin_garder(jsonb),
  coin_retirer(jsonb) to authenticated, service_role;
