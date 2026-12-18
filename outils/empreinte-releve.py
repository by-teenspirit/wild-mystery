#!/usr/bin/env python3
"""L'empreinte du code que la fonction Edge emporte vraiment.

── LA PANNE QUE CE SCRIPT REND IMPOSSIBLE ──────────────────────────

Le 16 décembre, sept lots ont été poussés et tagués. Les cartes du
laboratoire ont continué de sortir à l'ANCIENNE forme, avec le code en
clair qu'on venait justement de retirer. La relève tournait pourtant :
elle répondait en une minute.

`supabase functions deploy` AVAIT RÉPONDU « No change found ». La
fonction importe quatre-vingt-un fichiers de `src/`, et le CLI ne
regarde que `supabase/functions/` pour décider s'il y a quelque chose
à envoyer. Aucun des sept lots n'avait touché `index.ts`, donc rien
n'est parti.

C'EST ÉCRIT DANS `index.ts` DEPUIS LE 2 OCTOBRE — « à incrémenter à
chaque envoi » — et la planche 131 l'a redit le 10 décembre. Deux
rappels écrits n'ont pas suffi : un geste qu'il faut penser à faire
est un geste qu'on oublie.

── CE QUE LE SCRIPT FAIT ───────────────────────────────────────────

Il demande à Deno le graphe réel des modules de la fonction, garde
ceux du dépôt, et calcule une empreinte de leur contenu. Cette
empreinte est inscrite dans `index.ts`. Si un fichier importé change,
l'empreinte change — donc `index.ts` doit changer, donc le CLI voit un
changement et déploie.

`index.ts` LUI-MÊME EST EXCLU du calcul : il porte l'empreinte, et
s'inclure ferait un serpent qui se mord la queue.

Usage :
    python3 outils/empreinte-releve.py            vérifie
    python3 outils/empreinte-releve.py --ecrire   met à jour
"""
import hashlib
import json
import os
import re
import subprocess
import sys

RACINE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
ENTREE = "supabase/functions/releve/index.ts"
CHEMIN = os.path.join(RACINE, ENTREE)


def fichiers_embarques() -> list[str]:
    sortie = subprocess.run(
        ["deno", "info", "--json", ENTREE],
        cwd=RACINE, capture_output=True, text=True,
    )
    if sortie.returncode != 0:
        raise SystemExit(f"deno info a échoué :\n{sortie.stderr[:400]}")
    graphe = json.loads(sortie.stdout)
    prefixe = "file://" + RACINE + "/"
    gardes = []
    for module in graphe.get("modules", []):
        s = module.get("specifier", "")
        if not s.startswith(prefixe):
            continue
        relatif = s[len(prefixe):]
        gardes.append(relatif)
    return sorted(gardes)


def empreinte(fichiers: list[str]) -> str:
    h = hashlib.sha256()
    for relatif in fichiers:
        h.update(relatif.encode("utf-8"))
        h.update(b"\0")
        with open(os.path.join(RACINE, relatif), "rb") as f:
            octets = f.read()
        #  ── L'ENTRÉE COMPTE AUSSI, SA PROPRE EMPREINTE MISE À PART ──
        #
        #  Elle en était EXCLUE jusqu'au 18 décembre, pour une raison
        #  juste : l'empreinte est écrite dedans, donc l'inclure telle
        #  quelle la rendrait impossible à calculer — l'écrire la
        #  changerait, et ainsi de suite.
        #
        #  MAIS L'EXCLURE EN ENTIER OUVRAIT UN ANGLE MORT : un changement
        #  qui ne touche QUE `index.ts` — l'ordre des tâches dans la
        #  passe, par exemple — ne bougeait pas l'empreinte, et la règle
        #  50 annonçait « à jour » sur un code qui venait de changer.
        #  Elle existe précisément parce qu'un déploiement peut répondre
        #  « No change found » sans que personne s'en aperçoive.
        #
        #  On masque donc la seule ligne qui pose problème, et on garde
        #  tout le reste du fichier.
        if relatif == ENTREE:
            octets = MOTIF.sub('const EMPREINTE = "…";', octets.decode("utf-8")) \
                .encode("utf-8")
        h.update(octets)
        h.update(b"\0")
    return h.hexdigest()[:16]


MOTIF = re.compile(r'const EMPREINTE = "([0-9a-f]*)";')

fichiers = fichiers_embarques()
calculee = empreinte(fichiers)
texte = open(CHEMIN, encoding="utf-8").read()
trouvee = MOTIF.search(texte)

if trouvee is None:
    print(f"::error::{ENTREE} ne porte pas de `const EMPREINTE = \"…\";`")
    print(f"   ajoute cette ligne sous VERSION, puis lance le script avec --ecrire")
    raise SystemExit(1)

if "--ecrire" in sys.argv:
    if trouvee.group(1) == calculee:
        print(f"   déjà à jour : {calculee} ({len(fichiers)} fichiers embarqués)")
        raise SystemExit(0)
    open(CHEMIN, "w", encoding="utf-8").write(
        MOTIF.sub(f'const EMPREINTE = "{calculee}";', texte, count=1)
    )
    print(f"   empreinte écrite : {trouvee.group(1) or '(vide)'} → {calculee}")
    print(f"   {len(fichiers)} fichiers embarqués")
    print("   PENSE AUSSI À VERSION : c'est elle qu'on lit dans la réponse de la relève.")
    raise SystemExit(0)

if trouvee.group(1) != calculee:
    print(
        "::error::le code embarqué par la fonction Edge a changé, "
        "mais son empreinte non — le déploiement répondra « No change found »"
    )
    print(f"   attendue {calculee}, écrite {trouvee.group(1) or '(vide)'}")
    print("   lance « python3 outils/empreinte-releve.py --ecrire » et incrémente VERSION")
    raise SystemExit(1)

print(f"   empreinte à jour : {calculee} ({len(fichiers)} fichiers embarqués)")
