import { assertEquals } from "@std/assert";
import {
  cleVueDepuis,
  decider,
  DUREE_CLE_VUE,
  DUREE_RAPPEL_FERME,
  pageDuRappel,
} from "./rappel-du-carnet.ts";

const T = 1_800_000_000_000;
const vue = (cle: boolean) => ({ compte: 4, cle, le: T - 1000 });

Deno.test("UN CARNET RELIÉ SUR CE NAVIGATEUR : rien, et rien à lire", () => {
  assertEquals(
    decider({ relie: true, cle: vue(true), fermeLe: null, maintenant: T, icHaut: true }),
    {
      lire: false,
      pastille: false,
      bandeau: false,
    },
  );
});

Deno.test("PAS ENCORE DE RÉPONSE : on demande, mais seulement là où le bandeau peut aller", () => {
  assertEquals(
    decider({ relie: false, cle: null, fermeLe: null, maintenant: T, icHaut: true }).lire,
    true,
  );
  assertEquals(
    decider({ relie: false, cle: null, fermeLe: null, maintenant: T, icHaut: false }).lire,
    false,
  );
});

Deno.test("VALIDÉ, PAS RELIÉ : la pastille partout, le bandeau à l'accueil et sur son profil", () => {
  assertEquals(
    decider({ relie: false, cle: vue(true), fermeLe: null, maintenant: T, icHaut: true }),
    {
      lire: false,
      pastille: true,
      bandeau: true,
    },
  );
  assertEquals(
    decider({ relie: false, cle: vue(true), fermeLe: null, maintenant: T, icHaut: false })
      .bandeau,
    false,
  );
});

Deno.test("PAS DE COMPTE DE JEU : on ne rappelle pas une étape impossible", () => {
  const d = decider({
    relie: false,
    cle: vue(false),
    fermeLe: null,
    maintenant: T,
    icHaut: true,
  });
  assertEquals([d.pastille, d.bandeau], [false, false]);
});

Deno.test("FERMÉ : le bandeau revient au bout de trois jours, la pastille reste", () => {
  const presque = decider({
    relie: false,
    cle: vue(true),
    fermeLe: T - DUREE_RAPPEL_FERME + 1,
    maintenant: T,
    icHaut: true,
  });
  assertEquals([presque.pastille, presque.bandeau], [true, false]);
  const passe = decider({
    relie: false,
    cle: vue(true),
    fermeLe: T - DUREE_RAPPEL_FERME - 1,
    maintenant: T,
    icHaut: true,
  });
  assertEquals(passe.bandeau, true);
});

Deno.test("CE QU'ON A RETENU : le même compte, et douze heures au plus", () => {
  const brut = JSON.stringify({ compte: 4, cle: true, le: T - 10 });
  assertEquals(cleVueDepuis(brut, 4, T)?.cle, true);
  assertEquals(cleVueDepuis(brut, 5, T), null);
  assertEquals(
    cleVueDepuis(JSON.stringify({ compte: 4, cle: true, le: T - DUREE_CLE_VUE - 1 }), 4, T),
    null,
  );
  assertEquals(cleVueDepuis("pas du json", 4, T), null);
  assertEquals(cleVueDepuis(null, 4, T), null);
});

Deno.test("LE BANDEAU : l'accueil et son profil, pas celui des autres", () => {
  assertEquals(pageDuRappel("/", 4), true);
  assertEquals(pageDuRappel("/forum", 4), true);
  assertEquals(pageDuRappel("/u4", 4), true);
  assertEquals(pageDuRappel("/u4-erin", 4), true);
  assertEquals(pageDuRappel("/u42", 4), false);
  assertEquals(pageDuRappel("/t311-demander-un-rp", 4), false);
});
