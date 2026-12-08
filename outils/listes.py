#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/listes.py — deux sujets d'index, tenus par les données
#
#      python3 outils/listes.py
#
#  PRODUIT :
#    templates/liste-des-zones-rp.a-coller.html       → t1032
#    templates/liste-des-pensions.a-coller.html       → t1031
#
#  ── POURQUOI UN OUTIL, ET PAS DEUX TEMPLATES ÉCRITS À LA MAIN ───────
#
#  « fais le sujet de la liste des pensions ici […] Je veux bien que tu
#  fasses la même chose ici : liste-des-zones-rp » — 7 décembre 2026.
#
#  Les dix-sept zones ont déjà un nom, un palier, une tranche de
#  niveaux, une description et un forum, dans `data/zones.json`. Ce
#  fichier sert DÉJÀ l'annexe de la région et les en-têtes de zone. Un
#  sujet écrit à la main en serait une dix-huitième copie, et c'est
#  celle qu'on oublierait de corriger le jour où une zone change de
#  palier.
#
#  ── CE QUI EST D'ELLE, ET CE QUI EST DE MOI ─────────────────────────
#
#  « par contre, je veux pas que le texte soit fait par IA pour ce
#  qu'on va faire » — 7 décembre.
#
#  TOUT LE TEXTE DE CONTENU EST LE SIEN : les noms de zones, les
#  descriptions, les tranches de niveaux, les noms de pensions. Ils
#  sortent de `data/zones.json` et de `data/forums.json`, mot pour mot,
#  sans reformulation.
#
#  CE QUI EST DE MOI est l'ossature, et rien d'autre : les intitulés de
#  colonnes (« Palier 1 »), et les deux chapôs, qui sont marqués dans
#  le fichier produit pour qu'elle les récrive sans les chercher.
#
#  ── LA LISTE DES PENSIONS N'A PAS SES DONNÉES ───────────────────────
#
#  La Pension d'Aulne existe (t1028). Les pensions de joueurs n'existent
#  pas encore : il n'y a ni table à lire, ni sujet à relever. Le sujet
#  est donc produit avec SA SECTION VIDE ANNONCÉE comme vide — pas de
#  fausse ligne d'exemple, qui se retrouverait publiée.
# ════════════════════════════════════════════════════════════════════

import html
import json
import pathlib

RACINE = pathlib.Path(__file__).resolve().parent.parent
SORTIE = RACINE / "templates"


def e(t):
    """Échappe, et c'est non négociable : ces textes sont ceux de
    Callista, et un `&` dans un nom de zone ne doit pas casser la page
    où on le colle."""
    return html.escape(str(t), quote=True)


def lire(nom):
    return json.loads((RACINE / "data" / nom).read_text("utf-8"))


def renvoi(adresse, quoi, mot):
    """LE COMPOSANT S'EMPLOIE ENTIER. `a.wm-renvoi` ne déclare aucune
    couleur de texte — ce sont `__quoi` et `__mot` qui la portent, et
    du texte nu dedans tombe à 1,81 de contraste en thème sombre."""
    return (
        f'<a class="wm-renvoi" href="{e(adresse)}">'
        f'<span class="wm-renvoi__quoi">{e(quoi)}</span>'
        f'<span class="wm-renvoi__mot">{e(mot)}</span>'
        '<span class="wm-renvoi__fleche" aria-hidden="true">→</span></a>'
    )


# ── LES ZONES — t1032 ───────────────────────────────────────────────


def zones():
    d = lire("zones.json")
    liste = d["zones"] if isinstance(d, dict) and "zones" in d else d

    #  L'ORDRE EST CELUI DU FORUM : par palier, puis par l'ordre du
    #  fichier, qui est celui de l'index. Trier par nom mélangerait des
    #  zones de niveau 1 et de niveau 60 dans la même liste.
    paliers = {}
    for z in liste:
        paliers.setdefault(z.get("palier"), []).append(z)

    out = []
    w = out.append
    w('<div class="wm-annonce wm-annonce--centre wm-annonce--sable">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Où poster son RP</span>'
      "Les zones de Rhode</h2>")
    #  ⟨À RÉÉCRIRE⟩ — ce chapô est de moi, pas d'elle.
    w('  <p class="wm-annonce__texte">⟨à réécrire — deux phrases sur '
      "ce que sont les zones et comment on en choisit une⟩</p>")
    w("</div>")

    for palier in sorted(p for p in paliers if p is not None):
        zs = paliers[palier]
        #  LA TRANCHE DE NIVEAUX VIENT DE LA PREMIÈRE ZONE DU PALIER :
        #  elles la partagent toutes, et c'est le fichier qui le dit,
        #  pas moi.
        tranche = zs[0].get("niveau", "")
        w('<div class="wm-annonce">')
        w('  <h2 class="wm-annonce__titre">'
          f'<span class="wm-annonce__soustitre">{e(tranche)}</span>'
          f"Palier {e(palier)}</h2>")
        w('  <div class="wm-annonce__blocs">')
        for z in zs:
            w('    <div class="wm-annonce__bloc">')
            w('      <p class="wm-annonce__bloc-titre">'
              f'{e(z["nom"])}</p>')
            #  LA DESCRIPTION EST LA SIENNE, mot pour mot.
            if z.get("description"):
                w(f'      <p class="wm-annonce__texte">{e(z["description"])}</p>')
            w("      " + renvoi(
                f'/f{z["forumId"]}-{glisse(z["nom"])}', "Y poster", z["nom"]))
            w("    </div>")
        w("  </div>")
        w("</div>")

    #  LES ZONES SANS PALIER — le Mont Bataille et ce qui lui
    #  ressemble. Elles existent dans le fichier ; les taire ferait une
    #  liste qui ment par omission.
    sans = paliers.get(None, [])
    if sans:
        w('<div class="wm-annonce">')
        w('  <h2 class="wm-annonce__titre">'
          '<span class="wm-annonce__soustitre">Hors palier</span>'
          "À part</h2>")
        w('  <div class="wm-annonce__blocs">')
        for z in sans:
            w('    <div class="wm-annonce__bloc">')
            w(f'      <p class="wm-annonce__bloc-titre">{e(z["nom"])}</p>')
            if z.get("description"):
                w(f'      <p class="wm-annonce__texte">{e(z["description"])}</p>')
            w("      " + renvoi(
                f'/f{z["forumId"]}-{glisse(z["nom"])}', "Y poster", z["nom"]))
            w("    </div>")
        w("  </div>")
        w("</div>")
    return "\n".join(out)


def glisse(nom):
    """L'adresse d'un forum chez Forumactif : le nom en minuscules,
    sans accent, les espaces en tirets. Forumactif accepte n'importe
    quel texte après `/f<id>-`, donc une approximation suffit — mais
    une approximation LISIBLE, parce que c'est elle qu'on voit dans la
    barre d'adresse."""
    table = str.maketrans(
        "àâäéèêëîïôöùûüç", "aaaeeeeiioouuuc")
    s = nom.lower().translate(table)
    return "".join(c if c.isalnum() else "-" for c in s).strip("-")


# ── LES PENSIONS — t1031 ────────────────────────────────────────────

#  LES DIX-HUIT CLEFS DE TYPE, telles que `css/13-composants.css` les
#  nomme. Une clef absente d'ici donne une pastille sans couleur, et
#  c'est le genre de faute qu'on ne voit qu'une fois publiée — alors
#  on refuse de produire le sujet.
TYPES = (
    "acier", "combat", "dragon", "eau", "electrik", "fee", "feu", "glace",
    "insecte", "normal", "plante", "poison", "psy", "roche", "sol",
    "spectre", "tenebres", "vol",
)

EN_TITRE = {"electrik": "Électrik", "fee": "Fée", "tenebres": "Ténèbres",
            "feu": "Feu", "eau": "Eau", "vol": "Vol", "psy": "Psy",
            "sol": "Sol", "acier": "Acier", "glace": "Glace",
            "roche": "Roche", "plante": "Plante", "poison": "Poison",
            "combat": "Combat", "dragon": "Dragon", "normal": "Normal",
            "insecte": "Insecte", "spectre": "Spectre"}

TAGS = {"pension": "Pension", "elevage": "Élevage"}


def bloc_de_pension(p):
    """Le bloc d'UNE pension de joueur.

    LES SIX INFORMATIONS QU'ELLE A DEMANDÉES, dans cet ordre : le nom
    de la pension, qui la tient, le type travaillé, les tags, le lieu,
    et le lien.

    CE QUE CETTE FONCTION PRODUIT EST EXACTEMENT LE MODÈLE qu'on
    recopie à la main en tête du fichier. Deux chemins vers le même
    bloc finissent par produire deux blocs : celui-ci est la source,
    et le modèle en est une sortie, pas une copie écrite à part.
    """
    #  UN SEUL TYPE, et il doit exister. « les pensions des joueurs
    #  n'ont qu'un type » : une liste ici serait une règle du jeu
    #  contredite par les données.
    ty = p["type"]
    if ty not in TYPES:
        raise SystemExit(
            f"pension « {p['nom']} » : type « {ty} » inconnu.\n"
            f"  Les dix-huit : {', '.join(TYPES)}")

    tags = [x for x in p.get("tags", []) if x in TAGS]
    if not tags:
        raise SystemExit(
            f"pension « {p['nom']} » : il faut au moins un tag "
            "(pension, elevage) — sans ça, l'entrée ne dit pas ce "
            "qu'on peut y faire.")

    out = ['    <div class="wm-pension">']
    out.append(f'      <p class="wm-pension__nom">{e(p["nom"])}</p>')
    out.append('      <p class="wm-pension__tenue">tenue par '
               f'<strong>{e(p["joueur"])}</strong></p>')
    out.append('      <p class="wm-pension__marques">')
    out.append(f'        <span class="wm-type wm-type--{e(ty)}" '
               f'data-wm-type="{e(ty)}">{e(EN_TITRE[ty])}</span>')
    for x in tags:
        out.append(f'        <span class="wm-pension__tag">{e(TAGS[x])}</span>')
    out.append("      </p>")
    out.append('      <p class="wm-pension__lieu">'
               f'<span>Lieu&nbsp;:</span> {e(p["lieu"])}</p>')
    out.append("      " + renvoi(p["adresse"], "Y déposer", p["nom"]))
    out.append("    </div>")
    return "\n".join(out)


#  LE MODÈLE À RECOPIER, produit par la fonction ci-dessus pour qu'il
#  ne puisse pas s'en écarter. Les valeurs sont des trous à remplir.
MODELE = {
    "nom": "NOM DE LA PENSION",
    "joueur": "NOM DU JOUEUR",
    "type": "eau",
    "tags": ["pension", "elevage"],
    "lieu": "OÙ ELLE SE TROUVE",
    "adresse": "/tXXXX-adresse-du-sujet",
}


def pensions():
    out = []
    w = out.append
    w('<div class="wm-annonce wm-annonce--centre wm-annonce--sable">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Où laisser son équipe</span>'
      "Les pensions de Rhode</h2>")
    #  ⟨À RÉÉCRIRE⟩ — de moi.
    w('  <p class="wm-annonce__texte">⟨à réécrire — deux phrases sur '
      "ce qu'est une pension et pourquoi on y dépose un pokémon⟩</p>")
    w("</div>")

    #  LA PENSION COMMUNE, EN PREMIER. « avec la pension d'aulne en
    #  premier et en dessous, la pension des autres joueurs. »
    w('<div class="wm-annonce">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Tenue par le staff</span>'
      "La pension commune</h2>")
    w('  <div class="wm-annonce__bloc">')
    w('    <p class="wm-annonce__bloc-titre">Pension d\'Aulne</p>')
    w('    <p class="wm-annonce__texte">⟨à réécrire — ce qu\'elle '
      "accepte, et à quelles conditions⟩</p>")
    w("    " + renvoi("/t1028-pension-d-aulne", "Y déposer", "Pension d'Aulne"))
    w("  </div>")
    w("</div>")

    #  ── LES PENSIONS DE JOUEURS ─────────────────────────────────────
    #
    #  Elles viennent de `data/pensions.json`. Tant qu'il est vide, la
    #  section le DIT plutôt que de montrer un exemple inventé : une
    #  ligne d'exemple finirait publiée, et quelqu'un cliquerait
    #  dessus.
    des_joueurs = lire("pensions.json").get("pensions", [])
    w('<div class="wm-annonce">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Tenues par les joueurs</span>'
      "Les autres pensions</h2>")
    if des_joueurs:
        w('  <div class="wm-annonce__blocs">')
        for p in des_joueurs:
            w(bloc_de_pension(p))
        w("  </div>")
    else:
        w('  <p class="wm-annonce__texte">⟨aucune pension de joueur '
          "n'existe encore. Quand il y en aura, chacune prendra un bloc "
          "ici : le nom, une phrase, et le lien vers son sujet.⟩</p>")
    w("</div>")
    return "\n".join(out)


# ── L'EN-TÊTE DE CHAQUE FICHIER ─────────────────────────────────────

EN_TETE = """<!-- ══════════════════════════════════════════════════════════════════
     {titre} — {sujet}
     Produit par `outils/listes.py`. NE PAS ÉDITER À LA MAIN :
     relancer `python3 outils/listes.py`.

     {source}

     ── À FAIRE AVANT DE COLLER ───────────────────────────────────

     Les passages entre ⟨chevrons⟩ sont de moi et attendent ton
     texte. Il y en a {combien}. Cherche « ⟨ » : il n'y en a nulle
     part ailleurs.
     ══════════════════════════════════════════════════════════════════ -->

"""


def ecrire(nom, titre, sujet, source, corps, modele=None):
    combien = corps.count("⟨")
    texte = EN_TETE.format(
        titre=titre, sujet=sujet, source=source, combien=combien)
    if modele is not None:
        texte += modele
    texte += corps + "\n"
    (SORTIE / f"{nom}.a-coller.html").write_text(texte, "utf-8")
    #  LA VERSION À COLLER EST SUR UNE SEULE LIGNE : l'éditeur de
    #  Forumactif change chaque retour du code en `<br>`.
    sur_une_ligne = " ".join(
        l.strip() for l in corps.splitlines() if l.strip()
    )
    (SORTIE / f"{nom}.a-coller.min.html").write_text(sur_une_ligne, "utf-8")
    print(f"  {nom:26} {len(sur_une_ligne):>6} caractères, "
          f"{combien} passage(s) à réécrire")


if __name__ == "__main__":
    print("listes :")
    ecrire(
        "liste-des-zones-rp", "LISTE DES ZONES RP", "t1032",
        "Les dix-sept zones, leurs paliers, leurs tranches de niveaux\n"
        "     et leurs descriptions viennent de `data/zones.json`, mot pour\n"
        "     mot. C'est le fichier qui sert déjà l'annexe de la région et\n"
        "     les en-têtes de zone : cette liste ne peut donc pas s'en\n"
        "     désaccorder.",
        zones())
    #  LE MODÈLE EST PRODUIT PAR LA MÊME FONCTION que les vraies
    #  entrées. Écrit à la main à côté, il aurait dérivé au premier
    #  changement de structure — et c'est exactement le bloc qu'on
    #  recopie en confiance, sans le relire.
    modele = """<!-- ── LE BLOC D'UNE PENSION DE JOUEUR ───────────────────────────────

     À RECOPIER dans la section « Les autres pensions », une fois par
     pension. Remplace les six valeurs en majuscules.

       · LE TYPE : une seule classe `wm-type--xxx`, et le même mot en
         `data-wm-type`. Les dix-huit clefs possibles :
         acier combat dragon eau electrik fee feu glace insecte normal
         poison plante psy roche sol spectre tenebres vol
         Les pensions de joueurs n'ont QU'UN type.

       · LES TAGS : garde « Pension », « Élevage », ou les deux.
         Retire la ligne de celui qui ne s'applique pas.

     TU PEUX AUSSI PASSER PAR `data/pensions.json` et relancer
     `python3 outils/listes.py` : il produit exactement ce bloc-ci.

{bloc}

     ─────────────────────────────────────────────────────────────── -->

""".format(bloc="\n".join(
        "     " + l.strip() for l in bloc_de_pension(MODELE).splitlines()))

    ecrire(
        "liste-des-pensions", "LISTE DES PENSIONS", "t1031",
        "La Pension d'Aulne est t1028. Les pensions de joueurs viennent\n"
        "     de `data/pensions.json`, vide pour l'instant : la section le\n"
        "     DIT plutôt que de montrer un exemple inventé, qui finirait\n"
        "     publié et que quelqu'un cliquerait.",
        pensions(), modele)
