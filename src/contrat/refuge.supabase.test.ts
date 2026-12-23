// ════════════════════════════════════════════════════════════════════
//  src/contrat/refuge.supabase.test.ts
//
//  L'ADAPTATEUR DU REFUGE CONTRE UN VRAI POSTGRESQL.
//
//  Les règles sont dans `supabase/tests/garanties-refuge.sql`. Ici : ce
//  que l'adaptateur ENVOIE est-il ce que les fonctions LISENT, et ce
//  qu'elles rendent se relit-il ? Les offres voyagent en liste d'objets
//  et le tirage en objet : deux formes qu'une doublure accepte toujours.
//
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertRejects } from "@std/assert";
import { RefugeSupabase } from "../adaptateurs/supabase/refuge.ts";
import { CompteNonLie } from "../application/servir-une-commande.ts";
import { appelPsql } from "./appel-psql.ts";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");
const ERIN = "eeee1550-0000-0000-0000-000000000001";

async function psql(url: string, sql: string): Promise<string> {
  const { code, stdout, stderr } = await new Deno.Command("psql", {
    args: [url, "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
    stdout: "piped",
    stderr: "piped",
  }).output();
  if (code !== 0) throw new Error(new TextDecoder().decode(stderr));
  return new TextDecoder().decode(stdout).trim();
}

//  LE MOIS COURANT EST À CE TEST LE TEMPS QU'IL TOURNE : on le vide
//  avant, et on le rend vide après.
const MENAGE = `delete from refuge_adoption where sujet_id = 915215;
  delete from refuge_mois where mois = refuge_mois_courant();
  delete from pokemon where joueur_id = '${ERIN}';
  delete from joueur where id = '${ERIN}';`;

Deno.test({
  name: "refuge réel · garnir, annoncer, adopter, par le vrai adaptateur",
  ignore: CIBLE !== "postgres" || PGURL === undefined,
  async fn(): Promise<void> {
    const url = PGURL as string;
    await psql(
      url,
      `${MENAGE}
      insert into joueur (id, forum_user_id, pseudo, palier, pokedollars) values
        ('${ERIN}', 915291, 'Erin', 2, 400);`,
    );
    try {
      const r = new RefugeSupabase(appelPsql({ url }));
      const avant = await r.etat();
      assertEquals([avant.garni, avant.offres], [false, []]);
      const offres = [
        { palier: 1 as const, rang: 1, especeId: 4, niveau: 7, prix: 150 },
        { palier: 2 as const, rang: 1, especeId: 7, niveau: 22, prix: 250 },
      ];
      assertEquals(await r.garnir(avant.mois, offres), true);
      assertEquals(await r.garnir(avant.mois, offres), false);
      await r.annonce(avant.mois);
      const etat = await r.etat();
      assertEquals(etat.annonce, true);
      assertEquals(etat.offres.map((o) => [o.palier, o.espece, o.niveau, o.prix]), [
        [1, "Salamèche", 7, 150],
        [2, "Carapuce", 22, 250],
      ]);

      const tirage = { sexe: "f", chromatique: true, talentId: 0, nature: "Calme" };
      const v = await r.adopter({
        sujetId: 915215,
        messageId: 915250,
        forumUserId: 915291,
        offreId: etat.offres[1].id,
        especeId: 7,
        tirage,
      });
      assertEquals(
        v.etat === "adoption" ? [v.recu.espece, v.recu.chromatique, v.prix, v.solde, v.ou] : v,
        [
          "Carapuce",
          true,
          250,
          150,
          { equipe: true, boite: 0 },
        ],
      );
      const non = await r.adopter({
        sujetId: 915215,
        messageId: 915251,
        forumUserId: 915291,
        offreId: etat.offres[0].id,
        especeId: 4,
        tirage,
      });
      assertEquals(non.etat === "refus" ? [non.motif, non.carte?.espece] : non, [
        "DEJA_CE_MOIS",
        "Salamèche",
      ]);
      await assertRejects(
        () =>
          r.adopter({
            sujetId: 915215,
            messageId: 915252,
            forumUserId: 999_999,
            offreId: etat.offres[0].id,
            especeId: 4,
            tirage,
          }),
        CompteNonLie,
      );
    } finally {
      await psql(url, MENAGE);
    }
  },
});
