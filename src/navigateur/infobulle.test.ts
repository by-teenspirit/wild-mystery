import { assertEquals } from "@std/assert";
import { comptesDeLaPage, faitsDepuis, ligneDuJeu, messagesDepuis } from "./infobulle.ts";

//  ── CE QU'ON MESURE, ET POURQUOI ────────────────────────────────────
//
//  L'infobulle est l'élément le plus vu du forum après la barre de
//  navigation. Une phrase fausse s'y lit cent fois par jour, et c'est
//  ce que ces contrôles tiennent : l'accord, le repli quand la base ne
//  sait pas, et la liste de numéros qu'on envoie.

Deno.test("LES NUMÉROS DE PROFIL SE RELÈVENT SANS DOUBLON", () => {
  //  Relevé sur /t1020 le 3 décembre : 49 liens pour quatre joueurs.
  assertEquals(
    comptesDeLaPage(["/u4", "/u5", "/u4", "/u6", "/u4rpgsheet", "/u5friends"]),
    [4, 5, 6],
  );
});

Deno.test("ET CE QUI N'EST PAS UN PROFIL N'EN EST PAS UN", () => {
  //  `/unanswered` commence par `/u` et n'a rien à voir : c'est le
  //  chiffre juste après le `u` qui tranche.
  assertEquals(
    comptesDeLaPage([
      "/unanswered",
      "/users",
      "/u",
      "/u0",
      "/t1020-test",
      "https://ailleurs.test/u4",
      "/u12",
    ]),
    [12],
  );
});

Deno.test("UNE LIGNE MALFORMÉE EST IGNORÉE, PAS UNE ERREUR", () => {
  //  Lever ici viderait toutes les infobulles de la page pour un seul
  //  joueur de travers.
  const faits = faitsDepuis([
    { forumUserId: 4, palier: 2, badges: 3 },
    { forumUserId: "5", palier: 1, badges: 0 },
    { forumUserId: 6, palier: null, badges: 0 },
    { forumUserId: 7, palier: 1, badges: -1 },
    null,
    { forumUserId: 8, palier: 1, badges: 0 },
  ]);
  assertEquals([...faits.keys()], [4, 8]);
  assertEquals(faits.get(4), { forumUserId: 4, palier: 2, badges: 3 });
});

Deno.test("UNE RÉPONSE QUI N'EST PAS UN TABLEAU REND UNE TABLE VIDE", () => {
  for (const brut of [null, undefined, 42, "[]", {}]) {
    assertEquals(faitsDepuis(brut).size, 0);
  }
});

Deno.test("LA LIGNE DIT LE PALIER, LES BADGES ET LES MESSAGES", () => {
  assertEquals(
    ligneDuJeu({ forumUserId: 4, palier: 2, badges: 2 }, 148),
    "palier 2 · 2 badges · 148 messages",
  );
});

Deno.test("ELLE ACCORDE, PARCE QUE LE CSS NE SAIT PAS LE FAIRE", () => {
  assertEquals(
    ligneDuJeu({ forumUserId: 4, palier: 1, badges: 1 }, 1),
    "palier 1 · 1 badge · 1 message",
  );
  //  « 0 badges » dans l'élément le plus vu du forum se remarque.
  assertEquals(
    ligneDuJeu({ forumUserId: 4, palier: 1, badges: 0 }, 0),
    "palier 1 · aucun badge · aucun message",
  );
});

Deno.test("SANS FAIT DE JEU, IL RESTE LES MESSAGES — ET PAS UN TROU", () => {
  //  Compte sans fiche validée, ou base injoignable. La phrase se
  //  raccourcit ; elle ne dit pas « palier ? », qui ferait croire à
  //  une panne.
  assertEquals(ligneDuJeu(undefined, 148), "148 messages");
  //  Et sans rien du tout, rien : le module n'écrit pas la ligne
  //  plutôt que d'en poser une vide qui prendrait sa place.
  assertEquals(ligneDuJeu(undefined, null), "");
});

Deno.test("LE NOMBRE DE MESSAGES SE RELIT DANS LA PHRASE DU GABARIT", () => {
  //  ModernBB écrit « Messages: 12 », et notre gabarit garde la
  //  variable telle quelle.
  assertEquals(messagesDepuis("Messages: 12"), 12);
  assertEquals(messagesDepuis("12 messages"), 12);
  //  LES ESPACES DE MILLIERS COMPTENT : « 1 248 » est un nombre, pas
  //  deux — et Forumactif met une insécable.
  assertEquals(messagesDepuis("Messages : 1 248"), 1248);
  assertEquals(messagesDepuis("Messages : 1 248"), 1248);
});

Deno.test("ET UNE PHRASE SANS CHIFFRE NE REND PAS ZÉRO", () => {
  //  Zéro message et « on ne sait pas » ne se disent pas pareil.
  assertEquals(messagesDepuis("Messages :"), null);
  assertEquals(messagesDepuis(null), null);
  assertEquals(messagesDepuis(undefined), null);
});
