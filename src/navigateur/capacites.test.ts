import { assert, assertEquals } from "@std/assert";
import {
  apresDeplacement,
  CASES_DE_CAPACITE,
  cePlacementDonne,
  combien,
  combienEnAttente,
  lirePlan,
  motDeLOubli,
  motDesEnAttente,
  motDuDeplacement,
  peutOublier,
  planTrie,
  pourquoiPasOublier,
  quatreCases,
} from "./capacites.ts";
import type { CapaciteApprise } from "./carnet.ts";

const une = (position: number, id: number, nom: string): CapaciteApprise => ({
  position,
  id,
  nom,
  type: "normal",
  puissance: 40,
  pp: 35,
  precision: 100,
  categorie: "physique",
});

const QUATRE = [
  une(1, 9421, "Coup de Bulle"),
  une(2, 9422, "Bulle Tournante"),
  une(3, 9423, "Bulle Glacée"),
  une(4, 9424, "Bulle Ultime"),
];

const DEUX = [une(1, 9421, "Coup de Bulle"), une(3, 9423, "Bulle Glacée")];
const SEULE = [une(2, 9421, "Coup de Bulle")];

Deno.test("LES QUATRE CASES SONT CELLES DE LA BASE", async () => {
  /*  LA CONTRAINTE EST EN BASE, et c'est elle qui compte :
      `pokemon_capacite_position_check` dit « position between 1 and 4 ».
      Si l'écran en comptait cinq, il proposerait une case que la base
      refuserait — on ouvre donc la migration plutôt que de recopier le
      nombre. C'est la méthode de `surnom.test.ts`. */
  const sql = await Deno.readTextFile("supabase/migrations/0044_les_quatre_capacites.sql");
  const trouve =
    /create table if not exists pokemon_capacite[\s\S]{0,400}?position\s+smallint\s+not null check \(position between 1 and (\d+)\)/
      .exec(sql);
  assert(trouve !== null, "la borne des cases est introuvable dans la 0044");
  assertEquals(
    Number(trouve[1]),
    CASES_DE_CAPACITE,
    "l'écran et la base n'ont pas le même nombre de cases",
  );
});

Deno.test("LES CASES VIDES SORTENT AUSSI, À LEUR PLACE", () => {
  //  Une liste qui n'affiche que ce qui existe ne dit pas combien il
  //  reste de place — et on peut maintenant vider une case exprès.
  const cases = quatreCases(DEUX);
  assertEquals(cases.length, 4);
  assertEquals(cases[0]?.nom, "Coup de Bulle");
  assertEquals(cases[1], null);
  assertEquals(cases[2]?.nom, "Bulle Glacée");
  assertEquals(cases[3], null);
});

Deno.test("SANS CAPACITÉS DU TOUT, QUATRE CASES VIDES", () => {
  assertEquals(quatreCases(undefined), [null, null, null, null]);
  assertEquals(quatreCases([]), [null, null, null, null]);
  assertEquals(combien(undefined), 0);
});

Deno.test("UNE CASE PLEINE S'OUBLIE QUAND IL EN RESTE UNE AUTRE", () => {
  assertEquals(peutOublier(QUATRE, 2), true);
  assertEquals(peutOublier(DEUX, 3), true);
  assertEquals(pourquoiPasOublier(QUATRE, 2), null);
});

Deno.test("LA DERNIÈRE NE S'OUBLIE PAS — UN POKÉMON MUET NE COMBAT PAS", () => {
  //  LE MÊME REFUS QUE LA 0122, et pour la même raison : ce n'est pas
  //  une politesse d'écran, c'est une règle de jeu.
  assertEquals(peutOublier(SEULE, 2), false);
  assertEquals(pourquoiPasOublier(SEULE, 2), "Il ne peut pas rester sans aucune attaque.");
});

Deno.test("UNE CASE VIDE N'A RIEN À OUBLIER", () => {
  assertEquals(peutOublier(DEUX, 2), false);
  assertEquals(pourquoiPasOublier(DEUX, 2), "Cette case est déjà vide.");
});

Deno.test("ET IL N'Y A QUE QUATRE CASES", () => {
  for (const hors of [0, 5, -1, 1.5, Number.NaN]) {
    assertEquals(peutOublier(QUATRE, hors), false, `la case ${hors} a été acceptée`);
    assertEquals(pourquoiPasOublier(QUATRE, hors), "Cette case n'existe pas.");
  }
});

Deno.test("ON SAIT AVANT D'ENVOYER SI C'EST UN ÉCHANGE", () => {
  //  LA CASE 2 EST PRISE dans QUATRE : échange.
  assertEquals(cePlacementDonne(QUATRE, 1, 2), { echange: true });
  //  LA CASE 2 EST VIDE dans DEUX : simple déplacement.
  assertEquals(cePlacementDonne(DEUX, 1, 2), { echange: false });
});

Deno.test("UN DÉPLACEMENT SANS SENS N'EST MÊME PAS ENVOYÉ", () => {
  //  Départ vide, cases confondues, hors bornes : la base crie pour
  //  deux d'entre eux, et on ne l'appelle pas du tout.
  assertEquals(cePlacementDonne(DEUX, 2, 4), null, "départ vide");
  assertEquals(cePlacementDonne(QUATRE, 2, 2), null, "cases confondues");
  assertEquals(cePlacementDonne(QUATRE, 0, 2), null, "hors bornes");
  assertEquals(cePlacementDonne(QUATRE, 1, 9), null, "hors bornes");
});

Deno.test("APRÈS UN ÉCHANGE, LES QUATRE SONT TOUJOURS LÀ", () => {
  /*  LE CONTRÔLE QUI COMPTE LE PLUS. La fonction SQL supprime puis
      réinsère ; celle d'ici recompose la liste. Dans les deux cas,
      une erreur ferait disparaître une capacité — et on ne le verrait
      qu'au premier tour d'un vrai combat. */
  const apres = apresDeplacement(QUATRE, 1, 3);
  assertEquals(apres.length, 4, "une capacité s'est perdue");
  assertEquals(apres.map((c) => c.position), [1, 2, 3, 4]);
  assertEquals(apres.find((c) => c.position === 3)?.nom, "Coup de Bulle");
  assertEquals(apres.find((c) => c.position === 1)?.nom, "Bulle Glacée");
  //  LES DEUX AUTRES N'ONT PAS BOUGÉ.
  assertEquals(apres.find((c) => c.position === 2)?.nom, "Bulle Tournante");
  assertEquals(apres.find((c) => c.position === 4)?.nom, "Bulle Ultime");
});

Deno.test("VERS UNE CASE VIDE, RIEN NE REVIENT EN ARRIÈRE", () => {
  const apres = apresDeplacement(DEUX, 1, 2);
  assertEquals(apres.length, 2);
  assertEquals(apres.find((c) => c.position === 2)?.nom, "Coup de Bulle");
  assertEquals(
    apres.some((c) => c.position === 1),
    false,
    "la case de départ devait rester vide",
  );
});

Deno.test("UN DÉPLACEMENT REFUSÉ NE CHANGE RIEN", () => {
  const apres = apresDeplacement(QUATRE, 2, 2);
  assertEquals(apres.map((c) => c.nom), QUATRE.map((c) => c.nom));
});

Deno.test("LE PLAN SE RELIT SANS FAIRE CONFIANCE", () => {
  const lu = lirePlan([
    {
      capaciteId: 1,
      nom: "Charge",
      niveau: 1,
      etat: "connue",
      type: "normal",
      puissance: 40,
      pp: 35,
      categorie: "physique",
    },
    { capaciteId: 2, nom: "   ", niveau: 5, etat: "a_venir" },
    { nom: "Sans identifiant", niveau: 5, etat: "a_venir" },
    { capaciteId: 3, nom: "Sans niveau", etat: "a_venir" },
    null,
    "pas un objet",
  ]);
  assertEquals(lu.length, 1);
  assertEquals(lu[0].nom, "Charge");
});

Deno.test("UN ÉTAT INCONNU DEVIENT LE PLUS NEUTRE", () => {
  //  `a_venir` n'annonce ni une action possible ni une capacité
  //  acquise : c'est le seul des quatre qui ne promet rien.
  const lu = lirePlan([{ capaciteId: 1, nom: "Charge", niveau: 1, etat: "bizarre" }]);
  assertEquals(lu[0].etat, "a_venir");
});

Deno.test("UNE RÉPONSE CASSÉE NE REND RIEN, ET NE LÈVE PAS", () => {
  for (const cas of [null, undefined, 42, "liste", {}, { plan: [] }]) {
    assertEquals(lirePlan(cas).length, 0, `${JSON.stringify(cas)} a produit un plan`);
  }
});

Deno.test("C'EST L'ACTION QUI ORDONNE LE PLAN, PAS LE NIVEAU", () => {
  /*  CE QUE LE JOUEUR CHERCHE DANS CETTE LISTE, dans cet ordre : ce
      qu'il peut faire maintenant, ce qui viendra, ce qu'il sait déjà.
      Trier par niveau seul mettrait une capacité apprenable de niveau 3
      au milieu de ce qui est connu. */
  const plan = lirePlan([
    { capaciteId: 1, nom: "Connue tôt", niveau: 1, etat: "connue" },
    { capaciteId: 2, nom: "À venir", niveau: 40, etat: "a_venir" },
    { capaciteId: 3, nom: "Apprenable", niveau: 3, etat: "apprenable" },
    { capaciteId: 4, nom: "En attente", niveau: 20, etat: "en_attente" },
  ]);
  assertEquals(
    planTrie(plan).map((c) => c.nom),
    ["En attente", "Apprenable", "À venir", "Connue tôt"],
  );
});

Deno.test("À ÉTAT ÉGAL, LE NIVEAU, PUIS LE NOM", () => {
  const plan = lirePlan([
    { capaciteId: 1, nom: "Zébulon", niveau: 5, etat: "a_venir" },
    { capaciteId: 2, nom: "Avalanche", niveau: 5, etat: "a_venir" },
    { capaciteId: 3, nom: "Tôt", niveau: 2, etat: "a_venir" },
  ]);
  assertEquals(planTrie(plan).map((c) => c.nom), ["Tôt", "Avalanche", "Zébulon"]);
});

Deno.test("LES CAPACITÉS EN ATTENTE SE COMPTENT SUR TOUT LE CARNET", () => {
  //  « Les capacités en attente, plus visibles. » Un joueur qui monte
  //  trois pokémons en un week-end n'a pas à rouvrir trois fiches pour
  //  s'apercevoir qu'il a six choses à ranger.
  assertEquals(
    combienEnAttente([
      { enAttente: [{}, {}] },
      { enAttente: [] },
      {},
      { enAttente: [{}] },
    ]),
    3,
  );
  assertEquals(combienEnAttente([]), 0);
});

Deno.test("ZÉRO EN ATTENTE N'AFFICHE PAS DE BANDEAU", () => {
  //  Un bandeau « 0 capacité en attente » occuperait la place et ne
  //  dirait rien.
  assertEquals(motDesEnAttente(0), null);
  assertEquals(motDesEnAttente(-1), null);
});

Deno.test("ET LE SINGULIER N'EST PAS LE PLURIEL", () => {
  assertEquals(motDesEnAttente(1), "Une capacité attend une place.");
  assertEquals(motDesEnAttente(4), "4 capacités attendent une place.");
});

Deno.test("LES PHRASES NOMMENT LA CAPACITÉ, PAS LE GESTE", () => {
  //  « C'est fait » ne dit pas laquelle, et on peut en oublier deux de
  //  suite. Même règle que l'accusé des boîtes.
  assertEquals(motDeLOubli("Charge"), "Charge a été oubliée. Enregistré.");
  assertEquals(
    motDuDeplacement("Charge", 3, false),
    "Charge passe en case 3. Enregistré.",
  );
  assertEquals(
    motDuDeplacement("Charge", 3, true),
    "Charge passe en case 3, et l'autre prend sa place. Enregistré.",
  );
});

Deno.test("ET ELLES DISENT TOUTES QUE C'EST ENREGISTRÉ", () => {
  //  La règle du 14 décembre vaut ici comme pour les déplacements de
  //  pokémon et le surnom : il n'y a pas de bouton « valider ».
  assert(motDeLOubli("Charge").includes("Enregistré."));
  assert(motDuDeplacement("Charge", 2, false).includes("Enregistré."));
  assert(motDuDeplacement("Charge", 2, true).includes("Enregistré."));
});
