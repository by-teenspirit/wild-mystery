import { assert, assertEquals } from "@std/assert";
import {
  groupeAccueillant,
  heureDite,
  initiales,
  type LigneDeVie,
  lignesDeVie,
  paysage,
  phraseDeVie,
  quandDit,
  type Quoi,
  resteDit,
  vieDuJour,
} from "./vie.ts";

//  Les heures sont LOCALES : le jour est celui de la personne qui lit.
const MAINTENANT = new Date(2026, 11, 24, 17, 0);
const le = (jour: number, h: number, m = 0) => new Date(2026, 11, jour, h, m).toISOString();
const brute = (quoi: string, quand: string, plus = {}) => ({
  quoi,
  pseudo: "Anna",
  quand,
  ...plus,
});
const reponse = (...lignes: unknown[]) => ({ lignes });
const ligne = (quoi: string, plus = {}): LigneDeVie =>
  lignesDeVie(reponse(brute(quoi, le(24, 9), plus)))[0];

Deno.test("une réponse qui n'en est pas une rend vide", () => {
  for (const r of [null, undefined, [], {}, { lignes: "non" }]) {
    assertEquals(lignesDeVie(r), []);
  }
});

Deno.test("UNE MAUVAISE LIGNE N'EMPORTE PAS LES BONNES", () => {
  const lues = lignesDeVie(reponse(
    null,
    brute("inconnu", le(24, 9)),
    brute("toString", le(24, 9)),
    { quoi: "achat", pseudo: " ", quand: le(24, 9) },
    { quoi: "achat", pseudo: "Anna", quand: "jamais" },
    brute("achat", le(24, 9)),
  ));
  assertEquals(lues.length, 1);
});

Deno.test("L'AVATAR EST GARDÉ S'IL EST SÛR, ET LES INITIALES PRENNENT LE RELAIS", () => {
  assertEquals(
    ligne("achat", { avatar: "https://i.postimg.cc/a.png" }).avatar,
    "https://i.postimg.cc/a.png",
  );
  assertEquals(ligne("achat", { avatar: "javascript:alert(1)" }).avatar, null);
  assertEquals(ligne("achat").avatar, null);
  assertEquals(initiales("Jake Dalziel"), "JD");
  assertEquals(initiales("Erin"), "ER");
});

Deno.test("CHAQUE ACTIVITÉ A UNE PHRASE, AVEC ET SANS SON DÉTAIL", () => {
  const toutes: Quoi[] = [
    "bienvenue",
    "capture",
    "eclosion",
    "fossile",
    "achat",
    "marche_echange",
    "marche_vente",
    "marche_don",
    "marche_conclu",
    "miracle",
    "refuge",
    "rp_libre",
    "rp_demande",
    "badge",
    "evolution",
    "palier",
    "medaille",
  ];
  for (const q of toutes) {
    const plein = { espece: "Absol", nombre: 3, lieu: "Phenacit", detail: "doux", sujetId: 5 };
    for (const plus of [{}, plein]) {
      const p = phraseDeVie(ligne(q, plus));
      assert(p.dit.length > 5 && !/undefined|null|NaN/.test(p.dit), `${q} : ${p.dit}`);
    }
  }
});

Deno.test("les phrases qu'elle a demandées", () => {
  assertEquals(
    phraseDeVie(ligne("achat", { nombre: 3 })).dit,
    "a emporté 3 objets du comptoir.",
  );
  assertEquals(
    phraseDeVie(ligne("achat", { nombre: 1 })).dit,
    "a emporté un objet du comptoir.",
  );
  assertEquals(
    phraseDeVie(ligne("bienvenue", { detail: "doux", compte: 9 })),
    {
      dit: "rejoint la région, chez les Doux.",
      lien: { mot: "Lire sa fiche", adresse: "/u9" },
      geste: "Lire sa fiche",
    },
  );
  assertEquals(
    phraseDeVie(
      ligne("capture", { espece: "Absol", chromatique: true, lieu: "Monts", sujetId: 7 }),
    ),
    {
      dit: "a capturé Absol chromatique :",
      lien: { mot: "Monts", adresse: "/t7-" },
      geste: "Lire la scène",
    },
  );
});

Deno.test("les deux jours se séparent à minuit, et le reste n'y est pas", () => {
  const v = vieDuJour(
    reponse(
      brute("achat", le(24, 16, 40)),
      brute("achat", le(24, 0, 0)),
      brute("achat", le(23, 23, 59)),
      brute("achat", le(22, 23, 59)),
    ),
    MAINTENANT,
  )!;
  assertEquals([v.aujourdhui.length, v.hier.length, v.ouvre], [2, 1, "aujourdhui"]);
  assertEquals(resteDit(v), "Et une autre activité aujourd'hui.");
});

Deno.test("UN JOUR CALME N'EST PAS UN MENSONGE : on ouvre hier, ou la dernière avec sa date", () => {
  const hier = vieDuJour(reponse(brute("achat", le(23, 9))), MAINTENANT)!;
  assertEquals(hier.ouvre, "hier");
  const vieux = vieDuJour(reponse(brute("achat", le(8, 9, 5))), MAINTENANT)!;
  assertEquals(vieux.ouvre, null);
  assertEquals(quandDit(vieux.derniere.quand, MAINTENANT), "Le 8 décembre à 9 h 05");
  assertEquals(resteDit(vieux), "");
  assertEquals(vieDuJour(reponse(), MAINTENANT), null);
});

Deno.test("LA PHOTO EST CELLE DU LIEU, sinon celle de l'activité", () => {
  assertEquals(paysage(ligne("capture", { lieu: "Fleuve Paisible" })), "fleuve-paisible");
  assertEquals(paysage(ligne("rp_libre", { lieu: "Île Ténèbra, la jetée" })), "ile-tenebra");
  assertEquals(paysage(ligne("rp_libre", { lieu: "Océan Mystérieux" })), "ocean-mysterieux");
  assertEquals(paysage(ligne("rp_libre", { lieu: "Chez ma tante" })), "fleuve-paisible");
  assertEquals(paysage(ligne("eclosion")), "lande-broussailleuse");
});

Deno.test("le groupe accueille, et lui seul", () => {
  assertEquals(groupeAccueillant(ligne("bienvenue", { detail: "doux" })), "doux");
  assertEquals(groupeAccueillant(ligne("bienvenue", { detail: "toString" })), null);
  assertEquals(groupeAccueillant(ligne("badge", { detail: "doux" })), null);
});

Deno.test("l'heure se dit à la française", () => {
  assertEquals(heureDite(new Date(2026, 11, 24, 9, 5)), "9 h 05");
});

Deno.test("LES FÉLICITATIONS : un badge, un palier, une médaille (0188)", () => {
  assertEquals(
    phraseDeVie(ligne("badge", { detail: "Arène Feu", compte: 4 })).dit,
    "décroche le badge de l'Arène Feu. Félicitations !",
  );
  assertEquals(
    phraseDeVie(ligne("badge", { detail: "Colosseum de Rhode" })).dit,
    "décroche le badge du Colosseum de Rhode. Félicitations !",
  );
  assertEquals(
    phraseDeVie(ligne("palier", { nombre: 2 })).dit,
    "passe au palier 2. Félicitations !",
  );
  assertEquals(
    phraseDeVie(ligne("medaille", { detail: "Premiers mots" })).dit,
    "remporte la médaille « Premiers mots ». Félicitations !",
  );
  assertEquals(phraseDeVie(ligne("palier", { compte: 4 })).lien, {
    mot: "Sa carte",
    adresse: "/u4",
  });
});
