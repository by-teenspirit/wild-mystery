// ════════════════════════════════════════════════════════════════════
//  src/application/bilan.test.ts
//
//  Ce texte est le seul message que la relève publie pour une clôture, et
//  il restera dans le sujet pour toujours. On le teste donc comme un
//  livrable, pas comme un détail : son contenu, son ordre, et ce qu'il ne
//  dit PAS quand il n'y a rien à dire.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import {
  type LigneDeBilan,
  type LigneEnAttente,
  pokedollars,
  redigerLeBilan,
  redigerLeRefus,
  RIEN_A_VERSER,
  rubriques,
  rubriquesEnAttente,
  sectionsDuBilan,
} from "./bilan.ts";
import { composerLesAdresses } from "./vignette-objet.ts";

const RACINE = "https://exemple.test/wm/";

/** Le bilan tel qu'on le LIT — balises retirées.
 *
 *  ── POURQUOI LES ESSAIS PASSENT PAR LÀ ──────────────────────────────
 *
 *  Le bilan est devenu une fiche le 18 novembre, et les assertions
 *  cherchaient « CAPTURÉ : Farfuret niv. 19 » d'un seul tenant. Dans le
 *  balisage, l'étiquette et la valeur sont dans deux `<span>` : la
 *  chaîne n'existe plus telle quelle, alors que le joueur, lui, la lit
 *  bien ainsi.
 *
 *  Les assertions auraient pu s'adapter au balisage ; elles se seraient
 *  alors cassées à chaque retouche de classe, et elles auraient cessé
 *  de dire ce qui compte. Elles portent donc sur le TEXTE RENDU — ce
 *  qui vérifie au passage que le bilan reste lisible sans feuille de
 *  style. */
function lu(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}

function ligne(partiel: Partial<LigneDeBilan> = {}): LigneDeBilan {
  return {
    pseudo: "Calliste Vanne",
    captures: [],
    experience: [],
    ajoutes: [],
    consommes: [],
    croisees: [],
    pokedollarsAvant: 1000,
    pokedollarsApres: 1000,
    ...partiel,
  };
}

// ── les pokédollars ─────────────────────────────────────────────────

Deno.test("pokedollars · milliers séparés, comme dans la maquette", () => {
  assertEquals(pokedollars(0), "0");
  assertEquals(pokedollars(350), "350");
  assertEquals(pokedollars(1240), "1 240");
  assertEquals(pokedollars(1590), "1 590");
  assertEquals(pokedollars(1234567), "1 234 567");
  assertEquals(pokedollars(-250), "-250");
});

// ── les rubriques, partagées avec le module du navigateur ───────────

//  Le bilan existe à deux endroits : posté dans le sujet à la clôture,
//  et affiché au-dessus du premier message pendant tout le RP. Ces
//  essais tiennent la promesse que les deux disent la même chose — pas
//  le jour où on les écrit, le jour où on en corrige un seul.

Deno.test("LE MESSAGE POSTÉ COUVRE EXACTEMENT CE QUE LE PANNEAU AFFICHE", () => {
  //  ── LA PROMESSE A CHANGÉ DE FORME LE 7 DÉCEMBRE, PAS DE FOND ────
  //
  //  Jusque-là, le message posté recollait `etiquette : valeur` et le
  //  panneau affichait les mêmes paires : on pouvait comparer les deux
  //  caractère par caractère. Le message est maintenant en SECTIONS —
  //  « ça fait doublon » — donc on ne compare plus des phrases, on
  //  compare des CATÉGORIES. Ce qui doit rester vrai, et qui est le
  //  fond de la promesse : aucune des deux faces ne dit quelque chose
  //  que l'autre tait.
  const l = ligne({
    captures: [{ nom: "Roucool", especeId: 16, niveau: 7 }],
    croisees: [{ nom: "Olivini", especeId: 191 }, { nom: "Spododo", especeId: 265 }],
    experience: [{ nom: "Lumi", especeId: 25, gain: 48 }],
    ajoutes: [{ objet: "Poké Ball", quantite: 2 }],
    consommes: [{ objet: "Potion", quantite: 1 }],
    pokedollarsApres: 1240,
  });

  //  LES CINQ CATÉGORIES COMMUNES, dans le même ordre des deux côtés.
  //  Les étiquettes diffèrent sur deux d'entre elles — « TROUVÉ » et
  //  « UTILISÉ » contre « AJOUTÉ AU SAC » et « CONSOMMÉ » — parce que
  //  ce sont ses mots du 7 décembre, et que le panneau garde les
  //  siens tant qu'il n'a pas été repris.
  assertEquals(sectionsDuBilan(l).map((s) => s.titre), [
    "CAPTURÉ",
    "CROISÉ",
    "EXPÉRIENCE",
    "TROUVÉ",
    "UTILISÉ",
  ]);
  assertEquals(rubriques(l).map((r) => r.etiquette), [
    "CAPTURÉ",
    "CROISÉ",
    "EXPÉRIENCE",
    "AJOUTÉ AU SAC",
    "CONSOMMÉ",
    "POKÉDOLLARS",
  ]);

  //  ET CHAQUE NOM QUE LE PANNEAU ÉCRIT EST DANS LE MESSAGE. C'est la
  //  vérification qui compte : une section qu'on oublierait de poser
  //  ferait disparaître des noms, pas seulement une étiquette.
  const texte = lu(redigerLeBilan([l], RACINE));
  for (const nom of ["Roucool", "Olivini", "Spododo", "Lumi", "Poké Ball", "Potion"]) {
    assert(texte.includes(nom), `« ${nom} » manque au message posté`);
  }
});

Deno.test("ET IL NE DIT PLUS RIEN DEUX FOIS", () => {
  //  « tu affiches à la fois en texte et en card+sprite les pokémons,
  //  ça fait doublon. » — 7 décembre 2026.
  //
  //  Le doublon était réel : une rangée de cartes, puis les mêmes noms
  //  en lignes de texte juste en dessous. La carte porte DÉJÀ son nom
  //  en toutes lettres, donc le texte n'avait pas disparu — il était
  //  écrit deux fois.
  const texte = lu(redigerLeBilan(
    [
      ligne({
        captures: [{ nom: "Farfuret", especeId: 215, niveau: 19 }],
        ajoutes: [{ objet: "Poké Ball", quantite: 2, objetId: 990001 }],
      }),
    ],
    RACINE,
    VIGNETTES,
  ));

  assertEquals(texte.split("Farfuret").length - 1, 1, texte);
  assertEquals(texte.split("Poké Ball").length - 1, 1, texte);
});

Deno.test("LA SEULE LIGNE DE TEXTE QUI RESTE EST LE SOLDE", () => {
  //  Elle ne nomme rien : c'est un avant et un après, et une carte n'y
  //  ajouterait qu'un cadre.
  const texte = redigerLeBilan([
    ligne({
      captures: [{ nom: "Roucool", especeId: 16, niveau: 7 }],
      ajoutes: [{ objet: "Poké Ball", quantite: 2 }],
      pokedollarsAvant: 1240,
      pokedollarsApres: 1590,
    }),
  ], RACINE);

  const posees = [...texte.matchAll(/<li class="wm-bilanp__ligne">(.*?)<\/li>/g)]
    .map((m) => lu(m[1]));
  //  CONSTRUITE PAR `pokedollars`, et pas écrite à la main : le
  //  séparateur de milliers est une espace insécable FINE, qui se
  //  confond avec une espace ordinaire dans un fichier source.
  assertEquals(posees, [
    `POKÉDOLLARS : ${pokedollars(1240)} → ${pokedollars(1590)}`,
  ]);
});

Deno.test("les rubriques sortent dans l'ordre de la maquette", () => {
  //  L'ordre n'est pas cosmétique : le joueur lit d'abord ce qu'il a
  //  gagné, puis ce que ça lui a coûté.
  const l = ligne({
    captures: [{ nom: "Roucool", especeId: 16, niveau: 7 }],
    croisees: [{ nom: "Olivini", especeId: 191 }],
    experience: [{ nom: "Lumi", especeId: 25, gain: 48 }],
    ajoutes: [{ objet: "Poké Ball", quantite: 2 }],
    consommes: [{ objet: "Potion", quantite: 1 }],
    pokedollarsApres: 1240,
  });
  assertEquals(rubriques(l).map((r) => r.etiquette), [
    "CAPTURÉ",
    "CROISÉ",
    "EXPÉRIENCE",
    "AJOUTÉ AU SAC",
    "CONSOMMÉ",
    "POKÉDOLLARS",
  ]);
});

Deno.test("un joueur sans effet n'a aucune rubrique, et le texte le dit", () => {
  assertEquals(rubriques(ligne()), []);
  assert(redigerLeBilan([ligne()], RACINE).includes(RIEN_A_VERSER));
});

// ── le bilan ────────────────────────────────────────────────────────

Deno.test("le bilan nomme chaque rubrique qui a quelque chose à dire", () => {
  const texte = redigerLeBilan([
    ligne({
      captures: [{ nom: "Farfuret", especeId: 215, niveau: 19 }],
      experience: [{ nom: "Galopa", especeId: 78, gain: 180 }, {
        nom: "Goupix",
        especeId: 37,
        gain: 240,
      }],
      ajoutes: [{ objet: "Pierre Feu", quantite: 1 }],
      consommes: [{ objet: "Poké Ball", quantite: 2 }],
      croisees: [{ nom: "Stalgamin", especeId: 220 }],
      pokedollarsAvant: 1240,
      pokedollarsApres: 1590,
    }),
  ], RACINE);

  //  CHAQUE SECTION SOUS SON TITRE, et le nom juste après : c'est ce
  //  que « bien séparer » veut dire, et c'est aussi ce qui se lit sans
  //  feuille de style.
  assert(lu(texte).includes("CAPTURÉ Farfuret niv. 19"), texte);
  assert(lu(texte).includes("CROISÉ Stalgamin"), texte);
  assert(lu(texte).includes("EXPÉRIENCE Galopa +180 XP Goupix +240 XP"), texte);
  assert(lu(texte).includes("TROUVÉ Pierre Feu × 1"), texte);
  assert(lu(texte).includes("UTILISÉ Poké Ball × 2"), texte);
  assert(
    lu(texte).includes(`POKÉDOLLARS : ${pokedollars(1240)} → ${pokedollars(1590)}`),
    texte,
  );
});

Deno.test("une rubrique vide n'est pas écrite", () => {
  // Un bilan ne doit pas être une liste de « aucun » qu'il faut lire en
  // entier pour trouver les deux lignes qui comptent.
  const texte = redigerLeBilan([
    ligne({ experience: [{ nom: "Galopa", especeId: 78, gain: 180 }] }),
  ], RACINE);

  assert(lu(texte).includes("EXPÉRIENCE"), texte);
  assertEquals(lu(texte).includes("CAPTURÉ"), false, texte);
  assertEquals(lu(texte).includes("UTILISÉ"), false, texte);
  assertEquals(lu(texte).includes("POKÉDOLLARS"), false, "le solde n'a pas bougé");
});

Deno.test("un joueur sans aucun effet est nommé quand même", () => {
  // Sinon son nom apparaîtrait suivi de rien, ce qui ressemble à un bogue.
  const texte = redigerLeBilan([ligne({ pseudo: "Nael Ardent" })], RACINE);
  assert(lu(texte).includes("@Nael Ardent"), texte);
  assert(lu(texte).includes("Rien à verser pour ce sujet."), texte);
});

Deno.test("un multi donne un bloc par joueur, dans l'ordre reçu", () => {
  const texte = redigerLeBilan([
    ligne({ pseudo: "Calliste Vanne", croisees: [{ nom: "Farfuret", especeId: 215 }] }),
    ligne({ pseudo: "Nael Ardent", croisees: [{ nom: "Stalgamin", especeId: 220 }] }),
  ], RACINE);

  assert(texte.indexOf("@Calliste Vanne") < texte.indexOf("@Nael Ardent"), texte);
  assertEquals(lu(texte).split("CROISÉ").length - 1, 2);
});

Deno.test("LA QUANTITÉ EST SUR LA CARTE, PAS DEVANT LE NOM", () => {
  //  « 1 Poké Ball · 3 Potion » était une énumération ; ce sont
  //  maintenant deux cartes, et chacune porte son compte. Le « × »
  //  tient dans une carte de 72 px là où « 3 Potion » poussait le nom.
  const texte = redigerLeBilan([
    ligne({
      consommes: [{ objet: "Poké Ball", quantite: 1 }, { objet: "Potion", quantite: 3 }],
    }),
  ], RACINE);
  assert(lu(texte).includes("UTILISÉ Poké Ball × 1 Potion × 3"), texte);
});

Deno.test("LE BILAN RESTE LISIBLE SANS CSS", () => {
  //  RÈGLE RETOURNÉE LE 18 NOVEMBRE, et c'est la même exigence : « il
  //  doit rester lisible sans CSS, sans JavaScript, dans dix ans ».
  //  Elle interdisait tout balisage ; elle interdit maintenant le
  //  balisage qui PORTE le sens.
  //
  //  La différence tient à ce qui dégrade : un `<p>`, une `<ul>` et
  //  des `<img>` sans feuille de style donnent du texte et des images
  //  empilées — lisible. Un tableau de mise en page, du BBCode ou un
  //  sens porté par une couleur, non. C'est pourquoi chaque valeur
  //  reste précédée de son étiquette EN TOUTES LETTRES : sans CSS, on
  //  lit « CAPTURÉ Farfuret niv. 19 », pas deux colonnes orphelines.
  const html = redigerLeBilan([
    ligne({ captures: [{ nom: "Farfuret", especeId: 215, niveau: 19 }] }),
  ], RACINE);
  assertEquals(/<table|<td|\[\/?[a-z]/.test(html), false, html);
  assertStringIncludes(lu(html), "CAPTURÉ Farfuret niv. 19");
});

Deno.test("TOUT SUR UNE LIGNE — Forumactif fait un <br> de chaque retour", () => {
  assertEquals(redigerLeBilan([ligne()], RACINE).includes("\n"), false);
});

Deno.test("LE CODE N'EST PLUS DANS LE BILAN", () => {
  //  Il y était « parce qu'un joueur qui conteste doit pouvoir le
  //  recopier ». Il reste dans le marqueur que l'adaptateur pose, donc
  //  dans la source de la page — et cette fonction ne le reçoit plus.
  const html = redigerLeBilan([ligne()], RACINE);
  assertEquals(/WM-[A-Z0-9]{4}-[A-Z0-9]{3}/.test(html), false, html);
});

// ── le refus ────────────────────────────────────────────────────────

Deno.test("le refus nomme ce qui manque, et rassure sur ce qui n'a pas bougé", () => {
  const texte = redigerLeRefus([
    { pseudo: "Calliste Vanne", manques: ["2 × Poké Ball, et il n'en reste 1"] },
  ], "WM-7K4P-9QX");

  assert(lu(texte).includes("CALLISTE VANNE"), texte);
  assert(lu(texte).includes("— 2 × Poké Ball, et il n'en reste 1"), texte);
  assert(lu(texte).includes("Le registre du sujet est intact"), texte);
  assert(lu(texte).includes("rien n'a bougé"), texte);
  assert(lu(texte).includes("CODE : WM-7K4P-9QX"), texte);
});

Deno.test("le refus n'invite pas à recommencer sans dire quoi faire", () => {
  const texte = redigerLeRefus([{ pseudo: "X", manques: ["1 place en boîte"] }], "WM-A");
  assert(lu(texte).includes("Rachetez ce qui manque"), texte);
});

Deno.test("un refus à plusieurs nomme chacun séparément", () => {
  const texte = redigerLeRefus([
    { pseudo: "Anna", manques: ["1 × Poké Ball"] },
    { pseudo: "Boris", manques: ["350 ₽"] },
  ], "WM-A");
  assert(texte.indexOf("ANNA") < texte.indexOf("BORIS"), texte);
});

// ── les rubriques en attente, pour le module ────────────────────────

function enAttente(partiel: Partial<LigneEnAttente> = {}): LigneEnAttente {
  return {
    pseudo: "Calliste Vanne",
    captures: [],
    experience: [],
    ajoutes: [],
    consommes: [],
    croisees: [],
    pokedollars: 0,
    ...partiel,
  };
}

Deno.test("le module écrit un écart, jamais un solde", () => {
  //  Rien n'est acquis avant la clôture : afficher « 1 240 → 1 590 »
  //  pendant le RP promettrait un versement qui n'a pas eu lieu.
  assertEquals(
    rubriquesEnAttente(enAttente({ pokedollars: 350 })),
    [{ etiquette: "POKÉDOLLARS", valeur: "+350" }],
  );
  //  Le séparateur de milliers est une espace fine insécable, pas une
  //  espace ordinaire : on le reprend de `pokedollars` au lieu de le
  //  retaper, sinon l'essai passe à l'œil et échoue à l'octet.
  assertEquals(
    rubriquesEnAttente(enAttente({ pokedollars: -1240 })),
    [{ etiquette: "POKÉDOLLARS", valeur: "−" + pokedollars(1240) }],
  );
});

Deno.test("zéro pokédollar ne s'écrit pas du tout", () => {
  assertEquals(rubriquesEnAttente(enAttente()), []);
});

Deno.test("les cinq autres rubriques sont les mêmes des deux côtés", () => {
  //  C'est la promesse du partage : si quelqu'un change une étiquette
  //  d'un côté, ce test tombe.
  const commun = {
    captures: [{ nom: "Roucool", especeId: 16, niveau: 7 }],
    croisees: [{ nom: "Olivini", especeId: 191 }],
    experience: [{ nom: "Lumi", especeId: 25, gain: 48 }],
    ajoutes: [{ objet: "Poké Ball", quantite: 2 }],
    consommes: [{ objet: "Potion", quantite: 1 }],
  };
  assertEquals(
    rubriquesEnAttente(enAttente(commun)),
    rubriques(ligne(commun)),
  );
});

// ── LES VIGNETTES D'OBJET, ET LA RACINE QUI MANQUAIT (3 décembre) ───

const VIGNETTES = {
  base: "https://images.test/items",
  slugs: ["potion", "poke-ball"],
  parIdentifiant: new Map([[990001, "poke-ball"], [990010, "potion"]]),
};

Deno.test("LES SPRITES DU BILAN SE COLLENT À LA RACINE DU DÉPÔT", () => {
  //  ── LE DÉFAUT, ÉCRIT ────────────────────────────────────────────
  //
  //  La clôture appelait `redigerLeBilan(lignes, codeDuSujet)` : le
  //  second argument est une RACINE, et elle recevait le code de
  //  vérification. Les sprites demandaient
  //  « WM-XXXXXXX/assets/sprites-figes/forum/215.png », une adresse
  //  relative résolue contre le domaine du forum.
  //
  //  PERSONNE NE L'A VU parce que les images portent `alt=""` : une
  //  image cassée sans texte de remplacement ne laisse rien à
  //  l'écran, pas même une icône. « Dans les deux bilans, je voudrais
  //  afficher les sprites des pokémons » — ils y étaient.
  const texte = redigerLeBilan(
    [ligne({ captures: [{ nom: "Farfuret", especeId: 215, niveau: 19 }] })],
    RACINE,
  );
  assertStringIncludes(texte, `src="${RACINE}assets/sprites-figes/forum/215.png"`);
});

Deno.test("UN OBJET REÇU ET UN OBJET DÉPENSÉ ONT LEUR VIGNETTE", () => {
  //  « Je voudrais afficher les sprites […] de ce que j'ai trouvé au
  //  sol, de ce que j'ai dans mon sac, de ce que j'ai consommé. »
  const texte = redigerLeBilan(
    [ligne({
      ajoutes: [{ objet: "Poké Ball", quantite: 2, objetId: 990001 }],
      consommes: [{ objet: "Potion", quantite: 1, objetId: 990010 }],
    })],
    RACINE,
    VIGNETTES,
  );
  assertStringIncludes(texte, 'src="https://images.test/items/poke-ball.png"');
  assertStringIncludes(texte, 'src="https://images.test/items/potion.png"');
  //  LE SENS EST DANS LE TITRE DE LA SECTION, et plus sur la carte :
  //  « TROUVÉ » au-dessus de l'une, « UTILISÉ » au-dessus de l'autre.
  //  Écrire « reçu » sur chaque carte d'une section « TROUVÉ » était
  //  le même doublon, en plus petit.
  const clair = lu(texte);
  assert(clair.indexOf("TROUVÉ") < clair.indexOf("Poké Ball"), clair);
  assert(clair.indexOf("UTILISÉ") < clair.indexOf("Potion"), clair);
  assertEquals(/reçu|dépensé/.test(clair), false, clair);
});

Deno.test("   et le texte reste, images ou pas", () => {
  //  Le bilan « doit rester lisible dans dix ans, sans JavaScript,
  //  sans CSS ». Le texte n'est plus SOUS les images depuis le
  //  7 décembre, il est DEDANS : la carte porte le nom et le compte en
  //  toutes lettres. Le jour où le dépôt PokeAPI déplace son commit,
  //  il reste « TROUVÉ Poké Ball × 2 ».
  const avec = redigerLeBilan(
    [ligne({ ajoutes: [{ objet: "Poké Ball", quantite: 2, objetId: 990001 }] })],
    RACINE,
    VIGNETTES,
  );
  const sans = redigerLeBilan(
    [ligne({ ajoutes: [{ objet: "Poké Ball", quantite: 2, objetId: 990001 }] })],
    RACINE,
  );
  for (const texte of [avec, sans]) {
    assertStringIncludes(texte, "TROUVÉ");
    assertStringIncludes(lu(texte), "Poké Ball × 2");
  }
  assertEquals(sans.includes("wm-bilanp__objet-image"), false);
});

Deno.test("   un objet sans image n'en invente pas une", () => {
  //  `sweet-apple` est au catalogue et pas au commit épinglé. Une
  //  image cassée dans un message de forum ne se retire plus.
  const texte = redigerLeBilan(
    [ligne({ ajoutes: [{ objet: "Pomme Sucrée", quantite: 1, objetId: 990099 }] })],
    RACINE,
    VIGNETTES,
  );
  assertEquals(texte.includes("wm-bilanp__objet-image"), false);
  //  ET SA CARTE RESTE. C'était l'inverse avant le 7 décembre : un
  //  objet sans vignette était retiré de la rangée, parce qu'une
  //  rubrique en texte le nommait juste en dessous. Cette rubrique
  //  n'existe plus, donc le retirer le ferait disparaître du bilan.
  assertStringIncludes(lu(texte), "Pomme Sucrée × 1");
});

// ── les images des fossiles ─────────────────────────────────────────

Deno.test("LE MORCEAU DE FOSSILE A SON IMAGE quand on passe le composeur", () => {
  //  22 décembre : « normalement on a 3 images pour les morceaux de
  //  fossiles ». Elles sont dans le dépôt, mais la carte des vignettes
  //  (PokéAPI) ne les connaît pas. Le composeur, si.
  const adresse = composerLesAdresses(
    null,
    [{ id: 991008, morceauId: 991108, clef: "plaque" }],
    "https://exemple.test/wm/",
  );
  const l = ligne({
    ajoutes: [{ objet: "Morceau de Fossile Plaque", quantite: 1, objetId: 991108 }],
  });
  const trouve = sectionsDuBilan(l, adresse).find((s) => s.titre === "TROUVÉ");
  assertEquals(
    trouve?.objets?.[0].adresse,
    "https://exemple.test/wm/img/fossiles/plaque/centre-1.png",
  );
});

Deno.test("avec la seule carte des vignettes, le morceau reste sans image, comme avant", () => {
  //  L'ancien appel continue de marcher : un appelant qui ne passe que
  //  la carte n'a pas changé de comportement.
  const l = ligne({
    ajoutes: [{ objet: "Morceau de Fossile Plaque", quantite: 1, objetId: 991108 }],
  });
  const trouve = sectionsDuBilan(l, null).find((s) => s.titre === "TROUVÉ");
  assertEquals(trouve?.objets?.[0].adresse, null);
});

Deno.test("UN BLOC PAR JOUEUR : L'ÉQUIPE D'ABORD, PUIS CE QU'IL A PRIS ET LAISSÉ", () => {
  //  « La D » — 23 décembre : le message de clôture prend la forme du
  //  bilan du sujet. Sans feuille de style, l'ordre de lecture est
  //  celui des deux colonnes : l'expérience, puis le reste.
  const texte = redigerLeBilan([
    ligne({
      pseudo: "Jake Dalziel",
      captures: [{ nom: "Farfuret", especeId: 215, niveau: 19 }],
      croisees: [{ nom: "Ponyta", especeId: 77 }],
      experience: [{ nom: "Absol", especeId: 359, gain: 285 }],
      ajoutes: [{ objet: "Réveil", quantite: 1 }],
      consommes: [{ objet: "Potion", quantite: 1 }],
      pokedollarsAvant: 0,
      pokedollarsApres: 30,
    }),
  ], RACINE);
  assertEquals((texte.match(/class="wm-bilanp__joueur"/g) ?? []).length, 1);
  const ordre = ["EXPÉRIENCE", "CAPTURÉ", "TROUVÉ", "UTILISÉ", "CROISÉ", "POKÉDOLLARS"]
    .map((m) => lu(texte).indexOf(m));
  assertEquals([...ordre].sort((a, b) => a - b), ordre);
  assert(ordre.every((i) => i >= 0), JSON.stringify(ordre));
  assert(texte.indexOf("wm-bilanp__equipe") < texte.indexOf("wm-bilanp__butin"));
});

Deno.test("sans expérience, pas de colonne d'équipe", () => {
  const texte = redigerLeBilan([
    ligne({ croisees: [{ nom: "Ponyta", especeId: 77 }] }),
  ], RACINE);
  assertEquals(texte.includes("wm-bilanp__equipe"), false);
  assert(texte.includes("wm-bilanp__butin"));
});
