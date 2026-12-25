#!/usr/bin/env python3
#  ════════════════════════════════════════════════════════════════
#  LES COLONNES QU'UNE AUTRE CONVERSATION A AJOUTÉES
#  ════════════════════════════════════════════════════════════════
#
#  Le 22 décembre, deux conversations travaillaient sur la même
#  branche. L'une a ajouté `pokemon.origine` — « not null default
#  'autre' » — et a rattrapé l'existant. L'autre écrivait
#  `faire_eclore`, qui insère dans `pokemon` sans parler d'origine.
#
#  Rien n'a cassé. C'est précisément le problème : la colonne a un
#  défaut, donc l'insert passe, et chaque Pokémon né d'un œuf part
#  avec « autre » — définitivement, puisque le rattrapage ne repasse
#  pas. Pas d'erreur, pas de test rouge, juste une donnée fausse qui
#  s'accumule une ligne à la fois.
#
#  Première version de ce script : « toute colonne not null à défaut
#  doit être remplie ». 40 fautes, dont 36 fausses — `etoiles` vaut 0,
#  `obscur` vaut faux, `fois` vaut 1, et c'est très bien. Une règle qui
#  demande quarante tolérances ne tient pas une semaine.
#
#  CE QUI DISTINGUE LE VRAI PIÈGE : la migration qui ajoute la colonne
#  RATTRAPE AUSSI L'EXISTANT — `update pokemon set origine = 'oeuf'
#  where …`. Ce rattrapage est l'aveu que le défaut est un bouche-trou
#  et pas une valeur : si « autre » convenait, personne n'écrirait de
#  requête pour le remplacer. Et comme il ne passe qu'une fois, tout ce
#  qui est inséré après repart au bouche-trou.
#
#  Le script ne surveille donc que ces colonnes-là : not null, à
#  défaut, ET rattrapées. Pour une colonne qu'un insert ne DOIT
#  légitimement pas remplir, on l'inscrit dans TOLERE avec sa raison.
#  Une tolérance se justifie en une phrase ; sans phrase, elle
#  n'existe pas.

import re
import sys
from pathlib import Path

MIGRATIONS = Path("supabase/migrations")

#  (fonction, table, colonne) → la raison de ne pas la remplir.
#
#  VIDE, ET C'EST VOULU. La première version de ce fichier en contenait
#  une : « la clôture ne crée pas de Pokémon ». Elle en crée — les
#  captures. Je l'avais écrite d'après ce que je croyais savoir, sans
#  ouvrir la fonction, et elle a masqué pendant dix minutes la
#  troisième faute que ce script venait de trouver. Une tolérance
#  s'écrit APRÈS avoir lu le code qu'elle excuse, jamais avant.
TOLERE = {}

#  Sous ce nombre de fonctions lues, le script se tait et échoue : un
#  contrôle qui ne lit rien et se déclare content est pire que pas de
#  contrôle. (La leçon vient de lignees-des-oeufs.py, qui lisait les
#  mauvaises clés, trouvait zéro espèce et passait au vert.)
MINIMUM_DE_FONCTIONS = 20


def hors_des_fonctions(texte):
    """Le texte d'une migration privé du corps de ses fonctions.

    Les corps sont délimités par `$$`. On les retire deux par deux : ce
    qui reste est ce que la migration fait elle-même, une fois, au
    déploiement."""
    morceaux, reste = [], texte
    while True:
        ouvre = reste.find("$$")
        if ouvre < 0:
            morceaux.append(reste)
            return "".join(morceaux)
        ferme = reste.find("$$", ouvre + 2)
        if ferme < 0:
            #  Un `$$` seul : on préfère ignorer la fin plutôt que de
            #  prendre un corps de fonction pour du code de migration.
            morceaux.append(reste[:ouvre])
            return "".join(morceaux)
        morceaux.append(reste[:ouvre])
        reste = reste[ferme + 2:]


def pose_par_declencheur(textes, table, colonne):
    """Un déclencheur `before insert` sur cette table remplit-il cette
    colonne ?

    On suit le chemin complet : le `create trigger … before insert on
    <table> … execute function <f>()`, puis le corps de `<f>`, où l'on
    cherche une affectation à `new.<colonne>`. Se contenter de
    « un déclencheur existe » suffirait à se taire sur un déclencheur
    qui fait tout autre chose."""
    entier = "\n".join(t for _, t in textes)
    for m in re.finditer(
            r"create\s+(?:or\s+replace\s+)?trigger\s+\w+\s+"
            r"(?:before|instead\s+of)\s+(?:[\w\s,]*\binsert\b[\w\s,]*)\s+"
            r"on\s+(?:only\s+)?" + re.escape(table) +
            r"\b[^;]*?execute\s+(?:function|procedure)\s+(\w+)",
            entier, re.I | re.S):
        fonction = m.group(1).lower()
        for d in re.finditer(
                r"create\s+(?:or\s+replace\s+)?function\s+" + fonction +
                r"\s*\(", entier, re.I):
            fin = entier.find("$$", entier.find("$$", d.end()) + 2)
            corps = entier[d.start():fin if fin > 0 else len(entier)]
            if re.search(r"\bnew\s*\.\s*" + re.escape(colonne) + r"\s*(?::=|=[^=])",
                         corps, re.I):
                return True
    return False


def pieges_par_table(textes):
    """Les colonnes « not null default » de chaque table QUE LES
    MIGRATIONS RATTRAPENT, dans l'ordre. Une colonne retirée plus tard
    sort de la liste."""
    pieges = {}
    rattrapees = set()
    #  `update <table> … set <colonne> = …` HORS DE TOUTE FONCTION : le
    #  rattrapage. Dans une fonction, un `update … set etoiles` est le
    #  jeu qui tourne, pas un bouche-trou qu'on répare — c'est ce qui
    #  séparait les 4 vraies fautes des 20 fausses. Au niveau de la
    #  migration, un update est par définition un coup unique sur
    #  l'existant. La table peut porter un alias (« update pokemon k set
    #  origine = … »), et le set peut tenir sur plusieurs lignes.
    for _, texte in textes:
        for m in re.finditer(
                r"update\s+(?:only\s+)?(\w+)(?:\s+(?!set\b)\w+)?\s+set\s+"
                r"([^;]*)", hors_des_fonctions(texte), re.I | re.S):
            table = m.group(1).lower()
            for c in re.finditer(r"(\w+)\s*=", m.group(2)):
                rattrapees.add((table, c.group(1).lower()))

    ajout = re.compile(
        r"alter\s+table\s+(?:only\s+)?(\w+)\s+add\s+column\s+"
        r"(?:if\s+not\s+exists\s+)?(\w+)\b(?P<reste>[^;]*)",
        re.I | re.S)
    retrait = re.compile(
        r"alter\s+table\s+(?:only\s+)?(\w+)\s+drop\s+column\s+"
        r"(?:if\s+exists\s+)?(\w+)", re.I)
    for _, texte in textes:
        for m in ajout.finditer(texte):
            reste = m.group("reste").lower()
            if "not null" in reste and "default" in reste:
                pieges.setdefault(m.group(1).lower(), {})[
                    m.group(2).lower()] = True
        for m in retrait.finditer(texte):
            pieges.get(m.group(1).lower(), {}).pop(m.group(2).lower(), None)

    #  UN DÉFAUT RÉPARÉ N'EST PLUS UN BOUCHE-TROU. En 0119, `joueur.
    #  boites` passe de 1 à 15 : la migration change le défaut ET
    #  rattrape l'existant. Les lignes suivantes reçoivent 15 sans que
    #  personne l'écrive — c'est juste. Seule la colonne rattrapée dont
    #  le défaut n'a PAS bougé reste un piège : là, le rattrapage dit
    #  que le défaut est faux, et le défaut est quand même ce que
    #  recevront toutes les lignes d'après.
    for _, texte in textes:
        for m in re.finditer(
                r"alter\s+table\s+(?:only\s+)?(\w+)\s+alter\s+column\s+"
                r"(\w+)\s+set\s+default", hors_des_fonctions(texte), re.I):
            rattrapees.discard((m.group(1).lower(), m.group(2).lower()))

    #  UNE COLONNE POSÉE PAR DÉCLENCHEUR N'EST PLUS À LA CHARGE DES
    #  INSERTS. L'autre conversation a réglé l'origine comme ça, et
    #  c'est mieux que ce que j'avais fait : j'avais ajouté la valeur
    #  dans le corps de chaque fonction, c'est-à-dire exactement à
    #  l'endroit que la réécriture suivante efface. Un déclencheur
    #  `before insert` ne dépend du corps d'aucune fonction.
    #
    #  Sans cette lecture, ce script rendrait quatre fautes pour un
    #  problème RÉSOLU — et une règle qui crie au loup sur du code juste
    #  est pire qu'une règle absente : on apprend à passer outre, puis
    #  on passe outre le jour où elle a raison.
    for table, colonne in sorted(rattrapees):
        if pose_par_declencheur(textes, table, colonne):
            rattrapees.discard((table, colonne))

    return {t: sorted(c for c in cols if (t, c) in rattrapees)
            for t, cols in pieges.items()
            if any((t, c) in rattrapees for c in cols)}


def dernier_corps_des_fonctions(textes):
    """Pour chaque fonction, le corps de sa DERNIÈRE définition — c'est
    celui qui tourne. Une migration qui redéfinit une fonction écrase
    la précédente, donc lire la première induirait en erreur."""
    corps = {}
    entete = re.compile(
        r"create\s+(?:or\s+replace\s+)?function\s+(\w+)\s*\(", re.I)
    #  Une fonction supprimée ne tourne plus : `cloturer()`, du socle,
    #  a été remplacée par `appliquer_cloture` dès la 0004. La signaler
    #  reviendrait à demander de réparer du code mort — et pire, à noyer
    #  les vraies fautes dans du bruit qu'on apprend à ignorer.
    suppression = re.compile(
        r"drop\s+function\s+(?:if\s+exists\s+)?(\w+)", re.I)
    for nom_fichier, texte in textes:
        for m in suppression.finditer(hors_des_fonctions(texte)):
            corps.pop(m.group(1).lower(), None)
        for m in entete.finditer(texte):
            #  Du nom de la fonction jusqu'au $$ de clôture : on ne sait
            #  pas découper le SQL, mais on sait où une fonction finit.
            fin = texte.find("$$", texte.find("$$", m.end()) + 2)
            corps[m.group(1).lower()] = (
                nom_fichier, texte[m.start():fin if fin > 0 else len(texte)])
    return corps


def colonnes_des_inserts(corps):
    """Chaque `insert into <table> (<colonnes>)` du corps."""
    trouves = []
    for m in re.finditer(r"insert\s+into\s+(\w+)\s*\(([^)]*)\)", corps, re.I):
        colonnes = {c.strip().lower()
                    for c in m.group(2).split(",") if c.strip()}
        trouves.append((m.group(1).lower(), colonnes))
    return trouves


def main(dossier=None, minimum=None):
    minimum = MINIMUM_DE_FONCTIONS if minimum is None else minimum
    fichiers = sorted(Path(dossier or MIGRATIONS).glob("*.sql"))
    if not fichiers:
        print("colonnes-oubliées : aucune migration lue — je ne conclus pas.")
        return 1
    textes = [(f.name, f.read_text(encoding="utf-8")) for f in fichiers]

    pieges = pieges_par_table(textes)
    fonctions = dernier_corps_des_fonctions(textes)

    if len(fonctions) < minimum:
        print(f"colonnes-oubliées : {len(fonctions)} fonction(s) lue(s), "
              f"moins que les {minimum} attendues — la lecture "
              "est cassée, je ne conclus pas.")
        return 1

    fautes = []
    utilisees = set()
    for nom, (fichier, corps) in sorted(fonctions.items()):
        for table, colonnes in colonnes_des_inserts(corps):
            for piege in pieges.get(table, []):
                if piege in colonnes:
                    continue
                if (nom, table, piege) in TOLERE:
                    utilisees.add((nom, table, piege))
                    continue
                fautes.append(
                    f"  {nom}() insère dans {table} sans remplir "
                    f"« {piege} » (colonne not null à défaut)\n"
                    f"    dernière définition : {fichier}")

    #  Une tolérance qui ne sert plus est une tolérance qui ment : elle
    #  dit « ce trou est connu » pour un trou qui n'existe pas, et elle
    #  couvrirait le vrai le jour où il reviendra.
    for cle in TOLERE:
        if cle not in utilisees:
            fautes.append(
                f"  tolérance inutile : {cle[0]}() n'insère plus dans "
                f"{cle[1]} sans « {cle[2]} » — à retirer de TOLERE")

    if fautes:
        print(f"colonnes-oubliées : {len(fautes)} faute(s).")
        print("\n".join(fautes))
        return 1

    total = sum(len(c) for c in pieges.values())
    print(f"colonnes-oubliées : {len(fonctions)} fonctions, "
          f"{total} colonne(s) à défaut surveillée(s) — rien à signaler.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
