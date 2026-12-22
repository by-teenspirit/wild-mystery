#!/usr/bin/env python3
"""Règle 55 · Une migration repart de la dernière version de ce qu'elle réécrit.

── CE QUI S'EST PASSÉ ───────────────────────────────────────────────

22 décembre 2026, deux conversations en même temps :

  · la 0134 a reposé `appliquer_cloture` depuis une base où la 0132
    n'existait pas encore : la clôture ne posait plus les œufs ;
  · la 0135 (née 0133 dans l'autre conversation) a reposé
    `faire_eclore` sans la ligne d'origine que la 0134 venait d'y
    mettre ;
  · et deux fichiers portaient le numéro 0133 : `db push` a refusé.

Aucun essai n'a rougi. Une fonction réécrite depuis une vieille copie
reste une fonction valide.

── LA RÈGLE ─────────────────────────────────────────────────────────

À partir de la 0137 (la 0136, qui répare tout ça, était déjà poussée),
toute migration qui REDÉFINIT une fonction déjà
définie le dit, dans le bloc de commentaires juste au-dessus :

    --  repart de la 0132

Le garde-fou vérifie que la 0132 est bien la DERNIÈRE migration à
avoir défini cette fonction. Si une autre conversation en a glissé une
entre-temps, la règle crie et nomme laquelle.

Revenir volontairement en arrière se dit aussi :

    --  repart de la 0132, défait la 0134

Chaque migration sautée doit être nommée.

Et deux migrations ne portent jamais le même numéro.
"""
from __future__ import annotations

import re
import sys
from dataclasses import dataclass
from pathlib import Path

SEUIL = "0137"

_CREATION = re.compile(
    r"^[ \t]*create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z0-9_]+)\s*\(",
    re.I | re.M,
)
_SUPPRESSION = re.compile(
    r"drop\s+function(?:\s+if\s+exists)?\s+(?:public\.)?([a-z0-9_]+)", re.I
)
_REPART = re.compile(r"repart\s+de\s+(?:la\s+)?(\d{4})", re.I)
_DEFAIT = re.compile(r"défait\s+(?:la\s+|les\s+)?((?:\d{4}(?:\s*(?:,|et)\s*)?)+)", re.I)


@dataclass(frozen=True)
class Definition:
    numero: str
    fichier: str
    fonction: str
    repart_de: str | None
    defait: frozenset[str]


def _sans_commentaires(texte: str) -> str:
    return re.sub(r"--[^\n]*", lambda m: " " * len(m.group(0)), texte)


def _commentaire_au_dessus(texte: str, debut: int) -> str:
    lignes = texte[:debut].split("\n")[:-1]
    bloc: list[str] = []
    for ligne in reversed(lignes):
        nette = ligne.strip()
        if nette.startswith("--"):
            bloc.append(nette)
        elif nette == "" and not bloc:
            continue
        else:
            break
    return "\n".join(reversed(bloc))


def lire_migration(numero: str, fichier: str, texte: str):
    """Rend, dans l'ordre du fichier, les définitions et les suppressions."""
    propre = _sans_commentaires(texte)
    evenements = []
    for m in _CREATION.finditer(propre):
        bloc = _commentaire_au_dessus(texte, m.start())
        repart = _REPART.search(bloc)
        defait = set()
        for d in _DEFAIT.finditer(bloc):
            defait.update(re.findall(r"\d{4}", d.group(1)))
        evenements.append((m.start(), "definit", Definition(
            numero, fichier, m.group(1).lower(),
            repart.group(1) if repart else None, frozenset(defait),
        )))
    for m in _SUPPRESSION.finditer(propre):
        evenements.append((m.start(), "supprime", m.group(1).lower()))
    evenements.sort(key=lambda e: e[0])
    return [(genre, objet) for _, genre, objet in evenements]


def numeros_en_double(fichiers: list[str]) -> list[str]:
    vus: dict[str, list[str]] = {}
    for f in fichiers:
        vus.setdefault(f[:4], []).append(f)
    return [
        f"deux migrations portent le numéro {n} : {', '.join(sorted(fs))}"
        for n, fs in sorted(vus.items()) if len(fs) > 1
    ]


def fautes_de_reecriture(migrations: list[tuple[str, str]], seuil: str = SEUIL) -> list[str]:
    """`migrations` : (nom du fichier, texte), dans n'importe quel ordre."""
    historique: dict[str, list[str]] = {}
    fautes: list[str] = []
    for fichier, texte in sorted(migrations):
        numero = fichier[:4]
        for genre, objet in lire_migration(numero, fichier, texte):
            if genre == "supprime":
                historique.pop(objet, None)
                continue
            d: Definition = objet
            anterieures = [n for n in historique.get(d.fonction, []) if n != numero]
            historique.setdefault(d.fonction, []).append(numero)
            if numero < seuil or not anterieures:
                continue
            derniere = anterieures[-1]
            if d.repart_de is None:
                fautes.append(
                    f"{fichier} redéfinit {d.fonction} sans dire d'où elle repart"
                    f" : la dernière version est celle de la {derniere}."
                    f" Écris « --  repart de la {derniere} » au-dessus, après"
                    f" avoir vérifié que tu pars bien de celle-là."
                )
                continue
            if d.repart_de not in anterieures:
                fautes.append(
                    f"{fichier} dit que {d.fonction} repart de la {d.repart_de},"
                    f" qui ne la définit pas (versions : {', '.join(anterieures)})."
                )
                continue
            sautees = sorted({n for n in anterieures if n > d.repart_de})
            oubliees = [n for n in sautees if n not in d.defait]
            if oubliees:
                qui = (f"la {oubliees[0]} l'a réécrite" if len(oubliees) == 1
                       else f"les {', '.join(oubliees[:-1])} et {oubliees[-1]} l'ont réécrite")
                fautes.append(
                    f"{fichier} réécrit {d.fonction} depuis la {d.repart_de},"
                    f" mais {qui} depuis : ce travail serait effacé. Repars de"
                    f" la {derniere}, ou écris « défait la {', '.join(oubliees)} »"
                    f" si c'est voulu."
                )
    return fautes


def main(racine: Path) -> int:
    dossier = racine / "supabase" / "migrations"
    chemins = sorted(dossier.glob("*.sql"))
    fautes = numeros_en_double([c.name for c in chemins])
    fautes += fautes_de_reecriture(
        [(c.name, c.read_text(encoding="utf-8")) for c in chemins]
    )
    for f in fautes:
        print(f"::error::{f}")
    if not fautes:
        print(f"   {len(chemins)} migrations, numéros uniques, réécritures à jour depuis la {SEUIL}")
    return 1 if fautes else 0


if __name__ == "__main__":
    sys.exit(main(Path(__file__).resolve().parent.parent))
