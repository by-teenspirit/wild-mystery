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
import { redigerLaResurrection, redigerLeRefusDeFossile } from "./resurrection.ts";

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
