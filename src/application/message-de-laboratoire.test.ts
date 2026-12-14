import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import {
  blocMontre,
  blocRefuseMontre,
  redigerLeMessageDuLaboratoire,
  redigerLEncadreDuLaboratoire,
  type ReveilAMontrer,
} from "./message-de-laboratoire.ts";
import { blocDeRefus, blocDeResurrection } from "./resurrection.ts";
import { annoncer } from "./annonce.ts";
import { adresseDuSpriteFige } from "./sprite.ts";

const RACINE = "https://by-teenspirit.github.io/wild-mystery/";

//  LILIA, 345, du Fossile Racine : c'est le réveil qu'elle a posté le
//  14 décembre sur /t99#15814, et c'est lui qui a demandé cette carte.
const LILIA: ReveilAMontrer = {
  pseudo: "Jake Dalziel",
  fossile: "Fossile Racine",
  espece: "Lilia",
  especeId: 345,
  niveau: 5,
  sexe: "m",
  chromatique: false,
  ou: "equipe",
};

//  ── CE QU'ON MESURE, ET POURQUOI ────────────────────────────────────
//
//  UNE SEULE CHOSE AVANT TOUTES LES AUTRES : que la carte ne change pas
//  les mots. `resurrection.ts` porte les phrases, ce fichier les
//  dispose, et la frontière doit tenir — sinon on se retrouve avec deux
//  versions d'une même annonce qui divergent au fil des retouches.
//
//  Les contrôles ne recopient donc AUCUNE prose : ils appellent
//  `blocDeResurrection` et vérifient que ce qu'il rend se retrouve dans
//  la carte, échappé. Une phrase réécrite d'un côté casse le contrôle
//  sans qu'on ait à le mettre à jour.

Deno.test("LA CARTE NE CHANGE PAS LES MOTS DU RÉVEIL", () => {
  const html = blocMontre(LILIA, RACINE).join("\n");
  for (const phrase of blocDeResurrection(LILIA)) {
    assertStringIncludes(html, phrase);
  }
});

Deno.test("LE SPRITE VIENT DE L'ESPÈCE DU VERDICT", () => {
  const html = blocMontre(LILIA, RACINE).join("\n");
  const attendue = adresseDuSpriteFige(RACINE, 345);
  assert(attendue !== null);
  assertStringIncludes(html, `src="${attendue}"`);
  //  LE NUMÉRO EN CLAIR À LA FIN, parce que le navigateur réécrit ce
  //  sprite selon le style choisi par le lecteur (`sprite.ts`).
  assertStringIncludes(html, "345.png");
});

Deno.test("L'ALTERNATIVE PORTE LE NOM, JAMAIS VIDE", () => {
  const html = blocMontre(LILIA, RACINE).join("\n");
  assertStringIncludes(html, 'alt="Lilia"');
  //  C'EST LE DÉFAUT DU 18 NOVEMBRE SUR /t1000 : Forumactif remplit
  //  les alternatives vides avec le titre du sujet et le nom du
  //  fichier. Un sprite qui ne charge pas afficherait « Ramener un
  //  fossile à la vie 345 ».
  assert(!html.includes('alt=""'), `une alternative vide a repassé : ${html}`);
});

Deno.test("SANS SPRITE, LA CARTE TIENT DEBOUT", () => {
  //  Une espèce hors Pokédex — `Debugant` vit à des numéros qui ne sont
  //  pas des numéros d'espèce. Pas d'image plutôt qu'une image cassée.
  const html = blocMontre({ ...LILIA, especeId: 0, espece: "Debugant" }, RACINE).join("\n");
  assert(!html.includes("<img"), `une image est partie sans adresse : ${html}`);
  for (const phrase of blocDeResurrection({ ...LILIA, espece: "Debugant" })) {
    assertStringIncludes(html, phrase);
  }
});

Deno.test("UNE RACINE VIDE N'EN POSE PAS NON PLUS", () => {
  const html = blocMontre(LILIA, "   ").join("\n");
  assert(!html.includes("<img"), `une image est partie sans racine : ${html}`);
});

Deno.test("LA BOÎTE ET L'ÉQUIPE DISENT CHACUNE LEUR PHRASE", () => {
  const equipe = blocMontre({ ...LILIA, ou: "equipe" }, RACINE).join("\n");
  const boite = blocMontre({ ...LILIA, ou: "boite" }, RACINE).join("\n");
  assertStringIncludes(equipe, blocDeResurrection({ ...LILIA, ou: "equipe" })[1]);
  assertStringIncludes(boite, blocDeResurrection({ ...LILIA, ou: "boite" })[1]);
  assert(equipe !== boite);
});

Deno.test("LE CHROMATIQUE ET LE SEXE RESTENT DANS LA PREMIÈRE PHRASE", () => {
  const cas: ReveilAMontrer[] = [
    { ...LILIA, sexe: "f", chromatique: true },
    { ...LILIA, sexe: "inconnu", chromatique: false },
  ];
  for (const r of cas) {
    const html = blocMontre(r, RACINE).join("\n");
    assertStringIncludes(html, blocDeResurrection(r)[0]);
  }
});

Deno.test("UN REFUS N'A PAS DE SPRITE, ET GARDE SES TROIS PHRASES", () => {
  const detail = "Le fossile n'est plus dans ton sac.";
  const html = blocRefuseMontre("Vieil Ambre", detail).join("\n");
  assert(!html.includes("<img"), `un refus a sorti une image : ${html}`);
  for (const phrase of blocDeRefus("Vieil Ambre", detail)) {
    assertStringIncludes(html, phrase);
  }
});

Deno.test("L'ENCADRÉ EST CELUI DES AUTRES MESSAGES DU MAÎTRE DU JEU", () => {
  const html = redigerLEncadreDuLaboratoire([blocMontre(LILIA, RACINE)]);
  //  LA MÊME ENVELOPPE QUE LA RENCONTRE, LA FOUILLE ET LA PENSION : un
  //  joueur ne doit pas apprendre à lire deux cadres.
  assertStringIncludes(html, '<div class="wm-combat wm-combat--laboratoire">');
  assertStringIncludes(html, '<p class="wm-combat__surtitre">Laboratoire</p>');
});

Deno.test("UN PANIER REND UN BLOC PAR DEMANDE, DANS L'ORDRE REÇU", () => {
  const second: ReveilAMontrer = {
    ...LILIA,
    fossile: "Fossile Griffe",
    espece: "Anorith",
    especeId: 347,
  };
  const html = redigerLEncadreDuLaboratoire([
    blocMontre(LILIA, RACINE),
    blocMontre(second, RACINE),
  ]);
  assertEquals(html.match(/wm-labo__reveil/g)?.length, 2);
  assert(
    html.indexOf("Fossile Racine") < html.indexOf("Fossile Griffe"),
    "l'ordre des blocs n'est pas celui qu'on a donné",
  );
  //  UN SEUL SURTITRE POUR TOUT LE PANIER : c'est un message, pas deux.
  assertEquals(html.match(/wm-combat__surtitre/g)?.length, 1);
});

Deno.test("LE MESSAGE PORTE LA TÊTE, L'ENCADRÉ ET LE CODE, DANS CET ORDRE", () => {
  const entete = annoncer("laboratoire", "le laboratoire a terminé.");
  const m = redigerLeMessageDuLaboratoire(entete, [blocMontre(LILIA, RACINE)], "WM-YWQE-WEL");
  assertStringIncludes(m, "Retour du laboratoire");
  //  LE CODE EST HORS DE L'ENCADRÉ : on le recopie, on ne le décore pas.
  assertStringIncludes(m, "CODE : WM-YWQE-WEL");
  assert(
    m.indexOf("Retour du laboratoire") < m.indexOf("wm-combat--laboratoire"),
    "la tête doit précéder l'encadré",
  );
  assert(
    m.indexOf("wm-combat--laboratoire") < m.indexOf("CODE :"),
    "le code doit suivre l'encadré",
  );
});

Deno.test("UN NOM D'ESPÈCE N'INJECTE RIEN", () => {
  //  Les noms viennent de la base, et la base tient des noms que
  //  personne n'a saisis à la main — mais l'échappement ne coûte rien
  //  et c'est la règle de tous les autres messages.
  const html = blocMontre(
    { ...LILIA, espece: "<script>alert(1)</script>", fossile: 'Fossile "Racine"' },
    RACINE,
  ).join("\n");
  assert(!html.includes("<script>"), `une balise a traversé : ${html}`);
  assertStringIncludes(html, "&lt;script&gt;");
});

//  ── L'INFOBULLE, 14 DÉCEMBRE ────────────────────────────────────────
//
//  « Tu peux mettre une infobulle au pokémon qu'on récupère ? »
//
//  CE QU'ELLE DOIT APPORTER, et c'est tout l'enjeu : les types et le
//  talent, qui ne sont écrits nulle part ailleurs. Une bulle qui
//  répéterait l'espèce et le niveau ferait un survol pour rien.

const AVEC_BULLE: ReveilAMontrer = {
  ...LILIA,
  talent: "Succion",
  types: ["roche", "plante"],
};

Deno.test("LA BULLE PORTE LE TALENT ET LES TYPES", () => {
  const html = blocMontre(AVEC_BULLE, RACINE).join("\n");
  assertStringIncludes(html, '<span class="wm-infobulle" role="tooltip">');
  assertStringIncludes(html, "Succion");
  assertStringIncludes(html, 'data-wm-type="roche"');
  assertStringIncludes(html, 'data-wm-type="plante"');
  //  LES PASTILLES PORTENT LE NOM EN CAPITALE INITIALE, comme celles
  //  de la fiche de combat.
  assertStringIncludes(html, ">Roche<");
});

Deno.test("LE SEXE SE VOIT ET S'ENTEND", () => {
  const male = blocMontre(AVEC_BULLE, RACINE).join("\n");
  assertStringIncludes(male, 'data-wm-sexe="m"');
  assertStringIncludes(male, 'aria-label="Mâle"');
  assertStringIncludes(male, "♂");

  const femelle = blocMontre({ ...AVEC_BULLE, sexe: "f" }, RACINE).join("\n");
  assertStringIncludes(femelle, 'aria-label="Femelle"');
  assertStringIncludes(femelle, "♀");
});

Deno.test("UN SEXE INCONNU N'ÉCRIT PAS DE SIGNE", () => {
  //  « Un ? à la place du sexe d'un Métamorph dirait qu'il en a un
  //  qu'on ignore ; il n'en a pas. »
  const html = blocMontre({ ...AVEC_BULLE, sexe: "inconnu" }, RACINE).join("\n");
  assert(!html.includes("wm-infobulle__sexe"), `un signe de sexe a été posé : ${html}`);
  //  MAIS LA BULLE EXISTE QUAND MÊME : elle a les types et le talent.
  assertStringIncludes(html, "wm-infobulle");
});

Deno.test("SANS RIEN À AJOUTER, PAS DE BULLE NI DE TABULATION", () => {
  //  Ni talent, ni types, ni sexe connu : la bulle n'aurait que
  //  l'espèce et le niveau, déjà écrits dans la phrase juste à côté.
  const html = blocMontre({ ...LILIA, sexe: "inconnu" }, RACINE).join("\n");
  assert(!html.includes("wm-infobulle"), `une bulle vide a été posée : ${html}`);
  //  ET PAS DE `tabindex` : on ne met pas une étape de tabulation sur
  //  une image qui n'ouvre rien.
  assert(!html.includes("tabindex"), `une tabulation sans bulle : ${html}`);
});

Deno.test("LA BULLE EST FOCALISABLE QUAND ELLE EXISTE", () => {
  const html = blocMontre(AVEC_BULLE, RACINE).join("\n");
  assertStringIncludes(html, '<span class="wm-labo__vignette" tabindex="0">');
});

Deno.test("UN TYPE MAL FORMÉ EST ÉCARTÉ, PAS AFFICHÉ", () => {
  const html = blocMontre(
    { ...AVEC_BULLE, types: ["roche", "Roche Dure", "", "<b>feu</b>"] },
    RACINE,
  ).join("\n");
  assertStringIncludes(html, 'data-wm-type="roche"');
  assert(!html.includes("Roche Dure"), `un type mal formé est passé : ${html}`);
  assert(!html.includes("<b>"), `une balise a traversé : ${html}`);
});

Deno.test("UN TALENT VIDE NE FAIT PAS DE LIGNE", () => {
  const html = blocMontre({ ...AVEC_BULLE, talent: "   " }, RACINE).join("\n");
  assert(!html.includes("wm-infobulle__talent"), `une ligne de talent vide : ${html}`);
  //  LES TYPES SONT TOUJOURS LÀ.
  assertStringIncludes(html, 'data-wm-type="roche"');
});

Deno.test("SANS SPRITE, PAS DE BULLE NON PLUS", () => {
  //  La bulle vit sur la vignette ; sans image, il n'y a pas de
  //  vignette, et une bulle accrochée à rien ne s'ouvrirait jamais.
  const html = blocMontre({ ...AVEC_BULLE, especeId: 0 }, RACINE).join("\n");
  assert(!html.includes("wm-infobulle"), `une bulle sans sprite : ${html}`);
  //  LES PHRASES RESTENT.
  for (const phrase of blocDeResurrection(AVEC_BULLE)) {
    assertStringIncludes(html, phrase);
  }
});
