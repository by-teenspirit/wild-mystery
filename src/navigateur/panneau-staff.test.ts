import { assertEquals } from "@std/assert";
import {
  dateAcceptable,
  dateDuJour,
  enClair,
  type MedailleACocher,
  numeroDeMembre,
  parCategorie,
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
