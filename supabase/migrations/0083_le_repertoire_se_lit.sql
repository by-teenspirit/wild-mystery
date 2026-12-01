-- ════════════════════════════════════════════════════════════════════
--  0083 · Le répertoire se lit
--
--  « Pourquoi quand j'ajoute un personnage dans "Valider un personnage"
--  dans la DB, le répertoire des personnages ne s'actualise pas ? »
--  — 1er décembre.
--
--  ── PARCE QUE LA MOITIÉ QUI LIT N'EXISTAIT PAS ──────────────────────
--
--  La 0079 a créé six colonnes sur `joueur` pour le répertoire, la 0082
--  en a ajouté une septième, et `valider_le_personnage` les remplit.
--  Mais la page du répertoire est du HTML STATIQUE, écrit par
--  `outils/repertoire.py` depuis `data/repertoire.json` et collée dans
--  l'annexe. Le module du forum n'y ajoute QUE la barre de filtres —
--  son en-tête le dit : « les cartes sont déjà dans la page ».
--
--  Les données étaient donc écrites et personne n'allait les chercher.
--  Le 30 novembre, le choix était « dans Supabase » précisément pour ne
--  pas avoir un commit et un collage par validation ; il manquait le
--  chemin de lecture, et c'est celui-ci.
--
--  ── CE QUI FAIT QU'UN PERSONNAGE EST VALIDÉ : `groupe` ──────────────
--
--  ET PAS L'EXISTENCE DE SA LIGNE. Trois fonctions créent un `joueur` :
--
--    · `valider_le_personnage` — et elle pose son groupe ;
--    · `reclamer_son_carnet` (0023) — « le joueur est créé s'il
--      n'existe pas », pour qu'un joueur qui poste ouvre son carnet
--      sans que le staff ait un geste à faire. Groupe nul ;
--    · `lier_un_compte_de_service` (0076) — explicitement
--      `groupe = null`.
--
--  Un répertoire qui listerait toutes les lignes de `joueur` afficherait
--  donc des comptes de service et des gens qui ont réclamé un carnet
--  avant d'être validés. `groupe is not null` est le seul test juste, et
--  c'est aussi celui que la page promet : « tous les personnages
--  VALIDÉS ».
--
--  ── ELLE EST PUBLIQUE, ET AUSSI ÉTROITE QUE LA CARTE DRESSEUR ───────
--
--  Troisième exception à la planche 56, de la même nature que `0020` :
--  il n'y a pas de secret, et tout ce qu'elle rend est DÉJÀ sur la page
--  du répertoire, que n'importe qui ouvre.
--
--  CE QU'ELLE NE REND PAS, ET LA PREMIÈRE COMPTE PLUS QUE LES AUTRES :
--
--  1. **`courriel`. JAMAIS.** C'est la règle du projet : l'adresse d'un
--     joueur ne sort pas dans du public. Elle est certifiée par le
--     staff, dans la zone du staff, et elle n'a rien à faire dans une
--     fonction qu'un visiteur déconnecté peut appeler.
--  2. **Ni `cle_de_carnet`, ni `jeton`, ni `id`.** La clé ouvre le
--     carnet entier ; l'uuid interne est l'argument de tout ce qui
--     écrit ailleurs.
--  3. **Ni pokédollars, ni palier, ni équipe.** Ce sont les chiffres de
--     la carte dresseur, et `carte_dresseur` est là pour ça. Une
--     fonction publique qui rendrait tout l'état d'un joueur serait
--     `carnet()` sans la clé.
--  4. **Ni l'adresse de sa présentation.** Elle n'est pas en base : le
--     script l'apparie depuis la section des présentations validées,
--     par le compte de l'auteur. Décision du 1er décembre.
--
--  `search_path` est figé, comme partout : une fonction `security
--  definer` sans `search_path` fixe se fait détourner par un schéma
--  posé devant.
--
--  ── PAS D'ARGUMENT, ET UNE SIGNATURE QUI SUIT LA MAISON ─────────────
--
--  `(p jsonb)` même sans rien lire dedans : le garde-fou n° 30 vérifie
--  que les 48 fonctions appelées par le navigateur prennent toutes
--  cette forme, et `appeler()` envoie toujours un objet. Une signature
--  à part obligerait à un second chemin d'appel.
-- ════════════════════════════════════════════════════════════════════

create or replace function repertoire(p jsonb default '{}'::jsonb)
returns jsonb as $$
begin
  --  `p` N'EST PAS LU, ET C'EST VOULU : le répertoire est la liste
  --  entière, et filtrer se fait dans la page — « les filtres cachent
  --  et montrent, ils ne rechargent rien ». Un argument de filtre ici
  --  ferait une requête par clic.
  perform p;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      --  LE NUMÉRO DE FORUM EST LA CLÉ DE LA CARTE : le script en fait
      --  `/uN` pour le lien du nom, et c'est par lui qu'il apparie la
      --  présentation. Il s'énumère déjà (u1, u2, u3…) et n'est pas un
      --  secret.
      'forumUserId', j.forum_user_id,
      'nom',         j.pseudo,
      'groupe',      j.groupe,
      'avatar',      j.avatar,
      'faceclaim',   j.faceclaim,
      'metier',      j.metier,
      'statut',      j.statut,
      'lieuDeVie',   j.lieu_de_vie,
      'origine',     j.origine,
      --  `naissance` EST DU TEXTE, et la carte l'affiche tel quel :
      --  « 12 mars 1986 (40 ans) », ou « la trentaine passée ». La
      --  colonne `age` de `data/repertoire.json` était déjà une chaîne
      --  pour la même raison.
      'naissance',   j.naissance
    ) order by j.pseudo)
    --  UN PERSONNAGE SANS NOM NE S'AFFICHE PAS : « il n'y a rien à
    --  montrer », dit `data/repertoire.json`. Le générateur l'écartait
    --  déjà, et la base peut porter un pseudo vide.
    from joueur j
     where j.groupe is not null
       and j.pseudo is not null
       and btrim(j.pseudo) <> ''
  ), '[]'::jsonb);
end $$ language plpgsql security definer set search_path = public;

--  `public` est révoqué d'abord parce que PostgreSQL accorde `execute
--  to public` par défaut, et que `0012` a déjà payé cet oubli une fois.
revoke all on function repertoire(jsonb) from public;
grant execute on function repertoire(jsonb) to anon, authenticated, service_role;

comment on function repertoire(jsonb) is
  'Lecture PUBLIQUE et étroite pour la page du répertoire des '
  'personnages : les personnages VALIDÉS (ceux qui ont un groupe), avec '
  'ce que leur carte montre. Ni courriel, ni clé de carnet, ni '
  'identifiant interne, ni chiffres de jeu. Même discipline que '
  'carte_dresseur (0020).';
