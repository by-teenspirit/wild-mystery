import { assertEquals } from "@std/assert";
import type { LigneEnAttente } from "../application/bilan.ts";
import { adresseDeLOeuf, composerLesAdresses } from "../application/vignette-objet.ts";
import type { MembreDuRecap } from "./recap.ts";
import { pokedollars } from "../application/bilan.ts";
import { jaugeDuGain } from "./jauge-d-experience.ts";
import {
  ecartDePokedollars,
  etiquetteDuSegment,
  initialeDe,
  jaugeEnMots,
  legendeDeCapture,
  niveauxDuGain,
  nombreLu,
  ordreDesOnglets,
  pastilleDuGain,
  POKEMON_D_UN_AUTRE,
  resumeDesComptes,
  resumeDuJoueur,
  suiteDuGain,
  vueDuBilan,
} from "./vue-du-bilan.ts";

const ADRESSE = composerLesAdresses(
  null,
  [{ id: 991008, morceauId: 991108, clef: "plaque" }],
  "https://exemple.test/wm/",
);

function ligne(partiel: Partial<LigneEnAttente> = {}): LigneEnAttente {
  return {
    pseudo: "Jake Dalziel",
    captures: [],
    experience: [],
    ajoutes: [],
    consommes: [],
    croisees: [],
    pokedollars: 0,
    ...partiel,
  };
}

function membre(partiel: Partial<MembreDuRecap>): MembreDuRecap {
  return {
    position: 1,
    especeId: 359,
    nom: "Absol",
    surnom: null,
    niveau: 20,
    pv: 60,
    pvMax: 60,
    combat: false,
    ...partiel,
  };
}

Deno.test("SON ÉQUIPE : chaque gain trouve son Pokémon, son nom et sa jauge", () => {
  const v = vueDuBilan(
    ligne({
      experience: [{ nom: "ton Pokémon", especeId: null, pokemonId: "p1", gain: 3750 }],
    }),
    [membre({ pokemonId: "p1", xp: 22470 })],
    ADRESSE,
    true,
  );
  assertEquals(v.gains.length, 1);
  assertEquals(v.gains[0].nom, "Absol");
  assertEquals(v.gains[0].especeId, 359);
  assertEquals(v.gains[0].jauge?.niveauApres, 22);
});

Deno.test("le surnom passe avant le nom de l'espèce, comme dans le récapitulatif", () => {
  const v = vueDuBilan(
    ligne({ experience: [{ nom: "ton Pokémon", especeId: null, pokemonId: "p1", gain: 10 }] }),
    [membre({ pokemonId: "p1", surnom: "Lune", xp: 21000 })],
    ADRESSE,
    true,
  );
  assertEquals(v.gains[0].nom.includes("Lune"), true);
});

Deno.test("TROIS POKÉMON : le plus gros gain en haut", () => {
  const v = vueDuBilan(
    ligne({
      experience: [
        { nom: "Kabuto", especeId: 140, pokemonId: "k", gain: 18 },
        { nom: "Absol", especeId: 359, pokemonId: "a", gain: 285 },
        { nom: "Anorith", especeId: 347, pokemonId: "n", gain: 60 },
      ],
    }),
    [],
    ADRESSE,
    true,
  );
  assertEquals(v.gains.map((g) => g.nom), ["Absol", "Anorith", "Kabuto"]);
});

Deno.test("UN MEMBRE SANS EXPÉRIENCE CONNUE garde son nom, mais pas de jauge", () => {
  //  Une base pas encore à la 0100 ne rend pas `xp` : on écrit le
  //  gain, on ne dessine pas une barre fausse.
  const v = vueDuBilan(
    ligne({ experience: [{ nom: "ton Pokémon", especeId: null, pokemonId: "p1", gain: 40 }] }),
    [membre({ pokemonId: "p1" })],
    ADRESSE,
    true,
  );
  assertEquals([v.gains[0].nom, v.gains[0].jauge], ["Absol", null]);
});

Deno.test("UN POKÉMON SORTI DE L'ÉQUIPE reste dans les gains, sans jauge", () => {
  const v = vueDuBilan(
    ligne({
      experience: [{ nom: "ton Pokémon", especeId: null, pokemonId: "parti", gain: 40 }],
    }),
    [membre({ pokemonId: "p1", xp: 21000 })],
    ADRESSE,
    true,
  );
  assertEquals([v.gains[0].nom, v.gains[0].jauge], ["ton Pokémon", null]);
});

Deno.test("CHEZ UN AUTRE JOUEUR : pas de jauge, et pas de « ton Pokémon »", () => {
  //  L'équipe passée est celle de la personne qui regarde. Elle ne doit
  //  pas servir à nommer, ni à jauger, les Pokémon d'un autre — même
  //  si un identifiant coïncidait.
  const v = vueDuBilan(
    ligne({
      pseudo: "Erin Kavanagh",
      experience: [{ nom: "ton Pokémon", especeId: null, pokemonId: "p1", gain: 40 }],
    }),
    [membre({ pokemonId: "p1", xp: 21000 })],
    ADRESSE,
    false,
  );
  assertEquals([v.gains[0].nom, v.gains[0].jauge], [POKEMON_D_UN_AUTRE, null]);
});

Deno.test("un gain nul n'a pas de ligne", () => {
  const v = vueDuBilan(
    ligne({ experience: [{ nom: "Absol", especeId: 359, gain: 0 }] }),
    null,
    ADRESSE,
    true,
  );
  assertEquals(v.gains, []);
});

Deno.test("LA CAPTURE PORTE SON NIVEAU ET SON SEXE", () => {
  assertEquals(legendeDeCapture(12, "f"), "niv. 12 · ♀");
  assertEquals(legendeDeCapture(5, "m"), "niv. 5 · ♂");
  //  Métamorph n'a pas de sexe : rien n'est écrit, pas un « ? ».
  assertEquals(legendeDeCapture(30), "niv. 30");
  const v = vueDuBilan(
    ligne({ captures: [{ nom: "Tiboudet", especeId: 749, niveau: 12, sexe: "f" }] }),
    null,
    ADRESSE,
    true,
  );
  assertEquals(v.captures, [{ nom: "Tiboudet", especeId: 749, legende: "niv. 12 · ♀" }]);
});

Deno.test("CAPTURÉ N'EST PAS AUSSI CROISÉ, et une espèce vue deux fois ne l'est qu'une fois", () => {
  const v = vueDuBilan(
    ligne({
      captures: [{ nom: "Tiboudet", especeId: 749, niveau: 12 }],
      croisees: [
        { nom: "Tiboudet", especeId: 749 },
        { nom: "Chartor", especeId: 324 },
        { nom: "Chartor", especeId: 324 },
      ],
    }),
    null,
    ADRESSE,
    true,
  );
  assertEquals(v.croises.map((c) => c.nom), ["Chartor"]);
});

Deno.test("GAGNÉ ET DÉPENSÉ, avec leurs images — le morceau de fossile compris", () => {
  const v = vueDuBilan(
    ligne({
      ajoutes: [{ objet: "Morceau de Fossile Plaque", quantite: 1, objetId: 991108 }],
      consommes: [{ objet: "Potion", quantite: 2 }],
    }),
    null,
    ADRESSE,
    true,
  );
  assertEquals(v.gagne, [{
    adresse: "https://exemple.test/wm/img/fossiles/plaque/centre-1.png",
    nom: "Morceau de Fossile Plaque",
    quantite: 1,
  }]);
  assertEquals(v.depense, [{ adresse: null, nom: "Potion", quantite: 2 }]);
});

Deno.test("les pokédollars traversent tels quels, gain ou perte", () => {
  assertEquals(vueDuBilan(ligne({ pokedollars: 30 }), null, ADRESSE, true).pokedollars, 30);
  assertEquals(vueDuBilan(ligne({ pokedollars: -120 }), null, ADRESSE, true).pokedollars, -120);
});

Deno.test("RIEN DU TOUT se dit, et un seul pokédollar suffit à ne pas être vide", () => {
  assertEquals(vueDuBilan(ligne(), null, ADRESSE, true).vide, true);
  assertEquals(vueDuBilan(ligne({ pokedollars: 1 }), null, ADRESSE, true).vide, false);
  assertEquals(
    vueDuBilan(ligne({ croisees: [{ nom: "Chartor", especeId: 324 }] }), null, ADRESSE, true)
      .vide,
    false,
  );
});

// ── les mots ────────────────────────────────────────────────────────

Deno.test("LES NIVEAUX : une flèche quand ils changent, un seul sinon, rien sans jauge", () => {
  assertEquals(niveauxDuGain(jaugeDuGain(20, 22470, 3750)), "niv. 20 → 22");
  assertEquals(niveauxDuGain(jaugeDuGain(5, 1620, 150)), "niv. 5");
  assertEquals(niveauxDuGain(null), null);
});

Deno.test("LA PASTILLE : au singulier, au pluriel, absente sans niveau gagné", () => {
  assertEquals(pastilleDuGain(jaugeDuGain(6, 2100, 700)), "+1 niveau");
  assertEquals(pastilleDuGain(jaugeDuGain(20, 22470, 3750)), "+2 niveaux");
  assertEquals(pastilleDuGain(jaugeDuGain(5, 1620, 150)), null);
  assertEquals(pastilleDuGain(null), null);
});

Deno.test("LA SUITE DU GAIN : ce qui reste avant le niveau d'après, en clair", () => {
  const g = (jauge: ReturnType<typeof jaugeDuGain>, gain: number) => ({
    nom: "Absol",
    especeId: 359,
    gain,
    jauge,
  });
  assertEquals(
    suiteDuGain(g(jaugeDuGain(20, 22470, 3750), 3750)),
    `+${pokedollars(3750)} XP · encore ${pokedollars(1380)} XP avant le niveau 23`,
  );
  assertEquals(suiteDuGain(g(null, 18)), "+18 XP");
  assertEquals(suiteDuGain(g(jaugeDuGain(100, 495000, 285), 285)), "+285 XP · niveau maximum");
});

Deno.test("le numéro d'un segment plié dit les deux bouts", () => {
  assertEquals(etiquetteDuSegment({ niveau: 20, acquis: 0, gagne: 40 }), "20");
  assertEquals(etiquetteDuSegment({ niveau: 3, jusqua: 7, acquis: 0, gagne: 100 }), "3–7");
});

Deno.test("la jauge se dit en mots pour qui ne la voit pas", () => {
  const j = jaugeDuGain(5, 1620, 150);
  assertEquals(
    jaugeEnMots({ nom: "Kabuto", especeId: 140, gain: 150, jauge: j }),
    "Kabuto, niv. 5, +150 XP · encore 330 XP avant le niveau 6",
  );
  assertEquals(jaugeEnMots({ nom: "Kabuto", especeId: 140, gain: 150, jauge: null }), null);
});

Deno.test("LES POKÉDOLLARS : le signe, puis le symbole", () => {
  assertEquals(ecartDePokedollars(30), "+30 ₽");
  assertEquals(ecartDePokedollars(-1240), `−${pokedollars(1240)} ₽`);
});

Deno.test("L'ŒUF EST DANS « GAGNÉ », avec son dessin, et compte pour ne pas être vide", () => {
  const v = vueDuBilan(
    ligne({ oeufs: 1 }),
    null,
    ADRESSE,
    true,
    adresseDeLOeuf("https://exemple.test/wm/"),
  );
  assertEquals(v.gagne, [{
    adresse: "https://exemple.test/wm/img/fouille/oeuf.svg",
    nom: "Œuf",
    quantite: 1,
  }]);
  assertEquals(v.vide, false);
  //  Sans racine, l'œuf garde sa carte, sans dessin.
  assertEquals(vueDuBilan(ligne({ oeufs: 2 }), null, ADRESSE, true).gagne, [{
    adresse: null,
    nom: "Œuf",
    quantite: 2,
  }]);
  assertEquals(adresseDeLOeuf(null), null);
  assertEquals(adresseDeLOeuf(""), null);
  assertEquals(
    adresseDeLOeuf("https://exemple.test/wm"),
    "https://exemple.test/wm/img/fouille/oeuf.svg",
  );
});

// ── les onglets ─────────────────────────────────────────────────────

Deno.test("SON ONGLET EN PREMIER, les autres dans l'ordre d'entrée", () => {
  const vues = [{ pseudo: "Erin" }, { pseudo: "Jake" }, { pseudo: "Maître du Jeu" }];
  assertEquals(ordreDesOnglets(vues, "Jake").map((v) => v.pseudo), [
    "Jake",
    "Erin",
    "Maître du Jeu",
  ]);
  //  Qui n'a pas de colonne voit l'ordre tel quel.
  assertEquals(ordreDesOnglets(vues, "Visiteuse").map((v) => v.pseudo), [
    "Erin",
    "Jake",
    "Maître du Jeu",
  ]);
  assertEquals(ordreDesOnglets(vues, null), vues);
});

Deno.test("la bulle sans avatar porte l'initiale", () => {
  assertEquals(initialeDe("jake Dalziel"), "J");
  assertEquals(initialeDe("  Érin"), "É");
  assertEquals(initialeDe(""), "?");
});

Deno.test("LE RÉSUMÉ D'UN ONGLET : deux morceaux au plus, dans l'ordre de ce qui compte", () => {
  const mienne = vueDuBilan(
    ligne({
      captures: [{ nom: "Tiboudet", especeId: 749, niveau: 12 }],
      experience: [
        { nom: "ton Pokémon", especeId: null, pokemonId: "a", gain: 3750 },
        { nom: "ton Pokémon", especeId: null, pokemonId: "n", gain: 700 },
      ],
      ajoutes: [{ objet: "Réveil", quantite: 2 }],
    }),
    [
      membre({ pokemonId: "a", xp: 22470 }),
      membre({ pokemonId: "n", niveau: 5, xp: 1500, nom: "Anorith", especeId: 347 }),
    ],
    ADRESSE,
    true,
  );
  assertEquals(resumeDuJoueur(mienne, true), "toi · 1 capture · +3 niveaux");

  //  Sans jauge, le gain se dit en XP ; puis les trouvailles.
  const autre = vueDuBilan(
    ligne({
      experience: [{ nom: "ton Pokémon", especeId: null, pokemonId: "x", gain: 40 }],
      ajoutes: [{ objet: "Réveil", quantite: 2 }],
      croisees: [{ nom: "Chartor", especeId: 324 }],
    }),
    null,
    ADRESSE,
    false,
  );
  assertEquals(resumeDuJoueur(autre, false), "+40 XP · 2 trouvailles");

  const croiseur = vueDuBilan(
    ligne({ croisees: [{ nom: "Chartor", especeId: 324 }, { nom: "Limonde", especeId: 1 }] }),
    null,
    ADRESSE,
    false,
  );
  assertEquals(resumeDuJoueur(croiseur, false), "2 croisés");

  //  Des gains sans niveau gagné : le total d'XP.
  const petit = vueDuBilan(
    ligne({ experience: [{ nom: "x", especeId: null, pokemonId: "a", gain: 10 }] }),
    [membre({ pokemonId: "a", xp: 21000 })],
    ADRESSE,
    true,
  );
  assertEquals(resumeDuJoueur(petit, true), "toi · +10 XP");

  assertEquals(
    resumeDuJoueur(vueDuBilan(ligne(), null, ADRESSE, false), false),
    "rien à verser",
  );
  assertEquals(
    resumeDuJoueur(vueDuBilan(ligne(), null, ADRESSE, true), true),
    "toi · rien à verser",
  );
});

Deno.test("LES COMPTES DU MESSAGE DE CLÔTURE se résument comme une vue", () => {
  assertEquals(
    resumeDesComptes({ captures: 0, niveaux: 0, xp: 285, trouvailles: 2, croises: 3 }, true),
    "toi · +285 XP · 2 trouvailles",
  );
  assertEquals(
    resumeDesComptes({ captures: 2, niveaux: 0, xp: 0, trouvailles: 0, croises: 1 }, false),
    "2 captures · 1 croisé",
  );
});

Deno.test("un nombre se relit dans une légende, séparateurs compris", () => {
  assertEquals(nombreLu("+3 750 XP"), 3750);
  assertEquals(nombreLu(" × 2"), 2);
  assertEquals(nombreLu(""), 0);
  assertEquals(nombreLu(null), 0);
  assertEquals(nombreLu("niv. ?"), 0);
});
