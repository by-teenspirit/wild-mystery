// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/sac-du-joueur.ts
//
//  CE QUE LE JOUEUR A DANS SON SAC, sur une page qui n'est pas son
//  carnet.
//
//  « pour vendre un objet du sac, tu ne vends que ce que tu as, et ça
//  doit s'afficher comme dans le sac + affiche le nombre qu'on a »
//  — 8 décembre 2026.
//
//  ── LE MÊME CHEMIN QUE `dex-du-joueur.ts` ───────────────────────────
//
//  Et volontairement le même, geste pour geste : le laissez-passer
//  rangé par le carnet, `profilQuiRegarde` pour savoir qui regarde, et
//  `carnet_de_la_session`, qui ne rend que les personnages de cette
//  connexion-là.
//
//  AUCUNE NOUVELLE FONCTION SQL, AUCUNE NOUVELLE POLITIQUE. Une
//  fonction « rien que le sac » aurait été plus légère sur le réseau et
//  plus lourde partout ailleurs : une migration, une règle de droits de
//  plus à relire, et une seconde définition de « qui a le droit de lire
//  quoi ».
//
//  ── UN INVITÉ NE DÉCLENCHE RIEN DU TOUT ─────────────────────────────
//
//  Le laissez-passer est lu EN PREMIER, et dans le navigateur. Absent,
//  on rend `null` sans avoir rien demandé à personne. C'est le cas de
//  la plupart des gens qui ouvriront la boutique, et ils ne doivent pas
//  payer une seconde de réseau pour un comptoir qui ne les concerne
//  pas.
//
//  ── ET `null` NE VEUT PAS DIRE « SAC VIDE » ─────────────────────────
//
//  Il veut dire « on ne sait pas » : pas de laissez-passer, forum muet,
//  base qui refuse, personnage pas encore validé. Le comptoir affiche
//  alors quoi faire, et surtout PAS une liste vide — « tu n'as rien à
//  vendre » à quelqu'un dont on n'a pas réussi à lire le sac est un
//  mensonge, et c'est celui qui ferait renoncer quelqu'un qui avait de
//  quoi.
// ════════════════════════════════════════════════════════════════════

import type { LigneDeSac } from "../../navigateur/carnet.ts";
import { encoreBon, type Laissez } from "../../navigateur/session-de-jeu.ts";
import { appelerAvecLeJeton, rafraichir } from "./auth-supabase.ts";
import { garderLeLaissez, lireLeLaissez, oublierLeLaissez } from "./laissez-garde.ts";
import { type ConfigSupabase } from "./registre.ts";
import { demandeurDuNavigateur, profilQuiRegarde } from "./compte-du-forum.ts";

/** Les pièces dont la lecture a besoin. Injectées pour que ça se teste
 *  sans navigateur, sans forum et sans Supabase. */
export type Rouages = {
  /** L'accès à Supabase, ou `null` si `supabase.json` n'est pas venu. */
  readonly acces: ConfigSupabase | null;
  readonly lire?: () => Laissez | null;
  readonly garder?: (l: Laissez) => void;
  readonly oublier?: () => void;
  readonly rafraichirLe?: typeof rafraichir;
  readonly qui?: () => Promise<{ readonly compte: { readonly id: number } | null }>;
  readonly appeler?: typeof appelerAvecLeJeton;
  readonly maintenant?: () => number;
};

/** Ce que le comptoir a besoin de savoir. Le solde vient avec : le
 *  joueur qui vend regarde ce qu'il a, et ce qu'il aura. */
export type SacDuJoueur = {
  readonly lignes: readonly LigneDeSac[];
  readonly pokedollars: number;
};

/** Les lignes de sac d'une réponse, ou `[]`.
 *
 *  ON NE FAIT PAS CONFIANCE À LA FORME. La réponse traverse PostgREST
 *  et un `JSON.parse`, et une page qui plante sur un champ manquant
 *  perdrait le comptoir entier pour une ligne. */
function lignesDe(brut: unknown): LigneDeSac[] {
  if (brut === null || typeof brut !== "object") return [];
  const liste = (brut as { readonly sac?: unknown }).sac;
  if (!Array.isArray(liste)) return [];
  const propres: LigneDeSac[] = [];
  for (const l of liste) {
    if (l === null || typeof l !== "object") continue;
    const o = l as Record<string, unknown>;
    if (typeof o.objetId !== "number" || !Number.isInteger(o.objetId)) continue;
    if (typeof o.quantite !== "number" || o.quantite <= 0) continue;
    propres.push({ objetId: o.objetId, quantite: Math.floor(o.quantite) });
  }
  return propres;
}

function soldeDe(brut: unknown): number {
  if (brut === null || typeof brut !== "object") return 0;
  const d = (brut as { readonly dresseur?: unknown }).dresseur;
  if (d === null || typeof d !== "object") return 0;
  const p = (d as Record<string, unknown>).pokedollars;
  return typeof p === "number" && Number.isFinite(p) ? Math.floor(p) : 0;
}

/** Le laissez-passer utilisable, rafraîchi si besoin.
 *
 *  C'EST LA MÊME SUITE DE GESTES QUE DANS `dex-du-joueur.ts`, et elle
 *  n'est pas partagée exprès — pour la même raison qu'elle ne l'est pas
 *  entre `dex-du-joueur.ts` et `js/carnet.ts` : là-bas un laissez-passer
 *  mort ouvre le formulaire de liaison et le dit à l'écran, ici il ne se
 *  passe rien du tout. */
async function laissezUtilisable(
  r: Rouages,
  acces: ConfigSupabase,
): Promise<Laissez | null> {
  const lire = r.lire ?? lireLeLaissez;
  const garde = lire();
  if (garde === null) return null;
  const quand = (r.maintenant ?? Date.now)();
  if (encoreBon(garde, quand)) return garde;
  const neuf = await (r.rafraichirLe ?? rafraichir)(acces, garde.rafraichir, quand)
    .catch(() => null);
  if (neuf === null) {
    (r.oublier ?? oublierLeLaissez)();
    return null;
  }
  (r.garder ?? garderLeLaissez)(neuf);
  return neuf;
}

/**
 * Le sac du joueur, ou `null` dès que quelque chose manque.
 *
 * Les refus partent dans la console et nulle part ailleurs : c'est
 * l'appelant qui décide quoi dire, et il n'a pas la même chose à dire
 * à un invité qu'à quelqu'un dont la base a refusé le carnet.
 */
export async function sacDuJoueur(r: Rouages): Promise<SacDuJoueur | null> {
  if (r.acces === null) return null;

  //  LE NAVIGATEUR D'ABORD, LE RÉSEAU ENSUITE : voir l'en-tête.
  const laissez = await laissezUtilisable(r, r.acces).catch(() => null);
  if (laissez === null) return null;

  let compte;
  try {
    const profil = await (r.qui ?? (() => profilQuiRegarde(demandeurDuNavigateur())))();
    compte = profil.compte;
  } catch {
    return null;
  }
  if (compte === null) return null;

  const reponse = await (r.appeler ?? appelerAvecLeJeton)(
    r.acces,
    laissez.jeton,
    "carnet_de_la_session",
    { forumUserId: compte.id },
  ).catch(() => null);
  if (reponse === null || !reponse.ok) {
    console.error("wm/sac : la base a refusé le carnet —", reponse?.status);
    return null;
  }
  const brut = await reponse.json().catch(() => null);
  //  `null` EST UNE VRAIE RÉPONSE : la base dit « aucun personnage
  //  derrière cette connexion ». Ce n'est pas un sac vide.
  if (brut === null) return null;
  return { lignes: lignesDe(brut), pokedollars: soldeDe(brut) };
}
