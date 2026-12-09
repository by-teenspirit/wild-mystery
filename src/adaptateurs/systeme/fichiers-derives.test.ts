// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/systeme/fichiers-derives.test.ts
//
//  Les trois essais qui LISENT UN FICHIER DU DÉPÔT pour vérifier que
//  les lecteurs de `src/application/` pointent là où les outils
//  écrivent vraiment.
//
//  POURQUOI ILS SONT ICI ET PLUS DANS `src/application/`
//  ─────────────────────────────────────────────────────
//  Le CI lance les cas d'usage avec `--allow-env` seul, et les
//  adaptateurs avec `--allow-read`. Un essai qui ouvre un fichier est
//  un essai d'adaptateur : toucher le disque, c'est sortir du domaine.
//  Posés dans `src/application/`, ils tombaient en CI avec
//  « NotCapable: Requires read access » — vert en local, rouge sur le
//  dépôt, et le déploiement bloqué.
//
//  Les assertions n'ont pas bougé d'un caractère. Seul le dossier
//  change, et avec lui la permission qui va de soi.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import { adresseDuSpriteFige, STYLE_DU_FORUM } from "../../application/sprite.ts";
import {
  adresseDeLaVignette,
  adresseParIdentifiant,
  lireLaCarteDesVignettes,
} from "../../application/vignette-objet.ts";

const RACINE = new URL("../../../", import.meta.url);

Deno.test("LE CHEMIN EST CELUI DE LA COUVERTURE", async () => {
  //  Le test qui compte. `outils/sprites.py` écrit la couverture depuis
  //  les fichiers réels ; si notre chemin s'en écarte, les messages du
  //  Maître du Jeu pointent dans le vide.
  const brut = await Deno.readTextFile(new URL("data/sprites-couverture.json", RACINE));
  const couverture = JSON.parse(brut) as {
    styles: Record<string, { especes: Record<string, { fige: string }> }>;
  };
  const style = couverture.styles[STYLE_DU_FORUM];
  assert(style !== undefined, `le style « ${STYLE_DU_FORUM} » a disparu de la couverture`);

  const numeros = Object.keys(style.especes);
  assert(numeros.length > 900, `${numeros.length} espèces seulement`);

  for (const numero of numeros) {
    const attendu = style.especes[numero].fige;
    const rendu = adresseDuSpriteFige("https://exemple.test/", Number(numero));
    assertEquals(rendu, `https://exemple.test/${attendu}`, `espèce ${numero}`);
  }
});

Deno.test("LE FICHIER DU DÉPÔT SE LIT", async () => {
  //  CELUI-LÀ, ET PAS UN FAUX : c'est le fichier que la relève et la
  //  page iront chercher, et il est DÉRIVÉ par un outil. Un dérivé
  //  qui change de forme sans que personne le lise est précisément
  //  ce qu'un essai doit attraper.
  const brut = JSON.parse(
    await Deno.readTextFile(new URL("data/vignettes-objets.json", RACINE)),
  );
  const carte = lireLaCarteDesVignettes(brut);
  assertEquals(carte === null, false);
  assertEquals(adresseDeLaVignette(carte, "poke-ball")?.endsWith("/poke-ball.png"), true);
});

Deno.test("ET LE FICHIER DU DÉPÔT PORTE LA TABLE", async () => {
  const brut = JSON.parse(
    await Deno.readTextFile(new URL("data/vignettes-objets.json", RACINE)),
  );
  const carte = lireLaCarteDesVignettes(brut);
  //  LA POKÉ BALL EST LE CAS DE RÉFÉRENCE : 990001 depuis le premier
  //  jour, et son image existe.
  assertEquals(
    adresseParIdentifiant(carte, 990001)?.endsWith("/poke-ball.png"),
    true,
  );
});
