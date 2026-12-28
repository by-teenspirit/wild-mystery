#!/usr/bin/env python3
"""Le secours des jetons : ce que la feuille servie porte au cas où.

    python3 outils/jetons-secours.py      l'écrit sur la sortie

── POURQUOI ────────────────────────────────────────────────────────────

`panneau-admin/jetons.css` se COLLE À LA MAIN dans le panneau. Un jeton
ajouté au dépôt après le dernier collage n'existe donc pas en ligne, et
chaque `var()` tombe sur son repli — qui est la valeur DU THÈME CLAIR.
Relevé le 26 décembre : dix-neuf jetons absents du forum, dix-huit sans
version sombre. La colonne de la carte et les dépôts du Maître du Jeu
restaient beiges en pleine nuit, avec un texte clair dessus.

── LE PANNEAU GAGNE TOUJOURS ───────────────────────────────────────────

« Le dépôt ne DÉFINIT jamais un jeton » (48, § 8) : changer une couleur
dans le panneau doit rester un collage, pas un commit. `:where()` a une
spécificité NULLE : la moindre déclaration du panneau passe devant,
quel que soit l'ordre des feuilles. Ceci ne parle que quand il se tait.

Les adresses d'image n'y sont pas : leur repli est déjà dans les règles.
"""

import pathlib
import re

SOURCE = pathlib.Path(__file__).resolve().parent.parent / "panneau-admin" / "jetons.css"
BLOCS = (
    (r":root\s*\{(.*?)\n\}", ":where(:root)"),
    (
        r"\nhtml\.wm-sombre,\s*html:has\(body\.wm-sombre\),\s*\.wm-chat\.wm-sombre,\s*body\.wm-sombre\s*\{(.*?)\n\}",
        ":where(html.wm-sombre, html:has(body.wm-sombre), .wm-chat.wm-sombre, body.wm-sombre)",
    ),
)

nu = re.sub(r"/\*.*?\*/", "", SOURCE.read_text(encoding="utf-8"), flags=re.S)
for motif, selecteur in BLOCS:
    trouve = re.search(motif, nu, re.S)
    if trouve is None:
        raise SystemExit(f"jetons.css : bloc introuvable pour {selecteur}")
    print(selecteur + " {")
    for nom, valeur in re.findall(r"(--wm-[\w-]+):\s*([^;]+);", trouve[1]):
        if "url(" not in valeur:
            print(f"  {nom}: {' '.join(valeur.split())};")
    print("}\n")

#  ── AU TÉLÉPHONE, LES TROIS PETITS CORPS REMONTENT ──────────────────
#
#  Dix pixels pour une étiquette se lisent à un écran de bureau, pas à
#  bout de bras. Posé sur `body` : la valeur héritée de `:root` cède à
#  une déclaration directe, même de spécificité nulle, donc sans rien
#  recoller. Le réglage « texte large » dit déjà le sien, on s'efface.
print("@media (max-width: 760px) {")
print("  :where(body:not(.wm-texte-large)) {")
print("    --wm-taille-petit: 12.5px;")
print("    --wm-taille-etiquette: 11.5px;")
print("    --wm-taille-surtitre: 11.5px;")
print("  }")
print("}\n")
