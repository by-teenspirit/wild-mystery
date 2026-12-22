// ════════════════════════════════════════════════════════════════════
//  src/navigateur/jauge-d-experience.ts
//
//  Ce que le gain d'un sujet fait à la jauge d'un Pokémon, niveau par
//  niveau.
//
//  « Pour les gains, montre le niveau du pokémon, ce qu'il a gagné en
//  xp sur une jauge et combien de niveaux » — 22 décembre, pour le
//  bilan du sujet en écran de fin de combat.
//
//  ── POURQUOI PAS `gainDExperience` DU RÉCAPITULATIF ─────────────────
//
//  Elle ne connaît que le niveau en cours : `mon_sujet` lui rend les
//  deux bornes de ce niveau-là, et rien au-delà. Un gain qui fait
//  passer deux niveaux s'y lit « niveau suivant », et la barre s'arrête
//  au bord. Il faut la courbe entière pour dessiner un segment par
//  niveau traversé.
//
//  LA COURBE EST CELLE DU DOMAINE, `seuil()`, ET C'EST LA MÊME QU'EN
//  BASE : la fonction SQL du même nom est tenue égale à celle-ci par
//  les essais de contrat. Ce n'est pas une seconde formule.
// ════════════════════════════════════════════════════════════════════

import { NIVEAU_MAX, NIVEAU_MIN, seuil } from "../domaine/experience.ts";

/** Un niveau traversé, en pour cent de sa largeur.
 *
 *  `acquis` est ce que le Pokémon avait déjà AVANT le sujet ; `gagne`
 *  ce que le sujet y ajoute. Les deux ensemble ne dépassent pas 100.
 *
 *  `jusqua` n'existe que sur un segment PLIÉ : plusieurs niveaux
 *  entiers traversés d'un coup, dessinés comme un seul segment plein
 *  pour que la jauge garde une largeur lisible. */
export type SegmentDeJauge = {
  readonly niveau: number;
  readonly jusqua?: number;
  readonly acquis: number;
  readonly gagne: number;
};

export type JaugeDuGain = {
  readonly niveauAvant: number;
  readonly niveauApres: number;
  readonly niveauxGagnes: number;
  readonly segments: readonly SegmentDeJauge[];
  /** L'expérience qui manque avant le niveau d'après. `null` au
   *  niveau 100 : il n'y a plus de palier. */
  readonly resteAvantLeSuivant: number | null;
};

/** Au-delà, les niveaux entiers du milieu se plient en un segment.
 *
 *  QUATRE, PARCE QUE LA COLONNE EST ÉTROITE : à six segments dans
 *  300 px, chacun fait moins que son propre numéro. Le cas réel est
 *  un ou deux niveaux ; quatre couvre un long RP sans tasser. */
export const SEGMENTS_MAX = 4;

function borne(x: number, bas: number, haut: number): number {
  return Math.max(bas, Math.min(haut, x));
}

/** La jauge d'un gain, ou `null` quand les données ne la permettent
 *  pas — un niveau hors bornes, une expérience négative, un gain nul.
 *  L'appelant écrit alors le gain sans jauge : mieux vaut un « +285 XP »
 *  nu qu'une barre fausse. */
export function jaugeDuGain(niveau: number, xp: number, gain: number): JaugeDuGain | null {
  if (!Number.isInteger(niveau) || niveau < NIVEAU_MIN || niveau > NIVEAU_MAX) return null;
  if (!Number.isFinite(xp) || xp < 0) return null;
  if (!Number.isFinite(gain) || gain <= 0) return null;

  const apres = xp + gain;
  let niveauApres = niveau;
  while (niveauApres < NIVEAU_MAX && apres >= seuil(niveauApres + 1)) niveauApres++;

  const tous: SegmentDeJauge[] = [];
  for (let n = niveau; n <= niveauApres; n++) {
    //  AU NIVEAU 100 la jauge est pleine et ne mène nulle part : le
    //  gain compte pour le total, mais rien ne se remplit.
    if (n === NIVEAU_MAX) {
      tous.push({ niveau: n, acquis: 100, gagne: 0 });
      continue;
    }
    const bas = seuil(n);
    const large = seuil(n + 1) - bas;
    const debut = n === niveau ? borne(xp - bas, 0, large) : 0;
    const fin = borne(apres - bas, 0, large);
    const acquis = Math.round((debut / large) * 100);
    //  UN GAIN NE S'EFFACE PAS À L'ARRONDI : trois points d'XP sur un
    //  niveau de 2 000 font 0,15 %, et une jauge sans vert dirait
    //  « rien gagné » à côté d'un « +3 XP ».
    const brut = Math.round((fin / large) * 100) - acquis;
    const gagne = fin > debut ? Math.max(1, brut) : 0;
    tous.push({ niveau: n, acquis, gagne: Math.min(gagne, 100 - acquis) });
  }

  return {
    niveauAvant: niveau,
    niveauApres,
    niveauxGagnes: niveauApres - niveau,
    segments: plier(tous),
    resteAvantLeSuivant: niveauApres === NIVEAU_MAX ? null : seuil(niveauApres + 1) - apres,
  };
}

/** Le premier et le dernier niveau restent ; ceux du milieu, tous
 *  traversés en entier, deviennent un seul segment plein. */
function plier(segments: readonly SegmentDeJauge[]): readonly SegmentDeJauge[] {
  if (segments.length <= SEGMENTS_MAX) return segments;
  const premier = segments[0];
  const dernier = segments[segments.length - 1];
  const milieu = segments.slice(1, -1);
  return [
    premier,
    {
      niveau: milieu[0].niveau,
      jusqua: milieu[milieu.length - 1].niveau,
      acquis: 0,
      gagne: 100,
    },
    dernier,
  ];
}
