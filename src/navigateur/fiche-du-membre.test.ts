import { assertEquals } from "@std/assert";
import {
  avecLeMotif,
  avecLeRecent,
  changementDeGroupeEnClair,
  chiffresDe,
  dejaDansLeSac,
  estUnRetrait,
  ficheDepuis,
  type GesteNote,
  groupeEnClair,
  GROUPES_DANS_L_ORDRE,
  motifsDepuis,
  phraseDuGeste,
  recentsDepuis,
  sousLeGeste,
  voletDepuis,
} from "./fiche-du-membre.ts";

const BRUT = {
  forumUserId: 7,
  groupe: "serieux",
  palier: 2,
  pokedollars: 12500,
  carte: 312,
  joueuse: "Mina",
  autres: [{ forumUserId: 9, pseudo: "Double" }, { forumUserId: 0, pseudo: "x" }],
  badges: 3,
  medailles: 12,
  medaillesEnTout: 110,
  attrapes: 14,
  enBoite: 5,
  rpEnCours: 2,
  equipe: [{ especeId: 25, nom: "Pikachu", surnom: "", niveau: 12, chromatique: true }],
  sac: [{ slug: "poke-ball", nom: "Poké Ball", quantite: 4 }, { nom: "Vide", quantite: 0 }],
  historique: [{
    le: "2026-12-24T10:00:00+00:00",
    par: "staff:Ekko",
    quoi: "argent",
    motif: "Noël",
    detail: { pokedollars: 1500 },
  }],
};

const geste = (quoi: string, detail: Record<string, unknown>): GesteNote => ({
  le: "2026-12-24T10:00:00+00:00",
  par: "Ekko",
  quoi,
  motif: null,
  detail,
});

Deno.test("la fiche se lit, et ce qui est vide disparaît", () => {
  const f = ficheDepuis(BRUT)!;
  assertEquals(f.autres.length, 1);
  assertEquals(f.sac.map((o) => o.nom), ["Poké Ball"]);
  assertEquals(f.equipe[0].surnom, null);
  assertEquals(chiffresDe(f)[0], { nom: "Pokédollars", valeur: "12\u202f500" });
  assertEquals(chiffresDe(f)[1].valeur, "3 / 11");
  assertEquals(sousLeGeste(f.historique[0]), "24/12/2026 · par Ekko · Noël");
});

Deno.test("une réponse illisible n'est pas une fiche", () => {
  assertEquals(ficheDepuis(null), null);
  assertEquals(ficheDepuis({ palier: 1 }), null);
  const nue = ficheDepuis({ forumUserId: 4, palier: 1 })!;
  assertEquals([nue.equipe, nue.sac, nue.carte, nue.groupe], [[], [], null, null]);
  assertEquals(groupeEnClair(nue.groupe), "Sans groupe");
});

Deno.test("chaque geste du registre a sa phrase", () => {
  const dits = [
    geste("argent", { pokedollars: 500 }),
    geste("retrait", { pokedollars: 200 }),
    geste("objet", { nom: "Poké Ball", quantite: 3 }),
    geste("pokemon", { nom: "Pikachu", niveau: 12, chromatique: true }),
    geste("badge", { arene: "Arène Feu" }),
    geste("badge_retire", { arene: "Colosseum de Rhode" }),
    geste("palier", { avant: 1, apres: 2 }),
    geste("medaille", { nom: "Infatigable" }),
    geste("medaille_retiree", { nom: "Infatigable" }),
  ];
  assertEquals(dits.map(phraseDuGeste), [
    "500 Pokédollars offerts",
    "200 Pokédollars retirés",
    "3 × Poké Ball",
    "Pikachu niveau 12, chromatique",
    "Badge de l'Arène Feu accordé",
    "Badge du Colosseum de Rhode retiré",
    "Palier 1 → 2",
    "Médaille « Infatigable » décernée",
    "Médaille « Infatigable » retirée",
  ]);
  assertEquals(dits.filter(estUnRetrait).map((g) => g.quoi), [
    "retrait",
    "badge_retire",
    "medaille_retiree",
  ]);
});

Deno.test("on dit ce qu'il a déjà dans son sac", () => {
  const f = ficheDepuis(BRUT);
  assertEquals(dejaDansLeSac(f, "Poké Ball"), "Déjà 4 dans son sac.");
  assertEquals(dejaDansLeSac(f, "Potion"), "Pas encore dans son sac.");
  assertEquals(dejaDansLeSac(null, "Potion"), "");
});

Deno.test("les récents et les motifs : sans doublon, bornés, et un stockage abîmé ne casse rien", () => {
  let l = recentsDepuis("pas du json");
  for (const n of [1, 2, 3, 4, 5, 6, 7, 2]) {
    l = avecLeRecent(l, { forumUserId: n, pseudo: `M${n}` });
  }
  assertEquals(l.map((m) => m.forumUserId), [2, 7, 6, 5, 4, 3]);
  assertEquals(recentsDepuis(JSON.stringify(l)), l);
  assertEquals(avecLeMotif(["Noël", "lot"], " lot "), ["lot", "Noël"]);
  assertEquals(motifsDepuis('{"a":1}'), []);
  assertEquals(voletDepuis("historique"), "historique");
  assertEquals(voletDepuis("ailleurs"), "donner");
});

Deno.test("UN CHANGEMENT DE GROUPE SE DIT, et rappelle Forumactif", () => {
  const dit = changementDeGroupeEnClair({
    pseudo: "Ozias",
    avant: "doux",
    apres: "serieux",
    change: true,
  });
  assertEquals(dit?.startsWith("Ozias passe de Doux à Sérieux"), true);
  assertEquals(dit?.includes("Forumactif"), true);
  assertEquals(
    changementDeGroupeEnClair({
      pseudo: "Ozias",
      avant: "brave",
      apres: "brave",
      change: false,
    }),
    "Ozias est déjà Brave. Rien n'a changé.",
  );
  assertEquals(changementDeGroupeEnClair({ pseudo: "Ozias" }), null);
  assertEquals(changementDeGroupeEnClair(null), null);
  assertEquals(GROUPES_DANS_L_ORDRE.map((g) => g.cle), [
    "hardi",
    "serieux",
    "malin",
    "doux",
    "brave",
    "jovial",
  ]);
});
