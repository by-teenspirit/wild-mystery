import { assert, assertEquals } from "@std/assert";
import {
  attendLeStaff,
  cadeauArrive,
  compteDeLaTache,
  decoupe,
  decrireLeCadeau,
  lireLesMembres,
  lireLesObjets,
  medailleRetiree,
  membresTrouves,
  objetNomme,
  parQui,
  plie,
  pointDeLaReleve,
  prenom,
  quandDeLaTache,
  retirable,
  reunirLesMembres,
} from "./panneau-staff-onglets.ts";
import { enClair } from "./panneau-staff.ts";
import type { EtatDeLaReleve } from "../domaine/etat-de-la-releve.ts";

const MEMBRES = [
  { forumUserId: 4, pseudo: "Jake Dalziel" },
  { forumUserId: 5, pseudo: "Erin Kavanagh" },
  { forumUserId: 7, pseudo: "Winifred Sainclair" },
  { forumUserId: 9, pseudo: "Éloïse d'Arcy" },
];

Deno.test("la liste des membres se lit, ou rien", () => {
  const lu = lireLesMembres({ membres: MEMBRES, staff: [4, 12, "x"] });
  assertEquals(lu?.membres.length, 4);
  assert(lu?.staff.has(12));
  assertEquals(lu?.staff.size, 2);
  assertEquals(lireLesMembres(null), null);
  assertEquals(lireLesMembres({ membres: [] }), null);
  assertEquals(lireLesMembres({ membres: [null], staff: [] }), null);
  assertEquals(
    lireLesMembres({ membres: [{ forumUserId: "4", pseudo: "x" }], staff: [] }),
    null,
  );
});

Deno.test("LE DÉBUT DE N'IMPORTE QUEL MOT trouve le membre", () => {
  assertEquals(membresTrouves(MEMBRES, "Win").map((m) => m.forumUserId), [7]);
  assertEquals(membresTrouves(MEMBRES, "sain").map((m) => m.forumUserId), [7]);
  //  Sans accents ni majuscules, et après une apostrophe.
  assertEquals(membresTrouves(MEMBRES, "elo").map((m) => m.forumUserId), [9]);
  assertEquals(membresTrouves(MEMBRES, "arc").map((m) => m.forumUserId), [9]);
  //  Le milieu d'un mot ne compte pas.
  assertEquals(membresTrouves(MEMBRES, "ifred"), []);
  assertEquals(membresTrouves(MEMBRES, "   "), []);
  assertEquals(membresTrouves(MEMBRES, "a", 1).length, 1);
});

Deno.test("un numéro ou /u7 trouve encore le compte, comme avant", () => {
  assertEquals(membresTrouves(MEMBRES, "7").map((m) => m.pseudo), ["Winifred Sainclair"]);
  assertEquals(membresTrouves(MEMBRES, "/u5").map((m) => m.pseudo), ["Erin Kavanagh"]);
  assertEquals(membresTrouves(MEMBRES, "42"), []);
});

Deno.test("ce qui a été tapé se met en gras, au bon endroit", () => {
  assertEquals(decoupe("Winifred Sainclair", "win"), {
    avant: "",
    gras: "Win",
    apres: "ifred Sainclair",
  });
  assertEquals(decoupe("Winifred Sainclair", "Sain"), {
    avant: "Winifred ",
    gras: "Sain",
    apres: "clair",
  });
  assertEquals(decoupe("Éloïse d'Arcy", "elo"), {
    avant: "",
    gras: "Élo",
    apres: "ïse d'Arcy",
  });
  assertEquals(decoupe("Jake", ""), { avant: "Jake", gras: "", apres: "" });
  assertEquals(decoupe("Jake", "zz"), { avant: "Jake", gras: "", apres: "" });
  assertEquals(plie("Éloïse"), "eloise");
});

Deno.test("UN SUJET ATTEND LE STAFF quand le dernier mot n'est pas au staff", () => {
  const staff = new Set([4, 12]);
  assert(attendLeStaff({ auteur: 7, nom: "Winifred", lien: "/t995#1" }, staff));
  assert(!attendLeStaff({ auteur: 12, nom: "Maître du Jeu", lien: "/t995#2" }, staff));
  //  Un auteur illisible compte comme un membre : mieux vaut un sujet de trop.
  assert(attendLeStaff({ auteur: null, nom: "?", lien: "/t995" }, staff));
  assert(!attendLeStaff(null, staff));
});

Deno.test("le catalogue des objets se lit et se trie", () => {
  const objets = lireLesObjets([
    { slug: "super-bonbon", nom: "Super Bonbon" },
    { slug: "eau-fraiche", nom: "Eau Fraîche" },
  ]);
  assertEquals(objets?.map((o) => o.slug), ["eau-fraiche", "super-bonbon"]);
  assertEquals(lireLesObjets({}), null);
  assertEquals(lireLesObjets([null]), null);
  assertEquals(lireLesObjets([{ slug: 1, nom: "x" }]), null);
  assertEquals(objetNomme(objets ?? [], " eau fraiche ")?.slug, "eau-fraiche");
  assertEquals(objetNomme(objets ?? [], "eau"), null);
});

const BASE = {
  forumUserId: 7,
  prenom: "Winifred",
  quoi: "argent" as const,
  montant: "500",
  objet: null,
  quantite: "",
  motif: "Gagnante de Noël",
};

Deno.test("LE BOUTON DIT EXACTEMENT CE QUI PART", () => {
  const argent = decrireLeCadeau(BASE);
  assertEquals(argent.bouton, "Offrir 500 Pokédollars à Winifred");
  assertEquals(argent.ok && argent.appel, {
    forumUserId: 7,
    pokedollars: 500,
    motif: "Gagnante de Noël",
  });
  const gros = decrireLeCadeau({ ...BASE, montant: "2500" });
  assertEquals(gros.bouton, "Offrir 2\u202f500 Pokédollars à Winifred");

  const objet = decrireLeCadeau({
    ...BASE,
    quoi: "objet",
    objet: { slug: "super-bonbon", nom: "Super Bonbon" },
    quantite: "2",
  });
  assertEquals(objet.bouton, "Offrir 2 × Super Bonbon à Winifred");
  assertEquals(objet.ok && objet.appel, {
    forumUserId: 7,
    objet: "super-bonbon",
    quantite: 2,
    motif: "Gagnante de Noël",
  });
  const unSeul = decrireLeCadeau({
    ...BASE,
    quoi: "objet",
    objet: { slug: "super-bonbon", nom: "Super Bonbon" },
  });
  assertEquals(unSeul.ok && unSeul.appel.quantite, 1);
});

Deno.test("pas de cadeau sans motif, sans montant ou sans objet", () => {
  const sansMotif = decrireLeCadeau({ ...BASE, motif: "  " });
  assert(!sansMotif.ok);
  assertEquals(sansMotif.bouton, "Offrir 500 Pokédollars à Winifred");
  assert(!decrireLeCadeau({ ...BASE, montant: "-5" }).ok);
  assert(!decrireLeCadeau({ ...BASE, montant: "1.5" }).ok);
  assert(!decrireLeCadeau({ ...BASE, quoi: "objet" }).ok);
  const objet = { slug: "a", nom: "A" };
  assert(!decrireLeCadeau({ ...BASE, quoi: "objet", objet, quantite: "0" }).ok);
  const objetSansMotif = decrireLeCadeau({ ...BASE, quoi: "objet", objet, motif: "" });
  assert(!objetSansMotif.ok);
  assertEquals(objetSansMotif.bouton, "Offrir 1 × A à Winifred");
});

Deno.test("ce qu'on dit quand le cadeau est arrivé", () => {
  assertEquals(
    cadeauArrive({ offert: true, pokedollars: 500, solde: 1600 }),
    "C'est dans son porte-monnaie : 500 Pokédollars (solde : 1\u202f600).",
  );
  assertEquals(
    cadeauArrive({ offert: true, pokedollars: 5 }),
    "C'est dans son porte-monnaie : 5 Pokédollars.",
  );
  assertEquals(
    cadeauArrive({ offert: true, nom: "Super Bonbon", quantite: 2, dansLeSac: 3 }),
    "C'est dans son sac : 2 × Super Bonbon (3 en tout).",
  );
  assertEquals(
    cadeauArrive({ offert: true, nom: "A", quantite: 1 }),
    "C'est dans son sac : 1 × A.",
  );
  assertEquals(cadeauArrive({ offert: true }), null);
  assertEquals(cadeauArrive({ offert: false }), null);
  assertEquals(cadeauArrive(null), null);
});

Deno.test("les refus d'offrir se disent en clair", () => {
  for (
    const code of [
      "MOTIF_MANQUANT",
      "MOTIF_TROP_LONG",
      "UNE_CHOSE_A_LA_FOIS",
      "MONTANT_HORS_BORNES",
      "QUANTITE_HORS_BORNES",
      "CADEAU_ILLISIBLE",
      "OBJET_INCONNU",
    ]
  ) {
    assert(enClair(code).endsWith("Rien n'a été versé."), code);
  }
});

Deno.test("le prénom, pour le bouton", () => {
  assertEquals(prenom("Winifred Sainclair"), "Winifred");
  assertEquals(prenom("Arceus"), "Arceus");
});

function etat(e: Partial<EtatDeLaReleve>): EtatDeLaReleve {
  return {
    dernierPassage: new Date(),
    depuisEnSecondes: 60,
    taches: [{} as EtatDeLaReleve["taches"][number]],
    sArreteDevant: null,
    enErreur: [],
    ...e,
  };
}

Deno.test("LE POINT DE LA RELÈVE rougit dès qu'il faut regarder", () => {
  assertEquals(pointDeLaReleve(null), "inconnu");
  assertEquals(pointDeLaReleve(etat({})), "bon");
  assertEquals(pointDeLaReleve(etat({ taches: [] })), "souci");
  assertEquals(pointDeLaReleve(etat({ enErreur: ["pensions"] })), "souci");
  assertEquals(pointDeLaReleve(etat({ sArreteDevant: "refus" })), "souci");
  assertEquals(pointDeLaReleve(etat({ depuisEnSecondes: 16 * 60 })), "souci");
  assertEquals(pointDeLaReleve(etat({ depuisEnSecondes: null })), "souci");
});

Deno.test("RETIRER DE L'ARGENT : le bouton le dit, et l'appel va ailleurs", () => {
  const r = decrireLeCadeau({ ...BASE, quoi: "retrait", montant: "200", motif: "erreur" });
  assertEquals(r.bouton, "Retirer 200 Pokédollars à Winifred");
  assertEquals(r.ok && r.fonction, "retirer_des_pokedollars");
  assertEquals(r.ok && r.appel, { forumUserId: 7, pokedollars: 200, motif: "erreur" });
  const vide = decrireLeCadeau({ ...BASE, quoi: "retrait", montant: "" });
  assertEquals(vide.bouton, "Retirer");
  assert(!vide.ok);
  assertEquals(
    cadeauArrive({ retire: true, pokedollars: 200, solde: 800 }),
    "Retiré de son porte-monnaie : 200 Pokédollars (solde : 800).",
  );
  assertEquals(
    cadeauArrive({ retire: true, pokedollars: 5 }),
    "Retiré de son porte-monnaie : 5 Pokédollars.",
  );
});

Deno.test("seules les médailles du staff se retirent", () => {
  assert(retirable("staff:teenspirit"));
  assert(!retirable("releve"));
  assert(!retirable("main"));
  assertEquals(parQui("staff:teenspirit"), "par teenspirit");
  assertEquals(parQui("releve"), "par la relève");
  assertEquals(parQui("main"), "à la main");
  assertEquals(parQui("autre"), "par autre");
});

Deno.test("CE QUI N'A PAS PU ÊTRE REPRIS SE DIT", () => {
  assertEquals(
    medailleRetiree({
      retiree: true,
      nom: "Infatigable",
      pokedollarsRepris: 500,
      pokedollarsNonRepris: 0,
      objetsNonRepris: [],
    }),
    { texte: "« Infatigable » est retirée, et 500 Pokédollars sont repris.", complet: true },
  );
  assertEquals(
    medailleRetiree({
      retiree: true,
      nom: "Voyageur en herbe",
      pokedollarsRepris: 0,
      pokedollarsNonRepris: 200,
      objetsNonRepris: [{ objet: "poke-ball", nom: "Poké Ball", quantite: 5 }, {
        objet: "x",
        quantite: 1,
      }],
    }),
    {
      texte:
        "« Voyageur en herbe » est retirée. Pas pu être repris, déjà dépensé ou utilisé : " +
        "200 Pokédollars, 5 × Poké Ball, 1 × x.",
      complet: false,
    },
  );
  assertEquals(medailleRetiree({ retiree: true, nom: "A" }), {
    texte: "« A » est retirée.",
    complet: true,
  });
  assertEquals(medailleRetiree({ retiree: false, nom: "A" }), null);
  assertEquals(medailleRetiree({ retiree: true }), null);
  assertEquals(medailleRetiree(null), null);
});

Deno.test("les refus de retrait se disent en clair", () => {
  for (const code of ["SOLDE_INSUFFISANT", "MEDAILLE_DE_LA_RELEVE", "MEDAILLE_PAS_OBTENUE"]) {
    assert(enClair(code).endsWith("Rien n'a été retiré."), code);
  }
});

const tache = (t: Partial<import("../domaine/etat-de-la-releve.ts").TacheJugee>) => ({
  tache: "x",
  passeLe: new Date(),
  traites: 0,
  erreurs: [],
  verdict: "a-jour" as const,
  retardEnSecondes: 0,
  cadenceEnSecondes: null,
  ...t,
});

Deno.test("UNE TÂCHE DIT SON RETARD OU SON RYTHME, pas « il y a … que les autres »", () => {
  assertEquals(quandDeLaTache(tache({})), "à jour");
  assertEquals(
    quandDeLaTache(tache({ verdict: "en-retard", retardEnSecondes: 2 * 86400 })),
    "2 j de retard",
  );
  assertEquals(
    quandDeLaTache(
      tache({ verdict: "en-retard", retardEnSecondes: 3 * 3600, cadenceEnSecondes: 3600 }),
    ),
    "3 h de retard · passe toutes les heures",
  );
  assertEquals(
    quandDeLaTache(tache({ retardEnSecondes: 55 * 60, cadenceEnSecondes: 3600 })),
    "toutes les heures · il y a 55 min",
  );
  assertEquals(
    quandDeLaTache(tache({ retardEnSecondes: 10, cadenceEnSecondes: 3600 })),
    "toutes les heures · à l'instant",
  );
  assertEquals(quandDeLaTache(tache({ verdict: "en-erreur", erreurs: ["x"] })), null);
  assertEquals(compteDeLaTache(0), null);
  assertEquals(compteDeLaTache(1), "1 traité");
  assertEquals(compteDeLaTache(7), "7 traités");
});

Deno.test("LES MEMBRES PAS ENCORE VALIDÉS sont dans la liste, avec leur avatar", () => {
  const tous = reunirLesMembres(
    [
      { forumUserId: 7, pseudo: "Winnifred Sainclair", avatar: "w.png" },
      { forumUserId: 8, pseudo: "Ozias Abernathy", avatar: "o.png" },
      { forumUserId: 8, pseudo: "Ozias (doublon)" },
      { forumUserId: 4, pseudo: "Jake Dalziel" },
    ],
    [
      { forumUserId: 7, pseudo: "Winifred Sainclair" },
      { forumUserId: 4, pseudo: "Jake Dalziel" },
      { forumUserId: 12, pseudo: "Seulement en base" },
    ],
  );
  assertEquals(tous.map((m) => [m.forumUserId, m.pseudo, m.avatar, m.enJeu]), [
    [4, "Jake Dalziel", null, true],
    [8, "Ozias Abernathy", "o.png", false],
    [12, "Seulement en base", null, true],
    [7, "Winnifred Sainclair", "w.png", true],
  ]);
});
