import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import {
  IDENTITE,
  lirePreLien,
  type Personne,
  personneVide,
  type PreLien,
  preLienVide,
  publier,
  ressembleAUnPreLien,
} from "./pre-lien.ts";

//  ── CE QU'ON MESURE, ET POURQUOI ────────────────────────────────────
//
//  « Pouvoir avoir un formulaire et l'éditer comme on veut. » Éditer
//  veut dire ROUVRIR, et rouvrir veut dire relire le message publié.
//  Toute cette suite tourne autour d'une seule propriété :
//
//      lirePreLien(publier(p)) === p
//
//  Un champ ajouté sans le faire traverser la casse, et c'est voulu.

function unLien(n: number): Personne {
  return {
    image: `https://exemple.test/${n}.png`,
    ronde: n % 2 === 0,
    nom: `Personne ${n}`,
    intitule: "sa sœur",
    description: "Elles ne se parlent plus depuis le procès.\nDeux paragraphes.",
  };
}

function unClassique(): PreLien {
  return {
    ...preLienVide("classique"),
    titre: "L'enfant de 2021",
    sousTitre: "huit ans à l'époque, vingt-deux aujourd'hui",
    avatar: "https://exemple.test/avatar.png",
    identite: Object.fromEntries(IDENTITE.map((c, i) => [c.clef, `valeur ${i}`])),
    caractere: "Méfiant, poli, et tenace.",
    histoire: { mode: "pave", texte: "Un pavé.\n\nAvec un blanc au milieu." },
    personnes: [unLien(1), unLien(2)],
    attentes: "Quelqu'un qui n'a pas d'avis tranché sur l'affaire.",
  };
}

function unGroupe(): PreLien {
  return {
    ...preLienVide("groupe"),
    titre: "La famille Sainclair",
    sousTitre: "trois noms sur la même boîte aux lettres",
    histoire: {
      mode: "chronologie",
      moments: [
        {
          date: "2019",
          texte: "Le père part.",
          image: "https://exemple.test/m1.gif",
          credit: "Oshiruko",
        },
        { date: "2026", texte: "Le laboratoire ouvre.", image: "", credit: "" },
      ],
    },
    personnes: [unLien(3), unLien(4), unLien(5)],
    attentes: "Deux joueurs, pas plus.",
  };
}

// ── 1 · L'ALLER-RETOUR ──────────────────────────────────────────────

Deno.test("UN PRÉ-LIEN CLASSIQUE SE RELIT DANS LE MESSAGE QU'IL A ÉCRIT", () => {
  const p = unClassique();
  assertEquals(lirePreLien(publier(p)), p);
});

Deno.test("UN PRÉ-LIEN DE GROUPE AUSSI, CHRONOLOGIE COMPRISE", () => {
  const p = unGroupe();
  assertEquals(lirePreLien(publier(p)), p);
});

Deno.test("ET UN PRÉ-LIEN VIDE SE RELIT VIDE", () => {
  //  Le cas du sujet neuf : le gabarit part tel quel, et le rouvrir ne
  //  doit pas inventer de contenu.
  for (const modele of ["classique", "groupe"] as const) {
    const p = preLienVide(modele);
    assertEquals(lirePreLien(publier(p)), p);
  }
});

Deno.test("LE TEXTE DU JOUEUR TRAVERSE, CARACTÈRES DANGEREUX COMPRIS", () => {
  //  Quelqu'un écrira `<3`, des guillemets, une esperluette. Si
  //  l'échappement et la relecture ne sont pas exactement inverses,
  //  le texte se dégrade À CHAQUE réédition — et personne ne le voit
  //  avant la troisième.
  const p: PreLien = {
    ...preLienVide(),
    titre: 'Elle & lui <3 "ensemble"',
    caractere: "a < b & b > c",
    personnes: [{ ...personneVide(), description: "Un lien <fort> & vrai" }],
  };
  const relu = lirePreLien(publier(p));
  assertEquals(relu.titre, p.titre);
  assertEquals(relu.caractere, p.caractere);
  assertEquals(relu.personnes[0].description, p.personnes[0].description);

  //  ET DEUX ALLERS-RETOURS NE DÉGRADENT PAS DAVANTAGE QU'UN SEUL.
  assertEquals(lirePreLien(publier(relu)), relu);
});

Deno.test("LES SAUTS DE LIGNE RESTENT DES SAUTS DE LIGNE", () => {
  const p: PreLien = {
    ...preLienVide(),
    histoire: { mode: "pave", texte: "Premier.\n\nDeuxième.\nTroisième." },
  };
  const html = publier(p);
  //  Dans le MESSAGE, ce sont des `<br>` : Forumactif publie du HTML.
  assertStringIncludes(html, "<br />");
  //  Et au retour, ce sont des sauts de ligne.
  const relu = lirePreLien(html);
  assert(relu.histoire.mode === "pave");
  assertEquals(relu.histoire.texte, "Premier.\n\nDeuxième.\nTroisième.");
});

// ── 2 · CE QUE LE MODÈLE CHANGE ─────────────────────────────────────

Deno.test("LE GROUPE N'AFFICHE NI IDENTITÉ NI CARACTÈRE", () => {
  //  « La différence réside dans le fait que dans une fiche, y'a
  //  plusieurs personnes qui sont liées au même groupe. » Un encadré
  //  « Âge » en tête d'un pré-lien de famille serait une question
  //  sans réponse.
  const html = publier({ ...unClassique(), modele: "groupe" });
  assertEquals(html.includes("wmp__infos"), false);
  assertEquals(html.includes("wmp__caractere"), false);
  assertEquals(html.includes("wmp__avatar"), false);
});

Deno.test("MAIS IL GARDE CE QUI A ÉTÉ TAPÉ AVANT DE CHANGER D'AVIS", () => {
  //  C'est la raison du type unique. Quelqu'un remplit un classique,
  //  bascule en groupe, puis revient : il doit retrouver son âge et
  //  son caractère.
  const avant = unClassique();
  const enGroupe: PreLien = { ...avant, modele: "groupe" };
  const deRetour: PreLien = { ...lirePreLien(publier(enGroupe)), modele: "classique" };
  //  Ce qui n'est pas affiché par le groupe n'est pas dans le message,
  //  donc il revient vide — c'est l'éditeur qui tient la valeur en
  //  mémoire tant qu'on n'a pas rechargé la page. Ce que ce contrôle
  //  tient, c'est que le RESTE survit au passage.
  assertEquals(deRetour.titre, avant.titre);
  assertEquals(deRetour.attentes, avant.attentes);
  assertEquals(deRetour.personnes.length, avant.personnes.length);
});

Deno.test("LE BANDEAU DES BLOCS CHANGE DE MOT SELON LE MODÈLE", () => {
  assertStringIncludes(publier(unClassique()), "LES LIENS");
  assertStringIncludes(publier(unGroupe()), "LES PERSONNAGES");
});

// ── 3 · LES BLOCS DE LIEN ───────────────────────────────────────────

Deno.test("CHAQUE BLOC GARDE SON IMAGE, SA FORME ET SON INTITULÉ", () => {
  const p: PreLien = {
    ...preLienVide(),
    personnes: [
      { ...unLien(1), ronde: false },
      { ...unLien(2), ronde: true },
      //  Un bloc sans nom : il ne doit pas décaler les suivants.
      { ...personneVide(), intitule: "quelqu'un, plus tard" },
      { ...unLien(4), ronde: true },
    ],
  };
  const relu = lirePreLien(publier(p));
  assertEquals(relu.personnes.length, 4);
  assertEquals(relu.personnes.map((x) => x.ronde), [false, true, false, true]);
  assertEquals(relu.personnes[2].nom, "");
  assertEquals(relu.personnes[2].intitule, "quelqu'un, plus tard");
  assertEquals(relu.personnes[3].image, p.personnes[3].image);
});

Deno.test("L'ADRESSE DE L'IMAGE PART EN BALISE, PAS SEULEMENT DANS LE `src`", () => {
  //  Sans ça, rouvrir un pré-lien perd toutes les images — le défaut
  //  que la fiche de présentation a payé une fois.
  const p: PreLien = {
    ...preLienVide(),
    personnes: [{ ...personneVide(), image: "https://exemple.test/x.png" }],
  };
  assertStringIncludes(publier(p), "<wmp-p-image>https://exemple.test/x.png</wmp-p-image>");
  assertEquals(lirePreLien(publier(p)).personnes[0].image, "https://exemple.test/x.png");
});

Deno.test("UN MESSAGE SANS AUCUN BLOC EN ROUVRE UN", () => {
  //  Un formulaire sans rien à remplir n'est pas un formulaire.
  const html = publier(preLienVide()).replace(
    /<div class="wmp__lien[^"]*">[\s\S]*?<\/div><!--\/lien-->/g,
    "",
  );
  assertEquals(lirePreLien(html).personnes, [personneVide()]);
});

// ── 4 · CE QU'ON RECONNAÎT, ET CE QU'ON NE RECONNAÎT PAS ────────────

Deno.test("UN PRÉ-LIEN SE RECONNAÎT À SON MODÈLE", () => {
  assert(ressembleAUnPreLien(publier(unClassique())));
  assert(ressembleAUnPreLien(publier(unGroupe())));
});

Deno.test("ET UN MESSAGE ORDINAIRE N'EN EST PAS UN", () => {
  for (
    const html of [
      "",
      "<p>Bonjour</p>",
      //  Le conteneur seul ne suffit pas : quelqu'un peut citer un
      //  pré-lien sans ses balises.
      '<div class="wmp wmp--classique">un faux</div>',
      //  Et une fiche de présentation n'est pas un pré-lien.
      '<div class="wmf"><wmf-nom>Jake</wmf-nom></div>',
    ]
  ) {
    assertEquals(ressembleAUnPreLien(html), false, html);
  }
});

Deno.test("UN MESSAGE RETOUCHÉ À LA MAIN RESTE LISIBLE", () => {
  //  Le pré-lien appartient à qui l'écrit : il a le droit d'y toucher.
  //  Ce qu'on ne trouve pas est vide, jamais une erreur.
  const html = publier(unClassique()).replace(
    /<div class="wmp__caractere">[\s\S]*?<\/div>/,
    "<p>j'ai tout réécrit ici</p>",
  );
  const relu = lirePreLien(html);
  assertEquals(relu.caractere, "");
  assertEquals(relu.titre, "L'enfant de 2021");
  assertEquals(relu.personnes.length, 2);
});
