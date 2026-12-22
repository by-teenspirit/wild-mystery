-- ════════════════════════════════════════════════════════════════════
--  0131 · Les œufs
--
--  ── CE QU'ELLE A DEMANDÉ, LE 18 DÉCEMBRE ────────────────────────────
--
--  « la possibilité de trouver un œuf dans une zone sauvage. Si l'on
--  fouille et que l'on tombe sur un œuf, on doit pouvoir demander à le
--  faire éclore dans la pension de Mr Aulne. »
--
--  · un œuf par semaine et par joueur, SEPT JOURS GLISSANTS ;
--  · le serveur tire le sexe, le chromatique, la nature et le talent ;
--  · ce qui sort est au NIVEAU 1 ;
--  · il va dans l'équipe s'il reste une case, en boîte sinon ;
--  · trois étiquettes : sauvage + sa zone, élevage + sa mère, mystère.
--
--  ── POURQUOI UNE TABLE ET PAS UN OBJET DU SAC ───────────────────────
--
--  « Les 2 », a-t-elle répondu. La lecture retenue, et annoncée :
--  l'œuf a SA LIGNE — c'est la seule vérité —, et le sac l'affiche
--  comme un rayon lu depuis cette table.
--
--  Un objet du catalogue ne porte pas d'étiquette. Il aurait fallu
--  dix-sept objets « Œuf de la Forêt Marécageuse », plus un par mère
--  d'élevage. Une ligne porte son origine ; un objet porte un numéro.
-- ════════════════════════════════════════════════════════════════════

--  ── LA NATURE, POUR TOUS LES POKÉMON ────────────────────────────────
--
--  Son choix du 18 décembre, contre « seulement sur les éclos ».
--
--  NULLE POUR L'EXISTANT, et ça n'est pas un trou : les Pokémon
--  capturés avant aujourd'hui n'en ont pas, et leur en inventer une
--  serait écrire une donnée que personne n'a tirée. L'affichage dit
--  « — » ; le jour où on voudra les rattraper, ce sera une migration
--  qui le décidera, pas un défaut par défaut.
--
--  ATTENTION AU MOT : `nature.ts` porte SIX natures de SUJET — hardi,
--  sérieux, malin, doux, brave, jovial — qui modifient les taux de
--  fouille. Ce sont LES MÊMES MOTS que six des vingt-cinq d'ici. Deux
--  choses différentes, et rien ne les relie.
alter table pokemon add column if not exists nature text;

comment on column pokemon.nature is
  'Une des 25 natures des jeux, tirée à l''éclosion (0131). Nulle pour '
  'les Pokémon obtenus avant. SANS RAPPORT avec les six natures de '
  'sujet de nature.ts, qui portent six des mêmes mots.';

--  ── LA TABLE DES ŒUFS ───────────────────────────────────────────────
create table if not exists oeuf (
  id          uuid primary key default gen_random_uuid(),
  joueur_id   uuid not null references joueur(id) on delete cascade,

  --  ── L'ÉTIQUETTE ──────────────────────────────────────────────────
  --
  --  `sauvage` porte sa zone, `elevage` porte sa mère, `mystere` ne
  --  porte rien. La contrainte le dit, plutôt que de laisser trois
  --  colonnes se remplir au hasard : un œuf sauvage sans zone est un
  --  œuf dont on ne saura jamais quoi faire éclore.
  origine     text not null check (origine in ('sauvage', 'elevage', 'mystere')),
  zone_id     integer,
  mere_espece integer references espece(id),

  --  D'OÙ IL VIENT, POUR LE JOURNAL : le message de la fouille qui l'a
  --  donné, ou rien quand c'est le staff qui l'a posé.
  trouve_dans bigint,
  trouve_le   timestamptz not null default now(),

  --  ── CE QU'IL EST DEVENU ──────────────────────────────────────────
  eclos_le    timestamptz,
  eclos_dans  bigint,
  pokemon_id  uuid references pokemon(id) on delete set null,

  constraint oeuf_sauvage_a_sa_zone check (
    origine <> 'sauvage' or zone_id is not null
  ),
  constraint oeuf_elevage_a_sa_mere check (
    origine <> 'elevage' or mere_espece is not null
  ),
  --  UN ŒUF MYSTÈRE NE PORTE NI ZONE NI MÈRE : s'il en portait une,
  --  l'éclosion la lirait et ce ne serait plus un mystère.
  constraint oeuf_mystere_ne_porte_rien check (
    origine <> 'mystere' or (zone_id is null and mere_espece is null)
  )
);

--  UN MESSAGE NE DONNE QU'UN ŒUF. La relève relit le même message quand
--  un passage échoue à mi-chemin — c'est la garde que la pension a
--  apprise à ses dépens le 18 décembre au matin, avec un dépôt perdu en
--  silence. Ici on la pose tout de suite.
create unique index if not exists oeuf_un_par_message
  on oeuf (trouve_dans) where trouve_dans is not null;

create index if not exists oeuf_a_eclore
  on oeuf (joueur_id) where eclos_le is null;

comment on table oeuf is
  'Les œufs d''un joueur : leur origine, et ce qu''ils sont devenus. '
  'Le sac les affiche depuis ici (0131).';

alter table oeuf enable row level security;

--  ── CHACUN VOIT LES SIENS ───────────────────────────────────────────
--
--  Pas « les œufs sont publics », contrairement aux pensionnaires : un
--  œuf non éclos est une surprise à venir, et la liste de ceux d'un
--  autre joueur n'a aucune raison d'être lisible.
drop policy if exists "mes œufs sont à moi" on oeuf;
create policy "mes œufs sont à moi" on oeuf
  for select using (joueur_id = joueur_courant());

--  ════════════════════════════════════════════════════════════════════
--  POSER UN ŒUF
--  ════════════════════════════════════════════════════════════════════
--
--  Appelée par la relève quand la fouille tire « œuf ». Idempotente par
--  message : un passage rejoué ne donne pas deux œufs.
create or replace function poser_un_oeuf(p jsonb)
returns jsonb as $$
declare
  v_joueur  uuid    := nullif(p->>'joueurId', '')::uuid;
  v_origine text    := coalesce(p->>'origine', 'sauvage');
  v_zone    integer := nullif(p->>'zoneId', '')::integer;
  v_mere    integer := nullif(p->>'mereEspeceId', '')::integer;
  v_message bigint  := nullif(p->>'messageId', '')::bigint;
  v_deja    oeuf%rowtype;
  v_id      uuid;
begin
  if v_joueur is null then
    raise exception 'poser_un_oeuf : joueurId manquant dans %', p::text;
  end if;
  if v_origine not in ('sauvage', 'elevage', 'mystere') then
    return jsonb_build_object('pose', false, 'raison', 'ORIGINE_INCONNUE');
  end if;

  if v_message is not null then
    select * into v_deja from oeuf where trouve_dans = v_message;
    if found then
      return jsonb_build_object('pose', false, 'raison', 'DEJA_LU', 'oeufId', v_deja.id);
    end if;
  end if;

  --  LES TROIS ÉTIQUETTES SE VÉRIFIENT ICI, pas seulement dans la
  --  contrainte : une contrainte violée lève et annule la transaction,
  --  donc aussi la trace de ce qui s'est passé.
  if v_origine = 'sauvage' and v_zone is null then
    return jsonb_build_object('pose', false, 'raison', 'ZONE_MANQUANTE');
  end if;
  if v_origine = 'elevage' and v_mere is null then
    return jsonb_build_object('pose', false, 'raison', 'MERE_MANQUANTE');
  end if;
  if v_origine = 'mystere' then
    v_zone := null;
    v_mere := null;
  end if;

  insert into oeuf (joueur_id, origine, zone_id, mere_espece, trouve_dans)
  values (v_joueur, v_origine, v_zone, v_mere, v_message)
  returning id into v_id;

  return jsonb_build_object(
    'pose', true, 'oeufId', v_id, 'origine', v_origine,
    'zoneId', v_zone, 'mereEspeceId', v_mere
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function poser_un_oeuf(jsonb) from public, anon, authenticated;
grant execute on function poser_un_oeuf(jsonb) to service_role;

comment on function poser_un_oeuf(jsonb) is
  'Donne un œuf à un joueur. Idempotente par message (0131).';

--  ════════════════════════════════════════════════════════════════════
--  MES ŒUFS
--  ════════════════════════════════════════════════════════════════════
--
--  Ce que le sac affiche, et ce que la planche de la pension propose.
--  `joursAvantLaProchaine` sort d'ici plutôt que du navigateur : c'est
--  la base qui tient l'horloge, et une limite calculée chez le joueur
--  n'est pas une limite.
create or replace function mes_oeufs(p jsonb default '{}'::jsonb)
returns jsonb as $$
declare
  v_moi      uuid := joueur_courant();
  v_derniere timestamptz;
begin
  if v_moi is null then
    return jsonb_build_object('oeufs', '[]'::jsonb, 'peutEclore', false);
  end if;

  select max(eclos_le) into v_derniere from oeuf
   where joueur_id = v_moi and eclos_le is not null;

  return jsonb_build_object(
    'oeufs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',        o.id,
        'origine',   o.origine,
        'zoneId',    o.zone_id,
        'mereEspeceId', o.mere_espece,
        'trouveLe',  to_char(o.trouve_le at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      ) order by o.trouve_le)
        from oeuf o
       where o.joueur_id = v_moi and o.eclos_le is null
    ), '[]'::jsonb),
    --  SEPT JOURS GLISSANTS, comptés depuis la dernière éclosion.
    'peutEclore', v_derniere is null or now() - v_derniere >= interval '7 days',
    'joursAvantLaProchaine', case
      when v_derniere is null or now() - v_derniere >= interval '7 days' then 0
      else ceil(extract(epoch from (v_derniere + interval '7 days' - now())) / 86400)::integer
    end,
    'derniereEclosion', case
      when v_derniere is null then null
      else to_char(v_derniere at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    end
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function mes_oeufs(jsonb) from public, anon;
grant execute on function mes_oeufs(jsonb) to authenticated, service_role;

comment on function mes_oeufs(jsonb) is
  'Les œufs non éclos du joueur courant, et quand il pourra en faire '
  'éclore un (0131).';

--  ════════════════════════════════════════════════════════════════════
--  FAIRE ÉCLORE
--  ════════════════════════════════════════════════════════════════════
--
--  Appelée par la relève, pas par le joueur : c'est elle qui apporte le
--  résultat du tirage, fait dans le domaine (`oeuf.ts`). La base ne
--  tire rien — elle vérifie, écrit, et range.
--
--  ── POURQUOI LE TIRAGE N'EST PAS ICI ────────────────────────────────
--
--  Parce qu'il est mesurable là-bas. `eclore()` est déterministe à
--  partir de l'identifiant de l'œuf : un essai peut vérifier que le
--  chromatique reste à 1 sur 512 sur cinq mille tirages, ce qu'aucun
--  `random()` en SQL ne permet de faire proprement.
create or replace function faire_eclore(p jsonb)
returns jsonb as $$
declare
  v_oeuf    uuid    := nullif(p->>'oeufId', '')::uuid;
  v_joueur  uuid    := nullif(p->>'joueurId', '')::uuid;
  v_message bigint  := nullif(p->>'messageId', '')::bigint;
  v_espece  integer := nullif(p->>'especeId', '')::integer;
  v_sexe    text    := nullif(p->>'sexe', '');
  v_nature  text    := nullif(p->>'nature', '');
  v_talent  integer := nullif(p->>'talentId', '')::integer;
  v_chroma  boolean := coalesce((p->>'chromatique')::boolean, false);
  v_o       oeuf%rowtype;
  v_derniere timestamptz;
  v_place   smallint;
  v_boite   smallint;
  v_id      uuid;
begin
  if v_oeuf is null or v_joueur is null or v_espece is null then
    raise exception 'faire_eclore : paramètres manquants dans %', p::text;
  end if;

  --  ── DÉJÀ ÉCLOS : on redit ce qui en est sorti ─────────────────────
  --
  --  `DEJA_LU` et pas une erreur : la relève relit les messages, et le
  --  Maître du Jeu doit pouvoir redemander son accusé sans faire
  --  naître un second Pokémon.
  select * into v_o from oeuf where id = v_oeuf for update;
  if not found then
    return jsonb_build_object('eclos', false, 'raison', 'OEUF_INCONNU');
  end if;
  if v_o.joueur_id <> v_joueur then
    return jsonb_build_object('eclos', false, 'raison', 'PAS_LE_TIEN');
  end if;
  if v_o.eclos_le is not null then
    return jsonb_build_object(
      'eclos', false, 'raison', 'DEJA_LU', 'pokemonId', v_o.pokemon_id);
  end if;

  --  ── UN PAR SEMAINE, SEPT JOURS GLISSANTS ──────────────────────────
  select max(eclos_le) into v_derniere from oeuf
   where joueur_id = v_joueur and eclos_le is not null;
  if v_derniere is not null and now() - v_derniere < interval '7 days' then
    return jsonb_build_object(
      'eclos', false, 'raison', 'DEJA_UN_CETTE_SEMAINE',
      'joursAvantLaProchaine',
        ceil(extract(epoch from (v_derniere + interval '7 days' - now())) / 86400)::integer
    );
  end if;

  --  ── L'ÉQUIPE D'ABORD, LA BOÎTE SINON ──────────────────────────────
  --
  --  « il va soit dans la boîte, soit dans l'équipe à la réception, en
  --  fonction de la place qu'il reste. » On cherche la première case
  --  libre de 1 à 6 ; s'il n'y en a pas, il part en boîte 1.
  select min(c) into v_place
    from generate_series(1, 6) as c
   where not exists (
     select 1 from pokemon
      where joueur_id = v_joueur and emplacement = 'equipe' and position = c
   );
  v_boite := case when v_place is null then 1 else null end;

  insert into pokemon (
    joueur_id, espece_id, niveau, xp, sexe, nature, talent_id, chromatique,
    emplacement, position, boite_no, capture_dans
  ) values (
    v_joueur, v_espece, 1, 0, v_sexe, v_nature, nullif(v_talent, 0), v_chroma,
    case when v_place is null then 'boite' else 'equipe' end,
    v_place,
    coalesce(v_boite, 1),
    v_message
  ) returning id into v_id;

  update oeuf
     set eclos_le = now(), eclos_dans = v_message, pokemon_id = v_id
   where id = v_oeuf;

  return jsonb_build_object(
    'eclos', true,
    'oeufId', v_oeuf,
    'pokemonId', v_id,
    'especeId', v_espece,
    'sexe', v_sexe,
    'nature', v_nature,
    'talentId', nullif(v_talent, 0),
    'chromatique', v_chroma,
    'ou', case when v_place is null then 'boite' else 'equipe' end,
    'place', v_place,
    'boite', coalesce(v_boite, 1),
    'origine', v_o.origine,
    'zoneId', v_o.zone_id
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function faire_eclore(jsonb) from public, anon, authenticated;
grant execute on function faire_eclore(jsonb) to service_role;

comment on function faire_eclore(jsonb) is
  'Fait éclore un œuf : écrit le Pokémon au niveau 1 avec les traits '
  'tirés par le domaine, et le range dans l''équipe ou en boîte (0131).';
