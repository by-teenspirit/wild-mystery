import { assertEquals } from "@std/assert";
import { motsDuMessage } from "./reponse-de-rp.ts";

const page = (corps: string) => `<div class="post"><div class="content">${corps}</div></div>`;

Deno.test("les mots se comptent sans les balises ni les tirets", () => {
  assertEquals(motsDuMessage(page("<p>— Tu viens&nbsp;? <b>Oui</b>, demain.</p>")), 4);
});

Deno.test("une citation et un marqueur du jeu ne comptent pas", () => {
  assertEquals(
    motsDuMessage(
      page("<blockquote>Dix mots des autres</blockquote>Les miens [[WM-ACTION:fouiller]]"),
    ),
    2,
  );
});

Deno.test("la signature ne gonfle pas un message court", () => {
  assertEquals(
    motsDuMessage(page('Court.<div class="signature">une longue signature</div>')),
    1,
  );
});

Deno.test("un message vide fait zéro", () => {
  assertEquals(motsDuMessage(""), 0);
});
