/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/atelier-chat.ts
//
//  COUVERT PAR : outils/carnet.mjs — le salon, une conversation à deux,
//  un sprint lancé, rejoint et fini, le chat qui se tait.
//
//  LE CHAT DE L'ONGLET ÉCRIRE ET SES SPRINTS COMMUNS (0192).
//
//  Le salon de tous les joueurs validés, des conversations à deux, les
//  sprints qu'on rejoint d'un clic, et à la fin les mots de chacun dans
//  un classement — « comme le Sprinto bot sur Discord ».
//
//  RELU TOUTES LES SIX SECONDES, et seulement quand on le voit : l'onglet
//  Écrire ouvert, la page au premier plan. Rien au chargement du carnet.
//
//  PENDANT UN SPRINT OU EN FOCUS, LE CHAT SE TAIT : les messages
//  continuent d'arriver, on ne les montre pas. Le nombre qui attend est
//  dit, et tout réapparaît à la fin.
// ════════════════════════════════════════════════════════════════════

import type { ConfigSupabase } from "./registre.ts";
import {
  type Atelier,
  etatDuSprint,
  fondre,
  heure,
  lireLAtelier,
  type MotDAtelier,
  ranger,
  type SprintCommun,
  sprintsOuverts,
} from "../../navigateur/atelier-chat.ts";

export type SprintRejoint = {
  readonly id: number;
  readonly debutLe: number;
  readonly finLe: number;
};

export type ReglagesDuChat = {
  readonly doc: Document;
  readonly hote: HTMLElement;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
  readonly maintenant?: () => number;
  /** On a rejoint un sprint : l'atelier lance son chrono dessus. */
  readonly rejoindre: (s: SprintRejoint) => void;
  /** Le sprint commun en cours dans l'atelier, s'il y en a un. */
  readonly sprintEnCours: () => number | null;
  readonly cadence?: number;
};

export type Chat = {
  lancer(minutes: number, dans: number): Promise<SprintRejoint | string>;
  finir(sprintId: number, mots: number): Promise<boolean>;
  taire(oui: boolean): void;
  relire(): Promise<void>;
};

const ERREURS: Readonly<Record<string, string>> = {
  "deja": "Tu as déjà un sprint commun à venir ou en cours.",
  "duree":
    "Cette durée ne va pas pour un sprint commun (5 min à 4 h, départ dans 2 h au plus).",
  "pas-de-personnage": "Le carnet ne sait pas encore quel personnage parle. Recharge la page.",
  "trop-vite": "Doucement : vingt messages par minute au plus.",
  "texte": "Un message fait de 1 à 500 caractères.",
  "salon": "Cette conversation n'existe plus.",
  "fini": "Ce sprint est déjà fini.",
  "inconnu": "Ce sprint n'existe plus.",
};

export function poserLeChat(r: ReglagesDuChat): Chat {
  const doc = r.doc;
  const horloge = r.maintenant ?? (() => Date.now());
  const el = <K extends keyof HTMLElementTagNameMap>(
    nom: K,
    classe = "",
    texte = "",
  ): HTMLElementTagNameMap[K] => {
    const e = doc.createElement(nom);
    if (classe !== "") e.className = classe;
    if (texte !== "") e.textContent = texte;
    return e;
  };

  let salon = "general";
  let mots: MotDAtelier[] = [];
  let dernier = 0;
  let atelier: Atelier | null = null;
  let tu = false;
  let enAttente = 0;
  let marqueSilence = 0;
  let cherche = "";
  let enCours = false;
  const nomsDesSalons = new Map<string, string>();

  // ── la charpente ─────────────────────────────────────────────────

  r.hote.textContent = "";
  r.hote.classList.add("wm-chat");
  const tete = el("div", "wm-chat__tete");
  tete.append(
    el("h2", "wm-carnet__bloc-titre", "Le chat"),
    el("span", "wm-chat__efface", "effacé après 24 h"),
  );

  const sprints = el("div", "wm-chat__sprints");
  sprints.dataset.wmChatSprints = "";

  const salons = el("div", "wm-chat__salons");
  salons.setAttribute("role", "tablist");
  salons.setAttribute("aria-label", "Les conversations");

  const recherche = el("div", "wm-chat__recherche");
  recherche.hidden = true;
  const champRecherche = el("input", "wm-partie__champ");
  champRecherche.type = "search";
  champRecherche.placeholder = "Le pseudo d'un joueur";
  champRecherche.setAttribute("aria-label", "Chercher un joueur à qui écrire");
  champRecherche.dataset.wmChatCherche = "";
  const trouves = el("div", "wm-chat__trouves");
  recherche.append(champRecherche, trouves);

  const liste = el("ol", "wm-chat__liste");
  liste.setAttribute("role", "log");
  liste.setAttribute("aria-label", "Les messages");
  liste.dataset.wmChatListe = "";

  const silence = el("p", "wm-chat__silence");
  silence.dataset.wmChatSilence = "";
  silence.hidden = true;

  const forme = el("form", "wm-chat__forme");
  forme.dataset.wmChatForme = "";
  const champ = el("input", "wm-partie__champ wm-chat__champ");
  champ.maxLength = 500;
  champ.placeholder = "Écrire au salon…";
  champ.setAttribute("aria-label", "Ton message");
  champ.dataset.wmChatChamp = "";
  const envoyer = el("button", "wm-carnet__bouton wm-carnet__bouton--plein", "Envoyer");
  envoyer.type = "submit";
  envoyer.dataset.wmChatEnvoyer = "";
  forme.append(champ, envoyer);
  const dit = el("p", "wm-chat__dit");
  dit.setAttribute("role", "status");

  r.hote.append(tete, sprints, salons, recherche, liste, silence, forme, dit);

  // ── le réseau ────────────────────────────────────────────────────

  const rpc = async (nom: string, corps: Record<string, unknown>): Promise<unknown> => {
    const rep = await fetch(`${r.acces.url}/rest/v1/rpc/${nom}`, {
      method: "POST",
      credentials: "omit",
      headers: {
        apikey: r.acces.clePubliable,
        Authorization: `Bearer ${r.jeton}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ p: { joueurId: r.joueurId, ...corps } }),
    }).catch(() => null);
    if (rep === null) return { erreur: "reseau" };
    if (!rep.ok) return { erreur: rep.status === 404 ? "absent" : "reseau" };
    return await rep.json().catch(() => ({ erreur: "reseau" }));
  };

  const erreurDe = (v: unknown): string | null =>
    v !== null && typeof v === "object" &&
      typeof (v as { erreur?: unknown }).erreur === "string"
      ? (v as { erreur: string }).erreur
      : null;

  // ── peindre ──────────────────────────────────────────────────────

  const visible = (): boolean => r.hote.getClientRects().length > 0 && !doc.hidden;

  const peindreLesSprints = (): void => {
    sprints.textContent = "";
    const n = horloge();
    const ouverts = sprintsOuverts(atelier?.sprints ?? [], n);
    const moi = r.sprintEnCours();
    for (const s of ouverts) {
      const carte = el("div", "wm-chat__sprint");
      carte.dataset.wmChatSprint = String(s.id);
      const etat = etatDuSprint(s, n);
      const reste = Math.max(
        1,
        Math.ceil(((etat === "a-venir" ? s.debut : s.fin) - n) / 60_000),
      );
      const mot = el("p", "wm-chat__sprint-mot");
      mot.append(el("strong", "", `Sprint de ${s.pseudo}`), ` · ${s.minutes} min`);
      const sous = el(
        "p",
        "wm-chat__sprint-dit",
        (etat === "a-venir" ? `départ dans ${reste} min` : `en cours, encore ${reste} min`) +
          ` · ${s.sprinteurs.length} inscrit${s.sprinteurs.length > 1 ? "s" : ""}`,
      );
      carte.append(mot, sous);
      const dedans = s.sprinteurs.some((x) => x.joueurId === r.joueurId);
      if (moi === s.id || dedans) {
        carte.append(el("span", "wm-chat__sprint-dedans", "Tu y es"));
      } else {
        const b = el("button", "wm-carnet__bouton", "Rejoindre");
        b.type = "button";
        b.dataset.wmChatRejoindre = String(s.id);
        b.addEventListener("click", () => void rejoindre(s));
        carte.append(b);
      }
      sprints.append(carte);
    }
    sprints.hidden = ouverts.length === 0;
  };

  const peindreLesSalons = (): void => {
    salons.textContent = "";
    for (const c of atelier?.salons ?? []) nomsDesSalons.set(c.salon, c.pseudo);
    const onglet = (cle: string, mot: string) => {
      const b = el("button", "wm-chat__salon", mot);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(cle === salon));
      b.dataset.wmChatSalon = cle;
      b.addEventListener("click", () => void changerDeSalon(cle));
      salons.append(b);
    };
    onglet("general", "Le salon");
    for (const [cle, pseudo] of nomsDesSalons) onglet(cle, pseudo);
    const plus = el("button", "wm-chat__salon wm-chat__salon--plus", "+ un joueur");
    plus.type = "button";
    plus.dataset.wmChatPlus = "";
    plus.setAttribute("aria-expanded", String(!recherche.hidden));
    plus.addEventListener("click", () => {
      recherche.hidden = !recherche.hidden;
      plus.setAttribute("aria-expanded", String(!recherche.hidden));
      if (!recherche.hidden) champRecherche.focus();
    });
    salons.append(plus);
    champ.placeholder = salon === "general"
      ? "Écrire au salon…"
      : `Écrire à ${nomsDesSalons.get(salon) ?? "…"}`;
  };

  const peindreLesTrouves = (): void => {
    trouves.textContent = "";
    for (const t of atelier?.trouves ?? []) {
      const b = el("button", "wm-ecrire__puce", t.pseudo);
      b.type = "button";
      b.dataset.wmChatTrouve = t.joueurId;
      b.addEventListener("click", () => {
        nomsDesSalons.set(t.salon, t.pseudo);
        recherche.hidden = true;
        champRecherche.value = "";
        cherche = "";
        void changerDeSalon(t.salon);
      });
      trouves.append(b);
    }
    if (cherche.length >= 2 && (atelier?.trouves.length ?? 0) === 0) {
      trouves.append(
        el("span", "wm-chat__dit", "Personne de ce nom parmi les joueurs validés."),
      );
    }
  };

  const peindreLesMessages = (): void => {
    if (tu) {
      liste.hidden = true;
      silence.hidden = false;
      silence.textContent = enAttente > 0
        ? `Le chat se tait pendant le sprint. ${enAttente} message${
          enAttente > 1 ? "s" : ""
        } t'attend${enAttente > 1 ? "ent" : ""}.`
        : "Le chat se tait pendant le sprint.";
      return;
    }
    liste.hidden = false;
    silence.hidden = true;
    const enBas = liste.scrollHeight - liste.scrollTop - liste.clientHeight < 40;
    liste.textContent = "";
    const lignes = ranger(mots);
    if (lignes.length === 0) {
      liste.append(
        el(
          "li",
          "wm-chat__vide",
          salon === "general"
            ? "Personne n'a encore rien dit aujourd'hui. Dis bonjour !"
            : "Votre conversation commence ici.",
        ),
      );
    }
    for (const l of lignes) {
      const li = el("li", `wm-chat__ligne wm-chat__ligne--${l.genre}`);
      if (l.genre === "mot") {
        if (!l.suite) {
          const qui = el("p", "wm-chat__qui");
          qui.append(
            el("span", "wm-chat__nom", l.mot.auteur === r.joueurId ? "Toi" : l.mot.pseudo),
            el("span", "wm-chat__heure", heure(l.mot.le)),
          );
          li.append(qui);
        } else li.dataset.wmSuite = "";
        li.append(el("p", "wm-chat__texte", l.mot.texte));
      } else if (l.genre === "lancement") {
        li.append(el("p", "wm-chat__annonce", l.mot.texte));
      } else {
        li.dataset.wmChatClassement = String(l.sprintId);
        li.append(el("p", "wm-chat__annonce", "Fin du sprint — le classement"));
        const ol = el("ol", "wm-chat__classement");
        l.resultats.forEach((x, i) => {
          const rang = el("li", "wm-chat__rang");
          rang.append(
            el("span", "wm-chat__place", String(i + 1)),
            el("span", "wm-chat__nom", x.auteur === r.joueurId ? "Toi" : x.pseudo),
            el("span", "wm-chat__compte", `${x.mots} mot${x.mots > 1 ? "s" : ""}`),
          );
          ol.append(rang);
        });
        li.append(ol);
      }
      liste.append(li);
    }
    if (enBas || marqueSilence === 0) liste.scrollTop = liste.scrollHeight;
    marqueSilence = 1;
  };

  //  UN SPRINT REJOINT AILLEURS (le volet du salon, sur le forum) se
  //  reprend ici : le chrono part sur les heures du serveur. Une fois
  //  par sprint et par page, pour qu'« Arrêter » reste arrêté.
  const repris = new Set<number>();
  const reprendreUnSprintRejoint = (): void => {
    const n = horloge();
    for (const s of atelier?.sprints ?? []) {
      const moi = s.sprinteurs.find((x) => x.joueurId === r.joueurId);
      if (moi === undefined || moi.mots !== null || repris.has(s.id)) continue;
      if (etatDuSprint(s, n) === "fini" || r.sprintEnCours() === s.id) continue;
      repris.add(s.id);
      if (r.sprintEnCours() === null) r.rejoindre({ id: s.id, debutLe: s.debut, finLe: s.fin });
    }
  };

  // ── les gestes ───────────────────────────────────────────────────

  const relire = async (): Promise<void> => {
    if (enCours) return;
    enCours = true;
    try {
      const brut = await rpc("l_atelier", { salon, apres: dernier, cherche });
      const lu = lireLAtelier(brut);
      if (lu === null) {
        const e = erreurDe(brut);
        dit.textContent = e === "absent"
          ? "Le chat arrivera avec la migration 0192."
          : e === "reseau"
          ? "Le chat ne répond pas — il réessaie tout seul."
          : "";
        return;
      }
      dit.textContent = "";
      atelier = lu;
      if (lu.salon !== salon) {
        salon = lu.salon;
        mots = [];
        dernier = 0;
      }
      const nouveaux = lu.mots.filter((m) => m.id > dernier);
      if (tu) enAttente += nouveaux.filter((m) => m.auteur !== r.joueurId).length;
      mots = fondre(mots, lu.mots, horloge());
      dernier = mots.reduce((a, m) => Math.max(a, m.id), dernier);
      reprendreUnSprintRejoint();
      peindreLesSprints();
      peindreLesSalons();
      peindreLesTrouves();
      peindreLesMessages();
    } finally {
      enCours = false;
    }
  };

  const changerDeSalon = async (cle: string): Promise<void> => {
    salon = cle;
    mots = [];
    dernier = 0;
    marqueSilence = 0;
    peindreLesSalons();
    peindreLesMessages();
    await relire();
    champ.focus();
  };

  forme.addEventListener("submit", (e) => {
    e.preventDefault();
    const texte = champ.value.trim();
    if (texte === "") return;
    envoyer.disabled = true;
    void (async () => {
      const rep = await rpc("dire_a_l_atelier", { salon, texte });
      envoyer.disabled = false;
      const err = erreurDe(rep);
      if (err !== null) {
        dit.textContent = ERREURS[err] ?? "Pas envoyé — réessaie dans un moment.";
        return;
      }
      champ.value = "";
      dit.textContent = "";
      await relire();
    })();
  });

  let attenteRecherche: ReturnType<typeof setTimeout> | undefined;
  champRecherche.addEventListener("input", () => {
    if (attenteRecherche !== undefined) clearTimeout(attenteRecherche);
    attenteRecherche = setTimeout(() => {
      cherche = champRecherche.value.trim();
      void relire();
    }, 300);
  });

  const rejoindre = async (s: SprintCommun): Promise<void> => {
    const rep = await rpc("rejoindre_le_sprint", { sprintId: s.id });
    const err = erreurDe(rep);
    if (err !== null) {
      dit.textContent = ERREURS[err] ?? "Pas rejoint — réessaie dans un moment.";
      return;
    }
    const o = rep as { id: number; debut: string; fin: string };
    r.rejoindre({ id: o.id, debutLe: Date.parse(o.debut), finLe: Date.parse(o.fin) });
    dit.textContent = `Tu as rejoint le sprint de ${s.pseudo}.`;
    await relire();
  };

  // ── la cadence ───────────────────────────────────────────────────

  setInterval(() => {
    if (visible()) void relire();
  }, r.cadence ?? 6000);
  //  LA PREMIÈRE LECTURE quand le chat devient visible : un observateur
  //  sur l'onglet, pas un appel au chargement du carnet.
  let vu = false;
  const regarder = () => {
    if (!vu && visible()) {
      vu = true;
      void relire();
    }
  };
  for (
    const cadre of [
      r.hote.closest("[data-wm-carnet-page]"),
      r.hote.closest("[data-wm-ecrire-volet]"),
    ]
  ) {
    if (cadre !== null) {
      new MutationObserver(regarder).observe(cadre, {
        attributes: true,
        attributeFilter: ["hidden"],
      });
    }
  }
  doc.addEventListener("visibilitychange", regarder);
  regarder();

  return {
    async lancer(minutes: number, dans: number): Promise<SprintRejoint | string> {
      const rep = await rpc("lancer_un_sprint", { minutes, dans });
      const err = erreurDe(rep);
      if (err !== null) {
        return err === "absent"
          ? "Les sprints communs arriveront avec la migration 0192."
          : ERREURS[err] ??
            "Le sprint commun n'a pas pu être lancé.";
      }
      const o = rep as { id: number; debut: string; fin: string };
      void relire();
      return { id: o.id, debutLe: Date.parse(o.debut), finLe: Date.parse(o.fin) };
    },
    async finir(sprintId: number, motsEcrits: number): Promise<boolean> {
      const rep = await rpc("finir_mon_sprint", { sprintId, mots: motsEcrits });
      void relire();
      return erreurDe(rep) === null;
    },
    taire(oui: boolean): void {
      if (tu === oui) return;
      tu = oui;
      if (!oui) enAttente = 0;
      r.hote.toggleAttribute("data-wm-chat-tu", oui);
      peindreLesMessages();
    },
    relire,
  };
}
