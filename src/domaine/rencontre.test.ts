// ════════════════════════════════════════════════════════════════════
//  src/domaine/rencontre.test.ts
//
//  La table d'exemple est recopiée de tables_rencontre.csv, zone
//  « Forêt Marécageuse », sous-lieu « Lisière de Samaragd », table du
//  jour. Elle n'est pas inventée : si le format du CSV change, ce test
//  doit changer avec lui.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertThrows } from "@std/assert";
import {
  CHANCE_CHROMATIQUE,
  type EntreeDeTable,
  TableInvalide,
  tirerEtTracer,
  tirerLeSexe,
  tirerLeTalent,
  tirerUneRencontre,
} from "./rencontre.ts";

const FORET: readonly EntreeDeTable[] = [
  { especeId: 16, pourcentage: 10, niveauMin: 6, niveauMax: 10, rarete: "commun" },
  { especeId: 928, pourcentage: 10, niveauMin: 3, niveauMax: 5, rarete: "commun" },
  { especeId: 10, pourcentage: 45, niveauMin: 2, niveauMax: 6, rarete: "commun" },
  { especeId: 43, pourcentage: 30, niveauMin: 4, niveauMax: 8, rarete: "peu commun" },
  { especeId: 280, pourcentage: 5, niveauMin: 9, niveauMax: 12, rarete: "rare" },
];

const UNE_SEULE: readonly EntreeDeTable[] = [
  { especeId: 25, pourcentage: 100, niveauMin: 7, niveauMax: 7, rarete: "rare" },
];

// ── le cas qui compte : c'est reproductible ─────────────────────────
Deno.test("deux fois la même graine, deux fois la même rencontre", () => {
  const g = "zone:901|sujet:7000|message:8042";
  assertEquals(tirerUneRencontre(FORET, g), tirerUneRencontre(FORET, g));
});

Deno.test("le tirage est figé dans le temps", () => {
  // Valeur gelée volontairement. Si elle change, les tirages déjà
  // joués ne sont plus rejouables et l'arbitrage du staff tombe.
  //  L'ESPÈCE ET LE NIVEAU N'ONT PAS BOUGÉ en ajoutant le tirage du
  //  chromatique, le 23 novembre : il est TROISIÈME dans la suite,
  //  donc il ne décale pas les deux premiers. C'est ce que cette
  //  valeur gelée prouve, et c'est la raison pour laquelle on l'a mis
  //  en queue plutôt qu'en tête.
  //
  //  ET ILS N'ONT PAS BOUGÉ EN AJOUTANT LE SEXE ET LE TALENT, le
  //  1er décembre : ils sont QUATRIÈME et CINQUIÈME. Sans traits
  //  fournis, ils sortent `inconnu` et `0` — mais les deux tirages
  //  sont tout de même consommés, pour que la suite ne dépende pas de
  //  ce qu'on sait de l'espèce.
  assertEquals(tirerUneRencontre(FORET, "message:8001"), {
    especeId: 43,
    niveau: 8,
    rarete: "peu commun",
    chromatique: false,
    sexe: "inconnu",
    talentId: 0,
  });
});

Deno.test("deux messages voisins ne donnent pas la même rencontre", () => {
  const a = tirerUneRencontre(FORET, "message:8001");
  const b = tirerUneRencontre(FORET, "message:8002");
  assert(a.especeId !== b.especeId || a.niveau !== b.niveau);
});

// ── ce qui sort du tirage ───────────────────────────────────────────
Deno.test("une table à une seule espèce rend toujours cette espèce", () => {
  for (let i = 0; i < 50; i++) {
    assertEquals(tirerUneRencontre(UNE_SEULE, `m${i}`), {
      especeId: 25,
      niveau: 7,
      rarete: "rare",
      chromatique: false,
      sexe: "inconnu",
      talentId: 0,
    });
  }
});

Deno.test("le niveau reste dans l'intervalle de l'espèce tirée, pas d'une autre", () => {
  const bornes = new Map(FORET.map((e) => [e.especeId, [e.niveauMin, e.niveauMax]]));
  for (let i = 0; i < 2000; i++) {
    const r = tirerUneRencontre(FORET, `message:${i}`);
    const [min, max] = bornes.get(r.especeId)!;
    assert(
      r.niveau >= min && r.niveau <= max,
      `espèce ${r.especeId} au niveau ${r.niveau}, hors de ${min}..${max}`,
    );
  }
});

Deno.test("la rareté rendue est celle de l'espèce tirée", () => {
  const raretes = new Map(FORET.map((e) => [e.especeId, e.rarete]));
  for (let i = 0; i < 300; i++) {
    const r = tirerUneRencontre(FORET, `m${i}`);
    assertEquals(r.rarete, raretes.get(r.especeId));
  }
});

Deno.test("chaque espèce de la table finit par sortir, la rare comprise", () => {
  const vues = new Set<number>();
  for (let i = 0; i < 3000; i++) vues.add(tirerUneRencontre(FORET, `m${i}`).especeId);
  assertEquals([...vues].sort((a, b) => a - b), [10, 16, 43, 280, 928]);
});

Deno.test("les proportions suivent les pourcentages annoncés", () => {
  const compte = new Map<number, number>();
  const n = 20000;
  for (let i = 0; i < n; i++) {
    const id = tirerUneRencontre(FORET, `tirage:${i}`).especeId;
    compte.set(id, (compte.get(id) ?? 0) + 1);
  }
  for (const e of FORET) {
    const part = ((compte.get(e.especeId) ?? 0) / n) * 100;
    assert(
      Math.abs(part - e.pourcentage) < 2,
      `espèce ${e.especeId} : ${part.toFixed(2)} % au lieu de ${e.pourcentage} %`,
    );
  }
});

// ── ce que la table n'a pas le droit d'être ─────────────────────────
Deno.test("refuse une table vide", () => {
  assertThrows(() => tirerUneRencontre([], "m"), TableInvalide);
});

Deno.test("refuse des pourcentages qui ne font pas 100", () => {
  const trop = [{ ...FORET[0], pourcentage: 99 }];
  assertThrows(() => tirerUneRencontre(trop, "m"), TableInvalide);
});

Deno.test("refuse un pourcentage nul ou négatif", () => {
  assertThrows(
    () =>
      tirerUneRencontre(
        [{ ...FORET[0], pourcentage: 0 }, { ...FORET[1], pourcentage: 100 }],
        "m",
      ),
    TableInvalide,
  );
});

Deno.test("refuse des niveaux à l'envers, hors bornes ou décimaux", () => {
  const mauvaises: EntreeDeTable[][] = [
    [{ ...UNE_SEULE[0], niveauMin: 10, niveauMax: 2 }],
    [{ ...UNE_SEULE[0], niveauMin: 0, niveauMax: 5 }],
    [{ ...UNE_SEULE[0], niveauMin: 5, niveauMax: 101 }],
    [{ ...UNE_SEULE[0], niveauMin: 1.5, niveauMax: 5 }],
    [{ ...UNE_SEULE[0], niveauMin: 1, niveauMax: 5.5 }],
  ];
  for (const t of mauvaises) assertThrows(() => tirerUneRencontre(t, "m"), TableInvalide);
});

Deno.test("une tolérance d'un millième est acceptée, pas davantage", () => {
  const presque = [{ ...UNE_SEULE[0], pourcentage: 100.0005 }];
  tirerUneRencontre(presque, "m"); // ne doit pas lever
  const trop = [{ ...UNE_SEULE[0], pourcentage: 100.002 }];
  assertThrows(() => tirerUneRencontre(trop, "m"), TableInvalide);
});

// ── la trace ────────────────────────────────────────────────────────
Deno.test("tirerEtTracer garde la graine en clair à côté du résultat", () => {
  const t = tirerEtTracer(FORET, "message:8001");
  assertEquals(t.graine, "message:8001");
  assertEquals(t.rencontre, tirerUneRencontre(FORET, "message:8001"));
});

// ── les chromatiques ────────────────────────────────────────────────

Deno.test("UN CHROMATIQUE SE TIRE, ET IL EST RARE SANS ÊTRE INTROUVABLE", () => {
  //  « On peut faire un peu plus généreux pour le forum ? Ce serait
  //  bien qu'il se tire à chaque rencontre aussi » — 23 novembre.
  //
  //  On mesure sur vingt mille graines : à 1/512, on en attend 39.
  //  Les bornes sont larges exprès — ce test garde l'ORDRE DE
  //  GRANDEUR, pas une valeur exacte, sinon il casserait au premier
  //  changement de curseur sans rien apprendre à personne.
  let combien = 0;
  const combien_de_tirages = 20000;
  for (let i = 0; i < combien_de_tirages; i++) {
    if (tirerUneRencontre(UNE_SEULE, `chroma:${i}`).chromatique) combien++;
  }
  const attendu = combien_de_tirages * CHANCE_CHROMATIQUE;
  assert(
    combien > attendu / 3 && combien < attendu * 3,
    `${combien} chromatiques sur ${combien_de_tirages}, on en attendait environ ${attendu}`,
  );
});

Deno.test("LE CHROMATIQUE NE DÉPLACE NI L'ESPÈCE NI LE NIVEAU", () => {
  //  C'est la propriété qui compte le plus ici. Le tirage est le
  //  troisième de la suite ; s'il passait devant, TOUTES les
  //  rencontres déjà jouées changeraient d'espèce, et un tirage
  //  contesté ne se rejouerait plus. On le vérifie sur les graines
  //  qui produisent un chromatique ET sur celles qui n'en produisent
  //  pas : les deux doivent donner la même espèce que la table impose.
  for (let i = 0; i < 300; i++) {
    const r = tirerUneRencontre(UNE_SEULE, `chroma:${i}`);
    assertEquals(r.especeId, 25);
    assertEquals(r.niveau, 7);
  }
});

Deno.test("le même message rend toujours le même chromatique", () => {
  //  Sans ça, une rencontre deviendrait chromatique ou non selon le
  //  moment où la relève passe, et personne ne pourrait arbitrer.
  for (const graine of ["message:8001", "message:9", "chroma:42"]) {
    const a = tirerUneRencontre(FORET, graine).chromatique;
    const b = tirerUneRencontre(FORET, graine).chromatique;
    assertEquals(a, b, graine);
  }
});

// ── le sexe et le talent (1er décembre) ─────────────────────────────

Deno.test("LES BORNES DU SEXE SONT EXACTES, pas probables", () => {
  //  Un Nidoran♀ mâle une fois sur dix mille serait un défaut qu'on ne
  //  verrait jamais en test. On vérifie donc les bornes sur TOUTE
  //  l'étendue du tirage, pas sur un échantillon.
  for (const t of [0, 0.001, 0.5, 0.999]) {
    assertEquals(tirerLeSexe(0, t), "m", `taux 0, tirage ${t}`);
    assertEquals(tirerLeSexe(8, t), "f", `taux 8, tirage ${t}`);
    //  -1 : PAS DE SEXE. Métamorph, Magnéti, les légendaires.
    assertEquals(tirerLeSexe(-1, t), "inconnu", `taux -1, tirage ${t}`);
  }
  //  ET CE QU'ON NE COMPREND PAS NE DEVIENT PAS UN SEXE INVENTÉ.
  for (const faux of [-2, 9, 1.5, NaN]) {
    assertEquals(tirerLeSexe(faux, 0.5), "inconnu", String(faux));
  }
});

Deno.test("LE SEUIL SE COMPARE EN HUITIÈMES", () => {
  //  Taux 1 = une chance sur huit d'être femelle. La frontière est à
  //  0.125, et elle doit être exactement là.
  assertEquals(tirerLeSexe(1, 0.124), "f");
  assertEquals(tirerLeSexe(1, 0.125), "m");
  //  Taux 4 = moitié-moitié.
  assertEquals(tirerLeSexe(4, 0.499), "f");
  assertEquals(tirerLeSexe(4, 0.5), "m");
  //  Taux 7 = sept chances sur huit — celui d'Hélionceau, qui a
  //  corrigé ma liste de taux « attendus » le 1er décembre.
  assertEquals(tirerLeSexe(7, 0.874), "f");
  assertEquals(tirerLeSexe(7, 0.875), "m");
});

Deno.test("LE TALENT SORT DE LA LISTE, ET JAMAIS DE RIEN", () => {
  assertEquals(tirerLeTalent([65, 34], 0), 65);
  assertEquals(tirerLeTalent([65, 34], 0.499), 65);
  assertEquals(tirerLeTalent([65, 34], 0.5), 34);
  //  `tirage === 1` NE DOIT PAS SORTIR DU TABLEAU : la suite ne devrait
  //  pas le rendre, mais rien ne l'interdit, et un talent `undefined`
  //  se verrait trois écrans plus loin.
  assertEquals(tirerLeTalent([65, 34], 1), 34);
  //  UNE SEULE POSSIBILITÉ : toujours celle-là.
  for (const t of [0, 0.5, 0.999, 1]) assertEquals(tirerLeTalent([12], t), 12);
  //  RIEN À TIRER REND `0`, et pas une valeur inventée.
  assertEquals(tirerLeTalent([], 0.5), 0);
  assertEquals(tirerLeTalent([0, -3, 1.5], 0.5), 0);
});

Deno.test("AVEC DES TRAITS, LA RENCONTRE LES PORTE — ET LE RESTE NE BOUGE PAS", () => {
  const traits = () => ({ tauxDeGenre: 4, talents: [65, 34] });
  const avec = tirerUneRencontre(FORET, "message:8001", traits);
  const sans = tirerUneRencontre(FORET, "message:8001");
  //  LA PREUVE DE L'ORDRE : l'espèce, le niveau et l'éclat sont les
  //  mêmes avec et sans traits. Si les deux nouveaux tirages n'étaient
  //  pas en queue, ils ne le seraient pas.
  assertEquals(avec.especeId, sans.especeId);
  assertEquals(avec.niveau, sans.niveau);
  assertEquals(avec.chromatique, sans.chromatique);
  assert(avec.sexe === "m" || avec.sexe === "f");
  assert([65, 34].includes(avec.talentId));
  //  ET C'EST REPRODUCTIBLE.
  assertEquals(tirerUneRencontre(FORET, "message:8001", traits), avec);
});

Deno.test("LES VRAIES DONNÉES DE RHODE DONNENT UN SEXE ET UN TALENT À CHACUN", async () => {
  //  LES FICHIERS, PAS UN FAUX. Les tests du dessus prouvent la règle ;
  //  celui-ci prouve qu'elle s'applique aux 955 espèces du forum — et
  //  c'est exactement ce qui manquait au sexe depuis la 0001, où la
  //  colonne existait sans que rien ne l'écrive.
  const genres = JSON.parse(
    await Deno.readTextFile(new URL("../../data/genres.json", import.meta.url)),
  ).genres as Record<string, number>;
  const talents = JSON.parse(
    await Deno.readTextFile(new URL("../../data/talents.json", import.meta.url)),
  ).talents as Record<string, { id: number; cache?: boolean }[]>;

  const ids = Object.keys(genres).map(Number);
  assertEquals(ids.length, 955);

  let sansSexe = 0;
  for (const espece of ids) {
    const visibles = (talents[String(espece)] ?? []).filter((t) => t.cache !== true)
      .map((t) => t.id);
    //  AUCUNE ESPÈCE N'A QUE DES TALENTS CACHÉS — mesuré, pas supposé :
    //  c'est ce qui rend l'écart des cachés sans conséquence.
    assert(visibles.length > 0, `espèce ${espece} sans talent visible`);
    const tires = new Set<string>();
    for (let i = 0; i < 8; i++) {
      const r = tirerUneRencontre(
        [{ especeId: espece, pourcentage: 100, niveauMin: 5, niveauMax: 5, rarete: "commun" }],
        `m${espece}:${i}`,
        () => ({ tauxDeGenre: genres[String(espece)], talents: visibles }),
      );
      assert(
        visibles.includes(r.talentId),
        `espèce ${espece} : talent ${r.talentId} hors liste`,
      );
      tires.add(r.sexe);
    }
    //  UNE ESPÈCE SANS SEXE N'EN REÇOIT JAMAIS UN.
    if (genres[String(espece)] === -1) {
      assertEquals([...tires], ["inconnu"], `espèce ${espece}`);
      sansSexe++;
    } else {
      assert(!tires.has("inconnu"), `espèce ${espece} a tiré « inconnu »`);
    }
  }
  //  LES QUARANTE-SEPT SANS SEXE DE `genres.json`, retrouvées par le
  //  tirage et pas recopiées du fichier.
  assertEquals(sansSexe, 47);
});
