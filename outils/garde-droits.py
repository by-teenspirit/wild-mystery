#!/usr/bin/env python3
"""Génère `supabase/tests/garanties-droits.sql` depuis le code.

── POURQUOI ────────────────────────────────────────────────────────

Le 15 décembre, `journal_dernieres` a perdu son droit `anon`. Pas par
une migration qui le révoque : par la 0008, qui révoque `execute on all
functions from anon` et qui, **au second montage**, atteint des
fonctions écrites après elle. Rien n'a crié. La suite pgTAP ne le
voyait pas non plus, parce qu'elle tourne en `postgres`, qui a tous les
droits et ne se pose jamais la question.

Un droit perdu ne casse pas un essai : il casse une page, chez un
joueur, sans message.

── CE QUE LA GARANTIE DIT ──────────────────────────────────────────

Trois règles, et la troisième est celle qui compte vraiment.

1. **Le navigateur peut appeler ce qu'il appelle.** Toute fonction
   nommée dans `src/adaptateurs/navigateur/`, `src/navigateur/` ou
   `js/` est exécutable par `authenticated` — sinon le carnet d'un
   joueur connecté se ferme sur une erreur de droit.

2. **Les lectures publiques restent publiques.** Les neuf ci-dessous
   s'affichent pour un visiteur déconnecté. C'est une DÉCISION, pas
   une déduction : elle s'écrit ici et le jour où elle change, elle
   change ici.

3. **La relève reste fermée.** Aucune fonction appelée par
   `src/adaptateurs/supabase/` — la fonction Edge, qui tourne avec la
   clé secrète — n'est exécutable par `anon` ou `authenticated`. Un
   `grant` de trop sur `rendre_fossile` ou `boutique_servir` donnerait
   à n'importe quel visiteur de quoi se fabriquer un Pokémon.

── CE QU'ELLE NE DIT PAS ───────────────────────────────────────────

RLS. Un droit `execute` dit qui peut APPELER, pas ce que l'appel
rend. Les deux se perdent séparément, et celle-ci ne couvre que le
premier.
"""
import glob
import os
import re

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SORTIE = os.path.join(RACINE, "supabase", "tests", "garanties-droits.sql")

#  ── CE QUI RESTE LISIBLE DÉCONNECTÉ ────────────────────────────────
#
#  La liste est courte exprès. Chaque nom ici est une page que quelqu'un
#  qui n'a pas de compte doit pouvoir regarder : un sujet avec ses
#  cartes, le répertoire, une infobulle de Pokémon. Tout le reste
#  demande d'être connecté.
PUBLIQUES = {
    "carnet",
    "carnet_usage",
    "carte_dresseur",
    "combat_du_sujet",
    "defi_du_sujet",
    "infobulles",
    "ma_pension",
    "marche_du_sujet",
    "mon_combat",
    "mon_sujet",
    "pensionnaires_du_sujet",
    "repertoire",
    "vie_de_rhode",
    "visages_retenus",
}


def sans_commentaires(texte: str) -> str:
    texte = re.sub(r"/\*.*?\*/", "", texte, flags=re.S)
    return re.sub(r"^\s*//.*$", "", texte, flags=re.M)


def fonctions_de_la_base() -> set[str]:
    """Les noms que les migrations créent et ne suppriment pas."""
    noms: dict[str, None] = {}
    for chemin in sorted(glob.glob(os.path.join(RACINE, "supabase/migrations/*.sql"))):
        texte = re.sub(r"--.*", "", open(chemin, encoding="utf-8").read())
        for m in re.finditer(
            r"create (?:or replace )?function\s+(?:public\.)?([a-z0-9_]+)\s*\(", texte, re.I
        ):
            noms.setdefault(m.group(1), None)
        for m in re.finditer(
            r"drop function(?:\s+if exists)?\s+(?:public\.)?([a-z0-9_]+)", texte, re.I
        ):
            noms.pop(m.group(1), None)
    return set(noms)


def nommees_dans(motifs: list[str]) -> set[str]:
    """Les chaînes littérales de ces fichiers — rien de plus malin.

    Un nom de fonction SQL voyage toujours en littéral jusqu'à l'appel,
    soit dans l'appel lui-même, soit par une constante de module. On
    relève donc toutes les chaînes et on ne garde que celles qui sont
    des fonctions réelles : une chaîne qui porte par hasard le nom
    d'une fonction de la base est, de toute façon, un nom qu'on veut
    voir protégé.
    """
    vus: set[str] = set()
    for motif in motifs:
        for chemin in sorted(glob.glob(os.path.join(RACINE, motif))):
            if chemin.endswith(".test.ts"):
                continue
            texte = sans_commentaires(open(chemin, encoding="utf-8").read())
            vus.update(re.findall(r'"([a-z0-9_]+)"', texte))
            #  ET LES GABARITS, QUI M'AVAIENT EU. `journal.ts` écrit son
            #  adresse en une seule pièce :
            #  `${config.url}/rest/v1/rpc/journal_dernieres`. Le nom n'y
            #  est donc jamais entre guillemets droits, et ma première
            #  version ratait `journal_dernieres` — c'est-à-dire
            #  exactement la fonction dont le droit perdu a motivé cette
            #  garantie, plus `combat_du_sujet` et `mon_ecriture`.
            #
            #  Une garantie qui rate la panne qu'elle vise est pire
            #  qu'une garantie absente : elle rassure.
            vus.update(re.findall(r"/rpc/([a-z0-9_]+)", texte))
    return vus


en_base = fonctions_de_la_base()
navigateur = sorted(
    nommees_dans(["src/adaptateurs/navigateur/*.ts", "src/navigateur/*.ts", "js/*.ts"]) & en_base
)
releve = sorted(nommees_dans(["src/adaptateurs/supabase/*.ts"]) & en_base)

#  UNE FONCTION DES DEUX CÔTÉS NE PEUT PAS ÊTRE FERMÉE. Le cas ne se
#  présente pas aujourd'hui ; s'il se présente, c'est une décision à
#  prendre, pas une règle à appliquer en silence.
communes = sorted(set(navigateur) & set(releve))
releve = [f for f in releve if f not in communes]

manquantes = sorted(PUBLIQUES - set(navigateur))
if manquantes:
    raise SystemExit(
        "ces fonctions sont déclarées publiques mais le navigateur ne les appelle pas : "
        + ", ".join(manquantes)
    )

plan = len(navigateur) + len(PUBLIQUES) + len(releve) * 2
lignes = [
    "--  Les droits d'exécution — GARANTIE ENGENDRÉE, NE PAS ÉDITER",
    "--",
    "--  Régénérer : python3 outils/garde-droits.py",
    "--  La règle 49 du garde-fou refuse qu'elle prenne du retard.",
    "--",
    "--  Le 15 décembre, `journal_dernieres` a perdu son droit `anon` sans",
    "--  que rien ne crie : la 0008 révoque `execute on all functions from",
    "--  anon` et, au SECOND montage, atteint des fonctions écrites après",
    "--  elle. pgTAP ne le voyait pas — il tourne en `postgres`, qui a tous",
    "--  les droits et ne se pose jamais la question.",
    "--",
    "--  Un droit perdu ne casse pas un essai. Il casse une page, chez un",
    "--  joueur, sans message.",
    "",
    "begin;",
    f"select plan({plan});",
    "",
    "--  ── 1 · LE NAVIGATEUR PEUT APPELER CE QU'IL APPELLE ───────────",
]
for nom in navigateur:
    lignes.append(
        f"select ok(has_function_privilege('authenticated', p.oid, 'execute'),\n"
        f"          'un joueur connecté peut appeler {nom}')\n"
        f"  from pg_proc p join pg_namespace n on n.oid = p.pronamespace\n"
        f" where n.nspname = 'public' and p.proname = '{nom}' limit 1;"
    )

lignes += ["", "--  ── 2 · LES LECTURES PUBLIQUES RESTENT PUBLIQUES ──────────────"]
for nom in sorted(PUBLIQUES):
    lignes.append(
        f"select ok(has_function_privilege('anon', p.oid, 'execute'),\n"
        f"          'un visiteur déconnecté peut encore lire {nom}')\n"
        f"  from pg_proc p join pg_namespace n on n.oid = p.pronamespace\n"
        f" where n.nspname = 'public' and p.proname = '{nom}' limit 1;"
    )

lignes += ["", "--  ── 3 · LA RELÈVE RESTE FERMÉE ────────────────────────────────"]
for nom in releve:
    lignes.append(
        f"select ok(not has_function_privilege('anon', p.oid, 'execute'),\n"
        f"          '{nom} reste fermée à anon')\n"
        f"  from pg_proc p join pg_namespace n on n.oid = p.pronamespace\n"
        f" where n.nspname = 'public' and p.proname = '{nom}' limit 1;"
    )
    lignes.append(
        f"select ok(not has_function_privilege('authenticated', p.oid, 'execute'),\n"
        f"          '{nom} reste fermée à authenticated')\n"
        f"  from pg_proc p join pg_namespace n on n.oid = p.pronamespace\n"
        f" where n.nspname = 'public' and p.proname = '{nom}' limit 1;"
    )

lignes += ["", "select * from finish();", "rollback;", ""]

with open(SORTIE, "w", encoding="utf-8") as f:
    f.write("\n".join(lignes))
print(
    f"{plan} contrôles : {len(navigateur)} côté navigateur, "
    f"{len(PUBLIQUES)} publiques, {len(releve)} fermées"
)
