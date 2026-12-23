import { assertEquals } from "@std/assert";
import {
  avatarSur,
  type DemandeDeRp,
  ecrireLaDemande,
  IDEE_MAX,
  lireLaDemande,
} from "./demandes-de-rp.ts";

const PARTENAIRE: DemandeDeRp = {
  quoi: "partenaire",
  type: "capture",
  contexte: true,
  idee: "Jake traque un Lokhlass blessé (le long du fleuve), d'après l'ami « Murphy » !",
  avatar: "https://i.servimg.com/u/f12/avatar.jpg",
};

const LIBRE: DemandeDeRp = {
  quoi: "libre",
  type: "normal",
  sujetId: 1050,
  titre: "La foire aux néons",
  lieu: "Samaragd",
  avatar: null,
};

Deno.test("UNE DEMANDE ÉCRITE SE RELIT À L'IDENTIQUE, idée comprise", () => {
  assertEquals(lireLaDemande(`Je cherche.\n${ecrireLaDemande(PARTENAIRE)}`), PARTENAIRE);
  assertEquals(lireLaDemande(ecrireLaDemande(LIBRE)), LIBRE);
});

Deno.test("LE TEXTE LIBRE NE LAISSE PASSER NI ' NI ) NI ]", () => {
  const m = ecrireLaDemande({ ...PARTENAIRE, idee: "a'b)c]]d,e" });
  assertEquals(/['()\]]/.test(m.slice("[[WM-PARTENAIRE:".length, -2)), false);
  assertEquals((lireLaDemande(m) as { idee: string }).idee, "a'b)c]]d,e");
});

Deno.test("SANS IDÉE DE CONTEXTE, RIEN N'EST GARDÉ du champ", () => {
  const sans = { ...PARTENAIRE, contexte: false };
  assertEquals((lireLaDemande(ecrireLaDemande(sans)) as { idee: string }).idee, "");
});

Deno.test("L'IDÉE EST BORNÉE", () => {
  const longue = { ...PARTENAIRE, idee: "x".repeat(IDEE_MAX + 50) };
  assertEquals(
    (lireLaDemande(ecrireLaDemande(longue)) as { idee: string }).idee.length,
    IDEE_MAX,
  );
});

Deno.test("UN MARQUEUR ABÎMÉ EST ILLISIBLE, PAS RIEN", () => {
  assertEquals(lireLaDemande("Un message ordinaire."), null);
  assertEquals(lireLaDemande("[[WM-PARTENAIRE:partenaire,dressage,1,,]]"), "illisible");
  assertEquals(lireLaDemande("[[WM-PARTENAIRE:partenaire,combat,2,,]]"), "illisible");
  assertEquals(lireLaDemande("[[WM-PARTENAIRE:libre,combat,abc,,,]]"), "illisible");
  assertEquals(lireLaDemande("[[WM-PARTENAIRE:libre,combat,0,,,]]"), "illisible");
  assertEquals(lireLaDemande("[[WM-PARTENAIRE:autre,combat]]"), "illisible");
});

Deno.test("UN AVATAR NE PASSE QU'EN https OU RELATIF AU FORUM", () => {
  assertEquals(avatarSur("https://i.servimg.com/a.jpg"), "https://i.servimg.com/a.jpg");
  assertEquals(avatarSur("/users/4113/a.png"), "/users/4113/a.png");
  assertEquals(avatarSur("javascript:alert(1)"), null);
  assertEquals(avatarSur("data:image/png;base64,AAA"), null);
  assertEquals(avatarSur("http://exemple.fr/a.jpg"), null);
  assertEquals(avatarSur("//exemple.fr/a.jpg"), null);
  assertEquals(avatarSur('https://a.fr/x" onerror="y'), null);
  assertEquals(avatarSur(null), null);
});

Deno.test("UN MARQUEUR TRONQUÉ OU MAL ENCODÉ NE FAIT PAS TOMBER LA DEMANDE", () => {
  //  Un « % » seul ne se décode pas : l'idée est perdue, pas la demande.
  assertEquals(lireLaDemande("[[WM-PARTENAIRE:partenaire,combat,1,%E9%,]]"), {
    quoi: "partenaire",
    type: "combat",
    contexte: true,
    idee: "",
    avatar: null,
  });
  //  Les champs manquants valent vide.
  assertEquals(lireLaDemande("[[WM-PARTENAIRE:partenaire,combat,1]]"), {
    quoi: "partenaire",
    type: "combat",
    contexte: true,
    idee: "",
    avatar: null,
  });
  assertEquals(lireLaDemande("[[WM-PARTENAIRE:libre,combat]]"), "illisible");
  assertEquals(lireLaDemande("[[WM-PARTENAIRE:partenaire]]"), "illisible");
});

Deno.test("UN AVATAR TROP LONG EST REFUSÉ", () => {
  assertEquals(avatarSur("https://a.fr/" + "x".repeat(600)), null);
});
