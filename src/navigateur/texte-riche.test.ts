import { assertEquals } from "@std/assert";
import { texteNu, versLaPage, versLeForum } from "./texte-riche.ts";

Deno.test("texte riche — les lignes du navigateur deviennent des retours à la ligne", () => {
  assertEquals(
    versLeForum("Un<div>deux</div><div><br></div><div>trois</div>"),
    "Un\ndeux\n\ntrois",
  );
});

Deno.test("texte riche — les balises du navigateur prennent leur nom court", () => {
  assertEquals(
    versLeForum("<strong>a</strong> <em>b</em> <strike>c</strike>"),
    "<b>a</b> <i>b</i> <s>c</s>",
  );
});

Deno.test("texte riche — ce qui n'est pas permis part, son texte reste", () => {
  assertEquals(versLeForum('<font face="x">a</font><script>b</script>'), "ab");
  assertEquals(
    versLeForum('<span style="color:#8b4725;position:fixed">a</span>'),
    '<span style="color:#8b4725">a</span>',
  );
  assertEquals(versLeForum('<a href="javascript:x">a</a>'), "<a>a</a>");
});

Deno.test("texte riche — les espaces insécables du navigateur redeviennent des espaces", () => {
  assertEquals(versLeForum("a&nbsp; b"), "a  b");
});

Deno.test("texte riche — un bloc ne laisse pas de ligne vide autour de lui", () => {
  assertEquals(versLeForum("<div>a</div><h3>T</h3><div>b</div>"), "a<h3>T</h3>b");
  assertEquals(
    versLeForum('a<div style="text-align: center;">c</div>b'),
    'a<div style="text-align:center">c</div>b',
  );
});

Deno.test("texte riche — un dialogue garde sa voix", () => {
  assertEquals(
    versLeForum('<span data-wm-voix="moi">« Oui. »</span>'),
    '<span data-wm-voix="moi">« Oui. »</span>',
  );
});

Deno.test("texte riche — un brouillon d'avant s'ouvre mis en forme, et revient pareil", () => {
  const code = "La brume.\n<b>Elle</b> attend.\n\n<i>Fin</i>";
  const { html, propre } = versLaPage(code);
  assertEquals(propre, true);
  assertEquals(html, "La brume.<br><b>Elle</b> attend.<br><br><i>Fin</i>");
  assertEquals(versLeForum(html), code);
});

Deno.test("texte riche — un code que la zone ne sait pas garder s'ouvre en mode code", () => {
  assertEquals(
    versLaPage('<div class="fiche"><table><tr><td>a</td></tr></table></div>').propre,
    false,
  );
  assertEquals(versLaPage('<span style="position:absolute">a</span>').propre, false);
  assertEquals(versLaPage("<!-- note -->a").propre, false);
});

Deno.test("texte riche — un < seul reste du texte", () => {
  assertEquals(versLaPage("3 < 4").html, "3 &lt; 4");
});

Deno.test("texte riche — le texte nu n'a plus de balises", () => {
  assertEquals(
    texteNu('<span data-wm-voix="moi">« Oui. »</span> &amp; non'),
    " « Oui. »  & non",
  );
});
