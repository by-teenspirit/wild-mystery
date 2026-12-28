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
#  ── LES ACTIONS NE SONT PAS RECOPIÉES DE MÉMOIRE ────────────────────
#
#  Elles viennent de `data/balises.json`, et
#  `src/navigateur/balises.test.ts` compare cette liste aux `VERBES` du
#  domaine. Les deux ne peuvent plus se séparer sans qu'un test tombe —
#  ni un verbe ajouté que personne n'annonce, ni un verbe retiré que
#  l'aide promet encore.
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
    d = json.loads((RACINE / "data" / "balises.json").read_text("utf-8"))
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

        if o.get("cartes"):
            #  ── UNE CARTE PAR BALISE : son nom, son code, son aperçu ──
            #
            #  L'APERÇU EST LA BALISE ELLE-MÊME, posée sans échappement :
            #  le forum la met en forme comme dans n'importe quel message.
            #  Ce qu'on voit est donc ce qu'on obtiendra, au pixel près.
            w('      <div class="wm-balises-cartes">')
            for entree in o["entrees"]:
                w('        <div class="wm-balise-carte">')
                w(f'          <p class="wm-balise-carte__nom">{e(entree["nom"])}</p>')
                w('          <p class="wm-balise-carte__code">'
                  f'<code>{montre(entree["code"])}</code></p>')
                w(f'          <p class="wm-balise-carte__quoi">{e(entree["quoi"])}</p>')
                if entree.get("apercu") in ("bbcode", "html"):
                    w('          <div class="wm-balise-carte__apercu">'
                      '<span class="wm-balise-carte__mot">Aperçu</span>'
                      f'{entree["code"]}</div>')
                w("        </div>")
            w("      </div>")
        else:
            w('      <dl class="wm-balises">')
            for entree in o["entrees"]:
                #  LE CODE EST DANS UN `<code>`, ET IL EST SÉLECTIONNABLE :
                #  c'est pour le copier qu'on vient ici.
                w('        <dt class="wm-balises__code">'
                  f'<code>{montre(entree["code"])}</code></dt>')
                dit = e(entree["quoi"])
                if entree.get("ou"):
                    dit += f' <span class="wm-balises__ou">{e(entree["ou"])}</span>'
                w(f'        <dd class="wm-balises__quoi">{dit}</dd>')
            w("      </dl>")
        w("    </div>")

    w("  </div>")
    w("</div>")
    return "\n".join(out)


EN_TETE = """<!-- ══════════════════════════════════════════════════════════════════
     CODES &amp; BALISES DU FORUM — t1030
     Produit par `outils/balises.py`. NE PAS ÉDITER À LA MAIN :
     relancer `python3 outils/balises.py`.

     Les actions viennent de `data/balises.json`, et
     `src/navigateur/balises.test.ts` les compare aux VERBES du
     domaine : l'aide ne peut plus promettre une action que le
     serveur n'honore pas, ni en taire une qu'il honore.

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
