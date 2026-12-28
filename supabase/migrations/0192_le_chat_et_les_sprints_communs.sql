-- ════════════════════════════════════════════════════════════════════
--  0192 · Le chat de l'atelier et les sprints communs
--
--  « Parfois, on aime lancer ces "sprints" d'écriture en même temps. Ça
--  nous aide. […] Un chat avec tous les joueurs validés ou avec un seul
--  joueur dans cet onglet ? Pouvoir lancer des sessions d'écriture
--  ensemble ? » — 27 décembre. Et le même jour : « Compter le nombre de
--  mots écrits à la fin de la session. L'afficher auto dans le chat.
--  Voir celui des autres. Comme le Sprinto bot sur Discord. »
--
--  Décidé avec Callista : les messages vivent 24 h puis sont effacés ;
--  le salon est ouvert à tous les joueurs validés (ceux qui ont une
--  ligne dans `joueur`) ; on peut aussi parler à un seul joueur.
--
--  · `atelier_mot` : un message. Le salon est `general`, ou
--    `a:<id>:<id>` pour deux joueurs (les deux identifiants rangés, pour
--    qu'une conversation n'ait qu'un nom). Un message de genre `sprint`
--    est écrit par la base : un sprint lancé, ou les mots de quelqu'un à
--    la fin d'un sprint.
--  · `atelier_sprint`, `atelier_sprinteur` : un sprint commun et ceux
--    qui l'ont rejoint, avec leurs mots à la fin.
--
--  PAS D'ÉCRITURE DIRECTE : tout passe par des fonctions, qui vérifient
--  le salon, bornent le débit et effacent ce qui a plus de 24 h. Il n'y
--  a pas de tâche planifiée : la lecture cache ce qui est vieux, et
--  chaque envoi supprime ce qui l'est.
--
--  PAS DE TEMPS RÉEL : le carnet relit toutes les quelques secondes,
--  tant que l'onglet est ouvert et visible. Un forum de quelques
--  dizaines de joueurs n'a pas besoin de plus.
-- ════════════════════════════════════════════════════════════════════

create table if not exists atelier_sprint (
  id        bigint generated always as identity primary key,
  lance_par uuid        not null references joueur(id) on delete cascade,
  debut     timestamptz not null,
  minutes   integer     not null check (minutes between 5 and 240),
  cree_le   timestamptz not null default now()
);

create index if not exists atelier_sprint_debut on atelier_sprint (debut desc);

create table if not exists atelier_sprinteur (
  sprint_id  bigint      not null references atelier_sprint(id) on delete cascade,
  joueur_id  uuid        not null references joueur(id) on delete cascade,
  rejoint_le timestamptz not null default now(),
  mots       integer     check (mots between 0 and 100000),
  fini_le    timestamptz,
  primary key (sprint_id, joueur_id)
);

create table if not exists atelier_mot (
  id        bigint generated always as identity primary key,
  salon     text        not null
              check (salon = 'general'
                     or salon ~ '^a:[0-9a-f-]{36}:[0-9a-f-]{36}$'),
  auteur    uuid        not null references joueur(id) on delete cascade,
  genre     text        not null default 'mot' check (genre in ('mot', 'sprint')),
  texte     text        not null check (length(btrim(texte)) between 1 and 500),
  sprint_id bigint      references atelier_sprint(id) on delete set null,
  mots      integer     check (mots between 0 and 100000),
  le        timestamptz not null default now()
);

create index if not exists atelier_mot_salon on atelier_mot (salon, id desc);
create index if not exists atelier_mot_le on atelier_mot (le);

--  LES TROIS TABLES NE SE LISENT QUE PAR LES FONCTIONS : RLS active, et
--  aucune politique. Une lecture directe rend zéro ligne.
alter table atelier_mot enable row level security;
alter table atelier_sprint enable row level security;
alter table atelier_sprinteur enable row level security;
revoke all on atelier_mot, atelier_sprint, atelier_sprinteur from anon, authenticated;

-- ── ce qui sert à tout ──────────────────────────────────────────────

/** Le personnage demandé, s'il est à la personne connectée. */
create or replace function atelier_moi(p jsonb) returns uuid as $$
declare
  v uuid;
begin
  begin
    v := (p->>'joueurId')::uuid;
  exception when others then
    return null;
  end;
  if v is null or v not in (select mes_joueurs()) then return null; end if;
  return v;
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** Le nom d'une conversation à deux : les deux identifiants rangés. */
create or replace function atelier_salon_a_deux(a uuid, b uuid) returns text as $$
  select 'a:' || least(a::text, b::text) || ':' || greatest(a::text, b::text)
$$ language sql immutable;

/** Vrai si ce salon est lisible par ce personnage. */
create or replace function atelier_salon_ouvert(p_salon text, p_moi uuid) returns boolean as $$
  select p_salon = 'general'
      or (p_salon like 'a:%' and (split_part(p_salon, ':', 2) = p_moi::text
                                  or split_part(p_salon, ':', 3) = p_moi::text))
$$ language sql immutable;

-- ── lire l'atelier ──────────────────────────────────────────────────

create or replace function l_atelier(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi uuid := atelier_moi(p);
  v_salon text := coalesce(p->>'salon', 'general');
  v_apres bigint := coalesce((p->>'apres')::bigint, 0);
  v_cherche text := btrim(coalesce(p->>'cherche', ''));
begin
  if v_moi is null then
    return jsonb_build_object('erreur', 'pas-de-personnage');
  end if;
  if not atelier_salon_ouvert(v_salon, v_moi) then
    v_salon := 'general';
  end if;

  return jsonb_build_object(
    'salon', v_salon,
    'mots', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', m.id, 'auteur', m.auteur, 'pseudo', j.pseudo, 'genre', m.genre,
               'texte', m.texte, 'sprintId', m.sprint_id, 'mots', m.mots, 'le', m.le)
             order by m.id), '[]'::jsonb)
        from (select * from atelier_mot
               where salon = v_salon and id > v_apres and le > now() - interval '24 hours'
               order by id desc limit 120) m
        join joueur j on j.id = m.auteur
    ),
    --  LES SPRINTS QU'ON PEUT ENCORE VOIR : à venir, en cours, ou finis
    --  depuis moins de deux heures — le temps de lire le classement.
    'sprints', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', s.id, 'lancePar', s.lance_par, 'pseudo', j.pseudo,
               'debut', s.debut, 'minutes', s.minutes,
               'fin', s.debut + make_interval(mins => s.minutes),
               'sprinteurs', (
                 select coalesce(jsonb_agg(jsonb_build_object(
                          'joueurId', t.joueur_id, 'pseudo', jt.pseudo, 'mots', t.mots)
                        order by t.mots desc nulls last, t.rejoint_le), '[]'::jsonb)
                   from atelier_sprinteur t join joueur jt on jt.id = t.joueur_id
                  where t.sprint_id = s.id))
             order by s.debut), '[]'::jsonb)
        from atelier_sprint s join joueur j on j.id = s.lance_par
       where s.debut + make_interval(mins => s.minutes) > now() - interval '2 hours'
    ),
    --  MES CONVERSATIONS À DEUX des dernières 24 h, la plus récente en tête.
    'salons', (
      select coalesce(jsonb_agg(jsonb_build_object('salon', c.salon, 'avec', c.avec,
                                                   'pseudo', ja.pseudo, 'dernier', c.dernier)
                                order by c.dernier desc), '[]'::jsonb)
        from (
          select m.salon,
                 (case when split_part(m.salon, ':', 2) = v_moi::text
                       then split_part(m.salon, ':', 3) else split_part(m.salon, ':', 2) end)::uuid as avec,
                 max(m.le) as dernier
            from atelier_mot m
           where m.salon like 'a:%' and atelier_salon_ouvert(m.salon, v_moi)
             and m.le > now() - interval '24 hours'
           group by m.salon
        ) c join joueur ja on ja.id = c.avec
    ),
    'trouves', case when length(v_cherche) < 2 then '[]'::jsonb else (
      select coalesce(jsonb_agg(jsonb_build_object('joueurId', j.id, 'pseudo', j.pseudo,
                                                   'salon', atelier_salon_a_deux(v_moi, j.id))
                                order by j.pseudo), '[]'::jsonb)
        from (select id, pseudo from joueur
               where id <> v_moi and id not in (select mes_joueurs())
                 and pseudo ilike '%' || replace(replace(v_cherche, '%', ''), '_', '') || '%'
               order by pseudo limit 8) j
    ) end
  );
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── écrire dans l'atelier ───────────────────────────────────────────

create or replace function dire_a_l_atelier(p jsonb) returns jsonb as $$
declare
  v_moi uuid := atelier_moi(p);
  v_salon text := coalesce(p->>'salon', 'general');
  v_texte text := btrim(coalesce(p->>'texte', ''));
  v_autre uuid;
  v_id bigint;
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;
  if length(v_texte) = 0 or length(v_texte) > 500 then
    return jsonb_build_object('erreur', 'texte');
  end if;
  if not atelier_salon_ouvert(v_salon, v_moi) then
    return jsonb_build_object('erreur', 'salon');
  end if;
  if v_salon like 'a:%' then
    v_autre := (case when split_part(v_salon, ':', 2) = v_moi::text
                     then split_part(v_salon, ':', 3) else split_part(v_salon, ':', 2) end)::uuid;
    if not exists (select 1 from joueur where id = v_autre) then
      return jsonb_build_object('erreur', 'salon');
    end if;
  end if;
  --  UN DÉBIT BORNÉ : vingt messages par minute et par personnage. Assez
  --  pour une conversation vive, pas assez pour noyer le salon.
  if (select count(*) from atelier_mot
       where auteur = v_moi and genre = 'mot' and le > now() - interval '1 minute') >= 20 then
    return jsonb_build_object('erreur', 'trop-vite');
  end if;
  delete from atelier_mot where le < now() - interval '24 hours';
  insert into atelier_mot (salon, auteur, texte) values (v_salon, v_moi, v_texte)
    returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$ language plpgsql volatile security definer set search_path = public, pg_temp;

-- ── les sprints communs ─────────────────────────────────────────────

create or replace function lancer_un_sprint(p jsonb) returns jsonb as $$
declare
  v_moi uuid := atelier_moi(p);
  v_minutes integer := coalesce((p->>'minutes')::integer, 0);
  v_dans integer := coalesce((p->>'dans')::integer, 0);
  v_debut timestamptz;
  v_id bigint;
  v_pseudo text;
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;
  if v_minutes not between 5 and 240 or v_dans not between 0 and 120 then
    return jsonb_build_object('erreur', 'duree');
  end if;
  --  UN SEUL SPRINT À VENIR OU EN COURS PAR PERSONNAGE : le salon ne doit
  --  pas se remplir d'annonces.
  if exists (select 1 from atelier_sprint
              where lance_par = v_moi and debut + make_interval(mins => minutes) > now()) then
    return jsonb_build_object('erreur', 'deja');
  end if;
  v_debut := date_trunc('minute', now()) + make_interval(mins => v_dans)
             + case when v_dans = 0 then now() - date_trunc('minute', now()) else interval '0' end;
  insert into atelier_sprint (lance_par, debut, minutes) values (v_moi, v_debut, v_minutes)
    returning id into v_id;
  insert into atelier_sprinteur (sprint_id, joueur_id) values (v_id, v_moi);
  select pseudo into v_pseudo from joueur where id = v_moi;
  delete from atelier_mot where le < now() - interval '24 hours';
  insert into atelier_mot (salon, auteur, genre, texte, sprint_id)
    values ('general', v_moi, 'sprint',
            v_pseudo || ' lance un sprint de ' || v_minutes || ' min'
              || case when v_dans = 0 then ', tout de suite.'
                      else ', départ à ' || to_char(v_debut at time zone 'Europe/Paris', 'HH24" h "MI') || '.' end,
            v_id);
  return jsonb_build_object('id', v_id, 'debut', v_debut,
                            'fin', v_debut + make_interval(mins => v_minutes));
end $$ language plpgsql volatile security definer set search_path = public, pg_temp;

create or replace function rejoindre_le_sprint(p jsonb) returns jsonb as $$
declare
  v_moi uuid := atelier_moi(p);
  v_sprint atelier_sprint;
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;
  select * into v_sprint from atelier_sprint where id = (p->>'sprintId')::bigint;
  if not found then return jsonb_build_object('erreur', 'inconnu'); end if;
  if v_sprint.debut + make_interval(mins => v_sprint.minutes) <= now() then
    return jsonb_build_object('erreur', 'fini');
  end if;
  insert into atelier_sprinteur (sprint_id, joueur_id) values (v_sprint.id, v_moi)
    on conflict do nothing;
  return jsonb_build_object('id', v_sprint.id, 'debut', v_sprint.debut,
                            'fin', v_sprint.debut + make_interval(mins => v_sprint.minutes));
end $$ language plpgsql volatile security definer set search_path = public, pg_temp;

/** La fin d'un sprint commun : les mots de ce personnage, gardés dans le
 *  sprint, dans ses stats (`sprint_fait`, 0187), et dits dans le salon. */
create or replace function finir_mon_sprint(p jsonb) returns jsonb as $$
declare
  v_moi uuid := atelier_moi(p);
  v_sprint atelier_sprint;
  v_mots integer := greatest(0, least(100000, coalesce((p->>'mots')::integer, 0)));
  v_pseudo text;
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;
  select * into v_sprint from atelier_sprint where id = (p->>'sprintId')::bigint;
  if not found then return jsonb_build_object('erreur', 'inconnu'); end if;
  --  PAS AVANT LA FIN (une minute de grâce pour les horloges qui
  --  avancent) ET UNE SEULE FOIS : rejouer la fin ne double rien.
  if v_sprint.debut + make_interval(mins => v_sprint.minutes) > now() + interval '1 minute' then
    return jsonb_build_object('erreur', 'pas-fini');
  end if;
  update atelier_sprinteur set mots = v_mots, fini_le = now()
   where sprint_id = v_sprint.id and joueur_id = v_moi and mots is null;
  if not found then return jsonb_build_object('erreur', 'deja-ou-absent'); end if;
  insert into sprint_fait (joueur_id, minutes, mots) values (v_moi, v_sprint.minutes, v_mots);
  select pseudo into v_pseudo from joueur where id = v_moi;
  insert into atelier_mot (salon, auteur, genre, texte, sprint_id, mots)
    values ('general', v_moi, 'sprint',
            v_pseudo || ' a écrit ' || v_mots || ' mot' || case when v_mots > 1 then 's' else '' end
              || ' pendant le sprint.',
            v_sprint.id, v_mots);
  return jsonb_build_object('mots', v_mots);
end $$ language plpgsql volatile security definer set search_path = public, pg_temp;

revoke all on function atelier_moi(jsonb), l_atelier(jsonb), dire_a_l_atelier(jsonb),
  lancer_un_sprint(jsonb), rejoindre_le_sprint(jsonb), finir_mon_sprint(jsonb),
  atelier_salon_a_deux(uuid, uuid), atelier_salon_ouvert(text, uuid) from public, anon;
grant execute on function l_atelier(jsonb), dire_a_l_atelier(jsonb), lancer_un_sprint(jsonb),
  rejoindre_le_sprint(jsonb), finir_mon_sprint(jsonb) to authenticated;

comment on table atelier_mot is
  'Le chat de l''onglet Écrire (0192) : le salon `general` ou une conversation '
  'à deux. Lisible 24 h, effacé au premier envoi qui suit. Écrit et lu par '
  'les fonctions seulement.';
comment on table atelier_sprint is 'Les sprints d''écriture communs (0192).';
comment on table atelier_sprinteur is 'Qui a rejoint un sprint commun, et ses mots à la fin (0192).';
comment on function l_atelier(jsonb) is
  'Le salon demandé (messages des dernières 24 h après `apres`), les sprints '
  'visibles, mes conversations à deux, et les joueurs trouvés par `cherche`.';
