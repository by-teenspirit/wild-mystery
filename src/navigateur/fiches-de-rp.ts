// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fiches-de-rp.ts — les huit fiches de RP de t1030
//
//  « Je voulais proposer simplement plusieurs codes de fiches de rp
//  jolies comme les fiches de liens » — 28 décembre.
//
//  LE CODE DU SUJET EST CELUI DU CARNET. Chaque fiche est écrite par
//  `habillerEnFiche`, la fonction qui habille un message depuis
//  l'onglet Écrire, sur une scène d'exemple. `data/fiches-de-rp.json`
//  en est la copie que lit `outils/balises.py` ; le test
//  `fiches-de-rp.test.ts` refuse qu'elle diverge. Une fiche retouchée
//  dans le carnet l'est donc aussi dans l'aide.
//
//  LES IMAGES D'EXEMPLE sont des lieux de Rhode, servis par le dépôt :
//  le joueur les remplace par son avatar et ses gifs.
// ════════════════════════════════════════════════════════════════════

import {
  FORMES_DE_FICHE,
  habiller,
  MISE_EN_PAGE_DE_DEPART,
  type MiseEnPage,
  type Teinte,
} from "./mise-en-page.ts";

const IMAGES = "https://by-teenspirit.github.io/wild-mystery/assets/zones/";

export const TEXTE_D_EXEMPLE =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.<br><br>" +
  '<span data-wm-voix="moi">« Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse ? »</span><br><br>' +
  "Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.<br><br>" +
  '<span data-wm-voix="autre">« At vero eos et accusamus et iusto odio dignissimos. »</span><br><br>' +
  "<span data-wm-pensee>Temporibus autem quibusdam et aut officiis debitis.</span> Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit.";

type Exemple = {
  readonly forme: MiseEnPage["forme"];
  readonly nom: string;
  readonly dit: string;
  readonly teinte: Teinte;
  readonly image: string;
  readonly moi: string;
  readonly autre: string;
};

/** Les huit, dans l'ordre du sujet. Le nom et la phrase sont ceux de la
 *  maquette validée le 28 décembre. */
export const EXEMPLES: readonly Exemple[] = [
  {
    forme: "fiche-bandeau",
    nom: "Le bandeau",
    dit: "Un grand portrait sur l'image du lieu, puis qui est là et ce que le RP contient.",
    teinte: "lac",
    image: "monts-enneiges.jpg",
    moi: "fleuve-paisible.jpg",
    autre: "",
  },
  {
    forme: "fiche-face",
    nom: "Face à face",
    dit: "Deux portraits ronds de chaque côté du titre.",
    teinte: "brique",
    image: "steppes-arides.jpg",
    moi: "canyon-lekro.jpg",
    autre: "oasis-perdue.jpg",
  },
  {
    forme: "fiche-carte",
    nom: "La carte",
    dit: "Sans bandeau : une vignette, le titre, et le texte.",
    teinte: "mousse",
    image: "foret-marecageuse.jpg",
    moi: "",
    autre: "",
  },
  {
    forme: "fiche-journal",
    nom: "Le journal",
    dit: "Pour un journal ou un souvenir : une image, puis la date.",
    teinte: "nuit",
    image: "ocean-mysterieux.jpg",
    moi: "",
    autre: "",
  },
  {
    forme: "fiche-affiche",
    nom: "L'affiche",
    dit: "Une grande image en colonne, le lieu et le moment dessous, le texte à côté.",
    teinte: "brique",
    image: "volcan-nuageux.jpg",
    moi: "",
    autre: "",
  },
  {
    forme: "fiche-route",
    nom: "Le carnet de route",
    dit: "La photo du lieu avec le titre dessus, et chaque réplique nommée.",
    teinte: "mousse",
    image: "foret-marecageuse.jpg",
    moi: "fleuve-paisible.jpg",
    autre: "lac-souterrain.jpg",
  },
  {
    forme: "fiche-lettre",
    nom: "La lettre",
    dit: "Une feuille avec un sceau, une date et une signature.",
    teinte: "ecorce",
    image: "",
    moi: "",
    autre: "",
  },
  {
    forme: "fiche-gifs",
    nom: "Les deux gifs",
    dit: "Deux images côte à côte, le titre au milieu.",
    teinte: "nuit",
    image: "",
    moi: "ile-tenebra.jpg",
    autre: "manoir-barjok.jpg",
  },
];

export type FicheDuSujet = {
  readonly forme: string;
  readonly nom: string;
  readonly dit: string;
  readonly code: string;
};

const adresse = (f: string) => f === "" ? "" : IMAGES + f;

export function lesFichesDuSujet(): readonly FicheDuSujet[] {
  return EXEMPLES.map((x) => {
    const route = x.forme === "fiche-route";
    const m: MiseEnPage = {
      ...MISE_EN_PAGE_DE_DEPART,
      forme: x.forme,
      teinte: x.teinte,
      tete: {
        titre: "Le titre du RP",
        lieu: "Le lieu",
        quand: "Le jour",
        heure: "L'heure",
        tw: "blessure",
        image: adresse(x.image),
        surtitre: x.forme === "fiche-bandeau" ? "Chapitre un" : "",
        citation: x.forme === "fiche-bandeau" || x.forme === "fiche-affiche"
          ? "« Neque porro quisquam est qui dolorem ipsum. »"
          : "",
      },
      voix: [
        {
          cle: "moi",
          nom: "Ton personnage",
          image: adresse(x.moi),
          couleur: "#8b4725",
          forme: route ? "barre" : "gras",
        },
        {
          cle: "autre",
          nom: "Ton partenaire",
          image: adresse(x.autre),
          couleur: x.teinte === "brique" || x.teinte === "ecorce"
            ? "#275e7a"
            : x.teinte === "mousse"
            ? "#316f44"
            : x.teinte === "nuit"
            ? "#4b4f8a"
            : "#275e7a",
          forme: route ? "barre" : "gras",
        },
      ],
    };
    return {
      forme: x.forme,
      nom: x.nom,
      dit: x.dit,
      code: habiller(TEXTE_D_EXEMPLE, m, { titre: "Le titre du RP" }),
    };
  });
}

export const TOUTES_LES_FORMES = FORMES_DE_FICHE;
