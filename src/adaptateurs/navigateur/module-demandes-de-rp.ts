/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-demandes-de-rp.ts
//
//  COUVERT PAR : outils/demandes-de-rp.mjs
//
//  t311, « Demander un rp » : le tableau du premier message et le
//  formulaire au-dessus de la réponse rapide.
//
//  Le tableau se reconnaît à `[data-wm-demandes-rp]`, jamais à `t311`.
//  Le formulaire écrit le message, le joueur l'envoie, la relève le lit.
// ════════════════════════════════════════════════════════════════════
import { IDEE_MAX, type TypeDeRp, TYPES_DE_RP } from "../../domaine/demandes-de-rp.ts";
import {
  type CarteDeDemande,
  compter,
  depuisQuand,
  type Filtre,
  filtrer,
  gestesPossibles,
  messageDeLaDemande,
  NOM_DU_TYPE,
  parPartie,
  sujetColle,
} from "../../navigateur/demandes-de-rp.ts";
import { adresseDuSujet } from "../../navigateur/tableau-des-rp.ts";
import type { Brouillon } from "./editeur.ts";

export const TABLEAU = "[data-wm-demandes-rp]";
export const FORMULAIRE = "wm-demandes-rp-formulaire";

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  classe: string,
  texte?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

// ── le tableau ──────────────────────────────────────────────────────

export type DependancesDuTableau = {
  readonly doc: Document;
  /** `null` : la base n'a pas répondu. */
  readonly cartes: readonly CarteDeDemande[] | null;
  readonly moi: number | null;
  readonly maintenant: number;
  /** Vrai si la base a fait le geste. */
  readonly geste: (messageId: number, geste: "trouve" | "retire") => Promise<boolean>;
  /** Vrai s'il y a un formulaire à rejoindre sur la page. */
  readonly formulaire: boolean;
};

function initiales(pseudo: string): string {
  return pseudo.split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]).join("")
    .toUpperCase() ||
    "?";
}

function teinte(pseudo: string): number {
  let h = 0;
  for (const c of pseudo) h = (h * 31 + c.charCodeAt(0)) % 997;
  return h % 4;
}

function carte(
  d: DependancesDuTableau,
  c: CarteDeDemande,
  apres: (messageId: number, geste: "trouve" | "retire") => void,
): HTMLElement {
  const { doc } = d;
  const li = el(doc, "li", "wm-demandes-rp__carte");
  li.dataset.wmDemande = String(c.messageId);
  if (c.trouve) li.classList.add("wm-demandes-rp__carte--trouvee");
  if (d.moi !== null && d.moi === c.forumUserId) {
    li.classList.add("wm-demandes-rp__carte--mienne");
  }

  const qui = el(doc, "div", "wm-demandes-rp__qui");
  if (c.avatar !== null) {
    const img = el(doc, "img", "wm-demandes-rp__avatar");
    img.src = c.avatar;
    img.alt = "";
    img.loading = "lazy";
    qui.append(img);
  } else {
    qui.append(
      el(
        doc,
        "span",
        `wm-demandes-rp__avatar wm-demandes-rp__avatar--initiales wm-demandes-rp__avatar--${
          teinte(c.pseudo)
        }`,
        initiales(c.pseudo),
      ),
    );
  }
  const mots = el(doc, "div", "wm-demandes-rp__qui-mots");
  const nom = el(doc, "a", "wm-demandes-rp__nom", c.pseudo);
  nom.href = `/u${c.forumUserId}`;
  mots.append(
    nom,
    el(doc, "span", "wm-demandes-rp__depuis", depuisQuand(c.deposeLe, d.maintenant)),
  );
  qui.append(
    mots,
    el(
      doc,
      "span",
      `wm-demandes-rp__type wm-demandes-rp__type--${c.type}`,
      NOM_DU_TYPE[c.type],
    ),
  );
  li.append(qui);

  if (c.quoi === "partenaire") {
    if (c.contexte && c.idee !== "") {
      li.append(el(doc, "p", "wm-demandes-rp__mot", "Son idée de contexte"));
      const idee = el(doc, "p", "wm-demandes-rp__idee", c.idee);
      li.append(idee);
      //  UNE IDÉE LONGUE SE REPLIE, et se déplie d'un clic.
      if (c.idee.length > 260) {
        idee.classList.add("wm-demandes-rp__idee--repliee");
        const plus = el(doc, "button", "wm-demandes-rp__plus", "Lire la suite");
        plus.type = "button";
        plus.addEventListener("click", () => {
          const repliee = idee.classList.toggle("wm-demandes-rp__idee--repliee");
          plus.textContent = repliee ? "Lire la suite" : "Replier";
        });
        li.append(plus);
      }
    } else {
      li.append(
        el(doc, "p", "wm-demandes-rp__sans", "Pas d'idée de contexte : à inventer ensemble."),
      );
    }
  } else if (c.rpSujetId !== null) {
    const rp = el(doc, "a", "wm-demandes-rp__rp");
    rp.href = adresseDuSujet(c.rpSujetId);
    rp.append(el(doc, "b", "wm-demandes-rp__rp-titre", c.rpTitre || `Sujet t${c.rpSujetId}`));
    if (c.rpLieu !== "") rp.append(el(doc, "span", "wm-demandes-rp__rp-lieu", c.rpLieu));
    li.append(rp);
  }

  const pied = el(doc, "div", "wm-demandes-rp__pied");
  const dit = el(doc, "p", "wm-demandes-rp__dit");
  dit.setAttribute("aria-live", "polite");
  const gestes = gestesPossibles(c, d.moi);
  if (c.trouve) {
    pied.append(el(doc, "span", "wm-demandes-rp__trouve", "✓ A trouvé un partenaire"));
  } else if (gestes.length > 0) {
    for (const g of gestes) {
      const b = el(
        doc,
        "button",
        "wm-demandes-rp__bouton",
        g === "trouve" ? "J'ai trouvé" : "Retirer",
      );
      b.type = "button";
      b.dataset.wmGeste = g;
      b.addEventListener("click", () => {
        for (const x of pied.querySelectorAll("button")) {
          (x as HTMLButtonElement).disabled = true;
        }
        void d.geste(c.messageId, g).then((fait) => {
          if (!fait) {
            dit.textContent =
              "Ça n'a pas marché. Vérifie que ton carnet est connecté, et réessaie.";
            for (const x of pied.querySelectorAll("button")) {
              (x as HTMLButtonElement).disabled = false;
            }
            return;
          }
          apres(c.messageId, g);
        });
      });
      pied.append(b);
    }
  } else if (c.quoi === "partenaire") {
    const r = el(doc, "a", "wm-demandes-rp__lien", "Lui répondre →");
    r.href = `/post?p=${c.messageId}&mode=quote`;
    pied.append(r);
  } else if (c.rpSujetId !== null) {
    const r = el(doc, "a", "wm-demandes-rp__lien", "Rejoindre ce RP →");
    r.href = adresseDuSujet(c.rpSujetId);
    pied.append(r);
  }
  li.append(pied, dit);
  return li;
}

export function poserLeTableauDesDemandes(d: DependancesDuTableau): boolean {
  const ou = d.doc.querySelector<HTMLElement>(TABLEAU);
  if (ou === null) return false;
  ou.replaceChildren();
  if (d.cartes === null) {
    ou.append(
      el(
        d.doc,
        "p",
        "wm-demandes-rp__vide",
        "Le tableau ne se charge pas pour le moment. Recharge la page dans un instant.",
      ),
    );
    return true;
  }
  const cartes = [...d.cartes];
  let filtre: Filtre = "tout";

  const barre = el(d.doc, "div", "wm-demandes-rp__barre");
  const filtres = el(d.doc, "div", "wm-demandes-rp__filtres");
  filtres.setAttribute("role", "group");
  filtres.setAttribute("aria-label", "Filtrer par type de RP");
  barre.append(filtres);
  if (d.formulaire) {
    const deposer = el(d.doc, "a", "wm-demandes-rp__deposer", "＋ Déposer ma demande");
    deposer.href = `#${FORMULAIRE}`;
    barre.append(deposer);
  }
  const corps = el(d.doc, "div", "wm-demandes-rp__corps");
  ou.append(barre, corps);

  const peindre = () => {
    const n = compter(cartes);
    filtres.replaceChildren();
    for (const f of ["tout", ...TYPES_DE_RP] as Filtre[]) {
      const b = el(d.doc, "button", "wm-demandes-rp__filtre");
      b.type = "button";
      b.dataset.wmFiltre = f;
      b.setAttribute("aria-pressed", String(f === filtre));
      b.append(
        f === "tout" ? "Tout" : NOM_DU_TYPE[f],
        el(d.doc, "span", "wm-demandes-rp__compte", String(n[f])),
      );
      b.addEventListener("click", () => {
        filtre = f;
        peindre();
      });
      filtres.append(b);
    }
    corps.replaceChildren();
    const { partenaires, libres } = parPartie(filtrer(cartes, filtre));
    for (
      const [titre, liste, mot, vide] of [
        [
          "Cherchent un partenaire",
          partenaires,
          "demande",
          "Personne ne cherche de partenaire pour l'instant.",
        ],
        [
          "RP libres à rejoindre",
          libres,
          "sujet",
          "Aucun RP libre à rejoindre pour l'instant.",
        ],
      ] as const
    ) {
      const partie = el(d.doc, "section", "wm-demandes-rp__partie");
      const h = el(d.doc, "h3", "wm-demandes-rp__titre", titre);
      h.append(
        el(
          d.doc,
          "span",
          "wm-demandes-rp__combien",
          `${liste.length} ${mot}${liste.length > 1 ? "s" : ""}`,
        ),
      );
      partie.append(h);
      if (liste.length === 0) partie.append(el(d.doc, "p", "wm-demandes-rp__vide", vide));
      else {
        const ul = el(d.doc, "ul", "wm-demandes-rp__grille");
        for (const c of liste) ul.append(carte(d, c, apres));
        partie.append(ul);
      }
      corps.append(partie);
    }
  };
  //  APRÈS UN GESTE, LA LISTE CHANGE ET TOUT SE REPEINT : les compteurs
  //  suivent. Retirée, la carte part ; trouvée, elle reste, pâlie.
  const apres = (messageId: number, geste: "trouve" | "retire") => {
    const i = cartes.findIndex((c) => c.messageId === messageId);
    if (i < 0) return;
    if (geste === "retire") cartes.splice(i, 1);
    else cartes[i] = { ...cartes[i], trouve: true };
    peindre();
  };
  peindre();
  return true;
}

// ── le formulaire ───────────────────────────────────────────────────

export type DependancesDuFormulaire = {
  readonly doc: Document;
  readonly brouillon: Brouillon;
  readonly avatar: string | null;
  /** Le titre et le lieu d'un sujet, lus sur sa page. */
  readonly lireLeSujet: (
    sujetId: number,
  ) => Promise<{ titre: string; lieu: string; adresse: string } | null>;
};

function choix<T extends string>(
  doc: Document,
  nom: string,
  options: readonly (readonly [T, string])[],
  defaut: T,
): {
  readonly bloc: HTMLElement;
  readonly valeur: () => T;
  readonly surChange: (f: () => void) => void;
} {
  const bloc = el(doc, "div", "wm-demandes-rp__choix");
  bloc.setAttribute("role", "radiogroup");
  const ecouteurs: (() => void)[] = [];
  for (const [valeur, texte] of options) {
    const label = el(doc, "label", "wm-demandes-rp__option");
    const input = el(doc, "input", "wm-demandes-rp__radio");
    input.type = "radio";
    input.name = nom;
    input.value = valeur;
    input.checked = valeur === defaut;
    input.addEventListener("change", () => ecouteurs.forEach((f) => f()));
    label.append(input, el(doc, "span", "wm-demandes-rp__option-mot", texte));
    bloc.append(label);
  }
  return {
    bloc,
    valeur: () =>
      (bloc.querySelector<HTMLInputElement>(`input[name="${nom}"]:checked`)?.value ??
        defaut) as T,
    surChange: (f) => ecouteurs.push(f),
  };
}

function champ(doc: Document, titre: string, dedans: HTMLElement, aide?: string): HTMLElement {
  const c = el(doc, "div", "wm-demandes-rp__champ");
  c.append(el(doc, "p", "wm-demandes-rp__etiquette", titre), dedans);
  if (aide !== undefined) c.append(el(doc, "p", "wm-demandes-rp__aide", aide));
  return c;
}

export function poserLeFormulaireDeDemande(d: DependancesDuFormulaire): boolean {
  const { doc } = d;
  if (doc.getElementById(FORMULAIRE) !== null) return false;
  const editeur = doc.querySelector("#text_editor_textarea");
  const form = editeur?.closest("form") ?? null;
  if (form === null) return false;

  const bloc = el(doc, "div", "wm-demandes-rp__formulaire");
  bloc.id = FORMULAIRE;
  const onglets = el(doc, "div", "wm-demandes-rp__onglets");
  onglets.setAttribute("role", "tablist");
  const ongletP = el(doc, "button", "wm-demandes-rp__onglet", "Je cherche un partenaire");
  const ongletL = el(doc, "button", "wm-demandes-rp__onglet", "Je propose un RP libre");
  for (const o of [ongletP, ongletL]) {
    o.type = "button";
    o.setAttribute("role", "tab");
  }
  onglets.append(ongletP, ongletL);

  const types = TYPES_DE_RP.map((t) => [t, NOM_DU_TYPE[t]] as const);

  // ── chercher un partenaire ──
  const panP = el(doc, "div", "wm-demandes-rp__panneau");
  const typeP = choix<TypeDeRp>(doc, "wm-rp-type", types, "capture");
  const ctx = choix<"oui" | "non">(doc, "wm-rp-contexte", [["oui", "Oui"], [
    "non",
    "Non, on l'invente ensemble",
  ]], "non");
  const idee = el(doc, "textarea", "wm-demandes-rp__zone");
  idee.maxLength = IDEE_MAX;
  idee.rows = 6;
  idee.placeholder =
    "Raconte ton idée : le lieu, ce qui se passe, ce que ton personnage cherche…";
  const champIdee = champ(
    doc,
    "Ton idée",
    idee,
    "Aussi long que tu veux. Le tableau en montre le début, et le reste se déplie.",
  );
  const montrerIdee = () => (champIdee.hidden = ctx.valeur() !== "oui");
  ctx.surChange(montrerIdee);
  montrerIdee();
  panP.append(
    champ(doc, "Quel RP ?", typeP.bloc),
    champ(doc, "As-tu une idée de contexte ?", ctx.bloc),
    champIdee,
  );

  // ── proposer un RP libre ──
  const panL = el(doc, "div", "wm-demandes-rp__panneau");
  const adresse = el(doc, "input", "wm-demandes-rp__ligne");
  adresse.type = "url";
  adresse.placeholder = "https://mysteryinrhode.forumactif.com/t1050-…";
  const typeL = choix<TypeDeRp>(doc, "wm-rp-type-libre", types, "normal");
  panL.append(
    champ(
      doc,
      "L'adresse de ton sujet",
      adresse,
      "Il quitte le tableau dès que quelqu'un y répond, ou quand il est clôturé.",
    ),
    champ(doc, "Quel RP ?", typeL.bloc),
  );

  const pied = el(doc, "div", "wm-demandes-rp__ligne-pied");
  const dit = el(
    doc,
    "p",
    "wm-demandes-rp__aide",
    "Ta demande s'écrit dans le message. Tu relis, tu envoies, et elle arrive au tableau au prochain passage.",
  );
  dit.setAttribute("aria-live", "polite");
  const ecrire = el(doc, "button", "wm-demandes-rp__ecrire", "Écrire ma demande");
  ecrire.type = "button";
  pied.append(dit, ecrire);

  let libre = false;
  const montrer = () => {
    panP.hidden = libre;
    panL.hidden = !libre;
    ongletP.setAttribute("aria-selected", String(!libre));
    ongletL.setAttribute("aria-selected", String(libre));
    ecrire.textContent = libre ? "Écrire ma proposition" : "Écrire ma demande";
  };
  ongletP.addEventListener("click", () => {
    libre = false;
    montrer();
  });
  ongletL.addEventListener("click", () => {
    libre = true;
    montrer();
  });
  montrer();

  const ajouter = (texte: string) => {
    const avant = d.brouillon.lire().trim();
    d.brouillon.ecrire(avant === "" ? texte : `${avant}\n\n${texte}`);
  };

  ecrire.addEventListener("click", () => {
    if (!libre) {
      const avecIdee = ctx.valeur() === "oui";
      if (avecIdee && idee.value.trim() === "") {
        dit.textContent = "Écris ton idée, ou choisis « Non, on l'invente ensemble ».";
        idee.focus();
        return;
      }
      ajouter(messageDeLaDemande({
        quoi: "partenaire",
        type: typeP.valeur(),
        contexte: avecIdee,
        idee: avecIdee ? idee.value : "",
        avatar: d.avatar,
      }));
      dit.textContent = "Ta demande est dans le message. Relis-la, et envoie.";
      return;
    }
    const sujetId = sujetColle(adresse.value);
    if (sujetId === null) {
      dit.textContent = "Colle l'adresse de ton sujet, celle qui commence par /t et un numéro.";
      adresse.focus();
      return;
    }
    ecrire.disabled = true;
    dit.textContent = "Je lis ton sujet…";
    void d.lireLeSujet(sujetId).then((lu) => {
      ecrire.disabled = false;
      if (lu === null) {
        dit.textContent = "Ce sujet ne s'ouvre pas. Vérifie l'adresse.";
        return;
      }
      ajouter(messageDeLaDemande(
        {
          quoi: "libre",
          type: typeL.valeur(),
          sujetId,
          titre: lu.titre,
          lieu: lu.lieu,
          avatar: d.avatar,
        },
        lu.adresse,
      ));
      dit.textContent = "Ta proposition est dans le message. Relis-la, et envoie.";
    });
  });

  bloc.append(onglets, panP, panL, pied);
  form.before(bloc);
  return true;
}
