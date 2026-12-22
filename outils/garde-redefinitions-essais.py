#!/usr/bin/env python3
"""Essais des règles 56 et 57 (outils/garde-redefinitions.py)."""
import importlib.util
import sys
import unittest
from pathlib import Path

_ICI = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("garde_redefinitions", _ICI / "garde-redefinitions.py")
garde = importlib.util.module_from_spec(_spec)
sys.modules["garde_redefinitions"] = garde
_spec.loader.exec_module(garde)


class Signature(unittest.TestCase):
    def test_une_cle_json_est_vue(self):
        corps = "return jsonb_build_object(\n  'rendu', true,\n  'ou', v_ou\n);"
        self.assertIn("rendu", garde.signature(corps))

    def test_une_valeur_affectee_n_est_pas_une_cle(self):
        corps = "update pokemon set emplacement = 'boite',\n position = null;"
        self.assertNotIn("boite", garde.signature(corps))

    def test_une_valeur_de_case_n_est_pas_une_cle(self):
        corps = "set emplacement = case when v_libre then 'equipe' else 'boite' end,\n x = 1;"
        sig = garde.signature(corps)
        self.assertNotIn("boite", sig)
        self.assertNotIn("equipe", sig)

    def test_les_colonnes_inserees_sont_vues(self):
        corps = "insert into oeuf (joueur_id, zone_id) values (1, 2);"
        self.assertTrue({"oeuf.joueur_id", "oeuf.zone_id"} <= garde.signature(corps))

    def test_un_commentaire_ne_compte_pas(self):
        corps = "-- 'fantome', 1\nreturn jsonb_build_object('vrai', 1);"
        sig = garde.signature(corps)
        self.assertNotIn("fantome", sig)
        self.assertIn("vrai", sig)


class LeDepot(unittest.TestCase):
    def test_les_migrations_du_depot_passent(self):
        racine = _ICI.parent
        import os
        avant = os.getcwd()
        os.chdir(racine)
        try:
            with self.assertRaises(SystemExit) as fin:
                garde.main()
            self.assertEqual(fin.exception.code, 0)
        finally:
            os.chdir(avant)


if __name__ == "__main__":
    sys.exit(0 if unittest.main(exit=False, verbosity=1).result.wasSuccessful() else 1)
