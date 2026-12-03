-- ════════════════════════════════════════════════════════════════════
--  0093 · Où part un brouillon qui n'a pas encore de sujet
--
--  « Pouvoir ouvrir un nouveau sujet et sélectionner l'endroit où on
--  veut le poster dans le forum. » — 1er décembre.
--
--  ── POURQUOI UNE COLONNE, ET PAS LE NAVIGATEUR ──────────────────────
--
--  Le choix pourrait vivre dans le navigateur : il ne sert qu'à bâtir
--  l'adresse du formulaire, au moment de l'envoi. Mais un brouillon se
--  reprend le lendemain, et souvent sur une autre machine — c'est
--  exactement pour ça que les brouillons sont en base et pas en
--  `localStorage`. Un titre et un corps qui traversent, et une
--  destination qui ne traverse pas, feraient perdre la moitié du choix
--  sans le dire.
--
--  ── NUL EST NORMAL, ET IL VEUT DIRE « PAS ENCORE CHOISI » ───────────
--
--  Le formulaire part alors sur le forum de départ, comme avant cette
--  migration. Aucun défaut n'est écrit en base : un 45 posé par la base
--  serait un choix qu'elle n'a pas fait.
--
--  ── AUCUNE CLÉ ÉTRANGÈRE ────────────────────────────────────────────
--
--  Les forums vivent sur Forumactif, pas ici : il n'y a pas de table à
--  référencer. Un forum supprimé là-bas laisse un numéro mort, et le
--  carnet l'affiche « forum inconnu » plutôt que de refuser le
--  brouillon — un forum absent se remarque et se corrige, un brouillon
--  perdu ne revient pas.
--
--  LES DROITS SONT DÉJÀ LÀ : la 0032 a donné `insert, update` sur la
--  TABLE, pas colonne par colonne, donc cette colonne y entre avec.
-- ════════════════════════════════════════════════════════════════════

alter table brouillon add column if not exists forum_id integer;

comment on column brouillon.forum_id is
  'Le forum où ira un brouillon qui n''a pas encore de sujet. Nul = pas '
  'encore choisi, et le formulaire part sur le forum de départ. Sans '
  'clé étrangère : les forums vivent sur Forumactif (0093).';
