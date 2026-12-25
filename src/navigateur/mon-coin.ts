// ════════════════════════════════════════════════════════════════════
//  src/navigateur/mon-coin.ts
//
//  « Mon coin » : le bloc-notes et les favoris d'un personnage (0160).
//  Pur — la lecture de la réponse, et ce qui fait une adresse ou un nom
//  de favori acceptable. La base refuse les mêmes choses.
// ════════════════════════════════════════════════════════════════════

export const NOTE_MAX = 20000;
export const NOM_MAX = 80;
export const ADRESSE_MAX = 500;
export const FAVORIS_MAX = 60;

export type Favori = { readonly id: string; readonly nom: string; readonly adresse: string };
export type MonCoin = {
  readonly note: string;
  readonly version: number;
  readonly favoris: readonly Favori[];
};

/** Une adresse qu'on accepte d'ouvrir : le web, ou une page du forum.
 *  Jamais `javascript:`, jamais `//ailleurs`. */
export function adresseOuvrable(brut: unknown): string | null {
  if (typeof brut !== "string") return null;
  const a = brut.trim();
  if (a === "" || a.length > ADRESSE_MAX) return null;
  return /^https?:\/\/[^\s"'<>]+$/.test(a) || /^\/([^/\s"'<>\\][^\s"'<>\\]*)?$/.test(a)
    ? a
    : null;
}

/** Ce que la personne a collé, remis d'aplomb.
 *
 *  Une page du forum devient relative — elle survivra à un changement
 *  de domaine — et perd ses jetons de session : un favori qui garderait
 *  `sid` ou `tid` garderait la session de qui l'a copié. « exemple.fr »
 *  sans protocole en reçoit un. */
export function adressePropre(saisie: string, origine: string): string | null {
  const a = saisie.trim();
  if (a === "" || /\s/.test(a)) return null;
  const avecProtocole = /^[a-z][a-z0-9+.-]*:/i.test(a) || a.startsWith("/")
    ? a
    : /^[^/]+\.[a-z]{2,}(\/|$|\?|#)/i.test(a)
    ? `https://${a}`
    : null;
  if (avecProtocole === null) return null;
  let u: URL;
  try {
    u = new URL(avecProtocole, origine);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username !== "" || u.password !== "") return null;
  const interne = u.origin === origine;
  if (interne) { for (const jeton of ["sid", "tid"]) u.searchParams.delete(jeton); }
  const propre = interne ? `${u.pathname}${u.search}${u.hash}` : u.href;
  return adresseOuvrable(propre.replaceAll("'", "%27"));
}

export function nomPropre(saisie: string): string {
  return [...saisie.replace(/\s+/g, " ").trim()].slice(0, NOM_MAX).join("").trim();
}

/** Le nom d'un favori né de la page qu'on lit : son titre, sans le
 *  compteur de messages « (1) » que le forum met devant. */
export function nomDeLaPage(titre: string): string {
  return nomPropre(titre.replace(/^\(\d+\)\s*/, "")) || "Une page du forum";
}

export function lireMonCoin(brut: unknown): MonCoin | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  if (typeof o.note !== "string" || !Array.isArray(o.favoris)) return null;
  return {
    note: o.note,
    version: typeof o.version === "number" ? o.version : 0,
    favoris: o.favoris.flatMap((f): Favori[] => {
      const x = (f ?? {}) as Record<string, unknown>;
      const adresse = adresseOuvrable(x.adresse);
      return typeof x.id === "string" && typeof x.nom === "string" && x.nom !== "" &&
          adresse !== null
        ? [{ id: x.id, nom: x.nom, adresse }]
        : [];
    }),
  };
}

/** D'où vient un favori, en un mot : « Sujet », « Boutique », le nom de
 *  l'autre site. L'adresse suffit, rien n'est demandé au réseau. */
export function provenance(adresse: string): string {
  if (!adresse.startsWith("/")) {
    try {
      return new URL(adresse).hostname.replace(/^www\./, "");
    } catch {
      return "Autre site";
    }
  }
  if (/^\/t(72|977)(p\d+)?-/.test(adresse)) return "Boutique";
  if (/^\/h17-/.test(adresse)) return "Mon carnet";
  if (/^\/t\d+/.test(adresse)) return "Sujet";
  if (/^\/[cf]\d+/.test(adresse)) return "Forum";
  if (/^\/h\d+/.test(adresse)) return "Annexe";
  if (/^\/(u\d+|profile)/.test(adresse)) return "Profil";
  if (/^\/privmsg/.test(adresse)) return "Messagerie";
  return "Page du forum";
}

/** La ligne du bandeau replié : « 5 favoris et une note. » */
export function resumeDuCoin(c: MonCoin): string {
  const n = c.favoris.length;
  const favoris = n === 0 ? "" : n === 1 ? "Un favori" : `${n} favoris`;
  const note = c.note.trim() !== "";
  if (favoris === "") {
    return note ? "Une note." : "Garde ici tes pages préférées et tes notes.";
  }
  return favoris + (note ? " et une note." : ".");
}
