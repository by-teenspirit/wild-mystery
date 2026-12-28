//  LE VRAI FICHIER, lu des deux côtés : la relève s'en sert pour savoir
//  où lire, le navigateur pour savoir où poser la barre. S'ils ne
//  voyaient pas les mêmes lieux, un bouton n'aurait personne derrière.

import { assert, assertEquals, assertRejects } from "@std/assert";
import { FauneEnFichiers } from "./fichiers.ts";
import { formatDuLieu, lieuxDepuis } from "../../navigateur/zone.ts";
import { formatImpose } from "../../application/lire-les-nouveaux-messages.ts";

Deno.test("LA RELÈVE ET LE NAVIGATEUR VOIENT LES MÊMES LIEUX, avec le même format", async () => {
  const texte = await Deno.readTextFile("data/lieux-de-jeu.json");
  const ici = lieuxDepuis(JSON.parse(texte));
  const la = await new FauneEnFichiers((c) => Deno.readTextFile(c)).lieuxDeJeu();
  assertEquals(ici, la);
  assertEquals(ici.map(formatDuLieu), la.map(formatImpose));
  assertEquals(new Set(ici.map((l) => l.forumId)).size, ici.length, "aucun forum en double");
});

Deno.test("AUCUN N'EST UNE ZONE SAUVAGE : elles ont leur fichier et leur curseur", async () => {
  const { zones } = JSON.parse(await Deno.readTextFile("data/zones.json"));
  const sauvages = new Set(zones.map((z: { forumId: number }) => z.forumId));
  const lieux = lieuxDepuis(JSON.parse(await Deno.readTextFile("data/lieux-de-jeu.json")));
  assert(lieux.every((l) => !sauvages.has(l.forumId)));
});

Deno.test("un genre inconnu arrête la relève sur ce fichier, et disparaît du navigateur", async () => {
  const abime = '{"lieux":[{"forumId":5,"nom":"Phenacit","genre":"manoir"}]}';
  await assertRejects(() => new FauneEnFichiers(() => Promise.resolve(abime), "").lieuxDeJeu());
  assertEquals(lieuxDepuis(JSON.parse(abime)), []);
});

//  LE TEST D'AVANT PASSAIT « data/ » COMME RACINE, et la production passe
//  la racine du dépôt : la relève recevait 404 depuis la 0178.
Deno.test("LE FICHIER EST DEMANDÉ SOUS data/, depuis la racine de la relève", async () => {
  const demandes: string[] = [];
  const depot = "https://by-teenspirit.github.io/wild-mystery/";
  await new FauneEnFichiers((c) => {
    demandes.push(c);
    return Promise.resolve('{"lieux":[]}');
  }, depot).lieuxDeJeu();
  assertEquals(demandes, [`${depot}data/lieux-de-jeu.json`]);
});
