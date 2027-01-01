#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/roles.py — les places du bottin des rôles
#
#  USAGE :  python3 outils/roles.py             réécrit les blocs des 0201 et 0212 à 0214
#           python3 outils/roles.py --verifier  rend 1 s'il a dérivé
#
#  « Est-ce que dans le répertoire des personnages, on peut avoir un
#  bottin des rôles pris qui marquent les champions, les personnages
#  jouables, les pré-liens du contexte & les rôles du Groupe Ombre (avec
#  l'organigramme, ce serait plus propre). » — Callista, 29 décembre.
#
#  LES PLACES VIENNENT DES DONNÉES QUI ÉCRIVENT DÉJÀ LES ANNEXES :
#
#    · data/arenes.json        les onze arènes et colosseums (annexe 13) ;
#    · data/personnages.json   les célébrités de l'annexe 06, jouables
#                              ou PNJ ;
#    · data/pre-liens.json     les rôles des pré-liens du contexte (t1009) ;
#    · data/groupe-ombre.json  les places du Groupe Ombre (annexe 07),
#                              et le Boss, qui ne se joue pas ;
#    · data/metiers.json       les métiers de l'annexe 16 : la police, les
#                              casernes et les rangers dans la 0212, les
#                              écuries, arènes et laboratoires dans la 0213.
#
#  QUI TIENT UNE PLACE N'EST PAS ICI : c'est le staff qui l'écrit, depuis
#  le coin du staff (`role_tenir`). Ce fichier ne pose que les places,
#  et la 0201 y ajoute une fois les réservations déjà connues.
#
#  « T'occupe pas du nombre de places par rôle » — 29 décembre. Un rôle
#  de pré-lien et les sbires prennent donc autant de personnages qu'il
#  en vient ; les autres places en prennent un.
# ════════════════════════════════════════════════════════════════════
import json
import pathlib
import re
import sys
import unicodedata

R = pathlib.Path(__file__).resolve().parent.parent
DEBUT = "-- ▼ LES PLACES, ÉCRITES PAR outils/roles.py ▼"
FIN = "-- ▲ FIN DES PLACES ▲"


def lire(nom):
    return json.loads((R / "data" / nom).read_text(encoding="utf-8"))


def cle(texte):
    t = unicodedata.normalize("NFD", texte.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def sql(t):
    return "'" + t.replace("'", "''") + "'"


def places():
    """(cle, famille, groupe, titre, sous_titre, ordre, pnj, plusieurs)"""
    p = []
    #  LES CHAMPIONS, dans l'ordre des paliers puis des niveaux.
    arenes = sorted(lire("arenes.json")["arenes"], key=lambda a: (a["palier"], a["niveau"]))
    for i, a in enumerate(arenes):
        p.append((f"champion:{a['slug']}", "champion", f"Palier {a['palier']}",
                  a["nom"], a["ville"], i, False, False))
    #  LES CÉLÉBRITÉS : jouables ou tenues par le staff.
    for i, f in enumerate(lire("personnages.json")["celebrites"]["fiches"]):
        p.append((f"jouable:{cle(f['nom'])}", "jouable", "",
                  f["nom"], f.get("role") or "", i, f.get("statut") == "pnj", False))
    #  LES PRÉ-LIENS : un rôle prend autant de personnages qu'il en vient.
    n = 0
    for intrigue in lire("pre-liens.json")["intrigues"]:
        for role in intrigue["roles"]:
            p.append((f"pre-lien:{cle(intrigue['titre'])}:{cle(role[0])}", "pre-lien",
                      intrigue["titre"], role[0], role[1], n, False, True))
            n += 1
    #  LE GROUPE OMBRE, du Boss aux sbires.
    p.append(("ombre:boss", "ombre", "Boss", "Boss", "Identité inconnue", 0, True, False))
    vus = set()
    for i, pl in enumerate(lire("groupe-ombre.json")["places"], start=1):
        if pl["rang"] == "Sbires":
            if "sbires" in vus:
                continue
            vus.add("sbires")
            p.append(("ombre:sbires", "ombre", "Sbires", "Sbires", "", i, False, True))
            continue
        singulier = {"Admins": "Admin", "Lieutenants": "Lieutenant",
                     "Scientifiques": "Scientifique"}.get(pl["rang"], pl["rang"])
        titre = f"{singulier} {pl['poste']}" if singulier != "Scientifique" \
            else f"Scientifique · {pl['poste']}"
        p.append((f"ombre:{cle(singulier)}-{cle(pl['poste'])}", "ombre", pl["rang"],
                  titre, "", i, False, False))
    return p


PROTECTION = ("police", "caserne", "rangers")


def metiers():
    """Les places de l'annexe 16 : (service, place), dans l'ordre des villes.
    Celles qui portent `role` sont déjà au bottin (les champions)."""
    p = []
    for v in lire("metiers.json")["villes"]:
        for service, x in v["services"].items():
            for pl in x.get("places", []):
                if "role" not in pl:
                    p.append((service, (f"protection:{v['slug']}:{service}:{cle(pl['titre'])}",
                                        f"{v['nom']} · {x['nom']}", pl)))
    return p


def protection(du_lot, debut=0):
    """Les places d'un lot : `True` la 0212, `False` la 0213, ou le numéro
    de la migration écrit sur la place (`lot`)."""
    def le_sien(service, pl):
        return pl.get("lot", service in PROTECTION) == du_lot
    choisies = [x for service, x in metiers() if le_sien(service, x[2])]
    return [(c, "protection", g, pl["titre"], "", debut + i,
             pl.get("pnj", False), pl.get("plusieurs", False))
            for i, (c, g, pl) in enumerate(choisies)]


def tenus_des_ecuries():
    """Qui l'annexe 04 donne déjà dans une écurie : (cle, etat, qui, compte)."""
    villes = {cle(v["nom"]): v for v in lire("metiers.json")["villes"]}
    t = []
    for bloc_ in lire("region.json")["evenements"]["blocs"]:
        for d in bloc_.get("disciplines", []):
            for eq in d["equipes"]:
                v = villes[cle(eq["ville"])]
                for i, x in enumerate(eq["pilotes"] + eq["encadrement"]):
                    if x.get("nom"):
                        pl = v["services"]["ecurie"]["places"][i]
                        t.append((f"protection:{v['slug']}:ecurie:{cle(pl['titre'])}", "joue",
                                  x["nom"], int(x.get("lien", "/u0").lstrip("/u"))))
    return t


def tenus():
    """Les réservations que les données connaissent déjà : (cle, qui)."""
    t = []
    for slug, c in lire("champions.json")["champions"].items():
        if isinstance(c, dict) and c.get("statut") == "reserve":
            t.append((f"champion:{slug}", c.get("par") or ""))
    for pl in lire("groupe-ombre.json")["places"]:
        if pl.get("statut") in ("reserve", "pris") and pl["rang"] != "Sbires":
            singulier = {"Admins": "Admin", "Lieutenants": "Lieutenant",
                         "Scientifiques": "Scientifique"}.get(pl["rang"], pl["rang"])
            t.append((f"ombre:{cle(singulier)}-{cle(pl['poste'])}", pl.get("par") or ""))
    return t


def bloc(les_places, les_tenus):
    lignes = [DEBUT,
              "insert into role_du_jeu (cle, rubrique, groupe, titre, sous_titre, ordre, pnj, plusieurs)",
              "values"]
    corps = [f"  ({sql(c)}, {sql(f)}, {sql(g)}, {sql(t)}, {sql(s)}, {o}, "
             f"{'true' if pnj else 'false'}, {'true' if pl else 'false'})"
             for c, f, g, t, s, o, pnj, pl in les_places]
    lignes.append(",\n".join(corps))
    lignes.append("on conflict (cle) do update set rubrique = excluded.rubrique, groupe = excluded.groupe,")
    lignes.append("  titre = excluded.titre, sous_titre = excluded.sous_titre, ordre = excluded.ordre,")
    lignes.append("  pnj = excluded.pnj, plusieurs = excluded.plusieurs;")
    if les_tenus:
        lignes.append("")
        lignes.append("--  LES RÉSERVATIONS DÉJÀ CONNUES, posées une fois : le staff les tient ensuite.")
    for c, *reste in les_tenus:
        if len(reste) == 3:
            etat, qui, compte = reste
            lignes.append(
                "insert into role_tenu (role_cle, etat, qui, compte)\n"
                f"select {sql(c)}, {sql(etat)}, {sql(qui)}, {compte or 'null'}\n"
                f" where not exists (select 1 from role_tenu where role_cle = {sql(c)});")
            continue
        qui = reste[0]
        lignes.append(
            "insert into role_tenu (role_cle, etat, qui)\n"
            f"select {sql(c)}, 'reserve', {sql(qui)}\n"
            f" where not exists (select 1 from role_tenu where role_cle = {sql(c)});")
    lignes.append(FIN)
    return "\n".join(lignes)


def main():
    #  UNE MIGRATION PAR LOT DE PLACES : la 0201 est passée, on n'y
    #  ajoute rien ; les places venues après ont la leur.
    garde = protection(True)
    reste = protection(False, len(garde))
    detective = [("protection:pyrite:police:" + cle("Détectives privés"), "joue",
                  "Winnifred Sinclair", 7)]
    for numero, p, t in (("0201", places(), tenus()), ("0212", garde, []),
                         ("0213", reste, tenus_des_ecuries()),
                         ("0214", protection("0214", len(garde) + len(reste)), detective)):
        migration = next((R / "supabase/migrations").glob(f"{numero}_*.sql"), None)
        if migration is None:
            print(f"pas de migration {numero}")
            return 1
        texte = migration.read_text(encoding="utf-8")
        i = texte.find(DEBUT)
        j = texte.find(FIN, i)
        if i < 0 or j < 0:
            print(f"les marqueurs des places manquent dans la {numero}")
            return 1
        neuf = texte[:i] + bloc(p, t) + texte[j + len(FIN):]
        if "--verifier" in sys.argv:
            if neuf != texte:
                print(f"la {numero} ne correspond plus aux données — "
                      "lance « python3 outils/roles.py »")
                return 1
            print(f"rôles ({numero}) : {len(p)} places, à jour.")
        else:
            migration.write_text(neuf, encoding="utf-8")
            print(f"   {migration.name} — {len(p)} places, {len(t)} réservations")
    return 0


if __name__ == "__main__":
    sys.exit(main())
