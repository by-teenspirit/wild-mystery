// ════════════════════════════════════════════════════════════════════
//  src/application/message-de-pension.test.ts
//
//  **Ce que l'accusé dit, et ce qu'il ne dit jamais.**
//
//  « Le Maître du Jeu doit passer dans la Pension d'Aulne juste après
//  le message d'un joueur simplement pour l'informer que sa demande a
//  bien été prise en compte. Mais la pension l'accepte toute seule. »
//  — 7 décembre 2026.
//
//  Les deux moitiés de cette phrase sont deux essais d'ici :
//
//  · il INFORME : les chiffres du séjour y sont, tous ;
//  · la pension ACCEPTE TOUTE SEULE : il ne fait jamais attendre le
//    staff, et aucun des quatre gestes ne parle de validation.
//
//  **Un chiffre manquant ne devient pas une tournure.** C'est la règle
//  du 7 décembre sur le texte : chaque ligne est conditionnée à sa
//  donnée, et sans la donnée la ligne ne s'écrit pas. Le message reste
//  alors pauvre, et c'est préférable à un message qui invente.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import type { PensionEnAttente } from "./ports.ts";
import { GESTES, redigerLaPension } from "./message-de-pension.ts";

function ligne(
  quoi: PensionEnAttente["quoi"],
  charge: PensionEnAttente["charge"] = {},
): PensionEnAttente {
  return {
    messageId: 15900,
    sujetId: 1028,
    mentionne: "Jake Dalziel",
    essais: 0,
    quoi,
    charge,
  };
}

const CHEZ_AULNE = {
  pokemon: "Pikuchu",
  espece: "Pikachu",
  niveau: 12,
  tarif: 500,
  joursParNiveau: 10,
  plafond: 10,
  publique: true,
  gerant: null,
};

Deno.test("UN DÉPÔT DIT LE RYTHME, LE PLAFOND ET LE TARIF", () => {
  const m = redigerLaPension(ligne("confie", CHEZ_AULNE));
  assertStringIncludes(m, "Pikuchu (Pikachu) est en pension à la pension d'Aulne.");
  assertStringIncludes(m, "Niv. 12");
  //  LE RYTHME SANS LE PLAFOND LAISSERAIT CROIRE qu'un séjour de six
  //  mois donne dix-huit niveaux. Les deux vont ensemble.
  assertStringIncludes(m, "Un niveau tous les 10 jours, jusqu'à 10 niveaux.");
  assertStringIncludes(m, "Tarif : 500 ₽ par jour de garde, payés à la reprise");
});

Deno.test("CHEZ AULNE, IL N'Y A PERSONNE À ATTENDRE", () => {
  //  « La pension l'accepte toute seule. » Le message ne doit donc
  //  jamais faire attendre quoi que ce soit chez Aulne.
  const m = redigerLaPension(ligne("confie", CHEZ_AULNE));
  assertStringIncludes(m, "il n'y a personne à attendre");
  assertEquals(/staff|valid|attente de|examin/i.test(m), false, m);
});

Deno.test("CHEZ UN GÉRANT, LE SÉJOUR N'A PAS COMMENCÉ, ET ON LE DIT", () => {
  //  LA SEULE ATTENTE DE TOUTE LA PENSION, et elle n'est pas celle du
  //  staff : il faut que le gérant prenne. Ne pas le dire ferait croire
  //  à un joueur que son Pokémon gagne des niveaux alors qu'il attend
  //  à la porte.
  const m = redigerLaPension(ligne("confie", {
    ...CHEZ_AULNE,
    publique: false,
    gerant: "Erin Kavanagh",
    joursParNiveau: 7,
  }));
  assertStringIncludes(m, "est en pension chez Erin Kavanagh");
  assertStringIncludes(m, "Un niveau tous les 7 jours");
  assertStringIncludes(m, "Le séjour commencera quand le gérant l'aura pris.");
});

Deno.test("UNE REPRISE DIT LES JOURS, LES NIVEAUX ET LA SOMME", () => {
  //  LE JOUEUR DOIT POUVOIR REFAIRE LE COMPTE DE TÊTE : vingt-cinq
  //  jours à dix jours le niveau, deux niveaux, douze devient
  //  quatorze. Sans les trois chiffres, « tu as gagné 2 niveaux » est
  //  une affirmation qu'on ne peut pas vérifier.
  const m = redigerLaPension(ligne("rendu", {
    ...CHEZ_AULNE,
    niveau: 14,
    jours: 25,
    niveaux: 2,
    paye: 500,
  }));
  assertStringIncludes(m, "Pikuchu (Pikachu) sort de pension.");
  assertStringIncludes(m, "25 jours de séjour, 2 niveaux gagnés.");
  assertStringIncludes(m, "Il revient au niveau 14.");
  assertStringIncludes(m, "Payé : 500 ₽.");
  //  EN BOÎTE, JAMAIS EN ÉQUIPE (0035) : c'est au joueur de l'y
  //  remettre, et il faut lui dire où le chercher.
  assertStringIncludes(m, "dans ta boîte");
});

Deno.test("UNE REPRISE QUI RETROUVE SA CASE EN ÉQUIPE LE DIT", () => {
  const m = redigerLaPension(ligne("rendu", {
    ...CHEZ_AULNE,
    niveau: 14,
    jours: 25,
    niveaux: 2,
    paye: 500,
    ou: "equipe",
    place: 3,
  }));
  assertStringIncludes(m, "Il a retrouvé sa place dans ton équipe.");
  assertEquals(m.includes("remets-le"), false);
});

Deno.test("UNE REPRISE QUI RETROUVE SA CASE EN BOÎTE NOMME LA BOÎTE", () => {
  const m = redigerLaPension(ligne("rendu", {
    ...CHEZ_AULNE,
    niveau: 14,
    jours: 25,
    niveaux: 2,
    paye: 500,
    ou: "boite",
    place: 7,
    boite: 4,
  }));
  assertStringIncludes(m, "Il a retrouvé sa place dans ta boîte 4.");
});

Deno.test("UNE REPRISE SANS PLACE GARDE LA PHRASE DU CARNET", () => {
  const m = redigerLaPension(ligne("rendu", {
    ...CHEZ_AULNE,
    niveau: 14,
    jours: 25,
    niveaux: 2,
    paye: 500,
    ou: "boite",
    place: null,
    boite: 2,
  }));
  assertStringIncludes(m, "remets-le dans ton équipe depuis ton carnet de bord.");
});

Deno.test("ZÉRO NIVEAU, ZÉRO POKÉDOLLAR — ET ON DIT POURQUOI", () => {
  //  La règle de la 0065. Sans la phrase, un joueur qui reprend au
  //  bout de trois jours croit à une erreur de caisse.
  const m = redigerLaPension(ligne("rendu", {
    ...CHEZ_AULNE,
    niveau: 12,
    jours: 3,
    niveaux: 0,
    paye: 0,
  }));
  assertStringIncludes(m, "3 jours de séjour, 0 niveau gagné.");
  assertStringIncludes(m, "Rien à payer : aucun niveau gagné.");
  assertEquals(m.includes("₽"), false, "aucune somme quand rien n'est dû");
});

Deno.test("UNE PRISE DIT QUE L'HORLOGE PART MAINTENANT", () => {
  const m = redigerLaPension(ligne("pris", {
    ...CHEZ_AULNE,
    publique: false,
    gerant: "Erin Kavanagh",
    joursParNiveau: 7,
  }));
  assertStringIncludes(m, "Le séjour de Pikuchu (Pikachu) commence chez Erin Kavanagh.");
  assertStringIncludes(m, "Un niveau tous les 7 jours à partir d'aujourd'hui.");
});

Deno.test("UNE PENSION OUVERTE DIT CE QU'ELLE RAPPORTE, PAS CE QU'ELLE COÛTE", () => {
  //  LE GÉRANT TOUCHE LE TARIF — « le gérant fixe son tarif et touche
  //  l'argent », 23 novembre. Écrire « payés à la reprise » comme pour
  //  un dépôt inverserait le sens de la somme.
  const m = redigerLaPension(ligne("ouverte", {
    tarif: 300,
    joursParNiveau: 7,
    plafond: 10,
    gerant: "Jake Dalziel",
  }));
  assertStringIncludes(m, "Ta pension est ouverte.");
  assertStringIncludes(m, "Tarif : 300 ₽ par jour de garde, que tu touches à la reprise.");
  assertStringIncludes(m, "Les dépôts attendent que tu les prennes.");
});

Deno.test("UNE CHARGE VIDE DONNE UN MESSAGE PAUVRE, PAS UN MESSAGE INVENTÉ", () => {
  //  LE CAS QUI COMPTE. `pension_dire` peut écrire une charge vide si
  //  la ligne de pension a disparu entre le geste et l'accusé. Le
  //  message doit alors dire ce qu'il sait — « ton Pokémon est en
  //  pension » — et RIEN de plus : pas de tarif à zéro, pas de rythme
  //  par défaut, pas de nom de remplacement.
  const m = redigerLaPension(ligne("confie"));
  assertStringIncludes(m, "Ton Pokémon est en pension.");
  assertEquals(/niveau \d|tous les \d|Tarif/.test(m), false, m);
  //  ET IL RESTE UN MESSAGE COMPLET : la tête du Maître du Jeu et son
  //  encadré. Un encadré vide posté dans un sujet serait pire que pas
  //  de message.
  assertStringIncludes(m, 'class="wm-mj__titre"');
  assertStringIncludes(m, 'class="wm-combat wm-combat--pension"');
});

Deno.test("LES QUATRE GESTES ÉCRIVENT QUELQUE CHOSE, ET AUCUN N'EST VIDE", () => {
  for (const quoi of GESTES) {
    const m = redigerLaPension(ligne(quoi, CHEZ_AULNE));
    assertStringIncludes(m, 'class="wm-mj__titre"');
    assertStringIncludes(m, 'class="wm-combat__titre"');
    assert(m.length > 200, `${quoi} : message trop court — ${m}`);
  }
});

Deno.test("LE NOM N'EST PAS DOUBLÉ QUAND LE SURNOM EST L'ESPÈCE", () => {
  //  La base rend `coalesce(surnom, nom_fr)` : un Pokémon sans surnom
  //  porte le nom de son espèce dans les deux champs, et
  //  « Pikachu (Pikachu) » se lit comme un bogue.
  const m = redigerLaPension(ligne("confie", {
    ...CHEZ_AULNE,
    pokemon: "Pikachu",
    espece: "Pikachu",
  }));
  assertStringIncludes(m, "Pikachu est en pension");
  assertEquals(m.includes("Pikachu (Pikachu)"), false, m);
});

Deno.test("LE SURNOM D'UN JOUEUR EST ÉCHAPPÉ", () => {
  //  Un surnom vient du joueur, et il part dans un message HTML.
  const m = redigerLaPension(ligne("confie", {
    ...CHEZ_AULNE,
    pokemon: '<script>alert("hé")</script>',
    espece: "Pikachu",
  }));
  assertEquals(m.includes("<script>"), false, m);
  assertStringIncludes(m, "&lt;script&gt;");
});

// ── l'écrin du pensionnaire (17 décembre) ───────────────────────────

const DEPOT = "https://exemple.test/wild-mystery/";

Deno.test("LE PENSIONNAIRE A SON SPRITE DANS UN ÉCRIN", () => {
  //  « Et on a la card du pokémon qu'on dépose. » Le message de pension
  //  était le seul de la famille sans aucune image, alors que la base
  //  envoyait `especeId` depuis la 0108 : c'est le type de la charge
  //  qui ne le déclarait pas.
  const m = redigerLaPension(
    ligne("confie", { ...CHEZ_AULNE, especeId: 25 }),
    DEPOT,
  );
  assertStringIncludes(m, 'class="wm-depot__liste"');
  assertStringIncludes(m, 'class="wm-depot__un"');
  assertStringIncludes(m, "assets/sprites-figes/forum/25.png");
  //  36 COMME DANS LA LISTE DES PENSIONNAIRES : ModernBB pose
  //  `height: auto` sur les images d'un message, et sans dimensions la
  //  ligne saute quand l'image arrive.
  assertStringIncludes(m, 'width="36"');
  assertStringIncludes(m, 'alt=""');
  //  LE MOT « PENSION » N'EST ÉCRIT QU'UNE FOIS : le titre du message.
  //  Le surtitre de l'encadré le répétait trois lignes plus bas.
  assertEquals(m.includes("wm-combat__surtitre"), false);
  assertEquals(m.split("Pension").length - 1, 1, m);
  //  LA LIGNE VIENT AVANT CE QU'ON EN DIT.
  assertEquals(
    m.indexOf("wm-depot__liste") < m.indexOf("wm-combat__titre"),
    true,
    "la ligne précède le récit",
  );
  //  LE NIVEAU EST SUR LA PASTILLE, ET NULLE PART AILLEURS.
  assertStringIncludes(m, '<span class="wm-depot__pastille">Niv. 12</span>');
  assertEquals(m.includes("parti au niveau"), false);
});

Deno.test("SANS RACINE OU SANS ESPÈCE, PAS D'ÉCRIN VIDE", () => {
  //  Un cadre autour de rien se lit comme une image qui n'a pas chargé
  //  — la règle tranchée pour la bredouille le matin même. Trois façons
  //  d'en arriver là, et les trois rendent le message d'avant.
  for (
    const [quoi, racine] of [
      [{ ...CHEZ_AULNE, especeId: 25 }, null],
      [{ ...CHEZ_AULNE }, DEPOT],
      [{ ...CHEZ_AULNE, especeId: null }, DEPOT],
    ] as const
  ) {
    const m = redigerLaPension(ligne("confie", quoi), racine);
    assertEquals(m.includes("wm-combat__ecrin"), false);
    assertEquals(m.includes("<img"), false);
    assertStringIncludes(m, "Niv. 12");
  }
});

Deno.test("UNE PENSION QUI S'OUVRE N'A PAS DE PENSIONNAIRE", () => {
  //  C'est le seul des quatre gestes qui parle du gérant et pas d'un
  //  Pokémon : un sprite y serait celui de personne. La base peut
  //  pourtant rendre un `especeId` dans la charge — on ne s'y fie pas.
  const m = redigerLaPension(
    ligne("ouverte", { especeId: 25, tarif: 300 }),
    DEPOT,
  );
  assertEquals(m.includes("wm-combat__ecrin"), false);
  assertStringIncludes(m, "Ta pension est ouverte.");
});

Deno.test("LA SCÈNE DE L'ÉCLOSION MONTRE LE POKÉMON EN GRAND", () => {
  const m = redigerLaPension({
    messageId: 90011,
    sujetId: 1028,
    mentionne: "Jake Dalziel",
    essais: 0,
    quoi: "eclosion",
    charge: {
      pokemon: "Bulbi",
      espece: "Bulbizarre",
      especeId: 1,
      chromatique: false,
      nature: "Jovial",
      ou: "equipe",
      place: 3,
      sexe: "f",
    },
  }, DEPOT);

  assertStringIncludes(m, 'class="wm-eclosion"');
  //  96 px, contre 36 sur la ligne d'un dépôt : c'est le seul moment du
  //  jeu où on découvre une tête qu'on n'a pas choisie.
  assertStringIncludes(m, 'width="96"');
  assertStringIncludes(m, "Bulbi (Bulbizarre)");
  //  LES QUATRE PASTILLES, DANS L'ORDRE : ce qu'il est, puis où il est.
  assertStringIncludes(m, ">Niv. 1</span>");
  assertStringIncludes(m, ">♀</span>");
  assertStringIncludes(m, ">Jovial</span>");
  assertStringIncludes(m, ">Équipe · 3ᵉ</span>");
  /*  PAS DE LIGNE AU-DESSUS : la scène montre déjà le Pokémon. Le nom
      écrit deux fois à trois centimètres d'écart était le défaut vu au
      rendu le 22 décembre.  */
  assertEquals(m.includes("wm-depot__liste"), false, m);
  assertEquals(m.split("Bulbi (Bulbizarre)").length - 1, 1, m);
  //  ET RIEN DE LA PEAU SOMBRE : celui-ci n'est pas chromatique.
  assertEquals(m.includes("wm-eclosion--chroma"), false);
  assertEquals(m.includes("Chromatique"), false);
});

Deno.test("UN CHROMATIQUE CHANGE DE PEAU, ET LE DIT EN TOUTES LETTRES", () => {
  /*  « le dernier » — le traitement D, choisi le 22 décembre.

      LE MOT COMPTE AUTANT QUE LA COULEUR : une teinte ne se lit que
      par comparaison, et qui n'a jamais vu l'autre version ne saura
      pas qu'il vient d'avoir quelque chose de rare.  */
  const m = redigerLaPension({
    messageId: 90012,
    sujetId: 1028,
    mentionne: "Jake Dalziel",
    essais: 0,
    quoi: "eclosion",
    charge: {
      pokemon: null,
      espece: "Salamèche",
      especeId: 4,
      chromatique: true,
      nature: "Pressé",
      ou: "boite",
      sexe: "m",
    },
  }, DEPOT);

  assertStringIncludes(m, "wm-eclosion--chroma");
  assertStringIncludes(m, ">Chromatique</p>");
  //  LE MOT VIENT AVANT LE SPRITE : on le lit d'abord.
  assertEquals(m.indexOf("Chromatique") < m.indexOf("wm-eclosion__sprite"), true, m);
  //  SANS SURNOM, L'ESPÈCE TIENT LA PLACE.
  assertStringIncludes(m, ">Salamèche</p>");
  assertStringIncludes(m, ">♂</span>");
});

Deno.test("UNE ÉCLOSION SANS NATURE NI SEXE RESTE LISIBLE", () => {
  //  Les deux sont facultatifs : une annonce qui les perd doit dire
  //  moins, pas dire faux.
  const m = redigerLaPension({
    messageId: 90014,
    sujetId: 1028,
    mentionne: "Jake Dalziel",
    essais: 0,
    quoi: "eclosion",
    charge: { pokemon: "Pika", especeId: 25 },
  });

  assertStringIncludes(m, ">Pika</p>");
  assertStringIncludes(m, ">Niv. 1</span>");
  assertEquals(m.includes("♀") || m.includes("♂"), false);
  assertStringIncludes(m, "Un œuf par semaine");
});

Deno.test("L'ÉQUIPE PLEINE SE DIT EN TOUTES LETTRES, PAS QU'EN PASTILLE", () => {
  /*  « si mon équipe était pleine, alors il est allé dans quelle
      boîte ? » — 17 décembre. La question ne doit pas se reposer.  */
  const m = redigerLaPension({
    messageId: 90012,
    sujetId: 1028,
    mentionne: "Jake Dalziel",
    essais: 0,
    quoi: "eclosion",
    charge: { pokemon: null, espece: "Salamèche", especeId: 4, ou: "boite" },
  });

  assertStringIncludes(m, "Ton équipe était pleine");
  assertStringIncludes(m, "boîte");
  //  SANS SEXE, « IEL » — la règle du 16 décembre, et pas un « il »
  //  qui donnerait un genre qu'on n'a pas.
  assertStringIncludes(m, "iel t'attend dans ta boîte");
  /*  SANS SURNOM, L'ESPÈCE PORTE LA SCÈNE : pas de blanc.

      L'ÉCLOSION NE PASSE PLUS PAR LA LIGNE DE DÉPÔT depuis le
      traitement chromatique : le nom est au centre de la scène
      (`wm-eclosion__nom`) et non dans `wm-depot__nom`. Cet essai
      attendait l'ancien encadré ; il a tenu la fusion en échec jusqu'à
      ce qu'on le relise, ce qui est exactement son métier.  */
  assertStringIncludes(m, '<p class="wm-eclosion__nom">Salamèche</p>');
});
