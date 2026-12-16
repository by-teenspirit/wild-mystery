-- ════════════════════════════════════════════════════════════════════
--  0121 — le surnom s'écrit
--
--  « Permet aussi l'édition du surnom » — Callista, 14 décembre.
--
--  ── LA COLONNE EXISTAIT DEPUIS LE PREMIER JOUR, VIDE ────────────────
--
--  `pokemon.surnom text` est dans la `0001`. Tout le monde la LIT : la
--  fiche de combat, le carnet, les bilans, `nomAffiche()` côté
--  navigateur qui met le surnom à la place du nom d'espèce quand il y
--  en a un. PERSONNE NE L'ÉCRIT. Aucune fonction ne la touche, donc
--  elle est restée nulle sur les cent-et-quelques pokémons du forum.
--
--  ── POURQUOI UNE FONCTION, ET PAS UN `update` DEPUIS LE NAVIGATEUR ──
--
--  La même raison que `ranger` : le client n'a jamais le droit d'écrire
--  dans `pokemon`. Un `update` ouvert par RLS laisserait le joueur
--  changer la colonne d'à côté dans la même requête — `niveau`, par
--  exemple. Une fonction `security definer` expose UN geste, celui-là.
--
--  ── CE QUE LA BASE REFUSE, ET POURQUOI ELLE, PAS L'ÉCRAN ────────────
--
--  Un surnom est le PREMIER texte entièrement libre qu'un joueur écrit
--  dans cette base. Tout le reste est un choix dans une liste, un
--  identifiant, ou passe par un message du forum. Les garde-fous
--  vivent donc ici, où on ne peut pas les contourner :
--
--  · TRENTE CARACTÈRES. C'est la limite des jeux, et c'est surtout la
--    largeur d'une case de boîte : au-delà, le nom déborde ou se coupe
--    partout où il s'affiche — la grille, la fiche, les messages du
--    Maître du Jeu, le bilan de combat.
--  · PAS DE SAUT DE LIGNE NI DE CARACTÈRE DE CONTRÔLE. Un surnom sur
--    deux lignes casserait toutes les mises en page d'un coup, et un
--    caractère invisible ferait deux pokémons d'apparence identique.
--  · LES ESPACES DE BORD SAUTENT, et les espaces multiples se
--    réduisent : « Lilia  » et « Lilia » doivent être le même surnom.
--  · VIDE VAUT « PAS DE SURNOM », donc `null`, et l'affichage reprend
--    le nom d'espèce tout seul — `nomAffiche()` fait déjà exactement
--    ça. Pas besoin d'un second bouton « enlever le surnom ».
--
--  ── CE QUE LA BASE NE REFUSE PAS ────────────────────────────────────
--
--  LE CONTENU. Pas de liste de mots interdits : elle serait
--  contournable en une minute, illisible à relire, et le forum a un
--  staff dont c'est le métier. Un surnom déplacé se modère comme un
--  message déplacé. Ce qu'on borne ici, c'est ce qui CASSE l'affichage.
--
--  LES DOUBLONS. Deux Lilia qui s'appellent tous les deux « Lili », ça
--  regarde le joueur.
--
--  ── UN POKÉMON EN PENSION PEUT ÊTRE RENOMMÉ ─────────────────────────
--
--  `ranger` refuse d'y toucher parce que `rendre_pension` doit le
--  remettre à sa case d'origine. Renommer ne déplace rien : rien ne
--  s'oppose à ce qu'on le fasse pendant qu'il est à la pension d'Aulne,
--  et l'interdire sans raison serait une règle à expliquer pour rien.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · la borne, en un seul endroit ────────────────────────────────
--
--  UNE FONCTION ET PAS UN NOMBRE RECOPIÉ DANS LE `if` : le navigateur
--  borne aussi la saisie, pour que le joueur voie son compteur
--  descendre plutôt qu'un refus après coup. Deux nombres écrits à la
--  main finiraient par ne plus valoir pareil, et c'est l'écran qui
--  mentirait — il laisserait taper trente-deux caractères que la base
--  refuserait ensuite.
--
--  LE NAVIGATEUR NE L'APPELLE PAS. Un aller-retour réseau pour une
--  constante serait absurde, et l'ajouter à `carnet_interieur`
--  alourdirait la charge de tout le monde pour un compteur. Il porte
--  donc son propre `SURNOM_MAXIMUM`, et `surnom.test.ts` OUVRE CE
--  FICHIER pour comparer les deux nombres. C'est la méthode des
--  fossiles, qui relisent `supabase/seeds/fossiles.sql` : une seule
--  vérité, vérifiée à la construction plutôt qu'à l'exécution.
--
--  AUCUN `grant` : elle ne sert qu'ici, dans une fonction
--  `security definer` qui l'appelle en tant que propriétaire. Une
--  fonction exposée sans besoin est une surface de plus.
create or replace function surnom_maximum() returns smallint as $$
  select 30::smallint;
$$ language sql immutable;

revoke all on function surnom_maximum() from public;

comment on function surnom_maximum() is
  'La longueur maximale d''un surnom, en caractères. Le navigateur a '
  'la même, et `surnom.test.ts` ouvre ce fichier pour le vérifier.';

-- ── 2 · le nettoyage, séparé du geste ───────────────────────────────
--
--  SÉPARÉE POUR ÊTRE ESSAYÉE SEULE. Le ménage d'un texte libre est la
--  partie qui se trompe — pgTAP peut lui passer vingt chaînes tordues
--  sans monter un joueur, un pokémon et un laissez-passer à chaque fois.
--
--  `immutable` : même entrée, même sortie, toujours.
create or replace function surnom_propre(p_brut text)
returns text as $$
declare
  v text := p_brut;
begin
  if v is null then
    return null;
  end if;

  --  LES CARACTÈRES DE CONTRÔLE DEVIENNENT DES ESPACES, ils ne sont pas
  --  simplement retirés : « Li<saut>lia » doit donner « Li lia » et pas
  --  « Lilia », qui serait un mot que le joueur n'a pas écrit.
  v := regexp_replace(v, '[\u0000-\u001F\u007F]', ' ', 'g');
  --  LES ESPACES INVISIBLES AUSSI — espace insécable, demi-cadratin,
  --  espace de largeur nulle. Sans ça, un surnom « vide » fait de
  --  U+200B passerait pour un vrai surnom et s'afficherait comme rien.
  v := regexp_replace(v, '[  -‏    　﻿]', ' ', 'g');
  --  UNE SUITE D'ESPACES VAUT UN ESPACE, puis on coupe les bords.
  v := btrim(regexp_replace(v, '\s+', ' ', 'g'));

  if v = '' then
    return null;
  end if;
  return v;
end $$ language plpgsql immutable;

revoke all on function surnom_propre(text) from public;

comment on function surnom_propre(text) is
  'Le ménage d''un surnom saisi : contrôles et espaces exotiques '
  'ramenés à l''espace, espaces réduits et bords coupés, vide vers '
  'NULL. Ne tronque PAS — la longueur est un refus, pas un ménage.';

-- ── 3 · le geste ────────────────────────────────────────────────────
--
--  `p jsonb` COMME TOUTES LES AUTRES : `appel.ts` envoie chaque appel
--  en `{ p: argument }`, et le garde-fou n° 44 le vérifie.
--
--  IL REND LE SURNOM TEL QU'IL A ÉTÉ ENREGISTRÉ, nettoyé. L'écran
--  réaffiche donc ce que la base a gardé, et pas ce que le joueur a
--  tapé : s'il a mis trois espaces, il voit tout de suite qu'il n'en
--  reste qu'un. C'est la même règle que `ranger`, qui rend ce qui a
--  vraiment eu lieu.
create or replace function renommer_un_pokemon(p jsonb) returns jsonb as $$
declare
  v_pokemon pokemon%rowtype;
  v_propre  text := surnom_propre(p ->> 'surnom');
begin
  select * into v_pokemon
    from pokemon
   where id = (p ->> 'pokemonId')::uuid
     and joueur_id in (select mes_joueurs())
     for update;
  if not found then
    raise exception 'PAS_TON_POKEMON';
  end if;

  --  LA LONGUEUR SE COMPTE APRÈS LE MÉNAGE : « Lilia       » n'est pas
  --  un surnom de douze caractères, c'en est un de cinq.
  if v_propre is not null and char_length(v_propre) > surnom_maximum() then
    raise exception 'SURNOM_TROP_LONG';
  end if;

  --  RIEN À FAIRE : on ne touche pas la base pour un surnom inchangé.
  --  Même raison que le déplacement nul de `ranger`.
  if v_pokemon.surnom is not distinct from v_propre then
    return jsonb_build_object('renomme', false, 'surnom', v_propre);
  end if;

  update pokemon set surnom = v_propre where id = v_pokemon.id;
  return jsonb_build_object('renomme', true, 'surnom', v_propre);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function renommer_un_pokemon(jsonb) from public;
grant execute on function renommer_un_pokemon(jsonb) to authenticated;

comment on function renommer_un_pokemon(jsonb) is
  'Le seul chemin pour écrire pokemon.surnom : le pokémon doit être à '
  'soi, le texte est nettoyé, vide vaut NULL, au-delà de '
  'surnom_maximum() c''est un refus. Un pokémon en pension peut être '
  'renommé — renommer ne déplace rien (0121).';
