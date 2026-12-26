import { assertEquals } from "@std/assert";
import { ficheVide } from "./fiche.ts";
import {
  CHAMPS_DE_LA_PRESENTATION,
  champsAEcrire,
  enTexte,
  repriseDeLaPresentation,
  titreDuMoment,
} from "./presentation-vers-fiche.ts";

Deno.test("LES NEUF CHAMPS DE LA PRÉSENTATION, DANS L'ORDRE DU FORMULAIRE", () => {
  //  « surnom, pronoms, date de naissance (âge), ville & région d'origine,
  //  orientation sexuelle, statut civil, métier, allégeance, traits de
  //  caractère » — 26 décembre.
  assertEquals(
    CHAMPS_DE_LA_PRESENTATION.map((c) => c.nom),
    [
      "Surnom",
      "Pronoms",
      "Âge",
      "Ville et région d'origine",
      "Orientation sexuelle",
      "Statut civil",
      "Métier",
      "Allégeance",
      "Traits de caractère",
    ],
  );
});

Deno.test("UNE VALEUR DE PRÉSENTATION REDEVIENT DU TEXTE", () => {
  assertEquals(
    enTexte("<b>Têtu</b>, loyal<br>et&nbsp;drôle &amp; vif"),
    "Têtu, loyal\net drôle & vif",
  );
  assertEquals(enTexte("  "), "");
});

Deno.test("UN MOMENT SANS TITRE PREND SA PREMIÈRE PHRASE", () => {
  assertEquals(titreDuMoment("Il quitte le lac. Personne ne le retient."), "Il quitte le lac.");
  assertEquals(titreDuMoment(""), "Un moment");
  assertEquals(titreDuMoment("a".repeat(80)).length, 60);
});

Deno.test("LA REPRISE : CHAMPS, TW, FACECLAIM, ET L'HISTOIRE EN TEXTE OU EN MOMENTS", () => {
  const f = {
    ...ficheVide(),
    tw: "noyade",
    identite: { surnom: "Jak", naissance: "24 ans", "h-ville": "Port-Amarée" },
    joueur: { "j-avatar": "Paul Mescal" },
    histoire: {
      mode: "chronologie" as const,
      moments: [
        {
          date: "Été 2019",
          texte: "La crue. Tout part.",
          image: "https://img.test/c.png",
          credit: "",
        },
        { date: "", texte: "", image: "", credit: "" },
      ],
    },
  };
  const r = repriseDeLaPresentation(f);
  assertEquals(r.champs.find((c) => c.champ === "Surnom")?.valeur, "Jak");
  assertEquals(r.champs.find((c) => c.champ === "Âge")?.valeur, "24 ans");
  assertEquals(r.champs.some((c) => c.valeur === "Port-Amarée"), false);
  assertEquals(r.tw, "noyade");
  assertEquals(r.faceclaim, "Paul Mescal");
  assertEquals(r.texte, "");
  assertEquals(r.moments, [{
    epoque: "Été 2019",
    titre: "La crue.",
    texte: "La crue. Tout part.",
    image: "https://img.test/c.png",
  }]);
  const pave = repriseDeLaPresentation({
    ...f,
    histoire: { mode: "pave", texte: "<i>Il</i> part." },
  });
  assertEquals(pave.texte, "Il part.");
  assertEquals(pave.moments, []);
});

Deno.test("RIEN N'EST ÉCRASÉ : ON AJOUTE CE QUI MANQUE, ON REMPLIT CE QUI EST VIDE", () => {
  const plan = champsAEcrire(
    [{ champ: "âge", valeur: "" }, { champ: "Métier", valeur: "Garde-pêche" }],
    [
      { champ: "Âge", valeur: "24 ans" },
      { champ: "Métier", valeur: "Pêcheur" },
      { champ: "Surnom", valeur: "Jak" },
      { champ: "Pronoms", valeur: "" },
    ],
  );
  assertEquals(plan.remplis, [{ champ: "âge", valeur: "24 ans" }]);
  assertEquals(plan.nouveaux, [
    { champ: "Surnom", valeur: "Jak", affiche: true },
    { champ: "Pronoms", valeur: "", affiche: false },
  ]);
});
