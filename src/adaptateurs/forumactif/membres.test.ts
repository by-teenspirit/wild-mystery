// ════════════════════════════════════════════════════════════════════
//  Les décors viennent de la VRAIE page, relevée le 16 novembre sur
//  mysteryinrhode.forumactif.com. Un décor qui ne reproduit pas ce que
//  l'hôte sert ne mesure que lui-même — c'est la leçon que `recherche.ts`
//  a payée avant celle-ci.
// ════════════════════════════════════════════════════════════════════
import { assertEquals } from "@std/assert";
import {
  AdministrateursForumactif,
  membresDuGroupe,
  messagesDeLaListe,
  pagesDeLaListe,
  pseudosDeLaListe,
} from "./membres.ts";

/** Une ligne, telle que le gabarit l'écrit avec sa couleur de groupe. */
const ligne = (id: number, nom: string, couleur = "#4C8A52") =>
  `<li class="wm-membres__ligne row1"><span class="wm-membres__col wm-membres__col--qui">
     <span class="wm-membres__qui">
       <a class="wm-membres__nom" href="/u${id}"><span class="group-5 usr_grp_clr" style="color:${couleur}"><strong>${nom}</strong></span></a>
       <span class="wm-membres__sous" data-wm-profil="/u${id}"></span>
     </span></span></li>`;

const LISTE = `<div class="wm-membres"><ul class="wm-membres__liste" id="memberlist">
  ${ligne(5, "Erin Kavanagh")}
  ${ligne(1, "Arceus", "#8B4723")}
  ${ligne(4, "Jake Dalziel")}
  ${ligne(3, "Ma&icirc;tre du Jeu")}
</ul></div>`;

Deno.test("la liste des membres rend qui s'appelle comment", () => {
  const t = pseudosDeLaListe(LISTE);
  assertEquals(t.size, 4);
  assertEquals(t.get(5), "Erin Kavanagh");
  assertEquals(t.get(1), "Arceus");
  //  LE CAS QUI A TOUT DÉCLENCHÉ : u4 s'appelait « Compte de test », il
  //  s'appelle « Jake Dalziel ». C'est ce renommage qui faisait
  //  chercher la relève avec un nom que le forum ne connaît plus.
  assertEquals(t.get(4), "Jake Dalziel");
  //  L'ENVELOPPE DE COULEUR SAUTE, LE NOM RESTE, et les entités se
  //  décodent — « Maître » arrive en `Ma&icirc;tre`.
  assertEquals(t.get(3), "Maître du Jeu");
});

Deno.test("ELLE N'ATTRAPE PAS LE /u DE LA BARRE DE NAVIGATION", () => {
  //  La page porte le lien de profil de la personne connectée, hors de
  //  la liste. Le prendre renommerait le Maître du Jeu avec le pseudo
  //  de tout le monde — c'est pour ça que l'ancre est
  //  `wm-membres__nom` et pas « un lien vers /u quelque part ».
  const avecBarre = `<nav class="wm-nav"><a href="/u3">Maître du Jeu</a></nav>
    <a class="wm-nav__profil" href="/u3">Mon profil</a>
    ${LISTE}
    <div class="lastpost"><a href="/u1">Arceus</a></div>`;
  const t = pseudosDeLaListe(avecBarre);
  assertEquals(t.size, 4);
  assertEquals([...t.keys()].sort((a, b) => a - b), [1, 3, 4, 5]);
});

Deno.test("un nom vide ne renomme personne", () => {
  //  Mieux vaut un nom vieux d'une heure qu'un membre appelé « rien ».
  const t = pseudosDeLaListe(
    `<a class="wm-membres__nom" href="/u9"><img src="x.png"></a>` + ligne(2, "Vraie"),
  );
  assertEquals(t.has(9), false);
  assertEquals(t.get(2), "Vraie");
});

Deno.test("et une page sans liste rend une table vide, pas une erreur", () => {
  //  Une page d'erreur, une maintenance, un gabarit en travaux : la
  //  relève doit continuer avec les noms qu'elle a déjà.
  assertEquals(pseudosDeLaListe("").size, 0);
  assertEquals(pseudosDeLaListe("<html><body>Erreur</body></html>").size, 0);
});

Deno.test("les pages suivantes se suivent par les liens du forum", () => {
  //  ON NE DEVINE PAS LE PAS. Mesuré le 16 novembre, `?start=50` répond
  //  200 avec zéro membre : un pas deviné de 50 sauterait la moitié des
  //  membres si le forum en affiche 25 par page.
  const code = `<div class="pagination">
    <a href="/memberlist?start=0">1</a>
    <a href="/memberlist?mode=joined&amp;order=ASC&amp;start=25">2</a>
    <a href="/memberlist?mode=joined&amp;order=ASC&amp;start=50">3</a>
    <a href="/memberlist?mode=joined&amp;order=ASC&amp;start=25">2</a>
  </div>`;
  assertEquals(pagesDeLaListe(code), [
    "/memberlist?mode=joined&order=ASC&start=25",
    "/memberlist?mode=joined&order=ASC&start=50",
  ]);
});

Deno.test("et la page courante n'est pas rendue comme suivante", () => {
  //  Sinon la relève se relit elle-même en boucle.
  assertEquals(pagesDeLaListe(`<a href="/memberlist?start=0">1</a>`), []);
  assertEquals(pagesDeLaListe("pas de pagination du tout"), []);
});

// ── le groupe Administrateurs ───────────────────────────────────────

Deno.test("membresDuGroupe lit la page d'un groupe", () => {
  const page = `
    <ul class="wm-groupe__grille">
      <li class="wm-groupe__carte wm-groupe__carte--mod">
        <a class="wm-groupe__nom" href="/u4"><span class="group-1"
          style="color:#8c2157"><strong>Jake Dalziel</strong></span></a>
      </li>
    </ul>
    <ul class="wm-groupe__grille">
      <li class="wm-groupe__carte"><a class="wm-groupe__nom" href="/u5">Erin Kavanagh</a></li>
      <li class="wm-groupe__carte"><a class="wm-groupe__nom" href="/u7">Winifred Sainclair</a></li>
    </ul>`;
  assertEquals(
    [...membresDuGroupe(page)],
    [[4, "Jake Dalziel"], [5, "Erin Kavanagh"], [7, "Winifred Sainclair"]],
  );
});

Deno.test("membresDuGroupe ignore les liens /u hors du gabarit", () => {
  //  RELEVÉ LE 28 NOVEMBRE : la page du groupe porte un `/u4 · Voir mon
  //  profil` dans la barre latérale — la personne CONNECTÉE. Sans la
  //  classe, la relève se serait donnée les droits elle-même.
  const page = `
    <a href="/u4" class="mon-profil">Voir mon profil</a>
    <a href="/u99">Un lien de signature</a>
    <li><a class="wm-groupe__nom" href="/u5">Erin Kavanagh</a></li>`;
  assertEquals([...membresDuGroupe(page)], [[5, "Erin Kavanagh"]]);
});

Deno.test("membresDuGroupe décode les entités du nom", () => {
  const page = `<a class="wm-groupe__nom" href="/u3">Ma&icirc;tre du Jeu</a>`;
  assertEquals(membresDuGroupe(page).get(3), "Maître du Jeu");
});

Deno.test("une page sans personne rend une table vide", () => {
  //  Vide est une réponse LISIBLE ici ; c'est l'appelant qui décide
  //  qu'elle est suspecte, pas le lecteur de page.
  assertEquals(membresDuGroupe("<p>Ce groupe n'a aucun membre.</p>").size, 0);
});

Deno.test("AdministrateursForumactif lit la page du groupe, connectée", async () => {
  const vus: string[] = [];
  const lecteur = new AdministrateursForumactif((chemin) => {
    vus.push(chemin);
    return Promise.resolve(
      `<li><a class="wm-groupe__nom" href="/u3">Maître du Jeu</a></li>`,
    );
  });

  assertEquals([...await lecteur.administrateursDuForum()], [[3, "Maître du Jeu"]]);
  assertEquals(vus, ["/g1-"]);
});

Deno.test("une page du groupe en panne remonte, elle ne rend pas une liste courte", async () => {
  //  Une table partielle RETIRE des droits. L'appelant doit savoir que
  //  la lecture a échoué, pas recevoir une liste vide.
  const lecteur = new AdministrateursForumactif(() => Promise.reject(new Error("HTTP 503")));
  let leve = "";
  try {
    await lecteur.administrateursDuForum();
  } catch (e) {
    leve = (e as Error).message;
  }
  assertEquals(leve, "HTTP 503");
});

// ── combien de messages chacun a postés ─────────────────────────────

const chiffre = (v: string) =>
  `<span class="wm-membres__col wm-membres__col--chiffre">${v}</span>`;
const compte = (id: number, ...v: string[]) =>
  ligne(id, "x").replace("</li>", `${v.map(chiffre).join("")}</li>`);

Deno.test("LES MESSAGES SONT LA DERNIÈRE COLONNE CHIFFRÉE, pas les points", () => {
  const t = messagesDeLaListe(compte(5, "12", "340") + compte(4, "87"));
  assertEquals([...t], [[5, 340], [4, 87]]);
});

Deno.test("un millier se lit avec son séparateur, et zéro reste zéro", () => {
  const t = messagesDeLaListe(compte(5, "1&nbsp;204") + compte(4, "0") + compte(3, "2.050"));
  assertEquals([...t], [[5, 1204], [4, 0], [3, 2050]]);
});

Deno.test("UN COMPTE ILLISIBLE EST ABSENT, jamais à zéro", () => {
  assertEquals(messagesDeLaListe(LISTE).size, 0);
  assertEquals(messagesDeLaListe(compte(5, "—") + chiffre("9")).size, 0);
  assertEquals(messagesDeLaListe("").size, 0);
});
