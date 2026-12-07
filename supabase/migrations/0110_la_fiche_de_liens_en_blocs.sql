-- ════════════════════════════════════════════════════════════════════
--  0110 · La fiche de liens, en blocs qu'on réorganise
--
--  « Dans mon carnet de bord, quand je veux publier ma fiche de liens,
--  faire comme la présentation, un modèle de base. Qu'on poste ici :
--  f78-repertoires-liens-rp quand on a cliqué sur "poster ma fiche de
--  liens" (depuis le carnet de bord) ou "nouveau sujet" (depuis le
--  forum). La modification de la fiche de liens se fait automatiquement
--  depuis le carnet de bord. On remplit les champs qu'on veut (on en
--  ajoute, on en retire). On a l'avatar et les champs classiques. on a
--  notre chronologie/notre histoire (on peut afficher le bloc ou non)
--  on a nos liens (nom, sous-titre, descriptions en plusieurs lignes,
--  image & crédit), proposer un affichage des lignes en 1 par colonne,
--  2 par colonne, 3 par colonnes) on a nos rps (on peut afficher ceux
--  prévus, en cours, terminés, abandonnés etc.), on peut écrire une
--  description, qui participe, on peut ajouter des blocs de textes ou
--  des blocs de chronologie si on veut. on peut réorganiser les blocs
--  dans l'ordre que l'on souhaite. Je pense que du coup, on peut
--  peut-être fusionner les onglets liens & histoire : ma fiche de
--  liens. » — 3 décembre 2026.
--
--  ── CE QUI EXISTAIT, ET CE QUI MANQUAIT ─────────────────────────────
--
--  La 0034 a posé les quatre tables de contenu : `fiche_champ`,
--  `fiche_trait`, `fiche_description`, `fiche_moment`, plus `lien`. Et
--  `fiche_en_bbcode` les assemblait TOUJOURS DANS LE MÊME ORDRE, en
--  texte nu : identité, traits, description, dates, liens.
--
--  Ce qui manquait n'est pas du contenu, c'est une FORME QUI SE RANGE.
--  Un joueur qui veut ses RP en haut et ses liens en bas n'avait aucun
--  moyen de le dire, et celui qui voulait deux chronologies — une pour
--  l'avant-jeu, une pour les RP — n'en avait qu'une.
--
--  ── LE BLOC EST LA PIÈCE, PAS LA DONNÉE ────────────────────────────
--
--  `fiche_bloc` ne porte presque rien : un genre, un titre, un ordre,
--  un interrupteur, et des réglages. Le CONTENU reste là où il est —
--  les liens dans `lien`, les dates dans `fiche_moment`, les RP dans
--  `rp`. Recopier les liens dans un bloc aurait fait deux listes à
--  tenir d'accord, et c'est la seconde qui aurait vieilli.
--
--  QUATRE GENRES SONT UNIQUES, deux se répètent. On n'a qu'une
--  identité, qu'une liste de liens, qu'une table de RP ; on peut
--  vouloir trois blocs de texte et deux chronologies. L'index partiel
--  dit lesquels, et la base refuse le reste — un second bloc « liens »
--  publierait deux fois la même liste.
--
--  ── LA FICHE DEVIENT DU HTML, ET PAS DU BBCODE ──────────────────────
--
--  « faire comme la présentation, un modèle de base ». La fiche de
--  présentation écrit du HTML dans son message depuis le 23 novembre,
--  et c'est ce qui lui donne ses deux colonnes, son avatar et ses
--  cartes. Le BBCode de la 0034 ne sait pas faire une grille de trois
--  colonnes — « proposer un affichage des lignes en 1 par colonne, 2
--  par colonne, 3 par colonnes » n'est pas exprimable en `[b]`.
--
--  `fiche_en_bbcode` RESTE, et rend le HTML : le nom est faux
--  désormais, mais `fiche_a_publier` et `fiche_est_publiee` l'appellent
--  toutes les deux, et les renommer dans la même migration qu'on change
--  leur sortie ferait deux changements à démêler le jour où l'un des
--  deux casse. Le commentaire de la fonction le dit.
--
--  ── LE FORUM CHANGE AUSSI ───────────────────────────────────────────
--
--  f46 était le forum des fiches depuis la 0034. Callista dit f78,
--  « Répertoires & liens RP ». Le numéro vit dans le navigateur
--  (`liens.ts`), pas ici : la base ne poste pas.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · les blocs ──────────────────────────────────────────────────

create table if not exists fiche_bloc (
  id        uuid     primary key default gen_random_uuid(),
  joueur_id uuid     not null references joueur(id) on delete cascade,
  genre     text     not null check (genre in (
              'identite', 'histoire', 'chronologie', 'liens', 'rp', 'texte')),
  --  LE TITRE EST CELUI DU JOUEUR : « Ceux qui comptent », « Avant
  --  Rhode ». Vide, la fabrique écrit le titre par défaut du genre —
  --  pas le vide, qui ferait un bloc sans en-tête au milieu des
  --  autres.
  titre     text     not null default '' check (length(titre) <= 80),
  --  LE TEXTE NE SERT QU'AUX BLOCS `texte` et `histoire`. Les autres
  --  genres tirent leur contenu de leur table.
  texte     text     not null default '' check (length(texte) <= 6000),
  --  LES RÉGLAGES DU GENRE, et eux seuls : `colonnes` pour les liens,
  --  `etats` pour les RP. Une colonne par réglage aurait ajouté une
  --  migration à chaque idée.
  reglages  jsonb    not null default '{}'::jsonb,
  ordre     smallint not null default 0,
  --  « on peut afficher le bloc ou non ». L'interrupteur est sur le
  --  BLOC et pas seulement sur ses lignes : cacher sa chronologie ne
  --  doit pas demander d'éteindre ses douze dates une par une.
  affiche   boolean  not null default true
);

create index if not exists fiche_bloc_du_joueur on fiche_bloc (joueur_id, ordre);

/*  LES QUATRE GENRES UNIQUES. Un second bloc « liens » publierait deux
    fois la même liste, et un second « identite » deux fois le même
    avatar. `texte` et `chronologie` n'y sont pas : c'est tout l'intérêt
    de « on peut ajouter des blocs de textes ou des blocs de
    chronologie si on veut ».  */
create unique index if not exists fiche_bloc_un_seul
  on fiche_bloc (joueur_id, genre)
  where genre in ('identite', 'histoire', 'liens', 'rp');

drop trigger if exists fiche_bloc_pas_trop on fiche_bloc;
create trigger fiche_bloc_pas_trop before insert on fiche_bloc
  for each row execute function fiche_pas_trop_de_lignes(30);

alter table fiche_bloc enable row level security;

drop policy if exists "ses blocs se lisent" on fiche_bloc;
create policy "ses blocs se lisent" on fiche_bloc
  for select using (joueur_id in (select mes_joueurs()));

drop policy if exists "ses blocs s'écrivent" on fiche_bloc;
create policy "ses blocs s'écrivent" on fiche_bloc
  for all using (joueur_id in (select mes_joueurs()))
  with check (joueur_id in (select mes_joueurs()));

grant select, insert, update, delete on fiche_bloc to authenticated;

comment on table fiche_bloc is
  'Les morceaux de la fiche de liens, dans l''ordre que le joueur a '
  'choisi (0110). Le bloc porte la FORME — genre, titre, ordre, '
  'interrupteur, réglages — et jamais le contenu, qui reste dans lien, '
  'fiche_moment, fiche_champ et rp. Quatre genres sont uniques par '
  'joueur ; texte et chronologie se répètent.';

-- ── 2 · ce qui manquait aux liens et aux dates ─────────────────────

/*  « nom, sous-titre, descriptions en plusieurs lignes, image &
    crédit ». Les quatre premiers existent depuis la 0034 — `court` est
    le sous-titre, `long` la description, qui accepte déjà les retours
    à la ligne. Le CRÉDIT manquait, et il n'est pas décoratif : une
    image d'artiste sans son crédit, sur un forum RPG, se remarque.  */
alter table lien add column if not exists credit text not null default ''
  check (length(credit) <= 120);

comment on column lien.credit is
  'Qui a fait l''image du lien (0110). Affiché sous elle dans la fiche '
  'publiée. Vide : rien ne s''affiche, pas une ligne « crédit : ».';

/*  À QUEL BLOC APPARTIENT CETTE DATE. Nul = la chronologie principale,
    celle qui existait avant les blocs. C'est ce qui permet « on peut
    ajouter des blocs de chronologie si on veut » sans recopier les
    dates nulle part.

    `on delete cascade` : supprimer un bloc de chronologie emporte ses
    dates. Les laisser orphelines les ferait réapparaître dans la
    chronologie principale, ce que personne n'a demandé.  */
alter table fiche_moment add column if not exists bloc_id uuid
  references fiche_bloc(id) on delete cascade;

create index if not exists fiche_moment_du_bloc on fiche_moment (bloc_id);

comment on column fiche_moment.bloc_id is
  'Le bloc de chronologie qui porte cette date, ou nul pour la '
  'chronologie principale (0110).';

-- ── 3 · les blocs d'un joueur neuf ─────────────────────────────────

/*  UNE FICHE SANS BLOC N'EST PAS UNE FICHE VIDE, c'est une fiche qui
    n'a jamais été rangée : tous ceux qui ont rempli « Mon histoire » et
    « Mes liens » avant aujourd'hui sont dans ce cas. La fabrique leur
    rend donc l'ordre de la 0034, et cette fonction pose les blocs au
    premier rangement.

    ELLE NE S'APPELLE PAS TOUTE SEULE à la liaison : un joueur qui ne
    touchera jamais à sa fiche n'a pas besoin de cinq lignes en base, et
    une fiche sans bloc se publie très bien.  */
create or replace function fiche_blocs_par_defaut(p jsonb) returns jsonb as $$
declare
  v_joueur uuid;
  v_faits  integer := 0;
begin
  select j.id into v_joueur
    from joueur j
   where j.forum_user_id = (p ->> 'forumUserId')::integer
     and j.id in (select mes_joueurs());
  if v_joueur is null then
    raise exception 'PAS_TON_PERSONNAGE';
  end if;

  insert into fiche_bloc (joueur_id, genre, ordre, affiche, reglages)
  select v_joueur, g.genre, g.ordre, true, g.reglages
    from (values
      ('identite',    0::smallint, '{}'::jsonb),
      ('histoire',    1::smallint, '{}'::jsonb),
      ('chronologie', 2::smallint, '{}'::jsonb),
      --  DEUX COLONNES PAR DÉFAUT : une seule fait une liste très
      --  longue, trois serrent les descriptions à rien sur un
      --  téléphone. Le joueur choisit, mais il faut partir quelque
      --  part.
      ('liens',       3::smallint, '{"colonnes": 2}'::jsonb),
      --  LES RP PRÉVUS ET EN COURS : ce sont ceux qu'on montre pour
      --  qu'on vienne vous écrire. Les clôturés et les abandonnés
      --  s'allument à la demande.
      ('rp',          4::smallint, '{"etats": ["prevu", "en-cours"]}'::jsonb)
    ) as g(genre, ordre, reglages)
   where not exists (
     select 1 from fiche_bloc b where b.joueur_id = v_joueur and b.genre = g.genre
   );
  get diagnostics v_faits = row_count;

  return jsonb_build_object('poses', v_faits);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function fiche_blocs_par_defaut(jsonb) from public;
revoke all on function fiche_blocs_par_defaut(jsonb) from anon;
grant execute on function fiche_blocs_par_defaut(jsonb) to authenticated, service_role;

comment on function fiche_blocs_par_defaut(jsonb) is
  'Pose les cinq blocs d''origine d''une fiche de liens, sans toucher à '
  'ceux qui existent (0110). Appelée au premier rangement, pas à la '
  'liaison : une fiche sans bloc se publie très bien.';
