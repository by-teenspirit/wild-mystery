-- ════════════════════════════════════════════════════════════════════
--  0114 · Les crochets du joueur ne sont pas des balises
--
--  « Une balise mal fermée dans une description casserait tout le
--  message publié, et il faudrait le réparer à la main. »
--
--  ── CE QUI S'EST PERDU EN CHEMIN ────────────────────────────────────
--
--  La phrase ci-dessus est de l'époque où `fiche_en_bbcode` rendait du
--  BBCode. Elle échappait alors les crochets du joueur en `&#91;` et
--  `&#93;`, et une garantie SQL le tenait.
--
--  La 0111 a réécrit la fonction pour qu'elle rende du HTML — la fiche
--  en blocs, le 7 décembre. `html_echappe` neutralise `&`, `<`, `>` et
--  `"` : un joueur ne peut donc plus casser le modèle avec un `</div>`,
--  c'est vérifié. MAIS LES CROCHETS ONT CESSÉ D'ÊTRE ÉCHAPPÉS, et le
--  problème qu'ils posent n'a pas disparu avec le BBCode de sortie :
--
--      la fiche est publiée DANS UN MESSAGE DE FORUMACTIF, et
--      Forumactif lit le BBCode de tout message, HTML ou pas.
--
--  Un `[color=red]` écrit dans « Mon histoire » redevient donc une
--  vraie balise au moment de l'envoi, et un `[b` jamais fermé emporte
--  la fin du message — exactement ce qu'elle décrivait. La garantie de
--  la 0034 est restée en place et a crié ; c'est son travail.
--
--  ── DEUX CARACTÈRES, ET AUCUN CHANGEMENT VISIBLE ────────────────────
--
--  `&#91;` et `&#93;` s'affichent `[` et `]`. Le joueur relit donc son
--  texte tel qu'il l'a écrit ; seul l'analyseur de Forumactif cesse d'y
--  voir des balises.
--
--  Et le modèle, lui, n'y perd rien : ses propres `<div>` sont écrits
--  en clair dans le corps de la fonction et ne passent jamais par
--  `html_echappe`. Le filtre ne touche que ce qui vient d'un joueur.
--
--  `html_lignes` en hérite : elle appelle `html_echappe` avant de
--  poser ses `<br>`.
-- ════════════════════════════════════════════════════════════════════

create or replace function html_echappe(p_texte text) returns text as $$
  select replace(replace(replace(replace(replace(replace(coalesce(p_texte, ''),
           '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'),
           '[', '&#91;'), ']', '&#93;');
$$ language sql immutable;

comment on function html_echappe(text) is
  'Neutralise le texte d''un joueur avant qu''il entre dans le HTML de '
  'sa fiche (0111, crochets ajoutés par 0114). Six caractères : & en '
  'premier, sinon les autres se réécrivent eux-mêmes ; puis [ et ], '
  'parce que Forumactif lit le BBCode d''un message même quand ce '
  'message est du HTML.';
