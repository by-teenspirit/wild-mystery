-- ════════════════════════════════════════════════════════════════════
--  0085 · Chacun change son avatar
--
--  « Dans "Mon jeu", pourquoi je peux pas modifier mon image ? »
--  — 1er décembre.
--
--  Parce que la 0084 l'a seulement rendue LISIBLE. L'avatar était posé
--  par le staff à la validation, et personne d'autre ne pouvait y
--  toucher — ce qui obligeait à passer par le staff pour changer une
--  image. Celle-ci ouvre l'écriture, et aussi étroitement que possible.
--
--  ── LE MOTIF DE `rp_modele` (0078), REPRIS À LA LETTRE ──────────────
--
--  DEUX GARDES, ET CHACUNE SON RÔLE :
--
--    · le DROIT DE COLONNE dit quelles colonnes existent pour le
--      navigateur. Une seule : `avatar`. Ni `pokedollars`, ni `palier`,
--      ni `groupe`, ni `pseudo`, ni `cle_de_carnet` — un joueur qui
--      pourrait écrire son palier n'aurait plus besoin de jouer ;
--    · la RLS dit QUELLES LIGNES. `mes_joueurs()` (0029) rend les
--      personnages derrière le jeton courant, et c'est déjà la clé de
--      toutes les politiques de lecture depuis cette migration.
--
--  La 0078 a payé cher la leçon que le droit de colonne ne protège pas
--  la ligne et que la RLS ne protège pas la colonne. Les deux ensemble,
--  ou rien.
--
--  ── PAS DE FONCTION, ET C'EST LE POINT ──────────────────────────────
--
--  La tentation était une `poser_mon_avatar(p jsonb)` en `security
--  definer`. On ne le fait PAS : il y a déjà dix fonctions ouvertes à
--  `anon` que le contrat trouve en trop, et une onzième pour écrire un
--  champ de texte serait la plus facile à éviter de toutes. PostgREST
--  écrit la colonne directement, comme pour `rp_modele` et comme pour
--  `pokemon.emplacement` (0008) — le seul autre geste d'écriture ouvert
--  au navigateur.
--
--  ── CE QUE LA BASE NE VÉRIFIE PAS, ET POURQUOI ──────────────────────
--
--  QUE CE SOIT UNE IMAGE. Une contrainte `check` sur la forme d'une
--  adresse se tromperait dans les deux sens : elle refuserait des
--  hébergeurs légitimes et accepterait des adresses mortes. Le
--  navigateur demande un `https://`, la page affiche ce qu'elle reçoit,
--  et une image cassée se voit tout de suite — par la personne qui l'a
--  collée, sur sa propre page.
--
--  EN REVANCHE LA LONGUEUR EST BORNÉE. Sans ça, `avatar` est un `text`
--  sans limite : une adresse de dix mégaoctets passerait, et elle
--  partirait dans CHAQUE réponse du répertoire, pour tout le monde.
--  Deux mille caractères, c'est le plus long qu'une adresse pratique
--  atteigne — et c'est la limite d'adresse d'Internet Explorer, celle
--  que tout le monde a fini par respecter.
-- ════════════════════════════════════════════════════════════════════

--  LA BORNE D'ABORD : si une ligne dépassait déjà, on veut le savoir
--  AVANT d'ouvrir l'écriture, pas après.
alter table joueur drop constraint if exists joueur_avatar_pas_trop_long;
alter table joueur add constraint joueur_avatar_pas_trop_long
  check (avatar is null or length(avatar) <= 2000);

--  LA COLONNE, ET RIEN QU'ELLE.
grant update (avatar) on joueur to authenticated;

--  LA LIGNE, ET RIEN QU'ELLE. `using` dit quelles lignes sont
--  modifiables, `with check` dit ce qu'elles peuvent devenir : les deux
--  sont nécessaires, et c'est la seconde qui empêche de faire glisser
--  sa ligne vers quelqu'un d'autre.
drop policy if exists "chacun change son avatar" on joueur;
create policy "chacun change son avatar" on joueur
  for update to authenticated
  using (id in (select mes_joueurs()))
  with check (id in (select mes_joueurs()));

comment on column joueur.avatar is
  'L''IMAGE du personnage (son adresse), celle que le répertoire et le '
  'carnet affichent. PAS le nom d''un faceclaim — c''est la colonne '
  '« faceclaim » (0082). Posée par le staff à la validation, et '
  'changée par le joueur lui-même depuis « Mon jeu » depuis la 0085 : '
  'droit d''écriture sur cette seule colonne, RLS sur sa seule ligne.';
