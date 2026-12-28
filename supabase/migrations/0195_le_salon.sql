-- ════════════════════════════════════════════════════════════════════
--  0195 · Le salon
--
--  « Rajoute un bloc sur le forum […] et fait un truc plus intéressant
--  que juste la Chatbox, faudrait un endroit où les gens ont vraiment
--  envie de discuter. » — 28 décembre. Maquettes « Le salon —
--  maquettes », validées le même jour.
--
--  Un volet, sur toutes les pages du forum :
--  · LE FIL : la vie de Rhode (`vie_de_rhode`, 0160/0188) et les annonces
--    du staff. On y réagit, on n'y écrit pas.
--  · LES SALONS : créés par le staff, un sujet chacun ; et des
--    conversations à deux. Les messages s'effacent au bout de 30 jours.
--  · On tague quelqu'un : il est prévenu même s'il a coupé ses
--    notifications.
--  · Chacun choisit ce qui le prévient : la vie de Rhode, les annonces,
--    tous les salons ou certains.
--
--  Pas de Discord (décidé le 28 décembre). Pas de temps réel : le volet
--  relit à intervalles, moins souvent quand il est replié.
--
--  PAS D'ÉCRITURE DIRECTE : RLS active sans politique, droits retirés.
--  Tout passe par les fonctions, qui disent qui parle (`salon_moi`), qui
--  est du staff (`est_staff`), et qui effacent ce qui a plus de 30 jours.
-- ════════════════════════════════════════════════════════════════════

create table if not exists salon (
  id          integer generated always as identity primary key,
  nom         text    not null check (length(btrim(nom)) between 1 and 30),
  description text    not null default '' check (length(description) <= 120),
  ordre       integer not null default 0,
  staff_seul  boolean not null default false,
  archive     boolean not null default false,
  cree_le     timestamptz not null default now()
);

create table if not exists salon_message (
  id        bigint generated always as identity primary key,
  salon_id  integer references salon(id) on delete cascade,
  a_deux    text check (a_deux ~ '^[0-9a-f-]{36}:[0-9a-f-]{36}$'),
  auteur    uuid not null references joueur(id) on delete cascade,
  texte     text not null check (length(btrim(texte)) between 1 and 1000),
  repond_a  bigint references salon_message(id) on delete set null,
  mentions  uuid[] not null default '{}',
  le        timestamptz not null default now(),
  check ((salon_id is null) <> (a_deux is null))
);
create index if not exists salon_message_salon on salon_message (salon_id, id desc);
create index if not exists salon_message_deux on salon_message (a_deux, id desc);
create index if not exists salon_message_le on salon_message (le);

create table if not exists salon_annonce (
  id     bigint generated always as identity primary key,
  auteur uuid not null references joueur(id) on delete cascade,
  texte  text not null check (length(btrim(texte)) between 1 and 1000),
  le     timestamptz not null default now()
);

--  Une réaction : sur une ligne de la vie de Rhode (`vie:<clé>`) ou une
--  annonce (`annonce:<id>`). Le mot est pris dans une liste fermée.
create table if not exists salon_reaction (
  cible     text not null check (cible ~ '^(vie|annonce):[A-Za-z0-9:._-]{1,120}$'),
  joueur_id uuid not null references joueur(id) on delete cascade,
  mot       text not null check (mot in ('bravo', 'chanceux', 'enfin', 'interesse')),
  le        timestamptz not null default now(),
  primary key (cible, joueur_id, mot)
);

--  Jusqu'où chacun a lu : `fil`, `salon:<id>` ou `deux:<clé>`.
create table if not exists salon_lu (
  joueur_id uuid not null references joueur(id) on delete cascade,
  ou        text not null,
  jusqu     timestamptz not null default now(),
  primary key (joueur_id, ou)
);

create table if not exists salon_reglage (
  joueur_id      uuid primary key references joueur(id) on delete cascade,
  vie            boolean   not null default true,
  annonces       boolean   not null default true,
  salons_coupes  integer[] not null default '{}'
);

alter table salon enable row level security;
alter table salon_message enable row level security;
alter table salon_annonce enable row level security;
alter table salon_reaction enable row level security;
alter table salon_lu enable row level security;
alter table salon_reglage enable row level security;
revoke all on salon, salon_message, salon_annonce, salon_reaction, salon_lu, salon_reglage
  from anon, authenticated;

--  Les quatre salons de départ. Le staff les renomme, les range ou les
--  archive ensuite comme il veut.
insert into salon (nom, description, ordre)
select * from (values
  ('Papoter', 'De tout et de rien.', 1),
  ('Chercher un RP', 'On cherche quelqu''un pour écrire.', 2),
  ('Pokémon', 'Les jeux, les cartes, les théories.', 3),
  ('Entraide', 'Une question sur le forum, le code.', 4)
) v(nom, description, ordre)
where not exists (select 1 from salon);

-- ── qui parle ───────────────────────────────────────────────────────

/** Le personnage `forumUserId`, s'il est à la personne connectée. */
create or replace function salon_moi(p jsonb) returns uuid as $$
  select id from joueur
   where id in (select mes_joueurs())
     and forum_user_id = nullif(p->>'forumUserId', '')::integer
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function salon_cle_a_deux(a uuid, b uuid) returns text as $$
  select least(a::text, b::text) || ':' || greatest(a::text, b::text)
$$ language sql immutable;

/** Ce qui a plus de 30 jours s'en va. Appelée à chaque écriture. */
create or replace function salon_menage() returns void as $$
  delete from salon_message where le < now() - interval '30 days';
  delete from salon_annonce where le < now() - interval '30 days';
  delete from salon_reaction where le < now() - interval '30 days';
$$ language sql security definer set search_path = public, pg_temp;

/** Un message, tel que le volet le montre. */
create or replace function salon_message_json(m salon_message) returns jsonb as $$
  select jsonb_build_object(
    'id', m.id, 'auteur', m.auteur, 'pseudo', j.pseudo, 'avatar', j.avatar,
    'texte', m.texte, 'repondA', m.repond_a, 'le', m.le,
    'mentions', to_jsonb(m.mentions))
    from joueur j where j.id = m.auteur
$$ language sql stable security definer set search_path = public, pg_temp;

-- ── lire ────────────────────────────────────────────────────────────

/** Le volet : la liste des salons et des conversations, les annonces,
 *  les réactions, les réglages, et les messages de l'endroit ouvert.
 *
 *  p = { forumUserId, ou: 'fil' | 'salon:<id>' | 'deux:<joueurId>',
 *        apres: <id du dernier message vu>, cherche: <début de pseudo> } */
create or replace function le_salon(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi     uuid := salon_moi(p);
  v_ou      text := coalesce(p->>'ou', 'fil');
  v_apres   bigint := coalesce(nullif(p->>'apres', '')::bigint, 0);
  v_cherche text := lower(btrim(coalesce(p->>'cherche', '')));
  v_salon   integer;
  v_deux    text;
  v_avec    uuid;
  v_messages jsonb := '[]'::jsonb;
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;

  if v_ou like 'salon:%' then
    begin v_salon := split_part(v_ou, ':', 2)::integer; exception when others then v_salon := null; end;
    if not exists (select 1 from salon where id = v_salon and not archive) then
      v_ou := 'fil'; v_salon := null;
    end if;
  elsif v_ou like 'deux:%' then
    begin v_avec := split_part(v_ou, ':', 2)::uuid; exception when others then v_avec := null; end;
    if v_avec is null or v_avec = v_moi or not exists (select 1 from joueur where id = v_avec) then
      v_ou := 'fil';
    else
      v_deux := salon_cle_a_deux(v_moi, v_avec);
    end if;
  else
    v_ou := 'fil';
  end if;

  if v_salon is not null or v_deux is not null then
    select coalesce(jsonb_agg(salon_message_json(m) order by m.id), '[]'::jsonb) into v_messages
      from (select * from salon_message
             where (salon_id = v_salon or a_deux = v_deux)
               and id > v_apres and le > now() - interval '30 days'
             order by id desc limit 150) m;
  end if;

  return jsonb_build_object(
    'ou', v_ou,
    'moi', (select jsonb_build_object('id', j.id, 'pseudo', j.pseudo, 'staff', est_staff())
              from joueur j where j.id = v_moi),
    'salons', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'nom', s.nom, 'description', s.description,
               'staffSeul', s.staff_seul,
               'nonLus', (select count(*) from salon_message m
                           where m.salon_id = s.id and m.auteur <> v_moi
                             and m.le > coalesce((select jusqu from salon_lu
                                                   where joueur_id = v_moi and ou = 'salon:' || s.id),
                                                 now() - interval '30 days')))
             order by s.ordre, s.id)
        from salon s where not s.archive), '[]'::jsonb),
    'deux', coalesce((
      select jsonb_agg(jsonb_build_object('avec', c.avec, 'pseudo', j.pseudo, 'avatar', j.avatar,
                                          'nonLus', c.non_lus) order by c.dernier desc)
        from (select case when split_part(m.a_deux, ':', 1) = v_moi::text
                          then split_part(m.a_deux, ':', 2) else split_part(m.a_deux, ':', 1) end::uuid as avec,
                     max(m.id) as dernier,
                     count(*) filter (where m.auteur <> v_moi and m.le > coalesce(
                       (select jusqu from salon_lu where joueur_id = v_moi and ou = 'deux:' || m.a_deux),
                       now() - interval '30 days')) as non_lus
                from salon_message m
               where m.a_deux like '%' || v_moi::text || '%'
               group by 1) c
        join joueur j on j.id = c.avec), '[]'::jsonb),
    'annonces', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'texte', a.texte, 'pseudo', j.pseudo, 'le', a.le)
                       order by a.id desc)
        from salon_annonce a join joueur j on j.id = a.auteur
       where a.le > now() - interval '30 days'), '[]'::jsonb),
    'reactions', coalesce((
      select jsonb_object_agg(r.cible, r.mots)
        from (select cible, jsonb_object_agg(mot, jsonb_build_object('n', n, 'moi', moi)) as mots
                from (select cible, mot, count(*) as n, bool_or(joueur_id = v_moi) as moi
                        from salon_reaction where le > now() - interval '30 days'
                       group by cible, mot) x
               group by cible) r), '{}'::jsonb),
    'reglages', coalesce((
      select jsonb_build_object('vie', g.vie, 'annonces', g.annonces, 'salonsCoupes', to_jsonb(g.salons_coupes))
        from salon_reglage g where g.joueur_id = v_moi),
      jsonb_build_object('vie', true, 'annonces', true, 'salonsCoupes', '[]'::jsonb)),
    'messages', v_messages,
    'trouves', case when length(v_cherche) < 1 then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('id', j.id, 'pseudo', j.pseudo, 'avatar', j.avatar)
                       order by j.pseudo)
        from (select * from joueur
               where id <> v_moi and lower(pseudo) like v_cherche || '%'
               order by pseudo limit 8) j), '[]'::jsonb) end);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** Ce qui a changé depuis `depuis`, pour la bulle : les messages qui
 *  préviennent selon les réglages, toujours les mentions, les annonces
 *  et la vie de Rhode si elles ne sont pas coupées. Léger : la bulle le
 *  demande sur toutes les pages. */
create or replace function salon_nouvelles(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi    uuid := salon_moi(p);
  v_depuis timestamptz;
  v_reg    salon_reglage%rowtype;
  v_vie    jsonb;
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;
  begin
    v_depuis := greatest(coalesce((p->>'depuis')::timestamptz, now() - interval '1 day'),
                         now() - interval '30 days');
  exception when others then
    v_depuis := now() - interval '1 day';
  end;
  select * into v_reg from salon_reglage where joueur_id = v_moi;
  v_reg.vie := coalesce(v_reg.vie, true);
  v_reg.annonces := coalesce(v_reg.annonces, true);
  v_reg.salons_coupes := coalesce(v_reg.salons_coupes, '{}');

  v_vie := case when v_reg.vie then vie_de_rhode(jsonb_build_object('heures', 48)) else null end;

  return jsonb_build_object(
    'maintenant', now(),
    'nouvelles', coalesce((
      select jsonb_agg(t.n order by t.le) from (
        select * from (
          select jsonb_build_object(
                   'genre', case when v_moi = any(m.mentions) then 'mention' else 'message' end,
                   'ou', case when m.salon_id is not null then 'salon:' || m.salon_id
                              else 'deux:' || m.auteur end,
                   'nom', coalesce(s.nom, j.pseudo), 'pseudo', j.pseudo,
                   'texte', left(m.texte, 120), 'le', m.le) as n, m.le as le
            from salon_message m
            join joueur j on j.id = m.auteur
            left join salon s on s.id = m.salon_id
           where m.le > v_depuis and m.auteur <> v_moi
             and (v_moi = any(m.mentions)
                  or (m.salon_id is not null and not (m.salon_id = any(v_reg.salons_coupes))
                      and not s.archive)
                  or (m.a_deux is not null and m.a_deux like '%' || v_moi::text || '%'))
          union all
          select jsonb_build_object('genre', 'annonce', 'ou', 'fil', 'nom', 'Annonce du staff',
                                    'pseudo', j.pseudo, 'texte', left(a.texte, 120), 'le', a.le), a.le
            from salon_annonce a join joueur j on j.id = a.auteur
           where v_reg.annonces and a.le > v_depuis and a.auteur <> v_moi
          union all
          select jsonb_build_object('genre', 'vie', 'ou', 'fil', 'nom', 'La vie de Rhode',
                                    'ligne', l, 'le', l->>'quand'), (l->>'quand')::timestamptz
            from jsonb_array_elements(coalesce(v_vie->'lignes', '[]'::jsonb)) l
           where (l->>'quand')::timestamptz > v_depuis
        ) u order by u.le desc limit 30
      ) t), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── écrire ──────────────────────────────────────────────────────────

/** p = { forumUserId, ou: 'salon:<id>' | 'deux:<joueurId>', texte,
 *        repondA?, mentions?: [joueurId], tagueLeStaff? } */
create or replace function salon_dire(p jsonb) returns jsonb as $$
declare
  v_moi      uuid := salon_moi(p);
  v_ou       text := coalesce(p->>'ou', '');
  v_texte    text := btrim(coalesce(p->>'texte', ''));
  v_salon    salon%rowtype;
  v_avec     uuid;
  v_repond   bigint;
  v_mentions uuid[];
  v_id       bigint;
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;
  if length(v_texte) not between 1 and 1000 then return jsonb_build_object('erreur', 'texte'); end if;
  if (select count(*) from salon_message where auteur = v_moi and le > now() - interval '1 minute') >= 20 then
    return jsonb_build_object('erreur', 'trop-vite');
  end if;

  begin
    v_repond := nullif(p->>'repondA', '')::bigint;
  exception when others then v_repond := null;
  end;

  --  Les tagués : des joueurs qui existent, cinq au plus.
  select coalesce(array_agg(distinct j.id), '{}') into v_mentions
    from jsonb_array_elements_text(coalesce(p->'mentions', '[]'::jsonb)) t(v)
    join joueur j on j.id::text = t.v
   where j.id <> v_moi;
  if array_length(v_mentions, 1) > 5 then v_mentions := v_mentions[1:5]; end if;
  --  « @staff » prévient tout le staff, en plus des cinq.
  if coalesce((p->>'tagueLeStaff')::boolean, false) then
    select v_mentions || coalesce(array_agg(distinct j.id), '{}') into v_mentions
      from staff s join joueur j on j.forum_user_id = s.forum_user_id
     where j.id <> v_moi and not (j.id = any(v_mentions));
  end if;

  if v_ou like 'salon:%' then
    begin
      select * into v_salon from salon where id = split_part(v_ou, ':', 2)::integer;
    exception when others then v_salon := null;
    end;
    if v_salon.id is null or v_salon.archive then return jsonb_build_object('erreur', 'salon'); end if;
    if v_salon.staff_seul and not est_staff() then return jsonb_build_object('erreur', 'staff-seul'); end if;
    if v_repond is not null and not exists (select 1 from salon_message where id = v_repond and salon_id = v_salon.id) then
      v_repond := null;
    end if;
    insert into salon_message (salon_id, auteur, texte, repond_a, mentions)
    values (v_salon.id, v_moi, v_texte, v_repond, v_mentions) returning id into v_id;
  elsif v_ou like 'deux:%' then
    begin v_avec := split_part(v_ou, ':', 2)::uuid; exception when others then v_avec := null; end;
    if v_avec is null or v_avec = v_moi or not exists (select 1 from joueur where id = v_avec) then
      return jsonb_build_object('erreur', 'salon');
    end if;
    if v_repond is not null and not exists (
      select 1 from salon_message where id = v_repond and a_deux = salon_cle_a_deux(v_moi, v_avec)) then
      v_repond := null;
    end if;
    insert into salon_message (a_deux, auteur, texte, repond_a, mentions)
    values (salon_cle_a_deux(v_moi, v_avec), v_moi, v_texte, v_repond, v_mentions) returning id into v_id;
  else
    return jsonb_build_object('erreur', 'salon');
  end if;

  perform salon_menage();
  return jsonb_build_object('id', v_id);
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Ajoute ou retire une réaction. p = { forumUserId, cible, mot } */
create or replace function salon_reagir(p jsonb) returns jsonb as $$
declare
  v_moi   uuid := salon_moi(p);
  v_cible text := coalesce(p->>'cible', '');
  v_mot   text := coalesce(p->>'mot', '');
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;
  if v_cible !~ '^(vie|annonce):[A-Za-z0-9:._-]{1,120}$'
     or v_mot not in ('bravo', 'chanceux', 'enfin', 'interesse') then
    return jsonb_build_object('erreur', 'reaction');
  end if;
  if exists (select 1 from salon_reaction where cible = v_cible and joueur_id = v_moi and mot = v_mot) then
    delete from salon_reaction where cible = v_cible and joueur_id = v_moi and mot = v_mot;
    return jsonb_build_object('moi', false);
  end if;
  insert into salon_reaction (cible, joueur_id, mot) values (v_cible, v_moi, v_mot);
  perform salon_menage();
  return jsonb_build_object('moi', true);
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** « J'ai lu jusqu'ici. » p = { forumUserId, ou } */
create or replace function salon_vu(p jsonb) returns boolean as $$
declare
  v_moi uuid := salon_moi(p);
  v_ou  text := coalesce(p->>'ou', '');
begin
  if v_moi is null then return false; end if;
  if v_ou ~ '^deux:[0-9a-f-]{36}$' then
    v_ou := 'deux:' || salon_cle_a_deux(v_moi, split_part(v_ou, ':', 2)::uuid);
  elsif v_ou !~ '^(fil|salon:[0-9]{1,9})$' then
    return false;
  end if;
  insert into salon_lu (joueur_id, ou, jusqu) values (v_moi, v_ou, now())
  on conflict (joueur_id, ou) do update set jusqu = now();
  return true;
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** p = { forumUserId, vie, annonces, salonsCoupes: [id] } */
create or replace function salon_regler(p jsonb) returns jsonb as $$
declare
  v_moi uuid := salon_moi(p);
  v_coupes integer[];
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;
  select coalesce(array_agg(distinct s.id), '{}') into v_coupes
    from jsonb_array_elements_text(coalesce(p->'salonsCoupes', '[]'::jsonb)) t(v)
    join salon s on s.id::text = t.v;
  insert into salon_reglage (joueur_id, vie, annonces, salons_coupes)
  values (v_moi, coalesce((p->>'vie')::boolean, true), coalesce((p->>'annonces')::boolean, true), v_coupes)
  on conflict (joueur_id) do update
    set vie = excluded.vie, annonces = excluded.annonces, salons_coupes = excluded.salons_coupes;
  return jsonb_build_object('vie', coalesce((p->>'vie')::boolean, true),
                            'annonces', coalesce((p->>'annonces')::boolean, true),
                            'salonsCoupes', to_jsonb(v_coupes));
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── le staff ────────────────────────────────────────────────────────

/** Crée ou modifie un salon. p = { id?, nom, description, staffSeul, archive } */
create or replace function salon_enregistrer(p jsonb) returns jsonb as $$
declare
  v_id  integer;
  v_nom text := btrim(coalesce(p->>'nom', ''));
  v_desc text := btrim(coalesce(p->>'description', ''));
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  if length(v_nom) not between 1 and 30 then raise exception 'NOM'; end if;
  if length(v_desc) > 120 then raise exception 'DESCRIPTION'; end if;
  begin v_id := nullif(p->>'id', '')::integer; exception when others then raise exception 'SALON_INCONNU'; end;
  if v_id is null then
    insert into salon (nom, description, staff_seul, ordre)
    values (v_nom, v_desc, coalesce((p->>'staffSeul')::boolean, false),
            coalesce((select max(ordre) from salon), 0) + 1)
    returning id into v_id;
  else
    update salon set nom = v_nom, description = v_desc,
                     staff_seul = coalesce((p->>'staffSeul')::boolean, staff_seul),
                     archive = coalesce((p->>'archive')::boolean, archive)
     where id = v_id;
    if not found then raise exception 'SALON_INCONNU'; end if;
  end if;
  return jsonb_build_object('id', v_id);
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Monte (-1) ou descend (+1) un salon d'une place. */
create or replace function salon_deplacer(p jsonb) returns boolean as $$
declare
  v_id    integer := (p->>'id')::integer;
  v_sens  integer := sign(coalesce((p->>'sens')::integer, 0));
  v_ids   integer[];
  v_place integer;
  v_autre integer;
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  select array_agg(id order by ordre, id) into v_ids from salon where not archive;
  v_place := array_position(v_ids, v_id);
  if v_place is null or v_sens = 0 then return false; end if;
  v_autre := v_ids[v_place + v_sens];
  if v_autre is null then return false; end if;
  v_ids[v_place] := v_autre;
  v_ids[v_place + v_sens] := v_id;
  update salon s set ordre = x.n from unnest(v_ids) with ordinality x(id, n) where s.id = x.id;
  return true;
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Les salons pour le panneau du staff, archivés compris. */
create or replace function salons_pour_le_staff(p jsonb default '{}'::jsonb) returns jsonb as $$
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'nom', nom, 'description', description, 'staffSeul', staff_seul, 'archive', archive)
      order by archive, ordre, id) from salon), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** Une annonce du staff, épinglée en haut du fil. p = { forumUserId, texte } */
create or replace function salon_annoncer(p jsonb) returns jsonb as $$
declare
  v_moi uuid := salon_moi(p);
  v_texte text := btrim(coalesce(p->>'texte', ''));
  v_id bigint;
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  if v_moi is null then raise exception 'PAS_DE_PERSONNAGE'; end if;
  if length(v_texte) not between 1 and 1000 then raise exception 'TEXTE'; end if;
  insert into salon_annonce (auteur, texte) values (v_moi, v_texte) returning id into v_id;
  perform salon_menage();
  return jsonb_build_object('id', v_id);
end $$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function salon_retirer_annonce(p jsonb) returns boolean as $$
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  delete from salon_annonce where id = (p->>'id')::bigint;
  delete from salon_reaction where cible = 'annonce:' || (p->>'id');
  return found;
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── les droits ──────────────────────────────────────────────────────

revoke all on function salon_moi(jsonb), salon_cle_a_deux(uuid, uuid), salon_menage(),
  salon_message_json(salon_message), le_salon(jsonb), salon_nouvelles(jsonb), salon_dire(jsonb),
  salon_reagir(jsonb), salon_vu(jsonb), salon_regler(jsonb), salon_enregistrer(jsonb),
  salon_deplacer(jsonb), salons_pour_le_staff(jsonb), salon_annoncer(jsonb),
  salon_retirer_annonce(jsonb)
  from public, anon, authenticated;
grant execute on function le_salon(jsonb), salon_nouvelles(jsonb), salon_dire(jsonb),
  salon_reagir(jsonb), salon_vu(jsonb), salon_regler(jsonb), salon_enregistrer(jsonb),
  salon_deplacer(jsonb), salons_pour_le_staff(jsonb), salon_annoncer(jsonb),
  salon_retirer_annonce(jsonb)
  to authenticated, service_role;
