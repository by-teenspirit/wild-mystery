import { assertEquals } from "@std/assert";
import {
  avatarDuForum,
  type CarteDeDemande,
  compter,
  depuisQuand,
  filtrer,
  gestesPossibles,
  lireLeTableau,
  messageDeLaDemande,
  parPartie,
  sujetColle,
} from "./demandes-de-rp.ts";
import { lireLaDemande } from "../domaine/demandes-de-rp.ts";

const BRUT = {
  messageId: 20,
  quoi: "partenaire",
  type: "capture",
  contexte: true,
  idee: "Un Lokhlass",
  pseudo: "Jake",
  forumUserId: 4,
  avatar: "https://i.servimg.com/a.jpg",
  deposeLe: "2026-12-21T10:00:00Z",
  trouve: false,
  rpSujetId: null,
  rpTitre: "",
  rpLieu: "",
};
const CARTE = lireLeTableau([BRUT])![0];
const LIBRE: CarteDeDemande = {
  ...CARTE,
  messageId: 21,
  quoi: "libre",
  type: "normal",
  rpSujetId: 1050,
};

Deno.test("LE TABLEAU SE RELIT, ET UNE LIGNE ABÎMÉE EST LAISSÉE DE CÔTÉ", () => {
  assertEquals(CARTE.idee, "Un Lokhlass");
  assertEquals(
    lireLeTableau([BRUT, { ...BRUT, type: "dressage" }, { messageId: "x" }])!.length,
    1,
  );
  assertEquals(lireLeTableau({ pas: "une liste" }), null);
  assertEquals(lireLeTableau([{ ...BRUT, avatar: "javascript:x" }])![0].avatar, null);
});

Deno.test("DEPUIS COMBIEN DE TEMPS, en mots", () => {
  const t = Date.parse("2026-12-23T12:00:00Z");
  assertEquals(depuisQuand("2026-12-23T11:59:40Z", t), "à l'instant");
  assertEquals(depuisQuand("2026-12-23T11:59:00Z", t), "il y a 1 minute");
  assertEquals(depuisQuand("2026-12-23T07:00:00Z", t), "il y a 5 heures");
  assertEquals(depuisQuand("2026-12-22T11:00:00Z", t), "il y a 1 jour");
  assertEquals(depuisQuand("2026-12-20T12:00:00Z", t), "il y a 3 jours");
  assertEquals(depuisQuand("n'importe quoi", t), "");
});

Deno.test("LES FILTRES COMPTENT PAR TYPE, ET LES DEUX PARTIES SE SÉPARENT", () => {
  const toutes = [CARTE, LIBRE, { ...CARTE, messageId: 22, type: "combat" as const }];
  assertEquals(compter(toutes), { tout: 3, capture: 1, combat: 1, normal: 1 });
  assertEquals(filtrer(toutes, "combat").map((c) => c.messageId), [22]);
  assertEquals(filtrer(toutes, "tout").length, 3);
  assertEquals(parPartie(toutes).libres.map((c) => c.messageId), [21]);
});

Deno.test("SEUL L'AUTEUR A DES BOUTONS ; UN RP LIBRE SE RETIRE SEULEMENT ; TROUVÉE, PLUS RIEN", () => {
  assertEquals(gestesPossibles(CARTE, 4), ["trouve", "retire"]);
  assertEquals(gestesPossibles(CARTE, 5), []);
  assertEquals(gestesPossibles(CARTE, null), []);
  assertEquals(gestesPossibles(LIBRE, 4), ["retire"]);
  assertEquals(gestesPossibles({ ...CARTE, trouve: true }, 4), []);
});

Deno.test("UN SUJET COLLÉ SE RECONNAÎT SOUS TOUTES SES FORMES", () => {
  assertEquals(
    sujetColle("https://mysteryinrhode.forumactif.com/t1050-la-foire-aux-neons"),
    1050,
  );
  assertEquals(sujetColle("/t1050"), 1050);
  assertEquals(sujetColle("https://mysteryinrhode.forumactif.com/t1050p25-la-foire"), 1050);
  assertEquals(sujetColle("  1050 "), 1050);
  assertEquals(sujetColle("https://mysteryinrhode.forumactif.com/f12-pyrite"), null);
  assertEquals(sujetColle("bonjour"), null);
});

Deno.test("LE MESSAGE SE LIT EN CLAIR, ET SON MARQUEUR SE RELIT", () => {
  const d = {
    quoi: "partenaire" as const,
    type: "combat" as const,
    contexte: false,
    idee: "",
    avatar: null,
  };
  const m = messageDeLaDemande(d);
  assertEquals(m.startsWith("Je cherche un partenaire pour un RP combat."), true);
  assertEquals(m.includes("on l'invente ensemble"), true);
  assertEquals(lireLaDemande(m), d);
  const libre = messageDeLaDemande(
    {
      quoi: "libre",
      type: "normal",
      sujetId: 1050,
      titre: "La foire",
      lieu: "Samaragd",
      avatar: null,
    },
    "/t1050-la-foire",
  );
  assertEquals(libre.includes("[url=/t1050-la-foire]La foire[/url] — Samaragd."), true);
});

Deno.test("L'AVATAR DU FORUM SE TIRE DE SON <img>", () => {
  assertEquals(
    avatarDuForum('<img src="https://i.servimg.com/a.jpg" alt="" />'),
    "https://i.servimg.com/a.jpg",
  );
  assertEquals(avatarDuForum("<img src='/users/1/a.png'>"), "/users/1/a.png");
  assertEquals(avatarDuForum(""), null);
  assertEquals(avatarDuForum('<img src="javascript:x">'), null);
});
