/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-marche.ts
//
//  COUVERT PAR : outils/marche.mjs
//
//  Le marché des dresseurs, dans le sujet t92 : le tableau du premier
//  message, le choix d'un Pokémon, et la carte de chaque message.
//
//  ── ON RECONNAÎT LE TABLEAU À `[data-wm-marche]`, jamais à `t92`, et
//  les messages à leur marqueur.
//
//  ── RIEN NE PART SANS LE JOUEUR ─────────────────────────────────────
//
//  Chaque bouton AJOUTE à la réponse rapide : « pouvoir tout faire en
//  1 fois ». Un récapitulatif dit ce qu'elle contient. C'est le joueur
//  qui envoie, et la relève qui déplace les Pokémon.
// ════════════════════════════════════════════════════════════════════

import {
  type CarteDuMessage,
  type Geste,
  lireLesGestes,
  MOT_MAX,
  PRIX_MAX,
  type Sorte,
  type Voeu,
} from "../../domaine/marche.ts";
import {
  ajouter,
  type Annonce,
  avisSur,
  clefDuGeste,
  contreQuoi,
  correspond,
  ecrireLesGestes,
  enlever,
  erreurPour,
  especeDite,
  etatDit,
  type EtatDuMarche,
  faitsDe,
  gestesDeLaReponse,
  INCONNU,
  LES_TYPES,
  type MonMarche,
  type MonPokemon,
  nomDe,
  nomDuType,
  phraseDuGeste,
  pourquoiPas,
} from "../../navigateur/marche.ts";
import { pokedollars } from "../../navigateur/boutique.ts";
import type { Brouillon } from "./editeur.ts";
import { lecteurDePseudos } from "./module-bilan.ts";

export const TABLEAU = "[data-wm-marche]";
const CORPS = ".postbody .content";

export type Dependances = {
  readonly doc: Document;
  readonly etat: EtatDuMarche;
  /** Mes Pokémon, ou `null` sans carnet connecté. */
  readonly mien: MonMarche | null;
  /** Mon compte du forum, ou `null` pour un invité. */
  readonly moi: number | null;
  /** Absent : visiteur, ou sujet verrouillé. On lit, on n'agit pas. */
  readonly brouillon: Brouillon | null;
  readonly especes: ReadonlyMap<number, string>;
  readonly spriteDe: (especeId: number) => string | null;
};

type Style = "plein" | "creux";

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  nom: K,
  classe = "",
  texte?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(nom);
  if (classe !== "") e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function bouton(
  doc: Document,
  mot: string,
  faire: () => void,
  style: Style = "plein",
): HTMLButtonElement {
  const b = el(doc, "button", `wm-marche__bouton wm-marche__bouton--${style}`, mot);
  b.type = "button";
  b.addEventListener("click", faire);
  return b;
}

function sprite(d: Dependances, especeId: number, creux = false): HTMLElement {
  const cadre = el(
    d.doc,
    "span",
    "wm-marche__cadre" + (creux ? " wm-marche__cadre--creux" : ""),
  );
  const adresse = d.spriteDe(especeId);
  if (adresse !== null) {
    const img = el(d.doc, "img", "wm-marche__sprite");
    img.src = adresse;
    //  LE NOM EST ÉCRIT À CÔTÉ : un `alt` le ferait dire deux fois.
    img.alt = "";
    img.loading = "lazy";
    cadre.append(img);
  }
  return cadre;
}

const SORTES: Readonly<Record<Sorte, { titre: string; signe: string; choix: string }>> = {
  echange: { titre: "Échange", signe: "⇄", choix: "L'échanger" },
  vente: { titre: "Vente", signe: "₽", choix: "Le vendre" },
  don: { titre: "Don", signe: "♡", choix: "Le donner" },
};

const SVG = "http://www.w3.org/2000/svg";

const TRAITS: Readonly<Record<string, string>> = {
  "⇄": "M3 7h13M12.5 3.5 16 7l-3.5 3.5M17 13H4M7.5 9.5 4 13l3.5 3.5",
  "→": "M3 10h13M11.5 5.5 16 10l-4.5 4.5",
};

/** Le signe au milieu. LES FLÈCHES SONT DESSINÉES : la police du forum
 *  n'a pas « ⇄ », chaque machine en prenait un autre, souvent maigre. */
function signe(doc: Document, sorte: Sorte, dessin: string = SORTES[sorte].signe): HTMLElement {
  const rond = el(doc, "span", "wm-marche__signe");
  rond.setAttribute("aria-hidden", "true");
  if (TRAITS[dessin] === undefined) {
    rond.textContent = dessin;
    return rond;
  }
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  const trait = doc.createElementNS(SVG, "path");
  trait.setAttribute("d", TRAITS[dessin]);
  svg.append(trait);
  rond.append(svg);
  return rond;
}

function pastille(doc: Document, type: string): HTMLElement {
  const b = el(doc, "span", `wm-type wm-type--${type}`, nomDuType(type));
  b.setAttribute("data-wm-type", type);
  return b;
}

const carteDuMessage = (c: CarteDuMessage): CarteDuMessage => ({
  especeId: c.especeId,
  niveau: c.niveau,
  sexe: c.sexe,
  surnom: c.surnom,
});

const nommer = (d: Dependances) => (id: number): string | null => d.especes.get(id) ?? null;

const AJOUTE = "Ajouté à ta réponse. Tu peux continuer, ou l'envoyer.";

type Reponse = { readonly dit: string; readonly ok: boolean };

/** Ajoute le geste à la réponse, à côté de ceux qui y sont déjà. */
function ajouterALaReponse(d: Dependances, geste: Geste): Reponse {
  const b = d.brouillon;
  if (b === null) return { dit: "", ok: false };
  const suite = ajouter(gestesDeLaReponse(b.lire()), geste, d.mien);
  if (typeof suite === "string") return { dit: suite, ok: false };
  b.ecrire(ecrireLesGestes(b.lire(), suite, nommer(d)));
  return { dit: AJOUTE, ok: true };
}

function amenerALaReponse(doc: Document): void {
  const cible = doc.querySelector<HTMLElement>("#quick_reply") ??
    doc.querySelector<HTMLElement>("#text_editor_textarea");
  cible?.scrollIntoView?.({ block: "center" });
  doc.querySelector<HTMLTextAreaElement>("#text_editor_textarea")?.focus?.();
}

/** « Dans ta réponse » : ce qu'elle demande, et de quoi en retirer.
 *
 *  LA LISTE EST RELUE DANS LA RÉPONSE à chaque changement : effacer une
 *  ligne à la main la retire d'ici aussi. */
function recapitulatif(d: Dependances, b: Brouillon): HTMLElement {
  const { doc } = d;
  const bloc = el(doc, "div", "wm-marche__recap");
  bloc.setAttribute("role", "status");
  const dire = (): void => {
    const gestes = gestesDeLaReponse(b.lire());
    bloc.hidden = gestes.length === 0;
    if (gestes.length === 0) return bloc.replaceChildren();
    const ul = el(doc, "ul", "wm-marche__recap-liste");
    for (const g of gestes) {
      const phrase = phraseDuGeste(g, nommer(d));
      const li = el(doc, "li", "wm-marche__recap-ligne");
      const oter = el(doc, "button", "wm-marche__oter", "×");
      oter.type = "button";
      oter.setAttribute("aria-label", `Enlever : ${phrase}`);
      oter.addEventListener("click", () => {
        b.ecrire(
          ecrireLesGestes(b.lire(), enlever(gestesDeLaReponse(b.lire()), g), nommer(d)),
        );
      });
      li.append(el(doc, "span", "", phrase), oter);
      ul.append(li);
    }
    bloc.replaceChildren(
      el(doc, "p", "wm-marche__recap-titre", "Dans ta réponse"),
      ul,
      bouton(doc, "Aller l'envoyer", () => amenerALaReponse(doc), "creux"),
    );
  };
  b.surChangement(dire);
  dire();
  return bloc;
}

// ── choisir un de ses Pokémon ───────────────────────────────────────

/** Les onglets, la recherche et les cartes. Rend de quoi relire le
 *  choix.
 *
 *  UN POKÉMON QUI NE PEUT PAS PARTIR RESTE LÀ, grisé, avec sa raison.
 *  Le cliquer dit la phrase entière : « prévoir un message d'erreur ». */
function choisir(
  d: Dependances,
  mien: MonMarche,
  surChoix: (p: MonPokemon | null, erreur: string | null) => void,
): HTMLElement {
  const { doc } = d;
  const bloc = el(doc, "div", "wm-marche__choix");
  const rangs = [...new Set(mien.pokemon.map((p) => p.rang))];
  let rang = rangs[0] ?? "";
  let filtre = "";
  let choisi: string | null = null;

  const tete = el(doc, "div", "wm-marche__rangs");
  const grille = el(doc, "div", "wm-marche__grille");
  const rien = el(doc, "p", "wm-marche__mot", "Aucun Pokémon de ce nom.");

  const cartes = mien.pokemon.map((p) => {
    const b = el(doc, "button", "wm-marche__carte");
    b.type = "button";
    if (p.empeche !== null) {
      //  `aria-disabled` ET PAS `disabled` : il doit rester cliquable
      //  pour dire pourquoi.
      b.setAttribute("aria-disabled", "true");
    }
    b.append(sprite(d, p.especeId), el(doc, "b", "wm-marche__carte-nom", nomDe(p)));
    b.append(el(
      doc,
      "span",
      "wm-marche__carte-dit",
      p.empeche === null ? `niv. ${p.niveau}` : pourquoiPas(p.empeche),
    ));
    b.addEventListener("click", () => {
      if (p.empeche !== null) return surChoix(null, erreurPour(p));
      choisi = p.id;
      montrer();
      surChoix(p, null);
    });
    grille.append(b);
    return { p, b };
  });

  const onglets = rangs.map((r) => {
    const b = el(doc, "button", "wm-marche__onglet", r);
    b.type = "button";
    b.addEventListener("click", () => {
      rang = r;
      filtre = "";
      cherche.value = "";
      montrer();
    });
    if (rangs.length > 1) tete.append(b);
    return { r, b };
  });
  const cherche = el(doc, "input", "wm-marche__champ wm-marche__chercher");
  cherche.type = "search";
  cherche.placeholder = "Chercher un Pokémon";
  cherche.setAttribute("aria-label", "Chercher un de mes Pokémon");
  cherche.addEventListener("input", () => {
    filtre = cherche.value.trim().toLowerCase();
    montrer();
  });
  if (mien.pokemon.length > 12) tete.append(cherche);

  function montrer(): void {
    let vus = 0;
    for (const { p, b } of cartes) {
      const la = filtre === ""
        ? p.rang === rang
        : `${nomDe(p)} ${p.espece}`.toLowerCase().includes(filtre);
      b.hidden = !la;
      if (la) vus += 1;
      b.setAttribute("aria-pressed", p.id === choisi ? "true" : "false");
    }
    for (const { r, b } of onglets) {
      b.setAttribute("aria-pressed", filtre === "" && r === rang ? "true" : "false");
    }
    rien.hidden = vus > 0;
  }

  if (tete.childElementCount > 0) bloc.append(tete);
  bloc.append(grille, rien);
  montrer();
  return bloc;
}

// ── une annonce ─────────────────────────────────────────────────────

/** Les deux côtés : ce qu'il propose, ce qu'il veut. */
function faceAFace(d: Dependances, a: Annonce): HTMLElement {
  const { doc } = d;
  const rangee = el(doc, "div", "wm-marche__face");

  const gauche = el(doc, "div", "wm-marche__cote");
  gauche.append(sprite(d, a.carte.especeId));
  const dit = el(doc, "div", "wm-marche__dit");
  const faits = el(doc, "p", "wm-marche__faits wm-marche__faits--types");
  faits.append(
    el(doc, "span", "", faitsDe({ ...a.carte, types: [] })),
    ...a.carte.types.map((t) => pastille(doc, t)),
  );
  dit.append(el(doc, "p", "wm-marche__nom", nomDe(a.carte)), faits);
  const par = el(doc, "p", "wm-marche__faits", "par ");
  if (a.forumUserId === d.moi) par.append(el(doc, "b", "wm-marche__qui", "toi"));
  else {
    const lien = el(doc, "a", "wm-marche__qui", a.pseudo);
    lien.href = `/u${a.forumUserId}`;
    par.append(lien);
  }
  dit.append(par);
  gauche.append(dit);

  const sorte = el(doc, "p", `wm-marche__sorte wm-marche__sorte--${a.sorte}`);
  sorte.append(signe(doc, a.sorte), SORTES[a.sorte].titre);

  const droite = el(doc, "div", "wm-marche__cote");
  if (a.voeuEspeceId !== null) droite.append(sprite(d, a.voeuEspeceId, true));
  const { quoi, detail } = contreQuoi(a);
  const veut = el(doc, "div", "wm-marche__dit");
  veut.append(el(doc, "p", "wm-marche__nom", quoi));
  const sous = a.sorte === "vente" && d.mien !== null && a.forumUserId !== d.moi
    ? `tu as ${pokedollars(d.mien.pokedollars)}`
    : detail;
  if (sous !== "") veut.append(el(doc, "p", "wm-marche__faits", sous));
  droite.append(veut);

  rangee.append(gauche, sorte, droite);
  return rangee;
}

function ligneDAnnonce(d: Dependances, a: Annonce): HTMLElement {
  const { doc } = d;
  const li = el(doc, "li", "wm-marche__ligne");
  li.dataset.wmAnnonce = a.id;
  const face = faceAFace(d, a);
  li.append(face);
  if (a.mot !== "") li.append(el(doc, "p", "wm-marche__citation", a.mot));

  if (d.brouillon === null || d.moi === null) return li;
  const action = el(doc, "div", "wm-marche__action");
  face.append(action);
  const ecrit = el(doc, "p", "wm-marche__avis", "");
  ecrit.setAttribute("role", "status");
  ecrit.hidden = true;
  li.append(ecrit);
  const poser = (g: Geste): void => {
    const { dit, ok } = ajouterALaReponse(d, g);
    ecrit.textContent = dit;
    ecrit.dataset.wmTon = ok ? "oui" : "non";
    ecrit.hidden = false;
    pose = ok ? g : null;
  };
  //  RETIRÉ DU RÉCAPITULATIF, la ligne cesse de dire « Ajouté ».
  let pose: Geste | null = null;
  d.brouillon?.surChangement(() => {
    if (pose === null || d.brouillon === null) return;
    const gestes = gestesDeLaReponse(d.brouillon.lire());
    if (enlever(gestes, pose).length === gestes.length) ecrit.hidden = true;
  });

  if (a.forumUserId === d.moi) {
    if (a.propositions > 0) {
      const n = a.propositions;
      action.append(el(
        doc,
        "p",
        "wm-marche__faits",
        `${n} proposition${n > 1 ? "s" : ""} plus bas`,
      ));
    }
    action.append(bouton(
      doc,
      "Retirer",
      () => poser({ quoi: "retire", annonceId: a.id, carte: carteDuMessage(a.carte) }),
      "creux",
    ));
    return li;
  }

  if (a.sorte !== "echange") {
    const manque = a.sorte === "vente" && d.mien !== null ? a.prix - d.mien.pokedollars : 0;
    const b = bouton(
      doc,
      manque > 0
        ? `Il te manque ${pokedollars(manque)}`
        : a.sorte === "vente"
        ? "Acheter"
        : "Le demander",
      () =>
        poser({
          quoi: "prend",
          annonceId: a.id,
          carte: carteDuMessage(a.carte),
          prix: a.prix,
          pseudo: a.pseudo,
        }),
    );
    b.disabled = manque > 0;
    action.append(b);
    return li;
  }

  let tiroir: HTMLElement | null = null;
  const ouvrir = bouton(doc, "Proposer un échange", () => {
    if (tiroir !== null) {
      tiroir.remove();
      tiroir = null;
    } else {
      tiroir = tiroirDEchange(d, a, poser);
      li.insertBefore(tiroir, ecrit);
    }
    ouvrir.textContent = tiroir === null ? "Proposer un échange" : "Fermer";
    ouvrir.classList.toggle("wm-marche__bouton--plein", tiroir === null);
    ouvrir.classList.toggle("wm-marche__bouton--creux", tiroir !== null);
    ouvrir.setAttribute("aria-expanded", tiroir === null ? "false" : "true");
  });
  ouvrir.setAttribute("aria-expanded", "false");
  action.append(ouvrir);
  return li;
}

/** « Lequel tu donnes ? », sous l'annonce. */
function tiroirDEchange(
  d: Dependances,
  a: Annonce,
  poser: (g: Geste) => void,
): HTMLElement {
  const { doc, mien } = d;
  const bloc = el(doc, "div", "wm-marche__tiroir");
  if (mien === null) {
    bloc.append(sansCarnet(doc));
    return bloc;
  }
  bloc.append(el(doc, "p", "wm-marche__question", "Lequel tu donnes ?"));
  let choisi: MonPokemon | null = null;
  const pied = el(doc, "div", "wm-marche__pied");
  const avis = el(doc, "p", "wm-marche__avis", "");
  avis.setAttribute("role", "status");
  const ok = bouton(doc, "Ajouter à ma réponse", () => {
    if (choisi === null) return;
    poser({
      quoi: "propose",
      annonceId: a.id,
      pokemonId: choisi.id,
      carte: carteDuMessage(choisi),
      contre: carteDuMessage(a.carte),
      pseudo: a.pseudo,
    });
  });
  ok.disabled = true;
  bloc.append(choisir(d, mien, (p, erreur) => {
    if (p !== null) choisi = p;
    ok.disabled = choisi === null;
    avis.textContent = erreur ?? (choisi === null ? "" : avisSur(a, choisi));
    avis.dataset.wmTon = erreur !== null
      ? "non"
      : choisi !== null && correspond(a, choisi) === true
      ? "oui"
      : "";
  }));
  pied.append(avis, ok);
  bloc.append(pied);
  return bloc;
}

function sansCarnet(doc: Document): HTMLElement {
  return el(
    doc,
    "p",
    "wm-marche__mot",
    "Connecte ton carnet de bord sur ce navigateur pour voir tes Pokémon ici.",
  );
}

// ── proposer un des siens ───────────────────────────────────────────

function formulaire(d: Dependances, mien: MonMarche, fermer: () => void): HTMLElement {
  const { doc } = d;
  const f = el(doc, "div", "wm-marche__formulaire");
  let choisi: MonPokemon | null = null;
  let sorte: Sorte = "echange";
  let veut: Voeu["quoi"] = "espece";

  const avis = el(doc, "p", "wm-marche__avis", "");
  avis.setAttribute("role", "status");
  const dire = (quoi: string, ton: "oui" | "non" | ""): void => {
    avis.textContent = quoi;
    avis.dataset.wmTon = ton;
  };

  const question = (mot: string): HTMLElement => el(doc, "p", "wm-marche__question", mot);
  const groupe = <T extends string>(
    options: readonly (readonly [T, string])[],
    lire: () => T,
    poser: (v: T) => void,
  ): HTMLElement => {
    const g = el(doc, "div", "wm-marche__options");
    const bs = options.map(([v, mot]) => {
      const b = el(doc, "button", "wm-marche__onglet", mot);
      b.type = "button";
      b.addEventListener("click", () => {
        poser(v);
        for (const x of bs) x.b.setAttribute("aria-pressed", x.v === lire() ? "true" : "false");
        rafraichir();
      });
      b.setAttribute("aria-pressed", v === lire() ? "true" : "false");
      g.append(b);
      return { v, b };
    });
    return g;
  };
  const champ = (mot: string, entree: HTMLElement): HTMLElement => {
    const l = el(doc, "label", "wm-marche__etiquette", mot);
    entree.classList.add("wm-marche__champ");
    entree.addEventListener("input", () => rafraichir());
    l.append(entree);
    return l;
  };
  const nombre = (max: number, valeur = ""): HTMLInputElement => {
    const i = el(doc, "input");
    i.type = "number";
    i.min = "1";
    i.max = String(max);
    i.value = valeur;
    return i;
  };

  const espece = el(doc, "input");
  espece.type = "text";
  espece.setAttribute("list", "wm-marche-especes");
  espece.autocomplete = "off";
  const especes = el(doc, "datalist");
  especes.id = "wm-marche-especes";
  for (const nom of d.especes.values()) {
    const o = el(doc, "option");
    o.value = nom;
    especes.append(o);
  }
  const niveau = nombre(100, "1");
  const type = el(doc, "select");
  for (const [v, nom] of LES_TYPES) {
    const o = el(doc, "option", "", nom);
    o.value = v;
    type.append(o);
  }
  const prix = nombre(PRIX_MAX);
  const mot = el(doc, "textarea");
  mot.rows = 2;
  mot.maxLength = MOT_MAX;

  const blocEspece = el(doc, "div", "wm-marche__champs");
  blocEspece.append(champ("Quel Pokémon", espece), champ("Niveau minimum", niveau), especes);
  const blocType = el(doc, "div", "wm-marche__champs");
  blocType.append(champ("Quel type", type));
  const blocVoeu = el(doc, "div", "wm-marche__groupe");
  blocVoeu.append(
    question("En échange de"),
    groupe<Voeu["quoi"]>(
      [["espece", "Un Pokémon précis"], ["type", "Un type"], ["tout", "Je regarde tout"]],
      () => veut,
      (v) => veut = v,
    ),
    blocEspece,
    blocType,
  );
  const blocPrix = el(doc, "div", "wm-marche__champs");
  blocPrix.append(champ("À quel prix, en ₽", prix));

  const apercu = el(doc, "div", "wm-marche__apercu");
  //  LE FORMULAIRE RESTE OUVERT, vidé de son Pokémon : on enchaîne avec
  //  le suivant. Le prix et le souhait restent, ils servent souvent deux
  //  fois.
  const ok = bouton(doc, "Ajouter à ma réponse", () => {
    const g = geste();
    if (typeof g === "string") return dire(g, "non");
    const { dit, ok } = ajouterALaReponse(d, g);
    if (!ok) return dire(dit, "non");
    const nom = choisi === null ? "" : nomDe(choisi);
    choisi = null;
    mot.value = "";
    choix.replaceWith(choix = nouveauChoix());
    rafraichir();
    dire(`${nom} est dans ta réponse. Tu peux en ajouter un autre, ou l'envoyer.`, "oui");
  });

  /** Le geste, ou ce qui manque pour l'écrire. */
  function geste(): Geste | string {
    if (choisi === null) return "Choisis d'abord un Pokémon.";
    const combien = Number(prix.value);
    if (sorte === "vente" && !(Number.isInteger(combien) && combien >= 1)) {
      return "Écris un prix.";
    }
    if (sorte === "vente" && combien > PRIX_MAX) {
      return `Le prix ne peut pas dépasser ${pokedollars(PRIX_MAX)}.`;
    }
    let voeu: Voeu = { quoi: "tout" };
    if (sorte === "echange" && veut === "type") voeu = { quoi: "type", type: type.value };
    if (sorte === "echange" && veut === "espece") {
      const especeId = especeDite(espece.value, d.especes);
      if (especeId === null) {
        return espece.value.trim() === ""
          ? "Écris le Pokémon que tu cherches, ou choisis « Je regarde tout »."
          : `« ${espece.value.trim()} » n'est pas un Pokémon que je connais. Prends-le dans la liste.`;
      }
      const n = Math.round(Number(niveau.value));
      voeu = { quoi: "espece", especeId, niveau: Math.min(100, Math.max(1, n || 1)) };
    }
    return {
      quoi: "annonce",
      sorte,
      pokemonId: choisi.id,
      carte: carteDuMessage(choisi),
      voeu,
      prix: sorte === "vente" ? combien : 0,
      mot: mot.value.replace(/\s+/g, " ").trim(),
    };
  }

  function rafraichir(): void {
    blocVoeu.hidden = sorte !== "echange";
    blocEspece.hidden = veut !== "espece";
    blocType.hidden = veut !== "type";
    blocPrix.hidden = sorte !== "vente";
    dire("", "");
    apercu.replaceChildren();
    if (choisi === null) return;
    const vu = especeDite(espece.value, d.especes);
    apercu.append(el(doc, "p", "wm-marche__question", "Ce que verront les autres"));
    const boite = el(doc, "div", "wm-marche__ligne");
    boite.append(faceAFace({ ...d, mien: null }, {
      id: "",
      messageId: 0,
      sorte,
      pseudo: "",
      forumUserId: d.moi ?? 0,
      carte: choisi,
      voeuEspeceId: sorte === "echange" && veut === "espece" ? vu : null,
      voeuEspece: sorte === "echange" && veut === "espece"
        ? (vu === null ? "…" : d.especes.get(vu) ?? "…")
        : null,
      voeuNiveau: Number(niveau.value) || 1,
      voeuType: sorte === "echange" && veut === "type" ? type.value : null,
      prix: Number(prix.value) || 0,
      mot: "",
      jusquAu: "",
      propositions: 0,
    }));
    const dit = mot.value.trim();
    if (dit !== "") boite.append(el(doc, "p", "wm-marche__citation", dit));
    apercu.append(boite);
  }

  const nouveauChoix = (): HTMLElement =>
    choisir(d, mien, (p, erreur) => {
      if (p !== null) choisi = p;
      rafraichir();
      if (erreur !== null) dire(erreur, "non");
    });
  let choix = nouveauChoix();

  const pied = el(doc, "div", "wm-marche__pied");
  pied.append(avis, bouton(doc, "Fermer", fermer, "creux"), ok);
  f.append(
    question("Lequel ?"),
    choix,
    question("Je veux"),
    groupe<Sorte>(
      (["echange", "vente", "don"] as const).map((s) => [s, SORTES[s].choix] as const),
      () => sorte,
      (s) => sorte = s,
    ),
    blocVoeu,
    blocPrix,
    champ("Un mot, si tu veux", mot),
    apercu,
    pied,
    el(
      doc,
      "p",
      "wm-marche__mot",
      "L'annonce tient trente jours. Pendant ce temps, il reste avec toi mais ne peut pas partir en pension.",
    ),
  );
  rafraichir();
  return f;
}

// ── le tableau ──────────────────────────────────────────────────────

/** Pose le tableau dans le premier message. Rend `false` s'il n'y est
 *  pas (une page 2, un autre sujet). */
export function poserLeTableauDuMarche(d: Dependances): boolean {
  const { doc } = d;
  const cible = doc.querySelector<HTMLElement>(TABLEAU);
  if (cible === null) return false;
  cible.replaceChildren();
  cible.classList.add("wm-marche");

  const { annonces } = d.etat;
  type Filtre = Sorte | "tout" | "mien";
  let filtre: Filtre = "tout";
  const garde: Record<Filtre, (a: Annonce) => boolean> = {
    tout: () => true,
    echange: (a) => a.sorte === "echange",
    vente: (a) => a.sorte === "vente",
    don: (a) => a.sorte === "don",
    mien: (a) => a.forumUserId === d.moi,
  };
  const mots: readonly (readonly [Filtre, string])[] = [
    ["tout", "Tout"],
    ["echange", "Échanges"],
    ["vente", "Ventes"],
    ["don", "Dons"],
    ...(d.moi === null ? [] : [["mien", "Les miennes"] as const]),
  ];

  const tete = el(doc, "div", "wm-marche__tete");
  const filtres = el(doc, "div", "wm-marche__options");
  const boutons = mots.map(([f, mot]) => {
    const b = el(doc, "button", "wm-marche__onglet", mot);
    b.type = "button";
    b.append(el(doc, "span", "wm-marche__compte", String(annonces.filter(garde[f]).length)));
    b.addEventListener("click", () => {
      filtre = f;
      montrer();
    });
    filtres.append(b);
    return { f, b };
  });
  if (annonces.length > 0) tete.append(filtres);

  const place = el(doc, "div");
  if (d.brouillon !== null && d.moi !== null) {
    let ouvert = false;
    const proposer = bouton(doc, "Proposer un de mes Pokémon", () => basculer());
    const basculer = (): void => {
      ouvert = !ouvert;
      place.replaceChildren(
        ...(ouvert
          ? [d.mien === null ? sansCarnet(doc) : formulaire(d, d.mien, basculer)]
          : []),
      );
      proposer.setAttribute("aria-expanded", ouvert ? "true" : "false");
      proposer.hidden = ouvert && d.mien !== null;
    };
    proposer.setAttribute("aria-expanded", "false");
    tete.append(proposer);
  }

  const ul = el(doc, "ul", "wm-marche__liste");
  const lignes = annonces.map((a) => {
    const li = ligneDAnnonce(d, a);
    ul.append(li);
    return { a, li };
  });
  const vide = el(doc, "p", "wm-marche__mot", "");
  function montrer(): void {
    let vus = 0;
    for (const { a, li } of lignes) {
      li.hidden = !garde[filtre](a);
      if (!li.hidden) vus += 1;
    }
    for (const { f, b } of boutons) {
      b.setAttribute("aria-pressed", f === filtre ? "true" : "false");
    }
    vide.hidden = vus > 0;
    vide.textContent = annonces.length === 0
      ? "Personne ne propose de Pokémon pour l'instant."
      : filtre === "mien"
      ? "Tu n'as aucune annonce en cours."
      : "Rien de ce côté pour l'instant.";
  }
  cible.append(tete, place, ul, vide);
  if (d.brouillon !== null) cible.append(recapitulatif(d, d.brouillon));
  montrer();
  return true;
}

/** Quand la base n'a pas répondu : le dire vaut mieux qu'un trou. */
export function direQueLeMarcheEstFerme(doc: Document): void {
  const cible = doc.querySelector<HTMLElement>(TABLEAU);
  if (cible === null) return;
  cible.classList.add("wm-marche");
  cible.replaceChildren(
    el(
      doc,
      "p",
      "wm-marche__mot",
      "Le tableau n'a pas pu être lu. Recharge la page dans un moment.",
    ),
  );
}

// ── les messages ────────────────────────────────────────────────────

export type GesteDeLaPage = {
  readonly corps: Element;
  readonly id: number;
  readonly rang: number;
  readonly geste: Geste;
  /** Le marqueur masqué : la carte prend sa place dans le message. */
  readonly marqueur: Element | null;
};

/** Les gestes de la page : leur corps de message, leur numéro et leur
 *  place dedans. Ce qui est CITÉ ne compte pas ; ce qui est abîmé garde
 *  sa place, comme pour la relève. */
export function messagesDuMarche(doc: Document): readonly GesteDeLaPage[] {
  return [...doc.querySelectorAll(CORPS)].flatMap((corps) => {
    const id = /^p(\d+)$/.exec(corps.closest(".post")?.id ?? "");
    if (id === null) return [];
    const marqueurs = [...corps.querySelectorAll(".wm-marqueur")]
      .filter((m) =>
        m.closest("blockquote") === null && (m.textContent ?? "").includes("[[WM-MARCHE:")
      );
    const texte = marqueurs.map((m) => m.textContent ?? "").join("");
    return lireLesGestes(texte).flatMap((geste, i) =>
      geste === "illisible" ? [] : [{
        corps,
        id: Number(id[1]),
        rang: i + 1,
        geste,
        marqueur: marqueurs[i] ?? null,
      }]
    );
  });
}

const seul = (t: string): string => t.replace(/\s+/g, " ").trim();

/** Retire du regard la phrase que la carte redit, et les sauts de ligne
 *  autour. CE QUE LE JOUEUR A ÉCRIT LUI-MÊME RESTE : seule la phrase
 *  exacte de nos boutons s'en va. */
function cacherLaPhrase(doc: Document, marqueur: Element, phrase: string): void {
  const vide = (n: ChildNode | null): n is ChildNode =>
    n !== null &&
    (n.nodeName === "BR" || (n.nodeType === 3 && seul(n.textContent ?? "") === ""));
  const cacher = (n: ChildNode): void => {
    const cache = el(doc, "span", "wm-troc__cache");
    n.replaceWith(cache);
    cache.append(n);
  };
  const sauts = (depart: Node, sens: "previousSibling" | "nextSibling"): Node | null => {
    let n = depart[sens] as ChildNode | null;
    while (vide(n)) {
      const suivant = n[sens] as ChildNode | null;
      cacher(n);
      n = suivant;
    }
    return n;
  };
  sauts(marqueur, "nextSibling");
  const texte = sauts(marqueur, "previousSibling");
  if (texte === null || texte.nodeType !== 3) return;
  const lu = seul(texte.textContent ?? "");
  if (!lu.endsWith(seul(phrase))) return;
  const reste = lu.slice(0, lu.length - seul(phrase).length).trim();
  if (reste !== "" && !reste.startsWith("@")) return;
  const avant = texte.previousSibling;
  const cache = el(doc, "span", "wm-troc__cache", texte.textContent ?? "");
  (texte as ChildNode).replaceWith(cache);
  //  LA MENTION est un lien à part, posé par le forum : la carte nomme
  //  déjà la personne.
  if (avant !== null && avant.nodeType === 1 && (avant.textContent ?? "").startsWith("@")) {
    const lien = el(doc, "span", "wm-troc__cache");
    (avant as ChildNode).replaceWith(lien);
    lien.append(avant);
    sauts(lien, "previousSibling");
  } else sauts(cache, "previousSibling");
}

/** Où poser la carte : à la suite de la précédente si rien de visible ne
 *  les sépare, sinon dans une nouvelle rangée. */
function rangeePour(doc: Document, corps: Element, marqueur: Element | null): Element {
  if (marqueur === null) {
    const bout = el(doc, "div", "wm-trocs");
    corps.append(bout);
    return bout;
  }
  let n = marqueur.previousSibling;
  while (n !== null) {
    const classe = n.nodeType === 1 ? (n as Element).classList : null;
    if (classe?.contains("wm-trocs")) return n as Element;
    const invisible = classe?.contains("wm-troc__cache") || classe?.contains("wm-marqueur") ||
      (n.nodeType === 3 && seul(n.textContent ?? "") === "");
    if (!invisible) break;
    n = n.previousSibling;
  }
  const rangee = el(doc, "div", "wm-trocs");
  marqueur.after(rangee);
  return rangee;
}

/** Un côté de la carte : une image ronde, un nom, un détail. */
type Cote = {
  readonly titre?: string;
  readonly rond: HTMLElement;
  readonly nom: string;
  readonly sous?: string;
};

/** Dessine la carte de chaque geste du marché. Rend leur nombre. */
export function dessinerLesTrocs(d: Dependances): number {
  const { doc } = d;
  const nom = (c: CarteDuMessage): string => c.surnom ?? d.especes.get(c.especeId) ?? "Pokémon";
  const pokemon = (c: CarteDuMessage, titre?: string): Cote => ({
    titre,
    rond: sprite(d, c.especeId),
    nom: nom(c),
    sous: faitsDe({
      ...c,
      espece: d.especes.get(c.especeId) ?? "Pokémon",
      types: [],
      chromatique: false,
    }),
  });
  const rond = (glyphe: string, classe = "creux"): HTMLElement => {
    const r = el(doc, "span", `wm-marche__cadre wm-marche__cadre--${classe}`, glyphe);
    r.setAttribute("aria-hidden", "true");
    return r;
  };
  const argent = (prix: number, sous?: string): Cote => ({
    rond: rond("₽", "argent"),
    nom: pokedollars(prix),
    sous,
  });
  const voulu = (v: Extract<Geste, { quoi: "annonce" }>["voeu"]): Cote => {
    if (v.quoi === "espece") {
      return {
        rond: sprite(d, v.especeId, true),
        nom: d.especes.get(v.especeId) ?? "Pokémon",
        sous: v.niveau > 1 ? `à partir du niveau ${v.niveau}` : "peu importe le niveau",
      };
    }
    if (v.quoi === "tout") {
      return { rond: rond("?"), nom: "Ouvert à tout", sous: "fais-lui une proposition" };
    }
    const r = rond("?");
    r.style.color = `var(--wm-type-${v.type}-texte)`;
    r.style.background = `var(--wm-type-${v.type}-fond)`;
    return { rond: r, nom: `Un type ${nomDuType(v.type)}`, sous: "n'importe lequel" };
  };
  const poserLeCote = (c: Cote): HTMLElement => {
    const bloc = el(doc, "div", "wm-troc__cote");
    const dit = el(doc, "div", "wm-troc__dit");
    if (c.titre !== undefined) dit.append(el(doc, "p", "wm-marche__faits", c.titre));
    dit.append(el(doc, "p", "wm-marche__nom", c.nom));
    if (c.sous !== undefined && c.sous !== "") {
      dit.append(el(doc, "p", "wm-marche__faits", c.sous));
    }
    bloc.append(c.rond, dit);
    return bloc;
  };

  let posees = 0;
  const lus = messagesDuMarche(doc);
  //  DÉJÀ DESSINÉS : relevé avant de commencer, un message peut porter
  //  plusieurs cartes.
  const faits = new Set(
    lus.map((l) => l.corps).filter((c) => c.querySelector(".wm-troc") !== null),
  );
  for (const { corps, id, rang, geste: g, marqueur } of lus) {
    if (faits.has(corps)) continue;
    const auteur = lecteurDePseudos(doc)(id) ?? "";
    let sorte: Sorte = "echange";
    let titre: string;
    let cotes: readonly Cote[];
    switch (g.quoi) {
      case "annonce":
        sorte = g.sorte;
        titre = { echange: "À échanger", vente: "À vendre", don: "À donner" }[g.sorte];
        cotes = [
          pokemon(g.carte),
          g.sorte === "vente"
            ? argent(g.prix, "au premier qui l'achète")
            : g.sorte === "don"
            ? { rond: rond("♡", "don"), nom: "Offert", sous: "au premier qui le demande" }
            : voulu(g.voeu),
        ];
        break;
      case "propose":
        titre = `Proposition à ${g.pseudo}`;
        cotes = [pokemon(g.carte, "Je donne"), pokemon(g.contre, "Je voudrais")];
        break;
      case "prend":
        sorte = g.prix > 0 ? "vente" : "don";
        titre = g.prix > 0 ? `Achat à ${g.pseudo}` : `Demande à ${g.pseudo}`;
        cotes = [
          pokemon(g.carte),
          g.prix > 0 ? argent(g.prix) : { rond: rond("♡", "don"), nom: "Offert" },
        ];
        break;
      case "repond":
        titre = g.reponse === "accepte"
          ? `J'accepte l'échange de ${g.pseudo}`
          : `Je refuse l'échange de ${g.pseudo}`;
        cotes = [
          pokemon(g.carte, g.reponse === "accepte" ? "Je reçois" : "Non merci"),
          pokemon(g.contre, g.reponse === "accepte" ? "Je donne" : "Je garde"),
        ];
        break;
      case "retire":
        titre = "Je retire mon annonce";
        cotes = [pokemon(g.carte)];
    }

    const carte = el(doc, "div", `wm-troc wm-troc--${sorte}`);
    const tete = el(doc, "div", "wm-troc__tete");
    tete.append(el(doc, "p", "wm-troc__titre", titre));
    const face = el(doc, "div", "wm-troc__face");
    face.append(poserLeCote(cotes[0]));
    if (cotes.length > 1) {
      //  LE « ₽ » ET LE CŒUR SONT DÉJÀ DANS LE ROND DE DROITE.
      face.append(signe(doc, sorte, sorte === "don" ? "→" : "⇄"), poserLeCote(cotes[1]));
    }
    carte.append(tete, face);
    if (g.quoi === "annonce" && g.mot !== "") {
      carte.append(el(doc, "p", "wm-marche__citation", g.mot));
    }

    const vu = d.etat.messages.get(clefDuGeste(id, rang)) ?? null;
    const etat = etatDit(g, vu?.etat ?? null);
    //  SEULE LA PERSONNE CONCERNÉE VOIT LES DEUX BOUTONS. Et ce n'est que
    //  de l'affichage : la base vérifie qui a posté la réponse.
    if (
      g.quoi === "propose" && vu?.etat === "attend" && vu.reponseDe !== null &&
      vu.reponseDe === d.moi && d.brouillon !== null
    ) {
      const pied = el(doc, "div", "wm-marche__pied");
      const dit = el(doc, "p", "wm-marche__avis", "C'est à toi de répondre.");
      dit.setAttribute("role", "status");
      const repondre = (reponse: "accepte" | "refuse") => (): void => {
        const { dit: mot } = ajouterALaReponse(d, {
          quoi: "repond",
          reponse,
          propositionId: id,
          propositionRang: rang,
          carte: g.carte,
          contre: g.contre,
          pseudo: auteur,
        });
        //  SANS Y EMMENER : il y a peut-être une autre proposition à
        //  laquelle répondre dans le même message.
        dit.textContent = mot;
      };
      pied.append(
        dit,
        bouton(doc, "Accepter", repondre("accepte")),
        bouton(doc, "Refuser", repondre("refuse"), "creux"),
      );
      carte.append(pied);
    } else if (etat.length > 0 && etat.length <= 20) {
      //  UN ÉTAT COURT TIENT DANS LE BANDEAU, sans prendre une ligne.
      tete.append(el(doc, "p", "wm-troc__etat", etat.replace(/\.$/, "")));
    } else if (etat !== "") {
      const pied = el(doc, "div", "wm-marche__pied");
      pied.append(el(doc, "p", "wm-marche__avis", etat));
      carte.append(pied);
    }

    if (marqueur !== null) cacherLaPhrase(doc, marqueur, phraseDuGeste(g, nommer(d)));
    rangeePour(doc, corps, marqueur).append(carte);
    //  DÉJÀ TRAITÉ : le compte à rebours de la relève n'a plus rien à
    //  annoncer, et il finirait par conseiller d'appeler le staff.
    if (vu !== null && vu.etat !== INCONNU) {
      corps.closest(".post")?.querySelector(".wm-attente")?.remove();
    }
    posees += 1;
  }
  return posees;
}
