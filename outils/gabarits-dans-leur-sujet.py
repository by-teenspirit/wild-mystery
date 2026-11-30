#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/gabarits-dans-leur-sujet.py — un gabarit, deux sorties
#
#  Lancement :  python3 outils/gabarits-dans-leur-sujet.py
#
#  ── POURQUOI ───────────────────────────────────────────────────────
#
#  Deux sujets montrent un code que quelqu'un d'autre doit copier :
#  la demande de partenariat (t998) et la demande d'aide à la création
#  (t999). Chacun l'affiche DEUX fois — une fois en toutes lettres,
#  dans un bloc à recopier, et une fois rendu, pour qu'on voie ce
#  qu'on obtiendra.
#
#  Recopiés à la main, ces trois exemplaires finiraient par diverger :
#  on corrige un champ dans l'un, on l'oublie dans les autres, et le
#  jour où quelqu'un copie le bloc il colle une version d'avant. C'est
#  le défaut qu'on a déjà payé sur les annexes, où le sommaire était
#  recopié dans quatorze pages.
#
#  Le gabarit est donc la seule source. Ce script en tire le bloc
#  échappé et l'aperçu, et les pose dans le sujet.
#
#  ── CE QU'IL ATTEND DANS LE SUJET ──────────────────────────────────
#
#  · un `<pre class="wm-annonce__copie">…</pre>` — remplacé par le
#    code échappé ;
#  · un commentaire `<!--  L'APERÇU EST POSÉ ICI PAR LE SCRIPT  -->`
#    ou un aperçu déjà posé — remplacé par le gabarit rendu.
#
#  Si l'un des deux manque, le script s'arrête plutôt que d'écrire à
#  moitié.
# ════════════════════════════════════════════════════════════════════

import html
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
T = R / "templates"

#  (gabarit, sujet) — le gabarit est la source, le sujet la vitrine.
PAIRES = [
    ("demande-de-partenariat", "devenir-partenaires"),
    ("demande-d-aide", "aide-a-la-creation"),
]

MARQUE = "<!--  L'APERÇU EST POSÉ ICI PAR LE SCRIPT  -->"


def une_ligne_par_champ(code: str) -> str:
    """Le bloc est fait pour être LU avant d'être copié : on coupe
    devant chaque `<div class="wmf`, la seule découpe qui suive la
    structure plutôt que la largeur."""
    serre = re.sub(r">\s+<", "><", code.strip())
    return re.sub(r'(<div class="wmf)', r"\n\1", serre).strip()


for gabarit, sujet in PAIRES:
    src = T / f"{gabarit}.a-coller.min.html"
    dst = T / f"{sujet}.a-coller.html"
    if not src.exists():
        raise SystemExit(f"   {src.name} manque — lance d'abord le minifieur")

    rendu = src.read_text(encoding="utf-8").strip()
    #  LES RETOURS À LA LIGNE DEVIENNENT DES `<br>` : le bloc est un
    #  `div`, pas un `pre` — `pre` n'est pas dans la liste blanche de
    #  Forumactif (doc 03 § 9.6), et un `div` ne garde pas les
    #  retours du source.
    echappe = html.escape(une_ligne_par_champ(rendu), quote=False)
    echappe = echappe.replace("\n", "<br />")

    texte = dst.read_text(encoding="utf-8")

    #  ON CHERCHE AVANT DE REMPLACER, et pas « le texte a-t-il
    #  changé ? » : quand le bloc est DÉJÀ à jour, le remplacement
    #  rend la même chaîne, et comparer ferait croire qu'il manque.
    #  Défaut attrapé au premier lancement.
    motif = re.compile(r'(<div class="wm-annonce__copie">)[\s\S]*?(</div>)')
    if motif.search(texte) is None:
        raise SystemExit(f"   {dst.name} n'a pas de bloc à recopier")
    texte = motif.sub(lambda m: m.group(1) + echappe + m.group(2), texte, count=1)

    #  L'aperçu : soit la marque, soit l'aperçu déjà posé.
    if MARQUE in texte:
        texte = texte.replace(MARQUE, rendu, 1)
    else:
        apercu = re.compile(
            r'(<p class="wm-annonce__texte">Et voilà ce que ça donne une fois posté :</p>\n)'
            r'<div class="wmf">[\s\S]*?</div>\n',
        )
        if apercu.search(texte) is None:
            raise SystemExit(f"   {dst.name} n'a ni marque d'aperçu ni aperçu à remplacer")
        texte = apercu.sub(lambda m: m.group(1) + rendu + "\n", texte, count=1)

    dst.write_text(texte, encoding="utf-8")
    print(f"   {dst.name} — bloc et aperçu tirés de {src.name}")
