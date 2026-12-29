// ════════════════════════════════════════════════════════════════════
//  src/navigateur/evolutions.test.ts
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  aptesALObjet,
  formesEnClair,
  lireLesEvolutions,
  objetsATenirPourLEchange,
  pretsAEvoluer,
} from "./evolutions.ts";

//  LE DÉCOR SUIT LA FORME DU VRAI FICHIER, relevée dans
//  `data/evolutions.json` : les clés sont des chaînes, parce que c'est
//  du JSON, et `objetId` vaut `null` pour un objet hors catalogue.
const BRUT = {
  evolutions: {
    "1": [{ vers: 2, nom: "Herbizarre", par: "niveau", niveau: 16 }],
    "37": [{ vers: 38, nom: "Feunard", par: "objet", objetId: 9 }],
    //  ÉVOLI ET SES TROIS PREMIÈRES PIERRES : une espèce peut arriver
    //  à plusieurs formes, et le joueur choisit.
    "133": [
      { vers: 134, nom: "Aquali", par: "objet", objetId: 11 },
      { vers: 135, nom: "Voltali", par: "objet", objetId: 10 },
      { vers: 136, nom: "Pyroli", par: "objet", objetId: 9 },
      { vers: 196, nom: "Mentali", par: "bonheur" },
    ],
    //  TROIS FAÇONS QUI NE SE MONTRENT PAS.
    "61": [{ vers: 62, nom: "Tartard", par: "objet", objetId: null }],
    "79": [{ vers: 80, nom: "Flagadoss", par: "special" }],
    "233": [{ vers: 474, nom: "Motisma", par: "attaque" }],
    //  UN SEUIL ABSENT : la ligne existe, le niveau manque.
    "999": [{ vers: 1000, nom: "Sansseuil", par: "niveau" }],
  },
};

const CARTE = lireLesEvolutions(BRUT);

const bete = (especeId: number, niveau: number, obscur = false) => ({
  especeId,
  niveau,
  obscur,
  nom: `n${especeId}`,
});

Deno.test("LE FICHIER SE LIT, ET UNE FORME ABÎMÉE NE PLANTE PAS", () => {
  assertEquals(CARTE.get(1)?.length, 1);
  assertEquals(CARTE.get(133)?.length, 4);
  assertEquals(lireLesEvolutions(null).size, 0);
  assertEquals(lireLesEvolutions({ evolutions: "pas un objet" }).size, 0);
  //  UNE ENTRÉE SANS `vers` OU SANS `par` CONNU N'EST PAS UNE
  //  ÉVOLUTION : on l'écarte plutôt que d'en faire une ligne muette.
  assertEquals(
    lireLesEvolutions({
      evolutions: { "5": [{ nom: "X", par: "niveau" }, { vers: 6, par: "?" }] },
    })
      .size,
    0,
  );
});

Deno.test("PRÊT À ÉVOLUER : LE NIVEAU SEULEMENT, ET PAS UN DE MOINS", () => {
  assertEquals(pretsAEvoluer([bete(1, 15)], CARTE), []);
  const prets = pretsAEvoluer([bete(1, 16)], CARTE);
  assertEquals(prets.length, 1);
  assertEquals(prets[0].formes.map((f) => f.nom), ["Herbizarre"]);
  //  AU-DESSUS DU SEUIL AUSSI : un Bulbizarre de niveau 40 qui n'a
  //  jamais évolué reste prêt, et c'est le cas le plus courant.
  assertEquals(pretsAEvoluer([bete(1, 40)], CARTE).length, 1);
});

Deno.test("LES TROIS AUTRES FAÇONS NE SE MONTRENT PAS DANS LE TABLEAU DE BORD", () => {
  //  `objet`, `bonheur`, `attaque` et `special` ne sont pas des
  //  niveaux : annoncer « prêt » à quelqu'un dont le staff décidera
  //  autrement serait une promesse.
  assertEquals(pretsAEvoluer([bete(37, 100)], CARTE), []);
  assertEquals(pretsAEvoluer([bete(79, 100)], CARTE), []);
  assertEquals(pretsAEvoluer([bete(233, 100)], CARTE), []);
  //  Mentali est `bonheur` : Évoli n'est prêt par aucun niveau.
  assertEquals(pretsAEvoluer([bete(133, 100)], CARTE), []);
  //  ET UN SEUIL ABSENT N'EST PAS UN SEUIL DE ZÉRO.
  assertEquals(pretsAEvoluer([bete(999, 100)], CARTE), []);
});

Deno.test("UN POKÉMON OBSCUR N'ÉVOLUE PAS, ni par niveau ni par pierre", () => {
  //  Sa jauge est une conscience : c'est la purification qui
  //  l'attend, pas une forme de plus.
  assertEquals(pretsAEvoluer([bete(1, 40, true)], CARTE), []);
  assertEquals(aptesALObjet(9, [bete(37, 40, true)], CARTE), []);
});

Deno.test("APTES À LA PIERRE : L'OBJET DÉCIDE, PAS LE NIVEAU", () => {
  //  Une Pierre Feu transforme un Goupix de niveau 5 comme un Goupix
  //  de niveau 60 — c'est pour ça que la liste se lit dans le sac.
  const aptes = aptesALObjet(9, [bete(37, 5), bete(1, 60), bete(133, 5)], CARTE);
  assertEquals(aptes.map((a) => a.bete.especeId), [37, 133]);
  assertEquals(aptes[0].formes.map((f) => f.nom), ["Feunard"]);
  //  ÉVOLI N'A QU'UNE FORME POUR CETTE PIERRE-LÀ : on ne lui propose
  //  pas Aquali avec une Pierre Feu.
  assertEquals(aptes[1].formes.map((f) => f.nom), ["Pyroli"]);
});

Deno.test("UN OBJET HORS CATALOGUE NE TROUVE PERSONNE", () => {
  //  `objetId: null` dans le fichier : l'objet n'existe pas dans le
  //  sac, donc il n'y a rien à cliquer.
  assertEquals(aptesALObjet(0, [bete(61, 40)], CARTE), []);
  assertEquals(aptesALObjet(-1, [bete(61, 40)], CARTE), []);
  //  Et une pierre que personne ne sait utiliser rend une liste vide
  //  plutôt que rien du tout : c'est au module de dire « personne ».
  assertEquals(aptesALObjet(12, [bete(37, 40)], CARTE), []);
});

Deno.test("LES FORMES SE DISENT EN UNE PHRASE", () => {
  assertEquals(formesEnClair([]), "");
  assertEquals(formesEnClair(CARTE.get(1) ?? []), "Herbizarre");
  assertEquals(
    formesEnClair(CARTE.get(133) ?? []),
    "Aquali, Voltali, Pyroli ou Mentali",
  );
});

import { conditionEnClair, lireLesChemins, manqueEnClair } from "./evolutions.ts";

Deno.test("LES CHEMINS DE LA BASE se lisent, et une ligne bancale disparaît seule (0189)", () => {
  const lu = lireLesChemins({
    empeche: null,
    chemins: [
      { vers: 26, nom: "Raichu", par: "objet", objet: "Pierre Foudre", manque: "OBJET" },
      { vers: 0, par: "niveau" },
      { vers: 3, nom: "Florizarre", par: "niveau", niveau: 32, manque: null },
      { vers: 9, par: "inconnu" },
    ],
  });
  assertEquals(lu.chemins.map((c) => c.vers), [26, 3]);
  assertEquals(lu.chemins[1].manque, null);
  assertEquals(lireLesChemins(null), { empeche: null, objetTenu: null, chemins: [] });
});

Deno.test("CE QU'IL FAUT, ET CE QUI MANQUE, en mots", () => {
  const base = {
    vers: 1,
    nom: "X",
    niveau: null,
    objet: null,
    attaque: null,
    attaqueDeType: null,
    moment: null,
    sexe: null,
    avecEspeceNom: null,
    avecType: null,
    formeNom: null,
    nature: null,
    manque: null,
  } as const;
  assertEquals(conditionEnClair({ ...base, par: "niveau", niveau: 16 }), "Au niveau 16.");
  assertEquals(
    conditionEnClair({ ...base, par: "niveau", niveau: 25, moment: "nuit" }),
    "Au niveau 25 la nuit (de 20 h à 6 h).",
  );
  assertEquals(
    conditionEnClair({ ...base, par: "bonheur" }),
    "Cinq étoiles de bonheur, puis un niveau de plus.",
  );
  assertEquals(
    conditionEnClair({ ...base, par: "echange", objet: "Peau Métal" }),
    "En changeant de dresseur au marché, en tenant Peau Métal.",
  );
  assertEquals(manqueEnClair("NIVEAU_DE_PLUS"), "Il lui faut encore un niveau.");
  assertEquals(manqueEnClair("ZUT"), "Pas encore (ZUT).");
});

Deno.test("LE SEXE ET LE COMPAGNON se disent en mots (0198)", () => {
  const base = {
    vers: 1,
    nom: "X",
    niveau: null,
    objet: null,
    attaque: null,
    attaqueDeType: null,
    moment: null,
    sexe: null,
    avecEspeceNom: null,
    avecType: null,
    formeNom: null,
    nature: null,
    manque: null,
  } as const;
  assertEquals(
    conditionEnClair({ ...base, par: "niveau", niveau: 20, sexe: "f" }),
    "Une femelle, au niveau 20.",
  );
  assertEquals(
    conditionEnClair({ ...base, par: "objet", objet: "Pierre Aube", sexe: "m" }),
    "Un mâle, avec Pierre Aube, pris dans ton sac.",
  );
  assertEquals(
    conditionEnClair({ ...base, par: "niveau", avecEspeceNom: "Rémoraid" }),
    "Avec un Rémoraid dans tes boîtes.",
  );
  assertEquals(
    conditionEnClair({ ...base, par: "niveau", niveau: 32, avecType: "Ténèbres" }),
    "Au niveau 32, avec un Pokémon de type Ténèbres dans tes boîtes.",
  );
  assertEquals(manqueEnClair("SEXE"), "Cette forme est pour l'autre sexe.");
});

Deno.test("L'OBJET TENU se lit, et un id bancal n'est rien (0198)", () => {
  assertEquals(
    lireLesChemins({ objetTenu: 990100, objetTenuNom: "Peau Métal", chemins: [] }).objetTenu,
    { id: 990100, nom: "Peau Métal" },
  );
  assertEquals(lireLesChemins({ objetTenu: "990100", chemins: [] }).objetTenu, null);
  assertEquals(
    lireLesChemins({ chemins: [{ vers: 4, par: "niveau", sexe: "x", avecType: "Feu" }] })
      .chemins[0].sexe,
    null,
  );
});

Deno.test("UN CHEMIN RÉSERVÉ À UN SEXE ne s'annonce pas à l'autre (0198)", () => {
  const carte = lireLesEvolutions({
    evolutions: {
      "412": [
        { vers: 413, nom: "Cheniselle", par: "niveau", niveau: 20, sexe: "f" },
        { vers: 414, nom: "Papilord", par: "niveau", niveau: 20, sexe: "m" },
      ],
      "281": [{ vers: 475, nom: "Gallame", par: "objet", objetId: 990089, sexe: "m" }],
      "674": [{
        vers: 675,
        nom: "Pandarbare",
        par: "niveau",
        niveau: 32,
        avecType: "Ténèbres",
      }],
    },
  });
  const f = { especeId: 412, niveau: 20, sexe: "f" };
  assertEquals(pretsAEvoluer([f], carte)[0].formes.map((e) => e.nom), ["Cheniselle"]);
  assertEquals(aptesALObjet(990089, [{ especeId: 281, niveau: 5, sexe: "f" }], carte), []);
  assertEquals(
    aptesALObjet(990089, [{ especeId: 281, niveau: 5, sexe: "m" }], carte).length,
    1,
  );
  assertEquals(pretsAEvoluer([{ especeId: 674, niveau: 40, sexe: "m" }], carte), []);
});

Deno.test("CE QU'IL GAGNERAIT À TENIR : l'utile, dans le sac, pas déjà tenu (0198)", () => {
  const carte = lireLesEvolutions({
    evolutions: {
      "95": [{ vers: 208, nom: "Steelix", par: "echange", objetId: 990100 }],
      "64": [{ vers: 65, nom: "Alakazam", par: "echange" }],
    },
  });
  const onix = { especeId: 95, niveau: 30 };
  const sac = [{ objetId: 990100, quantite: 1 }, { objetId: 990020, quantite: 3 }];
  assertEquals(objetsATenirPourLEchange(onix, carte, sac, null), [990100]);
  assertEquals(objetsATenirPourLEchange(onix, carte, sac, 990100), []);
  assertEquals(
    objetsATenirPourLEchange(onix, carte, [{ objetId: 990100, quantite: 0 }], null),
    [],
  );
  assertEquals(objetsATenirPourLEchange({ especeId: 64, niveau: 30 }, carte, sac, null), []);
  assertEquals(objetsATenirPourLEchange({ ...onix, obscur: true }, carte, sac, null), []);
});

Deno.test("LA CAPE, LA NATURE ET L'OBJET TENU se disent en mots (0200)", () => {
  const base = {
    vers: 1,
    nom: "X",
    niveau: null,
    objet: null,
    attaque: null,
    attaqueDeType: null,
    moment: null,
    sexe: null,
    avecEspeceNom: null,
    avecType: null,
    formeNom: null,
    nature: null,
    manque: null,
  } as const;
  assertEquals(
    conditionEnClair({ ...base, par: "niveau", niveau: 20, sexe: "f", formeNom: "Cape Sable" }),
    "Une femelle, en Cape Sable, au niveau 20.",
  );
  assertEquals(
    conditionEnClair({ ...base, par: "niveau", niveau: 25, objet: "Emblème du Général" }),
    "Au niveau 25, en tenant Emblème du Général.",
  );
  assertEquals(
    conditionEnClair({ ...base, par: "niveau", niveau: 30, nature: "grave" }).startsWith(
      "D'une nature « Grave » (Solo,",
    ),
    true,
  );
  assertEquals(
    manqueEnClair("OBJET_TENU"),
    "Il doit tenir l'objet : donne-le-lui depuis sa fiche.",
  );
});
