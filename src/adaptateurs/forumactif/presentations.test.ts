// ════════════════════════════════════════════════════════════════════
//  Les pages sont montées sur les gabarits du dépôt : `topics_list_box`
//  pour une ligne, `viewforum_body` pour `data-wm-forum`, et le message
//  relevé dans `fixtures/sujet-813.html`. La fiche, elle, sort de
//  `publier` — la fonction qui écrit les vraies.
// ════════════════════════════════════════════════════════════════════
import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { type Fiche, ficheVide, publier } from "../../navigateur/fiche.ts";
import {
  auteursDeLaSection,
  enClair,
  pagesDeLaSection,
  presentationDuSujet,
  PresentationsForumactif,
  sujetsDeLaSection,
} from "./presentations.ts";

//  « par AUTEUR » suit le titre (`TOPIC_AUTHOR`), puis le dernier
//  posteur (`LAST_POST_AUTHOR`) : c'est l'ordre du gabarit.
const ligne = (id: number, titre: string, auteur = 4, dernier = 3) =>
  `<li class="row row1"><h2 class="topic-title hierarchy">
     <a class="topictitle" href="/t${id}-${titre}">${titre}</a></h2>
     &nbsp;par&nbsp;<a href="/u${auteur}"><span style="color:#808080">Auteur</span></a>
   <dd class="lastpost"><a href="/u${dernier}-x">Dernier</a> <a href="/t${id}-${titre}#15800">dernier</a></dd></li>`;
const section = (id: number, sujets: readonly number[], pages: readonly number[] = []) =>
  `<html><title>Section</title><nav><a href="/f7-presentations">Présentations</a></nav>
   <div class="wm-forum" data-wm-forum="${id}">${
    sujets.map((s) => ligne(s, `sujet-${s}`)).join("")
  }${pages.map((p) => `<a href="/f${id}p${p}-x">${p}</a>`).join("")}</div></html>`;

const message = (id: number, auteur: number, corps: string) =>
  `<div id="p${id}" class="post post--${id} post-group-5"><div class="postprofile-avatar" data-id="${auteur}"></div>
   <div class="postprofile-name"><strong>Pseudo ${auteur}</strong></div>
   <div class="postbody"><div class="content"><div>${corps}</div></div></div></div>`;

const fiche = (nom: string, visage: string, adresse: readonly [string, string, string]) => {
  const v = ficheVide();
  const f: Fiche = {
    ...v,
    nom,
    joueur: { ...v.joueur, "j-avatar": visage },
    identite: {
      ...v.identite,
      "h-ville": adresse[0],
      "h-type": adresse[1],
      "h-numero": adresse[2],
    },
  };
  return publier(f);
};
const REFUS = `<html><title>Informations</title><p>Vous n'êtes pas autorisé.</p></html>`;

Deno.test("les sujets d'une section, une fois chacun", () => {
  assertEquals(sujetsDeLaSection(section(7, [1040, 1041]), 7), [1040, 1041]);
  assertEquals(sujetsDeLaSection(section(7, []), 7), [], "vide est une réponse");
});

Deno.test("UNE PAGE DE REFUS N'EST PAS UNE SECTION VIDE", () => {
  assertThrows(() => sujetsDeLaSection(REFUS, 7), Error, "« Informations »");
  //  ET UNE AUTRE SECTION NON PLUS, même si le menu cite la bonne.
  assertThrows(() => sujetsDeLaSection(section(49, [3]), 7), Error, "/f7-");
});

Deno.test("les autres pages se suivent par leurs liens", () => {
  assertEquals(pagesDeLaSection(section(49, [], [50, 25, 0, 25]), 49), [25, 50]);
  assertEquals(pagesDeLaSection(section(49, [], [50]), 7), []);
});

Deno.test("la fiche donne le visage et l'adresse", () => {
  const html = message(
    15900,
    12,
    fiche("Lou Ferreri", "Ruaridh Mollica", ["Port-Amarée", "Maison", "n° 7"]),
  );
  assertEquals(presentationDuSujet(html, 1040), {
    sujetId: 1040,
    forumUserId: 12,
    personnage: "Lou Ferreri",
    faceclaim: "Ruaridh Mollica",
    ville: "Port-Amarée",
    typeDeLogement: "Maison",
    numeroDeLogement: 7,
  });
});

Deno.test("un champ laissé vide ne réserve pas son texte d'invite", () => {
  const lue = presentationDuSujet(message(1, 12, fiche("Lou", "", ["", "", ""])), 1040);
  assertEquals([lue?.faceclaim, lue?.ville, lue?.numeroDeLogement], ["", "", null]);
});

Deno.test("une fiche encore sans nom retient quand même son visage", () => {
  const lue = presentationDuSujet(message(1, 12, fiche("", "Finn Cole", ["", "", ""])), 1040);
  assertEquals([lue?.personnage, lue?.faceclaim], ["", "Finn Cole"]);
});

Deno.test("les balises et les entités ne font pas partie du nom", () => {
  assertEquals(enClair("<b>Timoth&eacute;e</b>  Chalamet<br>"), "Timothée Chalamet");
});

Deno.test("UNE FICHE CITÉE EN RÉPONSE NE RÉSERVE RIEN", () => {
  const html = message(1, 12, "Bonjour, une question") +
    message(2, 13, fiche("Lou", "Finn Cole", ["", "", ""]));
  assertEquals(presentationDuSujet(html, 1040), null);
});

Deno.test("le forum entier : en attente, validées, illisibles", async () => {
  const pages: Record<string, string> = {
    "/f7-": section(7, [1040, 1041, 50]),
    "/f49-": section(49, [1015], [50]),
    "/f49p50-": section(49, [1016]),
    "/t1040-": message(1, 12, fiche("Lou", "Finn Cole", ["", "", ""])),
    "/t1041-": "<html>panne</html>",
    "/t50-": message(2, 3, "Comment se présenter"),
  };
  const lu = await new PresentationsForumactif((c) => Promise.resolve(pages[c] ?? REFUS))
    .presentationsDuForum();
  assertEquals(lu.enCours.map((p) => [p.sujetId, p.faceclaim]), [[1040, "Finn Cole"]]);
  assertEquals(lu.validees, [1015, 1016]);
  //  « Je ne trouve pas ta présentation » (26 décembre, sur Jake) : les
  //  validées portent maintenant leur auteur, lu dans la liste.
  assertEquals(lu.auteursDesValidees, [
    { sujetId: 1015, forumUserId: 4 },
    { sujetId: 1016, forumUserId: 4 },
  ]);
  assertEquals(lu.illisibles, [1041]);
});

Deno.test("L'AUTEUR D'UN SUJET EST LE PREMIER PROFIL APRÈS SON TITRE, pas le dernier posteur", () => {
  const html =
    `<div data-wm-forum="49">${ligne(1022, "winnifred", 7, 1)}${ligne(1023, "xaden", 6, 4)}` +
    `<li><a class="topictitle" href="/t1030-sans-auteur">sans auteur</a></li></div>`;
  assertEquals([...auteursDeLaSection(html)], [[1022, 7], [1023, 6]]);
});

Deno.test("une fiche déplacée pendant la lecture compte comme validée", async () => {
  const lu = await new PresentationsForumactif((c) =>
    Promise.resolve(c === "/f7-" ? section(7, [9]) : section(49, [9]))
  ).presentationsDuForum();
  assertEquals([lu.enCours, lu.validees], [[], [9]]);
});

Deno.test("SI UNE DES DEUX SECTIONS SE FERME, RIEN N'EST RENDU", async () => {
  await assertRejects(
    () =>
      new PresentationsForumactif((c) => Promise.resolve(c === "/f7-" ? section(7, []) : REFUS))
        .presentationsDuForum(),
    Error,
    "/f49-",
  );
});
