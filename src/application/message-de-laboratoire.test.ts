import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import {
  blocMontre,
  blocRefuseMontre,
  redigerLeMessageDuLaboratoire,
  redigerLEncadreDuLaboratoire,
  type ReveilAMontrer,
} from "./message-de-laboratoire.ts";
import { blocDeRefus } from "./resurrection.ts";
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
//  CE FICHIER A CHANGÉ DE CONTRAT LE 14 DÉCEMBRE AU SOIR, et il faut
//  le dire franchement parce que c'est un recul apparent.
//
//  AVANT : les contrôles ne recopiaient aucune prose. Ils appelaient
//  `blocDeResurrection` et vérifiaient que ses phrases se retrouvaient
//  mot pour mot dans la carte. Une phrase réécrite d'un côté cassait le
//  contrôle sans qu'on ait à le toucher — c'était bien, et ça tenait
//  tant que la carte RECOPIAIT les phrases.
//
//  MAINTENANT la carte COMPOSE : quatre rangs au lieu de deux phrases.
//  Il n'y a plus de source à comparer, donc il faut écrire la prose
//  attendue ici. Ce qu'on perd, on le sait : une retouche de
//  formulation devra être reportée dans ce fichier.
//
//  CE QU'ON NE PERD PAS, ET C'EST L'ESSENTIEL : les FAITS. Chaque
//  contrôle ci-dessous part du `ReveilAMontrer` et vérifie que ce qu'il
//  porte — l'espèce, le niveau, le sexe, le chromatique, le fossile, la
//  destination — ressort dans la carte. C'est la seule chose qui ne
//  doit jamais diverger, et elle est mesurée.

Deno.test("LA CARTE PORTE TOUS LES FAITS DU RÉVEIL", () => {
  const html = blocMontre({ ...LILIA, chromatique: true }, RACINE).join("\n");
  //  L'ESPÈCE DEUX FOIS SEULEMENT depuis la variante B : le rang
  //  d'identité et l'alternative de l'image. L'annonce ne la répète
  //  plus — c'était le défaut que cette variante corrige.
  assertEquals(
    html.match(/Lilia/g)?.length,
    2,
    "l'espèce doit être dans le rang d'identité et dans l'alternative",
  );
  assertStringIncludes(html, "Niv. 5");
  assertStringIncludes(html, 'data-wm-sexe="m"');
  assertStringIncludes(html, "Chromatique");
  assertStringIncludes(html, "Fossile Racine");
  assertStringIncludes(html, "ton équipe");
});

Deno.test("LES TROIS RANGS SORTENT DANS L'ORDRE DEMANDÉ", () => {
  //  VARIANTE B, choisie sur maquette le 16 décembre : l'annonce, puis
  //  une seule ligne d'identité « Lilia ♂ Niv. 5 », puis la
  //  provenance.
  const html = blocMontre(LILIA, RACINE).join("\n");
  const rangs = ["wm-labo__bravo", "wm-labo__identite", "wm-labo__nom", "wm-labo__venu"];
  const places = rangs.map((r) => html.indexOf(r));
  for (const [i, place] of places.entries()) {
    assert(place >= 0, `le rang ${rangs[i]} est absent`);
  }
  for (let i = 1; i < places.length; i++) {
    assert(
      places[i - 1] < places[i],
      `${rangs[i]} passe avant ${rangs[i - 1]} : la hiérarchie est dans le désordre`,
    );
  }
});

Deno.test("L'ANNONCE EST CELLE QU'ELLE A ÉCRITE", () => {
  const html = blocMontre(LILIA, RACINE).join("\n");
  assertStringIncludes(html, "Félicitations, il rejoint ton équipe !");
});

Deno.test("LE SEXE ET LE NIVEAU SONT SÉPARÉS PAR UNE ESPACE DU HTML", () => {
  //  LA LEÇON DE `bilan.ts`, 7 DÉCEMBRE : sans feuille de style, trois
  //  `<span>` collés donnent « CAPTURÉFarfuretniv. 19 ». Ici, un
  //  lecteur sans CSS doit lire « ♂ Niv. 5 » et pas « ♂Niv. 5 ».
  const html = blocMontre(LILIA, RACINE).join("\n");
  assertStringIncludes(html, "</span> <span");
  const sansBalises = html.replace(/<[^>]*>/g, "");
  assertStringIncludes(sansBalises, "Lilia ♂ Niv. 5");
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
  //  LES QUATRE RANGS RESTENT : c'est le texte qui porte l'annonce,
  //  pas l'image.
  assertStringIncludes(html, "Félicitations, il rejoint ton équipe !");
  assertStringIncludes(html, "Debugant");
  assertStringIncludes(html, "Niv. 5");
  assertStringIncludes(html, "Fossile Racine");
});

Deno.test("UNE RACINE VIDE N'EN POSE PAS NON PLUS", () => {
  const html = blocMontre(LILIA, "   ").join("\n");
  assert(!html.includes("<img"), `une image est partie sans racine : ${html}`);
});

Deno.test("LA BOÎTE ET L'ÉQUIPE NE DISENT PAS LA MÊME CHOSE", () => {
  const equipe = blocMontre({ ...LILIA, ou: "equipe" }, RACINE).join("\n");
  const boite = blocMontre({ ...LILIA, ou: "boite" }, RACINE).join("\n");

  assertStringIncludes(equipe, "rejoint ton équipe !");
  assertStringIncludes(boite, "rejoint tes boîtes !");

  //  LA RAISON NE S'ÉCRIT QUE QUAND IL Y EN A UNE : « rejoint ton
  //  équipe » n'appelle aucune explication, « rejoint tes boîtes » si.
  assertStringIncludes(boite, "Ton équipe était pleine.");
  assert(
    !equipe.includes("Ton équipe était pleine"),
    `une équipe pleine annoncée alors que le pokémon y est : ${equipe}`,
  );
});

Deno.test("LES BOÎTES SONT AU PLURIEL — IL Y EN A QUINZE DEPUIS LA 0119", () => {
  const boite = blocMontre({ ...LILIA, ou: "boite" }, RACINE).join("\n");
  assert(
    !/rejoint ta boîte/.test(boite),
    `le singulier d'avant la 0119 est revenu : ${boite}`,
  );
});

Deno.test("UN SEXE INCONNU N'ÉCRIT AUCUN SIGNE, MAIS GARDE LE NIVEAU", () => {
  //  « Un ? à la place du sexe d'un Métamorph dirait qu'il en a un
  //  qu'on ignore ; il n'en a pas. »
  const html = blocMontre({ ...LILIA, sexe: "inconnu" }, RACINE).join("\n");
  assert(!html.includes("wm-labo__sexe"), `un signe de sexe a été posé : ${html}`);
  assertStringIncludes(html, "Niv. 5");
});

Deno.test("LE SIGNE DU SEXE SE VOIT ET S'ENTEND SUR LA CARTE", () => {
  const male = blocMontre(LILIA, RACINE).join("\n");
  assertStringIncludes(male, 'class="wm-labo__sexe" data-wm-sexe="m"');
  assertStringIncludes(male, 'aria-label="Mâle"');
  assertStringIncludes(male, "♂");

  const femelle = blocMontre({ ...LILIA, sexe: "f" }, RACINE).join("\n");
  assertStringIncludes(femelle, 'aria-label="Femelle"');
  assertStringIncludes(femelle, "♀");
});

Deno.test("LE CHROMATIQUE EST UNE PASTILLE, ET IL N'APPARAÎT QUE S'IL EST VRAI", () => {
  const banal = blocMontre(LILIA, RACINE).join("\n");
  assert(!banal.includes("Chromatique"), `un chromatique est apparu de nulle part : ${banal}`);

  const rare = blocMontre({ ...LILIA, chromatique: true }, RACINE).join("\n");
  assertStringIncludes(rare, '<span class="wm-labo__chromatique">Chromatique</span>');
});

Deno.test("UN REFUS N'A PAS DE SPRITE, ET GARDE SES TROIS PHRASES", () => {
  //  LE REFUS N'A PAS CHANGÉ : pas de nom à mettre en gros, pas de
  //  traits à aligner — trois phrases. Il appelle donc toujours
  //  `blocDeRefus`, et le contrôle peut encore comparer à la source.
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

Deno.test("CHAQUE RÉVEIL D'UN PANIER NOMME SON FOSSILE", () => {
  //  C'EST TOUTE LA RAISON D'ÊTRE DU RANG DE PROVENANCE. Elle ne l'a
  //  pas demandé ; sans lui, trois félicitations d'affilée ne se
  //  rattachent à aucune des trois demandes.
  const html = redigerLEncadreDuLaboratoire([
    blocMontre(LILIA, RACINE),
    blocMontre(
      { ...LILIA, fossile: "Fossile Griffe", espece: "Anorith", especeId: 347 },
      RACINE,
    ),
    blocMontre({ ...LILIA, fossile: "Vieil Ambre", espece: "Ptéra", especeId: 142 }, RACINE),
  ]);
  for (const fossile of ["Fossile Racine", "Fossile Griffe", "Vieil Ambre"]) {
    assertStringIncludes(html, `Depuis ton ${fossile}.`);
  }
});

Deno.test("LE MESSAGE PORTE LA TÊTE ET L'ENCADRÉ — ET PAS LE CODE", () => {
  /*  « Le sprite est déformé, il est pixellisé et n'affiche pas le
      code stp. » — 14 décembre.

      J'AI LU CETTE PHRASE À L'ENVERS. C'était un impératif : retire le
      code. J'ai compris une constatation — « il n'affiche pas le
      code » —, mesuré longuement qu'il s'affichait, puis ajouté un
      cadre pour qu'on le voie mieux. L'exact contraire.

      LE RETRAIT EST SANS DANGER parce que le filet de reprise n'est
      pas ce paragraphe : c'est le marqueur caché `[[WM:…:CODE]]` que
      l'adaptateur de publication pose lui-même, et que
      `messagePortantUnMarqueur` retrouve après une coupure. */
  const entete = annoncer("laboratoire", "le laboratoire a terminé.");
  const m = redigerLeMessageDuLaboratoire(entete, [blocMontre(LILIA, RACINE)]);
  assertStringIncludes(m, "Retour du laboratoire");
  assert(!m.includes("CODE :"), `le code est encore écrit : ${m}`);
  //  LE CODE N'ARRIVE PLUS JUSQU'ICI : la fonction ne le prend plus en
  //  paramètre, donc chercher sa valeur dans la sortie ne mesurerait
  //  rien. La mesure qui compte est dans `rendre-les-fossiles.test.ts`
  //  (« le code n'est plus écrit, mais il arrive au forum ») : elle
  //  passe par le vrai chemin, avec un code réel dans le verdict, et
  //  vérifie les deux côtés — absent du corps, présent chez
  //  l'adaptateur qui pose le marqueur.
  assert(
    m.indexOf("Retour du laboratoire") < m.indexOf("wm-combat--laboratoire"),
    "la tête doit précéder l'encadré",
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
  assertStringIncludes(html, "Fossile &quot;Racine&quot;");
});

//  ── L'INFOBULLE, 14 DÉCEMBRE ────────────────────────────────────────
//
//  « Tu peux mettre une infobulle au pokémon qu'on récupère ? »
//
//  CE QU'ELLE DOIT APPORTER, et c'est tout l'enjeu : les types et le
//  talent, qui ne sont écrits nulle part ailleurs. Une bulle qui
//  répéterait l'espèce et le niveau ferait un survol pour rien.
//
//  LE SEXE A CHANGÉ DE CAMP LE SOIR MÊME. Il justifiait une bulle tant
//  qu'il n'était écrit que dans la phrase ; il est maintenant dans le
//  rang des traits, en clair, sous le nom. Une bulle qui ne porterait
//  que lui est devenue exactement ce qu'on refusait : un survol pour
//  relire ce qu'on a déjà sous les yeux.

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

Deno.test("UN SEXE CONNU NE SUFFIT PLUS À OUVRIR UNE BULLE", () => {
  //  LILIA a un sexe et rien d'autre : ni talent, ni types. Avant les
  //  quatre rangs, elle avait une bulle qui disait « Lilia · Niv. 5 ·
  //  ♂ » — trois choses maintenant écrites sur la carte.
  const html = blocMontre(LILIA, RACINE).join("\n");
  assert(!html.includes("wm-infobulle"), `une bulle qui répète la carte : ${html}`);
  //  ET PAS DE `tabindex` : on ne met pas une étape de tabulation sur
  //  une image qui n'ouvre rien.
  assert(!html.includes("tabindex"), `une tabulation sans bulle : ${html}`);
  //  MAIS LE SEXE EST BIEN LÀ, dans le rang des traits.
  assertStringIncludes(html, "wm-labo__sexe");
});

Deno.test("UN SEXE INCONNU N'ÉCRIT PAS DE SIGNE DANS LA BULLE NON PLUS", () => {
  const html = blocMontre({ ...AVEC_BULLE, sexe: "inconnu" }, RACINE).join("\n");
  assert(!html.includes("wm-infobulle__sexe"), `un signe de sexe a été posé : ${html}`);
  //  MAIS LA BULLE EXISTE QUAND MÊME : elle a les types et le talent.
  assertStringIncludes(html, "wm-infobulle");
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

Deno.test("UN TALENT SEUL SUFFIT À OUVRIR LA BULLE", () => {
  const html = blocMontre({ ...LILIA, talent: "Armurbaston", types: [] }, RACINE).join("\n");
  assertStringIncludes(html, "wm-infobulle");
  assertStringIncludes(html, "Armurbaston");
});

Deno.test("SANS SPRITE, PAS DE BULLE NON PLUS", () => {
  //  La bulle vit sur la vignette ; sans image, il n'y a pas de
  //  vignette, et une bulle accrochée à rien ne s'ouvrirait jamais.
  const html = blocMontre({ ...AVEC_BULLE, especeId: 0 }, RACINE).join("\n");
  assert(!html.includes("wm-infobulle"), `une bulle sans sprite : ${html}`);
  //  LES QUATRE RANGS RESTENT.
  assertStringIncludes(html, "Félicitations, il rejoint ton équipe !");
  assertStringIncludes(html, "Niv. 5");
});

//  ── LE PRONOM DE L'ANNONCE (16 décembre) ────────────────────────────
//
//  La variante B ne répète plus le nom dans l'annonce, donc elle porte
//  un pronom — et un pronom français s'accorde. C'est le SEUL endroit
//  de la carte où le sexe est deviné plutôt que montré.

Deno.test("L'ANNONCE S'ACCORDE AU SEXE", () => {
  assertStringIncludes(
    blocMontre(LILIA, RACINE).join("\n"),
    "Félicitations, il rejoint ton équipe !",
  );
  assertStringIncludes(
    blocMontre({ ...LILIA, sexe: "f" }, RACINE).join("\n"),
    "Félicitations, elle rejoint ton équipe !",
  );
});

Deno.test("UN SEXE INCONNU PREND « IEL »", () => {
  //  J'avais mis « il », faute de pronom neutre d'usage courant.
  //  Callista a tranché le 16 décembre : « quand on n'a pas le
  //  pronom, sinon on dit iel ». « Il » pour un Métamorph lui donnait
  //  un genre qu'il n'a pas — ce que le reste de la carte se refuse
  //  justement à faire.
  const html = blocMontre({ ...LILIA, sexe: "inconnu" }, RACINE).join("\n");
  assertStringIncludes(html, "Félicitations, iel rejoint ton équipe !");
  //  MAIS LE RANG D'IDENTITÉ, LUI, NE DEVINE RIEN : pas de signe.
  assert(!html.includes("wm-labo__sexe"), `un signe de sexe a été posé : ${html}`);
});

Deno.test("LE NOM VIT DANS LE RANG D'IDENTITÉ, PAS DANS SON PROPRE PARAGRAPHE", () => {
  //  VARIANTE B : « Lilia ♂ Niv. 5 » sur une ligne. Le nom est un
  //  `<span>` de la ligne, et non plus un `<p>` à lui seul.
  const html = blocMontre(LILIA, RACINE).join("\n");
  assertStringIncludes(html, '<p class="wm-labo__identite">');
  assertStringIncludes(html, '<span class="wm-labo__nom">Lilia</span>');
  assert(
    !html.includes('<p class="wm-labo__nom">'),
    `le nom a gardé son paragraphe d'avant : ${html}`,
  );
});

Deno.test("ET LE CHROMATIQUE FERME LA LIGNE, APRÈS LE NIVEAU", () => {
  const html = blocMontre({ ...LILIA, chromatique: true }, RACINE).join("\n");
  const ligne = /<p class="wm-labo__identite">([\s\S]*?)<\/p>/.exec(html);
  assert(ligne !== null, "le rang d'identité est introuvable");
  assert(
    ligne[1].indexOf("wm-labo__niveau") < ligne[1].indexOf("wm-labo__chromatique"),
    `le chromatique passe avant le niveau : ${ligne[1]}`,
  );
});
