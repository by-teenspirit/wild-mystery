-- ════════════════════════════════════════════════════════════════════
--  0188 · Les félicitations dans la vie de Rhode, et les gestes du staff
--
--  Callista, 27 décembre 2026 :
--    « Ajoute aussi des félicitations quand quelqu'un passe au prochain
--      palier, remplit une médaille, ou un badge dans "la vie de Rhode" »
--    « Gère pour qu'on puisse accorder un badge, au cas où un palier
--      (même si tu dois faire ça automatiquement) ou une médaille si
--      besoin »
--    « permet nous d'attribuer via le panneau staff un pokémon à un
--      joueur. De choisir le talent, le sexe, le niveau et la nature. tu
--      t'occupes de ses attaques automatiquement. »
--
--  1 · LA VIE DE RHODE dit deux choses de plus : un palier franchi
--      (`joueur.palier_depuis`, posé par la relève depuis la 0185, et
--      par le staff ici) et une médaille obtenue (`medaille_obtenue`).
--      Le badge y était déjà (0160) ; rien ne l'écrivait, le staff le
--      peut maintenant. La phrase, et les félicitations, sont dans
--      `src/navigateur/vie.ts` : changer une tournure ne demande pas de
--      migration.
--
--  2 · LE STAFF ACCORDE un badge, un palier, n'importe quelle médaille
--      (celles que la relève compte aussi, en cas de besoin) et un
--      Pokémon. Chaque geste laisse une ligne dans `geste_du_staff`, avec
--      son motif et le nom de qui l'a fait — comme `cadeau_du_staff`
--      (0164).
-- ════════════════════════════════════════════════════════════════════

-- ── 0 · le registre des gestes ──────────────────────────────────────
create table if not exists geste_du_staff (
  id         bigint generated always as identity primary key,
  joueur_id  uuid        not null references joueur(id) on delete cascade,
  quoi       text        not null check (quoi in
               ('badge', 'badge_retire', 'palier', 'medaille', 'pokemon')),
  detail     jsonb       not null default '{}'::jsonb,
  motif      text        not null check (length(btrim(motif)) between 1 and 300),
  par        text        not null,
  fait_le    timestamptz not null default now()
);
create index if not exists geste_du_staff_du_joueur on geste_du_staff (joueur_id, fait_le desc);
alter table geste_du_staff enable row level security;
revoke all on geste_du_staff from public, anon, authenticated;

comment on table geste_du_staff is
  'Ce que le staff a accordé à la main — badge, palier, médaille, Pokémon —, '
  'avec son motif et son auteur (0188).';

-- ── 1 · la vie de Rhode : le palier et la médaille ──────────────────
--
--  UN SEUL MOTIF CHANGE dans `vie_de_rhode` (0160) : on ajoute deux
--  branches avant la fin de la liste des événements. Même méthode que
--  la 0181 : relire la définition en place, remplacer, et s'arrêter si
--  le motif n'y est pas exactement une fois.
do $migration$
declare
  v_def   text := pg_get_functiondef('vie_de_rhode(jsonb)'::regprocedure);
  v_avant constant text := $m$      from evolution_faite v
  ),$m$;
  v_apres constant text := $m$      from evolution_faite v
    union all
    --  un palier franchi (0188) : la date est celle du passage
    select 'palier', j.id, null, null, null, false, j.palier::integer,
           null, null, null, j.palier_depuis
      from joueur j
     where j.palier > 1 and j.palier_depuis is not null
    union all
    --  une médaille obtenue (0188), sous son nom
    select 'medaille', o.joueur_id, null, null, null, false, null,
           m.nom, null, null, o.obtenue_le
      from medaille_obtenue o join medaille m on m.slug = o.medaille
  ),$m$;
begin
  if position($m$select 'palier', j.id$m$ in v_def) > 0 then
    return;
  end if;
  if (length(v_def) - length(replace(v_def, v_avant, ''))) <> length(v_avant) then
    raise exception 'VIE_DE_RHODE_A_CHANGE : la fin des événements n''est pas où on l''attend';
  end if;
  execute replace(v_def, v_avant, v_apres);
end
$migration$;

revoke all on function vie_de_rhode(jsonb) from public;
grant execute on function vie_de_rhode(jsonb) to anon, authenticated, service_role;

-- ── 2 · les onze badges ─────────────────────────────────────────────
--
--  `badge.arene` porte le NOM de l'arène, celui de `data/arenes.json` :
--  c'est ce que le Dashboard compare (`src/navigateur/dashboard.ts`,
--  `badges.find((b) => b.arene === a.nom)`). La liste est fermée ici
--  pour qu'une faute de frappe ne fasse pas un douzième badge.
create or replace function arenes_de_rhode() returns text[] as $$
  select array[
    'Arène Eau', 'Arène Feu', 'Colosseum de Targare', 'Arène Plante',
    'Arène Roche', 'Arène Acier', 'Colosseum de Phenacit', 'Colosseum de Rhode',
    'Arène Vol', 'Arène Ténèbres', 'Colosseum de Titanite'
  ]::text[]
$$ language sql immutable;

--  Le joueur et le motif, lus de la même façon par les quatre gestes.
create or replace function staff_le_joueur(p jsonb) returns joueur as $$
declare
  v_j     joueur%rowtype;
  v_motif text := btrim(coalesce(p->>'motif', ''));
begin
  begin
    select * into v_j from joueur where forum_user_id = nullif(p->>'forumUserId', '')::integer;
  exception when others then
    raise exception 'JOUEUR_INCONNU';
  end;
  if v_j.id is null then raise exception 'JOUEUR_INCONNU'; end if;
  if v_motif = '' then raise exception 'MOTIF_MANQUANT'; end if;
  if length(v_motif) > 300 then raise exception 'MOTIF_TROP_LONG'; end if;
  return v_j;
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

--  p = { "forumUserId": 4, "arene": "Arène Feu", "le": "2026-12-27", "motif": "…" }
create or replace function accorder_un_badge(p jsonb) returns jsonb as $$
declare
  v_par   text := staff_de_la_session();
  v_j     joueur%rowtype;
  v_arene text := btrim(coalesce(p->>'arene', ''));
  v_le    timestamptz;
  v_pose  boolean;
begin
  if v_par is null then raise exception 'PAS_STAFF'; end if;
  v_j := staff_le_joueur(p);
  if not (v_arene = any (arenes_de_rhode())) then raise exception 'ARENE_INCONNUE'; end if;
  begin
    v_le := coalesce(nullif(p->>'le', '')::date::timestamptz + interval '12 hours', now());
  exception when others then
    raise exception 'DATE_ILLISIBLE';
  end;
  if v_le > now() + interval '1 day' then raise exception 'DATE_FUTURE'; end if;
  v_le := least(v_le, now());

  insert into badge (joueur_id, arene, obtenu_le) values (v_j.id, v_arene, v_le)
  on conflict (joueur_id, arene) do nothing;
  get diagnostics v_pose = row_count;
  if not v_pose then raise exception 'BADGE_DEJA_LA'; end if;

  insert into geste_du_staff (joueur_id, quoi, detail, motif, par)
  values (v_j.id, 'badge', jsonb_build_object('arene', v_arene), btrim(p->>'motif'), 'staff:' || v_par);
  return badges_du_membre(p);
end $$ language plpgsql security definer set search_path = public, pg_temp;

--  p = { "forumUserId": 4, "arene": "Arène Feu", "motif": "…" }
create or replace function retirer_un_badge(p jsonb) returns jsonb as $$
declare
  v_par   text := staff_de_la_session();
  v_j     joueur%rowtype;
  v_arene text := btrim(coalesce(p->>'arene', ''));
begin
  if v_par is null then raise exception 'PAS_STAFF'; end if;
  v_j := staff_le_joueur(p);
  delete from badge where joueur_id = v_j.id and arene = v_arene;
  if not found then raise exception 'PAS_CE_BADGE'; end if;
  insert into geste_du_staff (joueur_id, quoi, detail, motif, par)
  values (v_j.id, 'badge_retire', jsonb_build_object('arene', v_arene), btrim(p->>'motif'),
          'staff:' || v_par);
  return badges_du_membre(p);
end $$ language plpgsql security definer set search_path = public, pg_temp;

--  p = { "forumUserId": 4 } → les onze, gagnés ou pas, dans l'ordre des niveaux.
create or replace function badges_du_membre(p jsonb) returns jsonb as $$
declare
  v_joueur uuid;
begin
  if staff_de_la_session() is null then raise exception 'PAS_STAFF'; end if;
  select id into v_joueur from joueur where forum_user_id = nullif(p->>'forumUserId', '')::integer;
  if v_joueur is null then raise exception 'JOUEUR_INCONNU'; end if;
  return jsonb_build_object(
    'palier', (select palier from joueur where id = v_joueur),
    'badges', (select jsonb_agg(jsonb_build_object(
                  'arene', a.nom, 'obtenuLe', b.obtenu_le) order by a.rang)
                 from unnest(arenes_de_rhode()) with ordinality as a(nom, rang)
                 left join badge b on b.joueur_id = v_joueur and b.arene = a.nom));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 3 · le palier, à la main ────────────────────────────────────────
--
--  LA RELÈVE MONTE TOUTE SEULE (0185). Ceci est la porte pour le reste :
--  une erreur, un cas que les objectifs ne voient pas. On peut aussi
--  redescendre — la relève, elle, ne redescend jamais, et remontera
--  d'elle-même si les objectifs sont remplis.
--
--  p = { "forumUserId": 4, "palier": 2, "motif": "…" }
create or replace function accorder_un_palier(p jsonb) returns jsonb as $$
declare
  v_par    text := staff_de_la_session();
  v_j      joueur%rowtype;
  v_palier smallint;
begin
  if v_par is null then raise exception 'PAS_STAFF'; end if;
  v_j := staff_le_joueur(p);
  begin
    v_palier := (p->>'palier')::smallint;
  exception when others then
    raise exception 'PALIER_ILLISIBLE';
  end;
  if v_palier is null or v_palier not between 1 and 3 then raise exception 'PALIER_ILLISIBLE'; end if;
  if v_palier = v_j.palier then raise exception 'DEJA_A_CE_PALIER'; end if;
  update joueur set palier = v_palier, palier_depuis = now() where id = v_j.id;
  insert into geste_du_staff (joueur_id, quoi, detail, motif, par)
  values (v_j.id, 'palier', jsonb_build_object('avant', v_j.palier, 'apres', v_palier),
          btrim(p->>'motif'), 'staff:' || v_par);
  return badges_du_membre(p);
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── 4 · n'importe quelle médaille, si besoin ────────────────────────
--
--  repart de la 0074
--  La règle de la 0074 tenait : on ne décerne pas à la main ce que la
--  relève pose la nuit même. Elle tient toujours PAR DÉFAUT. Avec
--  `forcer`, le staff décerne aussi une médaille comptée — la relève l'a
--  ratée, un compteur s'est trompé — et le geste est noté.
create or replace function decerner_depuis_le_staff(p jsonb)
returns jsonb as $$
declare
  v_qui text;
  v_res jsonb;
  v_j   uuid;
begin
  select s.pseudo into v_qui
    from staff s
    join joueur j on j.forum_user_id = s.forum_user_id
   where j.id = joueur_courant();

  if v_qui is null then
    raise exception 'PAS_STAFF';
  end if;

  if exists (
    select 1 from medaille
     where slug = p->>'medaille' and mesure is not null
  ) then
    if not coalesce((p->>'forcer')::boolean, false) then
      raise exception 'MEDAILLE_AUTOMATIQUE: %', p->>'medaille';
    end if;
    if btrim(coalesce(p->>'motif', '')) = '' then
      raise exception 'MOTIF_MANQUANT';
    end if;
  end if;

  v_res := decerner(
    (p - 'par' - 'forcer' - 'motif') || jsonb_build_object('par', 'staff:' || v_qui)
  );

  if coalesce((p->>'forcer')::boolean, false) then
    select id into v_j from joueur where forum_user_id = nullif(p->>'forumUserId', '')::integer;
    if v_j is not null then
      insert into geste_du_staff (joueur_id, quoi, detail, motif, par)
      values (v_j, 'medaille', jsonb_build_object('medaille', p->>'medaille'),
              left(btrim(p->>'motif'), 300), 'staff:' || v_qui);
    end if;
  end if;
  return v_res;
end $$ language plpgsql security definer set search_path = public, extensions;

--  repart de la 0077
--  Même réponse qu'avant, plus `automatiques` : celles que la relève
--  compte et que le joueur n'a pas encore. Le panneau les cache derrière
--  « Montrer aussi les automatiques ».
create or replace function medailles_a_decerner(p jsonb) returns jsonb as $$
declare
  v_joueur uuid;
  v_pseudo text;
  v_forum  integer := (p->>'forumUserId')::integer;
begin
  if not est_staff() then
    raise exception 'PAS_STAFF';
  end if;
  if v_forum is null or v_forum <= 0 then
    raise exception 'FORUM_USER_ID_MANQUANT';
  end if;

  select id, pseudo into v_joueur, v_pseudo
    from joueur where forum_user_id = v_forum;
  if v_joueur is null then
    raise exception 'JOUEUR_INCONNU';
  end if;

  return jsonb_build_object(
    'forumUserId', v_forum,
    'pseudo',      v_pseudo,
    'obtenues',    (select count(*) from medaille_obtenue where joueur_id = v_joueur),
    'total',       (select count(*) from medaille),
    'aDecerner', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', m.slug, 'nom', m.nom, 'categorie', m.categorie,
        'exigence', m.exigence, 'recompense', m.recompense
      ) order by m.rang)
      from medaille m
     where m.mesure is null
       and not exists (
         select 1 from medaille_obtenue o
          where o.joueur_id = v_joueur and o.medaille = m.slug
       )
    ), '[]'::jsonb),
    'automatiques', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', m.slug, 'nom', m.nom, 'categorie', m.categorie,
        'exigence', m.exigence, 'recompense', m.recompense
      ) order by m.rang)
      from medaille m
     where m.mesure is not null
       and not exists (
         select 1 from medaille_obtenue o
          where o.joueur_id = v_joueur and o.medaille = m.slug
       )
    ), '[]'::jsonb),
    'obtenuesListe', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', m.slug, 'nom', m.nom,
        'obtenueLe', o.obtenue_le, 'par', o.decernee_par
      ) order by o.obtenue_le desc)
      from medaille_obtenue o
      join medaille m on m.slug = o.medaille
     where o.joueur_id = v_joueur
    ), '[]'::jsonb)
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

-- ── 5 · donner un Pokémon ───────────────────────────────────────────
--
--  LE STAFF CHOISIT l'espèce, le niveau, le sexe, la nature et le talent ;
--  LA BASE POSE ses attaques (`poser_les_capacites`, 0044), sa place
--  (l'équipe d'abord, puis la première case libre, comme une adoption au
--  refuge — 0155) et son Pokédex.
--
--  LE TALENT N'A PAS DE TABLE (0063) : `data/talents.json` les porte, et
--  le panneau ne propose que ceux de l'espèce. Ici, un entier positif.
--
--  p = { "forumUserId": 4, "especeId": 25, "niveau": 12, "sexe": "f",
--        "nature": "Timide", "talentId": 9, "chromatique": false,
--        "ancienneEquipe": true, "motif": "…" }
create or replace function natures_de_pokemon() returns text[] as $$
  select array['Assuré', 'Bizarre', 'Brave', 'Calme', 'Discret', 'Docile', 'Doux',
               'Foufou', 'Gentil', 'Hardi', 'Jovial', 'Lâche', 'Malin', 'Malpoli',
               'Mauvais', 'Modeste', 'Naïf', 'Pressé', 'Prudent', 'Pudique', 'Relax',
               'Rigide', 'Sérieux', 'Solo', 'Timide']::text[]
$$ language sql immutable;

create or replace function donner_un_pokemon(p jsonb) returns jsonb as $$
declare
  v_par     text := staff_de_la_session();
  v_j       joueur%rowtype;
  v_espece  integer;
  v_niveau  smallint;
  v_sexe    text := coalesce(nullif(p->>'sexe', ''), 'inconnu');
  v_nature  text := nullif(btrim(coalesce(p->>'nature', '')), '');
  v_talent  integer;
  v_chroma  boolean;
  v_nom     text;
  v_place   smallint;
  v_boite   smallint;
  v_case    smallint;
  v_nouveau uuid;
begin
  if v_par is null then raise exception 'PAS_STAFF'; end if;
  v_j := staff_le_joueur(p);
  begin
    v_espece := (p->>'especeId')::integer;
    v_niveau := coalesce(nullif(p->>'niveau', '')::smallint, 5);
    v_talent := nullif(p->>'talentId', '')::integer;
    v_chroma := coalesce((p->>'chromatique')::boolean, false);
  exception when others then
    raise exception 'POKEMON_ILLISIBLE';
  end;
  select nom_fr into v_nom from espece where id = v_espece;
  if v_nom is null then raise exception 'ESPECE_INCONNUE'; end if;
  if v_niveau not between 1 and 100 then raise exception 'NIVEAU_HORS_BORNES'; end if;
  if v_sexe not in ('m', 'f', 'inconnu') then raise exception 'SEXE_ILLISIBLE'; end if;
  if v_nature is not null and not (v_nature = any (natures_de_pokemon())) then
    raise exception 'NATURE_INCONNUE';
  end if;
  if v_talent is not null and v_talent <= 0 then raise exception 'TALENT_ILLISIBLE'; end if;

  select min(n) into v_place
    from generate_series(1, 6) as n
   where not exists (select 1 from pokemon k
                      where k.joueur_id = v_j.id and k.emplacement = 'equipe' and k.position = n);
  if v_place is null then
    select c.boite_no, c.case_no into v_boite, v_case from premiere_case_libre(v_j.id) as c;
    if v_boite is null then raise exception 'PLUS_UNE_PLACE'; end if;
  end if;

  insert into pokemon (
    joueur_id, espece_id, niveau, xp, sexe, nature, talent_id, chromatique,
    emplacement, position, boite_no, origine
  ) values (
    v_j.id, v_espece, v_niveau, 0, v_sexe, v_nature, v_talent, v_chroma,
    case when v_place is not null then 'equipe' else 'boite' end,
    coalesce(v_place, v_case), coalesce(v_boite, 1),
    case when coalesce((p->>'ancienneEquipe')::boolean, false) then 'ancienne_equipe' else 'autre' end
  ) returning id into v_nouveau;

  perform poser_les_capacites(v_nouveau);

  insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
  values (v_j.id, v_espece, now(), now())
      on conflict (joueur_id, espece_id)
      do update set croise_le  = least(pokedex.croise_le, excluded.croise_le),
                    attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);

  insert into geste_du_staff (joueur_id, quoi, detail, motif, par)
  values (v_j.id, 'pokemon', jsonb_build_object('pokemonId', v_nouveau, 'especeId', v_espece,
            'niveau', v_niveau, 'sexe', v_sexe, 'nature', v_nature, 'talentId', v_talent,
            'chromatique', v_chroma), btrim(p->>'motif'), 'staff:' || v_par);

  return jsonb_build_object(
    'donne', true, 'pseudo', v_j.pseudo, 'pokemonId', v_nouveau, 'espece', v_nom,
    'niveau', v_niveau,
    'attaques', (select count(*) from pokemon_capacite where pokemon_id = v_nouveau),
    'ou', jsonb_build_object('equipe', v_place is not null, 'position', v_place,
                             'boite', v_boite));
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── 6 · qui a le droit ──────────────────────────────────────────────
revoke all on function arenes_de_rhode(), natures_de_pokemon(), staff_le_joueur(jsonb),
  accorder_un_badge(jsonb), retirer_un_badge(jsonb), badges_du_membre(jsonb),
  accorder_un_palier(jsonb), donner_un_pokemon(jsonb) from public, anon;
revoke all on function staff_le_joueur(jsonb) from authenticated;
grant execute on function arenes_de_rhode(), natures_de_pokemon() to authenticated, service_role;
grant execute on function accorder_un_badge(jsonb), retirer_un_badge(jsonb), badges_du_membre(jsonb),
  accorder_un_palier(jsonb), donner_un_pokemon(jsonb) to authenticated, service_role;
grant execute on function staff_le_joueur(jsonb) to service_role;
revoke all on function decerner_depuis_le_staff(jsonb), medailles_a_decerner(jsonb) from public, anon;
grant execute on function decerner_depuis_le_staff(jsonb), medailles_a_decerner(jsonb)
  to authenticated, service_role;
