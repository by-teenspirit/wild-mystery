// ════════════════════════════════════════════════════════════════════
//  src/navigateur/mes-rp-attente.ts
//
//  « Mes RP » rangé par ce qui m'attend (0173). Pur : aucun DOM.
//
//  « Pas de seuil » — 26 décembre. Rien ne s'allume parce qu'un RP
//  attend depuis tant de jours : chaque RP dit qui a écrit, et quand.
//  L'ordre suffit à dire ce qui presse.
// ════════════════════════════════════════════════════════════════════

import { etatVu, type LigneDeRp, rangerLesRp } from "./tableau-des-rp.ts";

/** Un lieu de Rhode, tel que `data/carte.json` le décrit. */
export type Lieu = {
  readonly forumId: number;
  readonly nom: string;
  readonly image: string;
  readonly type: string;
};

/** Un RP dont le sujet n'existe pas encore (`rp_projet`). */
export type Projet = {
  readonly id: string;
  readonly titre: string;
  readonly lieu: number | null;
  readonly note: string;
  readonly avec: readonly string[];
};

/** LES COMPTES QUI ÉCRIVENT POUR LE JEU, PAS POUR UN PERSONNAGE : ils
 *  postent les fouilles et les reçus. Ils ne sont pas des partenaires,
 *  et « ton partenaire le plus fréquent » ne doit jamais être Arceus. */
export const VOIX_DU_JEU: readonly string[] = ["arceus", "maître du jeu"];

export function estUneVoixDuJeu(pseudo: string): boolean {
  return VOIX_DU_JEU.includes(pseudo.trim().toLowerCase());
}

/** Sans accents ni majuscules : « mon » trouve « Montagnes ». */
export function plie(texte: string): string {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Le lieu d'un RP : celui du forum dès que la relève l'a écrit, sinon
 *  celui qu'on a choisi en l'ajoutant. */
export function lieuDuRp(
  l: Pick<LigneDeRp, "forumId" | "lieuChoisi">,
  lieux: ReadonlyMap<number, Lieu>,
): Lieu | null {
  const id = l.forumId > 0 ? l.forumId : (l.lieuChoisi ?? 0);
  return lieux.get(id) ?? null;
}

export type EtatDuReste = "prevu" | "solo" | "en-pause" | "abandonne" | "cloture";
export const ETATS_DU_RESTE: readonly EtatDuReste[] = [
  "prevu",
  "solo",
  "en-pause",
  "abandonne",
  "cloture",
];

export type Rangement = {
  readonly aMoi: readonly LigneDeRp[];
  readonly chezLesAutres: readonly LigneDeRp[];
  readonly reste: Readonly<Record<EtatDuReste, readonly LigneDeRp[]>>;
};

const temps = (l: LigneDeRp): number => l.dernierLe === null ? NaN : Date.parse(l.dernierLe);

/** Les trois parties de la page.
 *
 *  « À TOI D'ÉCRIRE », LE PLUS ANCIEN D'ABORD : c'est celui qui attend
 *  depuis le plus longtemps. Un RP où personne n'a écrit y est aussi —
 *  c'est à toi de l'ouvrir.
 *
 *  « CHEZ LES AUTRES », LE PLUS RÉCENT D'ABORD : c'est ce que tu viens
 *  d'envoyer, celui que tu cherches des yeux. */
export function rangerParAttente(lignes: readonly LigneDeRp[], monPseudo: string): Rangement {
  const aMoi: LigneDeRp[] = [];
  const chezLesAutres: LigneDeRp[] = [];
  const reste: Record<EtatDuReste, LigneDeRp[]> = {
    "prevu": [],
    "solo": [],
    "en-pause": [],
    "abandonne": [],
    "cloture": [],
  };
  for (const l of lignes) {
    if ((ETATS_DU_RESTE as readonly string[]).includes(l.etat)) {
      reste[l.etat as EtatDuReste].push(l);
      continue;
    }
    const vu = etatVu(l, monPseudo);
    if (vu === "a-l-autre") chezLesAutres.push(l);
    else aMoi.push(l);
  }
  const ancienDAbord = (a: LigneDeRp, b: LigneDeRp): number => {
    const ta = temps(a), tb = temps(b);
    if (Number.isNaN(ta) && Number.isNaN(tb)) return a.sujetId - b.sujetId;
    if (Number.isNaN(ta)) return 1;
    if (Number.isNaN(tb)) return -1;
    return ta - tb;
  };
  aMoi.sort(ancienDAbord);
  chezLesAutres.sort((a, b) => -ancienDAbord(a, b));
  return {
    aMoi,
    chezLesAutres,
    reste: {
      "prevu": rangerLesRp(reste.prevu),
      "solo": rangerLesRp(reste.solo),
      "en-pause": rangerLesRp(reste["en-pause"]),
      "abandonne": rangerLesRp(reste.abandonne),
      "cloture": rangerLesRp(reste.cloture),
    },
  };
}

/** Ce que la recherche garde : le titre, le lieu, les partenaires. */
export function trouveDansLeRp(
  l: LigneDeRp,
  texte: string,
  avec: readonly string[],
  lieux: ReadonlyMap<number, Lieu>,
): boolean {
  const cherche = plie(texte.trim());
  if (cherche === "") return true;
  const lieu = lieuDuRp(l, lieux);
  return [l.titre, l.forumNom, lieu?.nom ?? "", ...avec].some((x) => plie(x).includes(cherche));
}

export function trouveDansLeProjet(
  p: Projet,
  texte: string,
  lieux: ReadonlyMap<number, Lieu>,
): boolean {
  const cherche = plie(texte.trim());
  if (cherche === "") return true;
  const lieu = p.lieu === null ? null : lieux.get(p.lieu);
  return [p.titre, p.note, lieu?.nom ?? "", ...p.avec].some((x) => plie(x).includes(cherche));
}

/** « Ton jeu » : ce que la base sait compter, et rien d'autre.
 *
 *  Pas de « réponses ce mois » ni de délai moyen : la relève ne garde
 *  pas l'historique des messages. Pas de « premier RP » non plus : on
 *  ne sait pas quand un RP a commencé. Chaque chiffre vaut `null`
 *  quand il n'y a rien à dire — la tuile ne s'affiche pas. */
export type TonJeu = {
  readonly clotures: number;
  readonly enCours: number;
  readonly partenaires: number;
  readonly partenaireFrequent: { readonly pseudo: string; readonly rp: number } | null;
  readonly lieuFrequent: { readonly lieu: Lieu; readonly rp: number } | null;
  readonly lieuxVisites: number;
  readonly lieuxEnTout: number;
  readonly plusLong: { readonly titre: string; readonly reponses: number } | null;
  readonly reponses: number;
};

export function tonJeu(
  lignes: readonly LigneDeRp[],
  avecQui: (sujetId: number) => readonly string[],
  lieux: ReadonlyMap<number, Lieu>,
): TonJeu {
  const parPartenaire = new Map<string, { pseudo: string; rp: number }>();
  const parLieu = new Map<number, number>();
  let plusLong: { titre: string; reponses: number } | null = null;
  let reponses = 0;
  for (const l of lignes) {
    reponses += l.reponses;
    if (l.reponses > 0 && (plusLong === null || l.reponses > plusLong.reponses)) {
      plusLong = {
        titre: l.titre === "" ? `Sujet ${l.sujetId}` : l.titre,
        reponses: l.reponses,
      };
    }
    if (l.forumId > 0 && lieux.has(l.forumId)) {
      parLieu.set(l.forumId, (parLieu.get(l.forumId) ?? 0) + 1);
    }
    for (const p of new Set(avecQui(l.sujetId).map((x) => x.trim()))) {
      if (p === "" || estUneVoixDuJeu(p)) continue;
      const clef = p.toLowerCase();
      const deja = parPartenaire.get(clef);
      parPartenaire.set(clef, { pseudo: deja?.pseudo ?? p, rp: (deja?.rp ?? 0) + 1 });
    }
  }
  //  LE PLUS FRÉQUENT, ET À ÉGALITÉ LE PREMIER DANS L'ALPHABET : le même
  //  carnet doit dire la même chose d'une visite à l'autre.
  const partenaireFrequent = [...parPartenaire.values()]
    .sort((a, b) => b.rp - a.rp || a.pseudo.localeCompare(b.pseudo, "fr"))[0] ?? null;
  const lieuGagnant = [...parLieu.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  return {
    clotures: lignes.filter((l) => l.etat === "cloture").length,
    enCours: lignes.filter((l) => l.etat === "en-cours" || l.etat === "solo").length,
    partenaires: parPartenaire.size,
    partenaireFrequent,
    lieuFrequent: lieuGagnant === undefined
      ? null
      : { lieu: lieux.get(lieuGagnant[0])!, rp: lieuGagnant[1] },
    lieuxVisites: parLieu.size,
    lieuxEnTout: lieux.size,
    plusLong,
    reponses,
  };
}

/** Les initiales d'un pseudo, pour un visage qu'on n'a pas. */
export function initiales(pseudo: string): string {
  const mots = pseudo.trim().split(/\s+/).filter((m) => m !== "");
  if (mots.length === 0) return "?";
  return (mots[0][0] + (mots.length > 1 ? mots[mots.length - 1][0] : "")).toUpperCase();
}

/** « hier », « aujourd'hui », ou la date. */
export function quandEnMots(iso: string | null, maintenant: Date): string {
  if (iso === null) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const jour = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const ecart = Math.round((jour(maintenant) - jour(d)) / 86400000);
  if (ecart === 0) return "aujourd'hui";
  if (ecart === 1) return "hier";
  const memeAnnee = d.getFullYear() === maintenant.getFullYear();
  return "le " + d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    ...(memeAnnee ? {} : { year: "numeric" }),
  });
}

/** L'étiquette « À jour » / « À répondre ».
 *
 *  « est-ce que tu peux proposer un tag "à jour" ou "à répondre" » —
 *  26 décembre. Elle ne vaut que pour un RP qui vit : en cours, en pause
 *  ou en solo. Un prévu n'a pas commencé, un clos n'attend plus rien.
 *  En solo, la voix du jeu qui poste une fouille te rend la main : c'est
 *  à toi de répondre. */
export type Tour = "a-jour" | "a-repondre";

export function tourDuRp(
  l: Pick<LigneDeRp, "etat" | "dernierAuteur">,
  monPseudo: string,
): Tour | null {
  if (l.etat !== "en-cours" && l.etat !== "en-pause" && l.etat !== "solo") return null;
  if (l.dernierAuteur.trim() === "") return "a-repondre";
  return l.dernierAuteur.trim() === monPseudo.trim() ? "a-jour" : "a-repondre";
}

export const MOTS_DU_TOUR: Readonly<Record<Tour, string>> = {
  "a-jour": "À jour",
  "a-repondre": "À répondre",
};

/** Les tris de « Mes RP ». `defaut` garde l'ordre de chaque vue. */
export type Tri = "defaut" | "alpha" | "recent" | "ancien";
export const TRIS: readonly Tri[] = ["defaut", "alpha", "recent", "ancien"];

/** « pouvoir trier les rps : alphabétique, par ordre de dernière réponse
 *  (la mienne ou celle des autres) ». La dernière réponse est celle du
 *  sujet, qui qu'en soit l'auteur ; un RP sans message va à la fin. */
export function trierLesRp(lignes: readonly LigneDeRp[], tri: Tri): LigneDeRp[] {
  const copie = [...lignes];
  if (tri === "defaut") return copie;
  if (tri === "alpha") {
    return copie.sort((a, b) =>
      (a.titre || `Sujet ${a.sujetId}`).localeCompare(b.titre || `Sujet ${b.sujetId}`, "fr", {
        sensitivity: "base",
      })
    );
  }
  const signe = tri === "recent" ? -1 : 1;
  return copie.sort((a, b) => {
    const ta = temps(a), tb = temps(b);
    if (Number.isNaN(ta) && Number.isNaN(tb)) return a.sujetId - b.sujetId;
    if (Number.isNaN(ta)) return 1;
    if (Number.isNaN(tb)) return -1;
    return signe * (ta - tb);
  });
}
