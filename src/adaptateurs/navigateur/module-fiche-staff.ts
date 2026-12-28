/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-fiche-staff.ts
//
//  COUVERT PAR : outils/panneau-staff.mjs — la fiche d'un membre, son équipe, son sac et son historique.
//
//  Le dessin de la fiche d'un membre dans le panneau du staff. Les
//  gestes, eux, restent dans `module-panneau-staff.ts`.
// ════════════════════════════════════════════════════════════════════

import {
  chiffresDe,
  enChiffres,
  estUnRetrait,
  type FicheDuMembre,
  type GesteNote,
  groupeEnClair,
  phraseDuGeste,
  sousLeGeste,
} from "../../navigateur/fiche-du-membre.ts";
import type { DecorDesSprites } from "./module-tcard.ts";
import { adresseDuSprite } from "./module-faune.ts";

function elem(nom: string, classe: string, texte = ""): HTMLElement {
  const e = document.createElement(nom);
  e.className = classe;
  if (texte !== "") e.textContent = texte;
  return e;
}

/** Sous le nom : son groupe, son palier, et où aller. */
export function identite(
  f: FicheDuMembre,
  ouvrir: (forumUserId: number) => void,
): HTMLElement {
  const bloc = elem("div", "wm-staff__identite");
  const puces = elem("div", "wm-staff__identite-puces");
  const groupe = elem("span", "wm-staff__etiquette", groupeEnClair(f.groupe));
  if (f.groupe !== null) groupe.classList.add(`wm-staff__groupe--${f.groupe}`);
  puces.append(groupe, elem("span", "wm-staff__etiquette", `Palier ${f.palier}`));
  bloc.append(puces);
  if (f.joueuse !== null) {
    const p = elem("p", "wm-staff__compte wm-staff__joueuse", `Joué par ${f.joueuse}`);
    if (f.autres.length > 0) {
      p.append(document.createTextNode(". Ses autres personnages : "));
      f.autres.forEach((a, i) => {
        if (i > 0) p.append(document.createTextNode(", "));
        const b = elem("button", "wm-staff__autre", a.pseudo) as HTMLButtonElement;
        b.type = "button";
        b.addEventListener("click", () => ouvrir(a.forumUserId));
        p.append(b);
      });
    }
    bloc.append(p);
  }
  return bloc;
}

export function chiffres(f: FicheDuMembre): HTMLElement {
  const dl = elem("dl", "wm-staff__chiffres");
  for (const c of chiffresDe(f)) {
    const div = elem("div", "wm-staff__chiffre");
    div.append(
      elem("dt", "wm-staff__chiffre-nom", c.nom),
      elem("dd", "wm-staff__chiffre-valeur", c.valeur),
    );
    dl.append(div);
  }
  return dl;
}

export function equipe(f: FicheDuMembre, decor: DecorDesSprites | null): HTMLElement {
  if (f.equipe.length === 0) {
    return elem("p", "wm-staff__mot wm-staff__equipe-vide", "Aucun Pokémon dans son équipe.");
  }
  const ul = elem("ul", "wm-staff__equipe");
  ul.setAttribute("aria-label", "Son équipe");
  for (const k of f.equipe) {
    const li = elem("li", "wm-staff__pokemon");
    const adresse = decor === null || decor.depot === null
      ? null
      : adresseDuSprite(decor.sprites, decor.depot, k.especeId, decor.style, "trainer-card");
    if (adresse !== null) {
      const img = document.createElement("img");
      img.className = "wm-staff__sprite";
      img.src = adresse;
      img.alt = "";
      img.loading = "lazy";
      li.append(img);
    }
    li.append(
      elem("span", "wm-staff__pokemon-nom", k.surnom ?? k.nom),
      elem("span", "wm-staff__compte", `niv. ${k.niveau}`),
      ...(k.chromatique ? [elem("span", "wm-staff__compte", "chromatique")] : []),
    );
    if (k.surnom !== null) li.title = k.nom;
    ul.append(li);
  }
  return ul;
}

/** Replié : on le consulte avant de donner, on n'y agit pas. */
export function sac(f: FicheDuMembre): HTMLElement {
  const total = f.sac.reduce((n, o) => n + o.quantite, 0);
  const bloc = elem("details", "wm-staff__deja-bloc wm-staff__sac");
  bloc.append(elem(
    "summary",
    "wm-staff__sac-titre",
    total === 0
      ? "Son sac est vide"
      : `Voir son sac · ${enChiffres(total)} objet${total > 1 ? "s" : ""}`,
  ));
  const ul = elem("ul", "wm-staff__sac-liste");
  for (const o of f.sac) {
    ul.append(elem("li", "wm-staff__etiquette", `${enChiffres(o.quantite)} × ${o.nom}`));
  }
  if (total > 0) bloc.append(ul);
  return bloc;
}

function geste(g: GesteNote): HTMLElement {
  const li = elem("li", "wm-staff__ligne wm-staff__geste");
  if (estUnRetrait(g)) li.classList.add("wm-staff__geste--retrait");
  const txt = elem("div", "wm-staff__ligne-texte");
  txt.append(
    elem("strong", "wm-staff__nom", phraseDuGeste(g)),
    elem("span", "wm-staff__date", sousLeGeste(g)),
  );
  li.append(txt);
  return li;
}

export function historique(f: FicheDuMembre): HTMLElement[] {
  const aide = elem(
    "p",
    "wm-staff__aide",
    "Tout ce que le staff lui a donné ou retiré depuis ce panneau, avec le motif. " +
      "Seul le staff le voit.",
  );
  if (f.historique.length === 0) {
    return [aide, elem("p", "wm-staff__mot", "Rien pour l'instant.")];
  }
  const ul = elem("ul", "wm-staff__medaille-liste wm-staff__historique");
  ul.append(...f.historique.map(geste));
  return [aide, ul];
}
