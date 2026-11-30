#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/les-identifiants.py — les numéros, pour le staff
#
#  Lancement :  python3 outils/les-identifiants.py
#
#  « Tu peux me faire un sujet avec un tableau avec la liste des
#  talents + l'ID, et la liste des pokémons + l'ID ? » — 30 novembre.
#
#  ── POURQUOI ILS LUI MANQUENT ──────────────────────────────────────
#
#  `valider_le_personnage` prend `starter` et `talentId` en NUMÉROS. La
#  fiche porte bien l'espèce — `<wmf-s-id>10238</wmf-s-id>` — mais la
#  feuille la cache (« l'afficher mettrait "25" au milieu de la carte
#  du Pokémon »), et les talents ne sont pas en base du tout : ils
#  vivent dans `data/talents.json` depuis la 0063.
#
#  Le bouton de validation finira par résoudre les deux tout seul.
#  D'ici là, et pour les fois où l'on valide à la main, voici les deux
#  listes.
#
#  ── GÉNÉRÉES, JAMAIS RECOPIÉES ─────────────────────────────────────
#
#  955 espèces et 260 talents : une liste tapée à la main serait fausse
#  le jour de sa naissance. Elles sortent de `data/especes.json` et de
#  `data/talents.json`, les mêmes fichiers que le reste du forum lit.
#  Relancer ce script suffit à les remettre d'accord.
#
#  ── NI `<pre>` NI `<table>` ────────────────────────────────────────
#
#  `pre` n'est pas dans la liste blanche de Forumactif (doc 03 § 9.6).
#  `table` y est, mais « je veux pas de tableau, que du flexbox » :
#  deux colonnes en flex disent la même chose, et se replient toutes
#  seules sur un téléphone.
#
#  ── ET EN PLUSIEURS MESSAGES ───────────────────────────────────────
#
#  Un message de Forumactif ne tient pas 955 lignes. Le script coupe
#  les espèces par tranches et écrit un fichier par message, dans
#  l'ordre où ils se collent.
# ════════════════════════════════════════════════════════════════════

import html
import json
import pathlib

R = pathlib.Path(__file__).resolve().parent.parent
T = R / "templates"

#  LA TAILLE D'UNE TRANCHE. Mesurée : une ligne pèse ~95 caractères de
#  balisage, donc 300 lignes font ~29 ko — large sous la limite d'un
#  message, et c'est une page qu'on parcourt encore à l'œil.
PAR_MESSAGE = 300


def lignes(paires):
    out = []
    for nom, numero in paires:
        out.append(
            '<div class="wm-ids__ligne">'
            f'<span class="wm-ids__nom">{html.escape(nom)}</span>'
            f'<span class="wm-ids__num">{numero}</span>'
            "</div>"
        )
    return "".join(out)


def carte(titre, soustitre, chapeau, paires):
    return (
        '<div class="wm-annonce">'
        f'<h2 class="wm-annonce__titre"><span class="wm-annonce__soustitre">{html.escape(soustitre)}</span>{html.escape(titre)}</h2>'
        f'<p class="wm-annonce__texte">{chapeau}</p>'
        f'<div class="wm-ids">{lignes(paires)}</div>'
        "</div>"
    )


#  ── LES TALENTS ────────────────────────────────────────────────────
talents = {}
for liste in json.loads((R / "data" / "talents.json").read_text("utf-8"))["talents"].values():
    for t in liste:
        talents[t["id"]] = t["nom"]
par_nom = sorted(talents.items(), key=lambda kv: kv[1].lower())

(T / "ids-des-talents.a-coller.min.html").write_text(
    carte(
        "Les talents et leurs numéros",
        "Pour valider",
        f"Les {len(par_nom)} talents du jeu, par ordre alphabétique. "
        "Le numéro est celui que <strong>talentId</strong> attend. "
        "Un Pokémon n'a droit qu'aux talents de son espèce : la fiche de présentation "
        "ne propose que ceux-là, donc celui qu'on y lit est toujours bon.",
        [(nom, num) for num, nom in par_nom],
    ) + "\n",
    encoding="utf-8",
)
print(f"   ids-des-talents — {len(par_nom)} talents")

#  ── LES ESPÈCES ────────────────────────────────────────────────────
especes = json.loads((R / "data" / "especes.json").read_text("utf-8"))["especes"]
par_nom = sorted(((nom, int(num)) for num, nom in especes.items()), key=lambda kv: kv[0].lower())

tranches = [par_nom[i:i + PAR_MESSAGE] for i in range(0, len(par_nom), PAR_MESSAGE)]
for i, tranche in enumerate(tranches, 1):
    nom_fichier = f"ids-des-especes-{i}.a-coller.min.html"
    chapeau = (
        f"Les {len(par_nom)} espèces du Pokédex de Rhode, par ordre alphabétique — "
        f"message {i} sur {len(tranches)}, de <strong>{html.escape(tranche[0][0])}</strong> "
        f"à <strong>{html.escape(tranche[-1][0])}</strong>. "
        "Le numéro est celui que <strong>starter</strong> attend. "
        "Les formes régionales portent leur nom en entier et un numéro à part."
        if i == 1 else
        f"Suite — de <strong>{html.escape(tranche[0][0])}</strong> à "
        f"<strong>{html.escape(tranche[-1][0])}</strong>."
    )
    (T / nom_fichier).write_text(
        carte("Les espèces et leurs numéros", f"Pour valider · {i}/{len(tranches)}", chapeau, tranche) + "\n",
        encoding="utf-8",
    )
    print(f"   {nom_fichier} — {len(tranche)} espèces, {len((T / nom_fichier).read_text('utf-8'))} caractères")
