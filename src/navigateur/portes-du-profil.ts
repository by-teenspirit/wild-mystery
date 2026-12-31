// ════════════════════════════════════════════════════════════════════
//  src/navigateur/portes-du-profil.ts — ses sujets, depuis son profil
//
//  COUVERT PAR : portes-du-profil.test.ts
//
//  « Ce serait cool d'avoir accès facilement à la présentation et à la
//  fiche de liens de la personne ici : /u8 » — 31 décembre 2026. La
//  base sait où sont ces sujets (0210) ; ici, ce qu'on en montre.
// ════════════════════════════════════════════════════════════════════

export type Porte = {
  readonly cle: "presentation" | "fiche" | "carte";
  readonly href: string;
  readonly nom: string;
  readonly dit: string;
};

const sujet = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;

/** Les portes du profil, dans l'ordre où on les cherche : qui est ce
 *  personnage, avec qui il joue, ce qu'il a dans son sac. Seulement
 *  celles qui existent. */
export function portesDepuis(brut: unknown): Porte[] {
  const o = brut as Record<string, unknown> | null;
  if (o === null || typeof o !== "object") return [];
  const portes: Porte[] = [];
  const pres = o.presentation as Record<string, unknown> | null | undefined;
  const p = sujet(pres?.sujet);
  if (p !== null) {
    portes.push({
      cle: "presentation",
      href: `/t${p}-`,
      nom: "Sa présentation",
      dit: pres?.validee === true ? "validée" : "en cours de validation",
    });
  }
  const f = sujet(o.fiche);
  if (f !== null) {
    portes.push({
      cle: "fiche",
      href: `/t${f}-`,
      nom: "Sa fiche de liens",
      dit: "liens, RP, famille",
    });
  }
  const c = sujet(o.carte);
  if (c !== null) {
    portes.push({
      cle: "carte",
      href: `/t${c}-`,
      nom: "Sa carte dresseur",
      dit: "équipe, sac, badges",
    });
  }
  return portes;
}
