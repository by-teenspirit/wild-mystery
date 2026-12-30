/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/atelier.ts
//
//  COUVERT PAR : outils/carnet.mjs — la page mise en forme, la barre,
//  les dialogues, le mode code.
//
//  LA PAGE D'ÉCRITURE MISE EN FORME, POSÉE SUR LE TEXTAREA D'AVANT.
//
//  « On aime écrire sur un équivalent de Google Docs. » — 27 décembre.
//
//  Le `<textarea data-wm-ecrire-corps>` reste LA source : c'est lui que
//  l'enregistrement, le compteur, la session, les options de zone et la
//  passation lisent, et ils n'ont pas changé. On pose à côté une zone
//  `contenteditable` qui le montre mis en forme, et on tient les deux
//  d'accord :
//
//    · on écrit dans la page → le code est recalculé
//      (`versLeForum`), écrit dans le textarea, et un `input` y part
//      comme si on avait tapé dedans ;
//    · le code change par le script (un brouillon qu'on ouvre, une
//      option de zone) → la page est repeinte. Le setter de `value` est
//      enveloppé sur CETTE instance : sans ça, tout le code qui fait
//      `corps.value = …` laisserait la page en retard.
//
//  UN TEXTE QUE LA PAGE NE SAIT PAS MONTRER S'OUVRE EN MODE CODE : un
//  modèle collé avec ses tableaux et ses classes ne doit pas perdre sa
//  forme parce qu'on a ouvert le brouillon (`versLaPage().propre`).
// ════════════════════════════════════════════════════════════════════

import { versLaPage, versLeForum } from "../../navigateur/texte-riche.ts";

const CLEF_TYPO = "wm.ecrire.typo";
const CLEF_TAILLE = "wm.ecrire.taille";
const CLEF_INTERLIGNE = "wm.ecrire.interligne";

/** Les typos pour écrire. Celle du message, sur le forum, se choisit
 *  dans la mise en page. */
export const TYPOS: ReadonlyArray<
  { cle: string; nom: string; famille: string; groupe: string }
> = [
  //  LES POLICES DU DÉPÔT, ET CELLES DE TOUS LES ORDINATEURS : aucune
  //  feuille n'a le droit d'aller chercher une police ailleurs.
  {
    cle: "georgia",
    nom: "Georgia",
    famille: "Georgia, 'Times New Roman', serif",
    groupe: "Avec empattements",
  },
  {
    cle: "cormorant",
    nom: "Cormorant",
    famille: "'Cormorant Garamond', Garamond, Georgia, serif",
    groupe: "Avec empattements",
  },
  {
    cle: "fraunces",
    nom: "Fraunces",
    famille: "Fraunces, Georgia, serif",
    groupe: "Avec empattements",
  },
  {
    cle: "nunito",
    nom: "Nunito Sans",
    famille: "'Nunito Sans', system-ui, sans-serif",
    groupe: "Sans empattements",
  },
  {
    cle: "dyslexie",
    nom: "OpenDyslexic",
    famille: "OpenDyslexic, 'Nunito Sans', sans-serif",
    groupe: "Sans empattements",
  },
  {
    cle: "machine",
    nom: "Machine à écrire",
    famille: "'Courier New', Courier, monospace",
    groupe: "Pour l'ambiance",
  },
  {
    cle: "manuscrite",
    nom: "Manuscrite",
    famille: "Caveat, 'Segoe Print', cursive",
    groupe: "Pour l'ambiance",
  },
];

export const TAILLE_MIN = 14;
export const TAILLE_MAX = 26;

function lirePref(clef: string): string | null {
  try {
    return localStorage.getItem(clef);
  } catch {
    return null;
  }
}
function ecrirePref(clef: string, v: string): void {
  try {
    localStorage.setItem(clef, v);
  } catch { /* navigation privée : la préférence vit le temps de la page */ }
}

export type Atelier = {
  readonly page: HTMLElement;
  /** Vrai quand on écrit le code à la main. */
  enCode(): boolean;
  /** Le nom de l'interlocuteur, pour le bouton de sa réplique. */
  nommerLAutre(nom: string | null): void;
  /** Les PNJ de la mise en page, un bouton chacun. */
  nommerLesPnj(pnj: ReadonlyArray<{ cle: string; nom: string }>): void;
  /** Pose un code là où était le curseur de la page. Rend `false` en
   *  mode code : c'est alors au textarea de le recevoir. */
  inserer(code: string): boolean;
};

const ATELIERS = new WeakMap<HTMLTextAreaElement, Atelier>();

/** L'atelier posé sur ce textarea, s'il y en a un. */
export function atelierDe(corps: HTMLTextAreaElement): Atelier | null {
  return ATELIERS.get(corps) ?? null;
}

type Outil = {
  readonly mot: string;
  readonly dessin?: string;
  readonly texte?: string;
  readonly style?: string;
  readonly faire: () => void;
  readonly etat?: string;
};

const NS = "http://www.w3.org/2000/svg";

function icone(doc: Document, chemin: string): SVGElement {
  const svg = doc.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = chemin;
  return svg;
}

const DESSINS = {
  annuler: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  retablir: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  surligner:
    '<path d="m9 11-6 6v3h3l6-6"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
  lien:
    '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  gauche: '<path d="M3 6h18M3 12h12M3 18h16"/>',
  centre: '<path d="M3 6h18M6 12h12M4 18h16"/>',
  droite: '<path d="M3 6h18M9 12h12M5 18h16"/>',
  justifie: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  puces:
    '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  numeros:
    '<path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>',
  citation: '<path d="M3 21c3 0 7-1 7-8V5H3v7h4M14 21c3 0 7-1 7-8V5h-7v7h4"/>',
  effacer: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/><path d="m3 3 18 18"/>',
} as const;

/** UN CARACTÈRE SANS LARGEUR, posé juste après une réplique pour y mettre
 *  le curseur : sans lui, le navigateur ramène ce qu'on tape DANS la
 *  réplique. Il ne part jamais dans le texte. */
const SORTIE = "\u200b";
const PAROLES = "[data-wm-voix], [data-wm-pensee], [data-wm-hrp]";

/** Pose la page mise en forme et sa barre. */
export function poserLAtelier(
  doc: Document,
  corps: HTMLTextAreaElement,
  outils: HTMLElement,
): Atelier {
  const page = doc.createElement("div");
  page.className = "wm-ecrire__page";
  page.contentEditable = "true";
  page.spellcheck = true;
  page.setAttribute("role", "textbox");
  page.setAttribute("aria-multiline", "true");
  page.setAttribute("aria-label", "Ton texte");
  page.dataset.wmEcrirePage = "";
  page.dataset.placeholder = corps.placeholder || "Écris ici. Ça s'enregistre tout seul.";
  corps.before(page);
  corps.classList.add("wm-ecrire__corps--code");

  // ── tenir les deux d'accord ──────────────────────────────────────

  const proto = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  const lireCode = (): string => proto?.get?.call(corps) as string ?? "";
  const ecrireCode = (v: string): void => proto?.set?.call(corps, v);
  let code = false;
  let depuisLaPage = false;

  const repeindre = (): void => {
    const { html, propre } = versLaPage(lireCode());
    if (!propre && !code) {
      basculerLeCode(
        true,
        "Ce texte contient du code que la page ne sait pas montrer : " +
          "il s'ouvre en mode code, pour ne rien abîmer.",
      );
      return;
    }
    if (page.innerHTML !== html) page.innerHTML = html;
    page.toggleAttribute("data-wm-vide", lireCode().trim() === "");
  };

  Object.defineProperty(corps, "value", {
    configurable: true,
    get: lireCode,
    set(v: string): void {
      ecrireCode(v);
      if (!depuisLaPage && !code) repeindre();
    },
  });

  const versLeCode = (): void => {
    const nouveau = versLeForum(page.innerHTML.replaceAll(SORTIE, ""));
    page.toggleAttribute("data-wm-vide", nouveau.trim() === "");
    if (nouveau === lireCode()) return;
    depuisLaPage = true;
    ecrireCode(nouveau);
    corps.dispatchEvent(new Event("input", { bubbles: true }));
    depuisLaPage = false;
  };
  page.addEventListener("input", versLeCode);
  corps.addEventListener("input", () => {
    if (!depuisLaPage && !code) repeindre();
  });

  //  LE COLLÉ ARRIVE EN TEXTE BRUT, mis en forme seulement par ses
  //  retours à la ligne : une page web collée apporterait ses polices,
  //  ses marges et ses couleurs, que le forum n'afficherait pas pareil.
  page.addEventListener("paste", (e) => {
    const t = e.clipboardData?.getData("text/plain");
    if (t === undefined) return;
    e.preventDefault();
    doc.execCommand("insertText", false, t);
  });

  // ── la barre ─────────────────────────────────────────────────────

  const dire = doc.createElement("p");
  dire.className = "wm-ecrire__atelier-dit";
  dire.setAttribute("role", "status");
  dire.hidden = true;

  const cmd = (nom: string, valeur?: string, css = false): void => {
    page.focus();
    doc.execCommand("styleWithCSS", false, css ? "true" : "false");
    doc.execCommand(nom, false, valeur);
    versLeCode();
  };

  //  ── SORTIR D'UNE RÉPLIQUE ────────────────────────────────────────
  //
  //  « Quand j'ai voulu mettre un dialogue, après mon texte reste comme
  //  le dialogue même en dehors des guillemets, et j'arrive pas à le
  //  remettre normalement » — 30 décembre.

  /** La réplique, la pensée ou la note où se trouve ce point. */
  const paroleDe = (n: Node | null): HTMLElement | null => {
    const e = n === null || n.nodeType === 1 ? n as Element | null : n.parentElement;
    const p = e?.closest<HTMLElement>(PAROLES) ?? null;
    return p !== null && page.contains(p) ? p : null;
  };

  /** Met le curseur juste après cette réplique, hors d'elle. */
  const sortirDe = (parole: HTMLElement): void => {
    const t = doc.createTextNode(SORTIE);
    parole.after(t);
    doc.getSelection()?.collapse(t, 1);
  };

  /** Rien d'écrit entre le curseur et la fin de la réplique. */
  const auBout = (parole: HTMLElement, r: Range): boolean => {
    const reste = doc.createRange();
    reste.selectNodeContents(parole);
    reste.setStart(r.endContainer, r.endOffset);
    return reste.toString().replaceAll(SORTIE, "") === "";
  };

  //  APRÈS LE GUILLEMET FERMANT, ON EST DEHORS. Au `keydown` et pas à la
  //  frappe : un accent composé (« ^ » puis « e ») ne se laisse pas
  //  rattraper après coup.
  page.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey) return;
    const sel = doc.getSelection();
    if (sel === null || sel.rangeCount === 0 || !sel.isCollapsed) return;
    const r = sel.getRangeAt(0);
    const parole = paroleDe(r.startContainer);
    if (parole === null) return;
    const dit = (parole.textContent ?? "").replaceAll(SORTIE, "").trim();
    //  LA DERNIÈRE LETTRE EFFACÉE EMPORTE LA RÉPLIQUE : vide, elle
    //  colorait encore ce qu'on tapait ensuite.
    if (e.key === "Backspace" && [...dit].length <= 1 && auBout(parole, r)) {
      e.preventDefault();
      sortirDe(parole);
      parole.remove();
      versLeCode();
      return;
    }
    const ecrit = e.key.length === 1 || e.key === "Enter" || e.key === "Dead" ||
      e.key === "Process" || e.key === "Unidentified";
    if (ecrit && /[»”"]$/.test(dit) && auBout(parole, r)) sortirDe(parole);
  });

  /** « Texte normal » : la sélection perd sa voix, et elle seule. Sans
   *  sélection, on sort de la réplique si on est au bout, sinon c'est
   *  toute la réplique qui redevient du texte. */
  const normaliser = (): void => {
    page.focus();
    const sel = doc.getSelection();
    if (sel === null || sel.rangeCount === 0 || !page.contains(sel.anchorNode)) return;
    const r = sel.getRangeAt(0);
    if (r.collapsed) {
      const parole = paroleDe(r.startContainer);
      if (parole === null) return;
      if (auBout(parole, r) && (parole.textContent ?? "").trim() !== "") sortirDe(parole);
      else parole.replaceWith(...parole.childNodes);
      versLeCode();
      return;
    }
    for (const parole of [...page.querySelectorAll<HTMLElement>(PAROLES)]) {
      if (!r.intersectsNode(parole)) continue;
      //  LA PART DE CETTE RÉPLIQUE QUI EST DANS LA SÉLECTION : elle sort,
      //  ce qui la précède et ce qui la suit gardent leur voix.
      const part = doc.createRange();
      part.selectNodeContents(parole);
      if (part.comparePoint(r.startContainer, r.startOffset) === 0) {
        part.setStart(r.startContainer, r.startOffset);
      }
      if (part.comparePoint(r.endContainer, r.endOffset) === 0) {
        part.setEnd(r.endContainer, r.endOffset);
      }
      if (part.toString() === "") continue;
      const suite = doc.createRange();
      suite.selectNodeContents(parole);
      suite.setStart(part.endContainer, part.endOffset);
      const apres = parole.cloneNode(false) as HTMLElement;
      apres.append(suite.extractContents());
      const sorti = part.extractContents();
      parole.after(sorti, apres);
      for (const x of [parole, apres]) if ((x.textContent ?? "") === "") x.remove();
    }
    versLeCode();
  };

  /** Entoure la sélection d'un `<span>` qui porte un attribut. Sans
   *  sélection, pose des guillemets et met le curseur entre eux. */
  const entourer = (attr: string, valeur: string, sansSelection: string): void => {
    page.focus();
    const sel = doc.getSelection();
    if (sel === null || sel.rangeCount === 0 || !page.contains(sel.anchorNode)) return;
    const r = sel.getRangeAt(0);
    //  LE MÊME BOUTON UNE DEUXIÈME FOIS défait : c'est ce que font le
    //  gras et l'italique, et ce qu'on essaie d'abord.
    const deja = paroleDe(r.startContainer);
    if (
      deja !== null && deja.getAttribute(attr) === valeur && deja === paroleDe(r.endContainer)
    ) {
      normaliser();
      return;
    }
    //  PAS DE RÉPLIQUE DANS UNE RÉPLIQUE : la nouvelle se pose après.
    if (deja !== null && r.collapsed) {
      sortirDe(deja);
      entourer(attr, valeur, sansSelection);
      return;
    }
    const span = doc.createElement("span");
    span.setAttribute(attr, valeur);
    if (r.collapsed) {
      span.textContent = sansSelection;
      r.insertNode(span);
      const t = span.firstChild as Text;
      const milieu = sansSelection.indexOf("\u00a0") + 1 || sansSelection.length;
      const curseur = doc.createRange();
      curseur.setStart(t, Math.min(milieu, t.length));
      curseur.collapse(true);
      sel.removeAllRanges();
      sel.addRange(curseur);
    } else {
      span.append(r.extractContents());
      r.insertNode(span);
      sortirDe(span);
    }
    versLeCode();
  };

  const demanderUneAdresse = (pourLImage: boolean): void => {
    const sel = doc.getSelection();
    const gardee = sel !== null && sel.rangeCount > 0 && page.contains(sel.anchorNode)
      ? sel.getRangeAt(0).cloneRange()
      : null;
    outils.querySelector(".wm-ecrire__adresse")?.remove();
    const boite = doc.createElement("div");
    boite.className = "wm-ecrire__adresse";
    const champ = doc.createElement("input");
    champ.type = "url";
    champ.placeholder = "https://…";
    champ.setAttribute(
      "aria-label",
      pourLImage ? "L'adresse de l'image ou du gif" : "L'adresse du lien",
    );
    const poser = doc.createElement("button");
    poser.type = "button";
    poser.className = "wm-carnet__bouton";
    poser.textContent = pourLImage ? "Poser l'image" : "Poser le lien";
    const annuler = doc.createElement("button");
    annuler.type = "button";
    annuler.className = "wm-carnet__bouton";
    annuler.textContent = "Annuler";
    const fermer = () => {
      boite.remove();
      page.focus();
    };
    const valider = () => {
      const ou = champ.value.trim();
      if (!/^https?:\/\/\S+$/i.test(ou)) {
        champ.focus();
        return;
      }
      boite.remove();
      page.focus();
      if (gardee !== null) {
        const s = doc.getSelection();
        s?.removeAllRanges();
        s?.addRange(gardee);
      }
      if (pourLImage) cmd("insertImage", ou);
      else if (gardee === null || gardee.collapsed) {
        cmd(
          "insertHTML",
          `<a href="${ou.replace(/"/g, "%22")}">${ou.replace(/</g, "&lt;")}</a>`,
        );
      } else cmd("createLink", ou);
    };
    champ.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        valider();
      } else if (e.key === "Escape") {
        e.preventDefault();
        fermer();
      }
    });
    poser.addEventListener("click", valider);
    annuler.addEventListener("click", fermer);
    boite.append(champ, poser, annuler);
    outils.append(boite);
    champ.focus();
  };

  const bouton = (o: Outil): HTMLButtonElement => {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "wm-ecrire__outil";
    b.title = o.mot;
    b.setAttribute("aria-label", o.mot);
    if (o.etat !== undefined) b.dataset.wmEcrireEtat = o.etat;
    if (o.dessin !== undefined) b.append(icone(doc, o.dessin));
    else {
      b.textContent = o.texte ?? o.mot;
      if (o.style !== undefined) b.setAttribute("style", o.style);
    }
    //  LE MOUSEDOWN EST ANNULÉ : sans ça, appuyer sur le bouton sort le
    //  curseur de la page et efface la sélection avant le clic.
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", o.faire);
    return b;
  };

  const trait = (): HTMLElement => {
    const s = doc.createElement("span");
    s.className = "wm-ecrire__trait";
    s.setAttribute("aria-hidden", "true");
    return s;
  };

  const choix = (
    mot: string,
    options: ReadonlyArray<{ v: string; nom: string; groupe?: string; style?: string }>,
    actuel: string,
    surChoix: (v: string) => void,
  ): HTMLSelectElement => {
    const s = doc.createElement("select");
    s.className = "wm-ecrire__choix";
    s.setAttribute("aria-label", mot);
    s.title = mot;
    let groupe: HTMLOptGroupElement | null = null;
    for (const o of options) {
      const opt = doc.createElement("option");
      opt.value = o.v;
      opt.textContent = o.nom;
      if (o.style !== undefined) opt.setAttribute("style", o.style);
      if (o.groupe !== undefined) {
        if (groupe === null || groupe.label !== o.groupe) {
          groupe = doc.createElement("optgroup");
          groupe.label = o.groupe;
          s.append(groupe);
        }
        groupe.append(opt);
      } else s.append(opt);
    }
    s.value = actuel;
    s.addEventListener("change", () => surChoix(s.value));
    return s;
  };

  // préférences d'écriture : à l'écran seulement
  let typo = lirePref(CLEF_TYPO) ?? "georgia";
  let taille = Number(lirePref(CLEF_TAILLE) ?? "18");
  if (!Number.isFinite(taille)) taille = 18;
  let aere = lirePref(CLEF_INTERLIGNE) !== "serre";
  const appliquer = (): void => {
    const t = TYPOS.find((x) => x.cle === typo) ?? TYPOS[0];
    page.style.setProperty("--ecrire-typo", t.famille);
    page.style.setProperty("--ecrire-taille", `${taille}px`);
    page.style.setProperty("--ecrire-interligne", aere ? "1.75" : "1.45");
    tailleMot.textContent = String(taille);
    interligne.setAttribute("aria-pressed", String(aere));
    interligne.textContent = aere ? "1,75" : "1,45";
  };

  const rangee1 = doc.createElement("div");
  rangee1.className = "wm-ecrire__rangee";
  rangee1.setAttribute("role", "toolbar");
  rangee1.setAttribute("aria-label", "Mise en forme");

  const style = choix(
    "Style du paragraphe",
    [
      { v: "div", nom: "Texte normal" },
      { v: "h3", nom: "Titre" },
      { v: "h4", nom: "Sous-titre" },
      { v: "blockquote", nom: "Citation" },
    ],
    "div",
    (v) => {
      cmd("formatBlock", v);
      style.value = "div";
    },
  );
  style.dataset.wmEcrireStyle = "";

  const typoChoix = choix(
    "Typo pour écrire — celle du forum se règle dans la mise en page",
    TYPOS.map((t) => ({
      v: t.cle,
      nom: t.nom,
      groupe: t.groupe,
      style: `font-family:${t.famille}`,
    })),
    typo,
    (v) => {
      typo = v;
      ecrirePref(CLEF_TYPO, v);
      appliquer();
    },
  );
  typoChoix.dataset.wmEcrireTypo = "";

  const tailleBloc = doc.createElement("span");
  tailleBloc.className = "wm-ecrire__taille";
  const tailleMot = doc.createElement("span");
  tailleMot.className = "wm-ecrire__taille-mot";
  tailleMot.dataset.wmEcrireTaille = "";
  const changerTaille = (d: number) => {
    taille = Math.max(TAILLE_MIN, Math.min(TAILLE_MAX, taille + d));
    ecrirePref(CLEF_TAILLE, String(taille));
    appliquer();
  };
  tailleBloc.append(
    bouton({ mot: "Texte plus petit à l'écran", texte: "−", faire: () => changerTaille(-1) }),
    tailleMot,
    bouton({ mot: "Texte plus grand à l'écran", texte: "+", faire: () => changerTaille(1) }),
  );

  const couleur = (
    mot: string,
    commande: string,
    dessin: string | null,
    defaut: string,
  ): HTMLElement => {
    const lab = doc.createElement("label");
    lab.className = "wm-ecrire__outil wm-ecrire__couleur";
    lab.title = mot;
    const champ = doc.createElement("input");
    champ.type = "color";
    champ.value = defaut;
    champ.setAttribute("aria-label", mot);
    let gardee: Range | null = null;
    lab.addEventListener("mousedown", () => {
      const sel = doc.getSelection();
      gardee = sel !== null && sel.rangeCount > 0 && page.contains(sel.anchorNode)
        ? sel.getRangeAt(0).cloneRange()
        : null;
    });
    champ.addEventListener("input", () => {
      if (gardee !== null) {
        const s = doc.getSelection();
        s?.removeAllRanges();
        s?.addRange(gardee);
      }
      cmd(commande, champ.value, true);
      pastille.style.background = champ.value;
    });
    const pastille = doc.createElement("span");
    pastille.className = "wm-ecrire__pastille";
    pastille.style.background = defaut;
    if (dessin === null) {
      const a = doc.createElement("span");
      a.className = "wm-ecrire__lettre";
      a.textContent = "A";
      lab.append(a);
    } else lab.append(icone(doc, dessin));
    lab.append(pastille, champ);
    return lab;
  };

  const interligne = bouton({
    mot: "Interligne à l'écran",
    texte: "1,75",
    faire: () => {
      aere = !aere;
      ecrirePref(CLEF_INTERLIGNE, aere ? "aere" : "serre");
      appliquer();
    },
  });

  rangee1.append(
    bouton({ mot: "Annuler", dessin: DESSINS.annuler, faire: () => cmd("undo") }),
    bouton({ mot: "Rétablir", dessin: DESSINS.retablir, faire: () => cmd("redo") }),
    trait(),
    style,
    typoChoix,
    tailleBloc,
    trait(),
    bouton({
      mot: "Gras",
      texte: "B",
      style: "font-weight:800",
      etat: "bold",
      faire: () => cmd("bold"),
    }),
    bouton({
      mot: "Italique",
      texte: "I",
      style: "font-style:italic;font-family:Georgia,serif",
      etat: "italic",
      faire: () => cmd("italic"),
    }),
    bouton({
      mot: "Souligné",
      texte: "U",
      style: "text-decoration:underline",
      etat: "underline",
      faire: () => cmd("underline"),
    }),
    bouton({
      mot: "Barré",
      texte: "S",
      style: "text-decoration:line-through",
      etat: "strikeThrough",
      faire: () => cmd("strikeThrough"),
    }),
    couleur("Couleur du texte", "foreColor", null, "#8b4725"),
    couleur("Surligner", "hiliteColor", DESSINS.surligner, "#fbe7a8"),
    trait(),
    bouton({ mot: "Lien", dessin: DESSINS.lien, faire: () => demanderUneAdresse(false) }),
    bouton({
      mot: "Image ou gif",
      dessin: DESSINS.image,
      faire: () => demanderUneAdresse(true),
    }),
    trait(),
    bouton({
      mot: "Aligner à gauche",
      dessin: DESSINS.gauche,
      faire: () => cmd("justifyLeft", undefined, true),
    }),
    bouton({
      mot: "Centrer",
      dessin: DESSINS.centre,
      faire: () => cmd("justifyCenter", undefined, true),
    }),
    bouton({
      mot: "Aligner à droite",
      dessin: DESSINS.droite,
      faire: () => cmd("justifyRight", undefined, true),
    }),
    bouton({
      mot: "Justifier",
      dessin: DESSINS.justifie,
      faire: () => cmd("justifyFull", undefined, true),
    }),
    trait(),
    bouton({
      mot: "Liste à puces",
      dessin: DESSINS.puces,
      faire: () => cmd("insertUnorderedList"),
    }),
    bouton({
      mot: "Liste numérotée",
      dessin: DESSINS.numeros,
      faire: () => cmd("insertOrderedList"),
    }),
    bouton({
      mot: "Citation",
      dessin: DESSINS.citation,
      faire: () => cmd("formatBlock", "blockquote"),
    }),
    interligne,
    bouton({
      mot: "Effacer la mise en forme",
      dessin: DESSINS.effacer,
      faire: () => {
        cmd("removeFormat");
        //  LES DIALOGUES AUSSI : `removeFormat` ne connaît pas nos
        //  attributs. On défait les `<span>` touchés par la sélection.
        const sel = doc.getSelection();
        if (sel === null || sel.rangeCount === 0) return;
        const r = sel.getRangeAt(0);
        for (const s of [...page.querySelectorAll("span")]) {
          if (r.intersectsNode(s)) s.replaceWith(...s.childNodes);
        }
        versLeCode();
      },
    }),
  );

  // ── la seconde rangée : ce qui est propre au RP ──────────────────

  const rangee2 = doc.createElement("div");
  rangee2.className = "wm-ecrire__rangee wm-ecrire__rangee--rp";
  rangee2.setAttribute("role", "toolbar");
  rangee2.setAttribute("aria-label", "Le RP");
  const motDialogue = doc.createElement("span");
  motDialogue.className = "wm-ecrire__rangee-mot";
  motDialogue.textContent = "Dialogue";

  const voix = (v: string, mot: string, titre: string): HTMLButtonElement => {
    const b = bouton({
      mot: titre,
      texte: `« ${mot}`,
      faire: () => entourer("data-wm-voix", v, "«\u00a0\u00a0»"),
    });
    b.classList.add("wm-ecrire__voix");
    b.dataset.wmEcrireVoix = v;
    return b;
  };
  const autre = voix("autre", "L'autre", "Une réplique de ton interlocuteur");

  const normal = bouton({
    mot: "Revenir au texte normal : sélectionne ce qui doit perdre sa couleur, " +
      "ou clique à la fin de la réplique",
    texte: "Texte normal",
    faire: normaliser,
  });
  normal.dataset.wmEcrireNormal = "";

  const basculeCode = bouton({
    mot: "Voir le code",
    texte: "</> Code",
    faire: () => basculerLeCode(!code, null),
  });
  basculeCode.classList.add("wm-ecrire__bascule-code");
  basculeCode.dataset.wmEcrireCode = "";
  basculeCode.setAttribute("aria-pressed", "false");

  //  LES PNJ SONT CEUX DE LA MISE EN PAGE : un bouton par PNJ nommé,
  //  ou « Un PNJ » quand il n'y en a pas encore.
  const pnjs = doc.createElement("span");
  pnjs.className = "wm-ecrire__pnjs";
  pnjs.append(voix("pnj", "Un PNJ", "Une réplique d'un personnage non joueur"));

  rangee2.append(
    motDialogue,
    voix("moi", "Ma réplique", "Une réplique de ton personnage"),
    autre,
    pnjs,
    trait(),
    bouton({
      mot: "Une pensée, en italique",
      texte: "Pensée",
      style: "font-style:italic",
      faire: () => entourer("data-wm-pensee", "", "\u00a0"),
    }),
    bouton({
      mot: "Un changement de scène",
      texte: "* * *  scène",
      faire: () => {
        cmd("insertHTML", '<div data-wm-scene="">* * *</div><div><br></div>');
      },
    }),
    bouton({
      mot: "Une note hors RP",
      texte: "Note HRP",
      faire: () => entourer("data-wm-hrp", "", "HRP :\u00a0"),
    }),
    trait(),
    normal,
    basculeCode,
  );

  outils.replaceChildren(rangee1, rangee2, dire);

  // ── le mode code ─────────────────────────────────────────────────

  function basculerLeCode(ouvert: boolean, pourquoi: string | null): void {
    if (!ouvert) {
      const { propre } = versLaPage(lireCode());
      if (!propre) {
        dire.hidden = false;
        dire.textContent = "Ce texte contient du code que la page ne sait pas montrer : " +
          "il reste en mode code. Retire ce code pour revenir à la page.";
        return;
      }
    }
    code = ouvert;
    outils.closest(".wm-ecrire__cadre")?.toggleAttribute("data-wm-code", ouvert);
    basculeCode.setAttribute("aria-pressed", String(ouvert));
    basculeCode.textContent = ouvert ? "Revenir à la page" : "</> Code";
    rangee1.toggleAttribute("data-wm-eteinte", ouvert);
    for (const b of rangee2.querySelectorAll("button")) {
      if (b !== basculeCode) b.disabled = ouvert;
    }
    for (
      const b of rangee1.querySelectorAll<HTMLButtonElement | HTMLSelectElement>(
        "button, select",
      )
    ) {
      b.disabled = ouvert;
    }
    dire.hidden = pourquoi === null;
    dire.textContent = pourquoi ?? "";
    if (!ouvert) {
      repeindre();
      page.focus();
    }
  }

  // ── l'état des boutons suit la sélection ─────────────────────────

  let derniere: Range | null = null;
  doc.addEventListener("selectionchange", () => {
    const sel = doc.getSelection();
    if (sel === null || !page.contains(sel.anchorNode)) return;
    if (sel.rangeCount > 0) derniere = sel.getRangeAt(0).cloneRange();
    for (const b of rangee1.querySelectorAll<HTMLElement>("[data-wm-ecrire-etat]")) {
      let actif = false;
      try {
        actif = doc.queryCommandState(b.dataset.wmEcrireEtat ?? "");
      } catch { /* commande inconnue */ }
      b.setAttribute("aria-pressed", String(actif));
    }
    //  LE BOUTON DE LA RÉPLIQUE OÙ L'ON EST s'allume : on voit pourquoi
    //  le texte est en couleur.
    const voixIci = paroleDe(sel.anchorNode)?.getAttribute("data-wm-voix") ?? null;
    for (const b of rangee2.querySelectorAll<HTMLElement>("[data-wm-ecrire-voix]")) {
      b.setAttribute("aria-pressed", String(b.dataset.wmEcrireVoix === voixIci));
    }
  });

  appliquer();
  repeindre();

  const atelier: Atelier = {
    page,
    inserer(codeAPoser: string): boolean {
      if (code) return false;
      const { html, propre } = versLaPage(codeAPoser);
      if (!propre) {
        //  UN MODÈLE EN CODE va à la fin, et la page passe en mode code
        //  toute seule : le setter repeint, voit le code, et bascule.
        const avant = lireCode();
        corps.value = avant + (avant === "" ? "" : "\n") + codeAPoser;
        corps.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      }
      page.focus();
      const sel = doc.getSelection();
      if (sel !== null) {
        sel.removeAllRanges();
        if (derniere !== null && page.contains(derniere.startContainer)) sel.addRange(derniere);
        else {
          const fin = doc.createRange();
          fin.selectNodeContents(page);
          fin.collapse(false);
          sel.addRange(fin);
        }
      }
      doc.execCommand("insertHTML", false, html);
      versLeCode();
      return true;
    },
    enCode: () => code,
    nommerLAutre(nom: string | null): void {
      const n = nom === null || nom.trim() === "" ? "L'autre" : nom.trim();
      autre.textContent = `« ${n}`;
      autre.title = `Une réplique de ${n === "L'autre" ? "ton interlocuteur" : n}`;
      autre.setAttribute("aria-label", autre.title);
    },
    nommerLesPnj(lesPnj: ReadonlyArray<{ cle: string; nom: string }>): void {
      pnjs.textContent = "";
      if (lesPnj.length === 0) {
        pnjs.append(voix("pnj", "Un PNJ", "Une réplique d'un personnage non joueur"));
        return;
      }
      for (const x of lesPnj) {
        const n = x.nom.trim() === "" ? "Un PNJ" : x.nom.trim();
        const b = voix(x.cle, n, `Une réplique de ${n}`);
        b.disabled = code;
        pnjs.append(b);
      }
    },
  };
  ATELIERS.set(corps, atelier);
  return atelier;
}
