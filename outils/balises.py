#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/balises.py — le sujet des balises, à onglets
#
#      python3 outils/balises.py
#
#  PRODUIT : templates/codes-balises.a-coller.html    → t1030
#            templates/codes-balises.a-coller.min.html
#
#  « tu crois que tu peux faire un sujet à onglet pour présenter toutes
#  les balises que les joueurs peuvent utiliser ? » — 7 décembre 2026.
#
#  ── LES ONGLETS N'ONT PAS BESOIN DE JAVASCRIPT ──────────────────────
#
#  Des boutons radio, des étiquettes, et une feuille qui montre le
#  panneau dont le bouton est coché. C'est le montage du dossier du
#  profil (`css/05-sujet.css`, § 15), repris en composant générique
#  dans `css/13-composants.css`, § 24.
#
#  Trois raisons, et elles pèsent plus lourd ici que partout ailleurs :
#  le clavier marche tout seul, un message cité ou prévisualisé garde
#  ses onglets, et si le JS du forum casse — il casse — un SUJET
#  D'AIDE reste lisible. Un sujet d'aide muet le jour où le reste est
#  cassé est un sujet d'aide inutile précisément quand on en a besoin.
#
#  ── TROIS ONGLETS DEPUIS LE 28 DÉCEMBRE ─────────────────────────────
#
#  « enlève Les actions » · « le moins possible de BB code (sauf quote,
#  citation, code, spoiler et hide) » · « des fiches de rp jolies comme
#  les fiches de liens ». Les fiches viennent de `data/fiches-de-rp.json`,
#  écrit par `outils/fiches-de-rp.ts` avec la fonction du carnet : le
#  code de l'aide est celui que produit l'onglet Écrire.
#
#  ── LE `name` DES RADIOS ────────────────────────────────────────────
#
#  Unique au dossier. Deux dossiers avec le même `name` ne font qu'un
#  seul groupe : ouvrir un onglet du second refermerait le premier.
# ════════════════════════════════════════════════════════════════════

import html
import json
import pathlib

RACINE = pathlib.Path(__file__).resolve().parent.parent
SORTIE = RACINE / "templates"
NOM = "codes-balises"
GROUPE = "wm-balises"


def e(t):
    return html.escape(str(t), quote=True)


def montre(code):
    """Le code tel qu'on le lit, et qu'aucune balise n'interprète.

    LES CROCHETS DEVIENNENT DES ENTITÉS. Forumactif lit le BBCode
    partout dans un message, même dans un `<code>` HTML : `[b]gras[/b]`
    affiché tel quel sortirait en gras, et le joueur recopierait un mot
    au lieu d'une balise. `&#91;` et `&#93;` s'affichent comme des
    crochets, et ne sont jamais lus comme une balise."""
    return e(code).replace("[", "&#91;").replace("]", "&#93;")


def construire():
    global FICHES
    d = json.loads((RACINE / "data" / "balises.json").read_text("utf-8"))
    FICHES = json.loads((RACINE / "data" / "fiches-de-rp.json").read_text("utf-8"))
    onglets = d["onglets"]
    intro = d["intro"]

    out = []
    w = out.append

    #  ── LE BLOC QUI ENCADRE TOUT (27 décembre) ─────────────────────
    #
    #  « encadre moi tout ça d'un bloc où je peux écrire un petit
    #  texte ». Le texte est le sien : il reste entre chevrons tant
    #  qu'elle ne l'a pas écrit.
    w('<div class="wm-annonce wm-balises-cadre">')
    w('  <h2 class="wm-annonce__titre">'
      f'<span class="wm-annonce__soustitre">{e(intro["soustitre"])}</span>'
      f'{e(intro["titre"])}</h2>')
    w(f'  <p class="wm-annonce__texte">{e(intro["texte"])}</p>')
    w('  <div class="wm-dossier wm-dossier--large">')

    #  ── LES BOUTONS D'ABORD, TOUS, PUIS LA RANGÉE, PUIS LES PANNEAUX
    #
    #  L'ORDRE EST IMPOSÉ PAR LE COMBINATEUR `~`, qui ne regarde que
    #  les frères SUIVANTS. Un bouton placé après son panneau ne
    #  l'atteindrait jamais.
    for i, o in enumerate(onglets, 1):
        coche = ' checked="checked"' if i == 1 else ""
        w(f'    <input class="wm-dossier__radio" type="radio" '
          f'name="{GROUPE}" id="{GROUPE}-{o["clef"]}"{coche}>')

    w('    <div class="wm-dossier__onglets">')
    for o in onglets:
        w(f'      <label for="{GROUPE}-{o["clef"]}">{e(o["titre"])}</label>')
    w("    </div>")

    for i, o in enumerate(onglets, 1):
        w(f'    <div class="wm-dossier__panneau wm-dossier__panneau--{i}">')
        w('      <p class="wm-annonce__bloc-titre">'
          f'{e(o["soustitre"])}</p>')
        for note in o.get("notes", []):
            w(f'      <p class="wm-annonce__texte">{e(note)}</p>')

        if o.get("fiches"):
            #  ── UNE FICHE : son nom, son rendu, son code à déplier ──
            #
            #  LE RENDU EST LE CODE LUI-MÊME, posé sans échappement. Le
            #  code est dans un `<details>` : il se déplie sans script,
            #  et le module du forum y ajoute un bouton « Copier ».
            w('      <div class="wm-codes-fiches">')
            for f in FICHES:
                w('        <div class="wm-codes-fiche">')
                w('          <p class="wm-codes-fiche__tete">'
                  f'<span class="wm-codes-fiche__nom">{e(f["nom"])}</span>'
                  f'<span class="wm-codes-fiche__dit">{e(f["dit"])}</span></p>')
                w(f'          <div class="wm-codes-fiche__rendu">{f["code"]}</div>')
                w('          <details class="wm-codes-code"><summary>Voir le code</summary>'
                  f'<pre class="wm-codes-code__texte"><code>{montre(f["code"])}</code></pre></details>')
                w("        </div>")
            w("      </div>")
        else:
            #  ── UNE LIGNE PAR BALISE : le rendu à gauche, le nom, ce
            #  qu'elle fait et son code à droite.
            w('      <div class="wm-codes-lignes">')
            for entree in o["entrees"]:
                w('        <div class="wm-codes-ligne">')
                w(f'          <div class="wm-codes-ligne__rendu">{entree["code"]}</div>')
                w('          <div class="wm-codes-ligne__mots">'
                  f'<p class="wm-codes-ligne__nom">{e(entree["nom"])}</p>'
                  f'<p class="wm-codes-ligne__dit">{e(entree["quoi"])}</p>'
                  f'<code class="wm-codes-ligne__code">{montre(entree["code"])}</code></div>')
                w("        </div>")
            w("      </div>")
        w("    </div>")

    w("  </div>")
    w("</div>")
    return "\n".join(out)


EN_TETE = """<!-- ══════════════════════════════════════════════════════════════════
     CODES &amp; BALISES DU FORUM — t1030
     Produit par `outils/balises.py`. NE PAS ÉDITER À LA MAIN :
     relancer `python3 outils/balises.py`.

     Les fiches de RP viennent de `data/fiches-de-rp.json`
     (`deno run -A outils/fiches-de-rp.ts`) : c'est le code que
     produit l'onglet Écrire du carnet.

     Les onglets marchent SANS JAVASCRIPT — des boutons radio et une
     règle CSS. Un sujet d'aide doit rester lisible le jour où le
     reste est cassé.

     ── À FAIRE AVANT DE COLLER ───────────────────────────────────

     {combien} passage(s) entre ⟨chevrons⟩ attend(ent) ton texte :
     le petit texte d'introduction, en haut du cadre.
     Cherche « ⟨ » : il n'y en a nulle part ailleurs.
     ══════════════════════════════════════════════════════════════════ -->

"""


if __name__ == "__main__":
    corps = construire()
    combien = corps.count("⟨")
    (SORTIE / f"{NOM}.a-coller.html").write_text(
        EN_TETE.format(combien=combien) + corps + "\n", "utf-8")
    sur_une_ligne = " ".join(
        l.strip() for l in corps.splitlines() if l.strip())
    (SORTIE / f"{NOM}.a-coller.min.html").write_text(sur_une_ligne, "utf-8")
    print(f"balises : {len(sur_une_ligne)} caractères, "
          f"{combien} passage(s) à réécrire")
