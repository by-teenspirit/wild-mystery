/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/choix-de-pokemon.ts
//
//  COUVERT PAR : outils/marche.mjs et outils/miracle.mjs — les onglets,
//  la recherche et le choix d'une carte, aux deux guichets.
//
//  CHOISIR UN DE SES POKÉMON, qu'on en ait six ou trois cents. Un
//  onglet par rang (« Équipe », « Boîte 1 »…), et au-delà de douze
//  Pokémon une recherche par nom ou par espèce : chercher passe outre
//  l'onglet, vider la recherche y revient.
//
//  « là j'ai pas beaucoup de pokémons, mais si j'en ai plus de 100 ? »
//  — 23 décembre 2026. Le marché avait déjà tout ça ; l'échange miracle
//  montrait une seule grille. Les deux guichets partagent ce choix.
//
//  UN POKÉMON QUI NE PEUT PAS PARTIR RESTE LÀ, grisé, avec sa raison.
//  Le cliquer dit la phrase entière : c'est le guichet qui l'écrit.
// ════════════════════════════════════════════════════════════════════

import { type MonPokemon, nomDe } from "../../navigateur/marche.ts";

/** Au-delà, la recherche apparaît. */
export const RECHERCHE_DES = 12;

export type ChoixDePokemon = {
  readonly bloc: HTMLElement;
  /** Marque la carte choisie, et montre son onglet si on ne cherche
   *  pas : un choix relu dans la réponse doit se voir. */
  readonly marquer: (id: string | null) => void;
};

export type Options = {
  readonly doc: Document;
  readonly spriteDe: (especeId: number) => string | null;
  /** La ligne sous le nom d'une carte. */
  readonly dit: (p: MonPokemon) => string;
  readonly surClic: (p: MonPokemon) => void;
};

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

function sprite(o: Options, especeId: number): HTMLElement {
  const cadre = el(o.doc, "span", "wm-marche__cadre");
  const adresse = o.spriteDe(especeId);
  if (adresse !== null) {
    const img = el(o.doc, "img", "wm-marche__sprite");
    img.src = adresse;
    //  LE NOM EST ÉCRIT À CÔTÉ : un `alt` le ferait dire deux fois.
    img.alt = "";
    img.loading = "lazy";
    cadre.append(img);
  }
  return cadre;
}

export function choixDePokemon(
  o: Options,
  pokemon: readonly MonPokemon[],
): ChoixDePokemon {
  const { doc } = o;
  const bloc = el(doc, "div", "wm-marche__choix");
  const rangs = [...new Set(pokemon.map((p) => p.rang))];
  let rang = rangs[0] ?? "";
  let filtre = "";
  let choisi: string | null = null;

  const tete = el(doc, "div", "wm-marche__rangs");
  const grille = el(doc, "div", "wm-marche__grille");
  const rien = el(doc, "p", "wm-marche__mot", "Aucun Pokémon de ce nom.");

  const cartes = pokemon.map((p) => {
    const b = el(doc, "button", "wm-marche__carte");
    b.type = "button";
    //  `aria-disabled` ET PAS `disabled` : il doit rester cliquable pour
    //  dire pourquoi.
    if (p.empeche !== null) b.setAttribute("aria-disabled", "true");
    b.append(
      sprite(o, p.especeId),
      el(doc, "b", "wm-marche__carte-nom", nomDe(p)),
      el(doc, "span", "wm-marche__carte-dit", o.dit(p)),
    );
    b.addEventListener("click", () => o.surClic(p));
    grille.append(b);
    return { p, b };
  });

  const cherche = el(doc, "input", "wm-marche__champ wm-marche__chercher");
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
  cherche.type = "search";
  cherche.placeholder = "Chercher un Pokémon";
  cherche.setAttribute("aria-label", "Chercher un de mes Pokémon");
  cherche.addEventListener("input", () => {
    filtre = cherche.value.trim().toLowerCase();
    montrer();
  });
  if (pokemon.length > RECHERCHE_DES) tete.append(cherche);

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

  return {
    bloc,
    marquer(id: string | null): void {
      choisi = id;
      const p = pokemon.find((k) => k.id === id);
      if (p !== undefined && filtre === "") rang = p.rang;
      montrer();
    },
  };
}
