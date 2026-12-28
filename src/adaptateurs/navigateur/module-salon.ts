/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-salon.ts
//
//  COUVERT PAR : outils/accueil.mjs, section « le salon » — la bulle, le fil et ses réactions,
//  un salon, une conversation à deux, les tags, les réglages, les
//  sprints, et le silence en mode focus.
//
//  LE SALON (0195), SUR TOUTES LES PAGES DU FORUM.
//
//  Une bulle en bas à droite, qui s'allume pour un nouveau message, une
//  nouveauté de la vie de Rhode ou une annonce, et qui montre quelques
//  secondes ce qui vient d'arriver. Au clic, un volet : le fil (on y
//  réagit, on n'y écrit pas), les salons et les conversations à deux,
//  les sprints de l'atelier.
//
//  RIEN SANS LAISSEZ-PASSER : c'est le carnet qui dit qui parle. Une
//  personne qui ne s'y est jamais connectée ne voit pas de bulle.
//
//  RELU À INTERVALLES, jamais quand l'onglet est caché : toutes les 30 s
//  replié, toutes les 6 s ouvert sur un salon.
// ════════════════════════════════════════════════════════════════════

import type { ConfigSupabase } from "./registre.ts";
import { avecLeLaissez } from "./laissez-utilisable.ts";
import {
  aMontrer,
  cleDeVie,
  estUneSuite,
  fondreLesMessages,
  heureDuSalon,
  lireLeSalon,
  lireLesNouvelles,
  type Message,
  morceaux,
  type Nouvelle,
  type Personne,
  poserLeTag,
  reactionsPour,
  tagEnCours,
  tagsDuTexte,
  type VueDuSalon,
} from "../../navigateur/salon.ts";
import { type LigneDeVie, lignesDeVie, phraseDeVie } from "../../navigateur/vie.ts";
import {
  etatDuSprint,
  lireLAtelier,
  type SprintCommun,
  sprintsOuverts,
} from "../../navigateur/atelier-chat.ts";

export type ReglagesDuSalon = {
  readonly doc: Document;
  readonly acces: ConfigSupabase;
  readonly forumUserId: number;
  readonly maintenant?: () => number;
  /** Pour les essais : appeler une fonction de la base autrement. */
  readonly appeler?: (fonction: string, corps: Record<string, unknown>) => Promise<unknown>;
  readonly cadenceRepliee?: number;
  readonly cadenceOuverte?: number;
  readonly carnet?: string;
};

type Onglet = "fil" | "salons" | "sprints";

const ERREURS: Readonly<Record<string, string>> = {
  "trop-vite": "Doucement : vingt messages par minute au plus.",
  "texte": "Un message fait de 1 à 1 000 caractères.",
  "salon": "Ce salon n'existe plus.",
  "staff-seul": "Dans ce salon, seul le staff écrit.",
};

const cle = (compte: number) => `wm.salon.vu.${compte}`;

export async function poserLeSalon(r: ReglagesDuSalon): Promise<boolean> {
  const doc = r.doc;
  const horloge = r.maintenant ?? (() => Date.now());
  const appeler = r.appeler ??
    ((f: string, corps: Record<string, unknown>) =>
      avecLeLaissez(r.acces, f, { forumUserId: r.forumUserId, ...corps }));
  const carnet = r.carnet ?? "/h17-mon-carnet#ecrire";

  const lu = (v: () => string | null) => {
    try {
      return v();
    } catch {
      return null;
    }
  };
  let vuLe = lu(() => localStorage.getItem(cle(r.forumUserId))) ??
    new Date(horloge() - 86_400_000).toISOString();

  //  LA PREMIÈRE LECTURE DIT S'IL Y A UN SALON POUR CETTE PERSONNE.
  const premiere = lireLesNouvelles(await appeler("salon_nouvelles", { depuis: vuLe }));
  if (premiere === null) return false;
  if (doc.querySelector("[data-wm-salon]") !== null) return true;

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
  const bouton = (classe: string, texte: string, donnee?: [string, string]) => {
    const b = el("button", classe, texte);
    b.type = "button";
    if (donnee !== undefined) b.setAttribute(`data-wm-salon-${donnee[0]}`, donnee[1]);
    return b;
  };
  const icone = (d: string) => {
    const s = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("class", "wm-salon__icone");
    const p = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", d);
    s.append(p);
    return s;
  };

  // ── la charpente ─────────────────────────────────────────────────

  const racine = el("div", "wm-salon");
  racine.setAttribute("data-wm-salon", "");

  const pile = el("div", "wm-salon__pile");
  pile.setAttribute("aria-live", "polite");
  const bulle = bouton("wm-salon__bulle", "", ["ouvrir", ""]);
  bulle.append(icone("M4 5h16v11H9l-5 4z"), el("span", "", "Le salon"));
  const pastille = el("span", "wm-salon__pastille");
  pastille.hidden = true;
  bulle.append(pastille);

  const volet = el("aside", "wm-salon__volet");
  volet.setAttribute("aria-label", "Le salon");
  volet.hidden = true;
  const tete = el("div", "wm-salon__tete");
  const titre = el("h2", "wm-salon__titre", "Le salon");
  const cloche = bouton("wm-salon__rond", "", ["reglages", ""]);
  cloche.setAttribute("aria-label", "Notifications");
  cloche.setAttribute("aria-expanded", "false");
  cloche.append(icone("M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"));
  const fermer = bouton("wm-salon__rond", "", ["fermer", ""]);
  fermer.setAttribute("aria-label", "Replier le salon");
  fermer.append(icone("m9 6 6 6-6 6"));
  const actions = el("div", "wm-salon__actions");
  actions.append(cloche, fermer);
  tete.append(titre, actions);

  const onglets = el("div", "wm-salon__onglets");
  onglets.setAttribute("role", "tablist");
  onglets.setAttribute("aria-label", "Les volets du salon");
  const ongletDe = new Map<Onglet, HTMLButtonElement>();
  for (
    const [o, mot] of [["fil", "Le fil"], ["salons", "Les salons"], [
      "sprints",
      "Sprints",
    ]] as const
  ) {
    const b = bouton("wm-salon__onglet", mot, ["onglet", o]);
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(o === "fil"));
    ongletDe.set(o, b);
    onglets.append(b);
  }
  const compteSalons = el("span", "wm-salon__compte");
  compteSalons.hidden = true;
  ongletDe.get("salons")!.append(compteSalons);

  const reglages = el("section", "wm-salon__reglages");
  reglages.setAttribute("aria-label", "Me prévenir pour…");
  reglages.hidden = true;

  const corps = el("div", "wm-salon__corps");
  const fil = el("div", "wm-salon__fil");
  fil.setAttribute("data-wm-salon-fil", "");
  const salons = el("div", "wm-salon__salons");
  salons.hidden = true;
  const sprints = el("div", "wm-salon__sprints");
  sprints.hidden = true;
  corps.append(fil, salons, sprints);

  volet.append(tete, onglets, reglages, corps);
  racine.append(pile, bulle, volet);
  doc.body.append(racine);

  // ── l'état ───────────────────────────────────────────────────────

  let onglet: Onglet = "fil";
  let vue: VueDuSalon | null = null;
  let ou = "fil";
  let messages: Message[] = [];
  let dernierId = 0;
  let enAttente = premiere.nouvelles.length;
  let derniereLecture = premiere.maintenant || new Date(horloge()).toISOString();
  let repondA: Message | null = null;
  const connues = new Map<string, Personne>();
  let vieLues: readonly LigneDeVie[] = [];

  const tu = () => doc.documentElement.hasAttribute("data-wm-ecrire-focus");

  const direLaPastille = () => {
    pastille.hidden = enAttente === 0;
    pastille.textContent = enAttente > 9 ? "9+" : String(enAttente);
    bulle.setAttribute(
      "aria-label",
      enAttente === 0
        ? "Ouvrir le salon"
        : `Ouvrir le salon, ${enAttente} nouveauté${enAttente > 1 ? "s" : ""}`,
    );
  };
  direLaPastille();

  // ── les petites annonces de la bulle ─────────────────────────────

  const montrer = (n: Nouvelle) => {
    if (tu() || !volet.hidden) return;
    const carte = el("button", "wm-salon__toast");
    carte.type = "button";
    carte.setAttribute("data-wm-salon-toast", n.genre);
    const quoi = el(
      "span",
      "wm-salon__toast-quoi",
      n.genre === "mention" ? `${n.nom} · on te tague` : n.nom,
    );
    const dit = el("span", "wm-salon__toast-dit");
    if (n.genre === "vie") {
      const l = lignesDeVie({ lignes: [n.ligne] })[0];
      dit.textContent = l === undefined ? "" : `${l.pseudo} ${phraseDeVie(l).dit}`;
    } else {
      dit.append(el("strong", "", n.pseudo), ` ${n.texte}`);
    }
    carte.append(quoi, dit);
    carte.addEventListener("click", () => {
      carte.remove();
      void ouvrir(
        n.ou.startsWith("salon:") || n.ou.startsWith("deux:") ? "salons" : "fil",
        n.ou,
      );
    });
    pile.append(carte);
    while (pile.children.length > 3) pile.firstElementChild?.remove();
    setTimeout(() => carte.remove(), 7000);
  };

  // ── ouvrir, fermer ───────────────────────────────────────────────

  const marquerVu = () => {
    vuLe = derniereLecture;
    try {
      localStorage.setItem(cle(r.forumUserId), vuLe);
    } catch { /* un navigateur sans stockage : la pastille reviendra */ }
    enAttente = 0;
    direLaPastille();
  };

  const ouvrir = async (o: Onglet = onglet, place?: string) => {
    volet.hidden = false;
    bulle.setAttribute("aria-expanded", "true");
    pile.textContent = "";
    marquerVu();
    if (place !== undefined) {
      ou = place.startsWith("salon:") || place.startsWith("deux:") ? place : ou;
    }
    await changerDOnglet(o);
  };
  const replier = () => {
    volet.hidden = true;
    reglages.hidden = true;
    cloche.setAttribute("aria-expanded", "false");
    bulle.setAttribute("aria-expanded", "false");
    bulle.focus();
  };
  bulle.setAttribute("aria-expanded", "false");
  bulle.addEventListener("click", () => volet.hidden ? void ouvrir() : replier());
  fermer.addEventListener("click", replier);
  //  Échap replie le volet, où que soit le focus : un bouton repeint
  //  après un clic l'a perdu.
  doc.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !volet.hidden) replier();
  });

  const changerDOnglet = async (o: Onglet) => {
    onglet = o;
    for (const [k, b] of ongletDe) b.setAttribute("aria-selected", String(k === o));
    fil.hidden = o !== "fil";
    salons.hidden = o !== "salons";
    sprints.hidden = o !== "sprints";
    if (o === "salons" && !ou.startsWith("salon:") && !ou.startsWith("deux:")) {
      ou = vue?.salons[0] === undefined ? "fil" : `salon:${vue.salons[0].id}`;
    }
    await relire(true);
  };
  for (const [o, b] of ongletDe) b.addEventListener("click", () => void changerDOnglet(o));

  // ── lire ─────────────────────────────────────────────────────────

  let enCours = false;
  const relire = async (toutLeSalon = false) => {
    if (enCours) return;
    enCours = true;
    try {
      const place = onglet === "salons" ? ou : "fil";
      const avant = toutLeSalon ? 0 : dernierId;
      const [brut, vieBrute] = await Promise.all([
        appeler("le_salon", { ou: place, apres: avant }),
        onglet === "fil" ? appeler("vie_de_rhode", { heures: 72 }) : Promise.resolve(undefined),
      ]);
      const lue = lireLeSalon(brut);
      if (lue === null) return;
      if (lue.ou !== place && onglet === "salons") ou = lue.ou;
      if (toutLeSalon || lue.ou !== vue?.ou) messages = [];
      vue = lue;
      messages = fondreLesMessages(messages, lue.messages, horloge());
      dernierId = messages.reduce((a, m) => Math.max(a, m.id), 0);
      for (const m of messages) {
        connues.set(m.auteur, { id: m.auteur, pseudo: m.pseudo, avatar: m.avatar });
      }
      for (const d of lue.deux) {
        connues.set(d.avec, { id: d.avec, pseudo: d.pseudo, avatar: d.avatar });
      }
      for (const t of lue.trouves) connues.set(t.id, t);
      if (vieBrute !== undefined) vieLues = lignesDeVie(vieBrute);
      const nonLus = lue.salons.reduce((a, s) => a + s.nonLus, 0) +
        lue.deux.reduce((a, d) => a + d.nonLus, 0);
      compteSalons.hidden = nonLus === 0;
      compteSalons.textContent = String(nonLus);
      peindre();
      if (
        onglet === "salons" && !volet.hidden && !doc.hidden &&
        (ou.startsWith("salon:") || ou.startsWith("deux:"))
      ) {
        void appeler("salon_vu", { ou });
      }
      if (onglet === "sprints") await lireLesSprints();
    } finally {
      enCours = false;
    }
  };

  // ── peindre ──────────────────────────────────────────────────────

  const peindre = () => {
    if (vue === null) return;
    if (onglet === "fil") peindreLeFil(vue);
    if (onglet === "salons") peindreLesSalons(vue);
    peindreLesReglages(vue);
  };

  const reagir = (cible: string, mot: string) => async () => {
    await appeler("salon_reagir", { cible, mot });
    await relire();
  };

  const boutonsDeReaction = (
    cible: string,
    propose: readonly { mot: string; dit: string }[],
  ) => {
    const rangee = el("div", "wm-salon__reactions");
    const comptes = vue?.reactions[cible] ?? {};
    for (const p of propose) {
      const c = comptes[p.mot];
      const b = bouton("wm-salon__reaction", c === undefined ? p.dit : `${p.dit} · ${c.n}`, [
        "reagir",
        p.mot,
      ]);
      b.setAttribute("aria-pressed", String(c?.moi === true));
      b.addEventListener("click", reagir(cible, p.mot));
      rangee.append(b);
    }
    return rangee;
  };

  const peindreLeFil = (v: VueDuSalon) => {
    fil.textContent = "";
    for (const a of v.annonces) {
      const art = el("article", "wm-salon__annonce");
      art.setAttribute("data-wm-salon-annonce", String(a.id));
      art.append(
        el("p", "wm-salon__surtitre", "Annonce du staff"),
        el("p", "wm-salon__annonce-texte", a.texte),
        el("p", "wm-salon__annonce-qui", `${a.pseudo} · ${heureDuSalon(a.le)}`),
        boutonsDeReaction(`annonce:${a.id}`, [{ mot: "bravo", dit: "Merci" }]),
      );
      fil.append(art);
    }
    fil.append(
      el(
        "p",
        "wm-salon__surtitre wm-salon__surtitre--vie",
        "La vie de Rhode · on réagit, on n'écrit pas ici",
      ),
    );
    if (vieLues.length === 0) {
      fil.append(el("p", "wm-salon__vide", "Rien de neuf ces trois derniers jours."));
    }
    for (const l of vieLues.slice(0, 30)) {
      const art = el("article", "wm-salon__vie");
      art.setAttribute("data-wm-salon-vie", l.quoi);
      const phrase = phraseDeVie(l);
      const p = el("p", "wm-salon__vie-dit");
      p.append(el("strong", "", l.pseudo), ` ${phrase.dit} `);
      if (phrase.lien !== null) {
        const a = el("a", "", phrase.lien.mot);
        a.href = phrase.lien.adresse;
        p.append(a);
      }
      art.append(p, boutonsDeReaction(cleDeVie(l), reactionsPour(l.quoi)));
      fil.append(art);
    }
  };

  //  CE QUI NE SE REPEINT PAS : la recherche « À deux… » et la zone
  //  d'écriture. Le volet relit toutes les six secondes ; repeindre le
  //  champ effacerait ce qu'on est en train de taper. La zone d'écriture
  //  ne se refait qu'en changeant de salon.
  const recherche = el("div", "wm-salon__recherche");
  recherche.hidden = true;
  const champCherche = el("input", "wm-salon__champ");
  champCherche.type = "search";
  champCherche.placeholder = "Le pseudo d'un personnage";
  champCherche.setAttribute("aria-label", "Écrire à quelqu'un");
  champCherche.setAttribute("data-wm-salon-cherche", "");
  const trouves = el("div", "wm-salon__trouves");
  recherche.append(champCherche, trouves);
  let attenteCherche: ReturnType<typeof setTimeout> | undefined;
  champCherche.addEventListener("input", () => {
    clearTimeout(attenteCherche);
    attenteCherche = setTimeout(async () => {
      const lue = lireLeSalon(
        await appeler("le_salon", { ou: "fil", cherche: champCherche.value.trim() }),
      );
      trouves.textContent = "";
      for (const t of lue?.trouves ?? []) {
        const b = bouton("wm-salon__puce", t.pseudo, ["trouve", t.id]);
        b.addEventListener("click", () => {
          connues.set(t.id, t);
          ou = `deux:${t.id}`;
          recherche.hidden = true;
          champCherche.value = "";
          trouves.textContent = "";
          void relire(true);
        });
        trouves.append(b);
      }
    }, 300);
  });

  let zone: { ou: string; forme: HTMLFormElement; ruban: HTMLElement } | null = null;

  const majRuban = () => {
    if (zone === null) return;
    zone.ruban.hidden = repondA === null;
    zone.ruban.firstChild!.textContent = repondA === null
      ? ""
      : `En réponse à ${repondA.pseudo}`;
  };

  const zoneDEcriture = (v: VueDuSalon): HTMLFormElement => {
    if (zone !== null && zone.ou === ou) return zone.forme;
    const salon = v.salons.find((s) => ou === `salon:${s.id}`);
    const avec = ou.startsWith("deux:") ? connues.get(ou.slice(5)) : undefined;
    const forme = el("form", "wm-salon__forme");
    forme.setAttribute("data-wm-salon-forme", "");
    const peutEcrire = !(salon?.staffSeul === true && !v.moi.staff);
    const ruban = el("p", "wm-salon__ruban");
    ruban.append(el("span"));
    const annuler = bouton("wm-salon__annuler", "Annuler", ["annuler", ""]);
    annuler.addEventListener("click", () => {
      repondA = null;
      majRuban();
    });
    ruban.append(annuler);
    ruban.hidden = true;
    const etiquette = el(
      "label",
      "wm-salon__etiquette",
      `Écrire ${
        salon !== undefined ? "dans " + salon.nom : avec !== undefined ? "à " + avec.pseudo : ""
      }` +
        ` · signé ${v.moi.pseudo} · effacé dans 30 jours`,
    );
    etiquette.htmlFor = "wm-salon-champ";
    const rangee = el("div", "wm-salon__rangee");
    const champ = el("input", "wm-salon__champ");
    champ.id = "wm-salon-champ";
    champ.maxLength = 1000;
    champ.autocomplete = "off";
    champ.placeholder = peutEcrire
      ? "Colle un sujet, tague avec @…"
      : "Seul le staff écrit ici.";
    champ.disabled = !peutEcrire;
    champ.setAttribute("data-wm-salon-champ", "");
    const envoyer = el("button", "wm-salon__envoyer", "Envoyer");
    envoyer.type = "submit";
    envoyer.disabled = !peutEcrire;
    envoyer.setAttribute("data-wm-salon-envoyer", "");
    const propositions = el("div", "wm-salon__propositions");
    propositions.setAttribute("role", "listbox");
    propositions.setAttribute("aria-label", "Taguer quelqu'un");
    propositions.hidden = true;
    rangee.append(champ, envoyer);
    const dit = el("p", "wm-salon__dit");
    dit.setAttribute("role", "status");
    forme.append(propositions, ruban, etiquette, rangee, dit);

    let attenteTag: ReturnType<typeof setTimeout> | undefined;
    champ.addEventListener("input", () => {
      const t = tagEnCours(champ.value, champ.selectionStart ?? champ.value.length);
      if (t === null) {
        propositions.hidden = true;
        return;
      }
      clearTimeout(attenteTag);
      attenteTag = setTimeout(async () => {
        const lue = lireLeSalon(await appeler("le_salon", { ou: "fil", cherche: t.mot }));
        propositions.textContent = "";
        const gens = [...(lue?.trouves ?? [])];
        if ("staff".startsWith(t.mot.toLowerCase())) {
          gens.push({ id: "staff", pseudo: "staff", avatar: null });
        }
        for (const g of gens.slice(0, 6)) {
          if (g.id !== "staff") connues.set(g.id, g);
          const o = bouton(
            "wm-salon__proposition",
            g.id === "staff" ? "@staff · tout le staff" : g.pseudo,
            ["tag", g.id],
          );
          o.setAttribute("role", "option");
          o.addEventListener("click", () => {
            const pose = poserLeTag(
              champ.value,
              champ.selectionStart ?? champ.value.length,
              g.pseudo,
            );
            if (pose !== null) {
              champ.value = pose.valeur;
              champ.setSelectionRange(pose.curseur, pose.curseur);
            }
            propositions.hidden = true;
            champ.focus();
          });
          propositions.append(o);
        }
        propositions.hidden = gens.length === 0;
      }, 200);
    });

    forme.addEventListener("submit", (e) => {
      e.preventDefault();
      const texteEnvoye = champ.value.trim();
      if (texteEnvoye === "" || !peutEcrire) return;
      envoyer.disabled = true;
      const tagues = tagsDuTexte(texteEnvoye, [...connues.values()]);
      void (async () => {
        const rep = await appeler("salon_dire", {
          ou,
          texte: texteEnvoye,
          repondA: repondA?.id ?? null,
          mentions: tagues,
          tagueLeStaff: /(^|\s)@staff\b/i.test(texteEnvoye),
        });
        envoyer.disabled = false;
        const erreur = (rep as { erreur?: unknown } | undefined)?.erreur;
        if (rep === undefined || typeof erreur === "string") {
          dit.textContent = ERREURS[String(erreur)] ?? "Pas envoyé, réessaie dans un moment.";
          return;
        }
        champ.value = "";
        dit.textContent = "";
        repondA = null;
        majRuban();
        await relire();
        champ.focus();
      })();
    });
    zone = { ou, forme, ruban };
    return forme;
  };

  const peindreLesSalons = (v: VueDuSalon) => {
    const ancienne = salons.querySelector<HTMLElement>("[data-wm-salon-messages]");
    const enBas = ancienne === null ||
      ancienne.scrollHeight - ancienne.scrollTop - ancienne.clientHeight < 40;
    salons.textContent = "";
    const choix = el("div", "wm-salon__choix");
    choix.setAttribute("role", "tablist");
    choix.setAttribute("aria-label", "Les salons");
    const aller = (place: string) => () => {
      ou = place;
      repondA = null;
      void relire(true);
    };
    for (const s of v.salons) {
      const b = bouton("wm-salon__puce", s.nom, ["salon", String(s.id)]);
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(ou === `salon:${s.id}`));
      if (s.nonLus > 0 && ou !== `salon:${s.id}`) {
        b.append(el("span", "wm-salon__compte", String(s.nonLus)));
      }
      b.addEventListener("click", aller(`salon:${s.id}`));
      choix.append(b);
    }
    for (const d of v.deux) {
      const b = bouton("wm-salon__puce wm-salon__puce--deux", d.pseudo, ["deux", d.avec]);
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(ou === `deux:${d.avec}`));
      if (d.nonLus > 0 && ou !== `deux:${d.avec}`) {
        b.append(el("span", "wm-salon__compte", String(d.nonLus)));
      }
      b.addEventListener("click", aller(`deux:${d.avec}`));
      choix.append(b);
    }
    const aDeux = bouton("wm-salon__puce wm-salon__puce--plus", "À deux…", ["a-deux", ""]);
    aDeux.setAttribute("aria-expanded", String(!recherche.hidden));
    aDeux.addEventListener("click", () => {
      recherche.hidden = !recherche.hidden;
      aDeux.setAttribute("aria-expanded", String(!recherche.hidden));
      if (!recherche.hidden) champCherche.focus();
    });
    choix.append(aDeux);
    salons.append(choix, recherche);

    const salon = v.salons.find((s) => ou === `salon:${s.id}`);
    const avec = ou.startsWith("deux:") ? connues.get(ou.slice(5)) : undefined;
    const ligne = el("p", "wm-salon__description");
    ligne.append(
      el("span", "", salon?.description ?? (avec !== undefined ? "Rien que vous deux." : "")),
      el("span", "wm-salon__efface", "Effacés après 30 jours"),
    );
    salons.append(ligne);

    const liste = el("ol", "wm-salon__messages");
    liste.setAttribute("role", "log");
    liste.setAttribute("aria-label", "Les messages");
    liste.setAttribute("data-wm-salon-messages", "");
    const pseudos = [v.moi.pseudo, ...[...connues.values()].map((p) => p.pseudo)];
    if (messages.length === 0) {
      liste.append(el("li", "wm-salon__vide", "Personne n'a encore écrit ici."));
    }
    messages.forEach((m, i) => {
      const li = el("li", "wm-salon__message");
      li.setAttribute("data-wm-salon-message", String(m.id));
      if (m.mentions.includes(v.moi.id)) li.setAttribute("data-wm-salon-me-tague", "");
      if (m.repondA !== null) {
        const parent = messages.find((x) => x.id === m.repondA);
        if (parent !== undefined) {
          li.append(
            el("p", "wm-salon__cite", `↳ ${parent.pseudo} : ${parent.texte.slice(0, 80)}`),
          );
        }
      }
      if (!estUneSuite(messages[i - 1], m)) {
        const qui = el("p", "wm-salon__qui");
        qui.append(
          el("span", "wm-salon__nom", m.auteur === v.moi.id ? "Toi" : m.pseudo),
          el("span", "wm-salon__heure", heureDuSalon(m.le)),
        );
        li.append(qui);
      }
      const p = el("p", "wm-salon__texte");
      for (const morceau of morceaux(m.texte, pseudos, v.moi.pseudo)) {
        if (morceau.genre === "texte") p.append(morceau.texte);
        else if (morceau.genre === "tag") {
          p.append(
            el(
              "span",
              morceau.moi ? "wm-salon__tag wm-salon__tag--moi" : "wm-salon__tag",
              morceau.texte,
            ),
          );
        } else {
          const a = el("a", "", morceau.texte);
          a.href = morceau.adresse;
          p.append(a);
        }
      }
      const rep = bouton("wm-salon__repondre", "Répondre", ["repondre", String(m.id)]);
      rep.addEventListener("click", () => {
        repondA = m;
        majRuban();
        doc.querySelector<HTMLInputElement>("[data-wm-salon-champ]")?.focus();
      });
      li.append(p, rep);
      liste.append(li);
    });
    salons.append(liste, zoneDEcriture(v));
    if (enBas) liste.scrollTop = liste.scrollHeight;
    else if (ancienne !== null) liste.scrollTop = ancienne.scrollTop;
    majRuban();
  };

  // ── les réglages ─────────────────────────────────────────────────

  const peindreLesReglages = (v: VueDuSalon) => {
    reglages.textContent = "";
    reglages.append(el("h3", "wm-salon__reglages-titre", "Me prévenir pour…"));
    const coupes = new Set(v.reglages.salonsCoupes);
    const enregistrer = async (
      nouveau: { vie?: boolean; annonces?: boolean; coupes?: number[] },
    ) => {
      await appeler("salon_regler", {
        vie: nouveau.vie ?? v.reglages.vie,
        annonces: nouveau.annonces ?? v.reglages.annonces,
        salonsCoupes: nouveau.coupes ?? [...coupes],
      });
      await relire();
    };
    const caseA = (
      mot: string,
      coche: boolean,
      quoi: string,
      change: (oui: boolean) => void,
      petite = false,
    ) => {
      const l = el(
        "label",
        petite ? "wm-salon__case wm-salon__case--petite" : "wm-salon__case",
        mot,
      );
      const c = el("input");
      c.type = "checkbox";
      c.checked = coche;
      c.setAttribute("data-wm-salon-regle", quoi);
      c.addEventListener("change", () => change(c.checked));
      l.append(c);
      reglages.append(l);
    };
    caseA("La vie de Rhode", v.reglages.vie, "vie", (oui) => void enregistrer({ vie: oui }));
    caseA(
      "Les annonces du staff",
      v.reglages.annonces,
      "annonces",
      (oui) => void enregistrer({ annonces: oui }),
    );
    caseA(
      "Tous les salons",
      v.salons.every((s) => !coupes.has(s.id)),
      "tous",
      (oui) => void enregistrer({ coupes: oui ? [] : v.salons.map((s) => s.id) }),
    );
    for (const s of v.salons) {
      caseA(s.nom, !coupes.has(s.id), `salon:${s.id}`, (oui) => {
        const n = new Set(coupes);
        if (oui) n.delete(s.id);
        else n.add(s.id);
        void enregistrer({ coupes: [...n] });
      }, true);
    }
    reglages.append(
      el("p", "wm-salon__note", "Quand quelqu'un te tague, tu es toujours prévenu·e."),
    );
  };
  cloche.addEventListener("click", () => {
    reglages.hidden = !reglages.hidden;
    cloche.setAttribute("aria-expanded", String(!reglages.hidden));
  });
  //  Un clic ailleurs dans le volet referme les réglages.
  volet.addEventListener("pointerdown", (e) => {
    const cible = e.target as Node;
    if (!reglages.hidden && !reglages.contains(cible) && !cloche.contains(cible)) {
      reglages.hidden = true;
      cloche.setAttribute("aria-expanded", "false");
    }
  });

  // ── les sprints ──────────────────────────────────────────────────

  const lireLesSprints = async () => {
    if (vue === null) return;
    const atelier = lireLAtelier(await appeler("l_atelier", { joueurId: vue.moi.id }));
    sprints.textContent = "";
    const ouverts = sprintsOuverts(atelier?.sprints ?? [], horloge());
    if (ouverts.length === 0) {
      sprints.append(el("p", "wm-salon__vide", "Aucun sprint en cours."));
    }
    for (const s of ouverts) sprints.append(carteDeSprint(s, vue.moi.id));
    const lancer = el("a", "wm-salon__lien-carnet", "Lancer un sprint dans le carnet");
    lancer.href = carnet;
    sprints.append(lancer);
  };
  const carteDeSprint = (s: SprintCommun, moi: string) => {
    const n = horloge();
    const etat = etatDuSprint(s, n);
    const reste = Math.max(1, Math.ceil(((etat === "a-venir" ? s.debut : s.fin) - n) / 60_000));
    const carte = el("section", "wm-salon__sprint");
    carte.setAttribute("data-wm-salon-sprint", String(s.id));
    const mots = el("p", "wm-salon__sprint-dit");
    mots.append(
      el("strong", "", `Sprint de ${s.pseudo} · ${s.minutes} min`),
      el("br"),
      `${
        etat === "a-venir" ? `départ dans ${reste} min` : `encore ${reste} min`
      } · ${s.sprinteurs.length} dedans`,
    );
    carte.append(mots);
    if (s.sprinteurs.some((x) => x.joueurId === moi)) {
      const a = el("a", "wm-salon__sprint-bouton", "Écrire");
      a.href = carnet;
      carte.append(a);
    } else {
      const b = bouton("wm-salon__sprint-bouton", "Rejoindre", ["rejoindre", String(s.id)]);
      b.addEventListener("click", async () => {
        await appeler("rejoindre_le_sprint", { joueurId: moi, sprintId: s.id });
        await lireLesSprints();
      });
      carte.append(b);
    }
    return carte;
  };

  // ── la cadence ───────────────────────────────────────────────────

  const guetter = async () => {
    if (doc.hidden) return;
    const n = lireLesNouvelles(await appeler("salon_nouvelles", { depuis: derniereLecture }));
    if (n === null) return;
    if (n.nouvelles.length > 0) {
      for (const x of aMontrer(n.nouvelles)) montrer(x);
      if (volet.hidden) enAttente += n.nouvelles.length;
      direLaPastille();
    }
    if (n.maintenant !== "") derniereLecture = n.maintenant;
  };
  setInterval(() => {
    if (volet.hidden) void guetter();
  }, r.cadenceRepliee ?? 30_000);
  setInterval(() => {
    if (!volet.hidden && !doc.hidden) {
      void relire();
      void guetter();
    }
  }, r.cadenceOuverte ?? 6_000);

  //  EN FOCUS, LA BULLE DISPARAÎT : l'atelier pose l'attribut sur <html>.
  new MutationObserver(() => {
    racine.toggleAttribute("data-wm-salon-tu", tu());
    if (tu()) pile.textContent = "";
  }).observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ["data-wm-ecrire-focus"],
  });

  return true;
}
