// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/forumactif/publication.ts
//
//  Écrire sur Forumactif. C'est la pièce la plus fragile du montage :
//  il n'y a pas d'API, donc on se connecte et on soumet des formulaires
//  comme un navigateur le ferait.
//
//  Les deux formulaires ont été relevés sur le forum réel le 2 octobre
//  2026, en les lisant, sans rien envoyer :
//
//  POST /login  (application/x-www-form-urlencoded)
//      username, password, autologin=on, redirect="", query="",
//      login="Connexion"
//      → aucun jeton anti-rejeu : la connexion est un simple envoi.
//
//  GET  /post?t=<sujet>&mode=reply
//      → donne auth[] (deux valeurs de 32 caractères), mode=reply,
//        t=<sujet>, lt=<id du dernier message du sujet>
//
//  POST /post  (multipart/form-data)
//      subject (vide sur une réponse), message, auth[] ×2, mode, t, lt,
//      post="Envoyer"
//
//  Deux conséquences qui tiennent tout ce fichier :
//
//  · **`lt` ne se garde pas en cache.** C'est l'identifiant du dernier
//    message au moment où le formulaire a été servi. Si quelqu'un poste
//    entre-temps, Forumactif refuse. Donc : un GET du formulaire avant
//    chaque envoi, jamais de réemploi.
//  · **Un POST ne se rejoue jamais à l'aveugle.** Une coupure après
//    l'envoi mais avant la réponse laisse le message publié. Alors en
//    cas d'échec on va RELIRE le sujet et chercher le code du marqueur :
//    s'il y est, c'était passé. Sans ça, une relève qui bégaie poste
//    deux bilans.
// ════════════════════════════════════════════════════════════════════

import type { ModerateurSurForum, PosteurSurForum } from "../../application/ports.ts";
import { titreMarque } from "../../application/verrouiller-les-sujets.ts";
import {
  champsDeLEdition,
  etatDuVerrou,
  lireLeFormulaireDEdition,
  ModerationImpossible,
} from "./moderation.ts";
import { ecrireUnMarqueur, marqueursDe } from "./marqueur.ts";
import { messagePortantUnMarqueur } from "./lecture.ts";
//  L'ÉCHAPPEMENT EST CELUI DES CARTES, pas un second écrit ici : une
//  seconde table de caractères finirait par ne plus couvrir les mêmes.
import { echapper as echapperLeTexte } from "../../application/fiche-de-combat.ts";
import { porteUneAnnonce, QUI } from "../../application/annonce.ts";

/** Remplit le trou laissé par `annonce.ts` avec la mention Forumactif.
 *
 *  SANS PSEUDO, LA VIRGULE PART AUSSI, et la phrase reprend sa
 *  majuscule. C'est le seul cas où le texte du jeu est retouché ici,
 *  et il est préférable à une phrase qui s'ouvre sur une ponctuation. */
export function remplirLeQui(message: string, mentionne: string): string {
  if (mentionne === "") {
    return message.replace(
      new RegExp(`${QUI}, (.)`, "g"),
      (_, premiere: string) => premiere.toLocaleUpperCase("fr-FR"),
    );
  }
  return message.replaceAll(QUI, `@"${echapperLeTexte(mentionne)}"`);
}

// ── le transport ────────────────────────────────────────────────────

export type Champ = readonly [nom: string, valeur: string];

export type Corps = {
  /** `formulaire` → x-www-form-urlencoded ; `multipart` → multipart/form-data.
   *  Les deux formulaires de Forumactif n'utilisent pas le même. */
  readonly encodage: "formulaire" | "multipart";
  readonly champs: readonly Champ[];
};

export type Requete = {
  readonly chemin: string;
  readonly methode: "GET" | "POST";
  /** L'en-tête Cookie à envoyer, déjà assemblé. */
  readonly cookie: string;
  readonly corps?: Corps;
};

export type Reponse = {
  readonly statut: number;
  readonly corps: string;
  /** Les valeurs brutes de Set-Cookie, dans l'ordre d'arrivée. */
  readonly cookies: readonly string[];
  /** L'en-tête Location, si la réponse redirige. */
  readonly emplacement: string | null;
};

/** Ce dont cet adaptateur a besoin du réseau, et rien de plus. Les
 *  redirections ne doivent PAS être suivies : c'est dans la 302 que
 *  Forumactif pose la session, et c'est son Location qui dit où le
 *  message a atterri. */
export type Transport = (requete: Requete) => Promise<Reponse>;

// ── les refus ───────────────────────────────────────────────────────

export class ConnexionRefusee extends Error {
  constructor(detail: string) {
    super(`Connexion au forum refusée : ${detail}`);
    this.name = "ConnexionRefusee";
  }
}

/** Forumactif fait expirer le mot de passe d'un compte resté longtemps
 *  sans servir. Relevé le 2 octobre sur le compte de publication, après
 *  trois allers-retours à chercher ailleurs.
 *
 *  **Conséquence d'exploitation, et elle compte :** le compte de
 *  publication est par nature peu utilisé à la main. Il expirera donc
 *  encore. Ce n'est pas une panne à déboguer, c'est un mot de passe à
 *  renouveler — d'où une erreur qui porte son propre mode d'emploi. */
export class MotDePasseExpire extends Error {
  constructor() {
    super(
      "Le mot de passe du compte de publication a EXPIRÉ : Forumactif le " +
        "périme après une longue inactivité. Rien à corriger dans le code. " +
        "Réinitialiser le mot de passe du compte sur le forum, puis le " +
        "remplacer dans Supabase › Edge Functions › Secrets › FORUM_MOTDEPASSE.",
    );
    this.name = "MotDePasseExpire";
  }
}

export class FormulaireIntrouvable extends Error {
  constructor(detail: string) {
    super(`Formulaire de réponse illisible : ${detail}`);
    this.name = "FormulaireIntrouvable";
  }
}

export class PublicationRefusee extends Error {
  constructor(detail: string) {
    super(`Publication refusée par le forum : ${detail}`);
    this.name = "PublicationRefusee";
  }
}

/** Le message est peut-être passé, peut-être pas, et on n'a pas pu le
 *  vérifier. Celui-là ne doit JAMAIS déclencher un nouvel envoi
 *  automatique : il appelle un œil humain. */
export class PublicationIncertaine extends Error {
  constructor(sujetId: number, detail: string) {
    super(
      `Sujet ${sujetId} : impossible de savoir si le message est passé (${detail}). ` +
        `Vérifier à la main avant de relancer.`,
    );
    this.name = "PublicationIncertaine";
  }
}

// ── les cookies ─────────────────────────────────────────────────────

/** Un bocal à cookies minuscule : Forumactif en pose deux, on ne garde
 *  que `nom=valeur` et on ignore tout le reste (domaine, expiration,
 *  chemin). On ne parle qu'à un seul hôte, sur un seul chemin. */
export class Bocal {
  private readonly pots = new Map<string, string>();

  avaler(entetes: readonly string[]): void {
    for (const brut of entetes) {
      const premier = brut.split(";", 1)[0] ?? "";
      const egal = premier.indexOf("=");
      if (egal <= 0) continue;
      const nom = premier.slice(0, egal).trim();
      const valeur = premier.slice(egal + 1).trim();
      // `deleted` est ce que Forumactif renvoie pour effacer un cookie.
      if (valeur === "" || valeur === "deleted") this.pots.delete(nom);
      else this.pots.set(nom, valeur);
    }
  }

  entete(): string {
    return [...this.pots].map(([n, v]) => `${n}=${v}`).join("; ");
  }

  get vide(): boolean {
    return this.pots.size === 0;
  }

  oublier(): void {
    this.pots.clear();
  }
}

// ── la lecture du formulaire de réponse ─────────────────────────────

export type FormulaireDeReponse = {
  readonly auth: readonly [string, string];
  readonly sujetId: number;
  readonly dernierMessageId: number;
};

const CHAMP_CACHE = /<input[^>]*type="hidden"[^>]*>/gi;
const ATTRIBUT = /(\w+)="([^"]*)"/g;

/** Relit les champs cachés du formulaire de réponse.
 *
 *  Par attribut et non par position : Forumactif réordonne ses champs
 *  d'une version de template à l'autre, et un analyseur positionnel
 *  casserait en silence. */
export function lireLeFormulaireDeReponse(html: string): FormulaireDeReponse {
  const auth: string[] = [];
  let t: number | null = null;
  let lt: number | null = null;
  let mode: string | null = null;

  for (const balise of html.match(CHAMP_CACHE) ?? []) {
    let nom = "";
    let valeur = "";
    for (const a of balise.matchAll(ATTRIBUT)) {
      if (a[1].toLowerCase() === "name") nom = a[2];
      if (a[1].toLowerCase() === "value") valeur = a[2];
    }
    if (nom === "auth[]") auth.push(valeur);
    else if (nom === "t") t = Number(valeur);
    else if (nom === "lt") lt = Number(valeur);
    else if (nom === "mode") mode = valeur;
  }

  if (mode !== "reply") {
    throw new FormulaireIntrouvable(`mode attendu « reply », trouvé ${JSON.stringify(mode)}`);
  }
  if (auth.length !== 2) {
    throw new FormulaireIntrouvable(`${auth.length} champ(s) auth[] au lieu de deux`);
  }
  if (t === null || !Number.isInteger(t)) throw new FormulaireIntrouvable("pas de champ t");
  if (lt === null || !Number.isInteger(lt)) throw new FormulaireIntrouvable("pas de champ lt");

  return { auth: [auth[0], auth[1]], sujetId: t, dernierMessageId: lt };
}

/** Les champs à envoyer pour publier. L'ordre est celui du formulaire
 *  réel : Forumactif ne s'en soucie pas, mais une différence visible
 *  dans un journal aide à comparer avec ce que fait un navigateur. */
export function champsDeLaReponse(
  formulaire: FormulaireDeReponse,
  message: string,
): readonly Champ[] {
  return [
    ["subject", ""],
    ["message", message],
    ["auth[]", formulaire.auth[0]],
    ["auth[]", formulaire.auth[1]],
    ["mode", "reply"],
    ["t", String(formulaire.sujetId)],
    ["lt", String(formulaire.dernierMessageId)],
    ["post", "Envoyer"],
  ];
}

// ── créer un sujet, et pas seulement répondre ───────────────────────
//
//  « Arceus poste toutes les trainer card dans une catégorie, pour
//  chaque joueur », 2 novembre. C'est le même formulaire que la
//  réponse, à trois différences près : `mode` vaut `newtopic`, il n'y
//  a pas de `t` ni de `lt` mais un `f`, et `subject` n'est plus vide.

export type FormulaireDeSujet = {
  readonly auth: readonly [string, string];
  readonly forumId: number;
};

export function lireLeFormulaireDeSujet(html: string): FormulaireDeSujet {
  const auth: string[] = [];
  let f: number | null = null;
  let mode: string | null = null;

  for (const balise of html.match(CHAMP_CACHE) ?? []) {
    let nom = "";
    let valeur = "";
    for (const a of balise.matchAll(ATTRIBUT)) {
      if (a[1].toLowerCase() === "name") nom = a[2];
      if (a[1].toLowerCase() === "value") valeur = a[2];
    }
    if (nom === "auth[]") auth.push(valeur);
    else if (nom === "f") f = Number(valeur);
    else if (nom === "mode") mode = valeur;
  }

  if (mode !== "newtopic") {
    throw new FormulaireIntrouvable(
      `mode attendu « newtopic », trouvé ${JSON.stringify(mode)}`,
    );
  }
  if (auth.length !== 2) {
    throw new FormulaireIntrouvable(`${auth.length} champ(s) auth[] au lieu de deux`);
  }
  if (f === null || !Number.isInteger(f)) throw new FormulaireIntrouvable("pas de champ f");

  return { auth: [auth[0], auth[1]], forumId: f };
}

export function champsDuSujet(
  formulaire: FormulaireDeSujet,
  titre: string,
  message: string,
): readonly Champ[] {
  return [
    ["subject", titre],
    ["message", message],
    ["auth[]", formulaire.auth[0]],
    ["auth[]", formulaire.auth[1]],
    ["mode", "newtopic"],
    ["f", String(formulaire.forumId)],
    ["post", "Envoyer"],
  ];
}

/** L'identifiant du SUJET créé, lu dans le Location (`/t1003-…`).
 *
 *  Pas le même que celui du message : une création rend `/t<sujet>-…`,
 *  et c'est le sujet qu'on note en base. Les lire avec la même
 *  expression donnerait le numéro de message, qui ne sert à rien ici. */
export function idDuSujetCree(emplacement: string | null): number | null {
  if (emplacement === null) return null;
  //  `pNN` TOLÉRÉ par principe : un sujet qui vient de naître n'a
  //  qu'une page, donc l'en-tête `Location` ne devrait jamais le
  //  porter. Mais c'est exactement ce que six lectures supposaient
  //  avant le 19 novembre.
  const m = emplacement.match(/\/t(\d+)(?:p\d+)?-/);
  if (m === null) return null;
  const id = Number(m[1]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const ANCRE_DE_MESSAGE = /[?&#]p=?(\d+)|#(\d+)/;

/** L'identifiant du message qui vient d'être posté, lu dans le Location
 *  de la redirection (`/t813-…#15264`). */
export function idDuMessagePoste(emplacement: string | null): number | null {
  if (emplacement === null) return null;
  const m = emplacement.match(ANCRE_DE_MESSAGE);
  if (m === null) return null;
  const id = Number(m[1] ?? m[2]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Un extrait lisible de ce que le forum a répondu : les balises, les
 *  scripts et les styles retirés, l'espace resserré. Sert à mettre le
 *  message d'erreur du forum DANS notre message d'erreur, au lieu de le
 *  laisser deviner. */
export function enClair(html: string, combien = 200): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, combien);
}

/** Les mots autour desquels Forumactif écrit ce qui s'est passé. Relevés
 *  le 2 octobre : la réponse à un envoi de connexion est une « page
 *  d'information » dont les deux cents premiers caractères ne sont que le
 *  menu du forum. Chercher le message plutôt que couper au début. */
const MOTS_DU_MESSAGE = [
  "mot de passe",
  "incorrect",
  "nom d'utilisateur",
  "authentifi",
  "succès",
  "erreur",
  "tentative",
  "patienter",
  "désactiv",
  "banni",
  "captcha",
  "inconnu",
  "invalide",
];

/** Ce que le forum a voulu dire, extrait de sa page.
 *
 *  On rend une fenêtre autour du premier mot reconnu ; à défaut, un large
 *  extrait qui saute le menu. Un message d'erreur qui cite le forum fait
 *  gagner une demi-heure à chaque fois. */
export function messageDuForum(html: string): string {
  const texte = enClair(html, 4000);
  const bas = texte.toLowerCase();
  for (const mot of MOTS_DU_MESSAGE) {
    const ou = bas.indexOf(mot);
    if (ou >= 0) return texte.slice(Math.max(0, ou - 120), ou + 240).trim();
  }
  // Rien de reconnu : on saute le menu, qui fait environ deux cents
  // caractères, et on rend la suite.
  return texte.slice(200, 800).trim();
}

/** Vrai si la page servie est l'écran de connexion : c'est ainsi qu'on
 *  reconnaît une session expirée, Forumactif ne renvoyant pas de 401. */
export function estLaPageDeConnexion(html: string): boolean {
  return /name="form_login"/i.test(html) || /name="password"/i.test(html);
}

// ── l'adaptateur ────────────────────────────────────────────────────

/** Le chemin seul d'une adresse de redirection. Forumactif renvoie
 *  tantôt `/t976-test2`, tantôt `https://…forumactif.com/t976-test2` : le
 *  transport, lui, n'attend qu'un chemin — il ne parle qu'à un hôte. */
export function cheminSeul(emplacement: string): string {
  const m = /^[a-z][a-z0-9+.-]*:\/\/[^/]+(\/.*)?$/i.exec(emplacement);
  if (m) return m[1] ?? "/";
  return emplacement.startsWith("/") ? emplacement : `/${emplacement}`;
}

/** La charge du marqueur : l'identifiant du sujet, en base64url. Elle n'a
 *  pas besoin d'être riche — le code à côté suffit à retrouver le message.
 *  Elle est là pour que le marqueur reste relisible si le format grandit. */
function chargeDuMarqueur(sujetId: number): string {
  return btoa(JSON.stringify({ s: sujetId }))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export type Identifiants = {
  readonly compte: string;
  readonly motDePasse: string;
};

export class ForumactifEnPublication implements PosteurSurForum, ModerateurSurForum {
  private readonly bocal = new Bocal();

  /**  L'instant du dernier envoi réussi, pour tenir l'anti-flood.
   *
   *   ── LA PANNE DU 16 DÉCEMBRE ───────────────────────────────────
   *
   *   « J'ai lancé la fouille et le fossile en même temps et j'ai
   *   l'impression que le Maître du Jeu n'est passé que sur un des
   *   deux. » Il était passé sur les deux : le journal montre les
   *   quinze tâches à chaque passage. Mais la tâche `fossiles` criait
   *   `Publication refusée par le forum : statut 200, et le message
   *   n'est pas dans le sujet` — deux passages de suite.
   *
   *   LA FOUILLE PART EN SIXIÈME TÂCHE, LE FOSSILE EN ONZIÈME, à
   *   quelques dixièmes de seconde d'écart. Forumactif impose un
   *   intervalle minimum entre deux messages d'un même compte, et
   *   avale le second en répondant 200. C'est écrit dans la planche 52
   *   depuis des mois : « à mesurer, puis à espacer dans la fonction
   *   Edge ». Mesuré : dix secondes sur ce forum.
   *
   *   ON ATTEND ENTRE DEUX ENVOIS, JAMAIS AVANT LE PREMIER : un
   *   passage qui ne publie qu'une fois ne perd pas une seconde, et
   *   c'est le cas le plus fréquent. */
  private dernierEnvoi = 0;

  /**
   * @param transport   le réseau, injecté : ce fichier se teste sans lui
   * @param identifiants ceux du compte de publication (Maître du Jeu).
   *        Ils viennent des secrets de la fonction Edge, jamais du dépôt.
   * @param antiFlood   l'intervalle minimum entre deux envois, en
   *        millisecondes. Réglé dans le panneau d'administration du
   *        forum ; dix secondes ici, avec une seconde de marge.
   * @param dormir      l'attente, injectée pour que les essais ne
   *        passent pas onze secondes à ne rien faire.
   */
  constructor(
    private readonly transport: Transport,
    private readonly identifiants: Identifiants,
    private readonly antiFlood = 11_000,
    private readonly dormir: (ms: number) => Promise<void> = (ms) =>
      new Promise((r) => setTimeout(r, ms)),
  ) {}

  /** Attend ce qu'il faut pour que le forum accepte le prochain envoi.
   *
   *  LE TEMPS DÉJÀ ÉCOULÉ COMPTE : entre deux publications il y a eu un
   *  GET du formulaire, parfois une relecture du sujet. Attendre dix
   *  secondes PLEINES après chacune ajouterait une attente que le forum
   *  ne demande pas. */
  private async laisserPasserLAntiFlood(): Promise<void> {
    if (this.dernierEnvoi === 0) return;
    const reste = this.antiFlood - (Date.now() - this.dernierEnvoi);
    if (reste > 0) await this.dormir(reste);
  }

  /** Se connecte. Appelée paresseusement, et une seconde fois si la
   *  session tombe en cours de relève. */
  /** Se connecter, en deux temps, **comme un navigateur**.
   *
   *  D'abord un GET sur la page de connexion, parce que c'est ce que fait
   *  un navigateur et que certains forums y posent une session anonyme
   *  qu'ils exigent ensuite.
   *
   *  **L'ORDRE DES VÉRIFICATIONS COMPTE.** On regarde d'abord si le forum
   *  nous a resservi l'écran de connexion — c'est le signe d'identifiants
   *  refusés, et c'est la cause la plus fréquente. Chercher l'absence de
   *  cookie en premier donnerait « aucune session posée » pour un simple
   *  mot de passe faux, et on chercherait du mauvais côté pendant une
   *  heure. C'est exactement ce qui est arrivé le 2 octobre.
   *
   *  Le message d'erreur porte tout ce qu'il faut pour trancher sans
   *  relancer : les deux statuts, les deux comptes de cookies, et ce que
   *  le forum a répondu. Jamais le mot de passe, évidemment. */
  private async seConnecter(): Promise<void> {
    this.bocal.oublier();

    const page = await this.transport({ chemin: "/login", methode: "GET", cookie: "" });
    this.bocal.avaler(page.cookies);
    const apresVisite = this.bocal.entete();

    const reponse = await this.transport({
      chemin: "/login",
      methode: "POST",
      cookie: apresVisite,
      corps: {
        encodage: "formulaire",
        champs: [
          ["username", this.identifiants.compte],
          ["password", this.identifiants.motDePasse],
          ["autologin", "on"],
          ["redirect", ""],
          ["query", ""],
          ["login", "Connexion"],
        ],
      },
    });
    this.bocal.avaler(reponse.cookies);

    const detail = `visite ${page.statut} (${page.cookies.length} cookie(s)), ` +
      `envoi ${reponse.statut} (${reponse.cookies.length} cookie(s))` +
      `, le forum dit « ${messageDuForum(reponse.corps)} »`;

    // Un cas nommé plutôt qu'une erreur générique : il a sa cause, son
    // remède, et il reviendra.
    if (/mot de passe a expir/i.test(reponse.corps)) {
      this.bocal.oublier();
      throw new MotDePasseExpire();
    }
    if (estLaPageDeConnexion(reponse.corps)) {
      this.bocal.oublier();
      throw new ConnexionRefusee(
        `le forum a resservi l'écran de connexion — identifiants probablement ` +
          `refusés. ${detail}`,
      );
    }
    if (this.bocal.vide) {
      throw new ConnexionRefusee(`aucune session posée. ${detail}`);
    }
  }

  private async assurerLaSession(): Promise<void> {
    if (this.bocal.vide) await this.seConnecter();
  }

  /** Le formulaire de réponse, frais. Jamais mis en cache : `lt` vieillit
   *  dès qu'un joueur poste. */
  private async formulaire(sujetId: number): Promise<FormulaireDeReponse> {
    const chemin = `/post?t=${sujetId}&mode=reply`;
    let reponse = await this.transport({ chemin, methode: "GET", cookie: this.bocal.entete() });

    // Un cas nommé plutôt qu'une erreur générique : il a sa cause, son
    // remède, et il reviendra.
    if (/mot de passe a expir/i.test(reponse.corps)) {
      this.bocal.oublier();
      throw new MotDePasseExpire();
    }
    if (estLaPageDeConnexion(reponse.corps)) {
      // La session est tombée. On se reconnecte une fois, pas deux.
      await this.seConnecter();
      reponse = await this.transport({ chemin, methode: "GET", cookie: this.bocal.entete() });
      // Un cas nommé plutôt qu'une erreur générique : il a sa cause, son
      // remède, et il reviendra.
      if (/mot de passe a expir/i.test(reponse.corps)) {
        this.bocal.oublier();
        throw new MotDePasseExpire();
      }
      if (estLaPageDeConnexion(reponse.corps)) {
        throw new ConnexionRefusee("session perdue juste après la connexion");
      }
    }
    this.bocal.avaler(reponse.cookies);
    return lireLeFormulaireDeReponse(reponse.corps);
  }

  /**
   * Un GET qui SUIT les redirections.
   *
   * Le transport de publication est en `redirect: "manual"`, et il doit le
   * rester : l'identifiant du message posté se lit dans l'en-tête
   * `Location` de la 302, c'est le seul endroit où Forumactif le donne.
   *
   * Mais une LECTURE a besoin de la page, pas de la redirection. Le
   * 2 octobre, le filet anti-doublon demandait `/t976-`, recevait la 301
   * vers `/t976-test2`, et analysait un corps vide :
   *
   *     PageIllisible : aucun bloc de message trouvé
   *
   * Le message avait pourtant été publié. Trois sauts suffisent largement
   * et bornent le ping-pong si le forum se met à boucler.
   */
  private async lirePage(chemin: string, sauts = 3): Promise<Reponse> {
    let reponse = await this.transport({ chemin, methode: "GET", cookie: this.bocal.entete() });
    for (let reste = sauts; reste > 0; reste--) {
      const vers = reponse.emplacement;
      if (reponse.statut < 300 || reponse.statut >= 400 || vers === null) break;
      reponse = await this.transport({
        chemin: cheminSeul(vers),
        methode: "GET",
        cookie: this.bocal.entete(),
      });
    }
    return reponse;
  }

  /**
   * Une page du forum, lue AVEC la session du compte de publication.
   *
   * ── POURQUOI PAS `ForumactifEnLecture` ──────────────────────────
   *
   * Parce que certaines pages ne disent rien aux invités. Relevé le
   * 28 novembre sur `/g1-administrateurs` : connectée, la page nomme
   * ses six membres ; en invité, elle fait 54 Ko et **n'en nomme
   * aucun**. Elle ne répond pas 403, elle ne redirige pas — elle rend
   * la même page, vide de ce qui compte.
   *
   * Une tâche branchée sur le lecteur invité aurait donc lu zéro
   * administratrice à chaque passage, sans la moindre erreur.
   */
  async lireConnectee(chemin: string): Promise<string> {
    await this.assurerLaSession();
    const reponse = await this.lirePage(chemin);
    if (reponse.statut >= 400) {
      throw new Error(`${chemin} : HTTP ${reponse.statut}`);
    }
    return reponse.corps;
  }

  /** Une page lue avec la session, en se reconnectant UNE fois si le
   *  forum a resservi l'écran de connexion : sans ça, une session tombée
   *  se lirait « pas de formulaire d'édition », et on chercherait du
   *  mauvais côté. */
  private async pageAvecSession(chemin: string): Promise<string> {
    await this.assurerLaSession();
    let reponse = await this.lirePage(chemin);
    if (estLaPageDeConnexion(reponse.corps)) {
      await this.seConnecter();
      reponse = await this.lirePage(chemin);
      if (estLaPageDeConnexion(reponse.corps)) {
        throw new ConnexionRefusee("session perdue juste après la connexion");
      }
    }
    if (reponse.statut >= 400) throw new Error(`${chemin} : HTTP ${reponse.statut}`);
    return reponse.corps;
  }

  /**
   * Pose la marque devant le titre du sujet, en modifiant LE MESSAGE DU
   * BILAN — voir `moderation.ts` pour le pourquoi.
   *
   * ── LE MESSAGE EST RENVOYÉ À L'IDENTIQUE, ET SEULEMENT S'IL EST À NOUS
   *
   * On vérifie qu'il porte le marqueur de ce sujet avant de le renvoyer.
   * Un identifiant de message faux dans la base ne doit jamais faire
   * réécrire le message d'un joueur.
   *
   * ── ET ON RELIT APRÈS ───────────────────────────────────────────────
   *
   * Forumactif répond 302 qu'il ait pris le titre ou non. Le seul
   * témoin fiable est le formulaire relu : son titre a changé, ou pas.
   */
  async marquerLeTitre(sujetId: number, messageId: number, marque: string): Promise<void> {
    const chemin = `/post?p=${messageId}&mode=editpost`;
    const f = lireLeFormulaireDEdition(await this.pageAvecSession(chemin));
    const voulu = titreMarque(f.titreDuSujet, marque);
    if (voulu === f.titreDuSujet.trim()) return;

    const charge = chargeDuMarqueur(sujetId);
    if (!marqueursDe(f.message).some((m) => m.charge === charge)) {
      throw new ModerationImpossible(
        `le message ${messageId} ne porte pas le marqueur du sujet ${sujetId} : ` +
          `ce n'est pas son bilan, on ne le renvoie pas`,
      );
    }

    await this.laisserPasserLAntiFlood();
    const reponse = await this.transport({
      chemin: "/post",
      methode: "POST",
      cookie: this.bocal.entete(),
      corps: { encodage: "multipart", champs: champsDeLEdition(f, voulu) },
    });
    this.bocal.avaler(reponse.cookies);
    this.dernierEnvoi = Date.now();

    const apres = lireLeFormulaireDEdition(await this.pageAvecSession(chemin));
    if (apres.titreDuSujet.trim() !== voulu) {
      throw new ModerationImpossible(
        `le titre n'a pas changé (statut ${reponse.statut}, le forum dit ` +
          `« ${messageDuForum(reponse.corps)} »)`,
      );
    }
  }

  /**
   * Verrouille le sujet par le bouton du modérateur.
   *
   * LE LIEN EST RELU À CHAQUE FOIS : son `tid` est un jeton de session.
   * Pas de bouton du tout, c'est que le compte n'a pas le droit — une
   * erreur nommée, que le panneau du staff affiche telle quelle.
   */
  async verrouiller(sujetId: number): Promise<void> {
    const chemin = `/t${sujetId}-`;
    const avant = etatDuVerrou(await this.pageAvecSession(chemin), sujetId);
    if (avant.etat === "verrouille") return;
    if (avant.etat === "sans-droit") {
      throw new ModerationImpossible(
        `pas de bouton « Verrouiller » pour le Maître du Jeu sur le sujet ${sujetId} : ` +
          `il lui faut les droits de modération sur ce forum`,
      );
    }
    const reponse = await this.lirePage(avant.lien);
    const apres = etatDuVerrou(await this.pageAvecSession(chemin), sujetId);
    if (apres.etat === "ouvert") {
      throw new ModerationImpossible(
        `le verrou n'a pas pris (statut ${reponse.statut}, le forum dit ` +
          `« ${messageDuForum(reponse.corps)} »)`,
      );
    }
  }

  /** Cherche dans le sujet un message portant ce code de marqueur, et
   *  rend son identifiant. C'est le filet contre le double envoi. */
  /**
   * Le message du sujet qui porte ce marqueur, s'il y est.
   *
   * ── CETTE LECTURE NE REGARDAIT QUE LA PREMIÈRE PAGE ─────────────
   *
   * Le 19 novembre, un sujet a dépassé vingt-cinq messages. La carte
   * partait, Forumactif répondait 200, et cette vérification allait
   * la chercher sur `/t1000-` — alors qu'elle venait d'atterrir sur
   * la deuxième page. Ne la trouvant pas, elle concluait « refusé ».
   * Le relevé recommençait dix minutes plus tard. Cent quarante-quatre
   * fois.
   *
   * Une vérification qui regarde au mauvais endroit est pire que pas
   * de vérification du tout : elle ne dit pas « je ne sais pas », elle
   * dit « ce n'est pas là », et on la croit.
   */
  private async messagePortantLeCode(sujetId: number, code: string): Promise<number | null> {
    const trouve = await messagePortantUnMarqueur(
      (chemin) => this.lirePage(chemin).then((r) => r.corps),
      sujetId,
      code,
    );
    return trouve === null ? null : trouve.id;
  }

  /**
   * Publie une réponse, marqueur compris.
   *
   * **C'est ici que le marqueur est posé, et nulle part ailleurs.** Le cas
   * d'usage rédige le bilan ; il n'a pas à connaître la syntaxe d'un
   * marqueur Forumactif. Et comme c'est l'adaptateur qui l'écrit, il est
   * certain qu'il y en a exactement un : le filet contre le double envoi
   * ne peut plus être inerte par oubli.
   */
  /** Le formulaire de création, frais. Même raison que pour la
   *  réponse : `auth[]` vieillit. */
  private async formulaireDeSujet(forumId: number): Promise<FormulaireDeSujet> {
    const chemin = `/post?f=${forumId}&mode=newtopic`;
    let reponse = await this.transport({ chemin, methode: "GET", cookie: this.bocal.entete() });
    if (/mot de passe a expir/i.test(reponse.corps)) {
      this.bocal.oublier();
      throw new MotDePasseExpire();
    }
    if (estLaPageDeConnexion(reponse.corps)) {
      await this.seConnecter();
      reponse = await this.transport({ chemin, methode: "GET", cookie: this.bocal.entete() });
      if (estLaPageDeConnexion(reponse.corps)) {
        throw new ConnexionRefusee("session perdue juste après la connexion");
      }
    }
    this.bocal.avaler(reponse.cookies);
    return lireLeFormulaireDeSujet(reponse.corps);
  }

  /** Le sujet de ce forum qui porte exactement ce titre, s'il existe.
   *
   *  LE FILET ANTI-DOUBLON D'UNE CRÉATION, et il ne peut pas être le
   *  même que celui d'une réponse. Pour une réponse, on relit le sujet
   *  et on y cherche le marqueur. Pour une création, il n'y a pas
   *  encore de sujet à relire : on cherche donc dans la LISTE du
   *  forum, par le titre.
   *
   *  C'est moins solide qu'un marqueur — deux joueurs homonymes
   *  auraient le même titre — et c'est pour ça que l'appelant note le
   *  sujet en base dès qu'il l'a. Le filet ne sert qu'au cas où le
   *  réseau lâche entre l'envoi et cette note. */
  private async sujetPortantLeTitre(forumId: number, titre: string): Promise<number | null> {
    const reponse = await this.lirePage(`/f${forumId}-`);
    const cherche = titre.trim().toLowerCase();
    for (
      const m of reponse.corps.matchAll(
        /<a[^>]+href="\/t(\d+)(?:p\d+)?-[^"]*"[^>]*>([^<]*)<\/a>/gi,
      )
    ) {
      const lu = m[2].replace(/&amp;/g, "&").replace(/&#039;/g, "'").trim().toLowerCase();
      if (lu === cherche) return Number(m[1]);
    }
    return null;
  }

  /**
   * Crée un sujet et rend SON identifiant — pas celui du message.
   *
   * ON REGARDE AVANT D'ÉCRIRE, comme pour une réponse, et pour la même
   * raison : la tâche qui appelle est faite pour reprendre après une
   * coupure, et un sujet créé deux fois ne se répare pas tout seul.
   */
  async creerUnSujet(forumId: number, titre: string, corps: string): Promise<number> {
    await this.assurerLaSession();

    const deja = await this.sujetPortantLeTitre(forumId, titre);
    if (deja !== null) return deja;

    //  CRÉER UN SUJET EST UN ENVOI COMME UN AUTRE aux yeux de
    //  l'anti-flood : le forum compte les messages du compte, pas les
    //  sortes de messages. Un sujet créé juste après une réponse se
    //  ferait avaler de la même façon.
    await this.laisserPasserLAntiFlood();

    const formulaire = await this.formulaireDeSujet(forumId);

    let reponse: Reponse;
    try {
      reponse = await this.transport({
        chemin: "/post",
        methode: "POST",
        cookie: this.bocal.entete(),
        corps: { encodage: "multipart", champs: champsDuSujet(formulaire, titre, corps) },
      });
    } catch (e) {
      //  Le réseau a lâché. Le sujet est peut-être parti : on regarde.
      const retrouve = await this.sujetPortantLeTitre(forumId, titre);
      if (retrouve !== null) return retrouve;
      throw new PublicationIncertaine(forumId, (e as Error).message);
    }

    this.bocal.avaler(reponse.cookies);
    this.dernierEnvoi = Date.now();

    const id = idDuSujetCree(reponse.emplacement);
    if (id !== null) return id;

    const retrouve = await this.sujetPortantLeTitre(forumId, titre);
    if (retrouve !== null) return retrouve;
    throw new PublicationRefusee(
      `statut ${reponse.statut}, et le sujet « ${titre} » n'est pas dans le forum ${forumId}`,
    );
  }

  async repondre(
    sujetId: number,
    mentionne: string,
    corps: string,
    code: string,
  ): Promise<number> {
    await this.assurerLaSession();

    const charge = chargeDuMarqueur(sujetId);
    const avecMarqueur = `${corps}\n\n${ecrireUnMarqueur(charge, code)}`;
    //  ── LE TAG EST UN TITRE, PAS UNE LIGNE PERDUE EN HAUT ───────────
    //
    //  « Déjà, mieux afficher le tag, le styliser, le mettre en titre
    //  ou en sous-titre » — 18 novembre.
    //
    //  IL ÉTAIT EN TEXTE NU, suivi de deux retours. Relevé dans le
    //  message 15630 le même jour : `@Jake Dalziel<br><br><div
    //  class="wm-combat"…`. Un nom seul au-dessus d'une carte, à la
    //  taille du corps, qu'on ne lit pas.
    //
    //  ── ET LES GUILLEMETS NE SONT PAS UNE COQUETTERIE ───────────────
    //
    //  « Le tag ne semble pas fonctionner dans ce sujet quand le
    //  Maître du Jeu a tagué Jake Dalziel » — 19 novembre.
    //
    //  Il ne fonctionnait pas, en effet : `@Jake Dalziel` restait du
    //  texte. Forumactif reconnaît une mention à la forme
    //  `@"Pseudo"`, GUILLEMETS DROITS COMPRIS — c'est ce que son
    //  propre panneau de mention insère quand une joueuse clique un
    //  nom, relevé le 2 novembre et reproduit depuis dans le faux
    //  SCEditor de `outils/sujet.mjs`. C'est cette forme-là qui
    //  déclenche la notification.
    //
    //  SANS LES GUILLEMETS, UN NOM EN DEUX MOTS NE PEUT PAS MARCHER :
    //  rien ne dit où le pseudo s'arrête. « Jake » aurait pu passer ;
    //  « Jake Dalziel » ne le pouvait pas.
    //
    //  LE PSEUDO EST ÉCHAPPÉ. Il vient du forum, pas de nous, et un
    //  nom qui porterait un chevron casserait la balise.
    //
    //  ── ET DEPUIS LE 3 DÉCEMBRE, LE NOM EST DANS UNE PHRASE ─────────
    //
    //  « En dessous, un petit texte : @Jake Dalziel, un nouveau pokémon
    //  est apparu. » L'application écrit la phrase et laisse un trou
    //  (`QUI`) là où le nom va ; ce fichier le remplit, parce que la
    //  forme `@"Pseudo"` est une convention de Forumactif et non une
    //  règle du jeu.
    //
    //  SI LE MESSAGE N'EST POUR PERSONNE, le trou se referme et la
    //  phrase reprend une majuscule : « , un nouveau pokémon est
    //  apparu » tout seul serait pire que rien.
    //
    //  LES MESSAGES QUI N'ONT PAS ENCORE D'ANNONCE — le bilan, la
    //  boutique — gardent l'ancien tag au-dessus. Les deux formes
    //  cohabitent exprès : une grande migration d'un coup aurait voulu
    //  dire six phrases écrites sans avoir été demandées.
    //
    //  LE LABORATOIRE EST PASSÉ À L'ANNONCE LE 14 DÉCEMBRE, en même
    //  temps que sa carte — et c'est ce passage qui supprime la
    //  redondance qu'on voyait sur /t99#15815 : le tag « @Jake
    //  Dalziel » au-dessus, puis « JAKE DALZIEL, le laboratoire a
    //  terminé. » juste en dessous. Une seule mention, dans la phrase.
    const message = porteUneAnnonce(corps)
      ? remplirLeQui(avecMarqueur, mentionne)
      : mentionne === ""
      ? avecMarqueur
      : `<p class="wm-tag">@"${echapperLeTexte(mentionne)}"</p>\n\n${avecMarqueur}`;
    const codes = marqueursDe(message).map((m) => m.code);

    // ── ON REGARDE AVANT D'ÉCRIRE ────────────────────────────────────
    //  Le 2 octobre à 17 h 05, le bilan du sujet 976 a été publié une
    //  SECONDE fois. Le marqueur était pourtant là — mais il n'était relu
    //  qu'APRÈS un envoi raté. Un envoi réussi, lui, postait sans rien
    //  demander : le filet rattrapait les coupures réseau, pas les
    //  reprises.
    //
    //  Or `PosterLesBilans` est faite pour reprendre. Son en-tête promet
    //  que « reposter est sans danger » ; cette vérification est ce qui
    //  rend la promesse vraie, au prix d'une lecture de page par bilan
    //  publié — et un bilan est rare.
    const deja = await this.messagePortantLeCode(sujetId, code);
    if (deja !== null) return deja;

    //  L'ATTENTE VIENT AVANT LE FORMULAIRE, et c'est voulu : `lt` est
    //  l'identifiant du dernier message au moment où le formulaire est
    //  servi, et Forumactif refuse un envoi dont le `lt` a vieilli.
    //  Dormir APRÈS l'avoir demandé donnerait dix secondes à un joueur
    //  pour poster entre les deux, et un refus de plus.
    await this.laisserPasserLAntiFlood();

    const formulaire = await this.formulaire(sujetId);

    let reponse: Reponse;
    try {
      reponse = await this.transport({
        chemin: "/post",
        methode: "POST",
        cookie: this.bocal.entete(),
        corps: { encodage: "multipart", champs: champsDeLaReponse(formulaire, message) },
      });
    } catch (e) {
      // Le réseau a lâché. Le message est peut-être parti : on regarde.
      const retrouve = codes.length === 1
        ? await this.messagePortantLeCode(sujetId, codes[0])
        : null;
      if (retrouve !== null) return retrouve;
      throw new PublicationIncertaine(sujetId, (e as Error).message);
    }

    this.bocal.avaler(reponse.cookies);
    //  L'HORLOGE PART DÈS QUE LE FORUM A RÉPONDU, qu'il ait accepté ou
    //  refusé : un envoi refusé pour cause d'anti-flood compte quand
    //  même comme un envoi aux yeux du forum, et repartir aussitôt
    //  après se ferait avaler pareil.
    this.dernierEnvoi = Date.now();

    const id = idDuMessagePoste(reponse.emplacement);
    if (id !== null) return id;

    // Pas de Location exploitable : soit le forum a refusé, soit il a
    // répondu par une page. Dans les deux cas on va voir le sujet plutôt
    // que de supposer.
    if (codes.length === 1) {
      const retrouve = await this.messagePortantLeCode(sujetId, codes[0]);
      if (retrouve !== null) return retrouve;
      throw new PublicationRefusee(
        `statut ${reponse.statut}, et le message n'est pas dans le sujet`,
      );
    }
    throw new PublicationIncertaine(
      sujetId,
      `statut ${reponse.statut}, ${codes.length} code(s) de marqueur dans le message`,
    );
  }
}

// ── le transport réel, pour la racine de composition ────────────────

/** Les en-têtes Set-Cookie, un par un.
 *
 *  `getSetCookie()` est la bonne façon — elle rend les valeurs séparées.
 *  Elle n'existe pas partout ; là où elle manque, `get("set-cookie")` rend
 *  TOUT collé en une chaîne, et découper sur les virgules casserait les
 *  dates (« expires=Thu, 01 Jan »). On découpe donc sur une virgule suivie
 *  d'un nom de cookie, et sur rien d'autre. */
function lireLesCookies(entetes: Headers): readonly string[] {
  const avecMethode = entetes as Headers & { getSetCookie?: () => string[] };
  if (typeof avecMethode.getSetCookie === "function") return avecMethode.getSetCookie();
  const brut = entetes.get("set-cookie");
  if (brut === null || brut === "") return [];
  return brut.split(/,(?=\s*[A-Za-z0-9_\-]+=)/).map((c) => c.trim());
}

/** Le `fetch` de Deno, habillé en Transport. **Les redirections ne sont
 *  pas suivies** : la session arrive dans la 302, et son Location dit où
 *  le message a atterri. */
export function transportFetch(
  base: string,
  recuperer: typeof fetch = fetch,
): Transport {
  return async (requete) => {
    const entetes: Record<string, string> = {
      // Forumactif sert des pages différentes — voire rien du tout — à ce
      // qui ne ressemble pas à un navigateur. On se présente donc comme
      // un navigateur, parce que c'est exactement ce qu'on imite : il n'y
      // a pas d'API, et le forum n'a pas d'autre langue pour nous parler.
      "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/129.0 Safari/537.36",
      "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "accept-language": "fr-FR,fr;q=0.9",
      "referer": base + "/",
    };
    if (requete.cookie !== "") entetes["cookie"] = requete.cookie;

    let body: BodyInit | undefined;
    if (requete.corps !== undefined) {
      if (requete.corps.encodage === "formulaire") {
        const p = new URLSearchParams();
        for (const [n, v] of requete.corps.champs) p.append(n, v);
        body = p;
      } else {
        const f = new FormData();
        for (const [n, v] of requete.corps.champs) f.append(n, v);
        body = f;
      }
    }

    const reponse = await recuperer(base + requete.chemin, {
      method: requete.methode,
      headers: entetes,
      body,
      redirect: "manual",
    });

    return {
      statut: reponse.status,
      corps: await reponse.text(),
      cookies: lireLesCookies(reponse.headers),
      emplacement: reponse.headers.get("location"),
    };
  };
}
