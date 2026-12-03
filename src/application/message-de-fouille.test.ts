import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { redigerLaFouille } from "./message-de-fouille.ts";
import type { FouilleEnAttente } from "./ports.ts";

const BASE: FouilleEnAttente = {
  messageId: 15756,
  sujetId: 1020,
  mentionne: "Jake Dalziel",
  essais: 0,
  zone: "Steppes Arides",
  issue: "bredouille",
};

//  ── CE QU'ON MESURE, ET POURQUOI ────────────────────────────────────
//
//  « La fouille ne fonctionne pas » — 3 décembre. Elle fonctionnait :
//  elle ne disait rien. Ces contrôles tiennent donc UNE chose avant
//  toutes les autres : les cinq issues produisent un message, bredouille
//  comprise. Une issue qui rendrait du vide ramènerait exactement le
//  défaut qu'on répare.

Deno.test("LES CINQ ISSUES DISENT QUELQUE CHOSE, BREDOUILLE COMPRISE", () => {
  const cas: FouilleEnAttente[] = [
    { ...BASE, issue: "bredouille" },
    { ...BASE, issue: "pokedollars", montant: 60 },
    { ...BASE, issue: "objet", objet: "Potion" },
    { ...BASE, issue: "morceau", objet: "Morceau de Fossile Plaque" },
    { ...BASE, issue: "fossile", objet: "Fossile Plaque", espece: "Carapagos" },
  ];
  for (const f of cas) {
    const m = redigerLaFouille(f);
    assert(m.length > 60, `${f.issue} : message trop court — ${m}`);
    assertStringIncludes(m, "Fouille");
    //  LA ZONE EST NOMMÉE DANS LES CINQ : c'est ce qui rattache la
    //  réponse au geste, dans un sujet qui en contient dix.
    assertStringIncludes(m, "Steppes Arides");
  }
});

Deno.test("LA BREDOUILLE LE DIT, ET NE PROMET RIEN", () => {
  const m = redigerLaFouille({ ...BASE, issue: "bredouille" });
  assertStringIncludes(m, "ne trouves rien");
  //  PAS DE RAPPEL DE CRÉDIT : il n'y a rien à créditer, et la phrase
  //  « le gain est inscrit au registre » sous « tu ne trouves rien »
  //  serait une contradiction.
  assertEquals(m.includes("inscrit au registre"), false);
  //  ET ELLE DIT QUE ÇA SE REJOUE, sinon « rien » se lit comme une
  //  porte fermée.
  assertStringIncludes(m, "refouille");
});

Deno.test("LES POKÉDOLLARS S'ÉCRIVENT COMME DANS LE BILAN", () => {
  assertStringIncludes(
    redigerLaFouille({ ...BASE, issue: "pokedollars", montant: 60 }),
    "60 ₽",
  );
  //  AU-DESSUS DE MILLE, le séparateur est une espace, pas une
  //  virgule : c'est la forme de `bilan.ts`, et deux façons d'écrire
  //  un prix dans le même forum se remarquent.
  const gros = redigerLaFouille({ ...BASE, issue: "pokedollars", montant: 12400 });
  assertStringIncludes(gros, "12 400 ₽");
  assertEquals(gros.includes("12,400"), false);
});

Deno.test("UN OBJET SE NOMME SANS ARTICLE INVENTÉ", () => {
  const m = redigerLaFouille({ ...BASE, issue: "objet", objet: "Potion" });
  //  « Tu trouves : Potion. » plutôt que « une Potion » : le genre d'un
  //  nom français ne se devine pas, et « un Potion » est pire qu'un
  //  deux-points.
  assertStringIncludes(m, "Tu trouves : Potion.");
  assertEquals(/un Potion|une Potion/.test(m), false);
  //  ET LE RAPPEL EST LÀ : ce n'est pas encore dans le sac.
  assertStringIncludes(m, "clôture du sujet");
});

Deno.test("UN MORCEAU DIT LA RÈGLE DES TROIS", () => {
  const m = redigerLaFouille({
    ...BASE,
    issue: "morceau",
    objet: "Morceau de Fossile Plaque",
  });
  assertStringIncludes(m, "Morceau de Fossile Plaque");
  //  TROIS MORCEAUX FONT UN FOSSILE : ça ne se devine pas en regardant
  //  l'objet, et c'est la seule occasion de le dire.
  assertStringIncludes(m, "Trois morceaux");
});

Deno.test("UN FOSSILE ENTIER NOMME SON ESPÈCE, ET SE TAIT SANS ELLE", () => {
  const avec = redigerLaFouille({
    ...BASE,
    issue: "fossile",
    objet: "Fossile Plaque",
    espece: "Carapagos",
  });
  assertStringIncludes(avec, "Carapagos");
  //  SANS ESPÈCE CONNUE, PAS DE PHRASE INVENTÉE — et surtout pas
  //  « peut en tirer un null ».
  const sans = redigerLaFouille({ ...BASE, issue: "fossile", objet: "Fossile Plaque" });
  assertStringIncludes(sans, "Fossile Plaque");
  assertEquals(sans.includes("laboratoire"), false);
  assertEquals(/null|undefined/.test(sans), false);
});

Deno.test("CE QUI VIENT DE LA BASE EST ÉCHAPPÉ", () => {
  //  Le nom d'une zone et celui d'un objet traversent la base ; un
  //  chevron qui passerait casserait la mise en page du sujet.
  const m = redigerLaFouille({
    ...BASE,
    zone: 'Zone <b>"test"</b>',
    issue: "objet",
    objet: "Objet & <script>",
  });
  assertEquals(m.includes("<b>"), false);
  assertEquals(m.includes("<script>"), false);
  assertStringIncludes(m, "&lt;b&gt;");
  assertStringIncludes(m, "Objet &amp; &lt;script&gt;");
});

Deno.test("LE MESSAGE EST DANS LE CADRE DU MAÎTRE DU JEU", () => {
  //  La même enveloppe que la carte de rencontre : deux encadrés
  //  différents pour deux réponses du même Maître du Jeu se
  //  remarqueraient.
  const m = redigerLaFouille({ ...BASE, issue: "pokedollars", montant: 60 });
  assertStringIncludes(m, '<div class="wm-combat wm-combat--fouille">');
  assertStringIncludes(m, "</div>");
});
