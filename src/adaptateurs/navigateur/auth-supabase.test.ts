import { assertEquals } from "@std/assert";
import { enTeteDuMembre, retenirLeMembre } from "./auth-supabase.ts";

Deno.test("LE COMPTE CONNECTÉ AU FORUM part avec chaque demande (0208)", () => {
  assertEquals(enTeteDuMembre({ user_id: 8, session_logged_in: 1 }), { "x-wm-membre": "8" });
  for (const u of [undefined, null, {}, { user_id: -1, session_logged_in: 0 }]) {
    assertEquals(enTeteDuMembre(u), {});
  }
});

Deno.test("SANS `_userdata`, le membre lu dans le profil prend le relais", () => {
  retenirLeMembre(9);
  assertEquals(enTeteDuMembre(), { "x-wm-membre": "9" });
  retenirLeMembre(null);
  assertEquals(enTeteDuMembre(), {});
});

Deno.test("AUCUNE DEMANDE AVEC LE JETON NE L'OUBLIE", async () => {
  //  « Ça reprend les informations de Oz quand je veux faire la fiche de
  //  Zed » — 30 décembre. Une demande sans lui touche TOUS les
  //  personnages de la joueuse.
  const oublis: string[] = [];
  const ici = new URL("./", import.meta.url);
  const fichiers = [...Deno.readDirSync(ici)]
    .filter((f) => f.name.endsWith(".ts") && !f.name.endsWith(".test.ts"))
    .map((f) => new URL(f.name, ici));
  for (const f of [...fichiers, new URL("../../../js/carnet.ts", import.meta.url)]) {
    const lignes = (await Deno.readTextFile(f)).split("\n");
    lignes.forEach((l, i) => {
      if (!/Bearer \$\{[^}]*jeton\}/.test(l)) return;
      if (!lignes.slice(i, i + 6).some((x) => x.includes("enTeteDuMembre()"))) {
        oublis.push(`${f.pathname.split("/").pop()}:${i + 1}`);
      }
    });
  }
  assertEquals(oublis, []);
});
