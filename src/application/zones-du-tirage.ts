// ════════════════════════════════════════════════════════════════════
//  src/application/zones-du-tirage.ts
//
//  Les tables des zones sauvages, une par zone, telles qu'un tirage hors
//  des zones les lit : l'échange miracle (t93) et le refuge (t215).
//
//  LA PREMIÈRE CONDITION, comme pour un œuf : ni un échange ni une
//  adoption n'a de moment, et « jour » garde le résultat stable.
// ════════════════════════════════════════════════════════════════════

import type { TableDeZone } from "../domaine/miracle.ts";
import type { Faune } from "./ports.ts";

export async function zonesDuTirage(faune: Faune): Promise<readonly TableDeZone[]> {
  const zones: TableDeZone[] = [];
  for (const z of await faune.zonesSauvages()) {
    if (!z.aUneFaune) continue;
    const conditions = await faune.conditionsDe(z.forumId);
    if (conditions.length === 0) continue;
    zones.push({ palier: z.palier, table: await faune.tableDe(z.forumId, conditions[0]) });
  }
  return zones;
}
