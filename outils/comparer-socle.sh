#!/usr/bin/env bash
#
#  ══ L'ARBRE LOCAL FACE À `socle-v2` EN LIGNE ════════════════════════
#
#  POURQUOI CE SCRIPT EXISTE
#
#  Deux pannes, deux jours de suite, et la même cause : personne ne
#  comparait ce qu'on avait sous la main à ce qui était publié.
#
#  17 décembre — SEPT FICHIERS N'ÉTAIENT JAMAIS SORTIS DU CONTENEUR.
#  Dont le compte à rebours que Callista avait signalé et que j'avais
#  annoncé réparé. J'avais même accusé une dérive de son arbre ; son
#  `git status` était propre. Les essais passaient, le garde-fou
#  passait, et le correctif n'existait que chez moi.
#
#  18 décembre — UNE AUTRE CONVERSATION TRAVAILLAIT EN MÊME TEMPS.
#  Elle avait poussé `css/23-personnages.css` et `outils/champions.*`
#  pendant que je codais. Ma copie était la vieille. Les livrer aurait
#  effacé son travail par une version antérieure — sans erreur, sans
#  refus, sans que rien ne le dise.
#
#  Les deux sont MUETTES. C'est pour ça qu'il faut une commande, et
#  pas une bonne résolution.
#
#  CE QU'IL FAIT
#
#  Il télécharge chaque fichier de code depuis `socle-v2` et le compare
#  à la copie locale. Trois verdicts, qui ne veulent pas dire la même
#  chose :
#
#    MODIFIÉ        on l'a changé  →  il part dans le lot
#    JAMAIS LIVRÉ   absent en ligne →  il part dans le lot
#    PLUS RÉCENT    l'autre conversation a poussé  →  ON RÉCUPÈRE
#                   SA VERSION, et il ne part PAS dans le lot
#    ABSENT CHEZ MOI  en ligne et pas ici  →  ON LE RÉCUPÈRE
#
#  Le troisième se détecte en regardant si le fichier est propre dans
#  git alors qu'il diffère de la branche.
#
#  LE QUATRIÈME A COÛTÉ TROIS TOURS LE 22 DÉCEMBRE. Ce script partait
#  des fichiers qu'il avait sous la main, donc un fichier ajouté en
#  ligne lui était invisible : `src/navigateur/carte-reglages.ts` a
#  cassé le type-check sans qu'aucune comparaison l'annonce. C'est le
#  trou des sept fichiers pris par l'autre face.
#
#  L'API de GitHub n'est pas joignable d'ici (403), donc la branche
#  porte sa propre liste — `data/fichiers-du-code.txt`, tenue à jour
#  par la règle 53 du garde-fou — et on la télécharge.
#
#  USAGE
#
#    bash outils/comparer-socle.sh              # tout le code
#    bash outils/comparer-socle.sh --recuperer  # et reprend les « PLUS RÉCENT »
#    bash outils/comparer-socle.sh src/domaine  # un dossier
#
#  Compter environ trois minutes sur l'arbre entier. À lancer en
#  arrière-plan pendant qu'on finit autre chose.
#
#  ── ÉCRIT POUR BASH 3.2 ─────────────────────────────────────────────
#
#  macOS livre bash 3.2 (licence GPLv3), et il le livrera toujours. La
#  première version de ce script utilisait `mapfile`, apparu en bash 4 :
#  « mapfile: command not found », puis « FICHIERS[@]: unbound variable »
#  en cascade. Donc ici :
#
#    · pas de `mapfile` — une boucle `while read`
#    · pas de `${tableau[@]}` sans garde — avant bash 4.4, `set -u`
#      traite un tableau vide comme une variable non définie
#    · pas de `declare -A`, pas de `${var^^}`
#
#  Ça vaut pour tout ce qu'on écrit dans `outils/` : c'est sa machine
#  qui le lance, pas le conteneur.
#
set -uo pipefail

BRANCHE="${BRANCHE:-socle-v2}"
#  RACINE est surchargeable pour pouvoir ÉPROUVER ce script contre une
#  fausse branche servie en local — un contrôle qui ne s'exerce jamais
#  n'est pas un contrôle.
RACINE="${RACINE:-https://raw.githubusercontent.com/by-teenspirit/wild-mystery/${BRANCHE}}"

RECUPERER=0
PORTEE=""
for a in "$@"; do
  case "$a" in
    --recuperer) RECUPERER=1 ;;
    -*) echo "option inconnue : $a" >&2; exit 2 ;;
    *) PORTEE="$PORTEE $a" ;;
  esac
done
[ -z "$PORTEE" ] && PORTEE="src js css outils supabase"

#  LES MÊMES EXTENSIONS QUE L'EMPREINTE DE PARITÉ, pour que les deux
#  mesures parlent du même ensemble de fichiers. Si l'une gagne une
#  extension, l'autre doit la gagner aussi.
#
#  LES DÉRIVÉS SONT ÉCARTÉS ICI : ils se reconstruisent au lieu de se
#  comparer, et les voir « modifiés » noierait les vrais écarts.
liste=$(
  find $PORTEE -type f \
    \( -name "*.ts" -o -name "*.js" -o -name "*.css" -o -name "*.py" \
       -o -name "*.sh" -o -name "*.mjs" -o -name "*.sql" \) 2>/dev/null \
  | grep -v -E '^(\./)?(js/(wild-mystery|annexes|carnet|carte|harnais-sommaire)\.js|css/wild-mystery\.css)$' \
  | sort
)

combien=0
modifies=""
jamais=""
recents=""
repris=""

tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT

#  UN DÉPÔT GIT, OU PAS. Le conteneur en est parfois dépourvu ; sans
#  lui on ne peut pas distinguer « je l'ai changé » de « un autre l'a
#  poussé », et on le dit au lieu de deviner.
AVEC_GIT=0
git rev-parse --git-dir >/dev/null 2>&1 && AVEC_GIT=1

while IFS= read -r f; do
  [ -z "$f" ] && continue
  combien=$((combien + 1))

  if ! curl -s -f "$RACINE/$f" -o "$tmp" 2>/dev/null; then
    jamais="$jamais$f
"
    continue
  fi
  cmp -s "$tmp" "$f" && continue

  if [ "$AVEC_GIT" = 1 ] \
    && git diff --quiet -- "$f" 2>/dev/null \
    && git diff --quiet --cached -- "$f" 2>/dev/null; then
    #  PROPRE DANS GIT MAIS DIFFÉRENT DE LA BRANCHE : je ne l'ai pas
    #  touché depuis le dernier commit, donc c'est un autre qui l'a
    #  poussé.
    recents="$recents$f
"
    if [ "$RECUPERER" = 1 ]; then
      cp "$tmp" "$f" && repris="$repris$f
"
    fi
    continue
  fi
  modifies="$modifies$f
"
done <<EOF
$liste
EOF

#  ── CE QUI EXISTE EN LIGNE ET PAS ICI ───────────────────────────────
#
#  La liste de la branche, moins les fichiers qu'on a. Si elle n'est
#  pas encore sur la branche, on le DIT : se taire laisserait croire
#  que le contrôle a eu lieu.
absents=""
sans_liste=0
if curl -s -f "$RACINE/data/fichiers-du-code.txt" -o "$tmp" 2>/dev/null; then
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    [ -f "$f" ] && continue
    #  Hors de la portée demandée, ce n'est pas un manque : c'est un
    #  fichier dont on n'a pas parlé.
    dans_la_portee=0
    for d in $PORTEE; do
      case "$f" in "$d"/*) dans_la_portee=1 ;; esac
    done
    [ "$dans_la_portee" = 0 ] && continue
    absents="$absents$f
"
    if [ "$RECUPERER" = 1 ]; then
      mkdir -p "$(dirname "$f")"
      curl -s -f "$RACINE/$f" -o "$f" && repris="$repris$f
"
    fi
  done < "$tmp"
else
  sans_liste=1
fi

compter() { [ -z "$1" ] && echo 0 || printf '%s' "$1" | grep -c .; }

dire() {
  titre="$1"; quoi="$2"; contenu="$3"
  [ -z "$contenu" ] && return
  echo ""
  echo "── $titre ($(compter "$contenu")) ──"
  printf '%s' "$contenu" | sed 's/^/   /'
  echo "   → $quoi"
}

echo "comparaison avec $BRANCHE : $combien fichier(s) de code"

dire "MODIFIÉ" "dans le lot" "$modifies"
dire "JAMAIS LIVRÉ" "dans le lot — c'est la panne du 17 décembre" "$jamais"
dire "PLUS RÉCENT EN LIGNE" \
  "une autre conversation a poussé : récupérer sa version, NE PAS la livrer" \
  "$recents"
dire "ABSENT CHEZ MOI" \
  "ajouté en ligne : le récupérer AVANT de travailler, sinon le type-check casse" \
  "$absents"
dire "REPRIS DE LA BRANCHE" \
  "régénérer les dérivés (outils/css.sh, deno task construire) puis deno task verif" \
  "$repris"

echo ""
if [ "$AVEC_GIT" = 0 ]; then
  echo "note : pas de dépôt git ici, « PLUS RÉCENT EN LIGNE » ne peut pas"
  echo "       être distingué de « MODIFIÉ » — lire les en-têtes datés."
fi
if [ "$sans_liste" = 1 ]; then
  echo "note : data/fichiers-du-code.txt n'est pas sur $BRANCHE — on ne peut pas"
  echo "       savoir ce qui existe en ligne et manque ici. La règle 53 du"
  echo "       garde-fou l'écrit ; il reste à la pousser."
fi
manque=$(( $(compter "$recents") + $(compter "$absents") ))
if [ "$manque" -gt 0 ] && [ "$RECUPERER" = 0 ]; then
  echo "relancer avec --recuperer pour reprendre les $manque fichier(s) de la branche."
  exit 1
fi
if [ -z "$modifies" ] && [ -z "$jamais" ]; then
  echo "rien à livrer : l'arbre local dit la même chose que $BRANCHE."
else
  echo "à livrer : $(( $(compter "$modifies") + $(compter "$jamais") )) fichier(s)."
fi
