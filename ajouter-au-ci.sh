#!/bin/bash
#  ════════════════════════════════════════════════════════════════════
#   Deux ajouts au CI, en une passe.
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
#   1 · LE HARNAIS DU BOUTON DE LA TRAINER CARD
#
#      Le garde-fou n° 22 refuse un harnais que le CI ne lance pas :
#      « un harnais qu'on lance à la main ne garde rien ». Celui-là est
#      le harnais qui a attrapé le défaut du 1er décembre — le module
#      appelé avant que SCEditor soit monté.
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

f = pathlib.Path(".github/workflows/ci.yml")
s = f.read_text()
fait = []

#  ── 1 · le harnais du bouton ────────────────────────────────────────
if "deno task carte-bouton" in s:
    print("   le bouton de la Trainer Card : déjà là")
else:
    ancre = """      - name: La carte dresseur
        run: deno task tcard
"""
    assert s.count(ancre) == 1, "ancre « La carte dresseur » introuvable ou en double"
    s = s.replace(ancre, ancre + """
      #  Ajouté le 1er décembre. C'est lui qui a attrapé le défaut du
      #  bouton : le module était appelé avant que SCEditor soit monté,
      #  donc il ne posait rien et personne ne repassait.
      - name: Le bouton de la Trainer Card
        run: deno task carte-bouton
""")
    fait.append("le harnais du bouton de la Trainer Card")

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

if fait:
    f.write_text(s)
    for quoi in fait:
        print(f"   inséré : {quoi}")
else:
    print("   rien à faire.")
PY

echo
echo "Vérification :"
bash outils/garde-fou.sh 2>&1 | grep -i "carte-bouton" || echo "   le garde-fou ne réclame plus carte-bouton"
