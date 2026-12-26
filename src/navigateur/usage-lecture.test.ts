import { assert, assertEquals } from "@std/assert";
import type { Appareil, Mesure } from "./usage.ts";
import {
  demandeEnClair,
  dureeEnClair,
  type Ligne,
  lireLeReleve,
  regarder,
  resume,
} from "./usage-lecture.ts";

const l = (
  onglet: string,
  quoi: Mesure,
  cle: string,
  n: number,
  somme = 0,
  appareil: Appareil = "telephone",
): Ligne => ({ onglet, quoi, cle, appareil, n, somme });
const releve = (...lignes: Ligne[]) => ({ premier: "2026-12-26", lignes });

Deno.test("une réponse illisible rend nul, une vide se lit", () => {
  assertEquals(lireLeReleve(null), null);
  assertEquals(lireLeReleve({ lignes: [{ onglet: "x" }] }), null);
  assertEquals(lireLeReleve({ premier: null, lignes: [] }), { premier: null, lignes: [] });
});

Deno.test("UN BOUTON MORT se dit avec son nom, sa part et l'appareil", () => {
  const [p] = regarder(
    releve(
      l("mes-boites", "geste", "wm-boites__plan-apprendre", 10),
      l("mes-boites", "geste", "wm-boites__plan-apprendre", 4, 0, "ordinateur"),
      l("mes-boites", "sans-effet", "wm-boites__plan-apprendre", 9),
      l("mes-boites", "sans-effet", "wm-boites__plan-apprendre", 2, 0, "ordinateur"),
    ),
    "tous",
  ).problemes;
  assertEquals(p.titre, "Cliquer sur « Apprendre » (une attaque) ne fait rien");
  assertEquals(p.detail, "11 fois sur 14 clics, surtout sur téléphone");
  assertEquals(p.onglet, "Mes boîtes");
});

Deno.test("CE QUI BLOQUE PASSE DEVANT, et un reclic égaré ferme la marche", () => {
  const genres = regarder(
    releve(
      l("mon-sac", "geste", "wm-poche", 80),
      l("mon-sac", "sans-effet", "wm-poche", 5),
      l("mon-sac", "lent", "ranger", 4, 16_000),
      l("mon-sac", "grise", "wm-poche", 4),
      l("mon-sac", "refus", "ranger:EN_PENSION", 4),
      l("mon-sac", "erreur", "TypeError@carnet.js:12", 4),
    ),
    "tous",
  ).problemes.map((p) => p.genre);
  assertEquals(genres, ["casse", "refus", "grise", "lent", "sans-effet"]);
});

Deno.test("les refus, les lenteurs et les pannes en français", () => {
  const dits = regarder(
    releve(
      l("porte", "visite", "ouvert", 9),
      l("porte", "visite", "panne", 1),
      l("mes-boites", "refus", "ranger:EN_PENSION", 1),
      l("mes-boites", "refus", "apprendre_une_capacite:RESEAU", 1),
      l("mes-rp", "refus", "rp.patch:CODE_NEUF", 1),
      l("mes-boites", "lent", "trier_les_boites", 2, 8460),
      l("mes-rp", "erreur", "erreur@masquee", 1),
    ),
    "tous",
  ).problemes.map((p) => `${p.titre} / ${p.detail}`);
  for (
    const attendu of [
      "Le carnet ne s'ouvre pas / 1 visite sur 10",
      "La base refuse de ranger un Pokémon / 1 fois, le Pokémon est en pension",
      "Pas de réponse au moment d'apprendre une attaque / 1 fois, connexion coupée ou base injoignable",
      "La base refuse de modifier un RP / 1 fois, code CODE_NEUF",
      "Il faut plus de 3 secondes pour trier les boîtes / 2 fois, 4,2\u202fs en moyenne",
      "Le script du carnet casse / 1 fois, le navigateur cache où",
    ]
  ) assert(dits.includes(attendu), `${attendu}\n${dits.join("\n")}`);
  assertEquals(demandeEnClair("inconnue_au_bataillon"), "faire « inconnue_au_bataillon »");
});

Deno.test("« quitté vite » attend une habitude", () => {
  const vite = (n: number, ouvertures: number) =>
    regarder(
      releve(
        l("mon-pokedex", "ouvert", "onglet", ouvertures),
        l("mon-pokedex", "bref", "onglet", n),
      ),
      "tous",
    ).problemes.length;
  assertEquals([vite(12, 19), vite(2, 2), vite(4, 30)], [1, 0, 0]);
});

Deno.test("l'appareil choisi filtre tout, et ne se répète pas", () => {
  const r = releve(
    l("porte", "visite", "ouvert", 4, 8000),
    l("porte", "visite", "connexion", 1),
    l("porte", "visite", "ouvert", 2, 2000, "ordinateur"),
    l("mon-sac", "ouvert", "onglet", 2),
    l("mon-sac", "temps", "actif", 3, 140),
    l("mon-sac", "grise", "wm-poche", 3),
  );
  const tous = regarder(r, "tous");
  assertEquals(
    resume(tous, "tous"),
    "7 visites, dont 5 sur téléphone. Le carnet s'ouvre en 1,7\u202fs en moyenne. " +
      "1 visite s'est arrêtée à la connexion.",
  );
  assertEquals(tous.onglets[0], { nom: "Mon sac", ouvertures: 2, temps: 70 });
  assertEquals(tous.onglets.length, 7);
  assertEquals(tous.problemes[0].detail, "3 fois, toujours sur téléphone");
  assertEquals(regarder(r, "telephone").problemes[0].detail, "3 fois");
  const ordi = regarder(r, "ordinateur");
  assertEquals(
    resume(ordi, "ordinateur"),
    "2 visites. Le carnet s'ouvre en 1,0\u202fs en moyenne.",
  );
  assertEquals(ordi.problemes, []);
});

Deno.test("les durées", () => {
  assertEquals([5, 70, 120, 840, 3900].map(dureeEnClair), [
    "5 s",
    "1 min 10",
    "2 min",
    "14 min",
    "1 h 05",
  ]);
});
