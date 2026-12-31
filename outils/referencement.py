#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/referencement.py — être trouvé, par les moteurs et par les IA
#
#  USAGE :  python3 outils/referencement.py
#
#  « Est-ce que tu peux faire en sorte de maximiser le fait de trouver le
#  forum sur le web, par des IA etc. ? » — 29 décembre 2026.
#
#  ÉCRIT TROIS CHOSES, toutes à partir de ce que le dépôt a déjà :
#
#    · templates/referencement.a-coller.html — le bloc à coller dans le
#      <head> du forum (template overall_header) : description, aperçu
#      de partage (Open Graph), et une fiche structurée schema.org que
#      Google et les IA savent lire ;
#    · llms.txt — le format proposé aux IA : qui est le forum, ce qu'on
#      y trouve, où lire quoi. Servi par GitHub Pages ;
#    · rhode/index.html — la même chose en page web publique, lisible
#      sans JavaScript, qui renvoie vers le forum.
#
#  AUCUN TEXTE N'EST INVENTÉ ICI. Les phrases viennent du forum : le
#  contexte de l'accueil (data/accueil.json), les actualités, et la
#  phrase de chaque annexe dans « De quoi parle chaque annexe ? » de
#  l'annexe 01. Changer une phrase, c'est la changer là, puis relancer.
# ════════════════════════════════════════════════════════════════════
import html
import json
import os
import re

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORUM = "https://mysteryinrhode.forumactif.com"
PAGES = "https://by-teenspirit.github.io/wild-mystery"
NOM = "Wild Mystery"
BANNIERE = "https://i.postimg.cc/TwkyQ6Tn/wild-mystery-header.png"


def lire(chemin):
    with open(os.path.join(RACINE, chemin), encoding="utf-8") as f:
        return f.read()


def ecrire(chemin, texte):
    complet = os.path.join(RACINE, chemin)
    os.makedirs(os.path.dirname(complet), exist_ok=True)
    with open(complet, "w", encoding="utf-8") as f:
        f.write(texte)
    print(f"  écrit : {chemin}")


def propre(t):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", t))).strip()


def resumes_des_annexes():
    """La phrase de chaque annexe, telle que l'annexe 01 la donne."""
    page = lire("pages/annexe-par-ou-commencer.html")
    dits = {}
    for m in re.finditer(
        r'class="wm-resume__nom" href="(/h\d+-[^"]+)">(.*?)</a>(?:\s*<span[^>]*>[^<]*</span>)*\s*<p class="wm-resume__dit">(.*?)</p>',
        page, re.S,
    ):
        dits[m.group(1)] = (propre(m.group(2)), propre(m.group(3)))
    #  Une annexe pas encore ouverte n'a pas de lien : son nom est un <span>.
    par_titre = {propre(m.group(1)): propre(m.group(2)) for m in re.finditer(
        r'<span class="wm-resume__nom">(.*?)</span>.*?<p class="wm-resume__dit">(.*?)</p>', page, re.S)}
    #  L'annexe 01 ne se résume pas elle-même : sa phrase est son chapô.
    chapo = re.search(r'class="wm-annexe__chapo"[^>]*>(.*?)</p>', page, re.S)
    if chapo:
        dits.setdefault("/h1-par-ou-commencer", ("Par où commencer", propre(chapo.group(1))))
    annexes = json.loads(lire("data/annexes.json"))
    liste = []
    for section in annexes["sections"]:
        for e in section["entrees"]:
            #  UNE PAGE PAS ENCORE CRÉÉE N'A PAS D'ADRESSE À RÉFÉRENCER.
            if e["adresse"] is None:
                continue
            titre, dit = dits.get(e["adresse"], (e["titre"], par_titre.get(e["titre"], "")))
            liste.append({
                "numero": e["numero"], "titre": e["titre"], "dit": dit,
                "section": section["titre"], "adresse": FORUM + e["adresse"],
            })
    return liste


def le_forum():
    accueil = json.loads(lire("data/accueil.json"))
    texte = json.dumps(accueil, ensure_ascii=False)
    def cherche(debut):
        m = re.search(re.escape(debut) + r'[^"]*', texte)
        return m.group(0) if m else ""
    return {
        "accroche": cherche("Seize ans après la chute du Groupe Ombre"),
        "contexte": cherche("Pendant longtemps, la Région de Rhode"),
        "suite": cherche("Heureusement, les temps ont changé"),
        "v2": cherche("Ouverture de la V2"),
        "annexes": cherche("La région et ses dix-sept zones"),
    }


def description_courte(f):
    return (f"{NOM}, forum RPG Pokémon francophone. {f['accroche']} "
            "Captures, combats, arènes et Ligue, six groupes et des annexes pour tout comprendre.")


def bloc_en_tete(f, annexes):
    desc = description_courte(f)
    fiche = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": NOM,
        "alternateName": "Mystery in Rhode",
        "url": FORUM + "/",
        "inLanguage": "fr",
        "description": desc,
        "image": BANNIERE,
        "genre": ["Jeu de rôle par forum", "RPG Pokémon"],
        "about": [{"@type": "Thing", "name": "Pokémon"}, {"@type": "Place", "name": "Rhode"}],
        "potentialAction": {
            "@type": "SearchAction",
            "target": FORUM + "/search?search_keywords={search_term_string}",
            "query-input": "required name=search_term_string",
        },
        "hasPart": [
            {"@type": "WebPage", "name": a["titre"], "url": a["adresse"], "description": a["dit"]}
            for a in annexes if a["dit"]
        ],
    }
    e = html.escape
    return f"""<!-- ══════════════════════════════════════════════════════════════════
     LE RÉFÉRENCEMENT — écrit par outils/referencement.py, ne pas modifier
     à la main : changer les textes à leur source, puis relancer.

     OÙ ÇA SE COLLE : panneau d'administration > Affichage > Templates >
     Général > overall_header, JUSTE AVANT </head>. Enregistrer, puis
     valider le template (la petite coche verte).

     CE QUE ÇA FAIT : une description pour les résultats de recherche, un
     aperçu propre quand on partage un lien (Discord, réseaux), et une
     fiche structurée que Google et les IA savent lire.
     ══════════════════════════════════════════════════════════════════ -->
<meta name="description" content="{e(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{NOM}">
<meta property="og:title" content="{NOM} · forum RPG Pokémon">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{BANNIERE}">
<meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{NOM} · forum RPG Pokémon">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{BANNIERE}">
<link rel="alternate" type="text/plain" title="{NOM} pour les IA" href="{PAGES}/llms.txt">
<script type="application/ld+json">{json.dumps(fiche, ensure_ascii=False)}</script>
"""


def llms(f, annexes):
    lignes = [f"# {NOM}", "",
              f"> {description_courte(f)}", "",
              f"{NOM} est un forum de jeu de rôle (RPG) Pokémon en français, sur Forumactif : {FORUM}/",
              "", "## Le contexte", "",
              f["accroche"], "", f["contexte"], "", f["suite"], ""]
    if f["v2"]:
        lignes += ["## L'actualité", "", f["v2"], ""]
    lignes += ["## S'inscrire", "",
               f"- [Par où commencer]({FORUM}/h1-par-ou-commencer) : le guide des premiers pas.",
               f"- [Créer sa présentation]({FORUM}/t50-informations-sur-les-presentations)",
               f"- [S'enregistrer]({FORUM}/register)", ""]
    section = None
    lignes += ["## Les annexes"]
    for a in annexes:
        if a["section"] != section:
            section = a["section"]
            lignes += ["", f"### {section}", ""]
        suite = f" : {a['dit']}" if a["dit"] else ""
        lignes.append(f"- [{a['numero']} · {a['titre']}]({a['adresse']}){suite}")
    lignes += ["", "## Plus", "",
               f"- [Présentation du forum en une page]({PAGES}/rhode/)",
               f"- [Demandes]({FORUM}/t995-demandes) et [FAQ & suggestions]({FORUM}/t997-faq-suggestions)", ""]
    return "\n".join(lignes)


def page(f, annexes):
    e = html.escape
    desc = description_courte(f)
    items, section = [], None
    for a in annexes:
        if a["section"] != section:
            if section is not None:
                items.append("</ul>")
            section = a["section"]
            items.append(f"<h3>{e(section)}</h3><ul>")
        items.append(f'<li><a href="{a["adresse"]}">{e(a["numero"])} · {e(a["titre"])}</a>'
                     + (f"<span>{e(a['dit'])}</span>" if a["dit"] else "") + "</li>")
    items.append("</ul>")
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{NOM} · forum RPG Pokémon</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{PAGES}/rhode/">
<meta property="og:title" content="{NOM} · forum RPG Pokémon">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{BANNIERE}">
<style>
body{{margin:0;font:16px/1.6 "Nunito Sans",system-ui,sans-serif;color:#4e3b30;background:#f3e4d8}}
main{{max-width:760px;margin:0 auto;padding:32px 20px 48px}}
img{{width:100%;border-radius:18px;display:block}}
h1,h2,h3{{font-family:Fraunces,Georgia,serif;color:#2e2018;line-height:1.15}}
h1{{font-size:38px;margin:24px 0 8px}} h2{{margin-top:36px}} h3{{margin:24px 0 6px;color:#8b4725}}
ul{{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:8px}}
li{{background:#fffbf7;border-radius:12px;padding:10px 14px;display:flex;flex-direction:column}}
li span{{font-size:14px;color:#6b5648}}
a{{color:#1f5470;font-weight:700}}
.bouton{{display:inline-block;margin:8px 8px 0 0;padding:10px 18px;border-radius:999px;background:#8b4725;color:#fffbf7;text-decoration:none}}
@media (prefers-color-scheme:dark){{body{{background:#1a1210;color:#e8d8cc}}h1,h2{{color:#f3e4d8}}li{{background:#241a16}}li span{{color:#b9a596}}a{{color:#a3d6ec}}h3{{color:#e0906a}}}}
</style>
</head>
<body>
<main>
<img src="{BANNIERE}" alt="La bannière de {NOM}">
<h1>{NOM}</h1>
<p><strong>Forum RPG Pokémon francophone.</strong> {e(f['accroche'])}</p>
<p>{e(f['contexte'])}</p>
<p>{e(f['suite'])}</p>
<p><a class="bouton" href="{FORUM}/">Aller sur le forum</a><a class="bouton" href="{FORUM}/h1-par-ou-commencer">Par où commencer</a></p>
<h2>Les annexes</h2>
<p>{e(f['annexes'])}</p>
{''.join(items)}
</main>
<script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@type": "WebPage", "name": NOM + " · forum RPG Pokémon", "url": PAGES + "/rhode/", "inLanguage": "fr", "description": desc, "isPartOf": {"@type": "WebSite", "name": NOM, "url": FORUM + "/"}}, ensure_ascii=False)}</script>
</body>
</html>
"""


def main():
    f = le_forum()
    annexes = resumes_des_annexes()
    manque = [a["titre"] for a in annexes if not a["dit"]]
    ecrire("templates/referencement.a-coller.html", bloc_en_tete(f, annexes))
    ecrire("llms.txt", llms(f, annexes))
    ecrire("rhode/index.html", page(f, annexes))
    if manque:
        print("  sans phrase dans l'annexe 01 :", ", ".join(manque))


if __name__ == "__main__":
    main()
