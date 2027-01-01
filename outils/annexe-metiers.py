#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/annexe-metiers.py — le corps de l'annexe 16
#
#  USAGE :  python3 outils/annexe-metiers.py             réécrit la page
#           python3 outils/annexe-metiers.py --verifier  rend 1 si elle a dérivé
#
#  « Un onglet par ville ? avec les hiérarchies et qui il y a dedans, ce
#  qui est libre ou pas, une explication pour chaque truc […] et un
#  onglet de récap rapide de tout » — 31 décembre 2026.
#
#  « On peut pas faire une annexe des métiers sinon avec les écuries, les
#  arènes, les scientifiques ? » — le même jour.
#
#  TOUT VIENT DE `data/metiers.json`, qui écrit aussi les places du
#  bottin des rôles (`outils/roles.py`, 0212 et 0213). Chaque place porte sa clé
#  dans `data-wm-role` : `module-protection.ts` y met qui la tient. SANS
#  RÉSEAU, la page dit « Libre » ou « Ouvert », et reste lisible.
#
#  LES LIEUX DE `data/lieux.json` en viennent aussi ; `--verifier`
#  refuse qu'il en manque un, ou que ses métiers aient changé.
# ════════════════════════════════════════════════════════════════════

import html
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from annexes import (  # noqa: E402
    ARTWORK,
    DEBUT,
    FAQ,
    FIN,
    PAGES,
    R,
    chemin_de_la_page,
    entre_les_bornes,
    numero_de,
    pied_de_page,
    remplacer_le_corps,
)
from roles import cle, tenus_des_ecuries  # noqa: E402

SLUG = "les-metiers-de-rhode"
#  Les services qui sont des lieux d'une ville. Les arènes sont à part, sous
#  `arenes` : deux d'entre elles sont hors des six villes.
DES_LIEUX = ("police", "caserne", "rangers", "science", "ecurie")
#  La ville de l'annexe → son nom dans `lieux.json`, qui suit les sujets.
NOMS_DES_LIEUX = {"Phénacit": "Phenacit"}


def lire(nom):
    return json.loads((R / "data" / nom).read_text(encoding="utf-8"))


def e(t):
    return html.escape(t, quote=False)


def tenus():
    """Ce que les données savent déjà d'une place : clé → (état, qui)."""
    t = {f"champion:{k}": ("reserve", f"pour {c['reservePar']}")
         for k, c in lire("champions.json")["champions"].items()
         if c.get("statut") == "reserve"}
    t.update({c: (etat_, f"par {qui}") for c, etat_, qui, _ in tenus_des_ecuries()})
    return t


TENUS = tenus()


def cle_de(v, service, p):
    return p.get("role") or f"protection:{v['slug']}:{service}:{cle(p['titre'])}"


def etat(c, p):
    return ("pnj" if p.get("pnj") else "ouvert" if p.get("plusieurs")
            else TENUS[c][0] if c in TENUS else "libre")


MOTS = {"libre": "Libre", "ouvert": "Ouvert", "pnj": "PNJ", "reserve": "Réservé", "joue": "Pris"}


def pastille(cle_etat):
    return (f'<span class="wm-bottin-pastille wm-bottin-pastille--{cle_etat}">'
            f"{e(MOTS[cle_etat])}</span>")


def compte(v, service):
    """« 2 places libres » : les places à une personne que nul ne tient."""
    n = sum(etat(cle_de(v, service, p), p) == "libre" for p in v["services"][service]["places"])
    s = "s" if n > 1 else ""
    return (f'<span class="wm-prot__compte" data-wm-prot-compte="{v["slug"]}:{service}">'
            + (f"{n} place{s} libre{s}" if n else 
               "Postes ouverts" if any(p.get("plusieurs") for p in v["services"][service]["places"])
               else "Complet") + "</span>")


def bande(v):
    return f"--ville: url('{PAGES}/assets/zones/{v['slug']}.jpg')"


def encart(d):
    p = d["proposer"]
    return [
        '            <div class="wm-prot__idee">',
        f'              <h3 class="wm-prot__titre">{e(p["titre"])}</h3>',
        f"              <p>{e(p['texte'])}</p>",
        f"              <p>{e(p['comment'])}</p>",
        '              <p><a href="/privmsg?mode=post">Écrire au staff</a> ou '
        f'<a href="{FAQ}">poster dans Questions &amp; suggestions</a></p>',
        "            </div>",
    ]


TYPES = {k: t for k, t in lire("metiers.json")["types"].items() if k != "_"}


def mot_du(service, x):
    """« Arène », sauf quand la ville n'a qu'un Colosseum."""
    if service == "arene" and "arène" not in x.get("nom", "arène"):
        return "Colosseum"
    return TYPES[service]["mot"]


def icone(service):
    return (f'<svg class="wm-prot__icone" aria-hidden="true"><use href="#wm-m-{service}"/></svg>')


def les_icones():
    """Les six dessins, une fois pour toutes ; chaque `icone()` y renvoie."""
    return ('<svg class="wm-prot__dessins" aria-hidden="true">'
            + "".join(f'<symbol id="wm-m-{k}" viewBox="0 0 24 24">{t["icone"]}</symbol>'
                      for k, t in TYPES.items()) + "</svg>")


def teinte(service):
    #  UNE CLASSE, PAS UN STYLE : la page tient sous la limite de Forumactif.
    return f"wm-prot-ton--{service}"


def dessin(espece, cote):
    return (f'<img class="wm-prot__dessin" src="{ARTWORK}/{espece}.png" alt="" '
            f'width="{cote}" height="{cote}" loading="lazy">')


def recap(d):
    o = ['<section data-wm-sous-onglet="le-recap">',
         '<h2 class="wm-annexe__carte-titre">Le récap</h2>',
         '<ul class="wm-prot__types">']
    for s, t in TYPES.items():
        o.append(f'<li class="wm-prot__type {teinte(s)}">{dessin(t["espece"], 92)}'
                 f'<b>{icone(s)}{"Arène et Colosseum" if s == "arene" else e(t["mot"])}</b>'
                 f"<span>{e(t['dit'])}</span></li>")
    o += ["</ul>", '<div class="wm-prot__recap">']
    for v in d["villes"]:
        o.append('<div class="wm-prot__ligne">')
        o.append(f'<a class="wm-prot__ville" href="#{v["slug"]}" '
                 f'style="{bande(v)}"><span>{e(v["nom"])}</span></a>')
        o.append('<div class="wm-prot__cases">')
        for s, x in v["services"].items():
            if "sans" in x:
                continue
            o.append(f'<div class="wm-prot__case {teinte(s)}">'
                     f'<span class="wm-prot__rond">{icone(s)}</span>')
            o.append(f'<span class="wm-prot__mots"><span class="wm-prot__mot">{mot_du(s, x)}</span>'
                     f"<b>{e(x['nom'])}</b>{compte(v, s)}</span></div>")
        o.append("</div>")
        o.append("</div>")
    o.append("</div>")
    o += encart(d)
    o.append('<div class="wm-prot__deux">')
    for titre, paires in (("Qui on appelle ?", d["appeler"]), ("Bon à savoir", d["savoir"])):
        o.append("<div>")
        o.append(f'<h3 class="wm-prot__titre">{titre}</h3>')
        o.append('<dl class="wm-prot__paires">')
        for q, r in paires:
            o.append(f"<dt>{e(q)}</dt>")
            o.append(f"<dd>{e(r)}</dd>")
        o.append("</dl>")
        o.append("</div>")
    o.append("</div>")
    o.append("</section>")
    return o


def rangs(service, places):
    """L'organigramme, rang par rang. Une écurie a ses pilotes, puis leur
    encadrement ; deux champions sont côte à côte ; les postes ouverts à
    plusieurs font le dernier rang."""
    if service == "ecurie":
        return [places[:2], places[2:]]
    champions = [p for p in places if "role" in p]
    seuls = [p for p in places if "role" not in p and not p.get("plusieurs")]
    plusieurs = [p for p in places if p.get("plusieurs")]
    return [r for r in [champions, *([p] for p in seuls), plusieurs] if r]


def siege(etat_, qui):
    """Le rond d'une place : « + » quand on peut la prendre, sinon l'initiale."""
    mot = {"libre": "+", "ouvert": "+", "pnj": "★"}.get(etat_) or qui.split(" ", 1)[1][:1].upper()
    return (f'<span class="wm-prot__siege" data-etat="{etat_}" aria-hidden="true">'
            f"{e(mot)}</span>")


def ville(d, v):
    o = [f'<section data-wm-sous-onglet="{v["slug"]}">',
         f'<div class="wm-prot__bande" style="{bande(v)}">',
         f"<h2>{e(v['nom'])}</h2>",
         f"<p>{e(v['mot'])}</p>",
         "</div>",
         '<p class="wm-prot__legende">'
         f"<span>{pastille('libre')} une seule place, personne dessus</span>"
         f"<span>{pastille('ouvert')} autant de personnages qu'il en vient</span>"
         f"<span>{pastille('pnj')} tenu par le staff</span></p>"]
    noms = {x["slug"]: x["nom"] for x in d["villes"]}
    absents = []
    for s, x in v["services"].items():
        mot = mot_du(s, x)
        if "sans" in x:
            lien = ("" if x["vers"] is None else
                    f' <a href="#{x["vers"]}">Voir {e(noms[x["vers"]])}</a>')
            absents.append(f"<p class=\"{teinte(s)}\">{icone(s)}<b>{mot}.</b> {e(x['sans'])}{lien}</p>")
            continue
        #  DÉPLIÉ OU NON, tout est dans la page : on lit la ville d'un coup
        #  d'œil, puis on ouvre ce qui intéresse. Le premier est ouvert.
        ouvert = " open" if s == next(iter(v["services"])) else ""
        o.append(f'<details class="wm-prot__service {teinte(s)}"{ouvert}>')
        o.append(f'<summary class="wm-prot__tete">{dessin(TYPES[s]["espece"], 104)}')
        o.append(f'<span class="wm-prot__mots"><span class="wm-prot__mot">{icone(s)}{mot}</span>'
                 f'<b class="wm-prot__titre">{e(x["nom"])}</b>'
                 f'<span class="wm-prot__court">{e(x["court"])}</span></span>')
        o.append(f"{compte(v, s)}</summary>")
        o.append('<div class="wm-prot__fond">')
        #  UNE ÉCURIE PORTE LE NOM D'UN LÉGENDAIRE : il reste, à l'intérieur.
        sien = dessin(x["espece"], 84) if "espece" in x else ""
        o.append(f'<div class="wm-prot__dit">{sien}<p>{e(x["dit"])}</p>')
        o.append(f'<p class="wm-prot__rp"><b>Idée de RP</b>{e(x["idee"])}</p></div>')
        o.append('<div class="wm-prot__arbre">')
        for rang in rangs(s, x["places"]):
            o.append('<div class="wm-prot__rang">')
            for p in rang:
                c = cle_de(v, s, p)
                son = etat(c, p)
                tenu = TENUS[c][1] if c in TENUS else ""
                qui = f'<span class="wm-prot__qui">{e(tenu)}</span>' if tenu else ""
                o.append(f'<div class="wm-prot__place" data-wm-role="{c}">{siege(son, tenu)}')
                o.append(f"<b>{e(p['titre'])}</b><span class=\"wm-prot__role\">{e(p['dit'])}</span>")
                o.append(f'<span class="wm-prot__etat">{pastille(son)}{qui}</span></div>')
            o.append("</div>")
        o.append("</div>")
        o.append("</div>")
        o.append("</details>")
    if absents:
        o += ['<div class="wm-prot__absents">', *absents, "</div>"]
    o.append(f'<p class="wm-prot__rappel">{e(d["proposer"]["rappel"])} '
             '<a href="/privmsg?mode=post">Écrire au staff</a></p>')
    o.append("</section>")
    return o


def corps():
    d = lire("metiers.json")
    page = chemin_de_la_page(SLUG).read_text(encoding="utf-8")
    ouvre = next(x for x in page.split("\n") if x.startswith('<div class="wm-annexe"'))
    o = [f"{DEBUT} — écrit par `outils/annexe-metiers.py` ▼▼▼ -->", ouvre, "",
         '  <nav class="wm-annexe__sommaire" data-wm-sommaire aria-label="Les annexes"></nav>', "",
         '  <div class="wm-annexe__corps">',
         '    <div class="wm-annexe__colonne">', "",
         f'      <p class="wm-annexe__surtitre">Annexe {numero_de(SLUG)}</p>',
         '      <h1 class="wm-annexe__titre">Les métiers de <em>Rhode</em></h1>',
         f'      <p class="wm-annexe__chapo">{e(d["chapo"])}</p>', "",
         '      <div class="wm-annexe__blocs">', "",
         '        <div class="wm-annexe__carte wm-sous-onglets wm-prot" data-wm-sous-onglets '
         "data-wm-protection>", les_icones()]
    o += recap(d)
    for v in d["villes"]:
        o += ville(d, v)
    o += ["        </div>", "", pied_de_page(SLUG), "", "      </div>", "    </div>",
          "  </div>", "</div>", FIN]
    return "\n".join(o)


def lieux_en_retard():
    """Les services qui manquent à `lieux.json`, ou dont les métiers ont bougé."""
    les_lieux = lire("lieux.json")
    par_ville = {v["nom"]: {x["nom"]: x for x in v["lieux"]} for v in les_lieux["villes"]}
    arenes = {x["nom"]: x for v in les_lieux["arenes"] for x in v["lieux"]}
    retard = []
    for v in lire("metiers.json")["villes"]:
        la = par_ville.get(NOMS_DES_LIEUX.get(v["nom"], v["nom"]), {})
        for s, x in v["services"].items():
            if "places" not in x or s not in (*DES_LIEUX, "arene"):
                continue
            metiers = [p["titre"] for p in x["places"] if not p.get("pnj")]
            ou = arenes if s == "arene" else la
            if ou.get(x["nom"], {}).get("metiers") != metiers:
                retard.append(f"{v['nom']} · {x['nom']}")
    return retard


def main():
    page = chemin_de_la_page(SLUG)
    if not page.exists():
        raise SystemExit(f"{page} n'existe pas — lance d'abord « deno task annexes »")
    ancien = page.read_text(encoding="utf-8")
    if entre_les_bornes(ancien) is None:
        raise SystemExit(f"{page.name} n'a pas ses bornes de corps")
    neuf = remplacer_le_corps(ancien, corps())
    retard = lieux_en_retard()
    if retard:
        raise SystemExit("data/lieux.json ne suit plus data/metiers.json : " + ", ".join(retard))
    if "--verifier" in sys.argv:
        if neuf != ancien:
            raise SystemExit("annexe-16 : le corps ne correspond plus à data/metiers.json — "
                             "lance « python3 outils/annexe-metiers.py »")
        print("annexe-16 : à jour.")
        return
    page.write_text(neuf, encoding="utf-8")
    print(f"annexe-16 écrite : {len(neuf)} caractères.")


if __name__ == "__main__":
    main()
