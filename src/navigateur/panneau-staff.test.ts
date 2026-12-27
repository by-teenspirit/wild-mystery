import { assertEquals } from "@std/assert";
import {
  ancreDuMessage,
  autresPages,
  dateAcceptable,
  dateCourte,
  dateDuJour,
  enClair,
  ESSAIS_DE_VERROU,
  etatDuSujetClos,
  lireLesEvenements,
  lireLesSujetsARanger,
  lirEtatDeLaReleve,
  type MedailleACocher,
  nomDuSujetClos,
  numeroDeMembre,
  numeroDeProfil,
  parCategorie,
  type SujetARanger,
  SUJETS_SUIVIS,
} from "./panneau-staff.ts";

function m(slug: string, categorie: string): MedailleACocher {
  return { slug, nom: slug, categorie, exigence: "", recompense: "" };
}

Deno.test("un numéro de membre se lit sous les formes qu'on copie", () => {
  //  Le staff a le profil sous les yeux ; lui demander d'extraire le
  //  nombre à la main est une occasion de se tromper d'un chiffre, sur
  //  une page qui décerne.
  assertEquals(numeroDeMembre("4"), 4);
  assertEquals(numeroDeMembre(" 42 "), 42);
  assertEquals(numeroDeMembre("/u4"), 4);
  assertEquals(numeroDeMembre("u7"), 7);
  assertEquals(
    numeroDeMembre("https://mysteryinrhode.forumactif.com/u12-jake-dalziel"),
    12,
  );
});

Deno.test("ce qui n'est pas un numéro de membre est refusé", () => {
  assertEquals(numeroDeMembre(""), null);
  assertEquals(numeroDeMembre("Jake"), null);
  assertEquals(numeroDeMembre("0"), null);
  assertEquals(numeroDeMembre("-3"), null);
  //  `t53` est un sujet, pas un membre : les deux se ressemblent dans
  //  une barre d'adresse, et décerner au mauvais numéro ne se défait
  //  pas.
  assertEquals(numeroDeMembre("/t53"), null);
});

Deno.test("un refus de la base devient une phrase", () => {
  //  Un refus qu'on ne comprend pas se retente, ce qui est exactement
  //  ce qu'il ne faut pas faire avec un bouton qui verse de l'argent.
  //  PAS_STAFF A DEUX CAUSES et la phrase doit nommer les deux : un
  //  compte hors du groupe, ou un groupe pas encore recopié par la
  //  relève. Le 30 novembre, la seconde a envoyé chercher la panne
  //  du mauvais côté pendant un moment.
  const refus = enClair("PAS_STAFF");
  assertEquals(refus.includes("Administrateurs"), true, refus);
  assertEquals(refus.includes("relève"), true, refus);
  assertEquals(
    enClair("JOUEUR_INCONNU"),
    "Aucun personnage validé ne porte ce numéro de membre.",
  );
});

Deno.test("un code inconnu se dit quand même, et se reconnaît", () => {
  //  Inventer une phrase rassurante pour un code qu'on ne connaît pas
  //  ferait disparaître la seule information utile.
  assertEquals(enClair("BOUM"), "La base a refusé (BOUM).");
});

Deno.test("les médailles gardent l'ordre reçu, groupées par catégorie", () => {
  //  L'ordre vient de `rang`, celui du sujet t1012 : un panneau qui les
  //  listerait autrement que l'annexe obligerait à chercher deux fois.
  const vu = parCategorie([
    m("a", "capture"),
    m("b", "rp"),
    m("c", "capture"),
  ]);
  assertEquals(vu.map((r) => r.categorie), ["capture", "rp"]);
  assertEquals(vu[0].medailles.map((x) => x.slug), ["a", "c"]);
});

Deno.test("une liste vide ne fait aucune catégorie", () => {
  assertEquals(parCategorie([]), []);
});

Deno.test("la date du jour est celle que la base attend", () => {
  assertEquals(dateDuJour(new Date(2026, 10, 8)), "2026-11-08");
  assertEquals(dateDuJour(new Date(2026, 0, 1)), "2026-01-01");
});

Deno.test("une date dans l'avenir est refusée", () => {
  //  Une médaille décernée demain ne se verra pas dans le relevé
  //  d'aujourd'hui, et personne ne comprendra pourquoi elle manque.
  const aujourdhui = new Date(2026, 10, 28);
  assertEquals(dateAcceptable("2026-11-28", aujourdhui), true);
  assertEquals(dateAcceptable("2026-11-20", aujourdhui), true);
  assertEquals(dateAcceptable("2026-11-29", aujourdhui), false);
  assertEquals(dateAcceptable("2027-01-01", aujourdhui), false);
});

Deno.test("une date mal formée est refusée", () => {
  const aujourdhui = new Date(2026, 10, 28);
  assertEquals(dateAcceptable("", aujourdhui), false);
  assertEquals(dateAcceptable("28/11/2026", aujourdhui), false);
  assertEquals(dateAcceptable("2026-11", aujourdhui), false);
});

Deno.test("un lien de profil donne son numéro de membre", () => {
  assertEquals(numeroDeProfil("/u4"), 4);
  assertEquals(numeroDeProfil("/u12-jake-dalziel"), 12);
  assertEquals(
    numeroDeProfil("https://mysteryinrhode.forumactif.com/u7-winifred"),
    7,
  );
});

Deno.test("la fiche RPG n'est pas un lien de profil", () => {
  //  `/u1rpgsheet` est dans le MÊME bloc que le profil. Un `^/u(\d+)`
  //  y lit « 1 » et attribue le message au compte 1, quel que soit
  //  l'auteur — le panneau dirait alors qu'Arceus a écrit partout.
  assertEquals(numeroDeProfil("/u1rpgsheet"), null);
  assertEquals(numeroDeProfil("/t995-demandes"), null);
  assertEquals(numeroDeProfil(""), null);
});

Deno.test("l'ancre d'un message n'est pas l'identifiant de son bloc", () => {
  //  Forumactif pose id="p15569" et répond à #15569. Un lien vers
  //  #p15569 tombe en haut du sujet, sans rien dire.
  assertEquals(ancreDuMessage("p15569"), "15569");
  assertEquals(ancreDuMessage("p1"), "1");
  assertEquals(ancreDuMessage("post-15569"), null);
  assertEquals(ancreDuMessage(""), null);
});

Deno.test("les autres pages d'un sujet viennent de sa pagination", () => {
  const vus = autresPages([
    "/t50-x",
    "/t50-x?start=15",
    "/t50-x?start=30",
    "/t50-x?start=15#90",
    "/t50-x?start=15",
  ], "/t50-x");
  assertEquals(vus, ["/t50-x?start=15", "/t50-x?start=30"]);
});

Deno.test("un lien de pagination sans chemin est résolu contre le sujet", () => {
  //  Forumactif écrit « ?start=15 ». Relu tel quel depuis la page du
  //  panneau, qui vit dans /f106-gestion, ça demande la seconde page
  //  de la zone de gestion : 200, personne dedans, et le panneau dit
  //  « non » à quelqu'un qui a bien écrit.
  assertEquals(
    autresPages(["?start=15", "?start=30"], "/t995-demandes"),
    ["/t995-demandes?start=15", "/t995-demandes?start=30"],
  );
});

Deno.test("une pagination qui pointe ailleurs est ignorée", () => {
  //  Le panneau ne va pas lire un autre site parce qu'un lien de la
  //  page le lui demande.
  assertEquals(
    autresPages(["https://example.com/x?start=15"], "/t995-demandes"),
    [],
  );
});

Deno.test("la lecture d'un sujet s'arrête à vingt pages", () => {
  //  Une boucle de lecture sur un sujet géant bloquerait le panneau
  //  sans rien dire à personne.
  const beaucoup = Array.from({ length: 50 }, (_, i) => `/t1-x?start=${i * 15 + 15}`);
  assertEquals(autresPages(beaucoup, "/t1-x").length, 20);
});

Deno.test("les trois sujets suivis sont ceux du staff", () => {
  assertEquals(SUJETS_SUIVIS.map((s) => s.clef), [
    "demandes",
    "faq",
    "presentation",
  ]);
  //  CHAQUE CHEMIN EST UN SUJET, pas une section : une faute de frappe
  //  ici ferait lire une liste de sujets et n'y trouverait jamais
  //  personne, en silence.
  assertEquals(SUJETS_SUIVIS.every((s) => /^\/t\d+-/.test(s.chemin)), true);
});

// ── les sujets clôturés à ranger ────────────────────────────────────

const CLOS: SujetARanger = {
  sujetId: 1033,
  titre: "test fouille new",
  closLe: "2026-12-23T10:05:00+00:00",
  mentionne: "Jake Dalziel",
  bilanPoste: true,
  verrouilleLe: null,
  erreur: null,
  essais: 0,
};

Deno.test("LA LISTE DES SUJETS CLOS SE LIT, et une ligne illisible est sautée", () => {
  assertEquals(
    lireLesSujetsARanger([
      { ...CLOS },
      { sujetId: "x" },
      null,
      { sujetId: 7, titre: "", essais: "n" },
    ]),
    [CLOS, {
      sujetId: 7,
      titre: null,
      closLe: "",
      mentionne: "",
      bilanPoste: false,
      verrouilleLe: null,
      erreur: null,
      essais: 0,
    }],
  );
  assertEquals(lireLesSujetsARanger({ pas: "une liste" }), null);
});

Deno.test("L'ÉTAT DU VERROU DIT QUOI FAIRE, et pourquoi quand il refuse", () => {
  assertEquals(etatDuSujetClos(CLOS).cle, "en-cours");
  assertEquals(etatDuSujetClos({ ...CLOS, bilanPoste: false }).cle, "attend-bilan");
  assertEquals(etatDuSujetClos({ ...CLOS, verrouilleLe: "2026-12-23" }).texte, "verrouillé");
  assertEquals(
    etatDuSujetClos({ ...CLOS, erreur: "pas le droit", essais: 2 }).texte,
    "verrou refusé (essai 2) — pas le droit",
  );
  assertEquals(
    etatDuSujetClos({ ...CLOS, erreur: "pas le droit", essais: ESSAIS_DE_VERROU }),
    { cle: "abandonne", texte: "à verrouiller à la main — pas le droit" },
  );
});

Deno.test("la date et le nom", () => {
  assertEquals(dateCourte(CLOS.closLe), "23/12/2026");
  assertEquals(dateCourte(""), "");
  assertEquals(nomDuSujetClos(CLOS), "test fouille new");
  assertEquals(nomDuSujetClos({ ...CLOS, titre: null }), "Sujet 1033");
});

Deno.test("L'ÉTAT DE LA RELÈVE SE LIT, ET UNE LIGNE DE TRAVERS NE TUE PAS LE TABLEAU", () => {
  /*  C'EST LES JOURS DE PANNE QU'ON CONSULTE CE TABLEAU. Une tâche
      dont la ligne arrive mal formée ne doit pas emporter les
      vingt-deux autres : on la saute, on montre le reste. */
  const lu = lirEtatDeLaReleve({
    taches: [
      {
        tache: "pensions",
        passeLe: "2026-12-23T18:50:06Z",
        traites: 0,
        erreurs: ["« eclosion » n'est pas un geste que cette relève sait écrire"],
      },
      { tache: "visages", passeLe: "2026-12-23T18:45:12Z", traites: 3, erreurs: [] },
      { tache: "", passeLe: "2026-12-23T18:45:00Z" },
      { tache: "sans-date" },
      { tache: "date-folle", passeLe: "pas une date" },
      null,
    ],
  });

  assertEquals(lu?.map((t) => t.tache), ["pensions", "visages"]);
  assertEquals(lu?.[0].erreurs.length, 1);
  assertEquals(lu?.[1].traites, 3);
});

Deno.test("UNE RÉPONSE QUI N'EST PAS UN ÉTAT SE DIT NULLE", () => {
  assertEquals(lirEtatDeLaReleve(null), null);
  assertEquals(lirEtatDeLaReleve({ taches: "beaucoup" }), null);
  //  Une relève qui n'a rien écrit depuis deux jours rend une liste
  //  vide, pas une absence : le panneau doit pouvoir le dire.
  assertEquals(lirEtatDeLaReleve({ taches: [] }), []);
});

Deno.test("les événements se lisent, ou se disent illisibles", () => {
  assertEquals(
    lireLesEvenements([{ id: 1, nom: "Halloween", jour: "2026-10-31", present: true }]),
    [
      { nom: "Halloween", jour: "2026-10-31", present: true },
    ],
  );
  assertEquals(lireLesEvenements([]), []);
  for (const x of [null, {}, [null], [{ nom: 3, jour: "2026-10-31" }], [{ nom: "a" }]]) {
    assertEquals(lireLesEvenements(x), null);
  }
});
