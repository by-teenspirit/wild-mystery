#!/usr/bin/env python3
"""Découpe la tête de la bannière pour le rond du sommaire des annexes.

« la barre latérale de /h1 : morceau de bannière » — 3 décembre.

POURQUOI UN FICHIER DÉRIVÉ, ET PAS LA BANNIÈRE DIRECTEMENT
───────────────────────────────────────────────────────────
Parce qu'elle pèse 1,3 Mo. Le rond fait 84 px. Charger 1,3 Mo sur
chacune des quinze annexes pour remplir un cercle de la taille d'un
avatar, c'est le genre de détail qui ne se voit sur aucune maquette et
qui se paye sur chaque visite.

Le garde-fou le refusait d'ailleurs tout seul : « aucune feuille du
dépôt n'a le droit » de faire une requête réseau, sauf les six
légendaires de `img/natures`, et la raison écrite là-bas est
exactement celle qui ne tient pas ici — « elles ne coûtent rien tant
qu'on ne les affiche pas » vaut pour quatre-vingts kilos, pas pour
mille trois cents.

POURQUOI UN OUTIL, ET PAS UN DÉCOUPAGE À LA MAIN
─────────────────────────────────────────────────
Le jour où la bannière change, un PNG découpé à la main reste celui
d'avant, et personne ne le voit : c'est un rond de 84 px dans une
colonne noire. Dérivé, `--verifier` le dit.

LE CADRAGE
──────────
La tête tient dans le carré de 190 px qui commence à (389, 1) de la
bannière, qui fait 1280 de large. On sort du 168 × 168 — le double de
84, pour les écrans à deux pixels par point.

    python3 outils/logo-annexes.py             écrit img/logo-annexes.png
    python3 outils/logo-annexes.py --verifier  ne l'écrit pas, rend 1
"""

import pathlib
import sys

from PIL import Image

R = pathlib.Path(__file__).resolve().parent.parent
BANNIERE = R / "assets/banniere.png"
LOGO = R / "img/logo-annexes.png"

#: Le carré de la bannière qu'on garde : (x, y, côté), en pixels de
#: l'image d'origine. Ces trois nombres et ceux de `08-annexes.css`
#: disent la même chose — le cadrage est ici, l'échelle est là-bas.
CADRE = (389, 1, 190)

#: Le côté du fichier produit : deux fois les 84 du cercle.
COTE = 168


def decouper():
    image = Image.open(BANNIERE).convert("RGBA")
    x, y, cote = CADRE
    #  LA BANNIÈRE EST TRANSPARENTE PAR ENDROITS, et le rond est posé
    #  sur le noir du sommaire. On aplatit donc sur le fond de nuit
    #  plutôt que de garder un alpha qui laisserait passer la couleur
    #  du thème clair — le sommaire reste sombre dans les deux.
    morceau = image.crop((x, y, x + cote, y + cote))
    fond = Image.new("RGBA", morceau.size, (58, 42, 34, 255))
    fond.alpha_composite(morceau)
    return fond.convert("RGB").resize((COTE, COTE), Image.LANCZOS)


def main():
    if not BANNIERE.exists():
        print(f"   {BANNIERE} manque")
        raise SystemExit(1)
    voulu = decouper()

    if "--verifier" in sys.argv:
        if not LOGO.exists():
            print("   img/logo-annexes.png manque : python3 outils/logo-annexes.py")
            raise SystemExit(1)
        actuel = Image.open(LOGO).convert("RGB")
        if actuel.size != voulu.size:
            print(
                f"   img/logo-annexes.png fait {actuel.size} et non {voulu.size} : "
                "python3 outils/logo-annexes.py"
            )
            raise SystemExit(1)
        #  ON COMPARE À DEUX NIVEAUX PRÈS, PAS À L'OCTET.
        #
        #  L'égalité exacte a passé deux mois puis a cassé le CI sans
        #  qu'aucun pixel ait changé : LANCZOS n'arrondit pas pareil
        #  d'une version de Pillow à l'autre, et le CI n'a pas celle de
        #  la machine qui a écrit le fichier. Vert en local, rouge sur
        #  le dépôt, déploiement bloqué — pour un dernier bit.
        #
        #  Deux niveaux sur 255 ne se voient sur aucun écran. Une
        #  bannière qui change, elle, déplace des dizaines de niveaux
        #  sur des milliers de pixels : l'écart mesuré est imprimé, donc
        #  un vrai changement crie au lieu de passer.
        TOLERANCE = 2
        ecart = max(
            abs(a - b) for a, b in zip(actuel.tobytes(), voulu.tobytes(), strict=True)
        )
        if ecart > TOLERANCE:
            print(
                f"   img/logo-annexes.png n'est plus celui de la bannière "
                f"(écart de {ecart} niveaux) : python3 outils/logo-annexes.py"
            )
            raise SystemExit(1)
        print(
            f"   logo des annexes : {COTE} × {COTE}, d'accord avec la bannière "
            f"(écart de {ecart} niveau{'x' if ecart > 1 else ''})"
        )
        return

    LOGO.parent.mkdir(parents=True, exist_ok=True)
    voulu.save(LOGO, optimize=True)
    print(f"   logo des annexes : {LOGO.relative_to(R)}, {LOGO.stat().st_size} octets")


if __name__ == "__main__":
    main()
