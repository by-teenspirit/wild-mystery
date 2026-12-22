#!/usr/bin/env python3
"""Essais de la règle 55 (outils/garde-migrations.py)."""
import importlib.util
import sys
import unittest
from pathlib import Path

_ICI = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("garde_migrations", _ICI / "garde-migrations.py")
garde = importlib.util.module_from_spec(_spec)
sys.modules["garde_migrations"] = garde
_spec.loader.exec_module(garde)


def fonction(nom: str, entete: str = "") -> str:
    return f"{entete}\ncreate or replace function {nom}(p jsonb) returns jsonb as $$\nbegin return p; end $$ language plpgsql;\n"


class Reecritures(unittest.TestCase):
    def test_une_fonction_neuve_n_a_rien_a_declarer(self):
        self.assertEqual(garde.fautes_de_reecriture([("0140_a.sql", fonction("neuve"))]), [])

    def test_une_redefinition_sans_declaration_est_refusee(self):
        fautes = garde.fautes_de_reecriture([
            ("0100_a.sql", fonction("cloture")),
            ("0140_b.sql", fonction("cloture")),
        ])
        self.assertEqual(len(fautes), 1)
        self.assertIn("sans dire d'où elle repart", fautes[0])
        self.assertIn("0100", fautes[0])

    def test_repartir_de_la_derniere_version_passe(self):
        self.assertEqual(garde.fautes_de_reecriture([
            ("0100_a.sql", fonction("cloture")),
            ("0140_b.sql", fonction("cloture", "--  repart de la 0100")),
        ]), [])

    def test_la_cloture_du_22_decembre_est_attrapee(self):
        fautes = garde.fautes_de_reecriture([
            ("0086_a.sql", fonction("appliquer_cloture")),
            ("0140_les_oeufs.sql", fonction("appliquer_cloture", "--  repart de la 0086")),
            ("0141_l_origine.sql", fonction("appliquer_cloture", "--  repart de la 0086")),
        ])
        self.assertEqual(len(fautes), 1)
        self.assertIn("0141_l_origine.sql", fautes[0])
        self.assertIn("la 0140 l'a réécrite", fautes[0])

    def test_un_renumerotage_qui_passe_derriere_une_autre_est_attrape(self):
        fautes = garde.fautes_de_reecriture([
            ("0131_a.sql", fonction("faire_eclore")),
            ("0140_origine.sql", fonction("faire_eclore", "--  repart de la 0131")),
            ("0141_eclosions.sql", fonction("faire_eclore", "--  repart de la 0131")),
        ])
        self.assertEqual(len(fautes), 1)
        self.assertIn("0141_eclosions.sql", fautes[0])

    def test_revenir_en_arriere_se_dit(self):
        self.assertEqual(garde.fautes_de_reecriture([
            ("0132_a.sql", fonction("cloture")),
            ("0134_b.sql", fonction("cloture")),
            ("0140_c.sql", fonction("cloture", "--  repart de la 0132, défait la 0134")),
        ]), [])

    def test_revenir_en_arriere_nomme_chaque_version_sautee(self):
        fautes = garde.fautes_de_reecriture([
            ("0132_a.sql", fonction("cloture")),
            ("0134_b.sql", fonction("cloture")),
            ("0135_c.sql", fonction("cloture")),
            ("0140_d.sql", fonction("cloture", "--  repart de la 0132, défait la 0134")),
        ])
        self.assertEqual(len(fautes), 1)
        self.assertIn("la 0135 l'a réécrite", fautes[0])

    def test_plusieurs_versions_sautees_sont_nommees_une_fois(self):
        fautes = garde.fautes_de_reecriture([
            ("0086_a.sql", fonction("cloture")),
            ("0132_b.sql", fonction("cloture")),
            ("0140_c.sql", fonction("cloture")),
            ("0140_d.sql", fonction("cloture", "--  repart de la 0132")),
            ("0141_e.sql", fonction("cloture", "--  repart de la 0086")),
        ])
        derniere = [f for f in fautes if f.startswith("0141")][0]
        self.assertIn("les 0132 et 0140 l'ont réécrite", derniere)

    def test_repartir_d_une_migration_qui_ne_la_definit_pas_est_refuse(self):
        fautes = garde.fautes_de_reecriture([
            ("0100_a.sql", fonction("cloture")),
            ("0140_b.sql", fonction("cloture", "--  repart de la 0099")),
        ])
        self.assertIn("ne la définit pas", fautes[0])

    def test_les_migrations_avant_le_seuil_ne_sont_pas_jugees(self):
        self.assertEqual(garde.fautes_de_reecriture([
            ("0100_a.sql", fonction("cloture")),
            ("0120_b.sql", fonction("cloture")),
        ]), [])

    def test_une_fonction_supprimee_puis_recreee_est_neuve(self):
        self.assertEqual(garde.fautes_de_reecriture([
            ("0100_a.sql", fonction("cloture")),
            ("0140_b.sql", "drop function if exists cloture(jsonb);\n" + fonction("cloture")),
        ]), [])

    def test_un_commentaire_qui_cite_une_creation_ne_compte_pas(self):
        texte = "--  on ne fait pas create or replace function cloture(p jsonb) ici\nselect 1;\n"
        self.assertEqual(garde.fautes_de_reecriture([
            ("0100_a.sql", fonction("cloture")),
            ("0140_b.sql", texte),
        ]), [])

    def test_la_declaration_doit_toucher_la_fonction(self):
        texte = "--  repart de la 0100\nselect 1;\n\n" + fonction("cloture")
        fautes = garde.fautes_de_reecriture([("0100_a.sql", fonction("cloture")), ("0140_b.sql", texte)])
        self.assertEqual(len(fautes), 1)


class Numeros(unittest.TestCase):
    def test_deux_fichiers_au_meme_numero_sont_refuses(self):
        fautes = garde.numeros_en_double(["0133_a.sql", "0133_b.sql", "0134_c.sql"])
        self.assertEqual(len(fautes), 1)
        self.assertIn("0133", fautes[0])

    def test_des_numeros_uniques_passent(self):
        self.assertEqual(garde.numeros_en_double(["0133_a.sql", "0134_b.sql"]), [])


class LeDepot(unittest.TestCase):
    def test_les_migrations_du_depot_passent(self):
        self.assertEqual(garde.main(_ICI.parent), 0)


if __name__ == "__main__":
    sys.exit(0 if unittest.main(exit=False, verbosity=1).result.wasSuccessful() else 1)
