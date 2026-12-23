// ════════════════════════════════════════════════════════════════════
//  src/domaine/demandes-de-rp.ts
//
//  Ce qu'un message de t311 demande, écrit par la page et relu par la
//  relève :
//
//      [[WM-PARTENAIRE:partenaire,<type>,<0|1>,<idée>,<avatar>]]
//      [[WM-PARTENAIRE:libre,<type>,<sujet>,<titre>,<lieu>,<avatar>]]
//
//  « ce serait bien qu'ils sélectionnent le type de rp, que ça affiche
//  leur demande dans le sujet principal » — 23 décembre 2026.
//
//  L'avatar, le titre et le lieu ne servent qu'à l'affichage : la page
//  qui écrit le message les connaît, le tableau les montre. Le texte
//  libre est encodé, comme au marché : Forumactif transforme `'` et
//  `)` en entités et en smileys.
// ════════════════════════════════════════════════════════════════════

export const TYPES_DE_RP = ["capture", "combat", "normal"] as const;
export type TypeDeRp = typeof TYPES_DE_RP[number];

export type DemandeDeRp =
  | {
    readonly quoi: "partenaire";
    readonly type: TypeDeRp;
    readonly contexte: boolean;
    /** Vide sans idée de contexte. */
    readonly idee: string;
    readonly avatar: string | null;
  }
  | {
    readonly quoi: "libre";
    readonly type: TypeDeRp;
    readonly sujetId: number;
    readonly titre: string;
    readonly lieu: string;
    readonly avatar: string | null;
  };

/** « Un champ assez long si la personne a vraiment un contexte
 *  précis. » */
export const IDEE_MAX = 3000;
export const TITRE_MAX = 160;
export const AVATAR_MAX = 500;

function encoder(texte: string): string {
  return encodeURIComponent(texte).replace(
    /[!'()*.~_-]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
  );
}

function decoder(brut: string | undefined): string {
  try {
    return decodeURIComponent(brut ?? "").trim();
  } catch {
    return "";
  }
}

/** Une adresse d'image qu'on peut montrer : `https://`, ou relative au
 *  forum. Tout le reste (`javascript:`, `data:`) est refusé. */
export function avatarSur(brut: string | null | undefined): string | null {
  const a = (brut ?? "").trim();
  if (a === "" || a.length > AVATAR_MAX) return null;
  if (/^https:\/\/[^\s"'<>]+$/i.test(a)) return a;
  if (/^\/[^/\s"'<>][^\s"'<>]*$/.test(a)) return a;
  return null;
}

function estUnType(t: string | undefined): t is TypeDeRp {
  return (TYPES_DE_RP as readonly string[]).includes(t ?? "");
}

/** Le marqueur d'une demande, à poser dans un message. */
export function ecrireLaDemande(d: DemandeDeRp): string {
  const avatar = encoder(avatarSur(d.avatar) ?? "");
  const champs = d.quoi === "partenaire"
    ? [
      d.type,
      d.contexte ? 1 : 0,
      encoder(d.contexte ? d.idee.trim().slice(0, IDEE_MAX) : ""),
      avatar,
    ]
    : [
      d.type,
      d.sujetId,
      encoder(d.titre.trim().slice(0, TITRE_MAX)),
      encoder(d.lieu.trim().slice(0, TITRE_MAX)),
      avatar,
    ];
  return `[[WM-PARTENAIRE:${[d.quoi, ...champs].join(",")}]]`;
}

const MARQUEUR = /\[\[WM-PARTENAIRE:([^\]]*)\]\]/;

/** La demande d'un message : `null` sans marqueur, `illisible` pour un
 *  marqueur abîmé. Une seule par message : la première. */
export function lireLaDemande(texte: string): DemandeDeRp | "illisible" | null {
  const m = MARQUEUR.exec(texte);
  if (m === null) return null;
  const [quoi, type, ...c] = m[1].split(",");
  if (!estUnType(type)) return "illisible";
  if (quoi === "partenaire") {
    if (c[0] !== "0" && c[0] !== "1") return "illisible";
    const contexte = c[0] === "1";
    return {
      quoi,
      type,
      contexte,
      idee: contexte ? decoder(c[1]).slice(0, IDEE_MAX) : "",
      avatar: avatarSur(decoder(c[2])),
    };
  }
  if (quoi === "libre") {
    if (!/^\d{1,9}$/.test(c[0] ?? "") || Number(c[0]) < 1) return "illisible";
    return {
      quoi,
      type,
      sujetId: Number(c[0]),
      titre: decoder(c[1]).slice(0, TITRE_MAX),
      lieu: decoder(c[2]).slice(0, TITRE_MAX),
      avatar: avatarSur(decoder(c[3])),
    };
  }
  return "illisible";
}
