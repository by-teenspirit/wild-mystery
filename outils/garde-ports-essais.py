#!/usr/bin/env python3
"""Essais de la règle 61 (outils/garde-ports.py)."""
import importlib.util
import subprocess
import sys
import unittest
from pathlib import Path

_ICI = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("garde_ports", _ICI / "garde-ports.py")
garde = importlib.util.module_from_spec(_spec)
sys.modules["garde_ports"] = garde
_spec.loader.exec_module(garde)

CAS = """
export class Lire {
  constructor(
    private readonly faune: Faune,
    // un commentaire, avec une virgule
    private readonly horloge: { maintenant: () => Date },
    private readonly oeufs: Oeufs | null = null,
    private readonly combien = 10,
  ) {}
}
"""


class Regle(unittest.TestCase):
    def setUp(self):
        self.classes = garde.constructeurs({"lire.ts": CAS})

    def test_les_parametres_se_comptent_malgre_les_fleches_et_les_commentaires(self):
        self.assertEqual(len(self.classes["Lire"]), 4)

    def test_un_port_nul_par_defaut_est_obligatoire_un_reglage_non(self):
        self.assertEqual(garde.ports_obligatoires(self.classes["Lire"]), 3)

    def test_un_port_oublie_est_refuse_et_nomme(self):
        f = garde.fautes("const l = new Lire(faune, { maintenant: () => new Date() });", self.classes)
        self.assertEqual(len(f), 1)
        self.assertIn("oeufs", f[0])

    def test_tous_les_ports_passent_meme_sans_le_reglage(self):
        releve = "const l = new Lire(\n  faune, // la faune\n  { maintenant: () => new Date() },\n  new OeufsSupabase(appeler),\n);"
        self.assertEqual(garde.fautes(releve, self.classes), [])

    def test_une_classe_qui_n_est_pas_un_cas_d_usage_est_ignoree(self):
        self.assertEqual(garde.fautes("new Map();", self.classes), [])

    def test_la_releve_du_depot_passe(self):
        r = subprocess.run([sys.executable, str(_ICI / "garde-ports.py")], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout)


if __name__ == "__main__":
    sys.exit(0 if unittest.main(exit=False, verbosity=1).result.wasSuccessful() else 1)
