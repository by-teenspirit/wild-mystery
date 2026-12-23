// ════════════════════════════════════════════════════════════════════
//  src/contrat/demandes-de-rp.supabase.test.ts
//
//  LES RÉPONSES DU MAÎTRE DU JEU À t311 (0154) CONTRE UN VRAI POSTGRESQL.
//
//  Les règles sont dans `supabase/tests/garanties-reponses-aux-demandes.sql`.
//  Ici : ce que la fonction rend se relit-il par l'adaptateur, et ce
//  qu'il envoie pour « c'est dit » est-il ce qu'elle lit ?
//
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { AnnoncesDesDemandesSupabase } from "../adaptateurs/supabase/demandes-de-rp.ts";
import { appelPsql } from "./appel-psql.ts";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

async function psql(url: string, sql: string): Promise<string> {
  const { code, stdout, stderr } = await new Deno.Command("psql", {
    args: [url, "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
    stdout: "piped",
    stderr: "piped",
  }).output();
  if (code !== 0) throw new Error(new TextDecoder().decode(stderr));
  return new TextDecoder().decode(stdout).trim();
}

const MENAGE = "delete from rp_demande where message_id between 915451 and 915459;";

Deno.test({
  name:
    "demandes de RP réelles · CE QUI RESTE À DIRE, PUIS « C'EST DIT », par le vrai adaptateur",
  ignore: CIBLE !== "postgres" || PGURL === undefined,
  async fn(): Promise<void> {
    const url = PGURL as string;
    //  Tout ce qui était déjà à dire en base est mis de côté : on ne
    //  regarde que nos deux lignes.
    await psql(
      url,
      `${MENAGE}
      insert into rp_demande (message_id, sujet_id, forum_user_id, pseudo, quoi, type, depose_le)
      values (915451, 311, 4, 'Jake', 'partenaire', 'combat', now() - interval '1 hour');
      insert into rp_demande (message_id, sujet_id, forum_user_id, pseudo, quoi, type,
                              rp_sujet_id, rp_titre, retire_le)
      values (915452, 311, 6, 'Ozias', 'libre', 'normal', 1040, 'Au sommet', now());`,
    );
    try {
      const base = new AnnoncesDesDemandesSupabase(appelPsql({ url }));
      const nos = (await base.aDire()).filter((d) =>
        d.messageId >= 915451 && d.messageId <= 915459
      );
      assertEquals(nos, [
        {
          messageId: 915451,
          sujetId: 311,
          pseudo: "Jake",
          quoi: "partenaire",
          type: "combat",
          rpTitre: "",
          quand: "depot",
        },
        {
          messageId: 915452,
          sujetId: 311,
          pseudo: "Ozias",
          quoi: "libre",
          type: "normal",
          rpTitre: "Au sommet",
          quand: "retrait",
        },
      ]);
      await base.dite(915451, "depot");
      await base.dite(915452, "retrait");
      assertEquals(
        await psql(
          url,
          `select string_agg(message_id || ':' || (dit_depot_le is not null) || ':' ||
                  (dit_retrait_le is not null), ' ' order by message_id)
             from rp_demande where message_id between 915451 and 915459`,
        ),
        "915451:true:false 915452:true:true",
      );
    } finally {
      await psql(url, MENAGE);
    }
  },
});
