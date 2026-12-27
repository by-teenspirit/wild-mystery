// ════════════════════════════════════════════════════════════════════
//  src/application/avantages.ts
//  Les avantages des six groupes : le badge, et ce qu'ils changent à la
//  clôture (0183).
//
//  « Un badge par exemple "groupe Keldeo", avec une 2e relance, ou Hoopa
//  avec +10 % à la clôture » — 27 décembre 2026.
//
//  LE BADGE NE DIT QUE CE QUI A EU LIEU. Il vient du journal
//  `avantage_joue`, écrit au moment du tirage, jamais d'une déduction
//  faite en postant.
// ════════════════════════════════════════════════════════════════════

import type { Effets } from "../domaine/cloture.ts";
import {
  DOUX_BONUS,
  MALIN_BONUS,
  MASCOTTE,
  multiplicateurDExperience,
  type Nature,
} from "../domaine/nature.ts";
import { echapper, joindre } from "./fiche-de-combat.ts";
import type { AvantageJoue, Avantages, PresentAuSujet } from "./ports.ts";

const NOM: Readonly<Record<Nature, string>> = {
  hardi: "Hardi",
  serieux: "Sérieux",
  malin: "Malin",
  doux: "Doux",
  brave: "Brave",
  jovial: "Jovial",
};

/** Le nom français, comme dans l'annexe des groupes : Uxie s'y appelle
 *  Créhelf. */
const EMBLEME: Readonly<Record<Nature, string>> = { ...MASCOTTE, serieux: "Créhelf" };

export type Badge = { readonly nature: Nature; readonly mot: string };

const POUR_CENT = (n: number): string => `${Math.round(n * 100)} %`;

/** La phrase du badge, ou `null` quand le journal n'en dit pas assez. */
export function badgeDe(a: AvantageJoue): Badge | null {
  const d = a.detail;
  const dit = (mot: string): Badge => ({ nature: a.nature, mot });
  switch (a.nature) {
    case "hardi":
      return dit(
        d.trouve === true
          ? "La première fouille n'avait rien donné : tu as fouillé une deuxième fois."
          : "Tu as fouillé une deuxième fois, sans plus de chance.",
      );
    case "serieux":
      return dit(
        d.second === true
          ? "Deux tirages de rareté : le second, plus rare, a été gardé."
          : "Deux tirages de rareté, le plus rare gardé.",
      );
    case "jovial":
      return dit("Tes chances de trouver un fossile sont doublées.");
    case "brave":
      return typeof d.pokemon === "string"
        ? dit(`${d.pokemon} aurait dû être K.O. : il tient un tour de plus, avec 1 PV.`)
        : null;
    default:
      return null;
  }
}

export function ecrireLeBadge(b: Badge): string {
  return `<p class="wm-avantage wm-avantage--${b.nature}">` +
    `<b class="wm-avantage__groupe">Groupe ${NOM[b.nature]} · ${EMBLEME[b.nature]}</b> ` +
    `<span class="wm-avantage__mot">${echapper(b.mot)}</span></p>`;
}

/** Pose les badges au bas de l'encadré, avant sa dernière fermeture. */
export function avecBadges(corps: string, badges: readonly Badge[]): string {
  if (badges.length === 0) return corps;
  const dits = joindre(badges.map(ecrireLeBadge));
  const fin = corps.lastIndexOf("</div>");
  return fin < 0 ? joindre([corps, dits]) : corps.slice(0, fin) + dits + corps.slice(fin);
}

/** Le corps d'une réponse, avec le badge de ce qui a servi.
 *
 *  UN JOURNAL QUI NE RÉPOND PAS NE RETIENT PAS LE MESSAGE : il part sans
 *  badge. */
export async function avecLesAvantages(
  corps: string,
  messageId: number,
  avantages: Avantages | null,
): Promise<string> {
  if (avantages === null) return corps;
  const joues = await avantages.duMessage(messageId).catch(() => []);
  return avecBadges(corps, joues.map(badgeDe).filter((b): b is Badge => b !== null));
}

/** Ce que Malin et Doux changent aux gains d'un joueur, à la clôture. */
export function gainsAvecAvantages(
  effets: Effets,
  joueurId: string,
  presents: readonly PresentAuSujet[],
): { readonly effets: Effets; readonly badges: readonly Badge[] } {
  const badges: Badge[] = [];
  const moi = presents.find((p) => p.joueurId === joueurId);
  let { xpParPokemon, pokedollars } = effets;

  const xp = moi === undefined || moi.nature === null
    ? 1
    : multiplicateurDExperience(moi.nature, moi.types);
  if (xp > 1 && xpParPokemon.size > 0) {
    xpParPokemon = new Map([...xpParPokemon].map(([id, gain]) => [id, Math.round(gain * xp)]));
    badges.push({
      nature: "malin",
      mot: `+${POUR_CENT(MALIN_BONUS)} d'expérience : six types différents dans ton équipe.`,
    });
  }

  //  À PLUSIEURS SEULEMENT, et sans cumul : deux Doux font +15 %, pas 32.
  const doux = presents.length < 2 ? undefined : presents.find((p) => p.nature === "doux");
  if (doux !== undefined && pokedollars > 0) {
    pokedollars = Math.round(pokedollars * (1 + DOUX_BONUS));
    badges.push({
      nature: "doux",
      mot: `+${
        POUR_CENT(DOUX_BONUS)
      } de pokédollars pour tout le monde, grâce à ${doux.pseudo}.`,
    });
  }
  return { effets: { ...effets, xpParPokemon, pokedollars }, badges };
}
