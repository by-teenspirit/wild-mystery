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

#  ── SI PILLOW MANQUE, LE DIRE, PAS ACCUSER LE FICHIER ───────────────
#
#  Le CI refusait ce contrôle depuis le 3 décembre, et le garde-fou le
#  rapportait en « un fichier dérivé a été modifié à la main ». Personne
#  n'avait touché à rien : `PIL` n'était pas installé sur le coureur,
#  l'import levait, le code de sortie valait 1, et le garde-fou
#  traduisait ce 1 par la seule phrase qu'il connaissait.
#
#  Deux jours de soupçon sur un fichier correct. Un outil qui ne peut
#  pas vérifier doit refuser — surtout pas passer — MAIS il doit dire
#  laquelle des deux choses lui manque.
try:
    from PIL import Image
except ModuleNotFoundError:
    print(
        "   outils/logo-annexes.py : Pillow n'est pas installé, "
        "je ne peux pas vérifier le logo (pip install pillow)"
    )
    raise SystemExit(1) from None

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
        #  ── ON COMPARE À L'OCTET, ET J'AVAIS EU TORT D'EN DOUTER ──────
        #
        #  J'ai cru, le 9 décembre, que le CI refusait ce fichier parce
        #  que LANCZOS n'arrondit pas pareil d'une version de Pillow à
        #  l'autre, et j'ai posé une tolérance de deux niveaux. C'ÉTAIT
        #  FAUX : mesuré ensuite sur Pillow 11.3 et 12.3, le même
        #  découpage rend des octets IDENTIQUES — écart maximal zéro.
        #
        #  Le CI refusait pour une tout autre raison : `PIL` n'y était
        #  pas installé du tout (voir l'import, en haut). La tolérance
        #  ne réparait rien et affaiblissait le contrôle.
        #
        #  Elle est donc retirée. L'égalité exacte est ce que mérite un
        #  fichier dérivé : s'il diffère d'un seul octet, il n'est plus
        #  celui que l'outil produit.
        if actuel.tobytes() != voulu.tobytes():
            print(
                "   img/logo-annexes.png n'est plus celui de la bannière : "
                "python3 outils/logo-annexes.py"
            )
            raise SystemExit(1)
        print(f"   logo des annexes : {COTE} × {COTE}, d'accord avec la bannière")
        return

    LOGO.parent.mkdir(parents=True, exist_ok=True)
    voulu.save(LOGO, optimize=True)
    print(f"   logo des annexes : {LOGO.relative_to(R)}, {LOGO.stat().st_size} octets")


if __name__ == "__main__":
    main()
