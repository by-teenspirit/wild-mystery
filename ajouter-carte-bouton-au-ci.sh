#!/bin/bash
#  ════════════════════════════════════════════════════════════════════
#   Ajoute « deno task carte-bouton » au CI.
#
#   POURQUOI UN SCRIPT ET PAS UN FICHIER : `.github/workflows/ci.yml`
#   est protégé en écriture depuis l'extérieur, et c'est bien ainsi.
#   Celui-ci fait UNE insertion, affiche ce qu'il a fait, et refuse de
#   travailler deux fois.
#
#   Le garde-fou n° 22 refuse un harnais que le CI ne lance pas : « un
#   harnais qu'on lance à la main ne garde rien ». Celui-là est le
#   harnais du bouton de la Trainer Card, et c'est lui qui a attrapé le
#   défaut du 1er décembre — le module appelé avant que SCEditor soit
#   monté.
#  ════════════════════════════════════════════════════════════════════
set -euo pipefail
cd "$(dirname "$0")"
F=.github/workflows/ci.yml
[ -f "$F" ] || { echo "Lance-moi depuis la racine de wild-mystery."; exit 1; }

if grep -q "deno task carte-bouton" "$F"; then
  echo "Déjà là, rien à faire."
  exit 0
fi

python3 - <<'PY'
import pathlib
f = pathlib.Path(".github/workflows/ci.yml")
s = f.read_text()
ancre = """      - name: La carte dresseur
        run: deno task tcard
"""
neuf = ancre + """
      #  Ajouté le 1er décembre. C'est lui qui a attrapé le défaut du
      #  bouton : le module était appelé avant que SCEditor soit monté,
      #  donc il ne posait rien et personne ne repassait.
      - name: Le bouton de la Trainer Card
        run: deno task carte-bouton
"""
assert s.count(ancre) == 1, "ancre introuvable ou en double — ne touche à rien"
f.write_text(s.replace(ancre, neuf))
print("   inséré après « La carte dresseur »")
PY

echo
echo "Vérification :"
bash outils/garde-fou.sh 2>&1 | grep -i "carte-bouton" || echo "   le garde-fou ne réclame plus carte-bouton"
