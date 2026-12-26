// ════════════════════════════════════════════════════════════════════
//  src/navigateur/panneau-staff-onglets.ts
//  Ce que les onglets du panneau décident, sans toucher au DOM.
//
//  « On part sur la B » — 25 décembre : le panneau en quatre onglets,
//  La relève · À ranger · À répondre · Membres. Ici vivent les choix
//  qui n'ont rien à voir avec le balisage : qui la recherche propose,
//  si un sujet attend le staff, ce que dit le bouton « Offrir », et la
//  couleur du point de la relève.
// ════════════════════════════════════════════════════════════════════

import {
  cadenceEnClair,
  dureeEnClair,
  type EtatDeLaReleve,
  type TacheJugee,
} from "../domaine/etat-de-la-releve.ts";
import { numeroDeMembre } from "./panneau-staff.ts";

export type Membre = {
  readonly forumUserId: number;
  readonly pseudo: string;
  /** L'avatar du compte, tel que la liste des membres du forum le sert. */
  readonly avatar?: string | null;
  /** Faux pour un compte que la base ne connaît pas encore : inscrit sur
   *  le forum, pas encore validé. */
  readonly enJeu?: boolean;
};

export type MembresDuForum = {
  readonly membres: readonly Membre[];
  /** Les comptes qui répondent au nom du staff, comptes de service
   *  compris (0164). */
  readonly staff: ReadonlySet<number>;
};

/** La réponse de `membres_pour_le_staff`, ou nul si elle est illisible. */
export function lireLesMembres(brut: unknown): MembresDuForum | null {
  if (typeof brut !== "object" || brut === null) return null;
  const d = brut as { membres?: unknown; staff?: unknown };
  if (!Array.isArray(d.membres) || !Array.isArray(d.staff)) return null;
  const membres: Membre[] = [];
  for (const m of d.membres) {
    if (typeof m !== "object" || m === null) return null;
    const { forumUserId, pseudo } = m as Record<string, unknown>;
    if (!Number.isInteger(forumUserId) || typeof pseudo !== "string") return null;
    membres.push({ forumUserId: forumUserId as number, pseudo });
  }
  return {
    membres,
    staff: new Set(d.staff.filter((n): n is number => Number.isInteger(n))),
  };
}

/** La liste du forum et celle de la base, en une.
 *
 *  « tu dois aussi afficher les membres qui ne sont pas encore validés »
 *  — 26 décembre. La base ne connaît que les personnages validés ; le
 *  forum connaît tout le monde, avec son avatar. Le nom du FORUM gagne :
 *  c'est celui que le staff tape, et il peut avoir été corrigé depuis
 *  la validation. Un compte que seule la base connaît reste dans la
 *  liste : si la page des membres n'a pas répondu, on cherche quand
 *  même. */
export function reunirLesMembres(
  duForum: readonly Membre[],
  deLaBase: readonly Membre[],
): Membre[] {
  const enBase = new Map(deLaBase.map((m) => [m.forumUserId, m]));
  const vus = new Set<number>();
  const tous: Membre[] = [];
  for (const m of duForum) {
    if (vus.has(m.forumUserId)) continue;
    vus.add(m.forumUserId);
    tous.push({ ...m, avatar: m.avatar ?? null, enJeu: enBase.has(m.forumUserId) });
  }
  for (const m of deLaBase) {
    if (vus.has(m.forumUserId)) continue;
    vus.add(m.forumUserId);
    tous.push({ ...m, avatar: m.avatar ?? null, enJeu: true });
  }
  return tous.sort((a, b) => a.pseudo.localeCompare(b.pseudo, "fr"));
}

/** Sans accents ni majuscules : « éri » trouve « Erin ». */
export function plie(texte: string): string {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Les membres que la recherche propose.
 *
 *  LE DÉBUT DE N'IMPORTE QUEL MOT du nom : « Win » et « Sain » trouvent
 *  tous deux Winifred Sainclair. Un numéro, ou `/u7`, trouve le compte
 *  qui le porte — c'est ce que le panneau acceptait seul jusqu'ici. */
export function membresTrouves(
  membres: readonly Membre[],
  saisi: string,
  auPlus = 8,
): Membre[] {
  const numero = numeroDeMembre(saisi);
  if (numero !== null) return membres.filter((m) => m.forumUserId === numero);
  const cherche = plie(saisi.trim());
  if (cherche === "") return [];
  return membres
    .filter((m) => plie(m.pseudo).split(/[\s'-]+/).some((mot) => mot.startsWith(cherche)))
    .slice(0, auPlus);
}

/** Le nom coupé en trois, pour mettre en gras ce qui a été tapé. */
export function decoupe(
  pseudo: string,
  saisi: string,
): { avant: string; gras: string; apres: string } {
  const cherche = plie(saisi.trim());
  const plie_ = plie(pseudo);
  if (cherche === "") return { avant: pseudo, gras: "", apres: "" };
  let i = plie_.startsWith(cherche) ? 0 : -1;
  if (i < 0) {
    const m = new RegExp(`[\\s'-]${cherche.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`)
      .exec(plie_);
    i = m === null ? -1 : m.index + 1;
  }
  if (i < 0) return { avant: pseudo, gras: "", apres: "" };
  return {
    avant: pseudo.slice(0, i),
    gras: pseudo.slice(i, i + cherche.length),
    apres: pseudo.slice(i + cherche.length),
  };
}

/** Le dernier message d'un sujet suivi. */
export type DernierMessage = {
  readonly auteur: number | null;
  readonly nom: string;
  readonly lien: string;
};

/** Le sujet attend-il le staff ?
 *
 *  OUI QUAND LE DERNIER MOT N'EST PAS AU STAFF. Un auteur qu'on ne
 *  sait pas lire compte comme un membre : mieux vaut un sujet de trop
 *  dans la liste qu'une question laissée sans réponse. */
export function attendLeStaff(
  dernier: DernierMessage | null,
  staff: ReadonlySet<number>,
): boolean {
  if (dernier === null) return false;
  return dernier.auteur === null || !staff.has(dernier.auteur);
}

export type Objet = { readonly slug: string; readonly nom: string };

/** Le catalogue des objets, lu de `/rest/v1/objet`. */
export function lireLesObjets(brut: unknown): Objet[] | null {
  if (!Array.isArray(brut)) return null;
  const objets: Objet[] = [];
  for (const o of brut) {
    if (typeof o !== "object" || o === null) return null;
    const { slug, nom } = o as Record<string, unknown>;
    if (typeof slug !== "string" || typeof nom !== "string") return null;
    objets.push({ slug, nom });
  }
  return objets.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/** L'objet nommé tel quel, sans accent ni majuscule près. */
export function objetNomme(objets: readonly Objet[], saisi: string): Objet | null {
  const cherche = plie(saisi.trim());
  return objets.find((o) => plie(o.nom) === cherche) ?? null;
}

/** Ce que le staff s'apprête à offrir, ou pourquoi on ne peut pas. */
export type Cadeau =
  | {
    readonly ok: true;
    readonly fonction: "offrir" | "retirer_des_pokedollars";
    readonly appel: Record<string, unknown>;
    readonly bouton: string;
  }
  | { readonly ok: false; readonly bouton: string; readonly manque: string };

const nombre = (n: number) => n.toLocaleString("fr-FR").replace(/\s/g, "\u202f");

/** Le cadeau tel que le formulaire le décrit.
 *
 *  LE BOUTON DIT EXACTEMENT CE QUI PART : « Offrir 500 Pokédollars à
 *  Winifred ». Un bouton « Offrir » tout court, sur une page qui verse
 *  de l'argent, se clique sans relire. */
export function decrireLeCadeau(f: {
  readonly forumUserId: number;
  readonly prenom: string;
  readonly quoi: "argent" | "objet" | "retrait";
  readonly montant: string;
  readonly objet: Objet | null;
  readonly quantite: string;
  readonly motif: string;
}): Cadeau {
  const motif = f.motif.trim();
  if (f.quoi === "argent" || f.quoi === "retrait") {
    const retrait = f.quoi === "retrait";
    const verbe = retrait ? "Retirer" : "Offrir";
    const n = Number(f.montant.trim());
    if (!Number.isInteger(n) || n < 1 || n > 1_000_000) {
      return {
        ok: false,
        bouton: verbe,
        manque: "Indique un montant entre 1 et 1 000 000.",
      };
    }
    const bouton = `${verbe} ${nombre(n)} Pokédollars à ${f.prenom}`;
    if (motif === "") {
      return { ok: false, bouton, manque: "Écris pourquoi : le motif est obligatoire." };
    }
    return {
      ok: true,
      fonction: retrait ? "retirer_des_pokedollars" : "offrir",
      bouton,
      appel: { forumUserId: f.forumUserId, pokedollars: n, motif },
    };
  }
  if (f.objet === null) {
    return { ok: false, bouton: "Offrir", manque: "Choisis un objet dans la liste." };
  }
  const q = Number(f.quantite.trim() === "" ? "1" : f.quantite.trim());
  if (!Number.isInteger(q) || q < 1 || q > 999) {
    return { ok: false, bouton: "Offrir", manque: "Indique une quantité entre 1 et 999." };
  }
  const bouton = `Offrir ${q} × ${f.objet.nom} à ${f.prenom}`;
  if (motif === "") {
    return { ok: false, bouton, manque: "Écris pourquoi : le motif est obligatoire." };
  }
  return {
    ok: true,
    fonction: "offrir",
    bouton,
    appel: { forumUserId: f.forumUserId, objet: f.objet.slug, quantite: q, motif },
  };
}

/** Ce qu'on dit une fois le cadeau arrivé. */
export function cadeauArrive(brut: unknown): string | null {
  if (typeof brut !== "object" || brut === null) return null;
  const d = brut as Record<string, unknown>;
  if (d.retire === true && typeof d.pokedollars === "number") {
    return `Retiré de son porte-monnaie : ${nombre(d.pokedollars)} Pokédollars` +
      (typeof d.solde === "number" ? ` (solde : ${nombre(d.solde)}).` : ".");
  }
  if (d.offert !== true) return null;
  if (typeof d.pokedollars === "number") {
    return `C'est dans son porte-monnaie : ${nombre(d.pokedollars)} Pokédollars` +
      (typeof d.solde === "number" ? ` (solde : ${nombre(d.solde)}).` : ".");
  }
  if (typeof d.nom === "string" && typeof d.quantite === "number") {
    return `C'est dans son sac : ${d.quantite} × ${d.nom}` +
      (typeof d.dansLeSac === "number" ? ` (${d.dansLeSac} en tout).` : ".");
  }
  return null;
}

/** Une médaille obtenue se retire-t-elle depuis le panneau ?
 *
 *  SEULEMENT CELLES DU STAFF (0165) : une médaille de la relève
 *  reviendrait au passage suivant. */
export function retirable(par: string): boolean {
  return par.startsWith("staff:");
}

/** Qui a décerné, en clair. */
export function parQui(par: string): string {
  if (par === "releve") return "par la relève";
  if (par.startsWith("staff:")) return `par ${par.slice("staff:".length)}`;
  return par === "main" ? "à la main" : `par ${par}`;
}

/** Ce qu'on dit une fois une médaille retirée.
 *
 *  CE QUI N'A PAS PU ÊTRE REPRIS SE DIT : le joueur a pu dépenser la
 *  récompense entre-temps, et le staff doit le savoir pour en parler
 *  avec lui. */
export function medailleRetiree(
  brut: unknown,
): { readonly texte: string; readonly complet: boolean } | null {
  if (typeof brut !== "object" || brut === null) return null;
  const d = brut as Record<string, unknown>;
  if (d.retiree !== true || typeof d.nom !== "string") return null;
  const repris = typeof d.pokedollarsRepris === "number" ? d.pokedollarsRepris : 0;
  const manquePd = typeof d.pokedollarsNonRepris === "number" ? d.pokedollarsNonRepris : 0;
  const manqueObjets = Array.isArray(d.objetsNonRepris)
    ? (d.objetsNonRepris as { nom?: unknown; objet?: unknown; quantite?: unknown }[])
      .map((o) => `${Number(o.quantite)} × ${String(o.nom ?? o.objet)}`)
    : [];
  let texte = `« ${d.nom} » est retirée` +
    (repris > 0 ? `, et ${nombre(repris)} Pokédollars sont repris.` : ".");
  const manques = [
    ...(manquePd > 0 ? [`${nombre(manquePd)} Pokédollars`] : []),
    ...manqueObjets,
  ];
  if (manques.length > 0) {
    texte += ` Pas pu être repris, déjà dépensé ou utilisé : ${manques.join(", ")}.`;
  }
  return { texte, complet: manques.length === 0 };
}

/** Le prénom, pour le bouton : « Winifred » plutôt que le nom entier. */
export function prenom(pseudo: string): string {
  return pseudo.trim().split(/\s+/)[0] ?? pseudo;
}

/** Le point de l'onglet « La relève » : rouge dès qu'il faut regarder. */
export function pointDeLaReleve(etat: EtatDeLaReleve | null): "bon" | "souci" | "inconnu" {
  if (etat === null) return "inconnu";
  if (etat.taches.length === 0) return "souci";
  if (etat.enErreur.length > 0 || etat.sArreteDevant !== null) return "souci";
  //  « Si ce message dit plus de 15 minutes » : trois passages manqués.
  if ((etat.depuisEnSecondes ?? Infinity) > 15 * 60) return "souci";
  return "bon";
}

/** Ce qu'une tâche dit d'elle-même, sous son nom.
 *
 *  « je comprends pas la phrase "il y a 2 jours que les autres" » — 26
 *  décembre. Une tâche dit maintenant son RETARD (« 2 j de retard »),
 *  ou son RYTHME quand elle ne tourne pas à chaque passage (« toutes
 *  les heures · il y a 55 min »), ou qu'elle est à jour. Une tâche en
 *  erreur ne dit rien ici : son erreur, écrite dessous, suffit. */
export function quandDeLaTache(t: TacheJugee): string | null {
  if (t.verdict === "en-erreur") return null;
  if (t.verdict === "en-retard") {
    const retard = `${dureeEnClair(t.retardEnSecondes)} de retard`;
    return t.cadenceEnSecondes === null
      ? retard
      : `${retard} · passe ${cadenceEnClair(t.cadenceEnSecondes)}`;
  }
  if (t.cadenceEnSecondes !== null) {
    return t.retardEnSecondes < 90
      ? `${cadenceEnClair(t.cadenceEnSecondes)} · à l'instant`
      : `${cadenceEnClair(t.cadenceEnSecondes)} · il y a ${dureeEnClair(t.retardEnSecondes)}`;
  }
  return "à jour";
}

/** Combien une tâche a traité, en clair : « 7 traités », pas « 7 ». */
export function compteDeLaTache(traites: number): string | null {
  return traites > 0 ? `${traites} traité${traites > 1 ? "s" : ""}` : null;
}
