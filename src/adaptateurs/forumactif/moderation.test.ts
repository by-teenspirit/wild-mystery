import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import {
  champsDeLEdition,
  decoderLesEntites,
  etatDuVerrou,
  lireLeFormulaireDEdition,
  ModerationImpossible,
} from "./moderation.ts";
import { formulaireDEdition, pageDuSujet } from "./fixtures/moderation.ts";

Deno.test("LE LIEN DU VERROU SE LIT PAR SES PARAMÈTRES, pour ce sujet-là seulement", () => {
  assertEquals(etatDuVerrou(pageDuSujet(1033, "lock"), 1033), {
    etat: "ouvert",
    lien: "/modcp?mode=lock&t=1033&tid=0123456789abcdef0123456789abcdef",
  });
  assertEquals(etatDuVerrou(pageDuSujet(1033, "unlock"), 1033), { etat: "verrouille" });
  assertEquals(etatDuVerrou(pageDuSujet(1033, null), 1033), { etat: "sans-droit" });
  assertEquals(etatDuVerrou("<a href='/t1033-x'>", 1033), { etat: "sans-droit" });
});

Deno.test("LE FORMULAIRE D'ÉDITION SE RELIT : message décodé, titre à part, cases cochées seules", () => {
  const f = lireLeFormulaireDEdition(formulaireDEdition());
  assertEquals(f.messageId, 15869);
  assertEquals(f.titreDuSujet, "test fouille new");
  assertEquals(
    f.message,
    '<div class="wm-bilanp">Bilan & butin</div>\n[[WM:eyJzIjoxMDMzfQ:WM-7K4P-9QX]]',
  );
  assertEquals(f.champs.map(([n]) => n), [
    "subject",
    "edit_reason",
    "auth[]",
    "auth[]",
    "mode",
    "p",
    "lt",
    "post",
    "notify",
  ]);
  assertEquals(f.champs.find(([n]) => n === "notify"), ["notify", "on"]);
});

Deno.test("LA CASE « SUPPRIMER » N'EST JAMAIS RENVOYÉE, même cochée", () => {
  const html = formulaireDEdition().replace(
    '<input type="checkbox" name="delete" />',
    '<input type="checkbox" name="delete" checked="checked" />',
  );
  assertEquals(lireLeFormulaireDEdition(html).champs.some(([n]) => n === "delete"), false);
});

Deno.test("UNE CASE COCHÉE PAR L'AUTEUR LE RESTE", () => {
  const f = lireLeFormulaireDEdition(formulaireDEdition({ html: true }));
  assertEquals(f.champs.some(([n]) => n === "disable_html"), true);
});

Deno.test("LES CHAMPS RENVOYÉS : le message identique après le sujet, le titre en dernier", () => {
  const f = lireLeFormulaireDEdition(formulaireDEdition());
  const c = champsDeLEdition(f, "[Clôturé] test fouille new");
  assertEquals(c[0], ["subject", ""]);
  assertEquals(c[1], ["message", f.message]);
  assertEquals(c.at(-1), ["modif_topic_title", "[Clôturé] test fouille new"]);
  const sansSujet = { ...f, champs: f.champs.filter(([n]) => n !== "subject") };
  assertEquals(champsDeLEdition(sansSujet, "t")[0], ["message", f.message]);
});

Deno.test("SANS DROIT DE MODÉRATION, LE FORMULAIRE LE DIT", () => {
  assertThrows(
    () => lireLeFormulaireDEdition(formulaireDEdition({ moderateur: false })),
    ModerationImpossible,
    "pas modérateur",
  );
  assertThrows(
    () => lireLeFormulaireDEdition("<p>rien</p>"),
    ModerationImpossible,
    "pas de formulaire",
  );
  assertThrows(
    () =>
      lireLeFormulaireDEdition('<form name="post"><input name="mode" value="editpost"></form>'),
    ModerationImpossible,
    "zone de message",
  );
  const sansMode = formulaireDEdition().replace(
    'name="mode" value="editpost"',
    'name="mode" value="reply"',
  );
  assertThrows(() => lireLeFormulaireDEdition(sansMode), ModerationImpossible, "editpost");
  const sansP = formulaireDEdition().replace(
    '<input type="hidden" name="p" value="15869" />',
    "",
  );
  assertThrows(() => lireLeFormulaireDEdition(sansP), ModerationImpossible, "champ p");
});

Deno.test("un formulaire sans bouton d'envoi en reçoit un ; les champs inutiles restent dehors", () => {
  const html = `<form name="post"><textarea name="message">x</textarea>
<input type="hidden" name="mode" value="editpost"><input type="hidden" name="p" value="3">
<input type="text" name="modif_topic_title" value="T"><input type="file" name="fichier">
<input type="submit" name="preview" value="Voir"><input value="sans nom"><input type="radio" name="r" checked>`;
  const f = lireLeFormulaireDEdition(html);
  assertEquals(f.champs, [["mode", "editpost"], ["p", "3"], ["r", "on"], ["post", "Envoyer"]]);
});

Deno.test("les entités se décodent", () => {
  assertEquals(
    decoderLesEntites("&lt;&gt;&quot;&#039;&apos;&amp;amp;&#233;&#xE9;"),
    "<>\"''&amp;éé",
  );
});

// ── l'adaptateur, contre un faux forum ──────────────────────────────

import { ForumactifEnPublication, type Reponse, type Requete } from "./publication.ts";
import { MARQUE_DE_CLOTURE } from "../../application/verrouiller-les-sujets.ts";

type Reglages = {
  titre?: string;
  moderateur?: boolean;
  /** Le marqueur que porte le message édité. */
  charge?: string;
  /** Le forum ignore le nouveau titre. */
  titreIgnore?: boolean;
  /** Le sujet n'a pas de bouton Verrouiller. */
  sansBouton?: boolean;
  /** Le lien de verrou ne fait rien. */
  verrouInerte?: boolean;
  dejaVerrouille?: boolean;
  /** La première lecture rend l'écran de connexion. */
  sessionTombee?: boolean;
};

const CONNEXION =
  '<form action="/login" method="post" name="form_login"><input type="password" name="password" /></form>';

type Faux = {
  transport: (r: Requete) => Promise<Reponse>;
  journal: string[];
  envoyes: Map<string, string>[];
  titre: () => string;
  verrou: () => "lock" | "unlock" | null;
};

function faux(reglages: Reglages = {}): Faux {
  let titre = reglages.titre ?? "test fouille new";
  let verrou: "lock" | "unlock" | null = reglages.sansBouton === true
    ? null
    : reglages.dejaVerrouille === true
    ? "unlock"
    : "lock";
  let tombee = reglages.sessionTombee === true;
  const journal: string[] = [];
  const envoyes: Map<string, string>[] = [];
  const charge = reglages.charge ?? "eyJzIjoxMDMzfQ";
  const rep = (
    corps: string,
    statut = 200,
    emplacement: string | null = null,
  ): Promise<Reponse> =>
    Promise.resolve({ statut, corps, cookies: ["fa_sid=s; path=/"], emplacement });

  const transport = (r: Requete): Promise<Reponse> => {
    journal.push(`${r.methode} ${r.chemin}`);
    if (r.chemin === "/login") {
      return rep(r.methode === "GET" ? CONNEXION : "", r.methode === "GET" ? 200 : 302, "/");
    }
    if (tombee && r.methode === "GET") {
      tombee = false;
      return rep(CONNEXION);
    }
    if (r.chemin.startsWith("/post?p=")) {
      return rep(formulaireDEdition({
        titre,
        moderateur: reglages.moderateur ?? true,
        message: `&lt;div&gt;bilan&lt;/div&gt;\n[[WM:${charge}:WM-7K4P-9QX]]`,
      }));
    }
    if (r.chemin === "/post" && r.methode === "POST") {
      const c = new Map(r.corps?.champs);
      envoyes.push(c);
      if (reglages.titreIgnore !== true) titre = c.get("modif_topic_title") ?? titre;
      return rep("", 302, "/t1033-x#15869");
    }
    if (r.chemin.startsWith("/modcp?mode=lock")) {
      if (reglages.verrouInerte !== true) verrou = "unlock";
      return rep("<p>Le sujet a été verrouillé.</p>");
    }
    if (r.chemin.startsWith("/t1033")) return rep(pageDuSujet(1033, verrou));
    return rep("", 404);
  };
  return { transport, journal, envoyes, titre: () => titre, verrou: () => verrou };
}

const COMPTE = { compte: "Maître du Jeu", motDePasse: "faux" };

Deno.test("LE TITRE SE MARQUE EN RENVOYANT LE BILAN À L'IDENTIQUE, et se relit", async () => {
  const f = faux();
  await new ForumactifEnPublication(f.transport, COMPTE, 0).marquerLeTitre(
    1033,
    15869,
    MARQUE_DE_CLOTURE,
  );
  assertEquals(f.titre(), "[Clôturé] test fouille new");
  assertEquals(f.envoyes.length, 1);
  assertEquals(
    f.envoyes[0].get("message"),
    "<div>bilan</div>\n[[WM:eyJzIjoxMDMzfQ:WM-7K4P-9QX]]",
  );
  assertEquals(f.envoyes[0].get("p"), "15869");
  assertEquals(f.envoyes[0].has("delete"), false);
  assertEquals(f.envoyes[0].has("preview"), false);
});

Deno.test("UN TITRE DÉJÀ MARQUÉ NE SE RENVOIE PAS", async () => {
  const f = faux({ titre: "[Clôturé] test" });
  await new ForumactifEnPublication(f.transport, COMPTE, 0).marquerLeTitre(
    1033,
    15869,
    MARQUE_DE_CLOTURE,
  );
  assertEquals(f.envoyes.length, 0);
});

Deno.test("UN MESSAGE QUI N'EST PAS LE BILAN DE CE SUJET N'EST JAMAIS RENVOYÉ", async () => {
  const f = faux({ charge: "eyJzIjo5OTl9" });
  await assertRejects(
    () =>
      new ForumactifEnPublication(f.transport, COMPTE, 0).marquerLeTitre(
        1033,
        15869,
        MARQUE_DE_CLOTURE,
      ),
    ModerationImpossible,
    "ce n'est pas son bilan",
  );
  assertEquals(f.envoyes.length, 0);
});

Deno.test("UN TITRE QUE LE FORUM IGNORE SE VOIT À LA RELECTURE", async () => {
  const f = faux({ titreIgnore: true });
  await assertRejects(
    () =>
      new ForumactifEnPublication(f.transport, COMPTE, 0).marquerLeTitre(
        1033,
        15869,
        MARQUE_DE_CLOTURE,
      ),
    ModerationImpossible,
    "le titre n'a pas changé",
  );
});

Deno.test("SANS DROIT DE MODÉRATION, RIEN NE PART", async () => {
  const f = faux({ moderateur: false });
  await assertRejects(
    () =>
      new ForumactifEnPublication(f.transport, COMPTE, 0).marquerLeTitre(
        1033,
        15869,
        MARQUE_DE_CLOTURE,
      ),
    ModerationImpossible,
    "pas modérateur",
  );
  assertEquals(f.envoyes.length, 0);
});

Deno.test("UNE SESSION TOMBÉE SE RECONNECTE UNE FOIS", async () => {
  const f = faux({ sessionTombee: true });
  await new ForumactifEnPublication(f.transport, COMPTE, 0).marquerLeTitre(
    1033,
    15869,
    MARQUE_DE_CLOTURE,
  );
  assertEquals(f.journal.filter((l) => l === "POST /login").length, 2);
  assertEquals(f.titre(), "[Clôturé] test fouille new");
});

Deno.test("LE VERROU SE POSE PAR LE BOUTON RELU, et se vérifie", async () => {
  const f = faux();
  await new ForumactifEnPublication(f.transport, COMPTE, 0).verrouiller(1033);
  assertEquals(f.verrou(), "unlock");
  assertEquals(
    f.journal.includes("GET /modcp?mode=lock&t=1033&tid=0123456789abcdef0123456789abcdef"),
    true,
  );
});

Deno.test("UN SUJET DÉJÀ VERROUILLÉ NE SE REVERROUILLE PAS", async () => {
  const f = faux({ dejaVerrouille: true });
  await new ForumactifEnPublication(f.transport, COMPTE, 0).verrouiller(1033);
  assertEquals(f.journal.some((l) => l.includes("mode=lock")), false);
});

Deno.test("PAS DE BOUTON, PAS DE DROIT : l'erreur le dit", async () => {
  const f = faux({ sansBouton: true });
  await assertRejects(
    () => new ForumactifEnPublication(f.transport, COMPTE, 0).verrouiller(1033),
    ModerationImpossible,
    "droits de modération",
  );
});

Deno.test("UN VERROU QUI NE PREND PAS SE VOIT", async () => {
  const f = faux({ verrouInerte: true });
  await assertRejects(
    () => new ForumactifEnPublication(f.transport, COMPTE, 0).verrouiller(1033),
    ModerationImpossible,
    "le verrou n'a pas pris",
  );
});

Deno.test("un sujet verrouillé sans bouton Déverrouiller se reconnaît à son bouton de réponse", () => {
  assertEquals(etatDuVerrou('<img src="reply-locked.png" alt="Ce sujet est verrouillé">', 7), {
    etat: "verrouille",
  });
});
