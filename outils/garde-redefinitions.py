#!/usr/bin/env python3
"""Ce qu'une migration redéfinit, elle ne le perd pas — règles 56 et 57.

« met un garde-fou pour éviter que ces erreurs avec les autres
conversations » — Callista, 22 décembre.

À CÔTÉ DE LA RÈGLE 55, PAS À SA PLACE
=====================================

La règle 55 (`outils/garde-migrations.py`, écrite le même jour par
l'autre conversation) refuse deux migrations au même numéro, et exige
qu'une redéfinition DISE de quelle version elle repart (« repart de la
NNNN »), puis vérifie que c'est bien la dernière.

Celle-ci regarde ce que la règle 55 ne peut pas voir : le CONTENU. Une
déclaration « repart de la 0136 » peut être juste et la copie quand
même venir d'ailleurs ; une redéfinition peut perdre une clé par une
simple fausse manœuvre. Les deux règles se croisent, et une erreur
doit passer les deux pour arriver dans la base.

56 · UNE FONCTION REDÉFINIE PERD CE QUE LA PRÉCÉDENTE AVAIT AJOUTÉ.
     `create or replace` remplace le corps ENTIER :
       · la 0119 a réécrit `carnet_interieur` depuis la 0084 et effacé
         les capacités (0091) et les réponses (0109) ;
       · la 0134 a réécrit `appliquer_cloture` sans le bloc des œufs de
         la 0132.
     On compare chaque définition à la précédente du même nom : les
     clés JSON qu'elle rend (`'capacites',`), les colonnes qu'elle
     insère (`insert into oeuf (…)`) et la présence d'un `search_path`.
     Ce qui disparaît doit être DÉCLARÉ dans la nouvelle migration :

         -- retire : appliquer_cloture.oeufs

     — une ligne par élément, `fonction.clé` ou `fonction.table.colonne`.

57 · UNE FONCTION RECOPIÉE DEPUIS LA BASE.
     `CREATE OR REPLACE FUNCTION public.x … AS $function$` est la forme
     que rend `pg_get_functiondef` : c'est la base qui parle, pas le
     dépôt. Si une migration du dépôt n'a pas encore été collée dans
     Supabase, la copie la défait — c'est ce qui est arrivé à la 0134.
     Une copie voulue se déclare :

         -- depuis la base : nom_de_la_fonction
"""
import collections
import glob
import os
import re
import sys

DOSSIER = "supabase/migrations"

#  L'HISTOIRE D'AVANT LA RÈGLE. Ces redéfinitions ont perdu des clés
#  avant le 22 décembre ; on ne réécrit pas des migrations déjà collées
#  dans la base. La 0119 est réparée par la 0133. Une entrée de plus ici
#  est une décision, pas un raccourci : la bonne réponse, pour une
#  migration neuve, est la ligne `-- retire :`.
HISTOIRE = {
    ("0004", "ranger_pokedex"),
    ("0026", "carnet"),
    ("0119", "carnet_interieur"),
    ("0120", "rendre_pension"),
    ("0130", "rendre_pension"),
    #  LE JOUR MÊME DE LA RÈGLE, déjà poussées. La 0134 avait perdu les
    #  œufs de la 0132 : la 0136 les repose. La 0135 et la 0136
    #  n'écrivent plus l'origine dans leurs `insert` : trois déclencheurs
    #  s'en chargent depuis la 0136 (voir son en-tête).
    ("0134", "appliquer_cloture"),
    ("0135", "faire_eclore"),
    ("0136", "appliquer_cloture"),
}

#  La règle 57 ne regarde que les migrations écrites à partir de
#  celle-ci : les plus anciennes sont dans la base depuis longtemps.
PREMIERE_57 = 137

DEBUT = re.compile(r"create\s+or\s+replace\s+function\s+(public\.)?(\w+)\s*\(", re.I)


def corps_de(texte, debut):
    """Une définition entière : son bloc dollar, ET ce qui suit jusqu'au
    point-virgule. C'est là que s'écrit `language plpgsql security
    definer set search_path = …` dans la forme du dépôt — s'arrêter au
    bloc faisait croire que le `search_path` avait disparu."""
    m = re.compile(r"\$(function)?\$", re.I).search(texte, debut)
    if m is None:
        return texte[debut:debut + 4000]
    marque = m.group(0)
    fin = texte.find(marque, m.end())
    if fin < 0:
        return texte[debut:]
    pv = texte.find(";", fin + len(marque))
    return texte[debut:pv if pv > 0 else len(texte)]


def signature(corps):
    """Ce qu'une définition rend et écrit : ses clés JSON, ses colonnes
    insérées, son search_path. Les commentaires d'abord, pour qu'une
    explication ne compte pas comme du code."""
    sans = re.sub(r"--[^\n]*", "", corps)
    sans = re.sub(r"/\*.*?\*/", "", sans, flags=re.S)
    #  Le `search_path` est lu à part : ses `'public', 'extensions'`
    #  ne sont pas des clés JSON.
    sans_chemin = re.sub(r"(?im)^.*search_path.*$", "", sans)
    #  UNE VALEUR N'EST PAS UNE CLÉ : `emplacement = 'boite',` ou
    #  `else 'boite' end,` affectent une chaîne. Sans ce filtre, la 0137
    #  « perdait » une clé `boite` que la 0130 n'a jamais rendue.
    cles = {
        m.group(1)
        for m in re.finditer(r"'(\w+)',\s", sans_chemin)
        if not re.search(r"(=|\bthen|\belse)\s*$", sans_chemin[max(0, m.start() - 12):m.start()], re.I)
    }
    colonnes = set()
    for m in re.finditer(r"insert\s+into\s+(\w+)\s*\(([^)]*)\)", sans, re.I):
        for c in m.group(2).split(","):
            c = c.strip().lower()
            if re.fullmatch(r"\w+", c):
                colonnes.add(f"{m.group(1).lower()}.{c}")
    chemin = re.search(r"set\s+search_path\s*(?:to|=)\s*([^\n]+)", sans, re.I)
    elements = cles | colonnes
    #  LE `search_path` PEUT CHANGER (« public » devient « public,
    #  extensions » quand une fonction se met à hacher) ; il ne doit pas
    #  DISPARAÎTRE : une fonction `security definer` sans lui cherche ses
    #  tables là où l'appelant le décide.
    if chemin:
        elements.add("search_path")
    return elements


def main():
    fichiers = sorted(glob.glob(os.path.join(DOSSIER, "*.sql")))
    fautes = 0

    # ── 56 et 57 ──
    definitions = collections.defaultdict(list)
    copies = []
    for f in fichiers:
        nom = os.path.basename(f)
        texte = open(f, encoding="utf-8").read()
        retire = set(re.findall(r"--\s*retire\s*:\s*([\w.]+)", texte, re.I))
        depuis_la_base = set(re.findall(r"--\s*depuis la base\s*:\s*(\w+)", texte, re.I))
        for m in DEBUT.finditer(texte):
            fonction = m.group(2)
            corps = corps_de(texte, m.start())
            definitions[fonction].append((nom, signature(corps), retire))
            forme_export = m.group(1) is not None and "$function$" in corps.lower()
            if forme_export and int(nom[:4]) >= PREMIERE_57 and fonction not in depuis_la_base:
                copies.append((nom, fonction))

    pertes = []
    for fonction, liste in definitions.items():
        for (_, avant, _), (nom, apres, retire) in zip(liste, liste[1:]):
            if (nom[:4], fonction) in HISTOIRE:
                continue
            perdu = sorted(e for e in avant - apres if f"{fonction}.{e}" not in retire)
            if perdu:
                pertes.append((nom, fonction, perdu))

    if pertes:
        fautes += 1
        print("::error::une fonction redéfinie perd ce que la définition précédente avait ajouté")
        for nom, fonction, perdu in pertes:
            print(f"   {nom} : {fonction} perd {', '.join(perdu[:8])}{' …' if len(perdu) > 8 else ''}")
        print("   repars de la DERNIÈRE migration qui définit la fonction ; si c'est voulu, écris")
        print("   « -- retire : fonction.clé » dans la migration, une ligne par élément")
    else:
        n = sum(len(l) - 1 for l in definitions.values())
        print(f"   {n} redéfinitions de fonction, aucune ne perd ce que la précédente avait")

    if copies:
        fautes += 1
        print("::error::une fonction recopiée depuis la base (forme `public.x … $function$`)")
        for nom, fonction in copies:
            print(f"   {nom} : {fonction}")
        print("   la base peut être en retard sur le dépôt : repars de la dernière migration ;")
        print("   si la copie est voulue, écris « -- depuis la base : fonction »")
    else:
        print("   aucune fonction recopiée depuis la base sans le dire")

    sys.exit(1 if fautes else 0)


if __name__ == "__main__":
    main()
