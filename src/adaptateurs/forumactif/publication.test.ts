// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/forumactif/publication.test.ts
//
//  Le faux forum de ce fichier n'est pas un bouchon complaisant : il
//  reproduit les comportements qui font mal.
//    · il renvoie l'écran de connexion au lieu d'une erreur 401 ;
//    · il pose la session dans une 302, pas dans un corps de réponse ;
//    · il refuse un `lt` périmé, comme le vrai le fait quand un joueur
//      a posté entre le chargement du formulaire et l'envoi ;
//    · il peut lâcher en plein POST après avoir enregistré le message.
//
//  Ce dernier cas est celui qui justifie le fichier entier : sans le
//  filet, une relève qui bégaie poste deux bilans dans le même sujet.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertRejects, assertThrows } from "@std/assert";
import {
  Bocal,
  champsDeLaReponse,
  champsDuSujet,
  ConnexionRefusee,
  enClair,
  estLaPageDeConnexion,
  FormulaireIntrouvable,
  ForumactifEnPublication,
  idDuMessagePoste,
  idDuSujetCree,
  lireLeFormulaireDeReponse,
  lireLeFormulaireDeSujet,
  messageDuForum,
  MotDePasseExpire,
  PublicationIncertaine,
  PublicationRefusee,
  remplirLeQui,
  type Reponse,
  type Requete,
  type Transport,
} from "./publication.ts";

const COMPTE = { compte: "Maître du Jeu", motDePasse: "ceci-est-un-faux" };
const CODE = "WM-7K4P-9QX";
const AUTH_A = "0123456789abcdef0123456789abcdef";
const AUTH_B = "fedcba9876543210fedcba9876543210";

// ── le gabarit, copié de la forme relevée le 2 octobre ───────────────

function pageDeConnexion(): string {
  return `<form action="/login" method="post" name="form_login">
<input type="text" name="username" /><input type="password" name="password" />
<input type="hidden" name="redirect" value="" /><input type="hidden" name="query" value="" />
<input type="submit" name="login" value="Connexion" /></form>`;
}

function formulaireDeReponse(sujetId: number, lt: number): string {
  // L'ordre des champs est volontairement différent de celui du vrai
  // forum : l'analyseur doit lire par attribut, pas par position.
  return `<form action="/post" method="post" enctype="multipart/form-data" name="post">
<input type="text" name="subject" value="" />
<textarea name="message"></textarea>
<input type="hidden" name="lt" value="${lt}" />
<input type="hidden" name="t" value="${sujetId}" />
<input type="hidden" name="auth[]" value="${AUTH_A}" />
<input type="hidden" name="mode" value="reply" />
<input type="hidden" name="auth[]" value="${AUTH_B}" />
<input type="submit" name="post" value="Envoyer" /></form>`;
}

function bloc(id: number, auteurId: number, pseudo: string, corps = ""): string {
  return `<div id="p${id}" class="post row1 post--${id} post-group-2">
<div class="postprofile-avatar" data-id="${auteurId}"></div>
<div class="postprofile-name"><a href="/u${auteurId}"><strong>${pseudo}</strong></a></div>
<div class="postbody">${corps}</div></div>`;
}

function pageDeSujet(corpsDesMessages: readonly string[]): string {
  return corpsDesMessages.join("\n");
}

// ── le faux forum ───────────────────────────────────────────────────

type Reglages = {
  /** `lt` que le formulaire annonce. */
  lt?: number;
  /** Le forum refuse un `lt` différent de celui-ci à l'envoi. */
  ltAttendu?: number;
  /** La session est refusée tant qu'on n'a pas appelé /login. */
  sessionExigee?: boolean;
  /** Le POST jette, après avoir quand même enregistré le message. */
  coupureApresEnregistrement?: boolean;
  /** Le POST répond 200 sans Location, sans rien enregistrer. */
  refusSansLocation?: boolean;
  /** /login resserre l'écran de connexion (mot de passe faux). */
  motDePasseFaux?: boolean;
  /** /login ne pose aucun cookie. */
  aucunCookie?: boolean;
};

type FauxForum = {
  readonly transport: Transport;
  /** Les requêtes reçues, dans l'ordre : c'est ainsi qu'on vérifie
   *  qu'on ne se reconnecte pas pour rien et qu'on ne poste qu'une fois. */
  readonly journal: string[];
  /** Le corps du message enregistré, ou null si rien n'est passé. */
  readonly posteCorps: string | null;
};

function fauxForum(reglages: Reglages = {}): FauxForum {
  const lt = reglages.lt ?? 15263;
  const journal: string[] = [];
  let connecte = false;
  let posteCorps: string | null = null;
  let prochainId = lt + 1;

  const transport: Transport = (r: Requete): Promise<Reponse> => {
    journal.push(`${r.methode} ${r.chemin}`);
    const sansSession = reglages.sessionExigee === true && !connecte;

    if (r.chemin === "/login" && r.methode === "GET") {
      // Le vrai forum pose une session anonyme sur la page de connexion.
      return Promise.resolve({
        statut: 200,
        corps: pageDeConnexion(),
        cookies: ["fa_sid=anonyme; path=/"],
        emplacement: null,
      });
    }

    if (r.chemin === "/login") {
      if (reglages.motDePasseFaux === true) {
        return Promise.resolve({
          statut: 200,
          corps: pageDeConnexion(),
          cookies: ["fa_sid=rien; path=/"],
          emplacement: null,
        });
      }
      if (reglages.aucunCookie === true) {
        return Promise.resolve({ statut: 302, corps: "", cookies: [], emplacement: "/" });
      }
      connecte = true;
      return Promise.resolve({
        statut: 302,
        corps: "",
        cookies: ["fa_sid=abc123; path=/; HttpOnly", "fa_data=xyz789; path=/"],
        emplacement: "/",
      });
    }

    if (r.chemin.startsWith("/post?")) {
      if (sansSession) {
        return Promise.resolve({
          statut: 200,
          corps: pageDeConnexion(),
          cookies: [],
          emplacement: null,
        });
      }
      const sujetId = Number(new URLSearchParams(r.chemin.slice(5)).get("t"));
      return Promise.resolve({
        statut: 200,
        corps: formulaireDeReponse(sujetId, lt),
        cookies: [],
        emplacement: null,
      });
    }

    if (r.chemin === "/post" && r.methode === "POST") {
      const champs = new Map(r.corps?.champs.map(([n, v]) => [n, v]));
      const envoye = champs.get("lt");
      if (reglages.ltAttendu !== undefined && envoye !== String(reglages.ltAttendu)) {
        return Promise.resolve({
          statut: 200,
          corps: "<p>Un nouveau message a été posté pendant que vous écriviez.</p>",
          cookies: [],
          emplacement: null,
        });
      }
      if (reglages.refusSansLocation === true) {
        return Promise.resolve({
          statut: 200,
          corps: "<p>Votre message est trop court.</p>",
          cookies: [],
          emplacement: null,
        });
      }
      posteCorps = champs.get("message") ?? "";
      if (reglages.coupureApresEnregistrement === true) {
        return Promise.reject(new Error("connexion réinitialisée"));
      }
      const id = prochainId++;
      return Promise.resolve({
        statut: 302,
        corps: "",
        cookies: [],
        emplacement: `/t${champs.get("t")}-un-sujet#${id}`,
      });
    }

    if (r.chemin.startsWith("/t")) {
      const sujetId = Number(r.chemin.slice(2).replace("-", ""));
      const blocs = [bloc(12485, 3, "Dresseuse")];
      if (posteCorps !== null) blocs.push(bloc(prochainId, 3, "Maître du Jeu", posteCorps));
      return Promise.resolve({
        statut: 200,
        corps: pageDeSujet(blocs) + `<!-- sujet ${sujetId} -->`,
        cookies: [],
        emplacement: null,
      });
    }

    return Promise.reject(new Error(`chemin inattendu : ${r.chemin}`));
  };

  return {
    transport,
    journal,
    get posteCorps(): string | null {
      return posteCorps;
    },
  };
}

// ── le bocal à cookies ──────────────────────────────────────────────

Deno.test("Bocal · garde nom=valeur et jette le reste", () => {
  const b = new Bocal();
  assert(b.vide);
  b.avaler([
    "fa_sid=abc; path=/; HttpOnly; SameSite=Lax",
    "fa_data=xyz; expires=Thu, 01 Jan 2099",
  ]);
  assertEquals(b.entete(), "fa_sid=abc; fa_data=xyz");
  assert(!b.vide);
});

Deno.test("Bocal · une valeur réécrite remplace l'ancienne", () => {
  const b = new Bocal();
  b.avaler(["fa_sid=un; path=/"]);
  b.avaler(["fa_sid=deux; path=/"]);
  assertEquals(b.entete(), "fa_sid=deux");
});

Deno.test("Bocal · « deleted » et le vide effacent le pot", () => {
  const b = new Bocal();
  b.avaler(["fa_sid=abc", "fa_data=xyz"]);
  b.avaler(["fa_sid=deleted; expires=jeudi dernier", "fa_data=; path=/"]);
  assert(b.vide, b.entete());
});

Deno.test("Bocal · ignore ce qui n'a pas de signe égal utile", () => {
  const b = new Bocal();
  b.avaler(["ceci-nest-pas-un-cookie", "=sansnom; path=/"]);
  assert(b.vide);
});

// ── la lecture du formulaire ────────────────────────────────────────

Deno.test("lireLeFormulaireDeReponse · relève auth[], t et lt quel que soit l'ordre", () => {
  const f = lireLeFormulaireDeReponse(formulaireDeReponse(813, 15263));
  assertEquals(f.sujetId, 813);
  assertEquals(f.dernierMessageId, 15263);
  assertEquals(f.auth, [AUTH_A, AUTH_B]);
});

Deno.test("lireLeFormulaireDeReponse · refuse une page qui n'est pas un formulaire de réponse", () => {
  assertThrows(() => lireLeFormulaireDeReponse(pageDeConnexion()), FormulaireIntrouvable);
});

Deno.test("lireLeFormulaireDeReponse · refuse un seul auth[] au lieu de deux", () => {
  const html = `<input type="hidden" name="mode" value="reply" />
<input type="hidden" name="t" value="813" /><input type="hidden" name="lt" value="1" />
<input type="hidden" name="auth[]" value="${AUTH_A}" />`;
  const e = assertThrows(() => lireLeFormulaireDeReponse(html), FormulaireIntrouvable);
  assert(e.message.includes("1 champ"), e.message);
});

Deno.test("lireLeFormulaireDeReponse · refuse un formulaire sans lt", () => {
  const html = `<input type="hidden" name="mode" value="reply" />
<input type="hidden" name="t" value="813" />
<input type="hidden" name="auth[]" value="${AUTH_A}" />
<input type="hidden" name="auth[]" value="${AUTH_B}" />`;
  const e = assertThrows(() => lireLeFormulaireDeReponse(html), FormulaireIntrouvable);
  assert(e.message.includes("lt"), e.message);
});

Deno.test("champsDeLaReponse · envoie les deux auth[] et le lt du formulaire", () => {
  const champs = champsDeLaReponse(
    { auth: [AUTH_A, AUTH_B], sujetId: 813, dernierMessageId: 15263 },
    "coucou",
  );
  assertEquals(champs.filter(([n]) => n === "auth[]").map(([, v]) => v), [AUTH_A, AUTH_B]);
  assertEquals(new Map(champs).get("lt"), "15263");
  assertEquals(new Map(champs).get("post"), "Envoyer");
  assertEquals(new Map(champs).get("message"), "coucou");
});

Deno.test("idDuMessagePoste · lit l'ancre de la redirection", () => {
  assertEquals(idDuMessagePoste("/t813-petites-annonces#15264"), 15264);
  assertEquals(idDuMessagePoste("/t813-x?p=15264"), 15264);
  assertEquals(idDuMessagePoste("/t813-x"), null);
  assertEquals(idDuMessagePoste(null), null);
});

Deno.test("estLaPageDeConnexion · reconnaît l'écran de connexion", () => {
  assert(estLaPageDeConnexion(pageDeConnexion()));
  assert(!estLaPageDeConnexion(formulaireDeReponse(813, 1)));
});

// ── le parcours complet ─────────────────────────────────────────────

Deno.test("repondre · se connecte, relit le formulaire, poste, rend l'id", async () => {
  const forum = fauxForum({ sessionExigee: true });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);

  const id = await p.repondre(813, "Dresseuse", "Bilan du sujet.", CODE);

  assertEquals(id, 15264);
  // Le GET /login n'est pas décoratif : Forumactif pose une session
  // anonyme dessus et l'exige dans le POST qui suit.
  assertEquals(forum.journal, [
    "GET /login",
    "POST /login",
    // On relit le sujet AVANT d'écrire : c'est ce qui rend une reprise
    // sans danger. Sans cette lecture, reposter un bilan le duplique —
    // constaté en vrai le 2 octobre à 17 h 05.
    "GET /t813-",
    "GET /post?t=813&mode=reply",
    "POST /post",
  ]);
  //  LE TAG EST HABILLÉ DEPUIS LE 18 NOVEMBRE — « mieux afficher le
  //  tag, le styliser, le mettre en titre ou en sous-titre ». Il reste
  //  EN PREMIER.
  //
  //  ET IL PORTE SES GUILLEMETS DEPUIS LE 19 — « le tag ne semble pas
  //  fonctionner ». Forumactif reconnaît une mention à la forme
  //  `@"Pseudo"`, guillemets droits compris : c'est ce que son propre
  //  panneau de mention insère. Sans eux, rien ne dit où s'arrête un
  //  pseudo en deux mots.
  assert(
    forum.posteCorps?.startsWith('<p class="wm-tag">@"Dresseuse"</p>\n\n'),
    forum.posteCorps ?? "rien",
  );
});

Deno.test("repondre · ne se reconnecte pas pour le deuxième message", async () => {
  const forum = fauxForum({ sessionExigee: true });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  await p.repondre(813, "A", "Bilan du sujet.", CODE);
  await p.repondre(813, "B", "Bilan du sujet.", "WM-ACDE-FGH");
  assertEquals(forum.journal.filter((l) => l === "POST /login").length, 1);
});

Deno.test("repondre · relit le formulaire à CHAQUE envoi, jamais en cache", async () => {
  // C'est tout l'enjeu de `lt` : un formulaire réemployé fait refuser
  // l'envoi dès qu'un joueur a posté entre les deux.
  const forum = fauxForum();
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  await p.repondre(813, "", "Bilan du sujet.", CODE);
  await p.repondre(813, "", "Bilan du sujet.", "WM-ACDE-FGH");
  assertEquals(forum.journal.filter((l) => l.startsWith("GET /post?")).length, 2);
});

Deno.test("repondre · sans personne à mentionner, le corps part tel quel", async () => {
  const forum = fauxForum();
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  await p.repondre(813, "", "Juste un mot.", CODE);
  assert(!forum.posteCorps?.startsWith("@"), forum.posteCorps ?? "rien");
});

Deno.test("repondre · une session tombée en cours de route est reprise une fois", async () => {
  let premierPassage = true;
  const vrai = fauxForum();
  const transport: Transport = (r) => {
    if (r.chemin.startsWith("/post?") && premierPassage) {
      premierPassage = false;
      return Promise.resolve({
        statut: 200,
        corps: pageDeConnexion(),
        cookies: [],
        emplacement: null,
      });
    }
    return vrai.transport(r);
  };

  const p = new ForumactifEnPublication(transport, COMPTE, 0);
  assertEquals(await p.repondre(813, "", "Bilan du sujet.", CODE), 15264);
  // Deux connexions : la paresseuse, puis celle de la reprise.
  assertEquals(vrai.journal.filter((l) => l === "POST /login").length, 2);
});

Deno.test("repondre · une session qui retombe aussitôt n'est pas reprise sans fin", async () => {
  const transport: Transport = (r) => {
    if (r.chemin === "/login") {
      return Promise.resolve({
        statut: 302,
        corps: "",
        cookies: ["fa_sid=abc"],
        emplacement: "/",
      });
    }
    if (r.chemin.startsWith("/t")) {
      // Un sujet lisible et sans notre marqueur : la lecture préalable
      // doit passer, pour que le test échoue bien sur la SESSION et pas
      // sur autre chose.
      return Promise.resolve({
        statut: 200,
        corps: pageDeSujet([bloc(12485, 3, "Dresseuse")]),
        cookies: [],
        emplacement: null,
      });
    }
    return Promise.resolve({
      statut: 200,
      corps: pageDeConnexion(),
      cookies: [],
      emplacement: null,
    });
  };
  const p = new ForumactifEnPublication(transport, COMPTE, 0);
  await assertRejects(() => p.repondre(813, "", "Bilan du sujet.", CODE), ConnexionRefusee);
});

Deno.test("repondre · un bilan déjà dans le sujet n'est PAS reposté", async () => {
  // LE DÉFAUT DU 2 OCTOBRE, 17 h 05. Le bilan du sujet 976 a été publié
  // une seconde fois. Le marqueur était pourtant là — mais il n'était
  // relu qu'APRÈS un envoi raté, jamais avant. Un envoi réussi postait
  // sans rien demander : le filet rattrapait les coupures réseau, pas
  // les reprises. Or `PosterLesBilans` est faite pour reprendre.
  let postsEnvoyes = 0;
  const transport: Transport = (r) => {
    if (r.chemin === "/login") {
      return Promise.resolve({
        statut: 302,
        corps: "",
        cookies: ["fa_sid=abc"],
        emplacement: "/",
      });
    }
    if (r.chemin.startsWith("/t")) {
      return Promise.resolve({
        statut: 200,
        corps: pageDeSujet([
          bloc(12485, 3, "Dresseuse"),
          bloc(15264, 3, "Maître du Jeu", `Bilan du sujet.\n\n[[WM:eyJzIjo4MTN9:${CODE}]]`),
        ]),
        cookies: [],
        emplacement: null,
      });
    }
    if (r.chemin === "/post" && r.methode === "POST") {
      postsEnvoyes++;
      return Promise.resolve({
        statut: 302,
        corps: "",
        cookies: [],
        emplacement: "/t813-x#99999",
      });
    }
    return Promise.resolve({
      statut: 200,
      corps: formulaireDeReponse(813, 15263),
      cookies: [],
      emplacement: null,
    });
  };

  const p = new ForumactifEnPublication(transport, COMPTE, 0);
  const id = await p.repondre(813, "Dresseuse", "Bilan du sujet.", CODE);

  assertEquals(id, 15264, "on rend l'identifiant du message DÉJÀ publié");
  assertEquals(postsEnvoyes, 0, "et on n'écrit rien de plus dans le sujet");
});

Deno.test("repondre · la lecture préalable suit la redirection de Forumactif", async () => {
  // `/t813-` répond 301 vers `/t813-un-sujet`. Le transport de
  // publication est en `redirect: "manual"` — obligatoire, l'identifiant
  // du message posté se lit dans le Location de la 302 — donc la LECTURE
  // doit suivre elle-même. Sans ça : « PageIllisible : aucun bloc de
  // message trouvé », constaté en vrai le 2 octobre.
  const vus: string[] = [];
  const transport: Transport = (r) => {
    vus.push(`${r.methode} ${r.chemin}`);
    if (r.chemin === "/login") {
      return Promise.resolve({
        statut: 302,
        corps: "",
        cookies: ["fa_sid=abc"],
        emplacement: "/",
      });
    }
    if (r.chemin === "/t813-") {
      return Promise.resolve({
        statut: 301,
        corps: "",
        cookies: [],
        emplacement: "https://exemple.forumactif.com/t813-un-sujet",
      });
    }
    if (r.chemin === "/t813-un-sujet") {
      return Promise.resolve({
        statut: 200,
        corps: pageDeSujet([
          bloc(15264, 3, "Maître du Jeu", `Bilan du sujet.\n\n[[WM:eyJzIjo4MTN9:${CODE}]]`),
        ]),
        cookies: [],
        emplacement: null,
      });
    }
    return Promise.reject(new Error(`chemin inattendu : ${r.chemin}`));
  };

  const p = new ForumactifEnPublication(transport, COMPTE, 0);
  assertEquals(await p.repondre(813, "", "Bilan du sujet.", CODE), 15264);
  assert(vus.includes("GET /t813-un-sujet"), vus.join(" · "));
});

Deno.test("un mot de passe faux est reconnu malgré le statut 200", async () => {
  const forum = fauxForum({ sessionExigee: true, motDePasseFaux: true });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  const e = await assertRejects(
    () => p.repondre(813, "", "Bilan du sujet.", CODE),
    ConnexionRefusee,
  );
  assert(e.message.includes("resservi"), e.message);
});

Deno.test("une connexion sans cookie est refusée au lieu de continuer à vide", async () => {
  const forum = fauxForum({ sessionExigee: true, aucunCookie: true });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  await assertRejects(() => p.repondre(813, "", "Bilan du sujet.", CODE), ConnexionRefusee);
});

// ── le filet contre le double envoi ─────────────────────────────────

Deno.test("une coupure APRÈS enregistrement ne reposte pas : on retrouve le message", async () => {
  // Le cas qui justifie ce fichier. Le POST jette, mais le message est
  // passé. Sans le filet, la relève suivante poste un second bilan.
  const forum = fauxForum({ coupureApresEnregistrement: true });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);

  const id = await p.repondre(813, "", "Bilan du sujet.", CODE);

  assertEquals(id, 15264);
  assertEquals(forum.journal.filter((l) => l === "POST /post").length, 1);
  assert(forum.journal.includes("GET /t813-"), forum.journal.join(" · "));
});

Deno.test("une coupure AVANT enregistrement est signalée comme incertaine, pas rejouée", async () => {
  const transport: Transport = (r) => {
    if (r.chemin === "/login") {
      return Promise.resolve({
        statut: 302,
        corps: "",
        cookies: ["fa_sid=abc"],
        emplacement: "/",
      });
    }
    if (r.chemin.startsWith("/post?")) {
      return Promise.resolve({
        statut: 200,
        corps: formulaireDeReponse(813, 15263),
        cookies: [],
        emplacement: null,
      });
    }
    if (r.chemin === "/post") return Promise.reject(new Error("connexion réinitialisée"));
    // Le sujet ne contient pas notre marqueur : rien n'est passé.
    return Promise.resolve({
      statut: 200,
      corps: pageDeSujet([bloc(12485, 3, "Dresseuse")]),
      cookies: [],
      emplacement: null,
    });
  };
  const p = new ForumactifEnPublication(transport, COMPTE, 0);
  const e = await assertRejects(
    () => p.repondre(813, "", "Bilan du sujet.", CODE),
    PublicationIncertaine,
  );
  assert(e.message.includes("à la main"), e.message);
});

Deno.test("un refus clair du forum est un refus, pas une incertitude", async () => {
  const forum = fauxForum({ refusSansLocation: true });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  await assertRejects(() => p.repondre(813, "", "Bilan du sujet.", CODE), PublicationRefusee);
});

Deno.test("un lt périmé fait refuser l'envoi, et on ne le prend pas pour un succès", async () => {
  // Le formulaire annonce 15263, le forum en attend 99999 : c'est
  // exactement ce qui arrive quand un joueur poste entre les deux.
  const forum = fauxForum({ lt: 15263, ltAttendu: 99999 });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  await assertRejects(() => p.repondre(813, "", "Bilan du sujet.", CODE), PublicationRefusee);
});

Deno.test("le marqueur est posé par l'adaptateur, donc le filet n'est jamais inerte", async () => {
  // Avant le 2 octobre, le marqueur devait venir de l'appelant — et le vrai
  // bilan n'en avait pas. Le filet contre le double envoi existait sans
  // pouvoir servir. C'est l'adaptateur qui l'écrit désormais : un corps
  // sans le moindre marqueur se retrouve quand même après une coupure.
  const forum = fauxForum({ coupureApresEnregistrement: true });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);

  const id = await p.repondre(813, "", "un bilan sans le moindre marqueur", CODE);

  assertEquals(id, 15264, "retrouvé dans le sujet grâce au marqueur ajouté");
  assert(forum.posteCorps?.includes(`:${CODE}]]`), forum.posteCorps ?? "rien");
});

Deno.test("avec deux marqueurs, on ne tranche pas tout seul", async () => {
  const forum = fauxForum({ refusSansLocation: true });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  // Le joueur a recopié un marqueur dans son message : avec celui que
  // l'adaptateur ajoute, il y en a deux, et on ne tranche pas tout seul.
  const corps = `Bilan. [[WM:eyJhIjoyfQ:WM-ACDE-FGH]]`;
  await assertRejects(() => p.repondre(813, "", corps, CODE), PublicationIncertaine);
});

// ── le diagnostic de connexion ──────────────────────────────────────

Deno.test("un mot de passe faux est annoncé comme tel, pas comme une absence de cookie", async () => {
  // Le 2 octobre, l'ordre inverse a fait chercher du côté des cookies
  // pendant une heure pour un simple refus d'identifiants.
  const forum = fauxForum({ sessionExigee: true, motDePasseFaux: true });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  const e = await assertRejects(
    () => p.repondre(813, "", "Bilan du sujet.", CODE),
    ConnexionRefusee,
  );
  assert(e.message.includes("identifiants probablement refusés"), e.message);
  assert(e.message.includes("visite 200"), e.message);
  assert(e.message.includes("envoi 200"), e.message);
});

Deno.test("le message d'erreur rapporte ce que le forum a répondu", async () => {
  const transport: Transport = (r) => {
    if (r.chemin === "/login" && r.methode === "GET") {
      return Promise.resolve({ statut: 200, corps: "", cookies: [], emplacement: null });
    }
    return Promise.resolve({
      statut: 200,
      corps:
        "<html><body><h1>Trop de tentatives</h1><p>Réessayez dans 15 minutes.</p></body></html>",
      cookies: [],
      emplacement: null,
    });
  };
  const p = new ForumactifEnPublication(transport, COMPTE, 0);
  const e = await assertRejects(
    () => p.repondre(813, "", "Bilan du sujet.", CODE),
    ConnexionRefusee,
  );
  assert(e.message.includes("Trop de tentatives"), e.message);
  assert(e.message.includes("Réessayez dans 15 minutes"), e.message);
});

Deno.test("enClair retire les balises, les scripts et les styles", () => {
  assertEquals(
    enClair("<script>var a=1</script><style>p{}</style><p>Bonjour&nbsp;toi</p>"),
    "Bonjour toi",
  );
  assertEquals(enClair("<p>abcdefghij</p>", 4), "abcd");
});

Deno.test("messageDuForum trouve la phrase et saute le menu", () => {
  const menu =
    "<p>Accueil Calendrier FAQ Rechercher Membres Groupes S'enregistrer Connexion</p>";
  const page =
    `<html>${menu}<div>Le mot de passe que vous avez entré est incorrect.</div></html>`;
  const vu = messageDuForum(page);
  assert(vu.includes("mot de passe que vous avez entré est incorrect"), vu);
});

Deno.test("messageDuForum rend quand même quelque chose s'il ne reconnaît rien", () => {
  const long = "<p>" + "a".repeat(300) + "ce qui compte vraiment</p>";
  assert(messageDuForum(long).includes("ce qui compte vraiment"));
});

Deno.test("un mot de passe expiré est nommé, avec son remède", async () => {
  // Relevé le 2 octobre : Forumactif périme le mot de passe d'un compte
  // longtemps inutilisé. Le compte de publication est par nature peu
  // utilisé à la main : ça se reproduira.
  const transport: Transport = (r) => {
    if (r.chemin === "/login" && r.methode === "GET") {
      return Promise.resolve({ statut: 200, corps: "", cookies: [], emplacement: null });
    }
    return Promise.resolve({
      statut: 200,
      corps:
        "<p>Pour des raisons de sécurité, votre mot de passe a expiré suite à une longue période d'inactivité.</p>",
      cookies: [],
      emplacement: null,
    });
  };
  const e = await assertRejects(
    () =>
      new ForumactifEnPublication(transport, COMPTE).repondre(813, "", "Bilan du sujet.", CODE),
    MotDePasseExpire,
  );
  assert(e.message.includes("FORUM_MOTDEPASSE"), e.message);
  assert(e.message.includes("Rien à corriger dans le code"), e.message);
});

// ════════════════════════════════════════════════════════════════════
//  CRÉER UN SUJET — « Arceus poste toutes les trainer card dans une
//  catégorie, pour chaque joueur », 2 novembre.
// ════════════════════════════════════════════════════════════════════

const FORMULAIRE_DE_SUJET = `
  <form action="/post" method="post">
    <input type="hidden" name="auth[]" value="aaaa1111aaaa1111aaaa1111aaaa1111" />
    <input type="hidden" name="auth[]" value="bbbb2222bbbb2222bbbb2222bbbb2222" />
    <input type="hidden" name="mode" value="newtopic" />
    <input type="hidden" name="f" value="45" />
    <input type="text" name="subject" value="" />
  </form>`;

Deno.test("le formulaire de création se lit, et son mode est vérifié", () => {
  const f = lireLeFormulaireDeSujet(FORMULAIRE_DE_SUJET);
  assertEquals(f.forumId, 45);
  assertEquals(f.auth.length, 2);
});

Deno.test("UN FORMULAIRE DE RÉPONSE N'EST PAS UN FORMULAIRE DE CRÉATION", () => {
  //  Les deux se ressemblent assez pour qu'on poste une réponse là où
  //  on croyait créer — le message partirait dans un sujet au hasard.
  assertThrows(
    () => lireLeFormulaireDeSujet(FORMULAIRE_DE_SUJET.replace("newtopic", "reply")),
    FormulaireIntrouvable,
    "newtopic",
  );
  assertThrows(
    () => lireLeFormulaireDeSujet(FORMULAIRE_DE_SUJET.replace('name="f"', 'name="t"')),
    FormulaireIntrouvable,
    "champ f",
  );
});

Deno.test("les champs d'une création portent le titre, le forum et newtopic", () => {
  const champs = champsDuSujet(
    lireLeFormulaireDeSujet(FORMULAIRE_DE_SUJET),
    "Carte — Eliott",
    "le corps",
  );
  const par = (nom: string) => champs.filter(([n]) => n === nom).map(([, v]) => v);
  assertEquals(par("subject"), ["Carte — Eliott"]);
  assertEquals(par("mode"), ["newtopic"]);
  assertEquals(par("f"), ["45"]);
  assertEquals(par("auth[]").length, 2);
  //  ET PAS DE `t` : il désignerait un sujet existant, et le forum
  //  répondrait dedans au lieu d'en créer un.
  assertEquals(par("t"), []);
});

Deno.test("l'identifiant lu après une création est celui du SUJET", () => {
  //  PAS CELUI DU MESSAGE. Les deux sont dans le même `Location`, et
  //  noter le mauvais en base ferait pointer la carte sur rien.
  assertEquals(idDuSujetCree("/t1003-carte-eliott-vanner#15601"), 1003);
  //  `pNN` TOLÉRÉ : un sujet qui naît n'a qu'une page, donc l'en-tête
  //  ne devrait jamais le porter — mais c'est précisément ce que six
  //  lectures supposaient avant le 19 novembre.
  assertEquals(idDuSujetCree("/t1003p25-carte-eliott-vanner#15601"), 1003);
  assertEquals(idDuMessagePoste("/t1003-carte-eliott-vanner#15601"), 15601);
  assertEquals(idDuSujetCree("/post?mode=newtopic"), null);
  assertEquals(idDuSujetCree(null), null);
});

Deno.test("repondre · un pseudo à chevrons ne casse pas la balise du tag", async () => {
  //  LE PSEUDO VIENT DU FORUM, pas de nous. Celui-ci n'existe
  //  probablement pas, mais rien n'empêche qu'il existe un jour — et
  //  le jour-là, un `<` non échappé transformerait le tag en balise
  //  ouverte, donc la carte entière en texte.
  const forum = fauxForum({ sessionExigee: false });
  const p = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  await p.repondre(813, '<b>Dresseuse</b> & "co"', "Bilan du sujet.", CODE);
  assert(
    forum.posteCorps?.startsWith(
      '<p class="wm-tag">@"&lt;b&gt;Dresseuse&lt;/b&gt; &amp; &quot;co&quot;"</p>',
    ),
    forum.posteCorps ?? "rien",
  );
});

// ── LE TROU DE LA MENTION, REMPLI ICI ET NULLE PART AILLEURS ────────
//
//  L'application écrit « <wm-qui>, un nouveau pokémon est apparu. » et
//  ne sait pas comment Forumactif note une mention. Ce fichier le
//  sait : `@"Pseudo"`, guillemets droits compris, parce que c'est
//  cette forme-là qui déclenche la notification et qu'un pseudo en
//  deux mots ne marche pas sans les guillemets.

Deno.test("remplirLeQui · pose la mention de Forumactif dans la phrase", () => {
  assertEquals(
    remplirLeQui(
      '<p class="wm-mj__dit"><wm-qui></wm-qui>, un nouveau pokémon est apparu.</p>',
      "Jake Dalziel",
    ),
    '<p class="wm-mj__dit">@"Jake Dalziel", un nouveau pokémon est apparu.</p>',
  );
});

Deno.test("remplirLeQui · échappe le pseudo, qui vient du forum", () => {
  const html = remplirLeQui("<wm-qui></wm-qui>, bonjour.", '<b>Dresseuse</b> & "co"');
  assert(!html.includes("<b>"), html);
  assertEquals(html, '@"&lt;b&gt;Dresseuse&lt;/b&gt; &amp; &quot;co&quot;", bonjour.');
});

Deno.test("remplirLeQui · sans pseudo, la phrase reprend sa majuscule", () => {
  //  « , un nouveau pokémon est apparu. » tout seul serait pire que
  //  rien : la virgule ouvrirait la phrase.
  assertEquals(
    remplirLeQui(
      '<p class="wm-mj__dit"><wm-qui></wm-qui>, un nouveau pokémon est apparu.</p>',
      "",
    ),
    '<p class="wm-mj__dit">Un nouveau pokémon est apparu.</p>',
  );
});

Deno.test("remplirLeQui · ne laisse jamais la balise traverser", () => {
  for (const qui of ["Jake Dalziel", ""]) {
    const html = remplirLeQui("<wm-qui></wm-qui>, bonjour. <wm-qui></wm-qui>, encore.", qui);
    assert(!html.includes("wm-qui"), `${qui} → ${html}`);
  }
});

Deno.test("repondre · un corps qui porte son annonce ne reçoit pas de second tag", () => {
  //  LE DÉFAUT QU'ON ÉVITE : le nom du joueur deux fois de suite, une
  //  fois en tag et une fois dans la phrase.
  const forum = fauxForum();
  const quoi = new ForumactifEnPublication(forum.transport, COMPTE, 0);
  return quoi.repondre(
    996,
    "Dresseuse",
    '<p class="wm-mj__titre">Fouille d\'une zone</p>' +
      '<p class="wm-mj__dit"><wm-qui></wm-qui>, tu as trouvé quelque chose au sol !</p>' +
      '<div class="wm-combat wm-combat--fouille"></div>',
    CODE,
  ).then(() => {
    const corps = forum.posteCorps ?? "rien";
    assert(!corps.includes("wm-tag"), corps);
    assert(corps.startsWith('<p class="wm-mj__titre">'), corps);
    assert(corps.includes('@"Dresseuse", tu as trouvé'), corps);
  });
});

// ════════════════════════════════════════════════════════════════════
//  L'ANTI-FLOOD DE FORUMACTIF
//
//  « J'ai lancé la fouille et le fossile en même temps et j'ai
//  l'impression que le Maître du Jeu n'est passé que sur un des deux. »
//  — 16 décembre.
//
//  IL ÉTAIT PASSÉ SUR LES DEUX : le journal montre les quinze tâches à
//  chaque passage, et la dernière est toujours `staff`. Mais la tâche
//  `fossiles` criait, deux passages de suite, « Publication refusée par
//  le forum : statut 200, et le message n'est pas dans le sujet ».
//
//  LA FOUILLE PART EN SIXIÈME TÂCHE, LE FOSSILE EN ONZIÈME, à quelques
//  dixièmes de seconde d'écart. Forumactif impose dix secondes entre
//  deux messages d'un même compte et avale le second en répondant 200.
//
//  C'ÉTAIT ÉCRIT DANS LA PLANCHE 52 DEPUIS DES MOIS : « Forumactif
//  impose souvent un intervalle minimum entre deux messages d'un même
//  compte. Une relève qui clôture six sujets d'affilée le rencontrera.
//  À mesurer, puis à espacer dans la fonction Edge. » Mesuré le 16,
//  espacé le 16.
// ════════════════════════════════════════════════════════════════════

Deno.test("anti-flood · le premier envoi ne fait attendre personne", async () => {
  const forum = fauxForum();
  const siestes: number[] = [];
  const quoi = new ForumactifEnPublication(
    forum.transport,
    COMPTE,
    11_000,
    (ms) => {
      siestes.push(ms);
      return Promise.resolve();
    },
  );
  await quoi.repondre(996, "Jake", "<p>le premier</p>", "WM-AAAA-AAA");
  //  LE CAS LE PLUS FRÉQUENT, ET IL NE DOIT RIEN COÛTER : un passage
  //  qui ne publie qu'une fois.
  assertEquals(siestes, []);
});

Deno.test("anti-flood · le second attend ce qui manque, et pas plus", async () => {
  const forum = fauxForum();
  const siestes: number[] = [];
  const quoi = new ForumactifEnPublication(
    forum.transport,
    COMPTE,
    11_000,
    (ms) => {
      siestes.push(ms);
      return Promise.resolve();
    },
  );
  await quoi.repondre(996, "Jake", "<p>la fouille</p>", "WM-AAAA-AAA");
  await quoi.repondre(99, "Jake", "<p>le fossile</p>", "WM-BBBB-BBB");

  assertEquals(siestes.length, 1, "le second envoi doit avoir attendu une fois");
  //  CE QUI S'EST DÉJÀ ÉCOULÉ COMPTE : entre les deux il y a eu un GET
  //  du formulaire. On attend le RESTE, pas onze secondes pleines.
  assert(
    siestes[0] > 0 && siestes[0] <= 11_000,
    `attente hors bornes : ${siestes[0]} ms`,
  );
});

Deno.test("anti-flood · un envoi refusé fait attendre le suivant quand même", async () => {
  //  UN REFUS COMPTE COMME UN ENVOI aux yeux du forum : repartir
  //  aussitôt après se ferait avaler pareil, et c'est exactement la
  //  boucle qu'on a vue à 16:45 puis 16:50.
  const forum = fauxForum({ refusSansLocation: true });
  const siestes: number[] = [];
  const quoi = new ForumactifEnPublication(
    forum.transport,
    COMPTE,
    11_000,
    (ms) => {
      siestes.push(ms);
      return Promise.resolve();
    },
  );
  await quoi.repondre(996, "Jake", "<p>celui qui tombe</p>", "WM-AAAA-AAA").catch(() => {});
  await quoi.repondre(99, "Jake", "<p>le suivant</p>", "WM-BBBB-BBB").catch(() => {});
  assertEquals(siestes.length, 1, "le second doit attendre même après un refus");
});
