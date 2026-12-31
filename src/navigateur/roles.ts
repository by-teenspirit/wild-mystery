// ════════════════════════════════════════════════════════════════════
//  src/navigateur/roles.ts — le bottin des rôles
//
//  « Est-ce que dans le répertoire des personnages, on peut avoir un
//  bottin des rôles pris qui marquent les champions, les personnages
//  jouables, les pré-liens du contexte & les rôles du Groupe Ombre (avec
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

export const FAMILLES = ["champion", "jouable", "pre-lien", "ombre", "protection"] as const;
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
    NOM_VIDE: "Écris un prénom, un nom de famille, ou les deux.",
    NOM_LONG: "60 caractères au plus.",
    PRENOM_PORTE: "Ce prénom est déjà porté par un personnage validé.",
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

// ── chercher qui poser sur une place ────────────────────────────────
//
//  « Dans les rôles "qui" : permet de faire une recherche intuitive » —
//  29 décembre. On cherche parmi les personnages validés du répertoire,
//  SANS LES ACCENTS NI LES MAJUSCULES, par chaque mot tapé : « eri kav »
//  trouve Erin Kavanagh. Le pseudo de la joueuse et le visage comptent
//  aussi : on se souvient parfois de l'une ou de l'autre plutôt que du nom.

export type MembreTrouve = {
  readonly forumUserId: number;
  readonly nom: string;
  readonly avatar: string;
  /** Ce qui a fait trouver, quand ce n'est pas le nom : « joué par Ekko ». */
  readonly aussi: string;
};

export type Cherchable = {
  readonly forumUserId: number;
  readonly nom: string;
  readonly avatar: string;
  readonly faceclaim: string;
  readonly pseudoDeLaJoueuse: string;
};

const pli = (s: string): string =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim();

/** Les huit meilleurs, le début du nom d'abord, puis le début d'un mot,
 *  puis le reste.
 *
 *  UN CHAMP VIDE MONTRE LES PREMIERS NOMS : on voit tout de suite qu'on
 *  peut choisir (30 décembre, « y'a pas de recherche intuitive »). UNE
 *  SEULE LETTRE ne regarde que le début des mots du nom : « e » au milieu
 *  d'un mot, tout le monde en a un. */
export function chercherUnMembre(
  recherche: string,
  gens: readonly Cherchable[],
  combien = 8,
): readonly MembreTrouve[] {
  const mots = pli(recherche).split(" ").filter((m) => m !== "");
  const uneLettre = mots.join("").length < 2;
  const notes: { m: MembreTrouve; note: number }[] = [];
  for (const g of gens) {
    if (g.forumUserId <= 0 || g.nom === "") continue;
    const nom = pli(g.nom);
    const joueuse = pli(g.pseudoDeLaJoueuse);
    const visage = pli(g.faceclaim);
    const tout = `${nom} ${joueuse} ${visage}`;
    if (!mots.every((m) => tout.includes(m))) continue;
    const debuts = nom.split(" ");
    if (uneLettre && !mots.every((m) => debuts.some((d) => d.startsWith(m)))) continue;
    const note = mots.length === 0 || nom.startsWith(mots[0])
      ? 0
      : mots.every((m) => debuts.some((d) => d.startsWith(m)))
      ? 1
      : mots.every((m) => nom.includes(m))
      ? 2
      : 3;
    const aussi = note < 3
      ? ""
      : mots.every((m) => joueuse.includes(m)) && g.pseudoDeLaJoueuse !== ""
      ? `joué par ${g.pseudoDeLaJoueuse}`
      : g.faceclaim;
    notes.push({
      m: { forumUserId: g.forumUserId, nom: g.nom, avatar: g.avatar, aussi },
      note,
    });
  }
  return notes
    .sort((a, b) => a.note - b.note || a.m.nom.localeCompare(b.m.nom, "fr"))
    .slice(0, combien)
    .map((x) => x.m);
}

/** Les personnages de la base, PLUS les inscrits du forum qu'elle ne
 *  connaît pas encore. On réserve surtout pour des gens PAS ENCORE
 *  validés, et la recherche ne proposait que les autres (30 décembre). */
export function avecLesInscrits(
  gens: readonly Cherchable[],
  inscrits: readonly {
    readonly forumUserId: number;
    readonly pseudo: string;
    readonly avatar?: string | null;
  }[],
): readonly Cherchable[] {
  const connus = new Set(gens.map((g) => g.forumUserId));
  return [
    ...gens,
    ...inscrits.filter((i) => !connus.has(i.forumUserId)).map((i) => ({
      forumUserId: i.forumUserId,
      nom: i.pseudo,
      avatar: i.avatar ?? "",
      faceclaim: "",
      pseudoDeLaJoueuse: "",
    })),
  ];
}

/** La clé d'un nom, telle que `outils/roles.py` l'écrit : sans accents,
 *  en minuscules, des tirets à la place du reste. JUMELLE de `cle()`
 *  dans cet outil : les deux doivent rendre la même chose. */
export function cleDeRole(texte: string): string {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Une place, par sa clé. */
export function parCle(roles: readonly Role[]): ReadonlyMap<string, Role> {
  return new Map(roles.map((r) => [r.cle, r]));
}

/** L'état d'un poste écrit dans un sujet (t1002) : « poste pris »,
 *  « poste réservé », « poste vacant ». Mêmes mots que
 *  `outils/champions.py`, pour que rien ne saute à l'affichage. */
export function motDuPoste(r: Role): { readonly mot: string; readonly reserve: boolean } {
  const e = etatDuRole(r);
  if (e === "joue") return { mot: "poste pris", reserve: false };
  if (e === "reserve") return { mot: "poste réservé", reserve: true };
  return { mot: "poste vacant", reserve: false };
}

/** LE POSTE D'UN LIEN DÉJÀ COLLÉ, sans `data-wm-role` : chaque poste de
 *  t1002 mène au forum de son arène, et `arenes.json` dit lequel. On
 *  compare le NUMÉRO du forum — le reste de l'adresse est un titre que
 *  Forumactif peut réécrire. `null` : ce lien n'est pas celui d'une
 *  arène. */
export function cleDuPosteParAdresse(
  adresse: string,
  arenes: readonly { readonly slug: string; readonly forum: string }[],
): string | null {
  const numero = (a: string): string | null => {
    let chemin = a;
    try {
      chemin = new URL(a, "https://forum.invalid").pathname;
    } catch {
      return null;
    }
    return chemin.match(/^\/f(\d+)(?:-|$)/)?.[1] ?? null;
  };
  const n = numero(adresse);
  if (n === null) return null;
  const a = arenes.find((x) => numero(x.forum) === n);
  return a === undefined ? null : `champion:${a.slug}`;
}

/** `arenes.json` lu prudemment : seules les arènes qui ont un slug et un
 *  forum. */
export function arenesDepuis(
  brut: unknown,
): { readonly slug: string; readonly forum: string }[] {
  const liste = (brut as { arenes?: unknown } | null)?.arenes;
  if (!Array.isArray(liste)) return [];
  return liste.flatMap((a) => {
    const o = a as Record<string, unknown> | null;
    return o !== null && typeof o.slug === "string" && typeof o.forum === "string"
      ? [{ slug: o.slug, forum: o.forum }]
      : [];
  });
}

/** La police, les casernes et les rangers : le groupe d'une place est
 *  « Pyrite · Le bureau du shérif » (0212). */
export function villeEtService(
  groupe: string,
): { readonly ville: string; readonly service: string } {
  const [ville, ...reste] = groupe.split(" · ");
  return { ville, service: reste.join(" · ") };
}

/** Ce que l'annexe 16 écrit en face d'une place : son état, et qui la
 *  tient. */
export function tenueDeLaPlace(
  r: Role,
): { readonly etat: EtatDuRole; readonly mot: string; readonly qui: readonly string[] } {
  const etat = etatDuRole(r);
  return {
    etat,
    mot: motDuRole(etat),
    qui: r.tenus.filter((t) => t.qui !== "").map((t) =>
      r.plusieurs ? `${t.qui}${t.etat === "reserve" ? " (réservé)" : ""}` : quiTient(t)
    ),
  };
}
