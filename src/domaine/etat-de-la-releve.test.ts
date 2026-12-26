import { assertEquals } from "@std/assert";
import {
  CADENCE_EN_SECONDES,
  cadenceEnClair,
  depuisEnClair,
  dureeEnClair,
  jugerLaReleve,
  type PassageDeTache,
} from "./etat-de-la-releve.ts";

const T = (
  tache: string,
  iso: string,
  traites = 0,
  erreurs: string[] = [],
): PassageDeTache => ({
  tache,
  passeLe: new Date(iso),
  traites,
  erreurs,
});

Deno.test("UN CYCLE ENTIER NE SIGNALE RIEN", () => {
  const e = jugerLaReleve([
    T("messages", "2026-12-23T18:50:05Z"),
    T("clotures", "2026-12-23T18:50:06Z", 2),
    T("pensions", "2026-12-23T18:50:07Z"),
  ], new Date("2026-12-23T18:51:00Z"));

  assertEquals(e.taches.map((t) => t.verdict), ["a-jour", "a-jour", "a-jour"]);
  assertEquals(e.sArreteDevant, null);
  assertEquals(e.enErreur, []);
});

Deno.test("LE DÉCALAGE DIT DEVANT QUOI LE PASSAGE S'ARRÊTE", () => {
  /*  LES VRAIES LIGNES DU 23 DÉCEMBRE À 18H50. Le cycle s'arrête après
      `refus` ; `visages` et `staff` gardent la date du cycle précédent.

      Aucune de ces lignes ne porte d'erreur — c'est tout le problème,
      et c'est pour ça que la panne a coûté deux jours. Lues sans le
      décalage, elles disent « zéro erreur partout ».  */
  const e = jugerLaReleve([
    T("refus", "2026-12-23T18:50:07Z"),
    T("pensions", "2026-12-23T18:50:06Z"),
    T("marche", "2026-12-23T18:45:09Z"),
    T("visages", "2026-12-23T18:45:12Z"),
    T("staff", "2026-12-23T18:45:11Z"),
  ], new Date("2026-12-23T18:52:00Z"));

  /*  `marche` est la première manquante dans l'ordre du cycle — son
      dernier passage réussi est le plus ancien des trois — et c'est
      donc devant elle que ça a levé. La prendre la plus récente
      désignerait `visages`, c'est-à-dire la fin de la chaîne au lieu
      de sa cassure : c'est l'erreur que cet essai a refusée. */
  assertEquals(e.sArreteDevant, "marche");
  assertEquals(
    e.taches.filter((t) => t.verdict === "en-retard").map((t) => t.tache),
    ["visages", "staff", "marche"],
  );
  assertEquals(e.enErreur, []);
});

Deno.test("UNE ERREUR PRIME SUR UN RETARD", () => {
  /*  Une tâche qui a signalé quelque chose au dernier cycle est le
      point de départ de l'enquête, même si elle a aussi du retard :
      c'est elle qui porte le message, et le message est la réponse. */
  const e = jugerLaReleve([
    T("clotures", "2026-12-23T18:50:06Z"),
    T(
      "pensions",
      "2026-12-23T18:40:06Z",
      0,
      ["pension du sujet 1028 : « eclosion » n'est pas un geste que cette relève sait écrire"],
    ),
  ], new Date("2026-12-23T18:51:00Z"));

  assertEquals(
    e.taches.find((t) => t.tache === "pensions")?.verdict,
    "en-erreur",
  );
  assertEquals(e.enErreur, ["pensions"]);
  //  Elle n'est pas comptée comme le point d'arrêt : elle a tourné.
  assertEquals(e.sArreteDevant, null);
});

Deno.test("UNE RELÈVE ENTIÈREMENT ARRÊTÉE N'ACCUSE PERSONNE", () => {
  /*  LE PIÈGE QUE CE DESSIN ÉVITE. Si l'on jugeait le retard par
      rapport à l'horloge, un cron mort ferait virer les 23 tâches au
      rouge d'un coup, en désignant tout le monde, c'est-à-dire
      personne. Ici elles restent d'accord entre elles — le cycle était
      complet — et c'est `depuisEnSecondes` qui porte l'alerte.  */
  const e = jugerLaReleve([
    T("messages", "2026-12-23T12:05:05Z"),
    T("clotures", "2026-12-23T12:05:06Z"),
    T("visages", "2026-12-23T12:05:14Z"),
  ], new Date("2026-12-23T17:30:00Z"));

  assertEquals(e.taches.every((t) => t.verdict === "a-jour"), true);
  assertEquals(e.sArreteDevant, null);
  assertEquals(e.depuisEnSecondes, 19486);
  assertEquals(depuisEnClair(e.depuisEnSecondes), "il y a 5 h");
});

Deno.test("UNE RELÈVE QUI N'A JAMAIS RIEN ÉCRIT SE DIT", () => {
  const e = jugerLaReleve([], new Date("2026-12-24T10:00:00Z"));
  assertEquals(e.dernierPassage, null);
  assertEquals(e.depuisEnSecondes, null);
  assertEquals(e.taches, []);
  assertEquals(depuisEnClair(null), "jamais");
});

Deno.test("LE SEUIL SÉPARE UN CYCLE LENT D'UN CYCLE MANQUÉ", () => {
  /*  LES DEUX SEULES DISTANCES QUI EXISTENT, et le seuil tombe entre.

      Un cycle sain étale ses tâches sur une dizaine de secondes ; une
      tâche qui a manqué un passage est à cinq minutes, le pas du cron.
      Le premier ne doit pas crier, le second ne doit pas passer.  */
  const sain = jugerLaReleve([
    T("a", "2026-12-24T10:05:14Z"),
    T("b", "2026-12-24T10:05:05Z"),
  ], new Date("2026-12-24T10:05:30Z"));
  assertEquals(sain.taches.find((t) => t.tache === "b")?.verdict, "a-jour");
  assertEquals(sain.sArreteDevant, null);

  const manque = jugerLaReleve([
    T("a", "2026-12-24T10:10:07Z"),
    T("b", "2026-12-24T10:05:09Z"),
  ], new Date("2026-12-24T10:10:30Z"));
  assertEquals(manque.taches.find((t) => t.tache === "b")?.verdict, "en-retard");
  assertEquals(manque.sArreteDevant, "b");
});

Deno.test("LE TEMPS ÉCOULÉ SE DIT EN CLAIR", () => {
  assertEquals(depuisEnClair(0), "à l'instant");
  assertEquals(depuisEnClair(89), "à l'instant");
  assertEquals(depuisEnClair(180), "il y a 3 min");
  assertEquals(depuisEnClair(3600), "il y a 1 h");
  assertEquals(depuisEnClair(172800), "il y a 2 j");
});

Deno.test("LE MÉNAGE ET LES RP NE SONT PAS EN RETARD À LEUR RYTHME", () => {
  //  Les vraies lignes du 26 décembre : la relève virait au rouge,
  //  « le passage s'arrête devant menage », alors que tout tournait.
  const e = jugerLaReleve([
    T("messages", "2026-12-26T10:00:05Z"),
    T("staff", "2026-12-26T10:00:08Z"),
    T("rp", "2026-12-26T09:05:00Z", 7),
    T("menage", "2026-12-24T09:00:00Z"),
  ], new Date("2026-12-26T10:02:00Z"));
  assertEquals(e.sArreteDevant, null);
  assertEquals(e.taches.map((t) => t.verdict), ["a-jour", "a-jour", "a-jour", "a-jour"]);
  assertEquals(e.taches.find((t) => t.tache === "rp")?.cadenceEnSecondes, 3600);
  assertEquals(e.taches.find((t) => t.tache === "staff")?.cadenceEnSecondes, null);
});

Deno.test("AU-DELÀ DE SON RYTHME, une tâche périodique est en retard", () => {
  const e = jugerLaReleve([
    T("messages", "2026-12-26T10:00:05Z"),
    T("rp", "2026-12-26T08:50:00Z"),
    T("menage", "2026-12-18T09:00:00Z"),
  ], new Date("2026-12-26T10:02:00Z"));
  assertEquals(e.taches.filter((t) => t.verdict === "en-retard").map((t) => t.tache), [
    "rp",
    "menage",
  ]);
  assertEquals(e.sArreteDevant, "menage");
});

Deno.test("UNE DURÉE ET UN RYTHME SE DISENT SANS « IL Y A »", () => {
  assertEquals(dureeEnClair(30), "moins d'une minute");
  assertEquals(dureeEnClair(55 * 60), "55 min");
  assertEquals(dureeEnClair(3 * 3600), "3 h");
  assertEquals(dureeEnClair(2 * 86400), "2 j");
  assertEquals(cadenceEnClair(CADENCE_EN_SECONDES.rp), "toutes les heures");
  assertEquals(cadenceEnClair(CADENCE_EN_SECONDES.menage), "une fois par semaine");
  assertEquals(cadenceEnClair(86400), "une fois par jour");
  assertEquals(cadenceEnClair(1800), "toutes les 30 min");
});
