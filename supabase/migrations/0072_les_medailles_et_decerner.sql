-- ════════════════════════════════════════════════════════════════════
--  0072 · Les médailles, et la seule porte pour les décerner
--
--  « écrit la ligne medaille_obtenue ; crédite les pokédollars et
--  pousse les objets dans le sac ; écrit l'événement dans le journal,
--  donc ça s'affiche dans la vie de Rhode. » — 26 novembre 2026.
--
--  ── UNE SEULE FONCTION, TROIS PORTES ────────────────────────────────
--
--  La relève compte et décerne. Le staff coche et décerne. Callista
--  tape une ligne de SQL et décerne. LES TROIS APPELLENT `decerner()`,
--  et c'est tout l'intérêt : la récompense est versée au même endroit,
--  de la même façon, une fois pour toutes. Trois chemins vers trois
--  `update joueur set pokedollars = ...` auraient fini par diverger,
--  et la divergence se serait vue en pokédollars.
--
--  ── POURQUOI LA RÉCOMPENSE EST DANS LA MÊME TRANSACTION ─────────────
--
--  Décerner la médaille et verser la récompense sont le même geste.
--  Séparés, il existe un instant où la médaille est obtenue sans
--  qu'elle ait rien rapporté — et ce qui arrive dans cet instant
--  (une coupure, une erreur plus loin) ne se rattrape qu'à la main,
--  joueur par joueur. Ici, les deux passent ou aucun des deux.
--
--  ── L'IDEMPOTENCE EST DANS LA CLEF, PAS DANS UN `IF` ────────────────
--
--  La clef primaire est (joueur, médaille). Deux balayages de la
--  relève la même nuit, un staff qui clique deux fois, un rattrapage
--  sur une médaille déjà tombée : `on conflict do nothing` ne rend
--  rien, la fonction s'arrête, et la récompense n'est versée qu'une
--  fois. Une garde écrite en plpgsql (« si elle existe déjà, sortir »)
--  laisserait une fenêtre entre le `select` et l'`insert`, et deux
--  appels simultanés doubleraient la récompense.
--
--  ── UN OBJET INCONNU LÈVE, IL NE S'IGNORE PAS ───────────────────────
--
--  Si une récompense nomme un objet absent du catalogue, la fonction
--  refuse tout. La médaille ne tombe pas, la récompense n'est pas
--  versée à moitié, et l'erreur dit lequel. Avaler l'objet manquant
--  donnerait des joueurs décorés sans leur dû, et personne ne s'en
--  apercevrait avant des mois.
-- ════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────
--  1 · LE CATALOGUE
--
--  Dérivé de data/medailles.json par outils/medailles.py. `exigence`
--  et `recompense` sont le texte de t1012, mot pour mot : ils
--  s'affichent, ils ne se calculent pas. `pokedollars` et `objets`
--  sont la MÊME récompense, lue par la machine.
-- ─────────────────────────────────────────────────────────────────────
create table if not exists medaille (
  slug        text primary key,
  nom         text not null,
  categorie   text not null check (categorie in
                ('capture', 'progression', 'rp', 'speciale')),
  --  « condition » est un mot réservé de PL/pgSQL. Le contourner par
  --  des guillemets marcherait, et piégerait la prochaine personne.
  exigence    text not null,
  recompense  text not null,
  pokedollars integer not null default 0 check (pokedollars >= 0),
  --  [{ "slug": "poke-ball", "quantite": 2 }, …]
  objets      jsonb   not null default '[]'::jsonb,
  --  Ce que la base doit savoir compter, et à partir de quand. Nul =
  --  la base ne sait pas voir cette médaille, c'est le staff qui la
  --  décerne. Treize des soixante-quatre sont dans ce cas.
  mesure      text,
  seuil       integer,
  rang        integer not null
);

comment on column medaille.mesure is
  'Nulle = invisible à la base, décernée par le staff. Non nulle = la '
  'relève la compte et la décerne toute seule.';

-- ─────────────────────────────────────────────────────────────────────
--  2 · CE QU'UN JOUEUR A OBTENU
-- ─────────────────────────────────────────────────────────────────────
create table if not exists medaille_obtenue (
  joueur_id    uuid not null references joueur(id) on delete cascade,
  medaille     text not null references medaille(slug),
  obtenue_le   timestamptz not null default now(),
  --  'releve', 'staff:<pseudo>', 'main'. Qui a décerné se lit sans
  --  croiser trois tables le jour où un joueur conteste.
  decernee_par text not null default 'main',
  primary key (joueur_id, medaille)
);

create index if not exists medaille_obtenue_du_joueur
  on medaille_obtenue (joueur_id, obtenue_le desc);

-- ─────────────────────────────────────────────────────────────────────
--  3 · QUI LIT QUOI
--
--  Les deux tables sont PUBLIQUES en lecture. Le catalogue est une
--  annexe du forum ; les médailles obtenues s'affichent sur la carte
--  dresseur, que tout le monde consulte. Rien de privé n'y est écrit.
--  Personne n'écrit par PostgREST : les lignes viennent de `decerner`.
-- ─────────────────────────────────────────────────────────────────────
alter table medaille         enable row level security;
alter table medaille_obtenue enable row level security;

drop policy if exists "le catalogue des médailles est public" on medaille;
create policy "le catalogue des médailles est public"
  on medaille for select using (true);

drop policy if exists "les médailles obtenues se lisent par tous" on medaille_obtenue;
create policy "les médailles obtenues se lisent par tous"
  on medaille_obtenue for select using (true);

grant select on medaille, medaille_obtenue to anon, authenticated;
revoke insert, update, delete on medaille         from anon, authenticated;
revoke insert, update, delete on medaille_obtenue from anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────
--  4 · DÉCERNER
--
--  p = {
--    "joueurId":     uuid,      -- ou
--    "forumUserId":  integer,   -- le N de /uN
--    "medaille":     "petit-collectionneur",
--    "le":           "2026-11-24T18:00:00Z",   -- facultatif
--    "par":          "staff:Callista"          -- facultatif
--  }
-- ─────────────────────────────────────────────────────────────────────
create or replace function decerner(p jsonb) returns jsonb as $$
declare
  v_joueur   uuid    := nullif(p->>'joueurId', '')::uuid;
  v_forum    integer := nullif(p->>'forumUserId', '')::integer;
  v_slug     text    := p->>'medaille';
  v_le       timestamptz := coalesce(nullif(p->>'le', '')::timestamptz, now());
  v_par      text    := coalesce(nullif(p->>'par', ''), 'main');
  v_med      medaille%rowtype;
  v_pseudo   text;
  v_solde    integer;
  v_objet    jsonb;
  v_objet_id integer;
  v_pose     boolean;
begin
  if v_slug is null then
    raise exception 'MEDAILLE_MANQUANTE';
  end if;

  if v_joueur is null and v_forum is null then
    raise exception 'JOUEUR_MANQUANT';
  end if;
  if v_joueur is null then
    select id into v_joueur from joueur where forum_user_id = v_forum;
  end if;
  select pseudo into v_pseudo from joueur where id = v_joueur;
  if v_pseudo is null then
    raise exception 'JOUEUR_INCONNU';
  end if;

  select * into v_med from medaille where slug = v_slug;
  if not found then
    raise exception 'MEDAILLE_INCONNUE: %', v_slug;
  end if;

  --  ── LA GARDE ─────────────────────────────────────────────────────
  --  Elle est dans la clef primaire, pas dans un `if`. Voir l'en-tête.
  insert into medaille_obtenue (joueur_id, medaille, obtenue_le, decernee_par)
  values (v_joueur, v_slug, v_le, v_par)
  on conflict (joueur_id, medaille) do nothing;

  get diagnostics v_pose = row_count;
  if not v_pose then
    return jsonb_build_object(
      'decernee', false, 'raison', 'DEJA_OBTENUE', 'medaille', v_slug
    );
  end if;

  --  ── LES POKÉDOLLARS ──────────────────────────────────────────────
  update joueur
     set pokedollars = pokedollars + v_med.pokedollars
   where id = v_joueur
   returning pokedollars into v_solde;

  --  ── LES OBJETS ───────────────────────────────────────────────────
  for v_objet in select * from jsonb_array_elements(v_med.objets) loop
    select id into v_objet_id from objet where slug = v_objet->>'slug';
    if v_objet_id is null then
      --  Tout s'annule, y compris la ligne posée plus haut.
      raise exception 'OBJET_INCONNU: %', v_objet->>'slug';
    end if;
    insert into sac (joueur_id, objet_id, quantite)
    values (v_joueur, v_objet_id, (v_objet->>'quantite')::integer)
    on conflict (joueur_id, objet_id)
      do update set quantite = sac.quantite + excluded.quantite;
  end loop;

  --  ── LA VIE DE RHODE ──────────────────────────────────────────────
  --  La FORMULATION vit côté navigateur (0014) : on envoie de quoi
  --  composer la phrase, pas la phrase.
  perform journal_ecrire(jsonb_build_object(
    'type', 'medaille', 'pseudo', v_pseudo,
    'detail', jsonb_build_object(
      'medaille', v_slug, 'nom', v_med.nom, 'categorie', v_med.categorie
    )
  ));

  return jsonb_build_object(
    'decernee',    true,
    'medaille',    v_slug,
    'nom',         v_med.nom,
    'obtenueLe',   v_le,
    'pokedollars', v_med.pokedollars,
    'solde',       v_solde,
    'objets',      v_med.objets
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function decerner(jsonb) from public, anon, authenticated;
grant execute on function decerner(jsonb) to service_role;

-- ─────────────────────────────────────────────────────────────────────
--  5 · CE QU'UN JOUEUR A, ET CE QU'IL LUI RESTE
--
--  Un seul appel pour la carte dresseur et pour le carnet : le
--  catalogue entier, avec la date pour celles qui sont tombées. La
--  page n'a pas à croiser deux listes, et l'ORDRE est celui de
--  l'annexe — c'est `rang`, et il vient du sujet t1012.
-- ─────────────────────────────────────────────────────────────────────
create or replace function medailles_du_joueur(p jsonb) returns jsonb as $$
declare
  v_joueur uuid    := nullif(p->>'joueurId', '')::uuid;
  v_forum  integer := nullif(p->>'forumUserId', '')::integer;
begin
  if v_joueur is null and v_forum is not null then
    select id into v_joueur from joueur where forum_user_id = v_forum;
  end if;

  return jsonb_build_object(
    'obtenues', (select count(*) from medaille_obtenue where joueur_id = v_joueur),
    'total',    (select count(*) from medaille),
    'medailles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', m.slug, 'nom', m.nom, 'categorie', m.categorie,
        'exigence', m.exigence, 'recompense', m.recompense,
        'obtenueLe', o.obtenue_le
      ) order by m.rang)
      from medaille m
      left join medaille_obtenue o
        on o.medaille = m.slug and o.joueur_id = v_joueur
    ), '[]'::jsonb)
  );
end $$ language plpgsql security definer set search_path = public, extensions;

grant execute on function medailles_du_joueur(jsonb) to anon, authenticated, service_role;
