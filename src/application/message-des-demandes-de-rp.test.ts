import { assertEquals, assertStringIncludes } from "@std/assert";
import { redigerLaReponseALaDemande } from "./message-des-demandes-de-rp.ts";
import type { DemandeADire } from "./ports.ts";

const D: DemandeADire = {
  messageId: 15880,
  sujetId: 311,
  pseudo: "Jake",
  quoi: "partenaire",
  type: "capture",
  rpTitre: "",
  quand: "depot",
};

Deno.test("AU DÉPÔT : LA DEMANDE EST AU TABLEAU, EN HAUT DU SUJET", () => {
  const t = redigerLaReponseALaDemande(D);
  assertStringIncludes(t, "ta demande de RP capture est au tableau, en haut du sujet.");
  assertStringIncludes(t, "Demander un RP");
  assertStringIncludes(t, "J'ai trouvé");
});

Deno.test("AU RETRAIT : ELLE A BIEN ÉTÉ RETIRÉE", () => {
  const t = redigerLaReponseALaDemande({ ...D, type: "combat", quand: "retrait" });
  assertStringIncludes(t, "ta demande de RP combat a bien été retirée du tableau.");
  assertEquals(t.includes("est au tableau"), false);
});

Deno.test("UN RP LIBRE SE NOMME PAR SON TITRE, ÉCHAPPÉ", () => {
  const depot = redigerLaReponseALaDemande({
    ...D,
    quoi: "libre",
    rpTitre: "Au <b>sommet</b>",
  });
  assertStringIncludes(depot, "ton RP libre « Au &lt;b&gt;sommet&lt;/b&gt; » est au tableau");
  assertStringIncludes(depot, "quelqu'un y aura répondu");
  const retrait = redigerLaReponseALaDemande({
    ...D,
    quoi: "libre",
    rpTitre: "  ",
    quand: "retrait",
  });
  assertStringIncludes(retrait, "ton RP libre a bien été retiré du tableau.");
});
