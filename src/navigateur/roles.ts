// ════════════════════════════════════════════════════════════════════
//  src/navigateur/roles.ts — le bottin des rôles
//
//  « Est-ce que dans le répertoire des personnages, on peut avoir un
//  bottin des rôles pris qui marquent les champions, les personnages
//  jouables, les pré-liens du contexte & les rôles de la team ombre (avec
//  l'organigramme, ce serait plus propre). » — Callista, 29 décembre.
//
//  Les places sont écrites par `outils/roles.py` (0201) ; qui les tient,
//  par le staff depuis le coin du staff. Ce fichier lit `les_roles()` et
//  dit l'état de chaque place.
//
//  « T'occupe pas du nombre de places par rôle » : un rôle `plusieurs`
//  (les pré-liens, les sbires) n'est jamais complet, il dit qui l'a pris.
//
//  PURE : ni DOM, ni réseau.
// ════════════════════════════════════════════════════════════════════

export const FAMILLES = ["champion", "jouable", "pre-lien", "ombre"] as const;
export type Famille = typeof FAMILLES[number];

export type Tenu = {
  readonly id: number;
  readonly etat: "reserve" | "joue";
  readonly qui: string;
  readonly compte: number;
};

export type Role = {
  readonly cle: string;
  readonly famille: Famille;
  readonly groupe: string;
  readonly titre: string;
  readonly sousTitre: string;
  readonly pnj: boolean;
  readonly plusieurs: boolean;
  readonly tenus: readonly Tenu[];
};

export type EtatDuRole = "libre" | "reserve" | "joue" | "pnj" | "ouvert";

const MOTS: Record<EtatDuRole, string> = {
  libre: "Libre",
  reserve: "Réservé",
  joue: "Joué",
  pnj: "PNJ",
  ouvert: "Ouvert",
};

export function motDuRole(e: EtatDuRole): string {
  return MOTS[e];
}

const texte = (v: unknown): string => typeof v === "string" ? v.trim() : "";

/** Lit `les_roles()`. Une place mal formée est laissée de côté. */
export function rolesDepuis(brut: unknown): Role[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((r): Role[] => {
    if (r === null || typeof r !== "object") return [];
    const o = r as Record<string, unknown>;
    const famille = FAMILLES.find((f) => f === o.famille);
    const titre = texte(o.titre);
    if (famille === undefined || titre === "" || texte(o.cle) === "") return [];
    const tenus = (Array.isArray(o.tenus) ? o.tenus : []).flatMap((t): Tenu[] => {
      if (t === null || typeof t !== "object") return [];
      const x = t as Record<string, unknown>;
      const etat = x.etat === "joue" ? "joue" : x.etat === "reserve" ? "reserve" : null;
      if (etat === null) return [];
      return [{
        id: Number(x.id) || 0,
        etat,
        qui: texte(x.qui),
        compte: Number(x.compte) > 0 ? Number(x.compte) : 0,
      }];
    });
    return [{
      cle: texte(o.cle),
      famille,
      groupe: texte(o.groupe),
      titre,
      sousTitre: texte(o.sousTitre),
      pnj: o.pnj === true,
      plusieurs: o.plusieurs === true,
      tenus,
    }];
  });
}

/** L'état d'une place, tel que le bottin l'affiche. */
export function etatDuRole(r: Role): EtatDuRole {
  if (r.pnj) return "pnj";
  if (r.plusieurs) return "ouvert";
  const t = r.tenus[0];
  return t === undefined ? "libre" : t.etat;
}

/** Ce que la pastille d'une place dit sous son état : « pour Plumtys »,
 *  « par Erin Kavanagh », ou rien quand on ne sait pas qui. */
export function quiTient(t: Tenu): string {
  if (t.qui === "") return "";
  return t.etat === "reserve" ? `pour ${t.qui}` : `par ${t.qui}`;
}

export type Rangee = { readonly groupe: string; readonly roles: readonly Role[] };

/** Les places d'une famille, rangée par rangée, dans l'ordre reçu. */
export function rangees(roles: readonly Role[], famille: Famille): readonly Rangee[] {
  const ordre: string[] = [];
  const par = new Map<string, Role[]>();
  for (const r of roles) {
    if (r.famille !== famille) continue;
    if (!par.has(r.groupe)) {
      ordre.push(r.groupe);
      par.set(r.groupe, []);
    }
    par.get(r.groupe)?.push(r);
  }
  return ordre.map((groupe) => ({ groupe, roles: par.get(groupe) ?? [] }));
}

/** Les rôles à plat, pour « Tout chercher » et le compteur de l'onglet :
 *  une ligne par place tenue ou par personne d'un rôle à plusieurs. */
export function lignesDesRoles(
  roles: readonly Role[],
): readonly { quoi: string; qui: string; compte: number }[] {
  return roles.flatMap((r) =>
    r.tenus.map((t) => ({
      quoi: r.groupe !== "" && r.famille === "pre-lien" ? `${r.titre} · ${r.groupe}` : r.titre,
      qui: t.qui,
      compte: t.compte,
    }))
  );
}

/** Ce que le coin du staff dit d'un refus de la base (0201). */
export function refusDesRoles(code: string): string {
  const mots: Record<string, string> = {
    PAS_STAFF: "Seul le staff peut le faire.",
    ROLE_INCONNU: "Cette place n'existe plus : recharge la page.",
    ROLE_PNJ: "Cette place est tenue par le staff, elle ne se donne pas.",
    QUI: "Écris le nom du personnage ou le pseudo.",
    VISAGE: "Écris le visage à réserver.",
    POUR_QUI: "Écris pour qui tu le réserves.",
    DUREE: "La durée va de 1 à 365 jours.",
    VISAGE_JOUE: "Ce visage est déjà joué : il n'est plus à réserver.",
  };
  //  LE PLUS LONG D'ABORD : « VISAGE » est dans « VISAGE_JOUE ».
  const cle = Object.keys(mots).sort((a, b) => b.length - a.length)
    .find((k) => code.includes(k));
  return cle === undefined ? code : mots[cle];
}

/** Un visage réservé, tel que le staff le voit (`visages_reserves_du_staff`). */
export type VisageReserve = {
  readonly id: number;
  readonly faceclaim: string;
  readonly pour: string;
  readonly motif: string;
  readonly jusquAu: string;
};

export function visagesReservesDepuis(brut: unknown): VisageReserve[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((r): VisageReserve[] => {
    if (r === null || typeof r !== "object") return [];
    const o = r as Record<string, unknown>;
    const faceclaim = texte(o.faceclaim);
    const id = Number(o.id) || 0;
    if (faceclaim === "" || id === 0) return [];
    return [{
      id,
      faceclaim,
      pour: texte(o.pour),
      motif: texte(o.motif),
      jusquAu: texte(o.jusquAu),
    }];
  });
}

/** « jusqu'au 5 janvier », dit en français, ou rien si la date est illisible. */
export function finEnClair(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `jusqu'au ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;
}
