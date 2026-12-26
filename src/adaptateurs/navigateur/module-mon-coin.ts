/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-mon-coin.ts
//
//  COUVERT PAR : outils/accueil.mjs (le bouton qui suit, la note qui
//  s'enregistre, le conflit) et outils/carnet.mjs (le bloc du
//  Dashboard, l'ajout et la correction d'un favori).
//
//  DEUX ENDROITS depuis le 25 décembre 2026 : la colonne d'outils, sur
//  toutes les pages, et le Dashboard du carnet. La bande de l'accueil est
//  partie — « sur le côté ça suffit ».
//
//  Les vues lisent un même `Coin` et se repeignent quand il change : deux
//  copies d'une note se contrediraient à la première lettre.
//
//  ── LA NOTE NE SE PERD PAS, ET N'ÉCRASE RIEN ────────────────────────
//
//  Elle part toute seule une seconde après la dernière frappe, et tout
//  de suite quand on quitte la page. Si elle a changé ailleurs entre
//  temps — un autre onglet, le téléphone —, la base refuse, et c'est la
//  personne qui choisit laquelle garder.
// ════════════════════════════════════════════════════════════════════

import {
  adressePropre,
  type Favori,
  FAVORIS_MAX,
  lireMonCoin,
  type MonCoin,
  nomDeLaPage,
  nomPropre,
  NOTE_MAX,
  provenance,
  resumeDuCoin,
} from "../../navigateur/mon-coin.ts";
import { croix, plus } from "./coin-outils.ts";
import { estOuvert, retenirLePli } from "./plis.ts";

/** Les quatre appels, chacun `undefined` à la moindre difficulté. */
export type PorteDuCoin = {
  lire(): Promise<unknown>;
  noter(corps: string, version: number): Promise<unknown>;
  garder(f: { nom: string; adresse: string; id?: string }): Promise<unknown>;
  retirer(id: string): Promise<unknown>;
};

export type EtatDeLaNote = "garde" | "attend" | "part" | "rate" | "conflit";

const ATTENTE = 1000;

export class Coin {
  contenu: MonCoin;
  etat: EtatDeLaNote = "garde";
  /** Le texte de l'autre onglet, pendant un conflit. */
  autre: string | null = null;
  readonly #porte: PorteDuCoin;
  readonly #vues = new Set<(source: unknown) => void>();
  #minuteur: ReturnType<typeof setTimeout> | undefined;
  #enCours = false;

  constructor(contenu: MonCoin, porte: PorteDuCoin) {
    this.contenu = contenu;
    this.#porte = porte;
  }

  suivre(vue: (source: unknown) => void): void {
    this.#vues.add(vue);
  }

  #dire(source: unknown = null): void {
    for (const v of this.#vues) v(source);
  }

  ecrire(note: string, source: unknown): void {
    this.contenu = { ...this.contenu, note };
    if (this.etat !== "conflit") {
      this.etat = "attend";
      clearTimeout(this.#minuteur);
      this.#minuteur = setTimeout(() => void this.envoyer(), ATTENTE);
    }
    this.#dire(source);
  }

  async envoyer(): Promise<void> {
    clearTimeout(this.#minuteur);
    if (this.#enCours || this.etat === "garde" || this.etat === "conflit") return;
    this.#enCours = true;
    const parti = this.contenu.note;
    this.etat = "part";
    this.#dire();
    const r = await this.#porte.noter(parti, this.contenu.version) as
      | { garde?: unknown; version?: unknown; note?: unknown }
      | null
      | undefined;
    this.#enCours = false;
    if (r === null || typeof r !== "object" || typeof r.version !== "number") {
      this.etat = "rate";
    } else if (r.garde === true) {
      this.contenu = { ...this.contenu, version: r.version };
      //  ON A CONTINUÉ D'ÉCRIRE PENDANT L'ENVOI : ce qui est parti n'est
      //  plus ce qui est à l'écran, donc on repart.
      if (this.contenu.note === parti) this.etat = "garde";
      else {
        this.etat = "attend";
        this.#minuteur = setTimeout(() => void this.envoyer(), ATTENTE);
      }
    } else {
      this.contenu = { ...this.contenu, version: r.version };
      this.autre = typeof r.note === "string" ? r.note : "";
      this.etat = "conflit";
    }
    this.#dire();
  }

  /** Fin d'un conflit : la mienne, ou l'autre. */
  async trancher(laMienne: boolean): Promise<void> {
    if (!laMienne) this.contenu = { ...this.contenu, note: this.autre ?? "" };
    this.autre = null;
    this.etat = laMienne ? "attend" : "garde";
    this.#dire();
    if (laMienne) await this.envoyer();
  }

  /** Relit en revenant sur l'onglet — sauf si quelque chose attend de
   *  partir : on n'écrase pas ce que la personne vient d'écrire. */
  async relire(): Promise<void> {
    if (this.etat !== "garde") return;
    const neuf = lireMonCoin(await this.#porte.lire());
    if (neuf === null || this.etat !== "garde") return;
    this.contenu = neuf;
    this.#dire();
  }

  async garder(f: { nom: string; adresse: string; id?: string }): Promise<boolean> {
    return this.#favoris(await this.#porte.garder(f));
  }

  async retirer(id: string): Promise<boolean> {
    return this.#favoris(await this.#porte.retirer(id));
  }

  /** Les favoris viennent de la réponse ; la note, elle, reste celle de
   *  l'écran. */
  #favoris(brut: unknown): boolean {
    const neuf = lireMonCoin(brut);
    if (neuf === null) return false;
    this.contenu = { ...this.contenu, favoris: neuf.favoris };
    this.#dire();
    return true;
  }
}

// ── les morceaux communs ────────────────────────────────────────────

let numero = 0;

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  balise: K,
  classe: string,
  texte?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function bouton(
  doc: Document,
  classe: string,
  mot: string,
  clic: () => void,
): HTMLButtonElement {
  const b = el(doc, "button", classe, mot);
  b.type = "button";
  b.addEventListener("click", clic);
  return b;
}

const MOTS_DE_L_ETAT: Readonly<Record<EtatDeLaNote, string>> = {
  garde: "Enregistré tout seul",
  attend: "Tu écris…",
  part: "Enregistrement…",
  rate: "Pas enregistré. Copie ta note avant de quitter la page.",
  conflit: "",
};

/** La zone de note, avec son état et le choix d'un conflit. */
function blocDeNote(doc: Document, coin: Coin): HTMLElement {
  const id = `wm-moncoin-note-${++numero}`;
  const bloc = el(doc, "div", "wm-moncoin__note");
  const tete = el(doc, "div", "wm-moncoin__note-tete");
  const titre = el(doc, "label", "wm-moncoin__sous-titre", "Mes notes");
  titre.htmlFor = id;
  const etat = el(doc, "span", "wm-moncoin__etat");
  etat.setAttribute("role", "status");
  tete.append(titre, etat);
  const champ = el(doc, "textarea", "wm-moncoin__champ");
  champ.id = id;
  champ.maxLength = NOTE_MAX;
  champ.addEventListener("input", () => coin.ecrire(champ.value, champ));
  champ.addEventListener("blur", () => void coin.envoyer());
  const conflit = el(doc, "div", "wm-moncoin__conflit");
  bloc.append(tete, conflit, champ);

  let conflitPeint: string | null = null;
  const peindre = (source: unknown): void => {
    if (source !== champ && champ.value !== coin.contenu.note) champ.value = coin.contenu.note;
    etat.textContent = MOTS_DE_L_ETAT[coin.etat];
    etat.classList.toggle("wm-moncoin__etat--rate", coin.etat === "rate");
    conflit.hidden = coin.etat !== "conflit";
    if (conflit.hidden) {
      conflitPeint = null;
      return;
    }
    if (conflitPeint === coin.autre) return;
    conflitPeint = coin.autre;
    const extrait = (coin.autre ?? "").trim();
    conflit.replaceChildren(
      el(
        doc,
        "p",
        "wm-moncoin__dit",
        "Ta note a changé sur un autre appareil ou un autre onglet. L'autre version :",
      ),
      el(doc, "p", "wm-moncoin__autre", extrait === "" ? "(vide)" : extrait),
      bouton(doc, "wm-moncoin__bouton", "Garder la mienne", () => void coin.trancher(true)),
      bouton(doc, "wm-moncoin__bouton", "Prendre l'autre", () => void coin.trancher(false)),
    );
  };
  coin.suivre(peindre);
  peindre(null);
  return bloc;
}

/** Le formulaire d'un favori : nom, adresse. Sert à ajouter et à
 *  modifier. */
function formulaire(
  doc: Document,
  coin: Coin,
  origine: string,
  depart: Favori | null,
  fini: () => void,
): HTMLFormElement {
  const f = el(doc, "form", "wm-moncoin__forme");
  f.noValidate = true;
  const champ = (mot: string, valeur: string, aide: string) => {
    const l = el(doc, "label", "wm-moncoin__saisie", mot);
    const i = el(doc, "input", "wm-moncoin__entree");
    i.type = "text";
    i.value = valeur;
    i.placeholder = aide;
    l.append(i);
    f.append(l);
    return i;
  };
  const nom = champ("Nom", depart?.nom ?? "", "Mon RP avec…");
  nom.maxLength = 80;
  const adresse = champ("Adresse", depart?.adresse ?? "", "https://…");
  adresse.inputMode = "url";
  adresse.spellcheck = false;
  const souci = el(doc, "p", "wm-moncoin__souci");
  souci.setAttribute("role", "alert");
  const garder = el(doc, "button", "wm-moncoin__bouton wm-moncoin__bouton--plein", "Garder");
  garder.type = "submit";
  f.append(garder, bouton(doc, "wm-moncoin__bouton", "Annuler", fini), souci);
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const n = nomPropre(nom.value);
    const a = adressePropre(adresse.value, origine);
    if (n === "" || a === null) {
      souci.textContent = n === ""
        ? "Donne-lui un nom."
        : "Cette adresse n'a pas l'air complète. Colle-la depuis la barre du navigateur.";
      (n === "" ? nom : adresse).focus();
      return;
    }
    garder.disabled = true;
    void coin.garder({ nom: n, adresse: a, ...(depart === null ? {} : { id: depart.id }) })
      .then((ok) => {
        garder.disabled = false;
        if (ok) fini();
        else {souci.textContent =
            "Le favori n'a pas pu être gardé. Il existe peut-être déjà ; sinon, recharge la page.";}
      });
  });
  return f;
}

function lienDuFavori(doc: Document, f: Favori, classe: string): HTMLAnchorElement {
  const a = el(doc, "a", classe, f.nom);
  a.href = f.adresse;
  //  UN SITE D'AILLEURS S'OUVRE À CÔTÉ, sans savoir d'où l'on vient.
  if (!f.adresse.startsWith("/")) {
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  return a;
}

/** La liste, une ligne par favori, avec ses gestes. Dans le carnet, des
 *  mots ; dans le panneau qui suit, plus étroit, l'origine du favori sous
 *  son nom et une croix. */
function listeDeFavoris(
  doc: Document,
  coin: Coin,
  origine: string,
  modifiable: boolean,
): HTMLElement {
  const liste = el(doc, "ul", "wm-moncoin__liste");
  let ouvert: string | null = null;
  let peints: readonly Favori[] | null = null;
  const peindre = (force: boolean): void => {
    if (!force && peints === coin.contenu.favoris) return;
    peints = coin.contenu.favoris;
    liste.replaceChildren(...peints.map((f) => {
      const li = el(doc, "li", "wm-moncoin__un");
      if (ouvert === f.id) {
        li.append(formulaire(doc, coin, origine, f, () => {
          ouvert = null;
          peindre(true);
        }));
        return li;
      }
      const lien = lienDuFavori(doc, f, "wm-moncoin__lien");
      li.append(lien);
      if (modifiable) {
        const m = bouton(doc, "wm-moncoin__petit", "Modifier", () => {
          ouvert = f.id;
          peindre(true);
          liste.querySelector("input")?.focus();
        });
        m.setAttribute("aria-label", `Modifier ${f.nom}`);
        li.append(m);
      } else {
        lien.replaceChildren(
          el(doc, "span", "wm-suit__nom", f.nom),
          " ",
          el(doc, "span", "wm-suit__ou", provenance(f.adresse)),
        );
      }
      const r = bouton(doc, "wm-moncoin__petit", "Retirer", () => {
        r.disabled = true;
        void coin.retirer(f.id).then((ok) => {
          if (!ok) r.disabled = false;
        });
      });
      r.setAttribute("aria-label", `Retirer ${f.nom}`);
      if (!modifiable) {
        r.className = "wm-suit__croix";
        r.title = "Retirer";
        r.replaceChildren(croix(doc));
      }
      li.append(r);
      return li;
    }));
    if (peints.length === 0) {
      liste.append(el(doc, "li", "wm-moncoin__dit", "Aucun favori pour l'instant."));
    }
  };
  coin.suivre(() => peindre(false));
  peindre(true);
  return liste;
}

/** « Ajouter un favori », qui s'ouvre en formulaire. */
function ajout(doc: Document, coin: Coin, origine: string): HTMLElement {
  const boite = el(doc, "div", "wm-moncoin__ajout");
  const fermer = (): void => {
    const b = bouton(doc, "wm-moncoin__ajouter", "Ajouter un favori", () => {
      boite.replaceChildren(formulaire(doc, coin, origine, null, () => {
        fermer();
        boite.querySelector("button")?.focus();
      }));
      boite.querySelector("input")?.focus();
    });
    boite.replaceChildren(b);
  };
  fermer();
  return boite;
}

// ── 1 · le bloc du carnet ───────────────────────────────────────────

export type OuPoser = {
  readonly doc: Document;
  readonly coin: Coin;
  readonly origine: string;
  /** Où l'insérer : juste avant ce nœud. */
  readonly avant: Element;
};

export function poserLaBandeDuCoin(
  { doc, coin, origine, avant }: OuPoser,
): HTMLElement {
  const cle = "coin-carnet";
  let ouvert = estOuvert(cle, true);
  const bande = el(doc, "section", "wm-moncoin wm-moncoin--carnet");
  bande.setAttribute("aria-label", "Mon coin");
  const tete = el(doc, "div", "wm-moncoin__tete");
  const dit = el(doc, "p", "wm-moncoin__dit");
  const corps = el(doc, "div", "wm-moncoin__corps");
  corps.id = `wm-moncoin-corps-${++numero}`;
  const plier = bouton(doc, "wm-moncoin__bouton", "", () => {
    ouvert = !ouvert;
    retenirLePli(cle, ouvert);
    peindre();
  });
  plier.setAttribute("aria-controls", corps.id);
  tete.append(el(doc, "h2", "wm-moncoin__titre", "Mon coin"), dit, plier);

  const favoris = el(doc, "div", "wm-moncoin__favoris");
  favoris.append(
    el(doc, "h3", "wm-moncoin__sous-titre", "Mes favoris"),
    listeDeFavoris(doc, coin, origine, true),
    ajout(doc, coin, origine),
  );
  corps.append(favoris, blocDeNote(doc, coin));
  bande.append(tete, corps);

  const peindre = (): void => {
    corps.hidden = !ouvert;
    plier.textContent = ouvert ? "Replier" : "Déplier";
    plier.setAttribute("aria-expanded", String(ouvert));
    dit.textContent = ouvert ? "Aucun autre membre ne le voit." : resumeDuCoin(coin.contenu);
  };
  coin.suivre(peindre);
  peindre();
  avant.parentNode?.insertBefore(bande, avant);
  return bande;
}

// ── 2 · celui qui suit, au-dessus de « Sombre » ─────────────────────

const SVG = "http://www.w3.org/2000/svg";

function marquePage(doc: Document): SVGSVGElement {
  const s = doc.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 16 16");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("focusable", "false");
  const p = doc.createElementNS(SVG, "path");
  p.setAttribute("d", "M4 2.2h8v11.6l-4-2.9-4 2.9z");
  p.setAttribute("fill", "none");
  p.setAttribute("stroke", "currentColor");
  p.setAttribute("stroke-width", "1.7");
  p.setAttribute("stroke-linejoin", "round");
  s.append(p);
  return s;
}

/** Pose le bouton dans le coin d'outils. `coin` arrive plus tard — il
 *  vient du réseau — et vaut `null` pour qui n'a pas encore ouvert son
 *  carnet dans ce navigateur : le panneau dit alors quoi faire. */
export function poserLeCoinQuiSuit(
  doc: Document,
  demander: () => Promise<Coin | null>,
  /** L'onglet « Sprites » (26 décembre). Absent : deux onglets, comme
   *  avant. */
  sprites: (() => HTMLElement | null) | null = null,
): boolean {
  const outils = doc.querySelector(".wm-coin");
  if (outils === null) return false;
  const origine = doc.location.origin;
  const ancre = el(doc, "div", "wm-suit");
  const b = el(doc, "button", "wm-coin__bouton wm-suit__bouton");
  b.type = "button";
  b.append(marquePage(doc), el(doc, "span", "wm-coin__texte", "Mon coin"));
  b.setAttribute(
    "aria-label",
    sprites === null
      ? "Mon coin : mes favoris et mes notes"
      : "Mon coin : mes favoris, mes notes et mes sprites",
  );
  b.setAttribute("aria-expanded", "false");
  b.setAttribute("aria-controls", "wm-suit-panneau");
  const panneau = el(doc, "section", "wm-suit__panneau");
  panneau.id = "wm-suit-panneau";
  panneau.setAttribute("aria-label", "Mon coin");
  panneau.hidden = true;
  const tete = el(doc, "div", "wm-suit__tete");
  const fermer = bouton(doc, "wm-suit__croix", "", () => {
    ouvrir(false);
    b.focus();
  });
  fermer.append(croix(doc));
  fermer.setAttribute("aria-label", "Fermer mon coin");
  tete.append(el(doc, "h2", "wm-moncoin__titre wm-suit__titre", "Mon coin"), fermer);
  const contenu = el(doc, "div", "wm-suit__contenu");
  panneau.append(tete, contenu);
  ancre.append(b, panneau);
  outils.prepend(ancre);

  let rempli = false;
  const remplir = async (): Promise<void> => {
    if (rempli) return;
    rempli = true;
    contenu.replaceChildren(el(doc, "p", "wm-moncoin__dit", "Un instant…"));
    const coin = await demander();
    remplirLePanneau(doc, contenu, coin, origine, sprites?.() ?? null);
  };
  const ouvrir = (oui: boolean): void => {
    panneau.hidden = !oui;
    b.setAttribute("aria-expanded", String(oui));
    ancre.classList.toggle("wm-suit--ouvert", oui);
    if (oui) void remplir();
  };
  b.addEventListener("click", () => ouvrir(panneau.hidden !== false));
  //  UN SEUL PANNEAU À LA FOIS : « Confort » s'ouvre au même endroit, et
  //  il arrête son clic avant le document. On l'écoute donc à la descente.
  outils.addEventListener("click", (e) => {
    if ((e.target as Element | null)?.closest(".wm-confort__bouton")) ouvrir(false);
  }, true);
  //  ÉCHAP REFERME ET REND LE FOCUS. UN CLIC À CÔTÉ NE REFERME PAS : on
  //  l'ouvre pour noter ce qu'on lit, et sélectionner une phrase de la
  //  page le fermerait à chaque fois.
  ancre.addEventListener("keydown", (e) => {
    if ((e as KeyboardEvent).key !== "Escape" || panneau.hidden) return;
    ouvrir(false);
    b.focus();
  });
  return true;
}

/** Ce que montrent Favoris et Notes à qui n'a pas encore ouvert son
 *  carnet ici : les deux vivent dans la base, pas dans le navigateur. */
function invitationAuCarnet(doc: Document): HTMLElement {
  const p = el(
    doc,
    "p",
    "wm-moncoin__dit",
    "Tes favoris et tes notes vivent dans ton carnet. ",
  );
  const a = el(doc, "a", "wm-moncoin__lien", "Ouvre-le une fois");
  a.href = "/h17-mon-carnet";
  p.append(a, " et ils te suivront ici.");
  return p;
}

function remplirLePanneau(
  doc: Document,
  contenu: HTMLElement,
  coin: Coin | null,
  origine: string,
  choixDesSprites: HTMLElement | null,
): void {
  const favoris = el(doc, "div", "wm-suit__vue");
  const notes = el(doc, "div", "wm-suit__vue");
  const sprites = el(doc, "div", "wm-suit__vue wm-suit__sprites");
  const onglets = el(doc, "div", "wm-suit__onglets");
  onglets.setAttribute("role", "group");
  onglets.setAttribute(
    "aria-label",
    choixDesSprites === null
      ? "Mes favoris ou mes notes"
      : "Mes favoris, mes notes ou mes sprites",
  );
  const vues: [HTMLElement, HTMLButtonElement][] = [];
  const montrer = (choisie: HTMLElement): void => {
    for (const [vue, b] of vues) {
      vue.hidden = vue !== choisie;
      b.setAttribute("aria-pressed", String(vue === choisie));
    }
  };
  const bFavoris = bouton(doc, "wm-suit__onglet", "Favoris", () => montrer(favoris));
  const bNotes = bouton(doc, "wm-suit__onglet", "Notes", () => montrer(notes));
  vues.push([favoris, bFavoris], [notes, bNotes]);
  onglets.append(bFavoris, bNotes);
  //  « LE CHOIX DES SPRITES DANS MON COIN » — 26 décembre : un choix
  //  personnel, pas un réglage d'accessibilité. Il vit dans le
  //  navigateur, pas dans la base : il marche même sans carnet ouvert.
  if (choixDesSprites !== null) {
    const bSprites = bouton(doc, "wm-suit__onglet", "Sprites", () => montrer(sprites));
    vues.push([sprites, bSprites]);
    onglets.append(bSprites);
    sprites.append(choixDesSprites);
  }
  if (coin === null) {
    favoris.append(invitationAuCarnet(doc));
    notes.append(invitationAuCarnet(doc));
    contenu.replaceChildren(onglets, ...vues.map(([v]) => v));
    montrer(favoris);
    return;
  }
  const compter = (): void => {
    const n = coin.contenu.favoris.length;
    bFavoris.textContent = n === 0 ? "Favoris" : `Favoris · ${n}`;
  };
  coin.suivre(compter);
  compter();

  const ici = adressePropre(doc.location.href, origine);
  const deja = (): boolean => coin.contenu.favoris.some((f) => f.adresse === ici);
  const mot = el(doc, "span", "wm-suit__mot");
  const garder = bouton(
    doc,
    "wm-moncoin__ajouter wm-suit__garder",
    "",
    () => {
      if (ici === null || deja()) return;
      garder.disabled = true;
      void coin.garder({ nom: nomDeLaPage(doc.title), adresse: ici }).then((ok) => {
        if (!ok) {
          garder.disabled = false;
          mot.textContent = coin.contenu.favoris.length >= FAVORIS_MAX
            ? `${FAVORIS_MAX} favoris, c'est le maximum`
            : "Pas gardée. Réessaie";
        }
      });
    },
  );
  garder.append(plus(doc), mot);
  const peindreGarder = (): void => {
    garder.disabled = ici === null || deja();
    mot.textContent = deja() ? "Cette page est gardée" : "Garder cette page";
  };
  coin.suivre(peindreGarder);
  peindreGarder();
  favoris.append(listeDeFavoris(doc, coin, origine, false), garder);
  notes.append(blocDeNote(doc, coin));
  contenu.replaceChildren(onglets, ...vues.map(([v]) => v));
  montrer(favoris);
}

/** La note part avant la page, et se relit au retour sur l'onglet. */
export function tenirLeCoinAJour(doc: Document, coin: Coin): void {
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "hidden") void coin.envoyer();
    else void coin.relire();
  });
}
