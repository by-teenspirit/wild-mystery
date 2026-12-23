import { assertEquals } from "@std/assert";
import {
  chercheQuelqueChose,
  correspond,
  niveauLu,
  ORDRES_DE_TRI,
  origineDite,
  placesTriees,
  RECHERCHE_VIDE,
} from "./boites.ts";

Deno.test("chaque origine a son mot et sa date", () => {
  assertEquals(origineDite("capture"), { mot: "Capturé", date: "Attrapé le" });
  assertEquals(origineDite("oeuf").date, "Éclos le");
  assertEquals(origineDite("miracle"), { mot: "Reçu à l'échange miracle", date: "Reçu le" });
  assertEquals(origineDite("fossile").date, "Ressuscité le");
  assertEquals(origineDite("starter").mot, "Son starter");
  assertEquals(origineDite("ancienne_equipe").date, "Retrouvé le");
  assertEquals(origineDite("autre").date, "Obtenu le");
});

Deno.test("une origine absente ou inconnue n'affirme rien", () => {
  assertEquals(origineDite(undefined), { mot: null, date: "Obtenu le" });
  assertEquals(origineDite(null), { mot: null, date: "Obtenu le" });
  assertEquals(origineDite("vole"), { mot: null, date: "Obtenu le" });
  assertEquals(origineDite("toString"), { mot: null, date: "Obtenu le" });
});

const ZORRO = { surnom: "Zorro", niveau: 12 };
const SANS_SURNOM = { surnom: null, niveau: 30 };

Deno.test("une recherche vide ne cherche rien et garde tout", () => {
  assertEquals(chercheQuelqueChose(RECHERCHE_VIDE), false);
  assertEquals(chercheQuelqueChose({ ...RECHERCHE_VIDE, texte: "   " }), false);
  assertEquals(correspond(ZORRO, "Zédune", ["sol"], RECHERCHE_VIDE), true);
});

Deno.test("le texte cherche dans le surnom et dans l'espèce, sans accents", () => {
  const c = (texte: string) => ({ ...RECHERCHE_VIDE, texte });
  assertEquals(correspond(ZORRO, "Zédune", ["sol"], c("zor")), true);
  assertEquals(correspond(ZORRO, "Zédune", ["sol"], c("zedu")), true);
  assertEquals(correspond(SANS_SURNOM, "Évoli", ["normal"], c("evo")), true);
  assertEquals(correspond(SANS_SURNOM, "Évoli", ["normal"], c("pika")), false);
});

Deno.test("le type et les bornes de niveau filtrent", () => {
  assertEquals(
    correspond(ZORRO, "Zédune", ["sol", "roche"], { ...RECHERCHE_VIDE, type: "roche" }),
    true,
  );
  assertEquals(correspond(ZORRO, "Zédune", ["sol"], { ...RECHERCHE_VIDE, type: "eau" }), false);
  assertEquals(correspond(ZORRO, "Zédune", [], { ...RECHERCHE_VIDE, niveauMin: 12 }), true);
  assertEquals(correspond(ZORRO, "Zédune", [], { ...RECHERCHE_VIDE, niveauMin: 13 }), false);
  assertEquals(correspond(ZORRO, "Zédune", [], { ...RECHERCHE_VIDE, niveauMax: 11 }), false);
  assertEquals(chercheQuelqueChose({ ...RECHERCHE_VIDE, niveauMax: 20 }), true);
});

Deno.test("un niveau tapé n'est lu qu'entre 1 et 100", () => {
  assertEquals(niveauLu("25"), 25);
  assertEquals(niveauLu(" 7 "), 7);
  assertEquals(niveauLu(""), null);
  assertEquals(niveauLu("0"), null);
  assertEquals(niveauLu("101"), null);
  assertEquals(niveauLu("2.5"), null);
  assertEquals(niveauLu("douze"), null);
});

Deno.test("les ordres de tri sont ceux que la base accepte", () => {
  assertEquals(ORDRES_DE_TRI.map((o) => o.cle), ["pokedex", "nom", "niveau", "type", "date"]);
});

Deno.test("les places triées se lisent, ou rien quand la réponse est douteuse", () => {
  assertEquals(placesTriees({ places: [{ id: "a", boite: 2, place: 1 }] }), [
    { id: "a", boite: 2, place: 1 },
  ]);
  assertEquals(placesTriees({ places: [] }), []);
  assertEquals(placesTriees({}), null);
  assertEquals(placesTriees(null), null);
  assertEquals(placesTriees({ places: [{ id: "a", boite: "2", place: 1 }] }), null);
});
