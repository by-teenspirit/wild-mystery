import { assertEquals } from "@std/assert";
import { bienvenuesParmi, demandeDeLAide, longueurDuTexte, pseudosCites } from "./entraide.ts";

Deno.test("on accueille dans les présentations des autres", () => {
  const s = (sujetId: number, forumId: number, ouvertPar?: number | null) => ({
    sujetId,
    forumId,
    ouvertPar,
  });
  assertEquals(
    bienvenuesParmi(4, [
      s(1, 7, 9),
      s(2, 49, 8),
      s(3, 7, 4),
      s(4, 7, null),
      s(5, 7),
      s(6, 12, 9),
    ]),
    [1, 2],
  );
});

Deno.test("la demande d'aide se reconnaît à son formulaire", () => {
  assertEquals(demandeDeLAide("<b>J'ai besoin d'aide pour lancer mon perso</b>"), true);
  assertEquals(demandeDeLAide("J&#39;ai besoin d&#39;aide pour lancer mon perso"), true);
  assertEquals(demandeDeLAide("J’ai besoin d’aide pour lancer mon perso"), true);
  assertEquals(demandeDeLAide("Tu as besoin d'aide ?"), false);
});

Deno.test("les citations donnent les pseudos, une fois chacun", () => {
  const c = (n: string) =>
    `<blockquote><cite><strong>${n}</strong> a écrit:</cite>x</blockquote>`;
  assertEquals(pseudosCites(c("Noor") + c("Jake Dalziel") + c("Noor")), [
    "Noor",
    "Jake Dalziel",
  ]);
  assertEquals(pseudosCites("Noor a écrit hier"), []);
});

Deno.test("LA LONGUEUR NE COMPTE NI LA CITATION NI LA SIGNATURE", () => {
  const corps = `<div class="postprofile">Trois cents messages</div>
    <div class="content"><blockquote><cite>Noor a écrit:</cite>${"mot ".repeat(80)}</blockquote>
    Bon <b>courage</b>&nbsp;!</div><div class="signature">${"s".repeat(200)}</div>`;
  assertEquals(longueurDuTexte(corps), "Bon courage !".length);
  assertEquals(longueurDuTexte("Bonjour"), 7);
});
