#!/usr/bin/env python3
"""Les essais de outils/fiche-partenaire.py. Lancés par le garde-fou."""

import copy
import importlib.util
import pathlib
import unittest

ICI = pathlib.Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("fiche_partenaire", ICI / "fiche-partenaire.py")
fp = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fp)


class Gras(unittest.TestCase):
    def test_met_le_morceau_en_gras(self):
        self.assertEqual(fp.en_gras("il peut relancer une fois", ["relancer"]),
                         "il peut <b>relancer</b> une fois")

    def test_refuse_un_morceau_disparu(self):
        with self.assertRaises(fp.Refus):
            fp.en_gras("monte de 12 %", ["monte de 10 %"])

    def test_un_pourcentage_ne_se_coupe_pas(self):
        self.assertEqual(fp.en_gras("de 10 à 20 %", ["20 %"]), "de 10 à <b>20\u00a0%</b>")

    def test_echappe_le_texte(self):
        self.assertEqual(fp.en_gras("a < b", []), "a &lt; b")


class Adresses(unittest.TestCase):
    def test_une_annexe_se_lit_au_sommaire(self):
        self.assertEqual(fp.adresse("https://f", {"annexe": "x"}, {"x": "/ici"}), "https://f/ici")

    def test_refuse_une_annexe_absente(self):
        with self.assertRaises(fp.Refus):
            fp.adresse("https://f", {"annexe": "y"}, {"x": "/ici"})

    def test_une_annexe_non_publiee_ne_compte_pas(self):
        sommaire = {"sections": [{"entrees": [{"slug": "a", "adresse": None}]}]}
        self.assertEqual(fp.adresses_des_annexes(sommaire), {})


class Images(unittest.TestCase):
    def test_refuse_une_image_absente(self):
        with self.assertRaises(fp.Refus):
            fp.image("img/rien.png")


class LaPage(unittest.TestCase):
    def setUp(self):
        self.fiche = fp.lire("data/fiche-partenaire.json")
        self.groupes = fp.lire("data/groupes.json")["groupes"]
        self.sommaire = fp.lire("data/annexes.json")

    def test_un_avantage_change_dans_groupes_json_change_la_fiche(self):
        groupes = copy.deepcopy(self.groupes)
        groupes[0]["avantage"] = "Il peut relancer une fois, deux jours de suite."
        self.assertIn("deux jours de suite", fp.page(self.fiche, groupes, self.sommaire))

    def test_refuse_un_groupe_en_moins(self):
        with self.assertRaises(fp.Refus):
            fp.page(self.fiche, self.groupes[1:], self.sommaire)

    def test_chaque_lien_sort_du_cadre(self):
        page = fp.page(self.fiche, self.groupes, self.sommaire)
        self.assertEqual(page.count("<a "), page.count('target="_blank"'))


if __name__ == "__main__":
    unittest.main()
