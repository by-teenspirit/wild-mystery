-- ════════════════════════════════════════════════════════════════════
--  0179 · Les cent dix médailles, et ce qu'elles comptent
--
--  « je voulais rajouter un onglet aussi dans le carnet de bord pour
--  avoir un suivi complet des médailles » ; « fais davantage de
--  paliers » ; « pousser les membres à être plus investis dans le
--  forum […] en souhaitant la bienvenue, en aidant un joueur à lancer
--  son personnage […] en lançant des rps libres » — 27 décembre 2026.
--
--  ── CE QUI CHANGE ───────────────────────────────────────────────────
--
--  · le catalogue passe de 64 à 110 médailles ;
--  · le Pokédex se compte en ESPÈCES, les formes d'autres régions à part ;
--  · les lieux visités, les messages du forum, l'entraide et les
--    événements se comptent : il ne reste que six médailles à la main ;
--  · `mon_avancement()` rend au carnet, en un appel, ses statistiques,
--    ses médailles et ce qui manque à chacune.
--
--  UNE MÉDAILLE DÉJÀ GAGNÉE RESTE GAGNÉE, même si son palier a monté :
--  `medaille_obtenue` n'est pas touchée.
-- ════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────
--  1 · LES FORMES D'AUTRES RÉGIONS
--
--  Les cinquante formes de data/hors-nature.json (`origine: breche`).
--  Les numéros sont ceux de PokéAPI, contigus par région dans ce qui
--  nous concerne ; Plumeline (10123-10125) et Lougaroc (10126, 10152)
--  n'en sont pas : elles vivent dans les zones de Rhode.
-- ─────────────────────────────────────────────────────────────────────
create or replace function region_de_la_forme(p_espece integer) returns text as $$
  select case
    when p_espece between 10091 and 10115 then 'alola'
    when p_espece between 10161 and 10180 then 'galar'
    when p_espece between 10229 and 10244 then 'hisui'
  end
$$ language sql immutable set search_path = public, pg_temp;

revoke all on function region_de_la_forme(integer) from public, anon, authenticated;
grant execute on function region_de_la_forme(integer) to service_role;

-- ─────────────────────────────────────────────────────────────────────
--  2 · LES LIEUX OÙ L'ON A ÉCRIT
--
--  UN RP TERMINÉ PART AUX ARCHIVES, et son `forum_id` avec lui : compter
--  les lieux dans `rp` ferait perdre une ville à chaque clôture. On note
--  donc la visite quand elle a lieu, et elle ne s'efface plus.
-- ─────────────────────────────────────────────────────────────────────
create table if not exists lieu_visite (
  joueur_id  uuid        not null references joueur(id) on delete cascade,
  forum_id   integer     not null,
  premier_le timestamptz not null default now(),
  primary key (joueur_id, forum_id)
);

comment on table lieu_visite is
  'Les forums de RP où un personnage a écrit. Rempli par un déclencheur sur '
  '`rp` : un sujet archivé ne fait pas perdre la visite (0179).';

alter table lieu_visite enable row level security;
revoke all on lieu_visite from public, anon, authenticated;

create or replace function lieu_visite_noter() returns trigger as $$
begin
  if new.forum_id > 0 and new.etat <> 'prevu' then
    insert into lieu_visite (joueur_id, forum_id)
    values (new.joueur_id, new.forum_id)
    on conflict do nothing;
  end if;
  return null;
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function lieu_visite_noter() from public, anon, authenticated;

drop trigger if exists lieu_visite_depuis_rp on rp;
create trigger lieu_visite_depuis_rp
  after insert or update of forum_id, etat on rp
  for each row execute function lieu_visite_noter();

--  CE QUI EST DÉJÀ JOUÉ COMPTE. Le registre et la fouille gardent la
--  zone d'origine d'un sujet archivé ; `rp` n'a que l'endroit actuel.
insert into lieu_visite (joueur_id, forum_id)
select distinct joueur_id, forum_id from rp where forum_id > 0 and etat <> 'prevu'
union
select distinct joueur_id, zone_id from registre where joueur_id is not null and zone_id is not null
union
select distinct joueur_id, zone_id from fouille where joueur_id is not null and zone_id is not null
on conflict do nothing;

--  LES HUIT VILLES, et ce qu'elles contiennent : écrire dans l'arène
--  Feu, c'est être allé à la Station Service.
create table if not exists lieu_de_ville (
  forum_id integer primary key,
  ville_id integer not null,
  ville    text    not null
);

comment on table lieu_de_ville is
  'Les huit villes de Rhode et leurs sous-forums. Un sous-forum compte pour '
  'sa ville (0179).';

alter table lieu_de_ville enable row level security;
revoke all on lieu_de_ville from public, anon, authenticated;

insert into lieu_de_ville (forum_id, ville_id, ville) values
  (5, 5, 'Phenacit'), (30, 5, 'Phenacit'), (42, 5, 'Phenacit'),
  (12, 12, 'Pyrite'), (29, 12, 'Pyrite'), (69, 12, 'Pyrite'),
  (13, 13, 'Port-Amarée'), (23, 13, 'Port-Amarée'), (24, 13, 'Port-Amarée'), (68, 13, 'Port-Amarée'),
  (14, 14, 'Samaragd'), (25, 14, 'Samaragd'), (26, 14, 'Samaragd'),
  (15, 15, 'Suerebe'), (27, 15, 'Suerebe'), (28, 15, 'Suerebe'),
  (16, 16, 'Tour Titanite'), (21, 16, 'Tour Titanite'), (22, 16, 'Tour Titanite'),
  (17, 17, 'Île Ténèbra'), (20, 17, 'Île Ténèbra'), (66, 17, 'Île Ténèbra'),
  (18, 18, 'Station Service'), (19, 18, 'Station Service')
on conflict (forum_id) do update set ville_id = excluded.ville_id, ville = excluded.ville;

create or replace function lieux_du_joueur(p_joueur uuid)
returns table (groupe text, nom text, forum_id integer, visite boolean) as $$
  select 'palier-' || z.palier, z.nom, z.id,
         exists (select 1 from lieu_visite l where l.joueur_id = p_joueur and l.forum_id = z.id)
    from zone z
  union all
  select 'ville', v.ville, v.ville_id,
         bool_or(exists (select 1 from lieu_visite l
                          where l.joueur_id = p_joueur and l.forum_id = v.forum_id))
    from lieu_de_ville v
   group by v.ville_id, v.ville
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function lieux_du_joueur(uuid) from public, anon, authenticated;
grant execute on function lieux_du_joueur(uuid) to service_role;

-- ─────────────────────────────────────────────────────────────────────
--  3 · LES MESSAGES DU FORUM
-- ─────────────────────────────────────────────────────────────────────
alter table joueur add column if not exists messages_forum integer
  check (messages_forum is null or messages_forum >= 0);

comment on column joueur.messages_forum is
  'Le nombre de messages affiché par le forum, relu une fois par heure dans '
  'la liste des membres. Nul : jamais lu (0179).';

--  p = { "membres": [{ "forumUserId": 4, "messages": 312 }] }
create or replace function noter_les_messages(p jsonb) returns integer as $$
declare v_n integer;
begin
  update joueur j
     set messages_forum = (m->>'messages')::integer
    from jsonb_array_elements(coalesce(p->'membres', '[]'::jsonb)) as m
   where j.forum_user_id = (m->>'forumUserId')::integer
     and (m->>'messages') ~ '^[0-9]{1,9}$'
     and j.messages_forum is distinct from (m->>'messages')::integer;
  get diagnostics v_n = row_count;
  return v_n;
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function noter_les_messages(jsonb) from public, anon, authenticated;
grant execute on function noter_les_messages(jsonb) to service_role;

-- ─────────────────────────────────────────────────────────────────────
--  4 · L'ENTRAIDE
--
--  UNE LIGNE PAR CHOSE FAITE, et la clef empêche de la compter deux
--  fois : une présentation accueillie, une personne aidée, un jour où
--  l'on a proposé une idée.
-- ─────────────────────────────────────────────────────────────────────
create table if not exists entraide (
  joueur_id uuid        not null references joueur(id) on delete cascade,
  genre     text        not null check (genre in ('accueil', 'aide', 'idee')),
  clef      text        not null check (length(clef) between 1 and 80),
  fait_le   timestamptz not null default now(),
  primary key (joueur_id, genre, clef)
);

comment on table entraide is
  'Ce qui compte pour les médailles d''entraide. `clef` : le sujet de la '
  'présentation, la personne aidée, ou le jour de l''idée (0179).';

--  QUI A DEMANDÉ DE L'AIDE, dans le sujet d'aide à la création : la
--  réponse suivante est pour cette personne.
create table if not exists aide_demandee (
  message_id bigint primary key check (message_id > 0),
  qui        text   not null check (length(qui) between 1 and 80),
  pseudo     text   not null default ''
);

alter table entraide enable row level security;
alter table aide_demandee enable row level security;
revoke all on entraide, aide_demandee from public, anon, authenticated;

--  LES BIENVENUES : p = { "joueurId": uuid, "sujets": [1200, 1207] }
create or replace function noter_les_bienvenues(p jsonb) returns integer as $$
declare v_n integer;
begin
  insert into entraide (joueur_id, genre, clef)
  select (p->>'joueurId')::uuid, 'accueil', s
    from jsonb_array_elements_text(coalesce(p->'sujets', '[]'::jsonb)) as s
   where s ~ '^[0-9]{1,9}$'
     and exists (select 1 from joueur where id = (p->>'joueurId')::uuid)
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$ language plpgsql security definer set search_path = public, pg_temp;

--  LE SUJET D'AIDE, message par message et DANS L'ORDRE.
--  p = { "messages": [{ "id", "auteurId", "pseudo", "demande", "assezLong",
--                       "cite": ["Noor"] }] }
--
--  Une demande, c'est le formulaire, ou un message de quelqu'un qui n'a
--  pas encore de personnage validé : un invité ne le remplit pas toujours.
create or replace function noter_l_aide(p jsonb) returns integer as $$
declare
  m        jsonb;
  v_joueur uuid;
  v_moi    text;
  v_pour   text;
  v_n      integer := 0;
begin
  for m in
    select x from jsonb_array_elements(coalesce(p->'messages', '[]'::jsonb)) as x
     order by (x->>'id')::bigint
  loop
    v_moi := case when (m->>'auteurId')::integer > 0 then 'u' || (m->>'auteurId')
                  else 'invite:' || left(lower(btrim(coalesce(m->>'pseudo', ''))), 60) end;
    select id into v_joueur from joueur
     where forum_user_id = (m->>'auteurId')::integer and groupe is not null;

    if coalesce((m->>'demande')::boolean, false) or v_joueur is null then
      insert into aide_demandee (message_id, qui, pseudo)
      values ((m->>'id')::bigint, v_moi, left(coalesce(m->>'pseudo', ''), 60))
      on conflict do nothing;
      continue;
    end if;
    continue when not coalesce((m->>'assezLong')::boolean, false);

    --  LA PERSONNE CITÉE D'ABORD, sinon la dernière qui a demandé.
    select a.qui into v_pour from aide_demandee a
     where a.message_id < (m->>'id')::bigint and a.qui <> v_moi
     order by (lower(a.pseudo) in (
                select lower(c) from jsonb_array_elements_text(coalesce(m->'cite', '[]'::jsonb)) as c
              )) desc, a.message_id desc
     limit 1;
    if v_pour is not null then
      insert into entraide (joueur_id, genre, clef) values (v_joueur, 'aide', v_pour)
      on conflict do nothing;
      if found then v_n := v_n + 1; end if;
    end if;
  end loop;
  return v_n;
end $$ language plpgsql security definer set search_path = public, pg_temp;

--  LES IDÉES : p = { "messages": [{ "auteurId", "jour": "2026-12-27" }] }
--  Une par jour. LE STAFF N'Y COMPTE PAS : il répond aux demandes des
--  autres dans les mêmes sujets, et chaque réponse serait une idée.
create or replace function noter_les_idees(p jsonb) returns integer as $$
declare v_n integer;
begin
  insert into entraide (joueur_id, genre, clef)
  select distinct j.id, 'idee', m->>'jour'
    from jsonb_array_elements(coalesce(p->'messages', '[]'::jsonb)) as m
    join joueur j on j.forum_user_id = (m->>'auteurId')::integer
   where j.groupe is not null
     and (m->>'jour') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     and not exists (select 1 from staff s where s.forum_user_id = j.forum_user_id)
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function noter_les_bienvenues(jsonb), noter_l_aide(jsonb), noter_les_idees(jsonb)
  from public, anon, authenticated;
grant execute on function noter_les_bienvenues(jsonb), noter_l_aide(jsonb), noter_les_idees(jsonb)
  to service_role;

-- ─────────────────────────────────────────────────────────────────────
--  5 · LES ÉVÉNEMENTS, NOTÉS PAR LE STAFF
-- ─────────────────────────────────────────────────────────────────────
create table if not exists evenement_du_forum (
  id      bigint generated always as identity primary key,
  nom     text not null check (length(btrim(nom)) between 1 and 120),
  jour    date not null,
  unique (nom, jour)
);

create table if not exists presence_a_un_evenement (
  evenement_id bigint      not null references evenement_du_forum(id) on delete cascade,
  joueur_id    uuid        not null references joueur(id) on delete cascade,
  par          text        not null,
  note_le      timestamptz not null default now(),
  primary key (evenement_id, joueur_id)
);

alter table evenement_du_forum enable row level security;
alter table presence_a_un_evenement enable row level security;
revoke all on evenement_du_forum, presence_a_un_evenement from public, anon, authenticated;

--  p = { "forumUserId": 7 } → les événements connus, et s'il y était.
create or replace function evenements_du_membre(p jsonb) returns jsonb as $$
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', e.id, 'nom', e.nom, 'jour', e.jour,
             'present', exists (
               select 1 from presence_a_un_evenement x join joueur j on j.id = x.joueur_id
                where x.evenement_id = e.id
                  and j.forum_user_id = (p->>'forumUserId')::integer))
           order by e.jour desc, e.id desc)
      from evenement_du_forum e), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, extensions;

--  p = { "forumUserId": 7, "nom": "…", "jour": "2026-10-31", "present": true }
--  L'événement se crée à la première personne notée. `present: false`
--  retire la personne, et l'événement s'il n'a plus personne.
create or replace function noter_une_participation(p jsonb) returns jsonb as $$
declare
  v_par    text := staff_de_la_session();
  v_joueur uuid;
  v_nom    text := btrim(coalesce(p->>'nom', ''));
  v_jour   date;
  v_id     bigint;
begin
  if v_par is null then raise exception 'PAS_STAFF'; end if;
  select id into v_joueur from joueur
   where forum_user_id = nullif(p->>'forumUserId', '')::integer and groupe is not null;
  if v_joueur is null then raise exception 'JOUEUR_INCONNU'; end if;
  if v_nom = '' or length(v_nom) > 120 then raise exception 'NOM_MANQUANT'; end if;
  begin
    v_jour := (p->>'jour')::date;
  exception when others then
    raise exception 'JOUR_ILLISIBLE';
  end;
  if v_jour is null then raise exception 'JOUR_ILLISIBLE'; end if;

  if coalesce((p->>'present')::boolean, true) then
    insert into evenement_du_forum (nom, jour) values (v_nom, v_jour)
      on conflict (nom, jour) do update set nom = excluded.nom
      returning id into v_id;
    insert into presence_a_un_evenement (evenement_id, joueur_id, par)
      values (v_id, v_joueur, v_par) on conflict do nothing;
  else
    select id into v_id from evenement_du_forum where nom = v_nom and jour = v_jour;
    delete from presence_a_un_evenement where evenement_id = v_id and joueur_id = v_joueur;
    delete from evenement_du_forum e where e.id = v_id
      and not exists (select 1 from presence_a_un_evenement x where x.evenement_id = e.id);
  end if;
  return evenements_du_membre(p);
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function evenements_du_membre(jsonb), noter_une_participation(jsonb) from public, anon;
grant execute on function evenements_du_membre(jsonb), noter_une_participation(jsonb)
  to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────
--  6 · CE QUE LA BASE SAIT COMPTER — repart de la 0073
-- ─────────────────────────────────────────────────────────────────────
create or replace function mesures_du_joueur(
  p_joueur uuid,
  p_messages_forum integer default null
) returns jsonb as $$
declare
  v jsonb := '{}'::jsonb;
  v_types text[] := array[
    'normal', 'combat', 'vol', 'poison', 'sol', 'roche', 'insecte',
    'spectre', 'acier', 'feu', 'eau', 'plante', 'electrik', 'psy',
    'dragon', 'fee'
  ];
  t text;
  v_forum integer;
begin
  select forum_user_id into v_forum from joueur where id = p_joueur;
  if v_forum is null then
    return v;
  end if;

  --  ── CE QU'IL POSSÈDE ───────────────────────────────────────────
  v := v || jsonb_build_object(
    'pokemon_possedes',
      (select count(*) from pokemon where joueur_id = p_joueur),
    'chromatiques',
      (select count(*) from pokemon
        where joueur_id = p_joueur and chromatique),
    'medailles',
      (select count(*) from medaille_obtenue where joueur_id = p_joueur)
  );

  --  Dix paliers de niveau, lus d'un coup. `filter` plutôt que dix
  --  sous-requêtes : c'est le même parcours de table.
  v := v || (
    select jsonb_build_object(
      'pokemon_niveau_15', count(*) filter (where niveau >= 15),
      'pokemon_niveau_20', count(*) filter (where niveau >= 20),
      'pokemon_niveau_30', count(*) filter (where niveau >= 30),
      'pokemon_niveau_40', count(*) filter (where niveau >= 40),
      'pokemon_niveau_50', count(*) filter (where niveau >= 50),
      'pokemon_niveau_60', count(*) filter (where niveau >= 60),
      'pokemon_niveau_70', count(*) filter (where niveau >= 70),
      'pokemon_niveau_80', count(*) filter (where niveau >= 80),
      'pokemon_niveau_90', count(*) filter (where niveau >= 90),
      'pokemon_niveau_100', count(*) filter (where niveau >= 100)
    ) from pokemon where joueur_id = p_joueur
  );

  --  ── LES TYPES ──────────────────────────────────────────────────
  --  « Avoir attrapé 10 Pokémon de type Vol » se compte en
  --  INDIVIDUS, pas en espèces du pokédex : c'est ce que la phrase
  --  dit, et c'est aussi ce qui récompense la chasse plutôt que la
  --  collection — le pokédex a déjà ses propres médailles.
  foreach t in array v_types loop
    v := v || jsonb_build_object(
      'type_' || t,
      (select count(*) from pokemon p
         join espece e on e.id = p.espece_id
        where p.joueur_id = p_joueur and t = any(e.types))
    );
  end loop;

  --  « au moins un Pokémon de chaque type connu » : là, c'est bien le
  --  pokédex, et seulement ce qui est ATTRAPÉ — croiser ne compte pas.
  v := v || jsonb_build_object('types_attrapes', (
    select count(distinct t2) from pokedex d
      join espece e on e.id = d.espece_id
      cross join lateral unnest(e.types) as t2
     where d.joueur_id = p_joueur and d.attrape_le is not null
  ));

  --  ── LE POKÉDEX, ET LES FORMES D'AILLEURS (0179) ────────────────
  --  Des ESPÈCES, plus des individus : deux cents Roucool ne font pas
  --  un maître collectionneur. Les cinquante formes d'autres régions
  --  ont leur propre série, donc elles ne comptent pas deux fois.
  v := v || (
    select jsonb_build_object(
      'especes_attrapees', count(*) filter (where region_de_la_forme(d.espece_id) is null),
      'formes_ailleurs',   count(*) filter (where region_de_la_forme(d.espece_id) is not null),
      'formes_alola',      count(*) filter (where region_de_la_forme(d.espece_id) = 'alola'),
      'formes_galar',      count(*) filter (where region_de_la_forme(d.espece_id) = 'galar'),
      'formes_hisui',      count(*) filter (where region_de_la_forme(d.espece_id) = 'hisui')
    ) from pokedex d
     where d.joueur_id = p_joueur and d.attrape_le is not null
  );

  --  ── L'ÉQUIPE ───────────────────────────────────────────────────
  --  UNE ÉQUIPE, C'EST SIX. Sans ça, un joueur qui n'a qu'un pokémon
  --  aurait « une équipe composée uniquement de Pokémon du même
  --  type » le jour de sa validation.
  v := v || (
    with equipe as (
      select e.types
        from pokemon p
        join espece e on e.id = p.espece_id
       where p.joueur_id = p_joueur and p.emplacement = 'equipe'
    )
    select jsonb_build_object(
      'equipe_complete', case when count(*) >= 6 then 1 else 0 end,
      --  Six types DIFFÉRENTS : le premier type de chacun, parce
      --  qu'un double type rendrait « six types » toujours vrai.
      'equipe_six_types', case
        when count(*) >= 6 and count(distinct types[1]) >= 6 then 1 else 0 end,
      --  LE MÊME TYPE : un type que TOUS portent. Les doubles types
      --  sont acceptés, Callista le dit dans la condition.
      'equipe_mono_type', case when count(*) >= 6 and exists (
        select 1 from (select distinct unnest(types) as t3 from equipe) c
         where not exists (
           select 1 from equipe q where not (c.t3 = any(q.types))
         )
      ) then 1 else 0 end
    ) from equipe
  );

  --  ── LES ÉVOLUTIONS ─────────────────────────────────────────────
  --  Les huit évolutions d'Évoli, par leur identifiant PokéAPI :
  --  Aquali, Voltali, Pyroli, Mentali, Noctali, Phyllali, Givrali,
  --  Nymphali. Écrits ici parce que le graphe d'évolution vit dans
  --  data/evolutions.json, côté navigateur, et qu'aucune table ne le
  --  porte — une jointure imaginaire serait pire qu'une liste
  --  nommée.
  v := v || jsonb_build_object('evolutions_evoli', (
    select count(distinct espece_id) from pokemon
     where joueur_id = p_joueur
       and espece_id in (134, 135, 136, 196, 197, 470, 471, 700)
  ));

  --  « Faire évoluer un Pokémon jusqu'à son dernier stade » : il faut
  --  l'avoir FAIT ÉVOLUER. En posséder un déjà au stade 3 ne compte
  --  pas — ce serait une capture, pas une évolution.
  v := v || jsonb_build_object('dernier_stade', (
    select count(*) from evolution_faite f
      join espece e on e.id = f.vers_espece
     where f.joueur_id = p_joueur and e.stade >= 3
  ));

  --  ── LES ARÈNES ─────────────────────────────────────────────────
  v := v || jsonb_build_object('badges', (
    select count(*) from badge where joueur_id = p_joueur
  ));

  --  ── LES RP ─────────────────────────────────────────────────────
  --  « Avoir posté 10 RP » se compte en RP CLÔTURÉS : un sujet ouvert
  --  depuis trois mois n'est pas un RP posté, et c'est déjà la mesure
  --  que l'arbre des paliers emploie.
  v := v || jsonb_build_object(
    'rp_clotures', (
      select count(*) from rp r
       where r.joueur_id = p_joueur
         and exists (select 1 from cloture c where c.sujet_id = r.sujet_id)
    ),
    'rp_en_cours', (
      select count(*) from rp r
       where r.joueur_id = p_joueur
         and not exists (select 1 from cloture c where c.sujet_id = r.sujet_id)
    ),
    --  Les gens avec qui il a écrit, lui excepté.
    'partenaires', (
      select count(distinct a.forum_user_id)
        from rp r
        join rp_participant a on a.sujet_id = r.sujet_id
       where r.joueur_id = p_joueur and a.forum_user_id <> v_forum
    )
  );

  --  ── LES LIEUX OÙ IL A ÉCRIT (0179) ──────────────────────────────
  v := v || (
    select jsonb_build_object(
      'zones_palier_1', count(*) filter (where l.groupe = 'palier-1' and l.visite),
      'zones_palier_2', count(*) filter (where l.groupe = 'palier-2' and l.visite),
      'zones_palier_3', count(*) filter (where l.groupe = 'palier-3' and l.visite),
      'villes',         count(*) filter (where l.groupe = 'ville'    and l.visite)
    ) from lieux_du_joueur(p_joueur) l
  );

  --  ── LES ÉVÉNEMENTS, NOTÉS PAR LE STAFF (0179) ───────────────────
  v := v || jsonb_build_object('evenements', (
    select count(*) from presence_a_un_evenement where joueur_id = p_joueur
  ));

  --  ── L'ENTRAIDE (0179) ──────────────────────────────────────────
  v := v || (
    select jsonb_build_object(
      'entraide_accueil', e.accueil, 'entraide_aide', e.aide,
      'entraide_idees', e.idees, 'entraide_libres', e.libres,
      'entraide_familles',
        (e.accueil > 0)::integer + (e.aide > 0)::integer
        + (e.idees > 0)::integer + (e.libres > 0)::integer
    ) from (
      select
        (select count(*) from entraide where joueur_id = p_joueur and genre = 'accueil') as accueil,
        (select count(*) from entraide where joueur_id = p_joueur and genre = 'aide')    as aide,
        (select count(*) from entraide where joueur_id = p_joueur and genre = 'idee')    as idees,
        --  UN RP LIBRE REJOINT : `rp_demande` le note depuis la 0150.
        (select count(distinct rp_sujet_id) from rp_demande
          where forum_user_id = v_forum and quoi = 'libre'
            and rejoint_le is not null)                                                  as libres
    ) e
  );

  --  ── LES MESSAGES DU FORUM ──────────────────────────────────────
  --  La relève les lit une fois par heure dans la liste des membres et
  --  les range sur `joueur` (0179). Jamais lus, la mesure n'est PAS
  --  posée : zéro serait un mensonge.
  v := v || coalesce((
    select jsonb_build_object('messages_forum', coalesce(p_messages_forum, j.messages_forum))
      from joueur j
     where j.id = p_joueur
       and coalesce(p_messages_forum, j.messages_forum) is not null
  ), '{}'::jsonb);

  return v;
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function mesures_du_joueur(uuid, integer) from public, anon, authenticated;
grant execute on function mesures_du_joueur(uuid, integer) to service_role;

-- ─────────────────────────────────────────────────────────────────────
--  7 · LE CATALOGUE
--
--  Le même texte que supabase/seeds/medailles.sql, posé ici parce que
--  `supabase db push` ne rejoue pas les seeds : sans lui, les nouveaux
--  paliers n'existeraient qu'au prochain semis à la main.
-- ─────────────────────────────────────────────────────────────────────
insert into objet (id, slug, nom, famille, prix, en_vente)
overriding system value values
  (990118, 'bon-chromatique', 'Bon pour un Pokémon chromatique au choix', 'divers', null, false)
on conflict (id) do update set slug = excluded.slug, nom = excluded.nom;

alter table medaille drop constraint if exists medaille_categorie_check;
alter table medaille add constraint medaille_categorie_check check (categorie in
  ('capture', 'progression', 'rp', 'forum', 'entraide', 'speciale'));

insert into medaille (slug, nom, categorie, exigence, recompense, pokedollars, objets, mesure, seuil, rang)
values
  ('petit-collectionneur', 'Petit collectionneur', 'capture', 'Attraper 5 espèces différentes', '100 Pokédollars', 100, '[]'::jsonb, 'especes_attrapees', 5, 1),
  ('collectionneur-en-herbe', 'Collectionneur en herbe', 'capture', 'Attraper 10 espèces différentes', '200 Pokédollars + 2 Poké Balls', 200, '[{"slug": "poke-ball", "quantite": 2}]'::jsonb, 'especes_attrapees', 10, 2),
  ('dresseur-confirme', 'Dresseur confirmé', 'capture', 'Attraper 25 espèces différentes', '300 Pokédollars + 2 Super Balls', 300, '[{"slug": "great-ball", "quantite": 2}]'::jsonb, 'especes_attrapees', 25, 3),
  ('grand-collectionneur', 'Grand collectionneur', 'capture', 'Attraper 50 espèces différentes', '500 Pokédollars + 3 Super Balls', 500, '[{"slug": "great-ball", "quantite": 3}]'::jsonb, 'especes_attrapees', 50, 4),
  ('oeil-de-lynx', 'Œil de lynx', 'capture', 'Attraper 75 espèces différentes', '600 Pokédollars + 1 Hyper Ball', 600, '[{"slug": "ultra-ball", "quantite": 1}]'::jsonb, 'especes_attrapees', 75, 5),
  ('dresseur-aguerri', 'Dresseur aguerri', 'capture', 'Attraper 100 espèces différentes', '750 Pokédollars + 2 Hyper Balls', 750, '[{"slug": "ultra-ball", "quantite": 2}]'::jsonb, 'especes_attrapees', 100, 6),
  ('traqueur-de-rhode', 'Traqueur de Rhode', 'capture', 'Attraper 150 espèces différentes', '900 Pokédollars + 3 Hyper Balls', 900, '[{"slug": "ultra-ball", "quantite": 3}]'::jsonb, 'especes_attrapees', 150, 7),
  ('encyclopedie-vivante', 'Encyclopédie vivante', 'capture', 'Attraper 200 espèces différentes', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'especes_attrapees', 200, 8),
  ('assistant-du-professeur', 'Assistant du Professeur', 'capture', 'Attraper 300 espèces différentes', '1 250 Pokédollars + 2 Super Bonbons', 1250, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'especes_attrapees', 300, 9),
  ('chercheur-pokemon', 'Chercheur Pokémon', 'capture', 'Attraper 400 espèces différentes', '1 500 Pokédollars + 2 Super Bonbons', 1500, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'especes_attrapees', 400, 10),
  ('professeur-pokemon', 'Professeur Pokémon', 'capture', 'Attraper 500 espèces différentes', '1 750 Pokédollars + 3 Super Bonbons', 1750, '[{"slug": "rare-candy", "quantite": 3}]'::jsonb, 'especes_attrapees', 500, 11),
  ('maitre-collectionneur', 'Maître collectionneur', 'capture', 'Attraper 650 espèces différentes', '2 000 Pokédollars + 2 Master Balls', 2000, '[{"slug": "master-ball", "quantite": 2}]'::jsonb, 'especes_attrapees', 650, 12),
  ('gardien-du-pokedex', 'Gardien du Pokédex', 'capture', 'Attraper 800 espèces différentes', '2 500 Pokédollars + 3 Master Balls', 2500, '[{"slug": "master-ball", "quantite": 3}]'::jsonb, 'especes_attrapees', 800, 13),
  ('legende-du-pokedex', 'Légende du Pokédex', 'capture', 'Attraper les 905 espèces du Pokédex de Rhode, sans les formes d''autres régions', '5 000 Pokédollars + 1 Pokémon chromatique au choix', 5000, '[{"slug": "bon-chromatique", "quantite": 1}]'::jsonb, 'especes_attrapees', 905, 14),
  ('drole-de-forme', 'Drôle de forme', 'capture', 'Attraper une forme d''une autre région', '200 Pokédollars + 2 Super Balls', 200, '[{"slug": "great-ball", "quantite": 2}]'::jsonb, 'formes_ailleurs', 1, 15),
  ('oeil-pour-les-formes', 'Œil pour les formes', 'capture', 'Attraper 5 formes d''autres régions', '400 Pokédollars + 3 Super Balls', 400, '[{"slug": "great-ball", "quantite": 3}]'::jsonb, 'formes_ailleurs', 5, 16),
  ('passeur-de-breches', 'Passeur de brèches', 'capture', 'Attraper 10 formes d''autres régions', '750 Pokédollars + 2 Hyper Balls', 750, '[{"slug": "ultra-ball", "quantite": 2}]'::jsonb, 'formes_ailleurs', 10, 17),
  ('sans-frontieres', 'Sans frontières', 'capture', 'Attraper 25 formes d''autres régions', '1 500 Pokédollars + 2 Super Bonbons', 1500, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'formes_ailleurs', 25, 18),
  ('de-tous-les-horizons', 'De tous les horizons', 'capture', 'Attraper 50 formes d''autres régions', '3 000 Pokédollars + 1 Master Ball', 3000, '[{"slug": "master-ball", "quantite": 1}]'::jsonb, 'formes_ailleurs', 50, 19),
  ('soleil-d-alola', 'Soleil d''Alola', 'capture', 'Attraper les 18 formes d''Alola', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'formes_alola', 18, 20),
  ('chevalier-de-galar', 'Chevalier de Galar', 'capture', 'Attraper les 16 formes de Galar', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'formes_galar', 16, 21),
  ('memoire-de-hisui', 'Mémoire de Hisui', 'capture', 'Attraper les 16 formes de Hisui', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'formes_hisui', 16, 22),
  ('eleve', 'Élève', 'capture', 'Avoir attrapé 10 Pokémon de type Normal', '150 Pokédollars + 1 Pierre Ovale', 150, '[{"slug": "oval-stone", "quantite": 1}]'::jsonb, 'type_normal', 10, 23),
  ('karateka', 'Karatéka', 'capture', 'Avoir attrapé 10 Pokémon de type Combat', '150 Pokédollars + 1 Poing Chance', 150, '[{"slug": "lucky-punch", "quantite": 1}]'::jsonb, 'type_combat', 10, 24),
  ('ornithologue', 'Ornithologue', 'capture', 'Avoir attrapé 10 Pokémon de type Vol', '150 Pokédollars + 1 Bec Pointu', 150, '[{"slug": "sharp-beak", "quantite": 1}]'::jsonb, 'type_vol', 10, 25),
  ('vaurienne', 'Vaurienne', 'capture', 'Avoir attrapé 10 Pokémon de type Poison', '150 Pokédollars + 1 Tissu Fauche', 150, '[{"slug": "spell-tag", "quantite": 1}]'::jsonb, 'type_poison', 10, 26),
  ('archeologue', 'Archéologue', 'capture', 'Avoir attrapé 10 Pokémon de type Sol', '150 Pokédollars + 1 Pierre Soleil', 150, '[{"slug": "sun-stone", "quantite": 1}]'::jsonb, 'type_sol', 10, 27),
  ('montagnard', 'Montagnard', 'capture', 'Avoir attrapé 10 Pokémon de type Roche', '150 Pokédollars + 1 Pierre Dure', 150, '[{"slug": "hard-stone", "quantite": 1}]'::jsonb, 'type_roche', 10, 28),
  ('scout', 'Scout', 'capture', 'Avoir attrapé 10 Pokémon de type Insecte', '150 Pokédollars + 1 Pierre Stase', 150, '[{"slug": "everstone", "quantite": 1}]'::jsonb, 'type_insecte', 10, 29),
  ('mystimaniac', 'Mystimaniac', 'capture', 'Avoir attrapé 10 Pokémon de type Spectre', '150 Pokédollars + 1 Tissu Fauche', 150, '[{"slug": "spell-tag", "quantite": 1}]'::jsonb, 'type_spectre', 10, 30),
  ('controleur', 'Contrôleur', 'capture', 'Avoir attrapé 10 Pokémon de type Acier', '150 Pokédollars + 1 Peau Métal', 150, '[{"slug": "metal-coat", "quantite": 1}]'::jsonb, 'type_acier', 10, 31),
  ('saltimbanque', 'Saltimbanque', 'capture', 'Avoir attrapé 10 Pokémon de type Feu', '150 Pokédollars + 1 Pierre Feu', 150, '[{"slug": "fire-stone", "quantite": 1}]'::jsonb, 'type_feu', 10, 32),
  ('nageur', 'Nageur', 'capture', 'Avoir attrapé 10 Pokémon de type Eau', '150 Pokédollars + 1 Pierre Eau', 150, '[{"slug": "water-stone", "quantite": 1}]'::jsonb, 'type_eau', 10, 33),
  ('jardinier', 'Jardinier', 'capture', 'Avoir attrapé 10 Pokémon de type Plante', '150 Pokédollars + 1 Pierre Plante', 150, '[{"slug": "leaf-stone", "quantite": 1}]'::jsonb, 'type_plante', 10, 34),
  ('rockeur', 'Rockeur', 'capture', 'Avoir attrapé 10 Pokémon de type Électrik', '150 Pokédollars + 1 Pierre Foudre', 150, '[{"slug": "thunder-stone", "quantite": 1}]'::jsonb, 'type_electrik', 10, 35),
  ('kinesiste', 'Kinésiste', 'capture', 'Avoir attrapé 10 Pokémon de type Psy', '150 Pokédollars + 1 Pierre Éclat', 150, '[{"slug": "shiny-stone", "quantite": 1}]'::jsonb, 'type_psy', 10, 36),
  ('dracologue', 'Dracologue', 'capture', 'Avoir attrapé 10 Pokémon de type Dragon', '150 Pokédollars + 1 Écaille Draco', 150, '[{"slug": "dragon-scale", "quantite": 1}]'::jsonb, 'type_dragon', 10, 37),
  ('fillette', 'Fillette', 'capture', 'Avoir attrapé 10 Pokémon de type Fée', '150 Pokédollars + 1 Pierre Lune', 150, '[{"slug": "moon-stone", "quantite": 1}]'::jsonb, 'type_fee', 10, 38),
  ('famille-nombreuse', 'Famille nombreuse', 'capture', 'Avoir son équipe au complet', '200 Pokédollars + 2 Potions', 200, '[{"slug": "potion", "quantite": 2}]'::jsonb, 'equipe_complete', 1, 39),
  ('favoritisme', 'Favoritisme', 'capture', 'Avoir une équipe composée uniquement de Pokémon du même type (les doubles types sont acceptés)', '300 Pokédollars + 1 pierre d’évolution du type concerné', 300, '[{"slug": "bon-pierre-evolution", "quantite": 1}]'::jsonb, 'equipe_mono_type', 1, 40),
  ('la-diversite-fait-la-force', 'La diversité fait la force', 'capture', 'Avoir attrapé au moins un Pokémon de chaque type connu', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'types_attrapes', 18, 41),
  ('premiers-pas', 'Premiers pas', 'progression', 'Posséder 3 Pokémon de niveau 15 ou plus', '150 Pokédollars + 2 Potions', 150, '[{"slug": "potion", "quantite": 2}]'::jsonb, 'pokemon_niveau_15', 3, 42),
  ('ca-va-chauffer', 'Ça va chauffer', 'progression', 'Posséder 3 Pokémon de niveau 20 ou plus', '200 Pokédollars + 2 Super Potions', 200, '[{"slug": "super-potion", "quantite": 2}]'::jsonb, 'pokemon_niveau_20', 3, 43),
  ('dresseur-experimente', 'Dresseur expérimenté', 'progression', 'Posséder 3 Pokémon de niveau 30 ou plus', '300 Pokédollars + 1 Super Bonbon', 300, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'pokemon_niveau_30', 3, 44),
  ('la-force-tranquille', 'La force tranquille', 'progression', 'Posséder 3 Pokémon de niveau 40 ou plus', '400 Pokédollars + 2 Hyper Potions', 400, '[{"slug": "hyper-potion", "quantite": 2}]'::jsonb, 'pokemon_niveau_40', 3, 45),
  ('a-mi-chemin', 'À mi-chemin', 'progression', 'Posséder 3 Pokémon de niveau 50 ou plus', '500 Pokédollars + 2 Super Bonbons', 500, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'pokemon_niveau_50', 3, 46),
  ('volonte-de-fer', 'Volonté de fer', 'progression', 'Posséder 3 Pokémon de niveau 60 ou plus', '750 Pokédollars + 2 Super Bonbons', 750, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'pokemon_niveau_60', 3, 47),
  ('coeur-vaillant', 'Cœur vaillant', 'progression', 'Posséder 3 Pokémon de niveau 70 ou plus', '1 000 Pokédollars + 3 Super Bonbons', 1000, '[{"slug": "rare-candy", "quantite": 3}]'::jsonb, 'pokemon_niveau_70', 3, 48),
  ('hors-du-commun', 'Hors du commun', 'progression', 'Posséder 3 Pokémon de niveau 80 ou plus', '1 500 Pokédollars + 3 Super Bonbons', 1500, '[{"slug": "rare-candy", "quantite": 3}]'::jsonb, 'pokemon_niveau_80', 3, 49),
  ('derniere-ligne-droite', 'Dernière ligne droite', 'progression', 'Posséder 3 Pokémon de niveau 90 ou plus', '2 000 Pokédollars + 1 Master Ball', 2000, '[{"slug": "master-ball", "quantite": 1}]'::jsonb, 'pokemon_niveau_90', 3, 50),
  ('au-sommet', 'Au sommet', 'progression', 'Posséder 3 Pokémon de niveau 100 ou plus', '3 000 Pokédollars + 2 Master Balls', 3000, '[{"slug": "master-ball", "quantite": 2}]'::jsonb, 'pokemon_niveau_100', 3, 51),
  ('equipe-de-choc', 'Équipe de choc', 'progression', 'Posséder 6 Pokémon de niveau 40 ou plus', '750 Pokédollars + 2 Supers Bonbons', 750, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'pokemon_niveau_40', 6, 52),
  ('equipe-redoutable', 'Équipe redoutable', 'progression', 'Posséder 6 Pokémon de niveau 70 ou plus', '1 500 Pokédollars + 3 Super Bonbons', 1500, '[{"slug": "rare-candy", "quantite": 3}]'::jsonb, 'pokemon_niveau_70', 6, 53),
  ('le-premier-cent', 'Le premier cent', 'progression', 'Posséder un Pokémon de niveau 100', '1 500 Pokédollars + 1 Master Ball', 1500, '[{"slug": "master-ball", "quantite": 1}]'::jsonb, 'pokemon_niveau_100', 1, 54),
  ('equipe-de-reve', 'Équipe de rêve', 'progression', 'Posséder 6 Pokémon de niveau 100', '5 000 Pokédollars + 2 Master Balls', 5000, '[{"slug": "master-ball", "quantite": 2}]'::jsonb, 'pokemon_niveau_100', 6, 55),
  ('premiere-victoire', 'Première victoire', 'progression', 'Obtenir son premier badge, d''arène ou de colosseum', '200 Pokédollars + 1 Rappel', 200, '[{"slug": "revive", "quantite": 1}]'::jsonb, 'badges', 1, 56),
  ('combattant-aguerri', 'Combattant aguerri', 'progression', 'Obtenir 3 badges, arènes et colosseums confondus', '400 Pokédollars + 1 Super Bonbon + 1 Super Potion', 400, '[{"slug": "rare-candy", "quantite": 1}, {"slug": "super-potion", "quantite": 1}]'::jsonb, 'badges', 3, 57),
  ('esprit-competitif', 'Esprit compétitif', 'progression', 'Obtenir 5 badges, arènes et colosseums confondus', '600 Pokédollars + 2 Super Bonbons', 600, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'badges', 5, 58),
  ('dresseur-d-elite', 'Dresseur d''élite', 'progression', 'Obtenir 8 badges, arènes et colosseums confondus', '1 000 Pokédollars + 2 Super Bonbons', 1000, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'badges', 8, 59),
  ('top-dresseur', 'Top dresseur', 'progression', 'Obtenir les 11 badges : sept arènes et quatre colosseums', '1 500 Pokédollars + 1 CT au choix', 1500, '[{"slug": "bon-ct", "quantite": 1}]'::jsonb, 'badges', 11, 60),
  ('champion-de-rhode', 'Champion de Rhode', 'progression', 'Avoir vaincu la Ligue', '2 500 Pokédollars + 1 objet rare au choix', 2500, '[{"slug": "bon-objet-rare", "quantite": 1}]'::jsonb, null, null, 61),
  ('voyageur-en-herbe', 'Voyageur en herbe', 'progression', 'Écrire un RP dans chacune des six zones faciles', '200 Pokédollars + 5 Poké Balls', 200, '[{"slug": "poke-ball", "quantite": 5}]'::jsonb, 'zones_palier_1', 6, 62),
  ('voyageur-aguerri', 'Voyageur aguerri', 'progression', 'Écrire un RP dans chacune des six zones moyennes', '400 Pokédollars + 5 Super Balls', 400, '[{"slug": "great-ball", "quantite": 5}]'::jsonb, 'zones_palier_2', 6, 63),
  ('grand-explorateur', 'Grand explorateur', 'progression', 'Écrire un RP dans chacune des cinq zones sauvages', '750 Pokédollars + 2 Hyper Ball', 750, '[{"slug": "ultra-ball", "quantite": 2}]'::jsonb, 'zones_palier_3', 5, 64),
  ('rhode-n-a-plus-de-secrets', 'Rhode n''a plus de secrets', 'progression', 'Écrire un RP dans chacune des huit villes', '1 000 Pokédollars', 1000, '[]'::jsonb, 'villes', 8, 65),
  ('ascension-fulgurante', 'Ascension fulgurante', 'progression', 'Avoir fait gagner plus de 10 niveaux à un seul et même Pokémon', '500 Pokédollars + 1 Super Bonbon', 500, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, null, null, 66),
  ('le-maitre-des-evolutions', 'Le maître des évolutions', 'progression', 'Posséder toutes les évolutions d''Évoli', '1 000 Pokédollars + 1 Pierre évolutive au choix', 1000, '[{"slug": "bon-pierre-evolution", "quantite": 1}]'::jsonb, 'evolutions_evoli', 8, 67),
  ('le-plein-potentiel', 'Le plein potentiel', 'progression', 'Faire évoluer un Pokémon jusqu''à son dernier stade évolutif (ne compte que jusqu''au troisième stade)', '300 Pokédollars + 1 Pierre évolutive au choix', 300, '[{"slug": "bon-pierre-evolution", "quantite": 1}]'::jsonb, 'dernier_stade', 1, 68),
  ('l-amour-nous-guidera', 'L''amour nous guidera', 'progression', 'Faire évoluer un Pokémon grâce au bonheur', '500 Pokédollars', 500, '[]'::jsonb, null, null, 69),
  ('premiers-mots', 'Premiers mots', 'rp', 'Avoir posté 10 RP', '200 Pokédollars', 200, '[]'::jsonb, 'rp_clotures', 10, 70),
  ('plume-debutante', 'Plume débutante', 'rp', 'Avoir posté 20 RP', '400 Pokédollars', 400, '[]'::jsonb, 'rp_clotures', 20, 71),
  ('plume-confirmee', 'Plume confirmée', 'rp', 'Avoir posté 50 RP', '600 Pokédollars', 600, '[]'::jsonb, 'rp_clotures', 50, 72),
  ('ecrivain-passionne', 'Écrivain passionné', 'rp', 'Avoir posté 100 RP', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'rp_clotures', 100, 73),
  ('premieres-rencontres', 'Premières rencontres', 'rp', 'Avoir fait un RP avec cinq membres différents', '250 Pokédollars', 250, '[]'::jsonb, 'partenaires', 5, 74),
  ('toujours-plus-d-amis', 'Toujours plus d''amis', 'rp', 'Avoir fait un RP avec dix membres différents', '500 Pokédollars + 2 Super Balls', 500, '[{"slug": "great-ball", "quantite": 2}]'::jsonb, 'partenaires', 10, 75),
  ('engage-dans-la-vie-active', 'Engagé dans la vie active', 'rp', 'Participer à son premier événement officiel du forum', '300 Pokédollars', 300, '[]'::jsonb, 'evenements', 1, 76),
  ('toujours-de-la-partie', 'Toujours de la partie', 'rp', 'Avoir participé à trois événements officiels du forum', '600 Pokédollars + 1 objet exclusif d''événement', 600, '[{"slug": "bon-objet-evenement", "quantite": 1}]'::jsonb, 'evenements', 3, 77),
  ('fidele-au-rendez-vous', 'Fidèle au rendez-vous', 'rp', 'Avoir participé à dix événements officiels du forum', '1 500 Pokédollars + 1 pierre d’évolution au choix', 1500, '[{"slug": "bon-pierre-evolution", "quantite": 1}]'::jsonb, 'evenements', 10, 78),
  ('toujours-inspire', 'Toujours inspiré', 'rp', 'Participer à 5 RPs en même temps', '250 Pokédollars', 250, '[]'::jsonb, 'rp_en_cours', 5, 79),
  ('plus-rapide-que-l-eclair', 'Plus rapide que l''éclair', 'rp', 'Répondre à un RP en moins de 30 minutes', '200 Pokédollars + 1 Poké Ball', 200, '[{"slug": "poke-ball", "quantite": 1}]'::jsonb, null, null, 80),
  ('infatigable', 'Infatigable', 'rp', 'Poster 5 RPs de plus de 500 mots dans la même journée', '500 Pokédollars + 1 Super Bonbon', 500, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, null, null, 81),
  ('premiers-echanges', 'Premiers échanges', 'forum', 'Avoir posté 50 messages sur le forum', '100 Pokédollars', 100, '[]'::jsonb, 'messages_forum', 50, 82),
  ('moulin-a-paroles', 'Moulin à paroles', 'forum', 'Avoir posté 100 messages sur le forum', '150 Pokédollars', 150, '[]'::jsonb, 'messages_forum', 100, 83),
  ('pipelette', 'Pipelette', 'forum', 'Avoir posté 300 messages sur le forum', '200 Pokédollars', 200, '[]'::jsonb, 'messages_forum', 300, 84),
  ('accro-du-clavier', 'Accro du clavier', 'forum', 'Avoir posté 500 messages sur le forum', '400 Pokédollars + 5 Poké Balls', 400, '[{"slug": "poke-ball", "quantite": 5}]'::jsonb, 'messages_forum', 500, 85),
  ('veteran-de-rhode', 'Vétéran de Rhode', 'forum', 'Avoir posté 1 000 messages sur le forum', '1 000 Pokédollars + 1 objet au choix de la boutique pokemon', 1000, '[{"slug": "bon-boutique", "quantite": 1}]'::jsonb, 'messages_forum', 1000, 86),
  ('voix-de-rhode', 'Voix de Rhode', 'forum', 'Avoir posté 2 000 messages sur le forum', '1 250 Pokédollars + 1 Super Bonbon', 1250, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'messages_forum', 2000, 87),
  ('pilier-du-forum', 'Pilier du forum', 'forum', 'Avoir posté 3 500 messages sur le forum', '1 500 Pokédollars + 2 Super Bonbons', 1500, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'messages_forum', 3500, 88),
  ('memoire-du-forum', 'Mémoire du forum', 'forum', 'Avoir posté 5 000 messages sur le forum', '2 000 Pokédollars + 3 Super Bonbons', 2000, '[{"slug": "rare-candy", "quantite": 3}]'::jsonb, 'messages_forum', 5000, 89),
  ('monument-de-rhode', 'Monument de Rhode', 'forum', 'Avoir posté 7 500 messages sur le forum', '2 500 Pokédollars + 1 Master Ball', 2500, '[{"slug": "master-ball", "quantite": 1}]'::jsonb, 'messages_forum', 7500, 90),
  ('institution-de-rhode', 'Institution de Rhode', 'forum', 'Avoir posté 10 000 messages sur le forum', '4 000 Pokédollars + 2 Master Balls', 4000, '[{"slug": "master-ball", "quantite": 2}]'::jsonb, 'messages_forum', 10000, 91),
  ('premier-bonjour', 'Premier bonjour', 'entraide', 'Souhaiter la bienvenue dans une présentation', '100 Pokédollars', 100, '[]'::jsonb, 'entraide_accueil', 1, 92),
  ('visage-familier', 'Visage familier', 'entraide', 'Souhaiter la bienvenue dans 5 présentations', '300 Pokédollars + 2 Super Balls', 300, '[{"slug": "great-ball", "quantite": 2}]'::jsonb, 'entraide_accueil', 5, 93),
  ('comite-d-accueil', 'Comité d''accueil', 'entraide', 'Souhaiter la bienvenue dans 15 présentations', '600 Pokédollars + 1 Super Bonbon', 600, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'entraide_accueil', 15, 94),
  ('chaleur-humaine', 'Chaleur humaine', 'entraide', 'Souhaiter la bienvenue dans 30 présentations', '1 000 Pokédollars + 2 Super Bonbons', 1000, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'entraide_accueil', 30, 95),
  ('coeur-de-rhode', 'Cœur de Rhode', 'entraide', 'Souhaiter la bienvenue dans 60 présentations', '2 000 Pokédollars + 1 Master Ball', 2000, '[{"slug": "master-ball", "quantite": 1}]'::jsonb, 'entraide_accueil', 60, 96),
  ('coup-de-main', 'Coup de main', 'entraide', 'Aider quelqu''un à créer son personnage', '200 Pokédollars', 200, '[]'::jsonb, 'entraide_aide', 1, 97),
  ('bon-conseil', 'Bon conseil', 'entraide', 'Aider 5 personnes à créer leur personnage', '600 Pokédollars + 1 Super Bonbon', 600, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'entraide_aide', 5, 98),
  ('mentor-de-rhode', 'Mentor de Rhode', 'entraide', 'Aider 10 personnes à créer leur personnage', '1 500 Pokédollars + 2 Super Bonbons', 1500, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'entraide_aide', 10, 99),
  ('petite-idee', 'Petite idée', 'entraide', 'Poster une demande ou une suggestion', '100 Pokédollars', 100, '[]'::jsonb, 'entraide_idees', 1, 100),
  ('boite-a-idees', 'Boîte à idées', 'entraide', 'Poster 5 demandes ou suggestions, une par jour au plus', '400 Pokédollars + 2 Super Balls', 400, '[{"slug": "great-ball", "quantite": 2}]'::jsonb, 'entraide_idees', 5, 101),
  ('architecte-du-forum', 'Architecte du forum', 'entraide', 'Poster 15 demandes ou suggestions, une par jour au plus', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'entraide_idees', 15, 102),
  ('porte-ouverte', 'Porte ouverte', 'entraide', 'Lancer un RP libre que quelqu''un rejoint', '200 Pokédollars', 200, '[]'::jsonb, 'entraide_libres', 1, 103),
  ('rendez-vous-regulier', 'Rendez-vous régulier', 'entraide', 'Lancer 5 RP libres que quelqu''un rejoint', '600 Pokédollars + 2 Hyper Balls', 600, '[{"slug": "ultra-ball", "quantite": 2}]'::jsonb, 'entraide_libres', 5, 104),
  ('rassembleur', 'Rassembleur', 'entraide', 'Lancer 15 RP libres que quelqu''un rejoint', '1 500 Pokédollars + 2 Super Bonbons', 1500, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'entraide_libres', 15, 105),
  ('ame-de-rhode', 'Âme de Rhode', 'entraide', 'Avoir une médaille dans chacune des quatre séries d''entraide', '1 500 Pokédollars + 1 Master Ball', 1500, '[{"slug": "master-ball", "quantite": 1}]'::jsonb, 'entraide_familles', 4, 106),
  ('chance-insolente', 'Chance insolente', 'speciale', 'Capturer son tout premier Pokémon chromatique', '500 Pokédollars + 5 Poké Balls', 500, '[{"slug": "poke-ball", "quantite": 5}]'::jsonb, 'chromatiques', 1, 107),
  ('equipe-atypique', 'Équipe atypique', 'speciale', 'Avoir une équipe composée de six types différents', '500 Pokédollars + 1 Super Bonbon', 500, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'equipe_six_types', 1, 108),
  ('la-legende-de-rhode', 'La Légende de Rhode', 'speciale', 'Avoir vu un Pokémon légendaire au cours d''un événement', '300 Pokédollars', 300, '[]'::jsonb, null, null, 109),
  ('legende-vivante', 'Légende vivante', 'speciale', 'Avoir obtenu plus de 20 médailles', '1 000 Pokédollars + 1 Rappel', 1000, '[{"slug": "revive", "quantite": 1}]'::jsonb, 'medailles', 21, 110)
on conflict (slug) do update set
  nom = excluded.nom,
  categorie = excluded.categorie,
  exigence = excluded.exigence,
  recompense = excluded.recompense,
  pokedollars = excluded.pokedollars,
  objets = excluded.objets,
  mesure = excluded.mesure,
  seuil = excluded.seuil,
  rang = excluded.rang;

-- ─────────────────────────────────────────────────────────────────────
--  8 · CE QUE LE CARNET MONTRE
--
--  Un seul appel pour le Dashboard et pour « Mes médailles ». Le texte
--  des médailles n'est PAS rendu : la page a déjà data/medailles.json.
--
--  p = { "forumUserId": 4 } — comme `mon_coin` : le personnage de la
--  page s'il est à moi, sinon celui de la session.
-- ─────────────────────────────────────────────────────────────────────
create or replace function mon_avancement(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi uuid := coin_de_qui(p);
begin
  if v_moi is null then return null; end if;
  return jsonb_build_object(
    'stats',   stats_du_joueur(v_moi),
    'mesures', mesures_du_joueur(v_moi),
    'obtenues', coalesce((
      select jsonb_agg(jsonb_build_object('slug', o.medaille, 'le', o.obtenue_le)
                       order by o.obtenue_le desc, o.medaille)
        from medaille_obtenue o where o.joueur_id = v_moi), '[]'::jsonb),
    'lieux', coalesce((
      select jsonb_agg(jsonb_build_object('groupe', l.groupe, 'nom', l.nom, 'visite', l.visite)
                       order by l.groupe, l.nom)
        from lieux_du_joueur(v_moi) l), '[]'::jsonb),
    'evenements', coalesce((
      select jsonb_agg(jsonb_build_object('nom', e.nom, 'jour', e.jour) order by e.jour desc, e.id)
        from presence_a_un_evenement x join evenement_du_forum e on e.id = x.evenement_id
       where x.joueur_id = v_moi), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function mon_avancement(jsonb) from public, anon, authenticated;
grant execute on function mon_avancement(jsonb) to authenticated, service_role;
