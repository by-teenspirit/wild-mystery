-- ════════════════════════════════════════════════════════════════════
--  0209 · l'arbre généalogique
--
--  « Ce serait cool de rajouter la possibilité de faire un arbre
--  généalogique dans la fiche de liens » — 30 décembre 2026, puis, sur
--  les maquettes : « et si c'est un arbre très complexe ? et si un autre
--  joueur a fait son arbre, est-ce qu'on pourrait proposer d'avoir une
--  vue avec son arbre et une vue reliée aux autres membres ? » — « go ».
--
--  ── CE QUE LA BASE GARDE ───────────────────────────────────────────
--
--  Des PERSONNES, et pas des liens : la famille est surtout faite de
--  PNJ, qui n'ont pas de compte. Chacune a un nom, une génération
--  (-3 les arrière-grands-parents … +2 les petits-enfants, 0 la sienne),
--  le mot de sa place tel que la joueuse l'écrit (« demi-sœur », « tante
--  par alliance »), un côté facultatif (« Côté père »), une image, et,
--  si c'est un personnage du forum, son numéro de membre.
--
--  ── CE QU'ELLE NE FAIT PAS ─────────────────────────────────────────
--
--  Elle ne DÉDUIT aucune parenté. « La mère de ma demi-sœur est-elle ma
--  mère ? » : une règle se tromperait souvent, et sans le dire. La vue
--  reliée ne montre que ce que chacune a écrit ; quand deux joueuses ne
--  disent pas la même chose, la page le montre (`src/navigateur/
--  arbre-genealogique.ts`). Et rien ne s'écrit dans l'arbre de quelqu'un sans elle :
--  la réciproque est PROPOSÉE dans son carnet, jamais posée.
--
--  ── PUBLIC, COMME LA FICHE ─────────────────────────────────────────
--
--  L'arbre s'affiche sur la fiche publiée, qu'un invité peut lire. Sa
--  lecture est donc ouverte, y compris sans session — seulement pour un
--  arbre que sa joueuse montre. L'écriture, elle, ne vaut que pour ses
--  propres personnages (`mes_joueurs`).
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · les tables ──────────────────────────────────────────────────

create table if not exists arbre (
  joueur_id uuid primary key references joueur (id) on delete cascade,
  --  L'ONGLET « FAMILLE » SE MONTRE, ou pas. Un arbre en chantier n'a
  --  pas à s'afficher sur la fiche.
  montre    boolean not null default true
);

create table if not exists arbre_personne (
  id             bigint generated always as identity primary key,
  joueur_id      uuid     not null references joueur (id) on delete cascade,
  nom            text     not null check (length(btrim(nom)) between 1 and 60),
  generation     smallint not null check (generation between -3 and 2),
  etiquette      text     not null check (length(btrim(etiquette)) between 1 and 40),
  cote           text     not null default '' check (length(cote) <= 30),
  image          text     not null default '' check (
                   image = '' or (image ~ '^https://' and length(image) <= 400)),
  --  UN PERSONNAGE DU FORUM : son nom mène à son profil, et il entre
  --  dans la vue reliée. Un identifiant de forum, comme `lien` (0034) :
  --  on peut y mettre quelqu'un qui n'a pas encore de carnet.
  cible_forum_id integer  check (cible_forum_id is null or cible_forum_id > 0),
  parti          boolean  not null default false,
  ordre          smallint not null default 0
);

create index if not exists arbre_personne_joueur_idx on arbre_personne (joueur_id, ordre);
create index if not exists arbre_personne_cible_idx on arbre_personne (cible_forum_id)
  where cible_forum_id is not null;

--  QUARANTE PERSONNES au plus, comme les soixante liens d'une fiche : de
--  quoi un arbre très chargé, pas de quoi une page qui ne se lit plus.
drop trigger if exists arbre_personne_pas_trop on arbre_personne;
create trigger arbre_personne_pas_trop before insert on arbre_personne
  for each row execute function fiche_pas_trop_de_lignes(40);

alter table arbre enable row level security;
alter table arbre_personne enable row level security;
revoke all on table arbre, arbre_personne from public, anon, authenticated;

comment on table arbre_personne is
  'Les personnes de l''arbre généalogique d''un personnage (0209). Des '
  'personnes et pas des liens : la famille est surtout faite de PNJ.';

-- ── 2 · les siens ───────────────────────────────────────────────────

/** Le joueur derrière un numéro de membre, s'il est à la session. */
create or replace function arbre_a_moi(p_forum integer) returns uuid as $$
  select j.id from joueur j
   where j.forum_user_id = p_forum and j.id in (select mes_joueurs())
   limit 1
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function arbre_a_moi(integer) from public;

/** Les personnes d'un arbre, dans l'ordre, en JSON. */
create or replace function arbre_personnes(p_joueur uuid) returns jsonb as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'nom',        a.nom,
           'generation', a.generation,
           'etiquette',  a.etiquette,
           'cote',       a.cote,
           --  L'IMAGE DU MEMBRE quand la joueuse n'en a pas mis : celle
           --  que sa fiche prend, comme pour les liens (0177).
           'image',      case when a.image <> '' then a.image
                              else coalesce(fiche_image(c.avatar), '') end,
           'cible',      a.cible_forum_id,
           'aUnArbre',   coalesce(c.a_un_arbre, false),
           'parti',      a.parti
         ) order by a.generation, a.ordre, a.id), '[]'::jsonb)
    from arbre_personne a
    left join lateral (
      select j.avatar,
             exists (select 1 from arbre_personne x join arbre r on r.joueur_id = x.joueur_id
                      where x.joueur_id = j.id and r.montre) as a_un_arbre
        from joueur j where j.forum_user_id = a.cible_forum_id
       order by j.id limit 1
    ) c on a.cible_forum_id is not null
   where a.joueur_id = p_joueur
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function arbre_personnes(uuid) from public;

/** p = { forumUserId } → { montre, personnes } — pour le carnet. */
create or replace function mon_arbre(p jsonb) returns jsonb as $$
declare
  v_joueur uuid := arbre_a_moi(nullif(p->>'forumUserId', '')::integer);
begin
  if v_joueur is null then raise exception 'PAS_A_TOI'; end if;
  return jsonb_build_object(
    'montre', coalesce((select montre from arbre where joueur_id = v_joueur), true),
    'personnes', arbre_personnes(v_joueur));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** p = { forumUserId, montre, personnes: [...] } — l'arbre entier
 *  remplace l'ancien, d'un seul geste : l'ordre est celui de la liste.
 *  Rend { montre, personnes } relu. */
create or replace function ecrire_mon_arbre(p jsonb) returns jsonb as $$
declare
  v_joueur uuid := arbre_a_moi(nullif(p->>'forumUserId', '')::integer);
  v_liste  jsonb := coalesce(p->'personnes', '[]'::jsonb);
  v_x      jsonb;
  v_i      integer := 0;
  v_gen    integer;
  v_cible  integer;
  v_image  text;
begin
  if v_joueur is null then raise exception 'PAS_A_TOI'; end if;
  if jsonb_typeof(v_liste) <> 'array' then raise exception 'LISTE'; end if;
  if jsonb_array_length(v_liste) > 40 then raise exception 'TROP_DE_LIGNES'; end if;

  delete from arbre_personne where joueur_id = v_joueur;
  for v_x in select * from jsonb_array_elements(v_liste) loop
    if length(btrim(coalesce(v_x->>'nom', ''))) not between 1 and 60 then
      raise exception 'NOM';
    end if;
    if length(btrim(coalesce(v_x->>'etiquette', ''))) not between 1 and 40 then
      raise exception 'ETIQUETTE';
    end if;
    begin
      v_gen := (v_x->>'generation')::integer;
    exception when others then
      raise exception 'GENERATION';
    end;
    if v_gen is null or v_gen not between -3 and 2 then raise exception 'GENERATION'; end if;
    v_image := btrim(coalesce(v_x->>'image', ''));
    if v_image <> '' and (v_image !~ '^https://' or length(v_image) > 400) then
      raise exception 'IMAGE';
    end if;
    begin
      v_cible := nullif(v_x->>'cible', '')::integer;
    exception when others then
      v_cible := null;
    end;
    if v_cible is not null and v_cible <= 0 then v_cible := null; end if;
    insert into arbre_personne
      (joueur_id, nom, generation, etiquette, cote, image, cible_forum_id, parti, ordre)
    values (v_joueur, btrim(v_x->>'nom'), v_gen, btrim(v_x->>'etiquette'),
            left(btrim(coalesce(v_x->>'cote', '')), 30), v_image, v_cible,
            coalesce((v_x->>'parti')::boolean, false), v_i);
    v_i := v_i + 1;
  end loop;

  insert into arbre (joueur_id, montre)
  values (v_joueur, coalesce((p->>'montre')::boolean, true))
  on conflict (joueur_id) do update set montre = excluded.montre;

  return mon_arbre(jsonb_build_object('forumUserId', p->>'forumUserId'));
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── 3 · ce que la fiche publiée lit ─────────────────────────────────

/** p = { forumUserId } → { pseudo, avatar, personnes } ou `null` quand
 *  il n'y a pas d'arbre montré. Ouvert à tous : la fiche l'est. */
create or replace function arbre_de(p jsonb) returns jsonb as $$
declare
  v_j record;
begin
  select j.id, j.pseudo, coalesce(fiche_image(j.avatar), '') as avatar into v_j
    from joueur j
   where j.forum_user_id = nullif(p->>'forumUserId', '')::integer
   order by j.id limit 1;
  if v_j.id is null
     or not exists (select 1 from arbre where joueur_id = v_j.id and montre)
     or not exists (select 1 from arbre_personne where joueur_id = v_j.id) then
    return null;
  end if;
  return jsonb_build_object('pseudo', v_j.pseudo, 'avatar', v_j.avatar,
                            'personnes', arbre_personnes(v_j.id));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** p = { forumUserId } → { noeuds: [...], traits: [...] }
 *
 *  LA FAMILLE JOUÉE AUTOUR D'UN PERSONNAGE : les personnages du forum
 *  reliés, de proche en proche, par les parentés écrites dans les
 *  arbres montrés — les leurs et ceux des autres. Trois pas au plus et
 *  trente personnages : au-delà, ce n'est plus sa famille, c'est le
 *  forum. Chaque trait garde QUI l'a écrit (`de`) : deux joueuses qui se
 *  mettent l'une l'autre dans leur arbre font deux traits, et la page
 *  sait s'ils disent la même chose. */
create or replace function famille_sur_le_forum(p jsonb) returns jsonb as $$
declare
  v_moi integer := nullif(p->>'forumUserId', '')::integer;
begin
  if v_moi is null or v_moi <= 0 then return null; end if;
  return (
    with recursive
    traits as (
      select j.forum_user_id as de, a.cible_forum_id as vers, a.etiquette, a.generation
        from arbre_personne a
        join arbre r on r.joueur_id = a.joueur_id and r.montre
        join joueur j on j.id = a.joueur_id
       where a.cible_forum_id is not null and j.forum_user_id is not null
         and a.cible_forum_id <> j.forum_user_id
    ),
    proches(forum, pas) as (
      select v_moi, 0
      union
      select case when t.de = pr.forum then t.vers else t.de end, pr.pas + 1
        from proches pr
        join traits t on pr.forum in (t.de, t.vers)
       where pr.pas < 3
    ),
    retenus as (
      select forum, min(pas) as pas from proches group by forum
       order by min(pas), forum limit 30
    )
    select case when count(*) filter (where true) = 0 then null else
      jsonb_build_object(
        'noeuds', (
          select coalesce(jsonb_agg(jsonb_build_object(
                   'forumUserId', r.forum,
                   'pseudo', coalesce(j.pseudo,
                     (select a.nom from arbre_personne a where a.cible_forum_id = r.forum
                       order by a.id limit 1), ''),
                   'avatar', coalesce(fiche_image(j.avatar), ''),
                   'aUnArbre', exists (select 1 from arbre_personne x
                                         join arbre ar on ar.joueur_id = x.joueur_id
                                        where x.joueur_id = j.id and ar.montre),
                   'pas', r.pas) order by r.pas, r.forum), '[]'::jsonb)
            from retenus r
            left join lateral (select jj.id, jj.pseudo, jj.avatar from joueur jj
                                where jj.forum_user_id = r.forum order by jj.id limit 1) j on true),
        'traits', (
          select coalesce(jsonb_agg(jsonb_build_object(
                   'de', t.de, 'vers', t.vers, 'etiquette', t.etiquette,
                   'generation', t.generation) order by t.de, t.vers), '[]'::jsonb)
            from traits t
           where t.de in (select forum from retenus) and t.vers in (select forum from retenus)))
    end
      from traits t where v_moi in (t.de, t.vers)
  );
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 4 · la réciproque, proposée ─────────────────────────────────────

/** p = { forumUserId } → [{ forumUserId, pseudo, avatar, etiquette,
 *  generation }] : les personnages qui ont mis celui-ci dans leur arbre,
 *  et qu'il n'a pas encore dans le sien. Le carnet les PROPOSE ; rien
 *  ne s'écrit sans un geste de la joueuse. */
create or replace function arbre_propositions(p jsonb) returns jsonb as $$
declare
  v_forum  integer := nullif(p->>'forumUserId', '')::integer;
  v_joueur uuid := arbre_a_moi(v_forum);
begin
  if v_joueur is null then raise exception 'PAS_A_TOI'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'forumUserId', j.forum_user_id,
             'pseudo',      j.pseudo,
             'avatar',      coalesce(fiche_image(j.avatar), ''),
             'etiquette',   a.etiquette,
             'generation',  a.generation) order by j.pseudo)
      from arbre_personne a
      join arbre r on r.joueur_id = a.joueur_id and r.montre
      join joueur j on j.id = a.joueur_id
     where a.cible_forum_id = v_forum
       and j.forum_user_id is not null
       and j.id <> v_joueur
       and not exists (select 1 from arbre_personne m
                        where m.joueur_id = v_joueur and m.cible_forum_id = j.forum_user_id)
  ), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── les droits ──────────────────────────────────────────────────────

revoke all on function arbre_personnes(uuid) from anon, authenticated;
revoke all on function arbre_a_moi(integer) from anon, authenticated;

revoke all on function mon_arbre(jsonb) from public;
revoke all on function mon_arbre(jsonb) from anon;
grant execute on function mon_arbre(jsonb) to authenticated, service_role;

revoke all on function ecrire_mon_arbre(jsonb) from public;
revoke all on function ecrire_mon_arbre(jsonb) from anon;
grant execute on function ecrire_mon_arbre(jsonb) to authenticated, service_role;

revoke all on function arbre_propositions(jsonb) from public;
revoke all on function arbre_propositions(jsonb) from anon;
grant execute on function arbre_propositions(jsonb) to authenticated, service_role;

revoke all on function arbre_de(jsonb) from public;
grant execute on function arbre_de(jsonb) to anon, authenticated, service_role;

revoke all on function famille_sur_le_forum(jsonb) from public;
grant execute on function famille_sur_le_forum(jsonb) to anon, authenticated, service_role;
