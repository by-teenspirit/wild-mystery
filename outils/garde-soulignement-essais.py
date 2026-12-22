#!/usr/bin/env python3
"""Essais de la règle 59 (outils/garde-soulignement.py)."""
import importlib.util
import sys
import unittest
from pathlib import Path

_ICI = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("garde_soulignement", _ICI / "garde-soulignement.py")
garde = importlib.util.module_from_spec(_spec)
sys.modules["garde_soulignement"] = garde
_spec.loader.exec_module(garde)


class Soulignement(unittest.TestCase):
    def test_un_survol_souligne_est_refuse(self):
        f = garde.fautes("a.css", "#modernbb a.nom:hover { text-decoration: underline; }")
        self.assertEqual(len(f), 1)
        self.assertIn("a.nom:hover", f[0])

    def test_le_focus_et_le_clic_aussi(self):
        css = (
            "#modernbb a:focus-visible { text-decoration: underline dotted; }\n"
            "#modernbb a:active { text-decoration-line: underline; }"
        )
        self.assertEqual(len(garde.fautes("a.css", css)), 2)

    def test_un_important_ne_passe_pas_non_plus(self):
        css = "#x a:hover { text-decoration: underline !important; }"
        self.assertEqual(len(garde.fautes("a.css", css)), 1)

    def test_une_couleur_au_survol_passe(self):
        css = "#modernbb a:hover { color: var(--wm-accent-fort); text-decoration: none; }"
        self.assertEqual(garde.fautes("a.css", css), [])

    def test_le_soulignement_au_repos_du_reglage_de_confort_passe(self):
        css = (
            "body.wm-liens-soulignes #modernbb a:not(.wm-btn) { text-decoration: underline; }\n"
            "@media (prefers-contrast: more) { #modernbb a { text-decoration: underline; } }"
        )
        self.assertEqual(garde.fautes("a.css", css), [])

    def test_un_commentaire_qui_en_parle_ne_compte_pas(self):
        css = "/* a:hover { text-decoration: underline } */ #m a:hover { color: red; }"
        self.assertEqual(garde.fautes("a.css", css), [])

    def test_le_fichier_construit_n_est_pas_relu(self):
        self.assertNotIn("wild-mystery.css", [f.name for f in garde.feuilles()])


if __name__ == "__main__":
    unittest.main()
