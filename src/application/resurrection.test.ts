// ════════════════════════════════════════════════════════════════════
//  src/application/resurrection.test.ts
//
//  Ce que ces tests gardent : un message posté ne se retire pas. Une
//  phrase qui annonce une espèce vide, un niveau faux, ou qui laisse
//  croire qu'un fossile est perdu alors qu'il ne l'est pas, reste dans
//  le sujet pour toujours.
//
//  ILS NE VÉRIFIENT PAS LA MISE EN FORME, et c'est volontaire : exiger
//  une virgule à sa place rendrait ce fichier insupportable à faire
//  vivre. Ils vérifient ce qui coûterait une soirée à Callista si ça
//  manquait.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import { marqueursDe } from "../adaptateurs/forumactif/marqueur.ts";
import {
  blocDeRefus,
  blocDeResurrection,
  redigerLaResurrection,
  redigerLeBilanDuLaboratoire,
  redigerLeRefusDeFossile,
} from "./resurrection.ts";

const CODE = "WM-J44T-EEE";

/** Un verdict de base, que chaque essai ajuste. Le niveau vient de la
 *  `0103` ; il n'est plus répété dans une constante de notre côté, et
 *  c'est tout l'objet de la réparation du 4 décembre. */
const RENDUE = {
  pseudo: "Anna",
  fossile: "Fossile Nautile",
  espece: "Amonistar",
  niveau: 5,
  sexe: "f",
  chromatique: false,
  ou: "equipe",
} as const;

Deno.test("la résurrection nomme le fossile, l'espèce et le niveau", () => {
  const texte = redigerLaResurrection(RENDUE, CODE);
  assert(texte.includes("Fossile Nautile"), texte);
  assert(texte.includes("Amonistar"), texte);
  assert(texte.includes("niveau 5"), texte);
  assert(texte.includes("ANNA"), texte);
  assert(texte.includes(`CODE : ${CODE}`), texte);
});

Deno.test("LE NIVEAU VIENT DU VERDICT, pas d'une constante d'ici", () => {
  //  Le 4 décembre, ce fichier portait `NIVEAU_A_LA_NAISSANCE = 15`
  //  quand la base posait 5 : le message annonçait un niveau que le
  //  joueur n'avait pas. L'essai passe un niveau qui n'est écrit nulle
  //  part dans le code, pour qu'une constante qui reviendrait se voie.
  assert(redigerLaResurrection({ ...RENDUE, niveau: 42 }, CODE).includes("niveau 42"));
});

Deno.test("le sexe et l'éclat sont dits, en toutes lettres", () => {
  assert(redigerLaResurrection({ ...RENDUE, sexe: "m" }, CODE).includes("mâle"));
  assert(redigerLaResurrection(RENDUE, CODE).includes("femelle"));
  assert(
    redigerLaResurrection({ ...RENDUE, chromatique: true }, CODE).includes("CHROMATIQUE"),
  );
  //  ET UN NON-CHROMATIQUE NE DIT RIEN : annoncer « pas chromatique »
  //  à chaque réveil est du bruit, et ça finirait par se lire comme un
  //  regret.
  assertEquals(redigerLaResurrection(RENDUE, CODE).includes("CHROMATIQUE"), false);
});

Deno.test("un sexe inconnu ne s'écrit pas", () => {
  //  Une espèce asexuée n'a rien à déclarer. « Sexe : inconnu »
  //  attirerait une question à laquelle il n'y a rien à répondre.
  const texte = redigerLaResurrection({ ...RENDUE, sexe: "inconnu" }, CODE);
  assertEquals(texte.includes("inconnu"), false, texte);
  assert(texte.includes("niveau 5."), texte);
});

Deno.test("le message dit OÙ le pokémon est allé", () => {
  //  « Il t'attend dans ta boîte » était faux depuis la 0103 : il entre
  //  dans l'équipe s'il y reste une place.
  assert(redigerLaResurrection(RENDUE, CODE).includes("équipe"));
  const enBoite = redigerLaResurrection({ ...RENDUE, ou: "boite" }, CODE);
  assert(enBoite.includes("boîte"), enBoite);
  assert(enBoite.includes("pleine"), enBoite);
});

Deno.test("le refus recopie le détail de la base et rassure sur le fossile", () => {
  const texte = redigerLeRefusDeFossile(
    "Anna",
    "Fossile Nautile",
    "Ce fossile n'est plus dans ton sac.",
    CODE,
  );
  assert(texte.includes("Fossile Nautile"), texte);
  assert(texte.includes("Ce fossile n'est plus dans ton sac."), texte);
  //  LA PREMIÈRE QUESTION DU JOUEUR : est-ce que je l'ai perdu ?
  assert(texte.includes("Rien n'a été consommé"), texte);
  assert(texte.includes(`CODE : ${CODE}`), texte);
});

Deno.test("aucun des deux ne pose de marqueur technique", () => {
  //  C'est l'adaptateur Forumactif qui le pose, et lui seul. Un second
  //  marqueur dans le même message casserait sa façon de retrouver son
  //  propre message après une coupure.
  for (
    const texte of [
      redigerLaResurrection(RENDUE, CODE),
      redigerLeRefusDeFossile("Anna", "Fossile Nautile", "Absent.", CODE),
    ]
  ) {
    assertEquals(marqueursDe(texte), []);
    assertEquals(texte.includes("[["), false, texte);
  }
});

// ── UN SEUL MESSAGE POUR TOUTE LA DEMANDE ───────────────────────────

Deno.test("LE BILAN N'OUVRE QU'UNE FOIS ET NE DONNE LE CODE QU'UNE FOIS", () => {
  //  « Un message qui les annonce tous ensemble » — 9 décembre. Si
  //  l'ouverture ou le code se répétaient, on aurait trois messages
  //  collés les uns aux autres, ce qu'elle a justement refusé.
  const bilan = redigerLeBilanDuLaboratoire("Anna", [
    blocDeResurrection(RENDUE),
    blocDeResurrection({ ...RENDUE, fossile: "Fossile Dôme", espece: "Kabuto" }),
    blocDeRefus("Fossile Nautile", "Fossile Nautile n'est pas dans ton sac."),
  ], CODE);
  assertEquals(bilan.split("le laboratoire a terminé").length - 1, 1);
  assertEquals(bilan.split("CODE :").length - 1, 1);
  assert(bilan.startsWith("ANNA, le laboratoire a terminé."));
  assert(bilan.trimEnd().endsWith(`CODE : ${CODE}`));
});

Deno.test("CHAQUE POKÉMON Y EST NOMMÉ, DANS L'ORDRE DES RANGS", () => {
  //  L'ORDRE EST CELUI DU PANIER, pas celui où la base a répondu : le
  //  joueur relit sa demande à côté de la réponse, et deux listes dans
  //  deux ordres l'obligeraient à les apparier à la main.
  const bilan = redigerLeBilanDuLaboratoire("Anna", [
    blocDeResurrection({ ...RENDUE, fossile: "Vieil Ambre", espece: "Ptéra" }),
    blocDeResurrection({ ...RENDUE, fossile: "Fossile Dôme", espece: "Kabuto" }),
  ], CODE);
  assert(bilan.indexOf("Vieil Ambre") < bilan.indexOf("Fossile Dôme"));
  assert(bilan.includes("Ptéra") && bilan.includes("Kabuto"));
});

Deno.test("UN REFUS AU MILIEU N'EMPÊCHE PAS D'ANNONCER LES AUTRES", () => {
  //  C'est la moitié de ce que vaut le groupement : un fossile absent
  //  ne doit pas priver le joueur du pokémon qui est né à côté.
  const bilan = redigerLeBilanDuLaboratoire("Anna", [
    blocDeRefus("Fossile Nautile", "Fossile Nautile n'est pas dans ton sac."),
    blocDeResurrection(RENDUE),
  ], CODE);
  assert(bilan.includes("n'est pas dans ton sac"));
  assert(bilan.includes(RENDUE.espece), bilan);
  assert(bilan.includes("Rien n'a été consommé"));
});

Deno.test("LE BLOC D'UN REFUS NOMME SON FOSSILE, PARCE QUE L'OUVERTURE NE LE FAIT PLUS", () => {
  //  Seul, le refus nomme le fossile dans sa première ligne. Dans un
  //  bilan, cette ligne est commune : si le bloc ne le nommait pas, le
  //  joueur lirait un refus sans savoir lequel de ses cinq fossiles est
  //  refusé.
  const bloc = blocDeRefus("Fossile Nautile", "détail");
  assert(bloc[0].includes("Fossile Nautile"), bloc[0]);
});

Deno.test("ET LES DEUX MESSAGES D'UN SEUL FOSSILE N'ONT PAS CHANGÉ D'UN MOT", () => {
  //  LES PHRASES SONT DÉJÀ SUR LE FORUM. Le groupement les sort de leur
  //  message pour en faire des blocs ; il ne les réécrit pas. Cet essai
  //  est là pour que la refonte du 9 décembre ne puisse pas déplacer
  //  une ligne blanche sans qu'on le voie.
  assertEquals(
    redigerLaResurrection(RENDUE, CODE).split("\n"),
    [
      "ANNA, le laboratoire a terminé.",
      "",
      `${RENDUE.fossile} → ${RENDUE.espece}, niveau ${RENDUE.niveau}, femelle.`,
      "",
      "Il a pris une place dans ton équipe.",
      "",
      `CODE : ${CODE}`,
    ],
  );
  assertEquals(
    redigerLeRefusDeFossile("Anna", "Fossile Nautile", "Pas dans ton sac.", CODE).split("\n"),
    [
      "ANNA, le laboratoire n'a pas pu analyser Fossile Nautile.",
      "",
      "Pas dans ton sac.",
      "",
      "Rien n'a été consommé. Si tu récupères ce fossile, redemande une analyse.",
      "",
      `CODE : ${CODE}`,
    ],
  );
});
