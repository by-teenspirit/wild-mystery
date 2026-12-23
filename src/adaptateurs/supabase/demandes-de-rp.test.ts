import { assertEquals, assertRejects } from "@std/assert";
import { AppelEchoue } from "./appel.ts";
import { argumentsDuDepot, DemandesDeRpSupabase, libresDepuis } from "./demandes-de-rp.ts";

const LUE = { messageId: 20, auteurId: 4, auteurPseudo: "Jake" };

Deno.test("UNE DEMANDE DE PARTENAIRE PART AVEC SON IDÉE, UN RP LIBRE AVEC SON SUJET", () => {
  assertEquals(
    argumentsDuDepot(311, {
      ...LUE,
      demande: {
        quoi: "partenaire",
        type: "combat",
        contexte: true,
        idee: "Un duel",
        avatar: null,
      },
    }),
    {
      messageId: 20,
      sujetId: 311,
      forumUserId: 4,
      pseudo: "Jake",
      quoi: "partenaire",
      type: "combat",
      avatar: "",
      contexte: true,
      idee: "Un duel",
    },
  );
  const libre = argumentsDuDepot(311, {
    ...LUE,
    demande: {
      quoi: "libre",
      type: "normal",
      sujetId: 1050,
      titre: "La foire",
      lieu: "Samaragd",
      avatar: "https://a.fr/a.jpg",
    },
  });
  assertEquals([libre.rpSujetId, libre.titre, libre.lieu, "idee" in libre], [
    1050,
    "La foire",
    "Samaragd",
    false,
  ]);
});

Deno.test("LE DÉPÔT N'EMBALLE PAS DANS { p }, et dit si la demande est nouvelle", async () => {
  const appels: unknown[] = [];
  const base = new DemandesDeRpSupabase((nom, arg) => {
    appels.push([nom, arg]);
    return Promise.resolve({ nouvelle: true });
  });
  const neuve = await base.deposer(311, {
    ...LUE,
    demande: { quoi: "partenaire", type: "capture", contexte: false, idee: "", avatar: null },
  });
  assertEquals(neuve, true);
  assertEquals((appels[0] as [string, Record<string, unknown>])[0], "rp_demande_deposer");
  assertEquals("p" in (appels[0] as [string, Record<string, unknown>])[1], false);
});

Deno.test("UNE RÉPONSE ILLISIBLE LÈVE, au lieu de passer pour « déjà là »", async () => {
  const base = new DemandesDeRpSupabase(() => Promise.resolve({ ok: true }));
  await assertRejects(
    () =>
      base.deposer(311, {
        ...LUE,
        demande: {
          quoi: "partenaire",
          type: "capture",
          contexte: false,
          idee: "",
          avatar: null,
        },
      }),
    AppelEchoue,
  );
});

Deno.test("LES RP LIBRES OUVERTS SE RELISENT, ET UNE LIGNE ABÎMÉE LÈVE", () => {
  assertEquals(libresDepuis([{ messageId: 30, rpSujetId: 1050, forumUserId: 4 }]), [
    { messageId: 30, rpSujetId: 1050, forumUserId: 4 },
  ]);
  let leve = false;
  try {
    libresDepuis([{ messageId: "30" }]);
  } catch (e) {
    leve = e instanceof AppelEchoue;
  }
  assertEquals(leve, true);
});
