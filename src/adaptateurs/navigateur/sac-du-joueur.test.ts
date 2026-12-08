// ════════════════════════════════════════════════════════════════════
//  Le sac du joueur, lu depuis une page qui n'est pas son carnet.
//
//  CE QUI SE TESTE ICI, et c'est ce qui casserait sans bruit :
//    1. un invité ne déclenche RIEN — ni forum, ni Supabase ;
//    2. tout refus rend `null`, et `null` ne veut pas dire « sac
//       vide » : le comptoir dit alors quoi faire, au lieu d'annoncer
//       qu'on n'a rien à vendre ;
//    3. un laissez-passer périmé se rafraîchit, et s'il ne peut pas,
//       il s'oublie ;
//    4. une ligne mal formée est écartée sans emporter les autres.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { type Rouages, sacDuJoueur } from "./sac-du-joueur.ts";
import type { Laissez } from "../../navigateur/session-de-jeu.ts";
import type { ConfigSupabase } from "./registre.ts";

const ACCES: ConfigSupabase = {
  url: "https://exemple.supabase.co",
  clePubliable: "sb_publishable_exemple",
};

function vivant(jeton = "jeton-bon"): Laissez {
  return { jeton, rafraichir: "refr", expireLe: 10_000_000 };
}

function mort(): Laissez {
  return { jeton: "jeton-mort", rafraichir: "refr", expireLe: 1_000 };
}

function reponse(corps: unknown, ok = true, status = 200): Response {
  return { ok, status, json: () => Promise.resolve(corps) } as unknown as Response;
}

const CARNET = {
  dresseur: { pokedollars: 4200 },
  sac: [
    { objetId: 990001, quantite: 3 },
    { objetId: 990020, quantite: 2 },
  ],
};

function rouages(dessus: Partial<Rouages> = {}): { r: Rouages; appels: string[] } {
  const appels: string[] = [];
  const r: Rouages = {
    acces: ACCES,
    maintenant: () => 5_000_000,
    lire: () => vivant(),
    garder: () => {},
    oublier: () => {
      appels.push("oublie");
    },
    qui: () => {
      appels.push("forum");
      return Promise.resolve({ compte: { id: 4 } });
    },
    appeler: (_a, _j, nom) => {
      appels.push(`base:${nom}`);
      return Promise.resolve(reponse(CARNET));
    },
    ...dessus,
  };
  return { r, appels };
}

Deno.test("LE SAC ET LE SOLDE, QUAND TOUT RÉPOND", async () => {
  const { r, appels } = rouages();
  const sac = await sacDuJoueur(r);
  assertEquals(sac, {
    lignes: [
      { objetId: 990001, quantite: 3 },
      { objetId: 990020, quantite: 2 },
    ],
    pokedollars: 4200,
  });
  assertEquals(appels, ["forum", "base:carnet_de_la_session"]);
});

Deno.test("UN INVITÉ NE DÉCLENCHE RIEN DU TOUT", async () => {
  //  LE LAISSEZ-PASSER EST LU EN PREMIER, et dans le navigateur. La
  //  plupart des gens qui ouvriront la boutique n'en ont pas, et ils
  //  ne doivent pas payer une seconde de réseau pour un comptoir qui
  //  ne les concerne pas.
  const { r, appels } = rouages({ lire: () => null });
  assertEquals(await sacDuJoueur(r), null);
  assertEquals(appels, []);
});

Deno.test("SANS CONFIGURATION SUPABASE, RIEN NON PLUS", async () => {
  const { r, appels } = rouages({ acces: null });
  assertEquals(await sacDuJoueur(r), null);
  assertEquals(appels, []);
});

Deno.test("UN LAISSEZ-PASSER PÉRIMÉ SE RAFRAÎCHIT", async () => {
  let garde: Laissez | null = null;
  const { r, appels } = rouages({
    lire: () => mort(),
    rafraichirLe: () => Promise.resolve(vivant("jeton-neuf")),
    garder: (l) => {
      garde = l;
    },
  });
  const sac = await sacDuJoueur(r);
  assertEquals(sac?.lignes.length, 2);
  assertEquals((garde as Laissez | null)?.jeton, "jeton-neuf");
  assertEquals(appels.includes("oublie"), false);
});

Deno.test("ET S'IL NE PEUT PAS, IL S'OUBLIE", async () => {
  //  Le garder ferait retenter un rafraîchissement voué à l'échec à
  //  chaque page du forum.
  const { r, appels } = rouages({
    lire: () => mort(),
    rafraichirLe: () => Promise.reject(new Error("non")),
  });
  assertEquals(await sacDuJoueur(r), null);
  assertEquals(appels, ["oublie"]);
});

Deno.test("LE FORUM MUET REND `null`, PAS UN SAC VIDE", async () => {
  const { r } = rouages({ qui: () => Promise.reject(new Error("coupé")) });
  assertEquals(await sacDuJoueur(r), null);
});

Deno.test("UN VISITEUR DÉCONNECTÉ DU FORUM AUSSI", async () => {
  const { r, appels } = rouages({ qui: () => Promise.resolve({ compte: null }) });
  assertEquals(await sacDuJoueur(r), null);
  //  LE FORUM A RÉPONDU, LA BASE N'EST PAS APPELÉE : sans compte, il
  //  n'y a pas de carnet à demander.
  assertEquals(appels, []);
});

Deno.test("UNE BASE QUI REFUSE REND `null`", async () => {
  const { r } = rouages({
    appeler: () => Promise.resolve(reponse(null, false, 403)),
  });
  assertEquals(await sacDuJoueur(r), null);
});

Deno.test("UN CARNET `null` N'EST PAS UN SAC VIDE", async () => {
  //  La base dit « aucun personnage derrière cette connexion ». Le
  //  comptoir doit proposer de lier, pas annoncer qu'on n'a rien.
  const { r } = rouages({ appeler: () => Promise.resolve(reponse(null)) });
  assertEquals(await sacDuJoueur(r), null);
});

Deno.test("UNE LIGNE MAL FORMÉE N'EMPORTE PAS LES AUTRES", async () => {
  //  La réponse traverse PostgREST et un `JSON.parse` : une page qui
  //  plante sur un champ manquant perdrait le comptoir entier pour
  //  une ligne.
  const { r } = rouages({
    appeler: () =>
      Promise.resolve(reponse({
        sac: [
          { objetId: 990001, quantite: 3 },
          { objetId: "pas un nombre", quantite: 1 },
          { quantite: 2 },
          null,
          { objetId: 990020, quantite: 0 },
          { objetId: 990021, quantite: 1 },
        ],
      })),
  });
  const sac = await sacDuJoueur(r);
  //  LA QUANTITÉ NULLE PART AUSSI : un objet entièrement dépensé
  //  n'est plus dans le sac, et une carte « ×0 » ne se vend pas.
  assertEquals(sac?.lignes, [
    { objetId: 990001, quantite: 3 },
    { objetId: 990021, quantite: 1 },
  ]);
});

Deno.test("UN CARNET SANS SOLDE VAUT ZÉRO, PAS `NaN`", async () => {
  const { r } = rouages({
    appeler: () => Promise.resolve(reponse({ sac: [] })),
  });
  assertEquals(await sacDuJoueur(r), { lignes: [], pokedollars: 0 });
});
