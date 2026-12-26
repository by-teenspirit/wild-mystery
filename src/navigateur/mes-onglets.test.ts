import { assertEquals } from "@std/assert";
import {
  appliquerLeRaccourci,
  arriveeDeLaListe,
  deplacerLOnglet,
  miseDeLaListe,
  nomDeLOnglet,
  ongletsDeLaMise,
  ongletsDepuis,
  ongletsOuvrables,
  placerLOnglet,
  placesDeLaPartie,
  raccourciDeLaListe,
  renommerLOnglet,
} from "./mes-onglets.ts";

const places = (l: { partie: string; place: string }[]) =>
  l.map((o) => `${o.partie}:${o.place}`).join(" ");

Deno.test("les trois mises en page d'avant sont trois cas du réglage", () => {
  assertEquals(
    places(ongletsDeLaMise("identite-onglets")),
    "identite:visible liens:onglet rp:onglet journal:onglet",
  );
  assertEquals(
    places(ongletsDeLaMise("onglets")),
    "identite:onglet liens:onglet rp:onglet journal:onglet",
  );
  assertEquals(
    places(ongletsDeLaMise("suite")),
    "identite:visible liens:visible rp:visible journal:visible",
  );
  for (const m of ["identite-onglets", "onglets", "suite"] as const) {
    assertEquals(raccourciDeLaListe(ongletsDeLaMise(m)), m);
    assertEquals(miseDeLaListe(ongletsDeLaMise(m)), m);
  }
});

Deno.test("une liste lue en base : les quatre parties, chacune une fois, ou rien", () => {
  const bonne = [
    { partie: "journal", nom: "Carnet de route", place: "onglet" },
    { partie: "identite", place: "visible" },
    { partie: "liens", nom: "", place: "onglet" },
    { partie: "rp", nom: "", place: "visible" },
  ];
  assertEquals(ongletsDepuis(bonne)?.map((o) => o.partie), [
    "journal",
    "identite",
    "liens",
    "rp",
  ]);
  assertEquals(ongletsDepuis(bonne)?.[1].nom, "");
  assertEquals(ongletsDepuis(null), null);
  assertEquals(ongletsDepuis(bonne.slice(0, 3)), null);
  assertEquals(ongletsDepuis([...bonne.slice(0, 3), bonne[0]]), null);
  assertEquals(ongletsDepuis([...bonne.slice(0, 3), "rp"]), null);
  assertEquals(ongletsDepuis([...bonne.slice(0, 3), { partie: "rp", place: "cache" }]), null);
  assertEquals(
    ongletsDepuis([...bonne.slice(0, 3), {
      partie: "rp",
      nom: "x".repeat(31),
      place: "onglet",
    }]),
    null,
  );
  assertEquals(
    ongletsDepuis([...bonne.slice(0, 3), { partie: "rp", nom: 4, place: "onglet" }]),
    null,
  );
});

Deno.test("renommer, ranger, placer, et les raccourcis gardent l'ordre et les noms", () => {
  let l = ongletsDeLaMise("identite-onglets");
  l = renommerLOnglet(l, "liens", "   Ses   liens  ");
  assertEquals(nomDeLOnglet(l[1]), "Ses liens");
  assertEquals(nomDeLOnglet(l[2]), "RP");
  assertEquals(renommerLOnglet(l, "rp", "x".repeat(50))[2].nom.length, 30);
  l = deplacerLOnglet(l, 3, -1);
  assertEquals(l.map((o) => o.partie), ["identite", "liens", "journal", "rp"]);
  assertEquals(deplacerLOnglet(l, 0, -1).map((o) => o.partie), l.map((o) => o.partie));
  assertEquals(deplacerLOnglet(l, 3, 1).map((o) => o.partie), l.map((o) => o.partie));
  l = placerLOnglet(l, "rp", "visible");
  assertEquals(raccourciDeLaListe(l), null);
  assertEquals(miseDeLaListe(l), "identite-onglets");
  const tout = appliquerLeRaccourci(l, "onglets");
  assertEquals(tout.map((o) => o.partie), ["identite", "liens", "journal", "rp"]);
  assertEquals(nomDeLOnglet(tout[1]), "Ses liens");
  assertEquals(raccourciDeLaListe(tout), "onglets");
});

Deno.test("l'onglet d'arrivée : un ouvrable, sinon le premier ; moins de deux, aucun", () => {
  const l = placerLOnglet(ongletsDeLaMise("identite-onglets"), "rp", "visible");
  assertEquals(ongletsOuvrables(l), ["liens", "journal"]);
  assertEquals(arriveeDeLaListe(l, "journal"), "journal");
  assertEquals(arriveeDeLaListe(l, "rp"), "liens");
  const seul = placerLOnglet(l, "journal", "visible");
  assertEquals(ongletsOuvrables(seul), []);
  assertEquals(arriveeDeLaListe(seul, "liens"), null);
  assertEquals(miseDeLaListe(seul), "suite");
});

Deno.test("le journal peut suivre l'identité ; aucune autre partie", () => {
  const l = placerLOnglet(ongletsDeLaMise("onglets"), "journal", "identite");
  assertEquals(l.find((o) => o.partie === "journal")?.place, "identite");
  assertEquals(placerLOnglet(l, "liens", "identite"), l);
  assertEquals(placesDeLaPartie("journal"), ["onglet", "visible", "identite"]);
  assertEquals(placesDeLaPartie("rp"), ["onglet", "visible"]);
  assertEquals(miseDeLaListe(l), "onglets");
  assertEquals(ongletsOuvrables(l), ["identite", "liens", "rp"]);
  assertEquals(
    ongletsDepuis([
      { partie: "identite", place: "onglet" },
      { partie: "liens", place: "identite" },
      { partie: "rp", place: "onglet" },
      { partie: "journal", place: "onglet" },
    ]),
    null,
  );
  assertEquals(
    ongletsDepuis(l)?.find((o) => o.partie === "journal")?.place,
    "identite",
  );
});
