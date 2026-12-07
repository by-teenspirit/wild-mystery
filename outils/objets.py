#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/objets.py
#
#  `data/objets.json` est la SOURCE UNIQUE du catalogue. Deux choses en
#  sont dérivées, et aucune des deux ne se tient à jour toute seule :
#
#    · le seed SQL de la table `objet`, que la boutique relit pour
#      facturer — c'est lui qui fait foi au moment de débiter ;
#    · le message du sujet de boutique, que les joueurs lisent.
#
#  LES DEUX DOIVENT DIRE LE MÊME PRIX. Sinon un joueur commande en
#  voyant 200 et se fait débiter 600, et on perd une soirée à chercher
#  qui a menti. Les dériver du même fichier rend la question impossible.
#
#  Même raison d'être que `outils/especes.py` et le garde-fou n° 9.
#
#  Usage :
#      python3 outils/objets.py --sql        > supabase/seeds/objets.sql
#      python3 outils/objets.py --forum      t977, la boutique générale
#      python3 outils/objets.py --ct         t72, la boutique spéciale
#      python3 outils/objets.py --verifier   (garde-fou)
# ════════════════════════════════════════════════════════════════════

import json
import pathlib
import re
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
CATALOGUE = RACINE / "data" / "objets.json"
MIGRATIONS = RACINE / "supabase" / "migrations"
SEED = RACINE / "supabase" / "seeds" / "objets.sql"

ORDRE_DES_FAMILLES = ["ball", "soin", "statut", "rappel", "evolution", "tenu"]

#  La base des identifiants d'objet-CT. La même constante est nommée
#  `OBJET_BASE` dans `outils/ct.py`, qui sème les lignes : les deux
#  doivent dire 992000, et le contrat des CT le vérifie en base.
#
#  ELLE DISAIT 991000 JUSQU'AU 3 DÉCEMBRE, et cette plage-là est celle
#  des fossiles : les cent CT écrasaient les onze fossiles entiers.
#  L'en-tête d'`outils/ct.py` porte les quatre plages, ensemble.
OBJET_CT = 992000

#  ── LES SPRITES DES OBJETS ──────────────────────────────────────────
#
#  « boutique : ajoute les sprites » — 4 décembre 2026.
#
#  LE DÉPÔT N'A AUCUNE IMAGE D'OBJET. `img/objets/` est vide, et
#  `data/objets.json` le sait : « img/objets/<slug>.png — le slug est
#  l'anglais de PokeAPI ». Les images n'ont jamais été fournies.
#
#  ON PREND DONC CELLES DE POKEAPI, à la même adresse et au MÊME COMMIT
#  que les sprites de pokémon déjà servis dans les sujets de la Ligue.
#  Épingler le commit n'est pas de la coquetterie : une branche se
#  déplace, et le jour où elle se déplace ce sont cent trente-quatre
#  images d'un message de forum qui cassent d'un coup.
#
#  LE SLUG EST DÉJÀ LE BON. C'est l'anglais de PokeAPI — `poke-ball`,
#  `kings-rock` — donc le nom du fichier. Rien à traduire, rien à
#  deviner : les trente-quatre ont été vérifiées en 200 le 4 décembre.
SPRITES = (
    "https://raw.githubusercontent.com/PokeAPI/sprites/"
    "bfb75391935310368065096fa08c51e8970bc43e/sprites/items"
)

#  UNE CT N'A PAS SON IMAGE À ELLE : PokeAPI range les machines par
#  TYPE (`tm-normal.png`, `tm-fire.png`). C'est mieux ainsi — la
#  pastille dit le type de la capacité d'un coup d'œil, ce qu'un
#  numéro ne fait pas.
TYPE_EN_ANGLAIS = {
    "normal": "normal", "combat": "fighting", "vol": "flying",
    "poison": "poison", "sol": "ground", "roche": "rock",
    "insecte": "bug", "spectre": "ghost", "acier": "steel",
    "feu": "fire", "eau": "water", "plante": "grass",
    "electrik": "electric", "psy": "psychic", "glace": "ice",
    "dragon": "dragon", "tenebres": "dark", "fee": "fairy",
}

TITRES = {
    "ball": "Les Balls",
    "soin": "Les soins",
    "statut": "Les soins de statut",
    "rappel": "Les rappels",
    "evolution": "Les pierres d'évolution",
    "tenu": "Les objets à tenir",
}


class CatalogueIncoherent(Exception):
    """Levée plutôt que d'écrire un fichier dérivé qu'on sait faux."""


def familles_du_schema() -> set[str]:
    """Les familles que la base ACCEPTE, lues dans les migrations.

    LA LEÇON DU 5 OCTOBRE. `0001` fixait cinq familles avant qu'un
    catalogue existe ; le catalogue en a inventé six, dont quatre que la
    contrainte refusait. Le seed était cohérent avec `objets.json`, le
    garde-fou disait « à jour », et l'insertion échouait quand même —
    parce que personne ne comparait les deux listes.

    On lit donc la DERNIÈRE contrainte écrite, pas une liste recopiée
    ici : recopier, c'est créer la troisième source qui divergera.
    """
    derniere: set[str] | None = None
    for chemin in sorted(MIGRATIONS.glob("*.sql")):
        texte = chemin.read_text(encoding="utf-8")
        #  On retire les commentaires : une migration explique souvent
        #  l'ancienne contrainte avant de poser la nouvelle.
        nu = re.sub(r"--[^\n]*", "", texte)
        #  `check (famille in (…))` ET PAS « famille in (…) » TOUT COURT.
        #
        #  Le 18 novembre, la 0051 a écrit `o.famille in ('ball', 'soin')`
        #  pour réduire le sac aux objets utiles en combat — et ce
        #  motif-là, trop large, a pris CETTE ligne pour la contrainte.
        #  Le garde-fou a alors annoncé que la base refusait quatre
        #  familles de son propre catalogue.
        #
        #  Une contrainte se reconnaît à son `check`. Chercher sans lui,
        #  c'était chercher une phrase au lieu d'une déclaration.
        for trouve in re.finditer(
            r"check\s*\(\s*famille\s+in\s*\(([^)]*)\)", nu, re.S
        ):
            derniere = set(re.findall(r"'([^']+)'", trouve.group(1)))
    if derniere is None:
        raise CatalogueIncoherent(
            "aucune contrainte « check (famille in (…)) » dans supabase/migrations/"
        )
    return derniere


def charger() -> list[dict]:
    #  DEUX LISTES, UNE SEULE TABLE. `objets` est la boutique ;
    #  `horsBoutique` est ce que la table `objet` doit connaître sans
    #  qu'on puisse l'acheter — les récompenses de médailles les
    #  versent dans un sac, et un `sac` référence un `objet`. Les
    #  séparer dans le fichier évite qu'un objet sans prix se retrouve
    #  dans le message du sujet de boutique avec un trou à la place.
    donnees = json.loads(CATALOGUE.read_text(encoding="utf-8"))
    objets = [dict(o, enBoutique=True) for o in donnees["objets"]]
    objets += [dict(o, enBoutique=False) for o in donnees.get("horsBoutique", [])]
    familles = set(donnees["familles"])

    #  Déclarées dans le catalogue ET acceptées par la base. Les deux,
    #  jamais l'une sans l'autre.
    du_schema = familles_du_schema()
    inconnues = familles - du_schema
    if inconnues:
        raise CatalogueIncoherent(
            "famille(s) que la base refuse : "
            + ", ".join(f"« {f} »" for f in sorted(inconnues))
            + " — la contrainte accepte "
            + ", ".join(sorted(du_schema))
        )

    vus_id: dict[int, str] = {}
    vus_slug: dict[str, int] = {}
    for o in objets:
        #  Un id en double, c'est une ligne de sac écrasée par une autre.
        #  Un slug en double, c'est deux objets qui partagent une image.
        if o["id"] in vus_id:
            raise CatalogueIncoherent(f"id {o['id']} en double ({vus_id[o['id']]} et {o['nom']})")
        if o["slug"] in vus_slug:
            raise CatalogueIncoherent(f"slug « {o['slug']} » en double")
        if o["famille"] not in familles:
            raise CatalogueIncoherent(f"{o['nom']} : famille « {o['famille']} » non déclarée")
        #  `prix` entre dans `quantite::int * prix` côté PostgreSQL, un
        #  entier 32 bits. Un prix absurde déborde avant d'être refusé.
        if o["enBoutique"]:
            if not isinstance(o["prix"], int) or not (0 < o["prix"] <= 1_000_000):
                raise CatalogueIncoherent(f"{o['nom']} : prix hors bornes ({o['prix']})")
        #  HORS BOUTIQUE, LE PRIX EST NUL ET LE RESTE. Un prix posé ici
        #  ne serait affiché nulle part et débiterait quand même le jour
        #  où quelqu'un mettrait l'objet en vente sans le relire.
        elif o["prix"] is not None or o["enVente"]:
            raise CatalogueIncoherent(
                f"{o['nom']} : hors boutique, donc prix nul et enVente faux")
        vus_id[o["id"]] = o["nom"]
        vus_slug[o["slug"]] = o["id"]
    return objets


def guillemets(texte: str) -> str:
    return "'" + texte.replace("'", "''") + "'"


def en_sql(objets: list[dict]) -> str:
    lignes = [
        "--  DÉRIVÉ DE data/objets.json — NE PAS MODIFIER À LA MAIN.",
        "--  Régénérer avec : python3 outils/objets.py --sql > supabase/seeds/objets.sql",
        "--",
        "--  `on conflict do update` et pas `insert` seul : ce fichier se",
        "--  rejoue à chaque déploiement, et un prix qui change doit",
        "--  s'appliquer sans vider la table — les sacs des joueurs",
        "--  référencent ces lignes.",
        "--",
        "--  `overriding system value` : `objet.id` est",
        "--  `generated always as identity`, et PostgreSQL refuse un id",
        "--  explicite sans ça — « cannot insert a non-DEFAULT value into",
        "--  column id ». Or les identifiants du catalogue ne sont pas",
        "--  négociables : ils sont écrits dans le message du sujet de",
        "--  boutique (`data-wm-objet`) et dans les lignes de registre",
        "--  déjà posées. C'est la base qui s'adapte, pas eux.",
        "--",
        "--  La séquence n'est PAS déplacée : voir la migration 0010.",
        "",
        "insert into objet (id, slug, nom, famille, prix, en_vente)",
        "overriding system value values",
    ]
    corps = [
        "  ({}, {}, {}, {}, {}, {})".format(
            o["id"],
            guillemets(o["slug"]),
            guillemets(o["nom"]),
            guillemets(o["famille"]),
            "null" if o["prix"] is None else o["prix"],
            "true" if o["enVente"] else "false",
        )
        for o in objets
    ]
    lignes.append(",\n".join(corps))
    lignes.append("on conflict (id) do update set")
    lignes.append("  slug = excluded.slug,")
    lignes.append("  nom = excluded.nom,")
    lignes.append("  famille = excluded.famille,")
    lignes.append("  prix = excluded.prix,")
    lignes.append("  en_vente = excluded.en_vente;")
    return "\n".join(lignes) + "\n"


def en_forum(tous: list[dict]) -> str:
    """Le premier message du sujet de boutique, en BBCode.

    LE CATALOGUE EST ÉCRIT EN DUR DEDANS, et c'est la planche 30 :
    « sans JavaScript, le message reste lisible et on commande à la
    main ». Le script ne fait qu'ajouter les compteurs et le panier
    par-dessus une liste qui existe déjà.

    Chaque ligne porte son identifiant dans un attribut que le script
    lit — pas dans le texte visible, qui doit rester un catalogue
    lisible par un humain.
    """
    #  LE MESSAGE NE MONTRE QUE CE QUI S'ACHÈTE. Un objet hors
    #  boutique n'a pas de prix : il laisserait un trou dans une ligne
    #  de catalogue, et il se commanderait pour zéro pokédollar.
    objets = [o for o in tous if o["enBoutique"]]

    #  EN HTML, ET PAS EN BBCODE INVENTÉ. Une balise `[wm-objet=…]` que
    #  Forumactif ne connaît pas s'afficherait telle quelle au milieu du
    #  catalogue. Le HTML passe dans les messages de ce forum — les
    #  sujets de service de la V1 en contiennent déjà (`<center><div
    #  class="bk1">` dans le marchand du refuge).
    #
    #  L'IDENTIFIANT EST DANS UN ATTRIBUT, PAS DANS LE TEXTE. Le texte
    #  doit rester un catalogue lisible par un humain qui n'a pas de
    #  JavaScript ; `data-wm-objet` est ce que le script lit.
    #  ── L'HABILLAGE DE LA MAISON, DEPUIS LE 4 DÉCEMBRE ──────────────
    #
    #  « Améliore aussi ce sujet. » Le message sortait en `<h2>` et
    #  `<p>` nus : une page de catalogue au milieu d'un forum dont tous
    #  les autres sujets de service portent le composant d'annonce. Le
    #  texte ne bouge pas d'un mot — seules les classes changent, et le
    #  titre prend son sous-titre comme les quinze autres.
    out = [
        '<div class="wm-boutique">',
        '<div class="wm-annonce wm-annonce--centre wm-annonce--sable">',
        '<h2 class="wm-annonce__titre">'
        '<span class="wm-annonce__soustitre">Le Marché de Rhode</span>'
        "La Boutique Générale</h2>",
        '<p class="wm-annonce__texte">Tout ce qui s\'achète à Rhode est ici. '
        "Les prix sont en Pokédollars.</p>",
        "</div>",
        #  « Commander » ET PAS « Valider » : c'est le mot que le bouton
        #  porte vraiment (`navigateur/boutique.ts`, `etatDuBouton`). Le
        #  message disait « Valider » depuis le 9 octobre — un libellé
        #  dans un mode d'emploi qui ne correspond pas au bouton, c'est
        #  un joueur qui cherche un bouton qui n'existe pas.
        '<div class="wm-annonce">',
        '<p class="wm-annonce__texte"><b>Pour commander :</b> cliquez sur les <b>+</b> '
        "pour remplir votre panier, puis sur <b>Commander</b>. Les <b>+</b> ne touchent "
        "pas à votre texte ; le bouton remplit la réponse rapide — "
        "<b>rien ne part sans vous</b>, vous pouvez ajouter un mot avant d'envoyer.</p>",
        '<p class="wm-annonce__texte">Sans JavaScript, la liste reste lisible : '
        "recopiez ce que vous voulez dans votre réponse, le staff s'en occupera.</p>",
        "</div>",
    ]
    for famille in ORDRE_DES_FAMILLES:
        dedans = [o for o in objets if o["famille"] == famille and o["enVente"]]
        if not dedans:
            continue
        out.append(f'<h3 class="wm-boutique__famille">{TITRES[famille]}</h3>')
        out.append('<ul class="wm-boutique__liste">')
        for o in dedans:
            #  L'IMAGE EST DÉCORATIVE, donc `alt=""` : le nom de l'objet
            #  est juste à côté, en texte. Un `alt="Poké Ball"` ferait
            #  lire le nom deux fois à un lecteur d'écran.
            #
            #  `loading="lazy"` parce qu'il y a cent trente-quatre
            #  images dans ce message, et que presque personne ne
            #  descend jusqu'à la CT099.
            out.append(
                f'<li data-wm-objet="{o["id"]}">'
                f'<img class="wm-boutique__sprite" src="{SPRITES}/{o["slug"]}.png" '
                f'alt="" loading="lazy" />'
                f'<span class="wm-boutique__nom">{o["nom"]}</span> '
                f'<span class="wm-boutique__prix">{o["prix"]} ₽</span></li>'
            )
        out.append("</ul>")
    #  ── LES CT ONT DÉMÉNAGÉ, 7 DÉCEMBRE ─────────────────────────────
    #
    #  « la boutique est trop longue. on va mettre les CT dans la
    #  boutique spéciale. » Mesuré : avec elles, le message faisait
    #  63 761 caractères sur les 65 535 que Forumactif accepte — 1 774
    #  de marge, c'est-à-dire plus de place pour un seul objet. Sans
    #  elles il retombe sous les trente mille, et le catalogue peut
    #  grossir.
    #
    #  ELLES PARTENT DANS UN SUJET À ELLES, et c'est ce qui rend la
    #  chose possible : le module lit UN bloc `.wm-boutique`, donc deux
    #  rayons dans un même sujet voudraient dire deux paniers. Dans
    #  DEUX sujets, chacun a le sien, et c'est juste.
    out.append(
        '<div class="wm-annonce wm-annonce--centre">'
        '<h2 class="wm-annonce__titre">Les CT</h2>'
        '<p class="wm-annonce__texte">Les cent capacités techniques ont leur '
        "propre comptoir — elles sont trop nombreuses pour tenir ici.</p>"
        '<p class="wm-annonce__action">'
        f'<a class="wm-btn" href="{SUJET_DES_CT}">La boutique spéciale</a></p>'
        "</div>",
    )
    out.append(
        '<p class="wm-boutique__pied"><i>Les prix sont relus par le serveur au moment '
        "de facturer : ce qui est écrit ici est indicatif, c'est la base qui fait "
        "foi.</i></p>",
    )
    out.append("</div>")
    return "\n".join(out) + "\n"


#  L'adresse du sujet des CT, citée depuis la boutique générale.
SUJET_DES_CT = "https://mysteryinrhode.forumactif.com/t72-boutique-speciale"
SUJET_DE_LA_BOUTIQUE = "https://mysteryinrhode.forumactif.com/t977-boutique-de-rhode"


def message_des_ct() -> str:
    """Le premier message de t72, la boutique spéciale.

    POURQUOI UN SUJET À PART, depuis le 7 décembre : « la boutique est
    trop longue. on va mettre les CT dans la boutique spéciale. » Avec
    les cent CT, le message de t977 faisait 63 761 caractères sur les
    65 535 que Forumactif accepte — il ne restait de la place pour
    aucun objet de plus.

    ET DEUX SUJETS, C'EST DEUX PANIERS. Le module lit UN bloc
    `.wm-boutique` : deux rayons dans un même message auraient partagé
    un panier, un bouton et un total. Séparés, chacun a les siens, et
    la commande d'une CT ne traîne pas une Poké Ball avec elle.
    """
    out = [
        '<div class="wm-boutique">',
        '<div class="wm-annonce wm-annonce--centre wm-annonce--sable">',
        '<h2 class="wm-annonce__titre">'
        '<span class="wm-annonce__soustitre">Le Marché de Rhode</span>'
        "La Boutique Spéciale</h2>",
        '<p class="wm-annonce__texte">Les cent capacités techniques de Rhode. '
        "Les prix sont en Pokédollars.</p>",
        "</div>",
        '<div class="wm-annonce">',
        '<p class="wm-annonce__texte"><b>Pour commander :</b> cliquez sur les <b>+</b> '
        "pour remplir votre panier, puis sur <b>Commander</b>. Les <b>+</b> ne touchent "
        "pas à votre texte ; le bouton remplit la réponse rapide — "
        "<b>rien ne part sans vous</b>, vous pouvez ajouter un mot avant d'envoyer.</p>",
        '<p class="wm-annonce__texte">Le reste du catalogue — balls, soins, pierres, '
        f'baies — est à la <a href="{SUJET_DE_LA_BOUTIQUE}">boutique générale</a>.</p>',
        "</div>",
    ]
    out.extend(rayon_des_ct())
    out.append(
        '<p class="wm-boutique__pied"><i>Les prix sont relus par le serveur au moment '
        "de facturer : ce qui est écrit ici est indicatif, c'est la base qui fait "
        "foi.</i></p>",
    )
    out.append("</div>")
    return "\n".join(out) + "\n"


def rayon_des_ct():
    """Les cent CT, en cases de catalogue.

    LES IDENTIFIANTS VIENNENT DE `data/ct.json`, par la même règle que
    le reste du catalogue : 992000 + le numéro, et `outils/ct.py` sème
    les mêmes. Deux calculs du même identifiant, c'est déjà un de trop —
    celui-ci est le seul endroit où il se recalcule, et la constante est
    nommée des deux côtés.
    """
    fichier = RACINE / "data" / "ct.json"
    if not fichier.exists():
        return []
    cartes = json.loads(fichier.read_text(encoding="utf-8"))["ct"]
    out = [
        '<h3 class="wm-boutique__famille">Les CT</h3>',
        "<p>Une CT enseigne une capacité à un Pokémon qui sait l'apprendre, "
        "et elle se consomme. Toutes les espèces n'apprennent pas tout : "
        "votre carnet vous dit lesquelles passent sur lequel de vos Pokémon.</p>",
        '<ul class="wm-boutique__liste">',
    ]
    for c in cartes:
        #  LE MOT « inerte » EST ÉCRIT, et c'est volontaire. Trente et
        #  une de ces machines enseignent une capacité que le combat de
        #  Rhode ne sait pas encore résoudre. Les vendre sans le dire
        #  serait vendre un bouton qui n'agit pas ; le dire, c'est
        #  vendre une capacité qui agira.
        note = (
            ""
            if c["estOffensive"]
            else '<span class="wm-boutique__inerte">sans effet en combat '
            "pour l'instant</span>"
        )
        #  ── CE QUE LA FICHE DIT MAINTENANT, 4 DÉCEMBRE ──────────────
        #
        #  « mettre la description des CT ». La ligne disait
        #  « CT00 — Ultimapoing  10000 ₽ » et rien d'autre : on
        #  achetait un nom. `data/ct.json` porte depuis toujours le
        #  type, la catégorie, la puissance, la précision, les PP et
        #  l'effet — tout était là, rien n'était montré.
        #
        #  LES CHIFFRES AVANT L'EFFET, parce que c'est sur eux qu'on
        #  compare deux CT, et l'effet se lit une fois.
        #
        #  UNE CAPACITÉ DE STATUT N'A NI PUISSANCE NI, SOUVENT,
        #  PRÉCISION. On n'écrit pas « puissance — » : une case vide
        #  dans une fiche se lit comme une donnée manquante, alors que
        #  c'est une donnée qui n'existe pas.
        chiffres = [f'<span class="wm-boutique__cat">{c["categorie"]}</span>']
        if c.get("puissance"):
            chiffres.append(f'puissance {c["puissance"]}')
        if c.get("precision"):
            chiffres.append(f'précision {c["precision"]}')
        if c.get("pp"):
            chiffres.append(f'{c["pp"]} PP')
        #  LA PASTILLE DE CT EST DESSINÉE PAR LA FEUILLE, pas par une
        #  balise `<img>`, et c'est une question de place : cent
        #  adresses de 110 caractères font ONZE MILLE CARACTÈRES dans
        #  un message qui en tolère 65 535. Les CT n'ont que DIX-HUIT
        #  images distinctes — une par type — donc dix-huit règles dans
        #  `09-boutique.css` et zéro adresse ici.
        #
        #  Les trente-quatre objets, eux, gardent leur `<img>` : trente
        #  -quatre images distinctes, ça ne se factorise pas, et le lien
        #  reste visible dans la source du message.
        out.append(
            f'<li data-wm-objet="{OBJET_CT + c["numero"]}">'
            f'<span class="wm-boutique__sprite wm-boutique__sprite--ct" '
            f'data-wm-type="{c["type"]}"></span>'
            f'<span class="wm-boutique__nom">CT{c["numero"]:02d} — {c["nom"]}</span> '
            f'<span class="wm-boutique__prix">{c["prix"]} ₽</span>'
            f'<span class="wm-boutique__fiche">'
            f'<span class="wm-type" data-wm-type="{c["type"]}">{c["type"]}</span> '
            + " · ".join(chiffres)
            + f'<br />{c["effet"]}{note}</span></li>'
        )
    out.append("</ul>")
    return out


def main() -> int:
    try:
        objets = charger()
    except CatalogueIncoherent as e:
        print(f"data/objets.json : {e}", file=sys.stderr)
        return 1

    if "--sql" in sys.argv:
        print(en_sql(objets), end="")
    elif "--forum" in sys.argv:
        print(en_forum(objets), end="")
    elif "--ct" in sys.argv:
        print(message_des_ct(), end="")
    elif "--verifier" in sys.argv:
        if not SEED.exists():
            print(f"{SEED} manque — lance « python3 outils/objets.py --sql > {SEED} »", file=sys.stderr)
            return 1
        if SEED.read_text(encoding="utf-8") != en_sql(objets):
            print(
                "supabase/seeds/objets.sql ne correspond pas à data/objets.json — "
                "régénère-le",
                file=sys.stderr,
            )
            return 1
        print(f"   objets : {len(objets)} au catalogue, seed à jour")
    else:
        print(__doc__ or "voir l'en-tête du fichier", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
