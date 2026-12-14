#!/bin/bash
#  ════════════════════════════════════════════════════════════════════
#   Les ajouts au CI, en une passe.
#
#   POURQUOI UN SCRIPT ET PAS UN FICHIER : `.github/workflows/ci.yml`
#   est protégé en écriture depuis l'extérieur, et c'est bien ainsi.
#   Celui-ci fait deux insertions, dit ce qu'il a fait, et refuse de
#   travailler deux fois.
#
#   IL REMPLACE `ajouter-carte-bouton-au-ci.sh`, qui ne faisait que la
#   première. Lancer les deux ne casse rien — chacun vérifie avant
#   d'écrire — mais celui-ci suffit.
#
#   1 · LES HARNAIS QUE LE CI NE LANCE PAS
#
#      Le garde-fou n° 22 refuse un harnais que le CI ne lance pas :
#      « un harnais qu'on lance à la main ne garde rien ». Cinq y
#      manquent : le bouton de la Trainer Card — celui qui a attrapé le
#      défaut du 1er décembre, le module appelé avant que SCEditor soit
#      monté —, le panneau du staff, le signalement, la validation, et
#      la passation du carnet au formulaire du forum.
#
#   2 · LES SEEDS, AVANT LES TESTS DE CONTRAT
#
#      Le CI monte les 90 migrations et s'arrête là : les tables du
#      CATALOGUE arrivent vides. Les contrats s'en accommodaient en
#      fabriquant leur propre décor, jusqu'aux CT — dont l'aptitude EST
#      une donnée semée (20 729 couples espèce/CT), et qu'aucun décor
#      de test ne peut inventer sans mentir.
#
#      En prime, ça éprouve les seeds eux-mêmes : un `objets.sql` qui
#      ne passe plus casse ici, pas le jour du déploiement.
#  ════════════════════════════════════════════════════════════════════
set -euo pipefail
cd "$(dirname "$0")"
F=.github/workflows/ci.yml
[ -f "$F" ] || { echo "Lance-moi depuis la racine de wild-mystery."; exit 1; }

python3 - <<'PY'
import pathlib
from datetime import date as _date

f = pathlib.Path(".github/workflows/ci.yml")
s = f.read_text()
fait = []

#  ── 1 · les harnais qui manquent au CI ─────────────────────────────
#
#  CHACUN EST POSÉ APRÈS « La carte dresseur », et dans l'ordre : le CI
#  lance ses harnais à la suite, et l'ordre entre eux n'a pas
#  d'importance — aucun ne dépend d'un autre.
MANQUANTS = [
    (
        "carte-bouton",
        "Le bouton de la Trainer Card",
        "C'est lui qui a attrapé le défaut du bouton : le module était\n"
        "      #  appelé avant que SCEditor soit monté, donc il ne posait rien\n"
        "      #  et personne ne repassait.",
    ),
    (
        "panneau-staff",
        "Le panneau du staff",
        "Les permissions du staff se mesurent dans un vrai navigateur :\n"
        "      #  ce qu'un membre ordinaire ne doit pas voir ne se prouve pas\n"
        "      #  autrement.",
    ),
    (
        "signalement",
        "Signaler sa présentation",
        "Le bouton n'apparaît que sur SA fiche, et il remplit l'éditeur\n"
        "      #  de Forumactif — pas le textarea masqué sous lui.",
    ),
    (
        "porte",
        "La connexion et le règlement",
        "Les trois premières pages qu'on voit du forum. Tout ce qu'on y\n"
        "      #  répare est une POSITION — le champ à 199 px, l'œil du mot de\n"
        "      #  passe tombé sous son champ, le bouton social flottant à\n"
        "      #  464 px du bord — et une position ne se vérifie qu'avec un\n"
        "      #  moteur.",
    ),
    (
        "arbre",
        "L arbre des paliers",
        "Les six branches et la montée de palier. Un arbre qui se déplie\n      #  dans la page, avec des choix ouverts : ce qui se mesure est\n      #  qu'un palier atteint ouvre les bons, et eux seuls.",
    ),
    (
        "balises",
        "Les balises du message",
        "La codebox, la citation, le spoiler, le hide et le code. Cinq\n      #  balises que ModernBB rend à sa façon et qu'on rhabille :\n      #  rien de tout ça ne se vérifie sans navigateur.",
    ),
    (
        "champions",
        "Les champions d arene",
        "Les badges sont nos propres dessins, pas ceux du jeu. Ce harnais\n      #  mesure leur place dans la fiche et dans la liste.",
    ),
    (
        "chrono",
        "La chronologie",
        "Les dates se lisent dans l'ordre et au bon fuseau. Un décalage\n      #  d'un jour ne se voit que dans une page rendue.",
    ),
    (
        "defis",
        "Les defis",
        "L'état d'un défi et ce qu'il ouvre. Trois états, et le passage\n      #  de l'un à l'autre.",
    ),
    (
        "listes",
        "Les listes",
        "Les listes à puces et numérotées dans un message, que ModernBB\n      #  réécrit. « Je veux pas de tableau, que du flexbox » : c'est\n      #  ici que ça se vérifie.",
    ),
    (
        "moderation",
        "Les outils de moderation",
        "Le panneau de modération, qui est l'un des templates changés\n      #  depuis 2019 — donc celui dont le DOM nous surprend le plus.",
    ),
    (
        "qui-est-en-ligne",
        "Qui est en ligne",
        "Le bloc des présents, et les couleurs de groupe. Elles viennent\n      #  du forum et non du code : une couleur qui se perd ne se voit\n      #  qu'à l'écran.",
    ),
    (
        "sommaire",
        "Le sommaire",
        "L'ordre des annexes et leurs liens. Quatorze pages dont l'ordre\n      #  est une décision, pas un hasard.",
    ),
    (
        "statistiques",
        "Les statistiques",
        "Les compteurs du forum et leur mise en forme. Des nombres qui\n      #  changent de largeur font sauter la ligne.",
    ),
    (
        "theme",
        "Le theme sombre",
        "La bascule claire/sombre. `outils/contraste.mjs` mesure le\n      #  contraste des pages entières ; celui-ci mesure que la\n      #  bascule elle-même fonctionne, ce qui n'est pas la même chose.",
    ),
    (
        "attente",
        "Le compte a rebours de la releve",
        "« Un compteur de quand va passer la prochaine relève, mais\n"
        "      #  seulement quand on vient de poster un message qui attend une\n"
        "      #  réaction. » Le calcul et le choix du message se testent sans\n"
        "      #  navigateur ; ce qui ne se teste pas ailleurs, c'est que ce\n"
        "      #  module lit des marqueurs qu'un AUTRE module a masqués juste\n"
        "      #  avant. Posé dans le mauvais ordre, il ne trouve rien et ne\n"
        "      #  lève pas — il ne pose simplement jamais la ligne. Et une\n"
        "      #  ligne qui bat chaque seconde ne se mesure qu'avec une\n"
        "      #  horloge et un moteur.",
    ),
    (
        "fossiles",
        "La planche des fossiles",
        "« Si elle a l'un des fossiles, ça l'affiche en couleur avec un\n"
        "      #  petit x1, si elle ne l'a pas, x0 en gris » : une demande qui\n"
        "      #  ne se mesure que sur une page servie, avec la feuille. Et la\n"
        "      #  marge basse que `.content p` donne à tout paragraphe d'un\n"
        "      #  message gonflait les cases sans qu'aucun test de chaîne le\n"
        "      #  voie.",
    ),
    (
        "retour-du-labo",
        "La carte du retour du laboratoire",
        "« Affiche le pokémon en question, fais une card comme\n"
        "      #  d'habitude » (14 décembre) : un sprite dont la boîte doit\n"
        "      #  tenir contre le `height: auto` de ModernBB, un cadre dont le\n"
        "      #  fond doit se distinguer d'un encadré sans variante, et une\n"
        "      #  infobulle qui s'ouvre au survol ET au clavier. Rien de tout\n"
        "      #  ça ne se mesure sans page servie — et c'est ce harnais qui a\n"
        "      #  trouvé la bulle illisible dans la revue du sujet.",
    ),
    (
        "validation",
        "Valider une présentation",
        "Le code de validation, le dé chromatique et ce que le staff\n"
        "      #  voit : trois choses qui vivent dans la page.",
    ),
    (
        "passation",
        "Le texte du carnet, posé dans le forum",
        "« Ça le colle dans le bloc de réponse rapide. » Le texte ne se\n"
        "      #  pose que dans la page qui l'attend, et il n'écrase jamais ce\n"
        "      #  qui est déjà écrit.",
    ),
    #  ── LES DEUX DU 3 DÉCEMBRE ─────────────────────────────────────
    #
    #  Le garde-fou n° 22 ne les réclame pas : il ne compte que les
    #  harnais déclarés par un « COUVERT PAR » dans un adaptateur, et
    #  ceux-ci couvrent des FEUILLES. La règle qu'il énonce vaut quand
    #  même — « un harnais qui ne tourne pas ne garde rien ».
    (
        "recherche",
        "Les quatre écrans de recherche",
        "Il monte la liste marquée `.search` ET une liste de forum\n"
        "      #  ordinaire côte à côte : chaque correction est vérifiée d'un\n"
        "      #  côté et son absence de l'autre.",
    ),
    (
        "petites-pieces",
        "Les quatre petites pièces",
        "L'infobulle de profil est posée par un observateur dans une\n"
        "      #  bulle que Forumactif insère après coup : il faut un vrai\n"
        "      #  moteur, un vrai nœud inséré, et un tour de boucle avant de\n"
        "      #  mesurer.",
    ),
    (
        "pre-liens",
        "Les pré-liens",
        "« Ce bloc ne doit pas être plus haut que l'image. La description\n"
        "      #  est en overflow auto. » Une contrainte de mise en page qu'aucun\n"
        "      #  test de chaîne ne peut tenir : il faut un moteur qui résolve le\n"
        "      #  couple flex / overflow et mesure une boîte.",
    ),
    (
        "faq",
        "La page d'aide",
        "La feuille lit l'état de l'accordéon dans un attribut `style`\n"
        "      #  en ligne, par `:has(+ …)`. Aucun test de chaîne ne peut tenir\n"
        "      #  ça : il faut un moteur qui résolve `:has` et rende une\n"
        "      #  rotation.",
    ),
    (
        "pension",
        "Le tableau des pensionnaires",
        "Il vit dans un MESSAGE, donc sous\n"
        "      #  `#modernbb .postbody .content p { margin: 0 0 16px }` — un id,\n"
        "      #  deux classes et un type, qui bat toute règle de composant. Il y\n"
        "      #  a SIX paragraphes par ligne : sans ce harnais, une ligne ferait\n"
        "      #  trois fois sa hauteur et personne ne le verrait. C'est le\n"
        "      #  sixième passage du même piège.",
    ),
    (
        "pliable",
        "La FAQ qui se replie",
        "`wm-pliable` n'a pas une ligne de JavaScript — c'est le\n"
        "      #  `<details>` natif, habillé — donc tout ce qu'il y a à garder\n"
        "      #  est dans la feuille : un pli fermé qui ne montre rien, un\n"
        "      #  chevron qui tourne, et surtout le premier paragraphe d'une\n"
        "      #  réponse qui ne décolle pas de sa question. Ce dernier est le\n"
        "      #  CINQUIÈME passage de `#modernbb .postbody .content p`.",
    ),
    (
        "previsualisation",
        "La prévisualisation et la revue",
        "Ce qu'on habille là n'est pas à nous : Forumactif sert la\n"
        "      #  prévisualisation et la revue depuis deux gabarits qu'on ne\n"
        "      #  modifie pas. Le seul contrôle honnête est de monter le\n"
        "      #  balisage relevé, avec les règles de ModernBB par-dessus, et\n"
        "      #  de mesurer.",
    ),
    (
        "citations",
        "La citation, le code, le spoiler et le caché",
        "Écrit le 8 décembre et jamais enregistré comme tâche : il ne\n"
        "      #  tournait que quand je le lançais à la main, c'est-à-dire\n"
        "      #  nulle part. Douze mesures sur le DOM exact de Forumactif —\n"
        "      #  les quatre blocs sont des cartes, aucune n'a de filet à\n"
        "      #  gauche, seul le code est en mono.",
    ),
    (
        "demandes",
        "Le panier des fossiles",
        "Même oubli, même jour. Dix-neuf mesures sur la liste repliée\n"
        "      #  des demandes : les familles alignées, une famille qui ne se\n"
        "      #  reprend pas plus loin, la plus longue description qui\n"
        "      #  s'ouvre.",
    ),
    (
        "fiche-de-liens",
        "La fiche de liens en blocs",
        "Le dernier des dix, repéré le 9 décembre quand le garde-fou a\n"
        "      #  refusé le déploiement : la fiche est une suite de blocs dont\n"
        "      #  la largeur se décide à l'exécution, et une famille qui glisse\n"
        "      #  de six pixels désaligne toute la colonne. Rien d'autre que la\n"
        "      #  mesure ne l'attrape.",
    ),
]

#  LA DATE EST CELLE DU JOUR OÙ LE SCRIPT TOURNE. Elle était écrite en
#  dur — « le 1er décembre » — et chaque harnais ajouté depuis portait
#  cette date-là dans le CI. Un commentaire qui ment sur sa propre date
#  est pire qu'un commentaire absent : on s'en sert pour dater une
#  régression.
MOIS = [
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
]
_a = _date.today()
LE_JOUR = f"{'1er' if _a.day == 1 else _a.day} {MOIS[_a.month - 1]} {_a.year}"

ancre = """      - name: La carte dresseur
        run: deno task tcard
"""
assert s.count(ancre) == 1, "ancre « La carte dresseur » introuvable ou en double"
ajouts = ""
for tache, nom, pourquoi in MANQUANTS:
    if f"deno task {tache}" in s:
        print(f"   {tache} : déjà là")
        continue
    ajouts += f"""
      #  Ajouté le {LE_JOUR}.
      #  {pourquoi}
      - name: {nom}
        run: deno task {tache}
"""
    fait.append(f"le harnais « {tache} »")
if ajouts:
    s = s.replace(ancre, ancre + ajouts)

#  ── 2 · les seeds avant les contrats ────────────────────────────────
if "outils/semer.sh" in s:
    print("   les seeds : déjà là")
else:
    ancre = """          for m in supabase/migrations/*.sql; do
            echo "── $m"
            psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$m"
          done
"""
    assert s.count(ancre) == 1, "ancre « Monter les migrations » introuvable ou en double"
    s = s.replace(ancre, ancre + """      - name: Semer le catalogue
        if: matrix.cible == 'postgres'
        run: |
          # Les migrations montent le SCHÉMA ; les seeds posent le
          # CATALOGUE. Les contrats des CT en ont besoin : l'aptitude
          # d'une espèce à une machine est une donnée semée, et aucun
          # décor de test ne peut l'inventer sans mentir.
          bash outils/semer.sh
""")
    fait.append("les seeds avant les tests de contrat")

#  ── 2 bis · les seeds avant les garanties pgTAP ─────────────────────
#
#  Le même manque, dans l'autre travail. « Garanties SQL » montait les
#  migrations et mesurait sur un catalogue VIDE : `valider_le_personnage`
#  levait `STARTER_INCONNU`, la transaction tombait, et cent quarante
#  cas ne tournaient pas du tout — « planned 445 tests but ran 297 ».
#
#  Et on ne peut pas recopier ces données à la main dans la suite :
#  « Bulbizarre connaît deux capacités au niveau 5 et quatre au niveau
#  60 » n'a de valeur que mesuré sur l'apprentissage réel.
if "SEMER_PGTAP" in s:
    print("   les seeds des garanties : déjà là")
else:
    ancre = """      - name: Monter les migrations
        run: |
          for m in supabase/migrations/*.sql; do
            echo "── $m"
            psql "$PGURL" -v ON_ERROR_STOP=1 -f "$m"
          done
"""
    assert s.count(ancre) == 1, "ancre « Monter les migrations » (pgTAP) introuvable"
    s = s.replace(ancre, ancre + """
      #  SEMER_PGTAP — les migrations montent le SCHÉMA, les seeds posent
      #  le CATALOGUE. `semer.sh` lit DATABASE_URL, ce travail n'a que
      #  PGURL.
      - name: Semer le catalogue
        env:
          DATABASE_URL: ${{ env.PGURL }}
        run: bash outils/semer.sh
""")
    fait.append("les seeds avant les garanties pgTAP")

#  ── 2 ter · L'ESSAI À BLANC DU CONTRASTE VISE UNE PAGE QUI EXISTE ───
#
#  Il casse une page exprès et exige que le harnais crie. Il visait
#  `pages/annexe-03-reglement.html`, QUI N'EXISTE PLUS — les annexes ont
#  perdu leur numéro quand elles sont devenues des documents entiers, le
#  1er novembre. Le harnais sortait donc en erreur « fichier
#  introuvable », ce qui compte comme un cri : l'essai à blanc passait
#  en vert sans avoir rien cassé ni rien mesuré.
#
#  C'est exactement le défaut que cet essai-là surveille chez les
#  autres. Il l'avait lui-même.
if "pages/annexe-03-reglement.html" in s:
    s = s.replace("pages/annexe-03-reglement.html", "pages/annexe-reglement.html")
    fait.append("l'essai à blanc du contraste vise une page qui existe")
else:
    print("   l'essai à blanc du contraste : déjà corrigé")

#  ── 2 quater · PILLOW POUR LE GARDE-FOU ─────────────────────────────
#
#  `outils/logo-annexes.py --verifier` est le SEUL contrôle de la
#  boucle des dérivés qui ait besoin de Pillow, et le coureur ne l'a
#  pas. L'import levait, le code valait 1, et le garde-fou rapportait
#  « un fichier dérivé a été modifié à la main » — sur un fichier que
#  personne n'avait touché. Deux jours de soupçon.
#
#  Le contrôle vaut la peine : il attrape le jour où la bannière change
#  et où le rond de 84 px reste celui d'avant, ce qui ne se voit sur
#  aucun écran. Donc on installe ce qu'il lui faut, plutôt que de le
#  laisser refuser pour rien.
if "PILLOW_GARDE_FOU" in s:
    print("   Pillow pour le garde-fou : déjà là")
else:
    ancre = """      - name: Garde-fou
        run: bash outils/garde-fou.sh
"""
    assert s.count(ancre) == 1, "ancre « Garde-fou » introuvable"
    s = s.replace(ancre, """      #  PILLOW_GARDE_FOU — pour `logo-annexes.py --verifier`, le seul
      #  contrôle de dérivé qui ne tienne pas dans la bibliothèque
      #  standard.
      - name: Pillow pour le garde-fou
        run: python3 -m pip install --quiet --break-system-packages pillow

""" + ancre)
    fait.append("Pillow avant le garde-fou")

#  ── 3 · LE CONTRAT DE LA FOUILLE DOIT AVOIR TOURNÉ ─────────────────
#
#  Le CI exige de VOIR chaque suite de contrat tourner : « un test qui
#  se saute en silence laisserait croire à une couverture qu'on n'a
#  pas ». La fouille est la dernière arrivée, et elle a la meilleure
#  raison d'y être — son défaut a tenu parce que personne ne le voyait.
if 'grep -q "fouille · "' in s:
    print("   le contrat de la fouille : déjà là")
else:
    ancre = '          grep -q "carnet réel · " /tmp/contrat.txt\n'
    assert s.count(ancre) == 1, "ancre « carnet réel » introuvable ou en double"
    s = s.replace(
        ancre,
        ancre + """          # La fouille, ajoutée le 3 décembre. « La fouille ne fonctionne
          # pas » : elle fonctionnait, elle ne disait rien, et ça a tenu
          # parce qu'une fouille sur cinq est bredouille — « muet » et
          # « cassé » se ressemblent beaucoup. Ses douze cas éprouvent les
          # deux contraintes croisées de `fouille`, les quatre jointures de
          # `fouilles_a_poster`, le compteur d'essais qui FAIT crier la
          # tâche, et la plage des CT qui écrasait les fossiles (0094).
          grep -q "fouille · " /tmp/contrat.txt
          # L'infobulle, ajoutée le 3 décembre. Elle est OUVERTE à `anon`
          # et son argument vient du navigateur : ses huit cas tiennent ce
          # qu'elle accepte d'une liste venue de n'importe qui, ce qu'elle
          # rend au champ près — un champ de trop est une fuite — et le
          # fait qu'elle n'ouvre pas la table derrière elle.
          grep -q "infobulle · " /tmp/contrat.txt
""",
    )
    fait.append("les gardes des contrats de la fouille et de l'infobulle")

#  ── 7 · LA BRANCHE DE TRAVAIL DÉCLENCHE LE CI ──────────────────────
#
#  Le CI ne partait que sur `main` et sur les tags `v*`. La branche de
#  travail est `socle-v2`, donc POUSSER DESSUS NE LANÇAIT RIEN : le
#  seul moyen de voir si la chaîne était verte était de taguer, et
#  taguer déploie. Vérifier son travail obligeait à le mettre en
#  production. Relevé le 10 décembre, après trois « pousse sans taguer
#  pour voir » qui n'ont jamais rien déclenché.
#
#  `Déploiement` ne bouge pas pour autant : il porte déjà
#  `if: startsWith(github.ref, 'refs/tags/v')`, donc sur une poussée de
#  branche il reste au repos. On gagne le vert sans la production.
ancre = """on:
  push:
    branches: [main]
"""
if "branches: [main, socle-v2]" not in s:
    assert s.count(ancre) == 1, "ancre « branches » introuvable ou en double"
    s = s.replace(ancre, """on:
  push:
    branches: [main, socle-v2]
""")
    fait.append("la branche socle-v2 dans les déclencheurs")


#  ── 8 · LA VERSION DE LA CLI SUPABASE EST ÉPINGLÉE ─────────────────
#
#  `version: latest` fait interroger l'API GitHub à chaque passage pour
#  savoir quelle est la dernière version. Sans jeton, cette API compte
#  les requêtes par adresse IP, et les coureurs GitHub partagent les
#  leurs :
#
#      Error: Failed to resolve latest Supabase CLI release:
#      rate limit exceeded
#
#  Relevé le 10 décembre, au passage suivant celui où `Déploiement`
#  s'était arrêté sur un jeton Supabase périmé. Un déploiement qui
#  dépend du trafic des autres n'est pas un déploiement.
#
#  3.5.0, publiée le 1er décembre : assez récente pour tout faire,
#  assez ancienne pour ne pas être une surprise. Une version épinglée
#  se lit aussi dans le journal, ce que « latest » ne dit jamais.
ancre = """      - uses: supabase/setup-cli@v1
        with:
          version: latest
"""
if "version: latest" in s:
    assert s.count(ancre) == 1, "ancre « setup-cli » introuvable ou en double"
    s = s.replace(ancre, """      - uses: supabase/setup-cli@v1
        with:
          version: 3.5.0
""")
    fait.append("la version épinglée de la CLI Supabase")


if fait:
    f.write_text(s)
    for quoi in fait:
        print(f"   inséré : {quoi}")
else:
    print("   rien à faire.")
PY

echo
echo "Vérification :"
bash outils/garde-fou.sh 2>&1 | grep -i "ne lance jamais" ||
  echo "   le garde-fou ne réclame plus aucun harnais"
