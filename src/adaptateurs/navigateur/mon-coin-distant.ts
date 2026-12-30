/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/mon-coin-distant.ts
//
//  COUVERT PAR : outils/accueil.mjs et outils/carnet.mjs — les quatre
//  appels partent avec le laissez-passer et leurs arguments.
//
//  Les quatre appels de « Mon coin » (0160), par le laissez-passer du
//  carnet. Chacun rend `undefined` à la moindre difficulté.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import { appelerAvecLeJeton } from "./auth-supabase.ts";
import { avecLeLaissez, laissezUtilisable } from "./laissez-utilisable.ts";
import { Coin, type PorteDuCoin } from "./module-mon-coin.ts";
import { lireMonCoin } from "../../navigateur/mon-coin.ts";

/** LA NOTE SURVIT AU DÉPART DE LA PAGE : `keepalive` laisse la requête
 *  finir quand l'onglet se ferme. Le navigateur la refuse au-delà de
 *  64 Ko ; une note plus lourde part sans, elle a déjà eu sa seconde. */
const appelTenace: typeof appelerAvecLeJeton = (acces, jeton, fonction, p) => {
  const body = JSON.stringify({ p });
  return fetch(`${acces.url}/rest/v1/rpc/${fonction}`, {
    method: "POST",
    credentials: "omit",
    keepalive: new TextEncoder().encode(body).length < 60000,
    headers: {
      "apikey": acces.clePubliable,
      "Authorization": `Bearer ${jeton}`,
      ...enTeteDuMembre(),
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body,
  });
};

export function porteDuCoin(config: ConfigSupabase, forumUserId: number): PorteDuCoin {
  return {
    lire: () => avecLeLaissez(config, "mon_coin", { forumUserId }),
    noter: (corps, version) =>
      avecLeLaissez(config, "coin_noter", { forumUserId, corps, version }, {
        appeler: appelTenace,
      }),
    garder: (f) => avecLeLaissez(config, "coin_garder", { forumUserId, ...f }),
    retirer: (id) => avecLeLaissez(config, "coin_retirer", { forumUserId, id }),
  };
}

/** Le coin du personnage, ou `null` : pas de laissez-passer dans ce
 *  navigateur, pas de personnage validé, ou la base ne répond pas. */
export async function ouvrirLeCoin(
  config: ConfigSupabase,
  forumUserId: number,
): Promise<Coin | null> {
  if (await laissezUtilisable({}, config).catch(() => null) === null) return null;
  const porte = porteDuCoin(config, forumUserId);
  const contenu = lireMonCoin(await porte.lire());
  return contenu === null ? null : new Coin(contenu, porte);
}
