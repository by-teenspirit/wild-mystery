// ════════════════════════════════════════════════════════════════════
//  src/domaine/miracle.ts
//
//  L'échange miracle (t93) : on envoie un de ses Pokémon, on en reçoit
//  un autre, tiré au hasard. Une fois tous les quinze jours.
//
//  ── LES RÈGLES, TRANCHÉES PAR CALLISTA LE 23 DÉCEMBRE ───────────────
//
//  · ce qu'on reçoit vient du Pokédex de Rhode, DU PALIER DU JOUEUR,
//    avec la pondération 6/3/1 des zones ;
//  · il arrive au niveau de sa zone d'origine : celui qu'on envoie ne
//    compte pas ;
//  · on ne peut pas envoyer son dernier Pokémon, un Obscur, ni un
//    Pokémon en pension, en combat ou annoncé au marché. Le starter
//    PEUT partir ;
//  · quinze jours par personnage, depuis le dernier échange réussi : une
//    demande refusée ne coûte rien.
//
//  CE FICHIER TIENT CE QUI SE CALCULE : le marqueur, la table du palier
//  et le tirage. Ce qui se vérifie contre la base — à qui est le
//  Pokémon, et les quinze jours — vit dans `miracle_echanger` : c'est
//  la base qui a l'heure, et une seule vérité vaut mieux que deux.
// ════════════════════════════════════════════════════════════════════

import { graineDepuis, suiteAleatoire } from "./alea.ts";
import { type NatureDePokemon, tirerLaNature } from "./oeuf.ts";
import {
  type EntreeDeTable,
  type LesTraits,
  type Rarete,
  type Sexe,
  tirerUneRencontre,
} from "./rencontre.ts";

export type Palier = 1 | 2 | 3;
export const PALIERS: readonly Palier[] = [1, 2, 3];

/** Ce que la page écrit d'un Pokémon dans le marqueur. ELLE NE SERT
 *  QU'À L'AFFICHAGE : la base relit le vrai Pokémon. */
export type CarteDuMiracle = {
  readonly especeId: number;
  readonly niveau: number;
  readonly sexe: Sexe;
  readonly surnom: string | null;
};

export type DemandeDeMiracle = {
  readonly pokemonId: string;
  readonly carte: CarteDuMiracle;
};

/** Un marqueur est là, mais on ne sait pas le lire : le joueur attend
 *  quand même une réponse. `null` : il n'y a pas de marqueur du tout. */
export type LectureDuMiracle = DemandeDeMiracle | "illisible" | null;

const MARQUEUR = /\[\[WM-MIRACLE:([^\]]*)\]\]/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SURNOM_MAX = 40;

/*  LE SURNOM EST ENCODÉ, et les caractères que `encodeURIComponent`
    laisse passer aussi. Une virgule couperait le marqueur, un crochet le
    fermerait, et le forum transforme les points et les parenthèses en
    liens ou en smileys. Même règle que `marche.ts`.  */
function encoder(texte: string): string {
  return encodeURIComponent(texte).replace(
    /[!'()*.~_-]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
  );
}

function decoder(brut: string): string {
  try {
    return decodeURIComponent(brut).trim();
  } catch {
    //  UN SURNOM ABÎMÉ NE FAIT PAS TOMBER UN ÉCHANGE.
    return "";
  }
}

function entier(brut: string | undefined, min: number, max: number): number | null {
  if (brut === undefined || !/^\d{1,6}$/.test(brut)) return null;
  const n = Number(brut);
  return n >= min && n <= max ? n : null;
}

/** Le marqueur d'une demande, à poser dans un message. */
export function ecrireLaDemande(d: DemandeDeMiracle): string {
  const c = d.carte;
  const surnom = encoder((c.surnom ?? "").slice(0, SURNOM_MAX));
  return `[[WM-MIRACLE:${d.pokemonId},${c.especeId},${c.niveau},${c.sexe},${surnom}]]`;
}

/** La demande d'un message. UNE PAR MESSAGE : la règle des quinze jours
 *  n'en laisse passer qu'une, et en accepter plusieurs ferait écrire des
 *  demandes que la base refuserait toutes sauf la première. Le premier
 *  marqueur compte, les autres sont ignorés. */
export function lireLaDemande(texte: string): LectureDuMiracle {
  const m = MARQUEUR.exec(texte);
  if (m === null) return null;
  const [pokemonId, espece, niveau, sexe, surnom] = m[1].split(",");
  const especeId = entier(espece, 1, 99_999);
  const niv = entier(niveau, 1, 100);
  if (!UUID.test(pokemonId) || especeId === null || niv === null) return "illisible";
  const lu = decoder(surnom ?? "");
  return {
    pokemonId: pokemonId.toLowerCase(),
    carte: {
      especeId,
      niveau: niv,
      sexe: sexe === "m" || sexe === "f" ? sexe : "inconnu",
      surnom: lu === "" ? null : lu,
    },
  };
}

/** Une zone sauvage et sa table, telles que la faune les rend. */
export type TableDeZone = {
  readonly palier: Palier;
  readonly table: readonly EntreeDeTable[];
};

/** La table d'un palier : toutes ses zones, CHACUNE À PART ÉGALE.
 *
 *  Chaque table de zone fait 100 %, déjà pondérée 6/3/1 par rareté. On
 *  les met bout à bout en divisant par le nombre de zones : une espèce
 *  présente dans deux zones a deux chances, une espèce rare reste rare.
 *
 *  UNE ESPÈCE GARDE LE NIVEAU DE SA ZONE : l'entrée n'est pas fusionnée
 *  avec sa jumelle d'une autre zone, elle garde ses bornes. C'est la
 *  règle « niveau de la zone d'origine ». */
export function tableDuPalier(
  zones: readonly TableDeZone[],
  palier: Palier,
): readonly EntreeDeTable[] {
  const siennes = zones.filter((z) => z.palier === palier && z.table.length > 0);
  return siennes.flatMap((z) =>
    z.table.map((e) => ({ ...e, pourcentage: e.pourcentage / siennes.length }))
  );
}

/** Ce que le miracle donne. */
export type PokemonDuMiracle = {
  readonly especeId: number;
  readonly niveau: number;
  readonly rarete: Rarete;
  readonly sexe: Sexe;
  readonly chromatique: boolean;
  readonly talentId: number;
  readonly nature: NatureDePokemon;
};

/** Le Pokémon reçu, pour un message et un palier.
 *
 *  ── LE TIRAGE EST FIGÉ AU MESSAGE ────────────────────────────────────
 *
 *  La graine est le numéro du message, comme pour une rencontre : une
 *  relève qui relit la demande retire LE MÊME Pokémon, et un tirage
 *  contesté se rejoue à l'identique. Le palier est dans la graine : les
 *  trois tirages d'un même message sont indépendants.
 *
 *  LA NATURE A SA PROPRE GRAINE, pour la raison de `especeQuiSort` :
 *  `tirerUneRencontre` consomme sa suite dans un ordre qui est un
 *  contrat, et y ajouter un tirage le déplacerait. */
export function tirerLeMiracle(
  messageId: number,
  palier: Palier,
  table: readonly EntreeDeTable[],
  traits: LesTraits = () => null,
): PokemonDuMiracle {
  const graine = `miracle:${messageId}:${palier}`;
  const r = tirerUneRencontre(table, graine, traits);
  const nature = tirerLaNature(suiteAleatoire(graineDepuis(`${graine}:nature`))());
  return {
    especeId: r.especeId,
    niveau: r.niveau,
    rarete: r.rarete,
    sexe: r.sexe,
    chromatique: r.chromatique,
    talentId: r.talentId,
    nature,
  };
}
