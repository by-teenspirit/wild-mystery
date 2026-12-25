import { assert, assertEquals } from "@std/assert";
import {
  appareilDe,
  clePropre,
  codeDuRefus,
  compteOn,
  type Entree,
  nomDeLAppel,
  nomDeLErreur,
  nomDuGeste,
  PAR_ENVOI,
  Usage,
} from "./usage.ts";

const lu = (u: Usage, t: number) =>
  u.vider(t).flat().map((e: Entree) => `${e.onglet}/${e.quoi}/${e.cle}=${e.n}+${e.somme}`)
    .sort();

Deno.test("UN BOUTON PORTE SON NOM DE CODE, sans son état ni la valeur de son attribut", () => {
  assertEquals(
    nomDuGeste(["class", "data-wm-branche", "data-wm-carnet-replier"], ["wm-x"], "BUTTON"),
    "wm-carnet-replier",
  );
  assertEquals(
    nomDuGeste(["class"], ["wm-bouton", "wm-boites__case", "wm-boites__case--prise"], "BUTTON"),
    "wm-boites__case",
  );
  assertEquals(nomDuGeste([], ["autre"], "SUMMARY"), "summary");
});

Deno.test("un nom ne porte ni espace, ni accent, ni phrase", () => {
  assertEquals(clePropre("Répondre à Xaden"), "R-pondre-Xaden");
  assertEquals(clePropre(""), "inconnu");
  assertEquals(clePropre("a".repeat(200)).length, 80);
});

Deno.test("L'APPEL PERD SES FILTRES : ils portent des identifiants", () => {
  assertEquals(nomDeLAppel("https://x.supabase.co/rest/v1/rpc/ranger", "POST"), "ranger");
  assertEquals(
    nomDeLAppel("https://x.supabase.co/rest/v1/joueur?id=eq.42", "PATCH"),
    "joueur.patch",
  );
  assertEquals(
    nomDeLAppel("https://x.supabase.co/auth/v1/otp?redirect_to=a", "POST"),
    "auth.otp",
  );
  assertEquals(nomDeLAppel("https://mysteryinrhode.forumactif.com/profile", "GET"), null);
});

Deno.test("LE REFUS GARDE SON CODE, JAMAIS SA PHRASE", () => {
  assertEquals(codeDuRefus({ message: "SAC_VIDE" }, 400), "SAC_VIDE");
  assertEquals(codeDuRefus({ message: "SAC_VIDE : Potion de Lyra" }, 400), "SAC_VIDE");
  assertEquals(codeDuRefus({ message: 'value "Lyra" is too long' }, 400), "HTTP_400");
  assertEquals(codeDuRefus(null, 502), "HTTP_502");
});

Deno.test("une erreur dit où, et celle d'une extension est ignorée", () => {
  assertEquals(
    nomDeLErreur("TypeError", "https://by.github.io/wild-mystery/js/carnet.js?v=2", 12),
    "TypeError@carnet.js:12",
  );
  assertEquals(nomDeLErreur("TypeError", "chrome-extension://abc/x.js", 12), null);
  assertEquals(nomDeLErreur("", "", 0), "erreur@masquee");
});

Deno.test("LE TEMPS NE COMPTE QUE PAGE VISIBLE, et un passage éclair se voit", () => {
  const u = new Usage();
  u.entrer("mon-jeu", 0);
  u.suspendre(10_000);
  u.reprendre(60_000);
  u.entrer("mon-sac", 62_500);
  u.entrer("mon-sac", 63_000);
  u.entrer("mes-rp", 64_500);
  assertEquals(lu(u, 64_500), [
    "mes-rp/ouvert/onglet=1+0",
    "mon-jeu/ouvert/onglet=1+0",
    "mon-jeu/temps/actif=1+12",
    "mon-sac/bref/onglet=1+0",
    "mon-sac/ouvert/onglet=1+0",
    "mon-sac/temps/actif=1+2",
  ]);
});

Deno.test("VIDER AU MILIEU D'UN ONGLET ne le recompte pas, et ne le dit pas bref", () => {
  const u = new Usage();
  u.entrer("ecrire", 0);
  assertEquals(lu(u, 60_400), ["ecrire/ouvert/onglet=1+0", "ecrire/temps/actif=1+60"]);
  assert(u.vide);
  u.entrer("mon-sac", 61_600);
  assertEquals(lu(u, 61_600), ["ecrire/temps/actif=1+1", "mon-sac/ouvert/onglet=1+0"]);
});

Deno.test("franchir la porte vite n'est pas un passage éclair", () => {
  const u = new Usage();
  u.entrer("porte", 0);
  u.entrer("mon-jeu", 900);
  assertEquals(lu(u, 900), ["mon-jeu/ouvert/onglet=1+0", "porte/ouvert/onglet=1+0"]);
});

Deno.test("les gestes s'additionnent, et rien ne part sans onglet", () => {
  const u = new Usage();
  u.ajouter("geste", "wm-a");
  assert(u.vide);
  u.entrer("mon-sac", 0);
  u.ajouter("geste", "wm-a");
  u.ajouter("geste", "wm-a");
  u.ajouter("lent", "ranger", 3200.4);
  const vus = lu(u, 0);
  assert(vus.includes("mon-sac/geste/wm-a=2+0"));
  assert(vus.includes("mon-sac/lent/ranger=1+3200"));
});

Deno.test("les paquets restent à la taille que la base accepte", () => {
  const u = new Usage();
  u.entrer("mon-sac", 0);
  for (let i = 0; i < 150; i++) u.ajouter("geste", `wm-${i}`);
  assertEquals(u.vider(0).map((p) => p.length), [PAR_ENVOI, 51]);
});

Deno.test("LE CHOIX DE LA PERSONNE PASSE AVANT TOUT", () => {
  assertEquals(compteOn(null, false), true);
  assertEquals(compteOn(null, true), false);
  assertEquals(compteOn("oui", true), true);
  assertEquals(compteOn("non", false), false);
  assertEquals([390, 900, 1440].map(appareilDe), ["telephone", "tablette", "ordinateur"]);
});
