// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fossiles.test.ts
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  adresseDuFormulaire,
  cequOnADeLaCase,
  compteDeLaCase,
  lireLeFragment,
  lireLesFossiles,
  messageDuFormulaire,
  plancheDesFossiles,
} from "./fossiles.ts";

//  LE DÉCOR PREND SES NUMÉROS DANS LE VRAI `data/fossiles.json` : le
//  Vieil Ambre est 991005, son morceau 991105, et il rend Ptéra. Un
//  décor aux numéros inventés passerait contre un fichier qui dit
//  autre chose — c'est la leçon du harnais du répertoire.
const BRUT = {
  morceauxParFossile: 3,
  fossiles: [
    {
      clef: "racine",
      id: 991001,
      slug: "root-fossil",
      objet: "Fossile Racine",
      morceauId: 991101,
      especeId: 345,
      espece: "Lilia",
    },
    {
      clef: "ambre",
      id: 991005,
      slug: "old-amber",
      objet: "Vieil Ambre",
      morceauId: 991105,
      especeId: 142,
      espece: "Ptéra",
    },
  ],
};

const LUS = lireLesFossiles(BRUT);

Deno.test("LE FICHIER SE LIT, ET UNE FORME ABÎMÉE NE PLANTE PAS", () => {
  assertEquals(LUS.fossiles.length, 2);
  assertEquals(LUS.morceauxParFossile, 3);
  assertEquals(lireLesFossiles(null).fossiles, []);
  //  TROIS PAR DÉFAUT, même quand le fichier ne le dit pas : c'est la
  //  règle du sujet depuis toujours, pas une valeur à deviner.
  assertEquals(lireLesFossiles({ fossiles: [] }).morceauxParFossile, 3);
  //  UNE ENTRÉE SANS OBJET OU SANS MORCEAU N'EST PAS UN FOSSILE.
  assertEquals(
    lireLesFossiles({ fossiles: [{ id: 1, objet: "X" }, { id: 0, morceauId: 2, objet: "Y" }] })
      .fossiles,
    [],
  );
});

Deno.test("LA PLANCHE MONTRE LES ONZE, QU'ON LES AIT OU NON", () => {
  //  « afficher tous les fossiles » : la planche sert d'abord à savoir
  //  ce qui EXISTE et ce qu'on cherche.
  const vide = plancheDesFossiles(LUS, []);
  assertEquals(vide.length, 2);
  assertEquals(vide.map((c) => compteDeLaCase(c)), ["×0", "×0"]);
  assertEquals(vide.map((c) => cequOnADeLaCase(c)), ["rien", "rien"]);
  assertEquals(vide.map((c) => c.avecQuoi), [null, null]);
});

Deno.test("LE COMPTE EST CELUI DES MORCEAUX, ET L'ENTIER L'EMPORTE", () => {
  const p = plancheDesFossiles(LUS, [
    { objetId: 991105, quantite: 2 },
    { objetId: 991001, quantite: 1 },
  ]);
  //  DEUX MORCEAUX D'AMBRE : « ×2 », en couleur, et pas encore
  //  réveillable — il en faut trois.
  assertEquals(compteDeLaCase(p[1]), "×2");
  assertEquals(cequOnADeLaCase(p[1]), "morceaux");
  assertEquals(p[1].avecQuoi, null);
  //  UN FOSSILE RACINE ENTIER : « ×1 », et réveillable tout de suite.
  assertEquals(compteDeLaCase(p[0]), "×1");
  assertEquals(cequOnADeLaCase(p[0]), "entier");
  assertEquals(p[0].avecQuoi, "entier");
});

Deno.test("TROIS MORCEAUX SUFFISENT, ET L'ENTIER PASSE AVANT", () => {
  assertEquals(
    plancheDesFossiles(LUS, [{ objetId: 991105, quantite: 3 }])[1].avecQuoi,
    "morceaux",
  );
  //  LES DEUX EN MAIN : on consomme l'entier, pas trois morceaux. Le
  //  sujet le dit — « si vous possédez un fossile, il ne vous faudra
  //  qu'un seul morceau ».
  const deux = plancheDesFossiles(LUS, [
    { objetId: 991005, quantite: 1 },
    { objetId: 991105, quantite: 3 },
  ]);
  assertEquals(deux[1].avecQuoi, "entier");
  //  ET LE COMPTE MONTRE L'ENTIER : afficher « ×3 » à côté d'un
  //  fossile entier qu'on possède serait faux.
  assertEquals(compteDeLaCase(deux[1]), "×1");
});

Deno.test("UNE LIGNE DE SAC À ZÉRO OU ABÎMÉE NE COMPTE PAS", () => {
  const p = plancheDesFossiles(LUS, [
    { objetId: 991105, quantite: 0 },
    { objetId: 991105, quantite: -4 },
  ]);
  assertEquals(compteDeLaCase(p[1]), "×0");
});

Deno.test("LE FRAGMENT SE RELIT, ET IL SE MÉFIE", () => {
  const a = adresseDuFormulaire("ambre", "morceaux");
  const lu = lireLeFragment(a.slice(a.indexOf("#")), LUS);
  assertEquals(lu?.fossile.objet, "Vieil Ambre");
  assertEquals(lu?.avecQuoi, "morceaux");
  //  UNE CLEF INCONNUE NE DONNE RIEN : n'importe qui peut fabriquer un
  //  fragment et l'envoyer à quelqu'un d'autre.
  assertEquals(lireLeFragment('#wm-fossile={"f":"licorne","q":"entier"}', LUS), null);
  assertEquals(lireLeFragment('#wm-fossile={"f":"ambre","q":"magie"}', LUS), null);
  assertEquals(lireLeFragment("#wm-fossile=pas-du-json", LUS), null);
  assertEquals(lireLeFragment("#autre-chose", LUS), null);
});

Deno.test("LE FORMULAIRE GARDE LES TROIS LIGNES DU SUJET, ET EN AJOUTE UNE", () => {
  const m = messageDuFormulaire(LUS.fossiles[1], "morceaux", 3);
  //  LES TROIS LIGNES DE t99, mot pour mot : le staff les lit depuis
  //  des mois, et on n'invente pas un formulaire à côté d'un
  //  formulaire qui existe.
  assertEquals(m.split("\n").length, 4);
  assertEquals(m.startsWith("Lien vers la carte dresseur : réponse ici."), true);
  assertEquals(m.includes('Scientifique aidant à la démarche : @"Pseudo du joueur"'), true);
  assertEquals(m.includes("Nombre de morceaux de fossile : 3"), true);
  //  LA QUATRIÈME EST TOUT CE QUE LE BOUTON APPORTE : elle dit ce
  //  qu'on sort du sac, que le staff devait deviner jusque-là.
  assertEquals(m.includes("Ce que je sors de mon sac : 3 Morceaux de Vieil Ambre"), true);
});

Deno.test("AVEC UN FOSSILE ENTIER, LE FORMULAIRE NE RÉCLAME PAS DE MORCEAUX", () => {
  const m = messageDuFormulaire(LUS.fossiles[1], "entier", 3);
  assertEquals(m.includes("Nombre de morceaux de fossile : 0 (fossile entier)"), true);
  assertEquals(m.includes("Ce que je sors de mon sac : 1 Vieil Ambre"), true);
});
