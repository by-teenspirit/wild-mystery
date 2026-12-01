#!/usr/bin/env python3
"""Écrit la planche des cent CT, à regarder avant de les mettre en jeu.

« Tu peux me faire un tableau avec les sprites des CT, le nom de la CT,
son numéro et ce qu'elle fait ? » — 1er décembre.

PAS UN TABLEAU, DES CARTES. « Je veux pas de tableau, que du flexbox »
tient aussi ici : cent lignes de six colonnes ne se lisent pas, et la
phrase d'effet y serait écrasée dans une cellule.

LE DISQUE EST DESSINÉ, PAS TÉLÉCHARGÉ. Dans les jeux une CT est un
disque de la couleur de son type — dix-huit dessins pour cent machines.
Les couleurs sortent de `panneau-admin/jetons.css`, les mêmes que les
pastilles du forum, et le disque est un SVG de six formes. Aller
chercher cent images officielles pour dix-huit couleurs qu'on a déjà
serait du travail en plus ET de l'art qui ne nous appartient pas.

    python3 outils/ct-planche.py [sortie.html]
"""

import html
import json
import pathlib
import re
import sys

R = pathlib.Path(__file__).resolve().parent.parent
JETONS = R / "panneau-admin/jetons.css"
CT = R / "data/ct.json"

ORDRE_DES_TYPES = [
    "normal", "combat", "vol", "poison", "sol", "roche", "insecte", "spectre",
    "acier", "feu", "eau", "plante", "electrik", "psy", "glace", "dragon",
    "tenebres", "fee",
]
TYPES_ECRITS = {
    "normal": "Normal", "combat": "Combat", "vol": "Vol", "poison": "Poison",
    "sol": "Sol", "roche": "Roche", "insecte": "Insecte", "spectre": "Spectre",
    "acier": "Acier", "feu": "Feu", "eau": "Eau", "plante": "Plante",
    "electrik": "Électrik", "psy": "Psy", "glace": "Glace", "dragon": "Dragon",
    "tenebres": "Ténèbres", "fee": "Fée",
}
CATEGORIES_ECRITES = {
    "physique": "Physique", "speciale": "Spéciale", "statut": "Statut",
}


def couleurs_des_types():
    """Les trente-six jetons de type, clairs et sombres, tels quels.

    ON LES COPIE DEPUIS LA CHARTE plutôt que de les réécrire : la
    planche doit montrer les couleurs que le forum montrera. Le bloc
    clair est le premier du fichier, le sombre vient après `[data-theme`.
    """
    texte = JETONS.read_text(encoding="utf-8")
    coupe = texte.index("body.wm-sombre {")
    motif = re.compile(r"--wm-type-([a-z]+)-(fond|texte):\s*(#[0-9a-fA-F]{3,8})")
    clair = {(m[0], m[1]): m[2] for m in motif.findall(texte[:coupe])}
    sombre = {(m[0], m[1]): m[2] for m in motif.findall(texte[coupe:])}
    manquants = [t for t in ORDRE_DES_TYPES if (t, "fond") not in clair or (t, "fond") not in sombre]
    if manquants:
        raise SystemExit(f"jetons de type manquants : {manquants}")
    return clair, sombre


def chiffre(n):
    """1 240 et pas 1240 — espace fine insécable, comme partout ailleurs."""
    return f"{n:,}".replace(",", " ")


def disque(ct):
    """Le disque de la CT : son numéro posé sur la couleur de son type."""
    return (
        '<svg class="ct-disque" viewBox="0 0 64 64" role="img" '
        f'aria-label="Disque de type {TYPES_ECRITS[ct["type"]]}">'
        '<circle cx="32" cy="32" r="30" class="ct-disque__bord"/>'
        '<circle cx="32" cy="32" r="25" class="ct-disque__corps"/>'
        '<path d="M32 7 A25 25 0 0 1 57 32 L50 32 A18 18 0 0 0 32 14 Z" '
        'class="ct-disque__reflet"/>'
        '<circle cx="32" cy="32" r="7.5" class="ct-disque__moyeu"/>'
        '<circle cx="32" cy="32" r="3" class="ct-disque__trou"/>'
        f'<text x="32" y="52" class="ct-disque__numero">{ct["numero"]:02d}</text>'
        "</svg>"
    )


def carte(ct):
    chiffres = []
    if ct["puissance"] is not None:
        chiffres.append(("Puissance", str(ct["puissance"])))
    if ct["precision"] is not None:
        chiffres.append(("Précision", f'{ct["precision"]} %'))
    if ct["pp"] is not None:
        chiffres.append(("PP", str(ct["pp"])))
    mesures = "".join(
        f'<div class="ct-mesure"><dt>{nom}</dt><dd>{valeur}</dd></div>'
        for nom, valeur in chiffres
    )
    return (
        f'<article class="ct" data-type="{ct["type"]}" '
        f'data-categorie="{ct["categorie"]}" data-prix="{ct["prix"]}" '
        f'data-offensive="{"oui" if ct["estOffensive"] else "non"}" '
        f'data-numero="{ct["numero"]}" '
        f'data-cherche="{html.escape(ct["nom"].lower())} ct{ct["numero"]:02d}">'
        f"{disque(ct)}"
        '<div class="ct__dit">'
        '<header class="ct__tete">'
        f'<h3 class="ct__nom">{html.escape(ct["nom"])}</h3>'
        f'<span class="ct__prix">{chiffre(ct["prix"])} ₽</span>'
        "</header>"
        '<p class="ct__etiquettes">'
        f'<span class="ct__type">{TYPES_ECRITS[ct["type"]]}</span>'
        f'<span class="ct__categorie">{CATEGORIES_ECRITES[ct["categorie"]]}</span>'
        "</p>"
        f'<p class="ct__effet">{html.escape(ct["effet"])}</p>'
        f'<dl class="ct__mesures">{mesures}</dl>'
        "</div></article>"
    )


def construire():
    donnees = json.loads(CT.read_text(encoding="utf-8"))
    cartes = donnees["ct"]
    clair, sombre = couleurs_des_types()

    def bloc(jeu):
        return "\n".join(
            f'  [data-type="{t}"] {{ --ct-fond: {jeu[(t, "fond")]}; '
            f'--ct-encre: {jeu[(t, "texte")]}; }}'
            for t in ORDRE_DES_TYPES
        )

    presents = [t for t in ORDRE_DES_TYPES if any(c["type"] == t for c in cartes)]
    filtres = "".join(
        f'<button type="button" class="filtre" data-filtre="{t}" '
        f'data-type="{t}">{TYPES_ECRITS[t]}</button>'
        for t in presents
    )
    offensives = sum(1 for c in cartes if c["estOffensive"])
    grille = "\n".join(carte(c) for c in cartes)

    jalons = {
        "types_clairs": bloc(clair),
        "types_sombres": bloc(sombre),
        "filtres": filtres,
        "grille": grille,
        "compte": str(donnees["compte"]),
        "offensives": str(offensives),
        "inertes": str(donnees["compte"] - offensives),
        "prix_min": chiffre(donnees["prixMin"]),
        "prix_max": chiffre(donnees["prixMax"]),
    }
    page = GABARIT
    for nom, valeur in jalons.items():
        jalon = f"@@{nom}@@"
        if jalon not in page:
            raise SystemExit(f"jalon absent du gabarit : {jalon}")
        page = page.replace(jalon, valeur)
    reste = re.findall(r"@@[a-z_]+@@", page)
    if reste:
        raise SystemExit(f"jalons jamais remplis : {sorted(set(reste))}")
    return page


GABARIT = """<title>Les cent CT de Rhode</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600&family=Nunito+Sans:wght@400;600;700&display=swap">
<style>
/*  La charte de Wild Mystery, pas une charte neuve : une planche de
    travail doit montrer les couleurs que le forum montrera. Jetons
    repris de panneau-admin/jetons.css.
    Mise en page : une barre d'outils collante, puis une grille de
    cartes qui se remplit — pas de tableau. */
:root {
  --fond-page: #eecfb5;
  --fond-surface: #fffbf7;
  --fond-haute: #fcf4ec;
  --encre: #2e2018;
  --encre-corps: #4e3b30;
  --encre-douce: #6e5749;
  --bord-fin: #eadacd;
  --bord-net: #d9c3b1;
  --terre: #8b4725;
  --bleu: #275e7a;
  --ombre: 0 1px 2px rgba(46, 32, 24, .07);
  --titre: "Fraunces", Georgia, "Times New Roman", serif;
  --corps: "Nunito Sans", "Segoe UI", system-ui, sans-serif;
@@types_clairs@@
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
    --fond-page: #1a1210;
    --fond-surface: #241a16;
    --fond-haute: #2e211c;
    --encre: #f2e4d8;
    --encre-corps: #dcc9ba;
    --encre-douce: #ae9585;
    --bord-fin: #3a2b24;
    --bord-net: #46332a;
    --terre: #e0906a;
    --bleu: #7fc2de;
    --ombre: 0 1px 2px rgba(0, 0, 0, .3);
@@types_sombres@@
  }
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --fond-page: #1a1210;
  --fond-surface: #241a16;
  --fond-haute: #2e211c;
  --encre: #f2e4d8;
  --encre-corps: #dcc9ba;
  --encre-douce: #ae9585;
  --bord-fin: #3a2b24;
  --bord-net: #46332a;
  --terre: #e0906a;
  --bleu: #7fc2de;
  --ombre: 0 1px 2px rgba(0, 0, 0, .3);
@@types_sombres@@
}

body {
  margin: 0;
  background: var(--fond-page);
  color: var(--encre-corps);
  font: 400 15px/1.6 var(--corps);
  -webkit-font-smoothing: antialiased;
}
.enveloppe {
  max-width: 1180px;
  margin: 0 auto;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  padding-block: 2.5rem 4rem;
}

/* ── l'ouverture ─────────────────────────────────────────────── */
.ouverture { display: flex; flex-direction: column; gap: .9rem; margin-bottom: 1.75rem; }
.ouverture h1 {
  margin: 0;
  font: 400 clamp(1.9rem, 5vw, 2.8rem)/1.1 var(--titre);
  font-variation-settings: "SOFT" 0, "WONK" 1;
  color: var(--encre);
  text-wrap: balance;
}
.ouverture p { margin: 0; max-width: 62ch; color: var(--encre-douce); }
.repere { display: flex; flex-wrap: wrap; gap: .4rem .5rem; list-style: none; margin: 0; padding: 0; }
.repere li {
  background: var(--fond-surface);
  border: 1px solid var(--bord-fin);
  border-radius: 999px;
  padding: .22rem .7rem;
  font-size: .8rem;
  color: var(--encre-corps);
  font-variant-numeric: tabular-nums;
}
.repere b { font-weight: 700; color: var(--encre); }

/* ── la barre d'outils ───────────────────────────────────────── */
.outils {
  position: sticky;
  top: env(safe-area-inset-top, 0px);
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .5rem .75rem;
  padding: .7rem 0;
  background: var(--fond-page);
  border-bottom: 1px solid var(--bord-net);
  margin-bottom: 1.5rem;
}
.outils label { font-size: .78rem; letter-spacing: .06em; text-transform: uppercase; color: var(--encre-douce); }
#cherche, #tri {
  font: inherit;
  font-size: .9rem;
  color: var(--encre);
  background: var(--fond-surface);
  border: 1px solid var(--bord-net);
  border-radius: 8px;
  padding: .4rem .65rem;
  min-width: 0;
}
#cherche { flex: 1 1 11rem; }
.filtres { display: flex; flex-wrap: wrap; gap: .3rem; flex: 1 1 100%; }
.filtre {
  font: inherit;
  font-size: .76rem;
  font-weight: 600;
  letter-spacing: .02em;
  cursor: pointer;
  border: 1px solid transparent;
  border-radius: 999px;
  padding: .2rem .62rem;
  background: var(--ct-fond, var(--fond-surface));
  color: var(--ct-encre, var(--encre-corps));
  opacity: .55;
  transition: opacity 120ms ease-out, border-color 120ms ease-out;
}
.filtre:hover { opacity: .85; }
.filtre[aria-pressed="true"] { opacity: 1; border-color: currentColor; }
.filtre--tous { background: var(--fond-surface); color: var(--encre-corps); }
:is(.filtre, #cherche, #tri):focus-visible { outline: 2px solid var(--bleu); outline-offset: 2px; }

/* ── la grille ───────────────────────────────────────────────── */
.grille { display: flex; flex-wrap: wrap; gap: .85rem; align-items: stretch; }
.ct {
  display: flex;
  gap: .85rem;
  flex: 1 1 320px;
  min-width: 0;
  max-width: 560px;
  background: var(--fond-surface);
  border: 1px solid var(--bord-fin);
  border-radius: 12px;
  padding: .85rem .95rem;
  box-shadow: var(--ombre);
}
.ct[hidden] { display: none; }
.ct__dit { display: flex; flex-direction: column; gap: .4rem; min-width: 0; flex: 1; }
.ct__tete { display: flex; align-items: baseline; justify-content: space-between; gap: .6rem; }
.ct__nom {
  margin: 0;
  font: 600 1.02rem/1.25 var(--titre);
  font-variation-settings: "SOFT" 0, "WONK" 1;
  color: var(--encre);
  min-width: 0;
}
.ct__prix {
  font-size: .82rem;
  font-weight: 700;
  color: var(--terre);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ct__etiquettes { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; }
.ct__type, .ct__categorie {
  font-size: .7rem;
  font-weight: 700;
  letter-spacing: .05em;
  text-transform: uppercase;
  border-radius: 999px;
  padding: .13rem .5rem;
}
.ct__type { background: var(--ct-fond); color: var(--ct-encre); }
.ct__categorie {
  background: var(--fond-haute);
  color: var(--encre-douce);
  border: 1px solid var(--bord-fin);
}
.ct__effet { margin: 0; font-size: .86rem; color: var(--encre-corps); }
.ct__mesures { display: flex; flex-wrap: wrap; gap: .25rem .9rem; margin: auto 0 0; padding-top: .2rem; }
.ct-mesure { display: flex; align-items: baseline; gap: .28rem; }
.ct-mesure dt {
  font-size: .68rem;
  letter-spacing: .06em;
  text-transform: uppercase;
  color: var(--encre-douce);
}
.ct-mesure dd {
  margin: 0;
  font-size: .84rem;
  font-weight: 700;
  color: var(--encre);
  font-variant-numeric: tabular-nums;
}

/* ── le disque ───────────────────────────────────────────────── */
.ct-disque { width: 56px; height: 56px; flex: 0 0 auto; }
.ct-disque__bord { fill: var(--ct-encre); }
.ct-disque__corps { fill: var(--ct-fond); }
.ct-disque__reflet { fill: #fff; opacity: .34; }
.ct-disque__moyeu { fill: var(--ct-encre); opacity: .22; }
.ct-disque__trou { fill: var(--fond-surface); }
.ct-disque__numero {
  /*  LE NUMÉRO DANS L'ENCRE DU TYPE, pas dans la couleur du papier :
      le corps du disque EST la couleur claire du type, et du crème
      sur du crème ne se voit pas — mesuré sur la première planche. */
  fill: var(--ct-encre);
  font: 700 15px var(--corps);
  text-anchor: middle;
  font-variant-numeric: tabular-nums;
}

.rien {
  flex: 1 1 100%;
  padding: 2rem 0;
  text-align: center;
  color: var(--encre-douce);
}
.compteur { margin: 1.25rem 0 0; font-size: .82rem; color: var(--encre-douce); }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>

<div class="enveloppe">
  <header class="ouverture">
    <h1>Les cent CT de Rhode</h1>
    <p>Les capacités techniques d'Épée/Bouclier, avec le prix que les jeux leur
      donnent. Le disque porte la couleur du type, comme les pastilles du forum.</p>
    <ul class="repere">
      <li><b>@@compte@@</b> machines</li>
      <li><b>@@offensives@@</b> offensives</li>
      <li><b>@@inertes@@</b> que le combat ne résout pas encore</li>
      <li>de <b>@@prix_min@@ ₽</b> à <b>@@prix_max@@ ₽</b></li>
    </ul>
  </header>

  <div class="outils">
    <label for="cherche">Chercher</label>
    <input id="cherche" type="search" placeholder="un nom, ou CT42" autocomplete="off">
    <label for="tri">Trier</label>
    <select id="tri">
      <option value="numero">par numéro</option>
      <option value="prix">du moins cher au plus cher</option>
      <option value="prix-bas">du plus cher au moins cher</option>
      <option value="nom">par nom</option>
      <option value="puissance">par puissance</option>
    </select>
    <div class="filtres">
      <button type="button" class="filtre filtre--tous" data-filtre="tous" aria-pressed="true">Tous</button>
      <button type="button" class="filtre filtre--tous" data-filtre="inertes">Inertes en combat</button>
      @@filtres@@
    </div>
  </div>

  <div class="grille" id="grille">
@@grille@@
    <p class="rien" id="rien" hidden>Aucune CT ne répond à ça.</p>
  </div>
  <p class="compteur" id="compteur"></p>
</div>

<script>
(function () {
  var grille = document.getElementById('grille');
  var cartes = Array.prototype.slice.call(grille.querySelectorAll('.ct'));
  var cherche = document.getElementById('cherche');
  var tri = document.getElementById('tri');
  var rien = document.getElementById('rien');
  var compteur = document.getElementById('compteur');
  var boutons = Array.prototype.slice.call(document.querySelectorAll('.filtre'));
  var choix = 'tous';

  var nombre = function (c, clef) { return parseInt(c.dataset[clef] || '0', 10); };
  var puissance = function (c) {
    var dd = c.querySelectorAll('.ct-mesure');
    for (var i = 0; i < dd.length; i++) {
      if (dd[i].querySelector('dt').textContent === 'Puissance') {
        return parseInt(dd[i].querySelector('dd').textContent, 10);
      }
    }
    return -1;
  };

  var TRIS = {
    'numero': function (a, b) { return nombre(a, 'numero') - nombre(b, 'numero'); },
    'prix': function (a, b) { return nombre(a, 'prix') - nombre(b, 'prix') || nombre(a, 'numero') - nombre(b, 'numero'); },
    'prix-bas': function (a, b) { return nombre(b, 'prix') - nombre(a, 'prix') || nombre(a, 'numero') - nombre(b, 'numero'); },
    'nom': function (a, b) {
      return a.querySelector('.ct__nom').textContent
        .localeCompare(b.querySelector('.ct__nom').textContent, 'fr');
    },
    'puissance': function (a, b) { return puissance(b) - puissance(a) || nombre(a, 'numero') - nombre(b, 'numero'); }
  };

  function rafraichir() {
    var mot = cherche.value.trim().toLowerCase().replace(/\\s+/g, '');
    var vus = 0;
    cartes.forEach(function (c) {
      var passeType = choix === 'tous'
        || (choix === 'inertes' ? c.dataset.offensive === 'non' : c.dataset.type === choix);
      var passeMot = mot === '' || c.dataset.cherche.replace(/\\s+/g, '').indexOf(mot) !== -1;
      c.hidden = !(passeType && passeMot);
      if (!c.hidden) vus++;
    });
    rien.hidden = vus !== 0;
    compteur.textContent = vus + (vus > 1 ? ' CT affichées' : ' CT affichée') + ' sur ' + cartes.length + '.';
  }

  function ranger() {
    var ordonnees = cartes.slice().sort(TRIS[tri.value]);
    ordonnees.forEach(function (c) { grille.insertBefore(c, rien); });
  }

  boutons.forEach(function (b) {
    b.addEventListener('click', function () {
      choix = b.dataset.filtre;
      boutons.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      rafraichir();
    });
  });
  cherche.addEventListener('input', rafraichir);
  tri.addEventListener('change', function () { ranger(); rafraichir(); });
  rafraichir();
}());
</script>
"""


def main():
    sortie = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "planches/les-cent-ct.html")
    sortie.parent.mkdir(parents=True, exist_ok=True)
    sortie.write_text(construire(), encoding="utf-8")
    print(f"   Planche des CT : {sortie} ({sortie.stat().st_size // 1024} ko)")


if __name__ == "__main__":
    main()
