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
//  Chaque bouton écrit dans la réponse rapide et y amène. C'est lui qui
//  envoie, et c'est la relève qui déplace le Pokémon.
// ════════════════════════════════════════════════════════════════════

import {
  type CarteDuMessage,
  type Geste,
  lireLeGeste,
  MOT_MAX,
  PRIX_MAX,
  type Sorte,
  type Voeu,
} from "../../domaine/marche.ts";
import {
  type Annonce,
  avisSur,
  contreQuoi,
  correspond,
  erreurPour,
  especeDite,
  etatDit,
  type EtatDuMarche,
  faitsDe,
  INCONNU,
  LES_TYPES,
  type MonMarche,
  type MonPokemon,
  nomDe,
  nomDuType,
  poserDansLaReponse,
  pourquoiPas,
  texteDuGeste,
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

const carteDuMessage = (c: CarteDuMessage): CarteDuMessage => ({
  especeId: c.especeId,
  niveau: c.niveau,
  sexe: c.sexe,
  surnom: c.surnom,
});

/** Écrit le geste dans la réponse et y amène le joueur. */
function ecrire(d: Dependances, geste: Geste): void {
  const b = d.brouillon;
  if (b === null) return;
  b.ecrire(
    poserDansLaReponse(b.lire(), texteDuGeste(geste, (id) => d.especes.get(id) ?? null)),
  );
  const cible = d.doc.querySelector<HTMLElement>("#quick_reply") ??
    d.doc.querySelector<HTMLElement>("#text_editor_textarea");
  cible?.scrollIntoView?.({ block: "center" });
  d.doc.querySelector<HTMLTextAreaElement>("#text_editor_textarea")?.focus?.();
}

const ECRIT = "C'est écrit dans ta réponse, en bas du sujet. Il ne reste qu'à l'envoyer.";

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
  dit.append(
    el(doc, "p", "wm-marche__nom", nomDe(a.carte)),
    el(doc, "p", "wm-marche__faits", faitsDe(a.carte)),
  );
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
  const signe = el(doc, "span", "wm-marche__signe", SORTES[a.sorte].signe);
  signe.setAttribute("aria-hidden", "true");
  sorte.append(signe, SORTES[a.sorte].titre);

  const droite = el(doc, "div", "wm-marche__cote");
  if (a.voeuEspeceId !== null) droite.append(sprite(d, a.voeuEspeceId, true));
  const { quoi, detail } = contreQuoi(a);
  const veut = el(doc, "div", "wm-marche__dit");
  veut.append(el(doc, "p", "wm-marche__nom", quoi));
  const sous = a.sorte === "vente" && d.mien !== null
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
    ecrire(d, g);
    ecrit.textContent = ECRIT;
    ecrit.hidden = false;
  };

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
  const ok = bouton(doc, "Écrire ma proposition", () => {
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
  const ok = bouton(doc, "Écrire mon annonce", () => {
    const g = geste();
    if (typeof g === "string") return dire(g, "non");
    ecrire(d, g);
    dire(ECRIT, "oui");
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

  const pied = el(doc, "div", "wm-marche__pied");
  pied.append(avis, bouton(doc, "Annuler", fermer, "creux"), ok);
  f.append(
    question("Lequel ?"),
    choisir(d, mien, (p, erreur) => {
      if (p !== null) choisi = p;
      rafraichir();
      if (erreur !== null) dire(erreur, "non");
    }),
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

/** Les messages du marché de la page : leur corps, leur geste et leur
 *  numéro. Ce qui est CITÉ ne compte pas. */
export function messagesDuMarche(
  doc: Document,
): readonly { readonly corps: Element; readonly id: number; readonly geste: Geste }[] {
  return [...doc.querySelectorAll(CORPS)].flatMap((corps) => {
    const marqueur = [...corps.querySelectorAll(".wm-marqueur")].find((m) =>
      (m.textContent ?? "").includes("[[WM-MARCHE:") && m.closest("blockquote") === null
    );
    const id = /^p(\d+)$/.exec(corps.closest(".post")?.id ?? "");
    if (marqueur === undefined || id === null) return [];
    const geste = lireLeGeste(marqueur.textContent ?? "");
    return geste === null || geste === "illisible" ? [] : [{ corps, id: Number(id[1]), geste }];
  });
}

/** Dessine la carte de chaque message du marché. Rend leur nombre. */
export function dessinerLesTrocs(d: Dependances): number {
  const { doc } = d;
  const nom = (c: CarteDuMessage): string => c.surnom ?? d.especes.get(c.especeId) ?? "Pokémon";
  const cote = (titre: string, c: CarteDuMessage, sous?: string): HTMLElement => {
    const bloc = el(doc, "div", "wm-marche__cote");
    const dit = el(doc, "div", "wm-marche__dit");
    dit.append(
      el(doc, "p", "wm-marche__titre", titre),
      el(doc, "p", "wm-marche__nom", nom(c)),
      el(
        doc,
        "p",
        "wm-marche__faits",
        sous ??
          faitsDe({
            ...c,
            espece: d.especes.get(c.especeId) ?? "Pokémon",
            types: [],
            chromatique: false,
          }),
      ),
    );
    bloc.append(sprite(d, c.especeId), dit);
    return bloc;
  };
  const mots = (titre: string, quoi: string, sous = ""): HTMLElement => {
    const bloc = el(doc, "div", "wm-marche__cote");
    const dit = el(doc, "div", "wm-marche__dit");
    dit.append(
      el(doc, "p", "wm-marche__titre", titre),
      el(doc, "p", "wm-marche__nom", quoi),
    );
    if (sous !== "") dit.append(el(doc, "p", "wm-marche__faits", sous));
    bloc.append(dit);
    return bloc;
  };

  let posees = 0;
  for (const { corps, id, geste: g } of messagesDuMarche(doc)) {
    if (corps.querySelector(".wm-troc") !== null) continue;
    const carte = el(doc, "div", "wm-troc");
    const face = el(doc, "div", "wm-troc__face");
    switch (g.quoi) {
      case "annonce": {
        const titre = { echange: "À échanger", vente: "À vendre", don: "À donner" }[g.sorte];
        face.append(cote(titre, g.carte));
        const v = g.voeu;
        if (g.sorte === "vente") face.append(mots("Pour", pokedollars(g.prix)));
        else if (g.sorte === "don") {
          face.append(mots("Contre", "Rien", "au premier qui le demande"));
        } else if (v.quoi === "espece") {
          face.append(cote(
            "Contre",
            { especeId: v.especeId, niveau: v.niveau, sexe: "inconnu", surnom: null },
            v.niveau > 1 ? `à partir du niveau ${v.niveau}` : "peu importe le niveau",
          ));
        } else {
          face.append(
            v.quoi === "type"
              ? mots("Contre", `Un type ${nomDuType(v.type)}`)
              : mots("Contre", "Ouvert à tout"),
          );
        }
        break;
      }
      case "propose":
        face.append(cote("Je donne", g.carte), cote("Je voudrais", g.contre));
        break;
      case "prend":
        face.append(
          cote(g.prix > 0 ? "J'achète" : "Je demande", g.carte),
          mots(g.prix > 0 ? "Pour" : "Offert par", g.prix > 0 ? pokedollars(g.prix) : g.pseudo),
        );
        break;
      case "repond":
        face.append(
          cote(g.reponse === "accepte" ? "J'accepte" : "Non merci", g.carte),
          cote(g.reponse === "accepte" ? "Je donne" : "Je garde", g.contre),
        );
        break;
      case "retire":
        face.append(cote("Je retire", g.carte));
    }
    carte.append(face);
    if (g.quoi === "annonce" && g.mot !== "") {
      carte.append(el(doc, "p", "wm-marche__citation", g.mot));
    }

    const vu = d.etat.messages.get(id) ?? null;
    const pied = el(doc, "div", "wm-marche__pied");
    const dit = el(doc, "p", "wm-marche__avis", etatDit(g, vu?.etat ?? null));
    pied.append(dit);
    //  SEULE LA PERSONNE CONCERNÉE VOIT LES DEUX BOUTONS. Et ce n'est que
    //  de l'affichage : la base vérifie qui a posté la réponse.
    if (
      g.quoi === "propose" && vu?.etat === "attend" && vu.reponseDe !== null &&
      vu.reponseDe === d.moi && d.brouillon !== null
    ) {
      const auteur = lecteurDePseudos(doc)(id) ?? "";
      const repondre = (reponse: "accepte" | "refuse") => (): void => {
        ecrire(d, {
          quoi: "repond",
          reponse,
          propositionId: id,
          carte: g.carte,
          contre: g.contre,
          pseudo: auteur,
        });
        dit.textContent = ECRIT;
      };
      dit.textContent = "C'est à toi de répondre.";
      pied.append(
        bouton(doc, "Accepter", repondre("accepte")),
        bouton(doc, "Refuser", repondre("refuse"), "creux"),
      );
    }
    carte.append(pied);
    corps.append(carte);
    //  DÉJÀ TRAITÉ : le compte à rebours de la relève n'a plus rien à
    //  annoncer, et il finirait par conseiller d'appeler le staff.
    if (vu !== null && vu.etat !== INCONNU) {
      corps.closest(".post")?.querySelector(".wm-attente")?.remove();
    }
    posees += 1;
  }
  return posees;
}
