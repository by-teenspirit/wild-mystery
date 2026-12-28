// ════════════════════════════════════════════════════════════════════
//  src/navigateur/vie.ts
//
//  « La vie de Rhode » : lire ce que `vie_de_rhode` rend (0160), et en
//  faire des phrases rangées par jour et par moment. Pur — aucun DOM,
//  aucun réseau, aucune horloge implicite : `maintenant` entre par
//  l'appelant.
//
//  LA PHRASE EST ICI ET PAS EN BASE : changer une tournure ne doit pas
//  demander une migration.
//
//  CHAQUE PHRASE MARCHE SANS SON DÉTAIL. Une espèce absente donne « a vu
//  un œuf éclore », jamais « undefined ». Un `quoi` inconnu — la base a
//  une migration d'avance sur le script du CDN — est sauté.
// ════════════════════════════════════════════════════════════════════

/** Chaque activité, et la photo de Rhode qu'elle prend quand elle ne se
 *  passe dans aucune zone (`assets/zones`). Une capture ou un RP, eux,
 *  montrent leur lieu. */
const SORTES = {
  bienvenue: "steppes-arides",
  capture: "foret-marecageuse",
  eclosion: "lande-broussailleuse",
  fossile: "canyon-lekro",
  achat: "oasis-perdue",
  marche_echange: "plage-grain-de-sel",
  marche_vente: "plage-grain-de-sel",
  marche_don: "plage-grain-de-sel",
  marche_conclu: "plage-grain-de-sel",
  miracle: "ocean-mysterieux",
  refuge: "foret-marecageuse",
  rp_libre: "fleuve-paisible",
  rp_demande: "montagnes-embrumees",
  badge: "relique-sacree",
  evolution: "lac-souterrain",
  palier: "mont-bataille",
  medaille: "tour-titanite",
} as const satisfies Record<string, string>;

/** Les photos que le dépôt a : un lieu inconnu n'en invente pas une. */
const PHOTOS: readonly string[] = [
  "canyon-lekro",
  "fleuve-paisible",
  "foret-marecageuse",
  "ile-tenebra",
  "lac-souterrain",
  "lande-broussailleuse",
  "libra-echoue",
  "manoir-barjok",
  "mont-bataille",
  "montagnes-embrumees",
  "monts-enneiges",
  "oasis-perdue",
  "ocean-mysterieux",
  "phenacit",
  "plage-grain-de-sel",
  "planque-snatch",
  "port-amaree",
  "pyrite",
  "relique-sacree",
  "samaragd",
  "station-service",
  "steppes-arides",
  "suerebe",
  "tour-titanite",
  "usine-desaffectee",
  "volcan-nuageux",
  "volcan-sombre",
];

export type Quoi = keyof typeof SORTES;

export type LigneDeVie = {
  readonly quoi: Quoi;
  readonly pseudo: string;
  readonly avatar: string | null;
  readonly compte: number | null;
  readonly especeId: number | null;
  readonly espece: string | null;
  readonly chromatique: boolean;
  readonly nombre: number | null;
  readonly detail: string | null;
  readonly lieu: string | null;
  readonly sujetId: number | null;
  readonly quand: Date;
};

const entier = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;

/** Un texte court. Trop long, il est ignoré : une ligne de l'encart
 *  n'est pas l'endroit d'un titre de cent soixante signes. */
const mot = (v: unknown, max = 60): string | null => {
  if (typeof v !== "string") return null;
  const propre = v.replace(/\s+/g, " ").trim();
  return propre === "" || propre.length > max ? null : propre;
};

/** Une adresse d'image qu'on peut montrer. */
export function imageSure(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const a = v.trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(a) || /^\/[^/\s"'<>][^\s"'<>]*$/.test(a) ? a : null;
}

/** Les lignes utilisables de la réponse. Une ligne bancale disparaît
 *  sans emporter ses voisines, et l'ordre est celui du serveur. */
export function lignesDeVie(brut: unknown): readonly LigneDeVie[] {
  const lignes = (brut as { lignes?: unknown } | null)?.lignes;
  if (!Array.isArray(lignes)) return [];
  return lignes.flatMap((l): LigneDeVie[] => {
    const r = (l ?? {}) as Record<string, unknown>;
    const pseudo = mot(r.pseudo);
    const quand = new Date(typeof r.quand === "string" ? r.quand : "");
    if (typeof r.quoi !== "string" || !Object.hasOwn(SORTES, r.quoi)) return [];
    if (pseudo === null || Number.isNaN(quand.getTime())) return [];
    return [{
      quoi: r.quoi as Quoi,
      pseudo,
      avatar: imageSure(r.avatar),
      compte: entier(r.compte),
      especeId: entier(r.especeId),
      espece: mot(r.espece),
      chromatique: r.chromatique === true,
      nombre: entier(r.nombre),
      detail: mot(r.detail),
      lieu: mot(r.lieu),
      sujetId: entier(r.sujetId),
      quand,
    }];
  });
}

// ── les phrases ─────────────────────────────────────────────────────

const GROUPES: Readonly<Record<string, string>> = {
  hardi: "Hardis",
  serieux: "Sérieux",
  malin: "Malins",
  doux: "Doux",
  brave: "Braves",
  jovial: "Joviaux",
};

/** Ce qui suit le pseudo : une phrase, et l'endroit où elle mène. */
export type Phrase = {
  readonly dit: string;
  /** Le texte du lien, et son adresse ; `null` s'il n'y a rien à ouvrir. */
  readonly lien: { readonly mot: string; readonly adresse: string } | null;
  /** Le geste proposé quand la ligne est mise en avant. */
  readonly geste: string;
};

const sujet = (id: number | null): string | null => id === null ? null : `/t${id}-`;

/** « de l'Arène Feu », « du Colosseum de Rhode ». */
export function deLArene(nom: string): string {
  if (/^colosseum\b/i.test(nom)) return `du ${nom}`;
  if (/^[aeiouyéèêàâîôûh]/i.test(nom)) return `de l'${nom}`;
  return `de ${nom}`;
}

function felicitations(l: LigneDeVie, dit: string): Phrase {
  return {
    dit: `${dit} Félicitations !`,
    lien: l.compte === null ? null : { mot: "Sa carte", adresse: `/u${l.compte}` },
    geste: "Le féliciter",
  };
}

export function phraseDeVie(l: LigneDeVie): Phrase {
  const adresse = sujet(l.sujetId);
  const espece = l.espece === null ? null : l.espece + (l.chromatique ? " chromatique" : "");
  const un = espece ?? "un Pokémon";
  const vers = (dit: string, motDuLien: string, geste: string): Phrase => ({
    dit,
    lien: adresse === null ? null : { mot: motDuLien, adresse },
    geste,
  });
  switch (l.quoi) {
    case "bienvenue": {
      const groupe = GROUPES[l.detail ?? ""];
      const fiche = adresse ?? (l.compte === null ? null : `/u${l.compte}`);
      return {
        dit: groupe === undefined
          ? "rejoint la région."
          : `rejoint la région, chez les ${groupe}.`,
        lien: fiche === null ? null : { mot: "Lire sa fiche", adresse: fiche },
        geste: "Lire sa fiche",
      };
    }
    case "capture":
      return l.lieu === null
        ? vers(`a capturé ${un}.`, "Lire la scène", "Lire la scène")
        : vers(`a capturé ${un} :`, l.lieu, "Lire la scène");
    case "eclosion":
      return vers(
        espece === null ? "a vu un œuf éclore." : `a vu éclore ${espece}.`,
        "La pension",
        "Aller à la pension",
      );
    case "fossile":
      return vers(
        espece === null ? "a ramené un fossile à la vie." : `a ramené ${espece} à la vie.`,
        "Le laboratoire",
        "Aller au laboratoire",
      );
    case "achat":
      return {
        dit: l.nombre === null
          ? "est passé au comptoir de Rhode."
          : `a emporté ${l.nombre === 1 ? "un objet" : `${l.nombre} objets`} du comptoir.`,
        lien: { mot: "La boutique", adresse: "/t977-" },
        geste: "Aller à la boutique",
      };
    case "marche_echange":
      return vers(`propose ${un} à l'échange.`, "Voir l'annonce", "Voir l'annonce");
    case "marche_vente":
      return vers(`met ${un} en vente.`, "Voir l'annonce", "Voir l'annonce");
    case "marche_don":
      return vers(`cherche une famille pour ${un}.`, "Voir l'annonce", "Voir l'annonce");
    case "marche_conclu":
      return vers(
        l.detail === "vente"
          ? `a acheté ${un} au marché.`
          : l.detail === "don"
          ? `a accueilli ${un}.`
          : `a échangé un Pokémon contre ${un}.`,
        "Le marché",
        "Aller au marché",
      );
    case "miracle":
      return vers(
        `a reçu ${un} par échange miracle.`,
        "Tenter le sien",
        "Tenter un échange",
      );
    case "refuge":
      return vers(`a adopté ${un} au refuge.`, "Le refuge", "Aller au refuge");
    case "rp_libre":
      return l.lieu === null
        ? vers("attend quelqu'un dans un RP libre.", "Rejoindre", "Rejoindre le RP")
        : vers("attend quelqu'un :", l.lieu, "Rejoindre le RP");
    case "rp_demande":
      return vers(
        l.detail === "capture"
          ? "cherche un partenaire de capture."
          : l.detail === "combat"
          ? "cherche un partenaire de combat."
          : "cherche un partenaire de RP.",
        "Lui répondre",
        "Lui répondre",
      );
    //  ── LES FÉLICITATIONS (0188) ───────────────────────────────────
    //
    //  « Ajoute aussi des félicitations quand quelqu'un passe au
    //  prochain palier, remplit une médaille, ou un badge » — 27
    //  décembre. Elles mènent à sa carte dresseur, où les trois se
    //  voient.
    case "badge":
      return felicitations(
        l,
        l.detail === null ? "décroche un badge." : `décroche le badge ${deLArene(l.detail)}.`,
      );
    case "palier":
      return felicitations(
        l,
        l.nombre === null ? "passe au palier suivant." : `passe au palier ${l.nombre}.`,
      );
    case "medaille":
      return felicitations(
        l,
        l.detail === null ? "remporte une médaille." : `remporte la médaille « ${l.detail} ».`,
      );
    case "evolution":
      return vers(
        espece === null
          ? "a fait évoluer un Pokémon."
          : `a vu son Pokémon évoluer en ${espece}.`,
        "Lire la scène",
        "Lire la scène",
      );
  }
}

/** La photo d'une activité : son lieu s'il est écrit quelque part dans
 *  « Fleuve Paisible, au bord de l'eau », sinon celle de sa sorte. */
export function paysage(l: LigneDeVie): string {
  const lieu = (l.lieu ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return PHOTOS.find((p) => `-${lieu}-`.includes(`-${p}-`)) ?? SORTES[l.quoi];
}

/** Le groupe d'une nouvelle arrivée : son Pokémon l'accueille. */
export function groupeAccueillant(l: LigneDeVie): string | null {
  return l.quoi === "bienvenue" && l.detail !== null && Object.hasOwn(GROUPES, l.detail)
    ? l.detail
    : null;
}

/** Les initiales, quand il n'y a pas d'avatar : deux au plus. */
export function initiales(pseudo: string): string {
  const mots = pseudo.split(/[\s'-]+/).filter((m) => m !== "");
  const lettres = mots.length > 1
    ? [mots[0], mots[mots.length - 1]].map((m) => [...m][0])
    : [...(mots[0] ?? "?")].slice(0, 2);
  return lettres.join("").toLocaleUpperCase("fr");
}

// ── le jour et l'heure ──────────────────────────────────────────────
//
//  « J'ai du mal à comprendre la lecture horaire » — 24 décembre. Plus
//  d'écart (« il y a 3 h ») : l'heure exacte, une seule colonne, de la
//  plus récente à la plus ancienne.
//
//  LE JOUR EST CELUI DE LA PERSONNE QUI LIT, pas celui du serveur :
//  « aujourd'hui » s'arrête à son minuit à elle.

const debutDuJour = (d: Date, decalage = 0): number =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + decalage).getTime();

export type Jour = "aujourdhui" | "hier";

export function jourDe(quand: Date, maintenant: Date): Jour | "avant" {
  const t = quand.getTime();
  if (t >= debutDuJour(maintenant)) return "aujourdhui";
  return t >= debutDuJour(maintenant, -1) ? "hier" : "avant";
}

/** « 15 h 50 », « 9 h 05 ». */
export function heureDite(d: Date): string {
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
}

/** « Aujourd'hui à 16 h 40 », « Hier à 22 h 10 », « Le 8 décembre à 9 h 05 ». */
export function quandDit(quand: Date, maintenant: Date): string {
  const jour = jourDe(quand, maintenant);
  const debut = jour === "aujourdhui"
    ? "Aujourd'hui"
    : jour === "hier"
    ? "Hier"
    : `Le ${quand.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;
  return `${debut} à ${heureDite(quand)}`;
}

export type VieDuJour = {
  readonly aujourdhui: readonly LigneDeVie[];
  readonly hier: readonly LigneDeVie[];
  /** La toute dernière activité, quel que soit son jour. */
  readonly derniere: LigneDeVie;
  /** L'onglet ouvert à l'arrivée ; `null` quand les deux jours sont
   *  vides — on ne montre alors que la dernière, avec sa date. */
  readonly ouvre: Jour | null;
};

/** `null` quand il ne s'est jamais rien passé. */
export function vieDuJour(brut: unknown, maintenant: Date): VieDuJour | null {
  const lignes = lignesDeVie(brut);
  if (lignes.length === 0) return null;
  const de = (j: Jour) => lignes.filter((l) => jourDe(l.quand, maintenant) === j);
  const [aujourdhui, hier] = [de("aujourdhui"), de("hier")];
  return {
    aujourdhui,
    hier,
    derniere: lignes[0],
    ouvre: aujourdhui.length > 0 ? "aujourdhui" : hier.length > 0 ? "hier" : null,
  };
}

/** Ce qui reste quand l'encart est replié, après la dernière activité. */
export function resteDit(vie: VieDuJour): string {
  if (vie.ouvre === null) return "";
  const n = (vie.ouvre === "aujourdhui" ? vie.aujourdhui : vie.hier).length - 1;
  if (n < 1) return "";
  const quand = vie.ouvre === "hier" ? "hier" : "aujourd'hui";
  return n === 1 ? `Et une autre activité ${quand}.` : `Et ${n} autres activités ${quand}.`;
}
