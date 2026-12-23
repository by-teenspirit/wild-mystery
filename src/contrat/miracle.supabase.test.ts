// ════════════════════════════════════════════════════════════════════
//  src/contrat/miracle.supabase.test.ts
//
//  L'ADAPTATEUR DE L'ÉCHANGE MIRACLE CONTRE UN VRAI POSTGRESQL.
//
//  Les règles sont dans `supabase/tests/garanties-miracle.sql`. Ici, une
//  seule question : ce que l'adaptateur ENVOIE est-il ce que la fonction
//  LIT, et ce qu'elle rend se relit-il ? Les trois tirages voyagent dans
//  un objet à clés numériques, et c'est exactement le genre de forme
//  qu'une doublure accepte et qu'une base refuse.
//
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertRejects } from "@std/assert";
import { MiracleSupabase } from "../adaptateurs/supabase/miracle.ts";
import { CompteNonLie } from "../application/servir-une-commande.ts";
import type { PokemonDuMiracle } from "../domaine/miracle.ts";
import { appelPsql } from "./appel-psql.ts";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");
const ERIN = "eeee1490-0000-0000-0000-000000000001";
const pk = (n: number) => `eeee1490-0000-0000-0000-0000000001${String(n).padStart(2, "0")}`;

async function psql(url: string, sql: string): Promise<string> {
  const { code, stdout, stderr } = await new Deno.Command("psql", {
    args: [url, "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
    stdout: "piped",
    stderr: "piped",
  }).output();
  if (code !== 0) throw new Error(new TextDecoder().decode(stderr));
  return new TextDecoder().decode(stdout).trim();
}

const MENAGE = `delete from miracle where sujet_id = 914093;
  delete from joueur where id = '${ERIN}';`;

const tire = (especeId: number, niveau: number): PokemonDuMiracle => ({
  especeId,
  niveau,
  rarete: "commun",
  sexe: "f",
  chromatique: true,
  talentId: 0,
  nature: "Jovial",
});

Deno.test({
  name:
    "miracle réel · L'ÉCHANGE MIRACLE, de la demande au Pokémon reçu, par le vrai adaptateur",
  ignore: CIBLE !== "postgres" || PGURL === undefined,
  async fn(): Promise<void> {
    const url = PGURL as string;
    await psql(
      url,
      `${MENAGE}
      insert into joueur (id, forum_user_id, pseudo, palier) values
        ('${ERIN}', 914191, 'Erin', 2);
      insert into pokemon (id, joueur_id, espece_id, niveau, surnom, emplacement, position, boite_no) values
        ('${pk(1)}', '${ERIN}', 37, 14, 'Braise', 'equipe', 1, 1),
        ('${pk(2)}', '${ERIN}', 133, 5, null, 'boite', 4, 2);`,
    );
    const m = new MiracleSupabase(appelPsql({ url }));
    const demande = (messageId: number, pokemonId: string, forumUserId = 914191) => ({
      sujetId: 914093,
      messageId,
      forumUserId,
      pokemonId,
      tirages: { 1: tire(16, 4), 2: tire(25, 27), 3: tire(248, 55) },
    });
    try {
      const v = await m.echanger(demande(9149001, pk(2)));
      assertEquals(v.etat, "echange");
      if (v.etat !== "echange") return;
      //  LE PALIER 2 D'ERIN A CHOISI LE DEUXIÈME TIRAGE.
      assertEquals([v.recu.espece, v.recu.niveau, v.recu.chromatique], ["Pikachu", 27, true]);
      assertEquals([v.donne.espece, v.ou], ["Évoli", { equipe: false, boite: 2 }]);
      assertEquals(
        await psql(
          url,
          `select boite_no || ' ' || position || ' ' || origine from pokemon
                          where joueur_id = '${ERIN}' and espece_id = 25`,
        ),
        "2 4 miracle",
      );

      //  RELU, LE MÊME VERDICT. Puis les quinze jours.
      assertEquals(await m.echanger(demande(9149001, pk(2))), v);
      const trop = await m.echanger(demande(9149002, pk(1)));
      assertEquals(trop.etat === "refus" ? [trop.motif, trop.carte?.surnom] : trop, [
        "TROP_TOT",
        "Braise",
      ]);

      await assertRejects(() => m.echanger(demande(9149003, pk(1), 999999)), CompteNonLie);
    } finally {
      await psql(url, MENAGE);
    }
  },
});
