import { assertEquals } from "@std/assert";
import {
  adresseOuvrable,
  adressePropre,
  lireMonCoin,
  nomDeLaPage,
  provenance,
  resumeDuCoin,
} from "./mon-coin.ts";

const ICI = "https://mysteryinrhode.forumactif.com";

Deno.test("UNE ADRESSE QUI EXÉCUTE DU CODE N'EST JAMAIS UN FAVORI", () => {
  for (
    const a of [
      "javascript:alert(1)",
      " JavaScript:alert(1)",
      "data:text/html,x",
      "vbscript:x",
      "https://moi:secret@exemple.fr/",
      "",
      "deux mots",
      "bonjour",
    ]
  ) assertEquals(adressePropre(a, ICI), null, a);
  assertEquals(adresseOuvrable("//ailleurs.fr"), null);
  assertEquals(adresseOuvrable("/\\ailleurs.fr"), null);
});

Deno.test("une page du forum devient relative et perd ses jetons", () => {
  assertEquals(adressePropre(`${ICI}/t92-le-marche#15`, ICI), "/t92-le-marche#15");
  assertEquals(adressePropre(`${ICI}/post?t=9&tid=abc&sid=def`, ICI), "/post?t=9");
  assertEquals(adressePropre("/h17-mon-carnet", ICI), "/h17-mon-carnet");
});

Deno.test("un site d'ailleurs garde son adresse, et reçoit son protocole", () => {
  assertEquals(adressePropre("exemple.fr/avatars", ICI), "https://exemple.fr/avatars");
  assertEquals(adressePropre("https://exemple.fr/a?sid=1", ICI), "https://exemple.fr/a?sid=1");
});

Deno.test("le nom d'une page perd le compteur de messages", () => {
  assertEquals(nomDeLaPage("(1) Pension d'Aulne"), "Pension d'Aulne");
  assertEquals(nomDeLaPage(" "), "Une page du forum");
  assertEquals([...nomDeLaPage("x".repeat(200))].length, 80);
});

Deno.test("un favori dit d'où il vient", () => {
  const cas = {
    "/t40-mon-rp": "Sujet",
    "/t40p20-mon-rp#312": "Sujet",
    "/t977-le-comptoir": "Boutique",
    "/t72-boutique-speciale": "Boutique",
    "/t720-un-rp": "Sujet",
    "/h17-mon-carnet#mes-boites": "Mon carnet",
    "/h1-par-ou-commencer": "Annexe",
    "/f41-l-espace-rondoudou": "Forum",
    "/c3-la-region": "Forum",
    "/u4": "Profil",
    "/privmsg?folder=inbox": "Messagerie",
    "/": "Page du forum",
    "https://www.exemple.fr/avatars": "exemple.fr",
  };
  for (const [adresse, dit] of Object.entries(cas)) assertEquals(provenance(adresse), dit);
});

Deno.test("la réponse de la base est relue ligne à ligne", () => {
  assertEquals(lireMonCoin(null), null);
  const c = lireMonCoin({
    note: "coucou",
    version: 3,
    favoris: [{ id: "a", nom: "Un", adresse: "/t1-" }, {
      id: "b",
      nom: "Mauvais",
      adresse: "javascript:1",
    }],
  });
  assertEquals(c?.favoris.map((f) => f.nom), ["Un"]);
  assertEquals(resumeDuCoin(c!), "Un favori et une note.");
  assertEquals(
    resumeDuCoin({ note: " ", version: 0, favoris: [] }),
    "Garde ici tes pages préférées et tes notes.",
  );
});
