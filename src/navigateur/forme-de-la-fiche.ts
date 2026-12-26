// ════════════════════════════════════════════════════════════════════
//  src/navigateur/forme-de-la-fiche.ts
//
//  « j'aimerai aussi que la personne puisse avoir un aperçu concret et
//  rapide, en temps réel, des choix qu'elle fait » — 24 décembre 2026.
//
//  La forme d'une fiche de liens (`fiche_forme`, migration 0158) : ce
//  qu'on peut y mettre, ce qui est permis, et comment on la dit. Le
//  carnet s'en sert pour ses boutons, ses essais et sa phrase « changé
//  : … ». Les listes sont LES MÊMES que les `check` de la table et que
//  les bornes de `fiche_rendue` : trois endroits, mais une seule
//  vérité, que l'essai `les listes sont celles de la base` relit dans
//  la migration.
// ════════════════════════════════════════════════════════════════════

export const CHOIX = {
  mise_en_page: ["identite-onglets", "onglets", "suite"],
  bandeau: ["avatar", "gifs", "gif", "icone"],
  gif_cote: ["gauche", "droite"],
  fond: ["image", "teinte"],
  teinte: ["lac", "brique", "mousse", "ecorce", "braise", "nuit"],
  //  LE JOURNAL A SON ONGLET (0172) ; on peut y arriver (0174).
  onglet: ["identite", "liens", "rp", "journal"],
  liens_affichage: ["cartes", "liste"],
  liens_rangement: ["categorie", "bloc"],
  rp_affichage: ["lignes", "cartes"],
  //  « 1 image bandeau, 1 ou deux gifs centrés, 1, 2 ou 3 images rondes
  //  / carrées » au-dessus de la chronologie — 26 décembre (0172).
  chronologie_disposition: ["bandeau", "gifs", "rond", "carre"],
  //  « mon histoire : pareil […] pareil pour le journal » (0175).
  histoire_disposition: ["bandeau", "gifs", "rond", "carre"],
  journal_disposition: ["bandeau", "gifs", "rond", "carre"],
  //  « Propose la A et la D aux joueurs » (0172) : le journal relié
  //  (sans cadre, des étoiles entre les pages) ou ligné (une page de
  //  cahier).
  journal_style: ["relie", "lignee"],
  //  « les images : ce sont les mêmes pour tous les liens pour un souci
  //  de cohérence donc cette gestion se fait dans "la fiche" » (0174).
  liens_image_forme: ["portrait", "carre", "rond", "gif"],
} as const;

export type CleDeChoix = keyof typeof CHOIX;
export const BASCULES = [
  "citation_affiche",
  "stats_affiche",
  "liens_ronde",
  "fond_flou",
  "porte_carte",
  "porte_presentation",
  "tw_affiche",
  "faceclaim_affiche",
] as const;
export type CleDeBascule = typeof BASCULES[number];
export const CHAMPS = [
  "portrait",
  "gif_un",
  "gif_deux",
  "icone",
  "fond_image",
  "histoire_image",
  "chronologie_image",
  "chronologie_image_deux",
  "chronologie_image_trois",
  "histoire_image_deux",
  "histoire_image_trois",
  "journal_image",
  "journal_image_deux",
  "journal_image_trois",
  "citation",
  "titre",
  "tw",
  "faceclaim",
] as const;
export type CleDeChamp = typeof CHAMPS[number];

/** LES CHAMPS DE TEXTE, et leur longueur en base. Tous les autres
 *  champs sont des adresses d'image (0168 : le titre, les trigger
 *  warnings, le faceclaim). */
export const TEXTES: Readonly<Partial<Record<CleDeChamp, number>>> = {
  citation: 200,
  titre: 80,
  tw: 600,
  faceclaim: 120,
};
export function estUnTexte(cle: string): boolean {
  return cle in TEXTES;
}
/** Ce qu'un champ garde de ce qu'on y a tapé : un texte coupé à sa
 *  longueur, une adresse d'image qui commence par `https://`, ou rien. */
export function nettoyerLeChamp(cle: CleDeChamp, valeur: string): string {
  const max = TEXTES[cle];
  return max !== undefined ? valeur.trim().slice(0, max) : adresseDImage(valeur);
}

export type Forme =
  & { -readonly [K in CleDeChoix]: typeof CHOIX[K][number] }
  & { -readonly [K in CleDeBascule]: boolean }
  & { -readonly [K in CleDeChamp]: string };

/** Les défauts de la table : l'identité puis deux onglets, l'avatar. */
export const FORME_PAR_DEFAUT: Readonly<Forme> = {
  mise_en_page: "identite-onglets",
  bandeau: "avatar",
  gif_cote: "gauche",
  fond: "image",
  teinte: "lac",
  onglet: "liens",
  liens_affichage: "cartes",
  liens_rangement: "categorie",
  rp_affichage: "lignes",
  chronologie_disposition: "bandeau",
  histoire_disposition: "bandeau",
  journal_disposition: "bandeau",
  journal_style: "relie",
  liens_image_forme: "portrait",
  citation_affiche: true,
  stats_affiche: true,
  liens_ronde: false,
  fond_flou: true,
  porte_carte: true,
  porte_presentation: true,
  tw_affiche: true,
  faceclaim_affiche: true,
  gif_un: "",
  gif_deux: "",
  icone: "",
  fond_image: "",
  histoire_image: "",
  chronologie_image: "",
  chronologie_image_deux: "",
  chronologie_image_trois: "",
  histoire_image_deux: "",
  histoire_image_trois: "",
  journal_image: "",
  journal_image_deux: "",
  journal_image_trois: "",
  portrait: "",
  titre: "",
  tw: "",
  faceclaim: "",
  citation: "",
};

export const TEINTES: Readonly<Record<Forme["teinte"], string>> = {
  lac: "#275e7a",
  brique: "#8b4725",
  mousse: "#316f44",
  ecorce: "#6e5749",
  braise: "#a64430",
  nuit: "#4b4f8a",
};

/** Ce que la phrase « changé : … » dit de chaque réglage. */
export const NOMS: Readonly<Record<keyof Forme, string>> = {
  mise_en_page: "Mise en page",
  bandeau: "Bandeau",
  gif_cote: "Côté du gif",
  fond: "Fond",
  fond_flou: "Fond",
  porte_carte: "Carte dresseur",
  porte_presentation: "Présentation",
  fond_image: "Image de fond",
  portrait: "Avatar",
  titre: "Titre",
  tw: "Trigger warnings",
  tw_affiche: "Trigger warnings",
  faceclaim: "Faceclaim",
  faceclaim_affiche: "Faceclaim",
  histoire_image: "Image de l'histoire",
  chronologie_image: "Image de la chronologie",
  chronologie_image_deux: "Deuxième image de la chronologie",
  chronologie_image_trois: "Troisième image de la chronologie",
  chronologie_disposition: "Images de la chronologie",
  histoire_image_deux: "Deuxième image de l'histoire",
  histoire_image_trois: "Troisième image de l'histoire",
  histoire_disposition: "Images de l'histoire",
  journal_image: "Image du journal",
  journal_image_deux: "Deuxième image du journal",
  journal_image_trois: "Troisième image du journal",
  journal_disposition: "Images du journal",
  journal_style: "Style du journal",
  liens_image_forme: "Forme des images",
  teinte: "Teinte",
  onglet: "Onglet ouvert à l'arrivée",
  liens_affichage: "Liens",
  liens_rangement: "Rangement des liens",
  rp_affichage: "RP",
  citation_affiche: "Citation",
  stats_affiche: "Chiffres du dresseur",
  liens_ronde: "Petite image ronde",
  gif_un: "Premier gif",
  gif_deux: "Second gif",
  icone: "Icône",
  citation: "Citation",
};

export const MOTS: Readonly<Record<string, string>> = {
  "identite-onglets": "l'identité, puis deux onglets",
  onglets: "trois onglets",
  suite: "sans onglet",
  avatar: "avatar",
  gifs: "deux gifs",
  gif: "un gif",
  gauche: "à gauche",
  droite: "à droite",
  image: "une image",
  teinte: "la teinte unie",
  icone: "icône",
  lac: "lac",
  brique: "brique",
  mousse: "mousse",
  ecorce: "écorce",
  braise: "braise",
  nuit: "nuit",
  identite: "Identité",
  liens: "Liens",
  rp: "RP",
  journal: "Journal",
  cartes: "cartes",
  liste: "liste",
  categorie: "par catégorie",
  bloc: "un seul bloc",
  lignes: "lignes",
  bandeau: "un bandeau",
  rond: "rondes",
  carre: "carrées",
  portrait: "portrait",
  relie: "relié",
  lignee: "ligné",
};

export function estUnChoix(cle: string): cle is CleDeChoix {
  return Object.hasOwn(CHOIX, cle);
}

export function estUneBascule(cle: string): cle is CleDeBascule {
  return (BASCULES as readonly string[]).includes(cle);
}

export function estUnChamp(cle: string): cle is CleDeChamp {
  return (CHAMPS as readonly string[]).includes(cle);
}

/** Une valeur permise pour ce choix, ou `null`. */
export function valeurPermise(cle: CleDeChoix, valeur: unknown): string | null {
  return typeof valeur === "string" && (CHOIX[cle] as readonly string[]).includes(valeur)
    ? valeur
    : null;
}

/** Une adresse d'image : `https://`, sans guillemet ni espace. Comme
 *  `fiche_image` en base — sinon l'aperçu montrerait une image que la
 *  fiche publiée refuserait. */
export function adresseDImage(brute: string): string {
  const a = brute.trim();
  return /^https:\/\/[^"'<>\s]+$/.test(a) && a.length <= 400 ? a : "";
}

/** La forme lue en base, rendue sûre : ce qui manque ou détonne
 *  reprend la valeur par défaut. */
export function formeDepuis(brut: unknown): Forme {
  const f: Forme = { ...FORME_PAR_DEFAUT };
  if (typeof brut !== "object" || brut === null) return f;
  const o = brut as Record<string, unknown>;
  for (const cle of Object.keys(CHOIX) as CleDeChoix[]) {
    const v = valeurPermise(cle, o[cle]);
    // deno-lint-ignore no-explicit-any
    if (v !== null) (f as any)[cle] = v;
  }
  for (const cle of BASCULES) {
    if (typeof o[cle] === "boolean") f[cle] = o[cle] as boolean;
  }
  for (const cle of CHAMPS) {
    if (typeof o[cle] === "string") {
      f[cle] = estUnTexte(cle)
        ? (o[cle] as string).slice(0, TEXTES[cle])
        : adresseDImage(o[cle] as string);
    }
  }
  return f;
}

/** La phrase posée sur la zone qui vient de changer. */
export function direLeChangement(cle: keyof Forme, valeur: string | boolean): string {
  const nom = NOMS[cle];
  if (cle === "fond_flou") return `${nom} : ${valeur ? "flou" : "net"}`;
  if (typeof valeur === "boolean") return `${nom} : ${valeur ? "affichée" : "masquée"}`;
  if (estUnChamp(cle)) return `${nom} : ${valeur === "" ? "retiré" : "changé"}`;
  return `${nom} : ${MOTS[valeur] ?? valeur}`;
}

/** Les champs que le bandeau choisi demande. */
export function champsDuBandeau(bandeau: Forme["bandeau"]): readonly CleDeChamp[] {
  if (bandeau === "gifs") return ["gif_un", "gif_deux"];
  if (bandeau === "gif") return ["gif_un"];
  if (bandeau === "icone") return ["icone"];
  if (bandeau === "avatar") return ["portrait"];
  return [];
}

/** Ce que le bandeau et le fond choisis montrent comme réglages (0163) :
 *  le côté n'a de sens qu'avec un seul gif ; l'image de fond et le flou,
 *  qu'avec un fond d'image. */
export function reglagesDuBandeau(forme: Pick<Forme, "bandeau" | "fond">): {
  cote: boolean;
  fondImage: boolean;
  nomDuPremierGif: string;
} {
  return {
    cote: forme.bandeau === "gif",
    fondImage: forme.fond === "image",
    nomDuPremierGif: forme.bandeau === "gif" ? "Ton gif" : "Premier gif",
  };
}

/** LE FOND EN UN SEUL CHOIX (0167) : « Image floue », « Image nette »,
 *  « Teinte unie » — planche T. Deux colonnes en base (`fond`,
 *  `fond_flou`), un seul geste à l'écran. */
export type Fond3 = "floue" | "nette" | "teinte";
export const FONDS3: readonly Fond3[] = ["floue", "nette", "teinte"];

export function fond3(forme: Pick<Forme, "fond" | "fond_flou">): Fond3 {
  if (forme.fond === "teinte") return "teinte";
  return forme.fond_flou ? "floue" : "nette";
}

export function colonnesDuFond3(choix: Fond3): Pick<Forme, "fond" | "fond_flou"> {
  if (choix === "teinte") return { fond: "teinte", fond_flou: true };
  return { fond: "image", fond_flou: choix === "floue" };
}

export const MOTS_DU_FOND3: Readonly<Record<Fond3, string>> = {
  floue: "image floue",
  nette: "image nette",
  teinte: "teinte unie",
};

/** Les parties qui ont des images au-dessus d'elles : la chronologie
 *  (0172), l'histoire et le journal (0175). */
export const PARTIES_EN_IMAGES = ["chronologie", "histoire", "journal"] as const;
export type PartieEnImages = typeof PARTIES_EN_IMAGES[number];

/** Les images qu'une disposition prend : un bandeau, deux gifs, trois
 *  vignettes. Le carnet ne montre que leurs champs ;
 *  `fiche_images_de_chronologie` borne pareil en base. */
export function champsDesImages(
  partie: PartieEnImages,
  disposition: Forme["chronologie_disposition"],
): readonly CleDeChamp[] {
  const tous = [`${partie}_image`, `${partie}_image_deux`, `${partie}_image_trois`] as const;
  const combien = disposition === "bandeau" ? 1 : disposition === "gifs" ? 2 : 3;
  return tous.slice(0, combien) as readonly CleDeChamp[];
}

/** La chronologie, comme en 0172. */
export function champsDeLaChronologie(
  disposition: Forme["chronologie_disposition"],
): readonly CleDeChamp[] {
  return champsDesImages("chronologie", disposition);
}
