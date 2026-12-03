#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/repertoire.py — écrire la page du répertoire des personnages
#
#  USAGE :  python3 outils/repertoire.py
#
#  « Il faudrait faire une page sur laquelle on a tous les personnages
#  validés avec quelques infos : leur avatar (en image) & leur avatar
#  (le faceclaim), leur nom, leur métier, leur groupe, leur caractère
#  en quelques mots, leur lieu de vie, leur âge, leur région d'origine,
#  le lien vers la fiche de liens et vers la présentation (ce serait
#  des cards, on en affiche 3 ou 4 par colonne). On pourrait filtrer
#  cette page. » — 10 novembre 2026.
#
#  ── LES CARTES SONT DANS LA PAGE, PAS CONSTRUITES PAR UN SCRIPT ────
#
#  C'est la différence avec le bloc d'accueil, et elle est décisive :
#  l'accueil REMPLACE un repli déjà lisible, alors qu'ici le contenu
#  de la page EST la liste. Sans JavaScript, une page qui dessine ses
#  cartes en script est une page blanche. Elles sont donc écrites ici,
#  une fois, et le script n'ajoute QUE la barre de filtres.
#
#  C'est aussi la règle de l'annexe 11 : un bouton n'a le droit de
#  cacher que ce qu'il peut remontrer. Une barre écrite dans la page
#  masquerait des personnages que rien ne pourrait plus rouvrir.
#
#  ── LA PAGE EMPRUNTE L'ENVELOPPE DES ANNEXES ──────────────────────
#
#  Même tête, même barre de retour, même fond de zone, même pied :
#  `annexes.py` les expose, et les recopier ici ferait un second
#  endroit à corriger. Elle n'emprunte PAS le sommaire — elle n'est
#  pas une annexe, et une barre latérale « Les annexes » y désignerait
#  quatorze pages dont celle-ci ne fait pas partie.
# ════════════════════════════════════════════════════════════════════

import hashlib
import html
import json
import pathlib
import sys
import unicodedata

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from annexes import BARRE, FEUILLES, METAS, PAGES, PIED, ARTWORK  # noqa: E402

R = pathlib.Path(__file__).resolve().parent.parent

#  LE DÉCOR. Une photo de zone et un pokémon, comme les annexes. La
#  plage du Grain de Sel est celle de « Par où commencer » : c'est la
#  zone où tout le monde arrive, et un répertoire d'habitants y est
#  chez lui. Évoli (133) pour le rendu — autant de formes que de
#  caractères, et aucune annexe ne l'utilise.
PHOTO = "plage-grain-de-sel"
RENDU = 133

#  L'adresse de la page, à reporter une fois créée sur le forum. Elle
#  sert au lien « Répertoire des personnages » des liens rapides et de
#  la barre latérale, qui sont aujourd'hui SANS adresse — une entrée
#  grise, qu'on voit arriver et sur laquelle on ne clique pas.
SORTIE = R / "pages/repertoire-des-personnages.html"

#  ── LES CINQ FAITS SONT PASSÉS DANS LE MODULE ──────────────────────
#
#  `FAITS` vivait ici, et son ordre portait une décision du 12
#  novembre : le métier était le surtitre, en capitales au-dessus du
#  nom, et c'est le FACECLAIM qui y est monté — « dans un répertoire de
#  RPG la question qui vient avant toutes les autres est : avec quel
#  avatar ? ». Le métier est redescendu parmi les cinq faits.
#
#  Cette décision est maintenant dans `faitsDuPersonnage`, dans
#  `src/navigateur/repertoire.ts`, avec le même ordre et les mêmes
#  intitulés — et son test la garde.


def e(s):
    """Le texte, échappé.

    `quote=True` PARCE QUE LA MÊME FONCTION SERT DANS LES ATTRIBUTS :
    un guillemet dans un nom de personnage fermerait `data-wm-cherche`
    et le reste de la carte deviendrait des attributs inventés.
    """
    return html.escape(str(s or ""), quote=True)


def sans_accent(s):
    """Pour le texte cherchable : « lumirande » doit trouver
    « Lumirandé », et personne ne tape les accents dans un champ.

    JUMEAU DE `sansAccent()` dans `src/navigateur/repertoire.ts`. Les
    deux doivent s'accorder : le module compare la saisie à CE qu'on
    écrit ici. Le harnais les met face à face sur les vrais noms.
    """
    return "".join(
        c for c in unicodedata.normalize("NFD", s.lower())
        if unicodedata.category(c) != "Mn"
    )


def adresse(u):
    """Une adresse, ou rien.

    MÊME RÈGLE QUE `adresse()` CÔTÉ NAVIGATEUR, et pour la même
    raison : cette page est collée sur le forum, et un `javascript:`
    dans un fichier de données serait du code exécuté au clic.
    """
    u = (u or "").strip()
    if u.startswith(("/", "./", "#")) or u.lower().startswith(("http://", "https://")):
        return u
    return ""


#  ── `carte()` EST PARTIE LE 1er DÉCEMBRE ─────────────────────────────
#
#  « Pourquoi quand j'ajoute un personnage dans "Valider un personnage"
#  dans la DB, le répertoire ne s'actualise pas ? »
#
#  Parce que les cartes venaient d'ici. Depuis la 0083, la fonction
#  publique `repertoire()` rend les personnages validés et
#  `module-repertoire` construit les cartes dans la page. Cet outil ne
#  sert plus qu'à l'ENVELOPPE et aux BOTTINS — la colonne de gauche, qui
#  liste aussi les faceclaims des personnages du jeu et les
#  réservations, et qui n'est donc pas dans `joueur`.
#
#  GARDER `carte()` « pour le contrôle de non-divergence » aurait été un
#  mensonge : les deux cartes DIFFÈRENT maintenant par décision. La
#  recherche par caractère est partie avec elle — « on s'en passe »,
#  1er décembre : la base ne porte pas le caractère, et la fiche de
#  présentation ne le donne qu'en prose longue, où chercher « têtue »
#  trouverait tout et n'importe quoi.
#
#  La carte vivante est dans `carteDuPersonnage`, dans
#  `src/adaptateurs/navigateur/module-repertoire.ts`, et c'est
#  `outils/repertoire.mjs` qui la mesure sur une vraie page.


GABARIT = """<!-- ═══════════════════════════════════════════════════════════════════
     Répertoire des personnages — à coller dans une page HTML.

     ÉCRITE PAR `outils/repertoire.py` depuis `data/repertoire.json`.
     Ne pas corriger ce fichier à la main : la correction serait perdue
     à la prochaine génération. Ajouter un personnage, c'est ajouter un
     objet dans le fichier de données, puis relancer l'outil.

     ── CRÉER LA PAGE SUR LE FORUM ─────────────────────────────────

     Modules > HTML & JAVASCRIPT > Gestion des pages HTML > Créer, en
     MODE AVANCÉ, et « Utiliser le header et le footer du forum » = NON :
     la page charge elle-même ses polices, sa feuille et son script,
     exactement comme les annexes.

     Créée le 12 novembre 2026 : /h16-repertoire-et-bottins. Son
     adresse est posée dans `data/navigation.json` (barre latérale) et
     `data/accueil.json` (liens rapides).

     LA BARRE DE FILTRES EST POSÉE PAR LE SCRIPT, et c'est voulu : sans
     JavaScript, tous les personnages restent affichés. Un bouton n'a le
     droit de cacher que ce qu'il peut remontrer. LES DEUX BOTTINS DE LA
     COLONNE DE GAUCHE, eux, sont écrits en dur : ce sont des listes à
     lire, pas des commandes.
     ═══════════════════════════════════════════════════════════════════ -->

<!DOCTYPE html>
<html lang="fr">
<head>
{tete}
</head>
<body>
<div id="modernbb">
{barre}

<div class="wm-annexe" style="--annexe-fond: url('{fond}'); --annexe-rendu: url('{rendu}')">

{bottins}

  <div class="wm-annexe__corps">
    <div class="wm-annexe__colonne wm-annexe__colonne--large">

      <p class="wm-annexe__surtitre">{surtitre}</p>
      <h1 class="wm-annexe__titre">{titre}</h1>
      <p class="wm-annexe__chapo">{intro}</p>

{contenu}

    </div>
  </div>
</div>

{pied}
</div>
<script src="{pages}/js/annexes.js"></script>
</body>
</html>
"""

#  `RIEN` EST PARTI AVEC LES CARTES, 1er décembre. Il disait « les
#  personnages validés s'écrivent dans data/repertoire.json », ce qui
#  n'est plus vrai : ils s'écrivent dans la base, par
#  `valider_le_personnage`. Et ce texte-là parlait au DÉVELOPPEUR, sur
#  une page que lisent les joueurs.
#
#  Ce que la grille porte maintenant est un mot pour le LECTEUR — « les
#  personnages se chargent… » —, remplacé par `direLEtat` dès que le
#  script sait où il en est : chargé, en panne, ou vraiment vide.


def empreinte(fragment):
    """Douze caractères qui changent quand le fragment change.

    ── POURQUOI PAS COMPARER LES DEUX HTML ───────────────────────────

    Le module compare ce que Pages sert à ce qui est dans la page, pour
    ne rien remplacer quand rien n'a bougé. Comparer les deux textes ne
    marche pas : le script a déjà travaillé la page — il a posé une
    barre d'onglets dans la colonne, masqué des sections, ajouté des
    attributs `aria` — donc son `outerHTML` ne ressemble plus à ce qui
    a été collé, et tout serait remplacé à chaque chargement.

    L'empreinte est calculée sur le fragment TEL QU'IL SORT D'ICI, et
    écrite dedans : des deux côtés on compare la même chose.
    """
    return hashlib.sha1(fragment.encode("utf-8")).hexdigest()[:12]


def bottins():
    """La coquille de la colonne de gauche. Le script la remplit.

    ── DEUX SOURCES, ET C'EST UNE DE TROP ────────────────────────────

    « les bottins prénoms, noms, avatars doivent se baser sur le
    répertoire des personnages correctement. Pas autre chose. »
    — 3 décembre.

    Cette fonction DÉDUISAIT les quatre listes de `data/repertoire.json`
    pendant que les cartes, depuis le 1er décembre, venaient de la base.
    Cet outil le disait lui-même à chaque passage — « 3 personnage(s)
    dans data/ ne servent plus qu'aux bottins » — et personne n'a
    entendu l'avertissement avant de le voir en ligne : la colonne
    annonçait trois prénoms pendant que la grille comptait deux
    personnages.

    LES RÈGLES N'ONT PAS CHANGÉ, ELLES ONT DÉMÉNAGÉ, dans
    `bottinsDepuis` (src/navigateur/repertoire.ts) : premier mot pour le
    prénom, le reste pour le nom, pas de nom de famille inventé à qui
    n'en a qu'un, et les métiers rangés par lieu. Elles sont maintenant
    tenues par des tests, ce qu'une génération en Python ne permettait
    pas.

    CE QUI RESTE ICI EST LE CADRE : l'enseigne, le rond, et le
    conteneur de sous-onglets que `poserLesBottins` remplit. Comme la
    grille, il porte un mot pour le lecteur plutôt que le vide, au cas
    où le script n'arriverait pas.
    """
    return "\n".join([
        '  <nav class="wm-annexe__sommaire wm-bottins" aria-label="Les bottins">',
        '    <div class="wm-annexe__entete">',
        '      <div class="wm-annexe__logo" aria-hidden="true"></div>',
        '      <p class="wm-annexe__enseigne">Les bottins</p>',
        "    </div>",
        '    <div class="wm-sous-onglets wm-bottins__onglets" data-wm-sous-onglets>',
        "    </div>",
        '    <p class="wm-bottin__etat" aria-live="polite">'
        "Les bottins se chargent\u2026</p>",
        "  </nav>",
    ])



def main(source=None, sortie=None):
    """Écrit la page.

    LES DEUX CHEMINS SONT DES ARGUMENTS pour que le harnais puisse
    monter la VRAIE page sur des données d'essai. Le fichier livré est
    vide tant que les personnages ne sont pas écrits, et un harnais
    qui n'éprouve qu'une page vide n'éprouve rien — mais réécrire le
    gabarit dans le harnais reviendrait à mesurer autre chose que ce
    qu'on colle.

        python3 outils/repertoire.py --donnees <json> --sortie <html>
    """
    source = source or (R / "data/repertoire.json")
    sortie = sortie or SORTIE
    #  Par défaut la page va dans `pages/` et son contenu dans
    #  `data/`, qui est le dossier servi par Pages.
    contenu_a_cote = sortie is not SORTIE
    d = json.loads(pathlib.Path(source).read_text(encoding="utf-8"))
    plaintes = []

    #  ── LES CARTES NE SONT PLUS ÉCRITES ICI, 1er décembre ──────────
    #
    #  « Pourquoi quand j'ajoute un personnage dans "Valider un
    #  personnage" dans la DB, le répertoire ne s'actualise pas ? »
    #
    #  Parce qu'elles venaient d'ici. La page se mettait bien à jour
    #  toute seule, mais depuis `repertoire-contenu.json` — un fichier
    #  du dépôt, qui ne change qu'avec un passage de cet outil et un
    #  push. La boucle était donc « un commit par validation », et
    #  c'est exactement ce qui avait été écarté le 30 novembre.
    #
    #  Depuis la 0083, la fonction publique `repertoire()` rend les
    #  personnages validés, et `module-repertoire` construit les cartes
    #  dans la page. Cet outil ne sert plus qu'à l'enveloppe et aux
    #  BOTTINS — la colonne de gauche, qui liste aussi les faceclaims
    #  des personnages du jeu et les réservations, et qui n'est donc
    #  pas dans `joueur`.
    #
    #  LA PAGE PART DONC AVEC UNE GRILLE VIDE. Décision du 1er
    #  décembre, et son coût est accepté : sans JavaScript, ou si
    #  Supabase ne répond pas, il n'y a pas de personnages à montrer.
    #  Ce que la grille porte alors est un MOT, pas le vide — c'est
    #  `direLEtat` qui le remplace, et la page collée en porte déjà un
    #  pour le cas où le script lui-même n'arrive pas.
    #
    #  ── ET LA VÉRIFICATION DES CLANS S'EN VA AVEC LES BOTTINS ──────
    #
    #  Elle lisait `data/repertoire.json` pour signaler un `groupe`
    #  inconnu. Plus personne ne lit cette liste depuis le 3 décembre :
    #  vérifier une donnée qu'on n'affiche plus, c'est se donner une
    #  assurance sur un risque qui n'existe pas, et rater celui qui
    #  reste. Le `groupe` vient maintenant de `joueur`, où une
    #  contrainte SQL l'enferme déjà dans les six natures (0022) — une
    #  garantie plus forte que ce test-ci ne l'a jamais été.

    #  LA GRILLE EST UNE LISTE, pas une suite de `div` : c'en est une,
    #  et un lecteur d'écran annonce alors « liste de douze éléments »
    #  avant de les parcourir.
    contenu = (
        '      <ul class="wm-repertoire__grille" data-wm-repertoire>'
        '<li class="wm-repertoire__etat" data-wm-repertoire-etat="charge"'
        ' aria-live="polite">Les personnages se chargent\u2026</li>'
        '\n      </ul>'
    )

    colonne = bottins()
    #  L'EMPREINTE VA DANS LA BALISE, après coup : la calculer sur le
    #  fragment déjà marqué serait circulaire.
    colonne = colonne.replace(
        '<nav class="wm-annexe__sommaire wm-bottins"',
        f'<nav data-wm-empreinte="{empreinte(colonne)}" class="wm-annexe__sommaire wm-bottins"',
        1,
    ) if colonne != "" else ""
    #  PAS D'EMPREINTE SUR LA GRILLE : elle servait à ne pas remplacer
    #  une grille identique, et plus rien ne la remplace. Les bottins
    #  gardent la leur, pour la même raison qu'avant.
    page = GABARIT.format(
        tete=(METAS + f"\n  <title>{e(d['titre'])} — Wild Mystery</title>\n"
              + FEUILLES).format(pages=PAGES),
        barre=BARRE,
        pied=PIED,
        pages=PAGES,
        surtitre=e(d.get("surtitre") or "Les personnages"),
        titre=e(d["titre"]),
        intro=e(d.get("intro") or ""),
        bottins=colonne,
        fond=f"{PAGES}/assets/zones/{PHOTO}.jpg",
        rendu=f"{ARTWORK}/{RENDU}.png",
        contenu=contenu,
    )

    #  MÊME GARDE QUE LES ANNEXES : l'éditeur de pages HTML de
    #  Forumactif décode les entités en enregistrant, et un
    #  `&lt;table&gt;` écrit dans un texte revient en VRAIE balise, qui
    #  avale tout ce qui suit. On ne contourne pas, on n'en écrit plus.
    if "&lt;" in page or "&gt;" in page:
        raise SystemExit(
            "le texte contient une entité `&lt;` ou `&gt;`. Forumactif la "
            "décode en vraie balise en enregistrant, et tout ce qui suit "
            "tombe dedans. Écrire le mot, pas la balise."
        )

    pathlib.Path(sortie).write_text(page, encoding="utf-8")

    #  ── LE MÊME CONTENU, SERVI PAR PAGES ──────────────────────────
    #
    #  « On pourrait avoir plusieurs personnes à valider par semaine. »
    #  Recoller la page à chaque validation ne tiendrait pas, alors le
    #  script va chercher ce fichier-ci au chargement et remplace ce
    #  qui a changé : un `git push` suffit, la page collée ne bouge
    #  plus.
    #
    #  CE N'EST PAS UNE SECONDE SOURCE. Les deux sortent du MÊME
    #  gabarit, dans la même fonction, au même instant : ce qui est
    #  collé est la photo du jour du collage, ce qui est servi est la
    #  version d'aujourd'hui. Sans script, ou sans réseau, on lit la
    #  photo — jamais une page blanche.
    #  IL SUIT LA PAGE, il ne vise pas `data/` en dur : le harnais
    #  génère une page d'essai dans son propre dossier, et un chemin
    #  écrit en dur lui ferait écraser le vrai fichier du dépôt à
    #  chaque passage — un outil de vérification qui abîme ce qu'il
    #  vérifie.
    ou = (pathlib.Path(sortie).parent if contenu_a_cote else R / "data")
    #  ── PLUS DE `grille` DANS CE FICHIER, 1er décembre ─────────────
    #
    #  Il en portait une, et c'est par elle que la page se mettait à
    #  jour sans être recollée. Mais une grille servie par Pages ne
    #  change qu'avec un passage de cet outil et un push : la boucle
    #  était « un commit par validation ».
    #
    #  Les cartes viennent de la base (0083). Ce fichier ne porte donc
    #  plus que les BOTTINS — qui, eux, ne sont pas dans `joueur` :
    #  ils listent aussi les faceclaims des personnages du jeu et les
    #  réservations.
    #
    #  `remplacerLeRepertoire` cherche les deux clés et saute celle qui
    #  manque : rien à changer de son côté.
    (ou / "repertoire-contenu.json").write_text(
        json.dumps({"bottins": colonne}, ensure_ascii=False),
        encoding="utf-8",
    )
    for p in plaintes:
        print(f"  ⚠ {p}")
    print(f"  {pathlib.Path(sortie).name} — {len(page)} caractères, grille vide")
    print("     cartes ET bottins viennent de la base (0083) ; la liste "
          f"`personnages` de data/ ({len(d['personnages'])}) n'est plus lue")
    #  LE MUR DE FORUMACTIF. L'éditeur s'arrête à 128 000 caractères et
    #  refuse EN SILENCE : on alerte à 120 000, comme le garde-fou 33.
    if len(page) > 120_000:
        print("     ⚠ on approche des 128 000 caractères de l'éditeur Forumactif")
    if len(page) > 128_000:
        raise SystemExit("la page dépasse la limite de Forumactif")


def depuis_la_ligne_de_commande(args):
    """`--donnees X --sortie Y`, ou rien."""
    def apres(drapeau):
        return args[args.index(drapeau) + 1] if drapeau in args else None
    return apres("--donnees"), apres("--sortie")


if __name__ == "__main__":
    main(*depuis_la_ligne_de_commande(sys.argv[1:]))
