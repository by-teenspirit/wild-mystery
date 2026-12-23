// ════════════════════════════════════════════════════════════════════
//  src/contrat/marche.supabase.test.ts
//
//  L'ADAPTATEUR DU MARCHÉ CONTRE UN VRAI POSTGRESQL.
//
//  Les règles du marché sont dans `supabase/tests/garanties-marche.sql`.
//  Ici, une seule question : ce que l'adaptateur ENVOIE est-il ce que la
//  fonction LIT ? `VisagesSupabase` enveloppait son argument une fois de
//  trop, ses essais à doublure étaient verts, et la base aurait refusé
//  chaque passage.
//
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertRejects } from "@std/assert";
import { MarcheSupabase } from "../adaptateurs/supabase/marche.ts";
import { CompteNonLie } from "../application/servir-une-commande.ts";
import { appelPsql } from "./appel-psql.ts";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");
const ERIN = "eeee1400-0000-0000-0000-000000000001";
const JAKE = "eeee1400-0000-0000-0000-000000000002";
const pk = (n: number) => `eeee1400-0000-0000-0000-0000000001${String(n).padStart(2, "0")}`;
const CARTE = { especeId: 1, niveau: 1, sexe: "m", surnom: null } as const;

async function psql(url: string, sql: string): Promise<string> {
  const { code, stdout, stderr } = await new Deno.Command("psql", {
    args: [url, "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
    stdout: "piped",
    stderr: "piped",
  }).output();
  if (code !== 0) throw new Error(new TextDecoder().decode(stderr));
  return new TextDecoder().decode(stdout).trim();
}

const MENAGE = `delete from marche_geste where sujet_id = 914092;
  delete from joueur where id in ('${ERIN}', '${JAKE}');`;

Deno.test({
  name: "LE MARCHÉ, de l'annonce au reçu, par le vrai adaptateur",
  ignore: CIBLE !== "postgres" || PGURL === undefined,
  async fn(): Promise<void> {
    const url = PGURL as string;
    await psql(
      url,
      `${MENAGE}
      insert into joueur (id, forum_user_id, pseudo, pokedollars) values
        ('${ERIN}', 914101, 'Erin', 0), ('${JAKE}', 914102, 'Jake', 500);
      insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position) values
        ('${pk(1)}', '${ERIN}', 37, 14, 'equipe', 1), ('${
        pk(2)
      }', '${ERIN}', 133, 5, 'equipe', 2),
        ('${pk(3)}', '${JAKE}', 140, 5, 'equipe', 1), ('${
        pk(4)
      }', '${JAKE}', 359, 20, 'equipe', 2);`,
    );
    const m = new MarcheSupabase(appelPsql({ url }));
    const geste = (messageId: number, forumUserId: number) => ({
      sujetId: 914092,
      messageId,
      rang: 1,
      forumUserId,
    });
    const id = (n: number) =>
      psql(url, `select id from marche_annonce where message_id = ${n}`);
    try {
      await m.traiter({
        ...geste(9140001, 914101),
        geste: {
          quoi: "annonce",
          sorte: "echange",
          pokemonId: pk(1),
          carte: CARTE,
          voeu: { quoi: "espece", especeId: 140, niveau: 5 },
          prix: 0,
          mot: "l'amie",
        },
      });
      const annonceId = await id(9140001);
      await m.traiter({
        ...geste(9140002, 914102),
        geste: {
          quoi: "propose",
          annonceId,
          pokemonId: pk(3),
          carte: CARTE,
          contre: CARTE,
          pseudo: "Erin",
        },
      });
      const recu = await m.traiter({
        ...geste(9140003, 914101),
        geste: {
          quoi: "repond",
          reponse: "accepte",
          propositionId: 9140002,
          propositionRang: 1,
          carte: CARTE,
          contre: CARTE,
          pseudo: "Jake",
        },
      });
      assertEquals(recu, {
        etat: "echange",
        de: "Erin",
        a: "Jake",
        carte: { especeId: 37, espece: "Goupix", surnom: null, niveau: 14 },
        ou: { equipe: true, boite: 1 },
        carteRecue: { especeId: 140, espece: "Kabuto", surnom: null, niveau: 5 },
        ouRecue: { equipe: true, boite: 1 },
      });

      await m.traiter({
        ...geste(9140004, 914101),
        geste: {
          quoi: "annonce",
          sorte: "vente",
          pokemonId: pk(2),
          carte: CARTE,
          voeu: { quoi: "tout" },
          prix: 300,
          mot: "",
        },
      });
      const vente = await m.traiter({
        ...geste(9140005, 914102),
        geste: {
          quoi: "prend",
          annonceId: await id(9140004),
          carte: CARTE,
          prix: 1,
          pseudo: "Erin",
        },
      });
      assertEquals(
        vente.etat === "vendu" ? vente.prix : null,
        300,
        "LE PRIX EST CELUI DE LA BASE",
      );

      //  DEUX GESTES PAR MESSAGE, de bout en bout : c'est le rang envoyé
      //  qui les distingue, et `propositionRang` qui dit à laquelle on
      //  répond.
      const annonce = (rang: number, sorte: "don" | "echange", pokemonId: string) =>
        m.traiter({
          ...geste(9140007, 914102),
          rang,
          geste: {
            quoi: "annonce",
            sorte,
            pokemonId,
            carte: CARTE,
            voeu: { quoi: "tout" },
            prix: 0,
            mot: "",
          },
        });
      await annonce(1, "don", pk(4));
      await annonce(2, "echange", pk(1));
      const idAu = (rang: number) =>
        psql(
          url,
          `select id from marche_annonce where message_id = 9140007 and rang = ${rang}`,
        );
      const don = await m.traiter({
        ...geste(9140008, 914101),
        geste: {
          quoi: "prend",
          annonceId: await idAu(1),
          carte: CARTE,
          prix: 0,
          pseudo: "Jake",
        },
      });
      assertEquals(don.etat, "donne");
      await m.traiter({
        ...geste(9140008, 914101),
        rang: 2,
        geste: {
          quoi: "propose",
          annonceId: await idAu(2),
          pokemonId: pk(3),
          carte: CARTE,
          contre: CARTE,
          pseudo: "Jake",
        },
      });
      const accord = await m.traiter({
        ...geste(9140009, 914102),
        geste: {
          quoi: "repond",
          reponse: "accepte",
          propositionId: 9140008,
          propositionRang: 2,
          carte: CARTE,
          contre: CARTE,
          pseudo: "Erin",
        },
      });
      assertEquals(accord.etat, "echange");

      await assertRejects(
        () =>
          m.traiter({
            ...geste(9140006, 914999),
            geste: { quoi: "retire", annonceId, carte: CARTE },
          }),
        CompteNonLie,
      );
    } finally {
      await psql(url, MENAGE);
    }
  },
});
