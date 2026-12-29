#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/types-du-jeu.py — les étiquettes de type des jeux français
#
#  USAGE :  python3 outils/types-du-jeu.py             écrit la feuille
#           python3 outils/types-du-jeu.py --verifier  rend 1 si elle a dérivé
#
#  « est-ce que tu peux modifier les types et les mettre et que ça
#  corresponde à la génération » — Callista, 29 décembre 2026.
#
#  LIT `img/types-fr/<jeu>/<type>.png` — les étiquettes des jeux
#  français, relevées sur Poképédia (fichiers « Miniature Type <Type>
#  <jeu>.png ») — et ÉCRIT `css/76-les-types-du-jeu.css`.
#
#  ── LE JEU EST CHOISI PAR LE STYLE DE SPRITES ───────────────────────
#
#  `module-style-des-sprites.ts` pose `data-wm-types="<jeu>"` sur <html>
#  d'après le style du joueur (`src/navigateur/types-du-style.ts`). La
#  feuille ne fait que suivre cet attribut : un message du Maître du Jeu
#  posté il y a un mois change d'étiquette avec le réglage, sans être
#  réécrit, parce que sa pastille porte déjà `wm-type--feu`.
#
#  ── LE NOM RESTE DANS LA PAGE ───────────────────────────────────────
#
#  « Le nom est toujours écrit » (13-composants.css § 2) : l'étiquette
#  porte le nom en image, et le texte de la pastille reste dans le
#  document, à taille zéro. Un lecteur d'écran le lit toujours.
#
#  ── JAMAIS AGRANDIE ─────────────────────────────────────────────────
#
#  Les étiquettes pixelisées s'affichent à leur taille. Celles d'Épée/
#  Bouclier et d'Écarlate/Violet, dessinées en 200 px de large, sont
#  RÉDUITES aux deux cinquièmes : deux tiennent ainsi côte à côte dans
#  une carte de combat. La Fée de X/Y, prêtée aux jeux qui ne l'ont
#  pas, est réduite à la hauteur de leurs étiquettes, jamais grandie.
# ════════════════════════════════════════════════════════════════════
import pathlib
import sys

from PIL import Image

R = pathlib.Path(__file__).resolve().parent.parent
SOURCE = R / "img/types-fr"
SORTIE = R / "css/76-les-types-du-jeu.css"

TYPES = ["normal", "feu", "eau", "plante", "electrik", "glace", "combat", "poison", "sol",
         "vol", "psy", "insecte", "roche", "spectre", "dragon", "tenebres", "acier", "fee"]
JEUX = {
    "rfvf": "Rouge Feu / Vert Feuille",
    "rs": "Rubis / Saphir",
    "nb": "Noir / Blanc",
    "xy": "X / Y",
    "sl": "Soleil / Lune",
    "eb": "Épée / Bouclier",
    "ev": "Écarlate / Violet",
}
#  LA RÉDUCTION, par jeu : 1 pour les étiquettes pixelisées, 2/5 pour les
#  deux grandes. Jamais plus de 1.
ECHELLE = {"eb": 0.4, "ev": 0.4}
#  QUI PRÊTE SA FÉE à qui ne l'a pas.
FEE_PRETEE = "xy"


def taille(jeu, t):
    with Image.open(SOURCE / jeu / f"{t}.png") as im:
        return im.size


def feuille():
    blocs = [f"""/* ════════════════════════════════════════════════════════════════════
   76 · LES ÉTIQUETTES DE TYPE DES JEUX — PRODUIT PAR outils/types-du-jeu.py

   NE PAS MODIFIER À LA MAIN : change l'outil ou les images de
   img/types-fr/, puis relance-le.

   Les images sont les étiquettes des jeux français, relevées sur
   Poképédia. Le jeu suit le style de sprites du joueur : c'est
   `data-wm-types` sur <html>, posé par module-style-des-sprites.ts.
   Sans cet attribut (script pas encore chargé), la pastille du forum
   reste, avec son nom écrit.
   ════════════════════════════════════════════════════════════════════ */

/*  LE NOM RESTE DANS LE DOCUMENT, à taille zéro : un lecteur d'écran le
    lit, l'œil lit l'étiquette. Le point de la pastille s'efface. */
html[data-wm-types] #modernbb .wm-type[data-wm-type],
html[data-wm-types] #modernbb .wm-type[class*="wm-type--"] {{
  flex: 0 0 auto;
  box-sizing: content-box;
  padding: 0;
  gap: 0;
  border: 0;
  border-radius: 0;
  background-color: transparent;
  background-position: center;
  background-repeat: no-repeat;
  background-size: contain;
  box-shadow: none;
  color: transparent;
  font-size: 0;
  vertical-align: middle;
}}
html[data-wm-types] #modernbb .wm-type[data-wm-type]::before,
html[data-wm-types] #modernbb .wm-type[class*="wm-type--"]::before {{
  display: none;
}}
"""]
    for jeu, nom in JEUX.items():
        echelle = ECHELLE.get(jeu, 1)
        hauteur_du_jeu = round(taille(jeu, "normal")[1] * echelle)
        blocs.append(f"\n/* ── {nom} ── */\n")
        for t in TYPES:
            fichier = SOURCE / jeu / f"{t}.png"
            if fichier.exists():
                l, h = taille(jeu, t)
                larg, haut = round(l * echelle), round(h * echelle)
                adresse = f"../img/types-fr/{jeu}/{t}.png"
            else:
                #  LA FÉE PRÊTÉE, ramenée à la hauteur des étiquettes du jeu.
                l, h = taille(FEE_PRETEE, t)
                r = min(1, hauteur_du_jeu / h)
                larg, haut = round(l * r), round(h * r)
                adresse = f"../img/types-fr/{FEE_PRETEE}/{t}.png"
            blocs.append(
                f'html[data-wm-types="{jeu}"] #modernbb .wm-type--{t},\n'
                f'html[data-wm-types="{jeu}"] #modernbb .wm-type[data-wm-type="{t}"] {{\n'
                f"  width: {larg}px;\n"
                f"  height: {haut}px;\n"
                f'  background-image: url("{adresse}");\n'
                "}\n"
            )
    return "".join(blocs)


def main():
    voulu = feuille()
    if "--verifier" in sys.argv:
        if not SORTIE.exists() or SORTIE.read_text(encoding="utf-8") != voulu:
            print("css/76-les-types-du-jeu.css ne correspond plus aux images — "
                  "lance « python3 outils/types-du-jeu.py »")
            return 1
        print("types du jeu : 7 jeux, à jour.")
        return 0
    SORTIE.write_text(voulu, encoding="utf-8")
    print(f"   css/76-les-types-du-jeu.css — {len(voulu)} octets")
    return 0


if __name__ == "__main__":
    sys.exit(main())
