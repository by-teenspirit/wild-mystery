#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/a-coller.py — la page des codes à coller
#
#      python3 outils/a-coller.py
#
#  Écrit `sortie/a-coller/` : une page et un fichier par collage. La
#  page se publie en artifact, les fichiers à côté d'elle.
#
#  ── POURQUOI ELLE NE SE CHARGEAIT PLUS ──────────────────────────────
#
#  « je n'arrive plus à charger la page des codes à coller sur WM »
#  — 7 décembre 2026.
#
#  L'ancienne page portait le code de chaque collage DANS LA PAGE, dans
#  un `<pre>` de 11 rem de haut avec `white-space: pre-wrap`. Pour dix-
#  huit collages, c'était 131 ko de HTML — et surtout, le navigateur
#  devait découper au mot et mettre en page SOIXANTE-CINQ MILLE
#  caractères de monospace par bloc, dix-huit fois, dans un cadre de
#  176 pixels de haut, avant de pouvoir afficher quoi que ce soit.
#
#  Le registre compte aujourd'hui SOIXANTE-QUINZE collages, et six cent
#  mille caractères. La même page serait restée blanche.
#
#  ── CE QU'ELLE FAIT À LA PLACE ──────────────────────────────────────
#
#  Le code n'est plus dans la page. Chaque collage est un fichier servi
#  à côté, et la page ne va le chercher QU'AU CLIC — pour le copier, ou
#  pour le montrer. La page elle-même ne pèse que sa liste : quelques
#  dizaines de kilo-octets, quel que soit le nombre de collages.
#
#  C'est aussi plus honnête : ce qu'on copie est le fichier du dépôt,
#  octet pour octet, et non une version ré-échappée au passage.
#
#  ── LE REGISTRE EST LA SOURCE ───────────────────────────────────────
#
#  `data/a-recoller.json` sait déjà quoi, où et quel fichier — c'est lui
#  que `outils/recoller.py` compare pour dire ce qui est en retard. La
#  page lit le même registre : ajouter un collage à un seul endroit le
#  fait apparaître dans les deux.
# ════════════════════════════════════════════════════════════════════

from __future__ import annotations

import hashlib
import html
import json
import pathlib
import shutil

R = pathlib.Path(__file__).resolve().parent.parent
SORTIE = R / "sortie" / "a-coller"

#  LA LIMITE DE FORUMACTIF, et elle est silencieuse : au-delà, le
#  message est coupé sans que rien ne le dise. La page la rappelle sur
#  chaque collage qui s'en approche.
LIMITE = 65535

#  ── L'ORDRE DES GROUPES ─────────────────────────────────────────────
#
#  Par OÙ ça se colle, et pas par ordre alphabétique : on ouvre le
#  panneau d'administration une fois et on y fait tout ce qu'il y a à y
#  faire, puis on passe au forum.
GROUPES = [
    ("pages", "Les pages HTML", "Panneau d'administration › Modules › HTML & JAVASCRIPT › Pages HTML"),
    ("services", "Les sujets de service", "Le premier message de chaque sujet, en mode source"),
    ("detente", "Les forums de détente", "Le premier message de chaque sujet, en mode source"),
    ("defier", "Les arènes et la Ligue", "Le premier message de chaque sujet, en mode source"),
    ("gabarits", "Les gabarits", "À garder sous la main — ils se recollent au besoin"),
    ("reference", "Les tables de référence", "Les sujets internes du staff"),
]


def groupe_de(cle: str, fichier: str) -> str:
    if fichier.startswith("pages/"):
        return "pages"
    if cle.startswith("detente-"):
        return "detente"
    if cle.startswith("defi-"):
        return "defier"
    if cle.startswith("ids-") or cle in {"carte-de-test"}:
        return "reference"
    if cle in {
        "annonce-du-staff", "demande-d-aide", "demande-de-partenariat",
        "contexte-ailleurs", "carte-dresseur", "obscurs",
    }:
        return "gabarits"
    return "services"


def main() -> int:
    registre = json.loads((R / "data/a-recoller.json").read_text(encoding="utf-8"))
    colles = registre["colles"]

    if SORTIE.exists():
        shutil.rmtree(SORTIE)
    (SORTIE / "codes").mkdir(parents=True)

    entrees: dict[str, list[dict]] = {g: [] for g, _, _ in GROUPES}
    trop_gros = 0
    for cle, c in colles.items():
        f = R / c["fichier"]
        if not f.exists():
            print(f"   absent, ignoré : {c['fichier']}")
            continue
        texte = f.read_text(encoding="utf-8")
        #  LE FICHIER EST SERVI TEL QUEL, en `.txt` pour que le
        #  navigateur ne tente pas de l'interpréter.
        (SORTIE / "codes" / f"{cle}.txt").write_text(texte, encoding="utf-8")
        taille = len(texte)
        if taille > LIMITE:
            trop_gros += 1
        entrees[groupe_de(cle, c["fichier"])].append({
            "cle": cle,
            "quoi": c.get("quoi", cle),
            "ou": c.get("ou", ""),
            "fichier": c["fichier"],
            "taille": taille,
            "constat": c.get("constat") or "",
            #  L'EMPREINTE DIT SI LE FORUM EST EN RETARD. Même calcul
            #  que `outils/recoller.py` : seize hexas du SHA-256.
            "etat": etat_de(c, texte),
        })

    for g in entrees:
        entrees[g].sort(key=lambda e: e["quoi"])

    (SORTIE / "index.html").write_text(page(entrees, trop_gros), encoding="utf-8")
    total = sum(len(v) for v in entrees.values())
    print(f"   à coller : {total} collages dans sortie/a-coller/")
    if trop_gros:
        print(f"   ⚠ {trop_gros} dépassent les {LIMITE} caractères de Forumactif")
    return 0


def etat_de(c: dict, texte: str) -> str:
    pose = c.get("empreinte")
    if pose is None:
        return "jamais confirmé"
    maintenant = hashlib.sha256(texte.encode("utf-8")).hexdigest()[:16]
    return "à jour" if pose == maintenant else "à recoller"


def nombre(n: int) -> str:
    """Un nombre avec des espaces fines, comme on l'écrit en français."""
    return f"{n:,}".replace(",", " ")


def carte(e: dict) -> str:
    marge = LIMITE - e["taille"]
    if e["taille"] > LIMITE:
        note = (
            f'<p class="carte__note carte__note--rouge">Ce collage fait '
            f'{nombre(e["taille"])} caractères, soit {nombre(-marge)} de TROP. '
            f"Forumactif coupera sans rien dire.</p>"
        )
    elif marge < 3000:
        note = (
            f'<p class="carte__note">Il reste {nombre(marge)} caractères de marge '
            f"sous la limite de Forumactif. N'ajoute rien à la main.</p>"
        )
    else:
        note = ""
    constat = (
        f'<p class="carte__constat">{html.escape(e["constat"])}</p>'
        if e["constat"] else ""
    )
    return f"""<article class="carte" data-cle="{e['cle']}">
<header class="carte__tete">
<label class="carte__fait"><input type="checkbox" class="fait"><span>collé</span></label>
<h3 class="carte__titre">{html.escape(e['quoi'])}</h3>
<span class="carte__etat" data-etat="{e['etat']}">{e['etat']}</span>
</header>
<p class="carte__ou">{html.escape(e['ou'])}</p>
{constat}{note}
<div class="carte__barre">
<button type="button" class="copier" data-cle="{e['cle']}">Copier le code</button>
<button type="button" class="voir" data-cle="{e['cle']}" aria-expanded="false">Voir</button>
<span class="carte__taille">{nombre(e['taille'])} caractères</span>
<code class="carte__fichier">{html.escape(e['fichier'])}</code>
</div>
<pre class="src" hidden></pre>
</article>"""


def page(entrees: dict[str, list[dict]], trop_gros: int) -> str:
    total = sum(len(v) for v in entrees.values())
    sections = []
    for cle, titre, ou in GROUPES:
        liste = entrees.get(cle, [])
        if not liste:
            continue
        sections.append(
            f'<section class="groupe" id="g-{cle}">'
            f'<h2 class="groupe__titre">{html.escape(titre)} '
            f'<span class="groupe__compte">{len(liste)}</span></h2>'
            f'<p class="groupe__ou">{html.escape(ou)}</p>'
            f'<div class="pile">{"".join(carte(e) for e in liste)}</div>'
            f"</section>"
        )
    alerte = (
        f'<p class="alerte">{trop_gros} collage(s) dépassent les '
        f"{nombre(LIMITE)} caractères que Forumactif accepte. Ils sont marqués "
        f"en rouge&nbsp;: il faut les couper en deux messages.</p>"
        if trop_gros else ""
    )
    sommaire = " · ".join(
        f'<a href="#g-{c}">{html.escape(t)}</a>'
        for c, t, _ in GROUPES if entrees.get(c)
    )
    return f"""<title>À coller sur Wild Mystery</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Nunito+Sans:wght@400;600;700&display=swap">
<style>
:root {{
  --sable: #eecfb5; --surface: #fffbf7; --haute: #fcf4ec;
  --encre: #2e2018; --corps: #4e3b30; --doux: #6e5749; --bord: #eadacd;
  --bleu: #275e7a; --terre: #8b4725; --rouge: #9a2f2f;
  --titre: "Fraunces", Georgia, serif;
  --texte: "Nunito Sans", "Segoe UI", system-ui, sans-serif;
}}
@media (prefers-color-scheme: dark) {{
  :root:not([data-theme="light"]) {{
    --sable: #2a1d16; --surface: #352620; --haute: #3d2c25;
    --encre: #f6ece3; --corps: #e2d2c6; --doux: #b49c8c; --bord: #4a362d;
    --bleu: #7fb6d2; --terre: #d99a6c; --rouge: #e08a8a; color-scheme: dark;
  }}
}}
:root[data-theme="dark"] {{
  --sable: #2a1d16; --surface: #352620; --haute: #3d2c25;
  --encre: #f6ece3; --corps: #e2d2c6; --doux: #b49c8c; --bord: #4a362d;
  --bleu: #7fb6d2; --terre: #d99a6c; --rouge: #e08a8a; color-scheme: dark;
}}
* {{ box-sizing: border-box; }}
body {{
  background: var(--sable); color: var(--corps);
  font-family: var(--texte); font-size: 15px; line-height: 1.6;
}}
.page {{
  max-width: 68rem; margin-inline: auto;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  padding-block: 2.5rem 4rem;
}}
h1 {{
  margin: 0; color: var(--encre); font-family: var(--titre);
  font-size: clamp(1.7rem, 1.2rem + 2vw, 2.4rem); font-weight: 700;
  line-height: 1.15; text-wrap: balance;
}}
.chapo {{ max-width: 62ch; margin: .6rem 0 1.5rem; color: var(--doux); }}
.alerte {{
  max-width: 62ch; padding: .7rem .9rem; border-radius: 8px;
  margin: 0 0 1.5rem; background: var(--surface); color: var(--rouge);
  font-weight: 600;
}}
.sommaire {{ margin: 0 0 2.5rem; font-size: .88rem; }}
.sommaire a {{ color: var(--bleu); }}
.groupe {{ margin-bottom: 2.75rem; scroll-margin-top: 1rem; }}
.groupe__titre {{
  display: flex; align-items: baseline; gap: .6rem; margin: 0;
  color: var(--encre); font-family: var(--titre); font-size: 1.3rem; font-weight: 600;
}}
.groupe__compte {{
  color: var(--bleu); font-family: var(--texte); font-size: .8rem;
  font-variant-numeric: tabular-nums; font-weight: 700;
}}
.groupe__ou {{ margin: .15rem 0 1rem; color: var(--doux); font-size: .82rem; }}
.pile {{ display: flex; flex-direction: column; gap: .75rem; }}
.carte {{
  min-width: 0; padding: .9rem 1rem; border: 1px solid var(--bord);
  border-radius: 10px; background: var(--surface);
}}
.carte:has(.fait:checked) {{ opacity: .5; background: var(--haute); }}
.carte__tete {{ display: flex; flex-wrap: wrap; align-items: baseline; gap: .5rem .85rem; }}
.carte__fait {{
  display: inline-flex; align-items: center; gap: .35rem; cursor: pointer;
  color: var(--doux); font-size: .72rem; letter-spacing: .05em; text-transform: uppercase;
}}
.carte__fait input {{ width: 17px; height: 17px; accent-color: var(--bleu); }}
.carte__titre {{
  margin: 0; color: var(--encre); font-family: var(--titre);
  font-size: 1.05rem; font-weight: 600;
}}
.carte__etat {{
  margin-left: auto; color: var(--doux); font-size: .72rem;
  letter-spacing: .04em; text-transform: uppercase;
}}
.carte__etat[data-etat="à recoller"] {{ color: var(--terre); font-weight: 700; }}
.carte__ou {{ margin: .35rem 0 0; font-size: .85rem; word-break: break-word; }}
.carte__constat {{ margin: .4rem 0 0; color: var(--doux); font-size: .8rem; }}
.carte__note {{
  padding: .45rem .7rem; border-radius: 7px; margin: .5rem 0 0;
  background: var(--haute); color: var(--terre); font-size: .82rem;
}}
.carte__note--rouge {{ color: var(--rouge); font-weight: 600; }}
.carte__barre {{ display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; margin-top: .7rem; }}
.copier, .voir {{
  min-height: 40px; padding: 0 .9rem; border: 1px solid var(--bleu);
  border-radius: 8px; font-family: inherit; font-size: .85rem;
  font-weight: 700; cursor: pointer;
}}
.copier {{ background: var(--bleu); color: var(--surface); }}
.voir {{ background: transparent; color: var(--bleu); }}
.copier[data-ok] {{ border-color: var(--terre); background: var(--terre); }}
.carte__taille {{ color: var(--doux); font-size: .78rem; font-variant-numeric: tabular-nums; }}
.carte__fichier {{
  color: var(--doux); font-family: ui-monospace, Menlo, monospace;
  font-size: .72rem; word-break: break-all;
}}
.src {{
  max-height: 22rem; padding: .7rem .8rem; border: 1px solid var(--bord);
  border-radius: 8px; margin: .7rem 0 0; background: var(--haute); color: var(--doux);
  font-family: ui-monospace, Menlo, monospace; font-size: .72rem; line-height: 1.5;
  overflow: auto; white-space: pre; word-break: normal;
}}
.pied {{ max-width: 62ch; margin-top: 2.5rem; color: var(--doux); font-size: .88rem; }}
.pied strong {{ color: var(--encre); }}
@media (prefers-reduced-motion: no-preference) {{ .copier {{ transition: background .15s ease; }} }}
</style>

<div class="page">
<h1>À coller sur Wild Mystery</h1>
<p class="chapo">Les {total} collages du dépôt. Le code n'est pas dans cette page&nbsp;: il est
allé chercher au clic, ce qui la garde légère quel qu'en soit le nombre. Les cases
restent cochées sur cet appareil.</p>
{alerte}<p class="sommaire">{sommaire}</p>
{"".join(sections)}
<p class="pied"><strong>« Jamais confirmé » ne veut pas dire « à recoller ».</strong>
C'est l'aveu qu'on ignore l'état du forum&nbsp;: personne n'a noté de collage pour cette
entrée. <code>python3 outils/recoller.py --colle &lt;clé&gt;</code> le note, et l'état
devient « à jour » jusqu'à la prochaine modification du fichier.</p>
</div>

<script>
//  LE CODE EST ALLÉ CHERCHER AU CLIC, jamais au chargement. C'est tout
//  l'objet de cette page : six cent mille caractères de monospace mis
//  en page d'un coup, c'est ce qui l'empêchait de s'ouvrir.
const cache = new Map();

async function code(cle) {{
  if (cache.has(cle)) return cache.get(cle);
  const r = await fetch(`codes/${{cle}}.txt`);
  if (!r.ok) throw new Error(`${{r.status}}`);
  const t = await r.text();
  cache.set(cle, t);
  return t;
}}

document.addEventListener("click", async (e) => {{
  const copier = e.target.closest(".copier");
  if (copier !== null) {{
    const mot = copier.textContent;
    copier.textContent = "…";
    try {{
      const t = await code(copier.dataset.cle);
      await navigator.clipboard.writeText(t);
      copier.textContent = "Copié";
      copier.dataset.ok = "1";
      setTimeout(() => {{ copier.textContent = mot; delete copier.dataset.ok; }}, 1800);
    }} catch (err) {{
      //  LE PRESSE-PAPIER EST REFUSÉ PAR CERTAINS NAVIGATEURS. On
      //  montre alors le code et on le sélectionne : la personne fait
      //  Ctrl+C elle-même plutôt que de rester devant un bouton mort.
      copier.textContent = "Sélectionné — Ctrl+C";
      const carte = copier.closest(".carte");
      const pre = carte.querySelector(".src");
      try {{
        pre.textContent = await code(copier.dataset.cle);
        pre.hidden = false;
        getSelection().selectAllChildren(pre);
      }} catch {{
        copier.textContent = "Impossible de lire le fichier";
      }}
      setTimeout(() => {{ copier.textContent = mot; }}, 3000);
    }}
    return;
  }}

  const voir = e.target.closest(".voir");
  if (voir !== null) {{
    const pre = voir.closest(".carte").querySelector(".src");
    if (!pre.hidden) {{
      pre.hidden = true;
      pre.textContent = "";
      voir.setAttribute("aria-expanded", "false");
      voir.textContent = "Voir";
      return;
    }}
    voir.textContent = "…";
    try {{
      pre.textContent = await code(voir.dataset.cle);
      pre.hidden = false;
      voir.setAttribute("aria-expanded", "true");
      voir.textContent = "Cacher";
    }} catch {{
      voir.textContent = "Illisible";
    }}
  }}
}});

//  LES CASES RESTENT COCHÉES SUR CET APPAREIL. `localStorage` peut
//  lever (fenêtre privée, données bloquées) : la page doit marcher sans.
const CLE = "wm-a-coller";
function lu() {{
  try {{ return new Set(JSON.parse(localStorage.getItem(CLE) ?? "[]")); }}
  catch {{ return new Set(); }}
}}
const faits = lu();
for (const c of document.querySelectorAll(".carte")) {{
  const b = c.querySelector(".fait");
  b.checked = faits.has(c.dataset.cle);
}}
document.addEventListener("change", (e) => {{
  if (!e.target.matches(".fait")) return;
  const cle = e.target.closest(".carte").dataset.cle;
  if (e.target.checked) faits.add(cle); else faits.delete(cle);
  try {{ localStorage.setItem(CLE, JSON.stringify([...faits])); }} catch {{}}
}});
</script>
"""


if __name__ == "__main__":
    raise SystemExit(main())
