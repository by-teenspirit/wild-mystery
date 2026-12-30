/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/usage-distant.ts
//
//  COUVERT PAR : outils/carnet.mjs
//
//  Envoyer les compteurs d'usage à la base (0166).
//
//  `keepalive` : l'envoi le plus utile part quand la page se ferme, et
//  sans lui le navigateur l'abandonne.
//
//  LE JETON SERT À UNE CHOSE : la base range les visites du staff à part.
//  Elle n'écrit pas de qui il est. Périmé, on s'en passe — la clé
//  publiable suffit, et rafraîchir un jeton pour compter un clic serait
//  payer cher.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { Appareil, Entree } from "../../navigateur/usage.ts";
import { encoreBon, type Laissez } from "../../navigateur/session-de-jeu.ts";
import type { ConfigSupabase } from "./registre.ts";

export async function envoyerLUsage(
  acces: ConfigSupabase,
  laissez: Laissez | null,
  appareil: Appareil,
  entrees: readonly Entree[],
): Promise<void> {
  const jeton = laissez !== null && encoreBon(laissez, Date.now())
    ? laissez.jeton
    : acces.clePubliable;
  await fetch(`${acces.url}/rest/v1/rpc/carnet_usage`, {
    method: "POST",
    credentials: "omit",
    keepalive: true,
    headers: {
      "apikey": acces.clePubliable,
      "Authorization": `Bearer ${jeton}`,
      ...enTeteDuMembre(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p: { appareil, entrees } }),
  });
}
