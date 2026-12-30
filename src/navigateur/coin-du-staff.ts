// ════════════════════════════════════════════════════════════════════
//  src/navigateur/coin-du-staff.ts — ce que décide le coin du staff
//
//  « Est-ce que le panneau on peut en faire une annexe ? Avec toutes les
//  infos utiles dédiée au staff. » — 28 décembre 2026. Planches 5 à 8 de
//  « Le salon — maquettes ».
//
//  AUCUN DOM ICI. `module-coin-du-staff.ts` dessine, ce fichier décide :
//  · relire un signalement de t50 et une fiche de présentation pour
//    remplir le formulaire « Valider et lier » ;
//  · écrire le code d'une mission à poster, et dire à qui c'est le tour ;
//  · ranger les évents d'un mois en semaines.
// ════════════════════════════════════════════════════════════════════

import type { Fiche } from "./fiche.ts";
import { coupeLeNom } from "./signalement.ts";

const sansAccent = (s: string): string =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Du texte simple : sans balises, entités rendues, espaces réduits. */
export function texteSimple(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

// ── le signalement ──────────────────────────────────────────────────

/** Ce que le formulaire de t50 écrit quand personne n'a répondu : ce
 *  n'est pas une réponse (`signalement.ts`, INVITES). */
const INVITES = new Set([
  "reponse ici.",
  "reponse ici",
  "le nom du compte",
  "prenom",
  "nom de famille",
  "mettre le nom du createur le cas echeant.",
  "si tu habites un immeuble ou un hotel, sinon rien.",
  "oui ou non",
  "uc",
]);

function repondu(v: string): string {
  const t = v.trim();
  if (INVITES.has(sansAccent(t))) return "";
  if (sansAccent(t).startsWith("la ville, puis le lieu")) return "";
  return t;
}

/** Les réponses d'un message de signalement, par clé.
 *
 *  LES BALISES `<wmf-v-…>` SURVIVENT AU POSTAGE (mesuré le 30 novembre,
 *  `signalement.ts`) : on lit la clé, jamais l'étiquette, qui peut
 *  changer d'accent. Une réponse restée à l'invite est vide. */
export function valeursDuSignalement(corps: string): Readonly<Record<string, string>> {
  const sortie: Record<string, string> = {};
  for (const m of corps.matchAll(/<wmf-v-([a-z]+)[^>]*>([\s\S]*?)<\/wmf-v-\1>/gi)) {
    const v = repondu(texteSimple(m[2]));
    if (v !== "") sortie[m[1].toLowerCase()] = v;
  }
  //  LE LIEN DE LA PRÉSENTATION EST UN LIEN : on garde l'adresse.
  const lien = /<wmf-v-presentation[^>]*>[\s\S]*?href="([^"]*\/t\d+[^"]*)"/i.exec(corps);
  if (lien !== null) sortie.presentation = cheminDuSujet(lien[1]) ?? sortie.presentation ?? "";
  else if (sortie.presentation !== undefined) {
    sortie.presentation = cheminDuSujet(sortie.presentation) ?? "";
  }
  if (sortie.presentation === "") delete sortie.presentation;
  return sortie;
}

/** `/t123-titre` depuis une adresse entière, ou `null`. */
export function cheminDuSujet(adresse: string): string | null {
  const m = /\/t(\d+)(-[^?#\s"]*)?/.exec(adresse);
  return m === null ? null : `/t${m[1]}${m[2] ?? ""}`;
}

/** Les autres comptes nommés dans le signalement.
 *
 *  « Ozias, Zed et Erin », « Ozias / Zed », une ligne par compte : tout
 *  se coupe. « Aucun », « non », « - » ne sont pas des comptes. */
export function comptesNommes(texte: string): readonly string[] {
  const morceaux = texte.split(/\s*(?:,|;|\/|\+|&|\n|\bet\b)\s*/i)
    .map((m) => m.replace(/^@/, "").trim())
    .filter((m) => m !== "");
  const rien = new Set(["aucun", "aucune", "non", "-", "/", "rien", "pas encore", "nope"]);
  return [...new Set(morceaux.filter((m) => !rien.has(sansAccent(m))))];
}

/** Les six maisons, sous leur clé de base (0080). */
export const GROUPES = ["hardi", "serieux", "malin", "doux", "brave", "jovial"] as const;
export type Groupe = typeof GROUPES[number];

/** « Sérieux », « les doux », « Brave ! » → la clé, ou `""`. */
export function groupeDe(texte: string): Groupe | "" {
  const t = sansAccent(texte);
  return GROUPES.find((g) => new RegExp(`\\b${g}\\b`).test(t)) ?? "";
}

/** « Port-Amarée, la Brasserie du port » → la ville et le lieu. Une
 *  réponse sans virgule est un lieu sans ville. */
export function metierEtLieu(
  texte: string,
  villes: readonly string[],
): { readonly ville: string; readonly lieu: string } {
  const t = texte.trim();
  if (t === "") return { ville: "", lieu: "" };
  const v = villes.find((x) => sansAccent(t).startsWith(sansAccent(x)));
  if (v !== undefined) {
    return { ville: v, lieu: t.slice(v.length).replace(/^[\s,:·–-]+/, "").trim() };
  }
  const i = t.indexOf(",");
  return i < 0
    ? { ville: "", lieu: t }
    : { ville: t.slice(0, i).trim(), lieu: t.slice(i + 1).trim() };
}

// ── le formulaire « Valider et lier » ───────────────────────────────

export type Validation = {
  readonly forumUserId: number;
  readonly pseudo: string;
  readonly groupe: Groupe | "";
  readonly naissance: string;
  readonly origine: string;
  readonly statut: string;
  readonly metier: string;
  readonly lieuDuMetier: string;
  readonly villeDuMetier: string;
  readonly lieuDeVie: string;
  readonly typeDeLogement: string;
  readonly numeroDeLogement: string;
  readonly appartement: string;
  readonly faceclaim: string;
  readonly avatar: string;
  readonly starter: number;
  readonly especeDuStarter: string;
  readonly surnom: string;
  readonly talentId: number;
  /** Le talent tel qu'il est écrit dans la fiche, s'il l'est. */
  readonly talentEcrit: string;
  readonly niveau: string;
  readonly pseudoDeLaJoueuse: string;
  /** Le dire sur sa fiche : sa réponse au signalement, oui par défaut. */
  readonly direLaJoueuse: boolean;
  /** Les autres comptes, tels que le signalement les nomme. */
  readonly comptes: readonly string[];
  readonly presentation: string;
};

export const VALIDATION_VIDE: Validation = {
  forumUserId: 0,
  pseudo: "",
  groupe: "",
  naissance: "",
  origine: "",
  statut: "",
  metier: "",
  lieuDuMetier: "",
  villeDuMetier: "",
  lieuDeVie: "",
  typeDeLogement: "",
  numeroDeLogement: "",
  appartement: "",
  faceclaim: "",
  avatar: "",
  starter: 0,
  especeDuStarter: "",
  surnom: "",
  talentId: 0,
  talentEcrit: "",
  niveau: "5",
  pseudoDeLaJoueuse: "",
  direLaJoueuse: true,
  comptes: [],
  presentation: "",
};

/** Ce que la fiche dit du compagnon quand il n'a PAS de numéro.
 *
 *  `lireUneFiche` ne rend un starter que s'il a été choisi dans le menu.
 *  Tapé à la main, il est pourtant écrit au même endroit. */
export function starterEcrit(corps: string): {
  readonly espece: string;
  readonly surnom: string;
  readonly talent: string;
} {
  const lu = (clef: string) =>
    repondu(texteSimple(
      new RegExp(`<wmf-${clef}(?:\\s[^>]*)?>([\\s\\S]*?)</wmf-${clef}>`, "i").exec(corps)
        ?.[1] ?? "",
    ));
  return { espece: lu("s-espece"), surnom: lu("s-surnom"), talent: lu("s-talent") };
}

const premier = (...v: readonly (string | undefined)[]): string =>
  v.map((x) => repondu(texteSimple(x ?? ""))).find((x) => x !== "") ?? "";

/** Le formulaire rempli depuis le signalement et la fiche.
 *
 *  LE SIGNALEMENT GAGNE QUAND IL RÉPOND : c'est la réponse courte que le
 *  joueur a donnée exprès pour le répertoire, là où la fiche dit la même
 *  chose en prose (`signalement.ts`). La fiche comble ce qu'il laisse. */
export function validationDepuis(
  forumUserId: number,
  s: Readonly<Record<string, string>>,
  f: Fiche | null,
  villes: readonly string[],
  ecrit: ReturnType<typeof starterEcrit> = { espece: "", surnom: "", talent: "" },
): Validation {
  const i = f?.identite ?? {};
  const j = f?.joueur ?? {};
  const nom = premier(f?.nom, [s.prenom ?? "", s.famille ?? ""].join(" "));
  const ou = metierEtLieu(s.outravaille ?? "", villes);
  return {
    ...VALIDATION_VIDE,
    forumUserId,
    pseudo: nom,
    groupe: groupeDe(premier(s.groupe, j["j-groupe"])),
    naissance: premier(s.naissance, i.naissance),
    origine: premier(s.origine, i.origine),
    statut: premier(s.statut, i.statut),
    metier: premier(s.metier),
    lieuDuMetier: ou.lieu,
    villeDuMetier: ou.ville,
    lieuDeVie: premier(i["h-ville"], s.lieu),
    typeDeLogement: premier(s.logement, i["h-type"]),
    numeroDeLogement: (/\d+/.exec(premier(s.numero, i["h-numero"])) ?? [""])[0],
    appartement: (/\d+/.exec(premier(s.porte, i["h-appart"])) ?? [""])[0],
    faceclaim: premier(s.faceclaim, j["j-avatar"]),
    avatar: /^https:\/\//.test((f?.avatar ?? "").trim()) ? (f?.avatar ?? "").trim() : "",
    //  L'ESPÈCE VIENT DE LA FICHE QUAND ELLE Y EST : c'est elle qui porte
    //  le numéro que la base attend. La réponse au signalement ne sert
    //  qu'à la nommer quand la fiche ne l'a pas.
    starter: f?.starter?.especeId ?? 0,
    especeDuStarter: f?.starter?.espece || premier(ecrit.espece, s.starter),
    surnom: premier(s.surnom, f?.starter?.surnom, ecrit.surnom),
    talentId: f?.starter?.talentId ?? 0,
    talentEcrit: premier(f?.starter?.talent, ecrit.talent),
    pseudoDeLaJoueuse: premier(s.joueuse, j["j-pseudo"]),
    direLaJoueuse: !/^\s*non\b/i.test(s.dire ?? ""),
    comptes: comptesNommes(s.comptes ?? ""),
    presentation: s.presentation ?? "",
  };
}

/** Ce qui manque pour valider, en clair. Vide : on peut valider. */
export function ceQuiManqueAValider(v: Validation): readonly string[] {
  const manque: string[] = [];
  if (!(v.forumUserId > 0)) manque.push("le numéro du compte");
  if (v.pseudo.trim() === "") manque.push("le pseudo");
  if (v.groupe === "") manque.push("le groupe");
  //  UN NOM SANS NUMÉRO NE DONNE RIEN, et la validation passait quand
  //  même : la personne arrivait sans Pokémon, sans un mot.
  if (v.starter <= 0 && v.especeDuStarter.trim() !== "") {
    manque.push("un Pokémon de départ reconnu");
  }
  const n = Number(v.niveau);
  if (v.starter > 0 && !(Number.isInteger(n) && n >= 1 && n <= 100)) {
    manque.push("un niveau entre 1 et 100");
  }
  return manque;
}

/** Ce que la validation a vraiment donné, dit après coup.
 *
 *  « J'ai validé Ozias : je dois voir déjà son Pokémon dans son équipe,
 *  non ? » — 29 décembre. Il n'avait rien : la base ne donne le kit
 *  (argent, Balls, Potions) QU'AVEC un Pokémon de départ, et l'écran
 *  annonçait l'inverse. */
export function ceQuiAEteDonne(
  r: Readonly<Record<string, unknown>>,
): { readonly dit: string; readonly recu: boolean } {
  if (r.dote === true) {
    return {
      dit: "Donné : son Pokémon de départ, 10 Poké Balls, 10 Potions et 1 000 ₽. " +
        "C'est déjà dans son carnet.",
      recu: true,
    };
  }
  if (r.dejaDote === true) {
    return { dit: "Son kit de départ lui avait déjà été donné : rien de plus.", recu: true };
  }
  return {
    dit: "Rien n'a été donné : ni Pokémon, ni Poké Balls, ni argent. Choisis son Pokémon de " +
      "départ ci-dessus et valide encore, il recevra tout.",
    recu: false,
  };
}

/** L'appel à `valider_depuis_le_staff`. Un champ vide n'est pas envoyé :
 *  « UN CHAMP ABSENT NE VIDE PAS CELUI QUI EST LÀ » (0041). */
export function appelDeValidation(
  v: Validation,
  extra: {
    readonly courriel: string;
    readonly autresComptes: readonly number[];
    readonly viventEnsemble: boolean;
    readonly direLaJoueuse: boolean;
  },
): Record<string, unknown> {
  const p: Record<string, unknown> = { forumUserId: v.forumUserId };
  const texte: [string, string][] = [
    ["pseudo", v.pseudo],
    ["groupe", v.groupe],
    ["naissance", v.naissance],
    ["origine", v.origine],
    ["statut", v.statut],
    ["metier", v.metier],
    ["lieuDuMetier", v.lieuDuMetier],
    ["villeDuMetier", v.villeDuMetier],
    ["lieuDeVie", v.lieuDeVie],
    ["typeDeLogement", v.typeDeLogement],
    ["numeroDeLogement", v.numeroDeLogement],
    ["appartement", v.appartement],
    ["faceclaim", v.faceclaim],
    ["avatar", v.avatar],
    ["surnom", v.surnom],
    ["pseudoDeLaJoueuse", v.pseudoDeLaJoueuse],
    ["courriel", extra.courriel],
  ];
  for (const [k, val] of texte) if (val.trim() !== "") p[k] = val.trim();
  if (v.starter > 0) {
    p.starter = v.starter;
    if (v.talentId > 0) p.talentId = v.talentId;
    p.niveau = Number(v.niveau);
  }
  if (extra.autresComptes.length > 0) p.autresComptes = [...extra.autresComptes];
  if (extra.viventEnsemble) p.viventEnsemble = true;
  if (!extra.direLaJoueuse) p.direLaJoueuse = false;
  return p;
}

/** Le refus de la base, dit pour le staff. */
export function refusDeValidation(code: string): string {
  const dits: Record<string, string> = {
    LOGEMENT_PRIS: "Ce numéro est déjà pris dans cette ville. Coche « Ils vivent ensemble » " +
      "si c'est voulu, sinon choisis un autre numéro.",
    ADRESSES_DIFFERENTES:
      "Ses autres comptes n'ont pas la même adresse e-mail : ils ouvrent deux carnets. " +
      "Retire celui qui n'est pas à elle, ou demande-lui lequel garder.",
    COMPTES_INCONNUS: "Un des autres comptes n'est pas dans la base.",
    GROUPE_INCONNU: "Ce groupe n'existe pas.",
    STARTER_INCONNU:
      "La base ne connaît pas encore ce Pokémon : une migration reste à passer " +
      "dans Supabase. La fiche, elle, est bonne.",
    STARTER_PAS_UNE_FORME_DE_BASE: "Le Pokémon de départ doit être une forme de base.",
    NIVEAU_HORS_BORNES: "Le niveau va de 1 à 100.",
    NUMERO_HORS_BORNES: "Les numéros vont de 1 à 9999.",
    PSEUDO_MANQUANT: "Il faut le pseudo du personnage.",
    PAS_STAFF: "Seul le staff peut valider.",
  };
  return dits[code] ?? code;
}

// ── les missions ────────────────────────────────────────────────────

export type Mission = {
  readonly id: number;
  readonly pour: number;
  readonly pseudo: string;
  readonly pnj: string;
  readonly titre: string;
  readonly texte: string;
  readonly zone: string;
  readonly objectif: string;
  readonly recompense: string;
  readonly sujet: string;
  readonly etat: "brouillon" | "postee" | "finie";
  /** Quand elle a été confirmée finie, en ISO ; `""` sinon. */
  readonly finieLe?: string;
};

export function missionsDepuis(brut: unknown): Mission[] {
  const liste = typeof brut === "object" && brut !== null
    ? (brut as Record<string, unknown>).missions
    : null;
  if (!Array.isArray(liste)) return [];
  const t = (x: unknown) => (typeof x === "string" ? x : "");
  return liste.flatMap((m): Mission[] => {
    if (typeof m !== "object" || m === null) return [];
    const o = m as Record<string, unknown>;
    const etat = o.etat === "postee" || o.etat === "finie" ? o.etat : "brouillon";
    const id = Number(o.id);
    if (!(id > 0)) return [];
    return [{
      id,
      pour: Number(o.pour) || 0,
      pseudo: t(o.pseudo),
      pnj: t(o.pnj),
      titre: t(o.titre),
      texte: t(o.texte),
      zone: t(o.zone),
      objectif: t(o.objectif),
      recompense: t(o.recompense),
      sujet: cheminDuSujet(t(o.sujet)) ?? "",
      etat,
      ...(t(o.finieLe) === "" ? {} : { finieLe: t(o.finieLe) }),
    }];
  });
}

export type Tour = "a-nous" | "a-elle" | "inconnu";

/** À qui c'est le tour dans le sujet de la mission.
 *
 *  LE DERNIER MESSAGE DIT TOUT : s'il est du joueur, le staff doit
 *  répondre ; sinon, on attend le joueur. */
export function tourDeLaMission(m: Mission, dernierAuteur: number | null): Tour {
  if (m.etat !== "postee" || dernierAuteur === null) return "inconnu";
  return dernierAuteur === m.pour ? "a-nous" : "a-elle";
}

const attribut = (v: string): string =>
  v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Le titre du sujet : « [Mission] Le phare ». */
export function titreDeMission(m: Pick<Mission, "titre">): string {
  return `[Mission] ${m.titre.trim()}`;
}

/** Le message à poster depuis le compte du maître du jeu.
 *
 *  LE GABARIT EST CELUI DES PNJ (`module-pnj.ts`) : le profil devient le
 *  PNJ, et le bloc mission dit pour qui et où. LA RÉCOMPENSE N'Y EST PAS :
 *  elle est notée pour le staff seul. */
export function codeDeMission(m: Mission, numero: number): string {
  const corps = [
    m.texte.trim(),
    m.objectif.trim() === "" ? "" : `Objectif : ${m.objectif.trim()}`,
  ]
    .filter((x) => x !== "").join("\n\n");
  const mission = `<div data-wm-mission="${String(numero).padStart(3, "0")}"` +
    ` data-wm-pour="${attribut(m.pseudo)}"` +
    (m.zone.trim() === "" ? "" : ` data-wm-ou="${attribut(m.zone.trim())}"`) +
    `>\n${corps}\n</div>`;
  return m.pnj.trim() === ""
    ? mission
    : `<div data-wm-pnj="${attribut(m.pnj.trim())}">\n${mission}\n</div>`;
}

// ── le calendrier ───────────────────────────────────────────────────

export type Sorte = "event" | "concours" | "maj";
export type Evenement = {
  readonly id: number;
  readonly titre: string;
  readonly du: string;
  readonly au: string;
  readonly sorte: Sorte;
  readonly description: string;
  readonly sujet: string;
  readonly visible: boolean;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function evenementsDepuis(brut: unknown): Evenement[] {
  if (!Array.isArray(brut)) return [];
  const t = (x: unknown) => (typeof x === "string" ? x : "");
  return brut.flatMap((e): Evenement[] => {
    if (typeof e !== "object" || e === null) return [];
    const o = e as Record<string, unknown>;
    const du = t(o.du).slice(0, 10);
    const au = t(o.au).slice(0, 10) || du;
    if (!DATE.test(du) || !DATE.test(au) || t(o.titre) === "") return [];
    const sorte: Sorte = o.sorte === "concours" || o.sorte === "maj" ? o.sorte : "event";
    return [{
      id: Number(o.id) || 0,
      titre: t(o.titre),
      du,
      au,
      sorte,
      description: t(o.description),
      sujet: cheminDuSujet(t(o.sujet)) ?? "",
      visible: o.visible !== false,
    }];
  });
}

export const NOMS_DES_SORTES: Readonly<Record<Sorte, string>> = {
  event: "Évent",
  concours: "Concours",
  maj: "Mise à jour",
};

export const MOIS = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
] as const;

/** `2027-01-05` — sans fuseau : un jour est un jour. */
export function isoDuJour(annee: number, mois: number, jour: number): string {
  const d = new Date(Date.UTC(annee, mois, jour));
  return d.toISOString().slice(0, 10);
}

export type Case = {
  readonly iso: string;
  readonly jour: number;
  /** Faux pour les jours des mois voisins qui complètent les semaines. */
  readonly duMois: boolean;
  readonly evenements: readonly Evenement[];
};

/** Le mois en semaines du lundi au dimanche, avec ses évents. */
export function grilleDuMois(
  annee: number,
  mois: number,
  evenements: readonly Evenement[],
): readonly (readonly Case[])[] {
  const premier = new Date(Date.UTC(annee, mois, 1));
  const decalage = (premier.getUTCDay() + 6) % 7;
  const semaines: Case[][] = [];
  let jour = 1 - decalage;
  const dernier = new Date(Date.UTC(annee, mois + 1, 0)).getUTCDate();
  while (jour <= dernier) {
    const semaine: Case[] = [];
    for (let k = 0; k < 7; k++, jour++) {
      const d = new Date(Date.UTC(annee, mois, jour));
      const iso = d.toISOString().slice(0, 10);
      semaine.push({
        iso,
        jour: d.getUTCDate(),
        duMois: d.getUTCMonth() === mois,
        evenements: evenements.filter((e) => e.du <= iso && iso <= e.au),
      });
    }
    semaines.push(semaine);
  }
  return semaines;
}

/** « du 12 au 14 janvier », « le 20 janvier ». */
export function datesEnClair(e: Pick<Evenement, "du" | "au">): string {
  const dit = (iso: string) => {
    const [, m, j] = iso.split("-").map(Number);
    return { j, m: MOIS[m - 1].toLowerCase() };
  };
  const a = dit(e.du);
  if (e.au === e.du) return `le ${a.j} ${a.m}`;
  const b = dit(e.au);
  return a.m === b.m ? `du ${a.j} au ${b.j} ${b.m}` : `du ${a.j} ${a.m} au ${b.j} ${b.m}`;
}

/** Les évents à venir à partir de ce jour, les plus proches d'abord. */
export function aVenir(evenements: readonly Evenement[], aujourdhui: string): Evenement[] {
  return evenements.filter((e) => e.au >= aujourdhui)
    .sort((a, b) => a.du.localeCompare(b.du) || a.id - b.id);
}

/** Le nom de la personne depuis la fiche, pour la liste des signalements. */
export function nomDuSignalement(s: Readonly<Record<string, string>>, repli: string): string {
  const n = [s.prenom ?? "", s.famille ?? ""].join(" ").trim();
  return n === "" ? repli : coupeLeNom(n).prenom === "" ? repli : n;
}

// ── les smileys du mot du staff ─────────────────────────────────────
//
//  « Ajoute la possibilité d'utiliser des smileys quand on écrit le
//  message pour valider une présentation » — 29 décembre. Des emoji, et
//  pas les images de Forumactif : ils passent tels quels dans le message
//  copié, dans l'aperçu, et dans n'importe quel éditeur.

export const SMILEYS = [
  "😊",
  "😄",
  "😁",
  "🥰",
  "😍",
  "😉",
  "😎",
  "🤩",
  "🥳",
  "😇",
  "🤗",
  "😌",
  "😂",
  "😅",
  "🥹",
  "😢",
  "😮",
  "🤔",
  "😏",
  "😈",
  "❤️",
  "💖",
  "✨",
  "🌟",
  "🎉",
  "🎊",
  "🔥",
  "🌙",
  "🌸",
  "🍀",
  "👋",
  "👏",
  "🙌",
  "💪",
  "🙏",
  "👀",
  "⚡",
  "🌊",
  "🍂",
  "❄️",
] as const;

/** Pose `ajout` à la place de la sélection, et rend le texte et la place
 *  du curseur, juste après ce qu'on a posé. */
export function insererAuCurseur(
  texte: string,
  debut: number,
  fin: number,
  ajout: string,
): { readonly texte: string; readonly curseur: number } {
  const a = Math.max(0, Math.min(debut, texte.length));
  const b = Math.max(a, Math.min(fin, texte.length));
  return { texte: texte.slice(0, a) + ajout + texte.slice(b), curseur: a + ajout.length };
}
