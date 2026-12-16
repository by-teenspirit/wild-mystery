#!/usr/bin/env python3
"""Génère `outils/sonde-des-migrations.sql` depuis les migrations.

── POURQUOI UN GÉNÉRATEUR ───────────────────────────────────────────

La sonde écrite à la main s'arrêtait à la **0025 sur 124**. Elle a
donc passé quatre-vingt-dix-neuf migrations à dire « ✓ appliquée »
sur un dixième de la base et rien du reste — autrement dit à répondre
« tout va bien » à une question qu'elle ne posait plus.

C'est le défaut des listes tenues à la main : elles ne vieillissent
pas d'un coup, elles vieillissent sans prévenir. Un générateur lit
`supabase/migrations/` et ne peut pas être en retard sur lui.

── CE QU'ELLE MESURE ────────────────────────────────────────────────

Pour chaque migration, les objets qu'elle CRÉE et qu'on retrouve en
base : fonctions, colonnes ajoutées, tables. La sonde ne rend que ce
qui MANQUE — une base à jour tient en une ligne, et c'est ce qui la
rend lisible le jour où elle crie.

── CE QU'ELLE NE MESURE PAS ─────────────────────────────────────────

Le CORPS des fonctions. Une fonction peut exister sous son nom avec
le code d'il y a vingt migrations : c'est exactement ce qui est arrivé
le 10 décembre, `mon_sujet` portant déjà `'pseudos', v_pseudos` alors
que la table de suivi s'arrêtait vingt migrations plus tôt. La sonde
dit « où en est la base », pas « la base dit-elle la même chose que le
dépôt ». Pour ça il faut rejouer les migrations, et c'est le CI.
"""
import glob
import os
import re

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SORTIE = os.path.join(RACINE, "outils", "sonde-des-migrations.sql")

fonctions, colonnes, tables = {}, {}, {}
for chemin in sorted(glob.glob(os.path.join(RACINE, "supabase/migrations/*.sql"))):
    numero = os.path.basename(chemin)[:4]
    #  LES COMMENTAIRES D'ABORD. Ce dépôt en est plein, et plusieurs
    #  CITENT un `create function` pour expliquer ce qu'ils ne font
    #  pas. Une sonde qui exigerait une fonction nommée dans une
    #  explication crierait sur une base parfaitement à jour.
    texte = re.sub(r"--.*", "", open(chemin, encoding="utf-8").read())
    for m in re.finditer(
        r"create (?:or replace )?function\s+(?:public\.)?([a-z0-9_]+)\s*\(", texte, re.I
    ):
        fonctions.setdefault(m.group(1), numero)
    for m in re.finditer(
        r"alter table\s+(?:public\.)?([a-z0-9_]+)\s+add column(?:\s+if not exists)?\s+([a-z0-9_]+)",
        texte,
        re.I,
    ):
        colonnes.setdefault((m.group(1), m.group(2)), numero)
    for m in re.finditer(
        r"create table(?:\s+if not exists)?\s+(?:public\.)?([a-z0-9_]+)", texte, re.I
    ):
        tables.setdefault(m.group(1), numero)

    #  ── ET CE QUI A ÉTÉ DÉFAIT DEPUIS ──────────────────────────────
    #
    #  Une fonction créée par la 0001 puis SUPPRIMÉE par la 0004 n'a
    #  aucune raison d'être en base aujourd'hui. Sans ceci, la sonde
    #  réclamait `cloturer`, `pensions_a_rendre` et `servir_commande`
    #  sur une base parfaitement à jour — trois cris pour rien, et
    #  trois cris pour rien suffisent à ce qu'on arrête de la lire.
    #
    #  L'ORDRE DE LECTURE SUFFIT : les migrations sont numérotées et
    #  lues dans l'ordre, donc un `drop` vu ici est forcément
    #  postérieur à la création qu'il annule.
    for m in re.finditer(
        r"drop function(?:\s+if exists)?\s+(?:public\.)?([a-z0-9_]+)", texte, re.I
    ):
        fonctions.pop(m.group(1), None)
    for m in re.finditer(
        r"drop table(?:\s+if exists)?\s+(?:public\.)?([a-z0-9_]+)", texte, re.I
    ):
        tables.pop(m.group(1), None)
    for m in re.finditer(
        r"alter table\s+(?:public\.)?([a-z0-9_]+)\s+drop column(?:\s+if exists)?\s+([a-z0-9_]+)",
        texte,
        re.I,
    ):
        colonnes.pop((m.group(1), m.group(2)), None)


def citer(mot: str) -> str:
    return "'" + mot.replace("'", "''") + "'"


lignes = []
for nom, numero in sorted(fonctions.items(), key=lambda x: (x[1], x[0])):
    lignes.append(f"  ({citer(numero)}, 'fonction', {citer(nom)}, '')")
for (table, colonne), numero in sorted(colonnes.items(), key=lambda x: (x[1], x[0])):
    lignes.append(f"  ({citer(numero)}, 'colonne', {citer(table)}, {citer(colonne)})")
for nom, numero in sorted(tables.items(), key=lambda x: (x[1], x[0])):
    lignes.append(f"  ({citer(numero)}, 'table', {citer(nom)}, '')")

sql = f"""--  Où en est la base ? — SONDE ENGENDRÉE, NE PAS ÉDITER
--
--  Régénérer : python3 outils/sonde-des-migrations.py
--  La règle 48 du garde-fou refuse qu'elle prenne du retard.
--
--  À COLLER DANS L'ÉDITEUR SQL DE SUPABASE, sans rien sélectionner.
--  ELLE NE MODIFIE RIEN : trois lectures du catalogue.
--
--  Elle ne rend QUE CE QUI MANQUE. Une base à jour rend une seule
--  ligne, « la base porte les 0001 à {max(list(fonctions.values()) + list(tables.values()))} ».
--
--  {len(lignes)} repères, tirés de {len(glob.glob(os.path.join(RACINE, "supabase/migrations/*.sql")))} migrations.

with attendu (migration, genre, nom, detail) as (values
{",\n".join(lignes)}
),
manquant as (
  select * from attendu a
  where case a.genre
    when 'fonction' then
      not exists (select 1 from pg_proc p
                   join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'public' and p.proname = a.nom)
    when 'colonne' then
      not exists (select 1 from information_schema.columns
                   where table_schema = 'public'
                     and table_name = a.nom and column_name = a.detail)
    when 'table' then
      not exists (select 1 from information_schema.tables
                   where table_schema = 'public' and table_name = a.nom)
  end
)
select coalesce(
  (select string_agg(ligne, e'\\n' order by ligne) from (
     select '  ' || migration || ' · ' || genre || ' ' || nom
            || case when detail <> '' then '.' || detail else '' end as ligne
       from manquant
   ) x),
  'la base porte les 0001 à {max(list(fonctions.values()) + list(tables.values()))} — rien ne manque'
) as "où en est la base";
"""

with open(SORTIE, "w", encoding="utf-8") as f:
    f.write(sql)
print(f"{len(lignes)} repères écrits dans outils/sonde-des-migrations.sql")
