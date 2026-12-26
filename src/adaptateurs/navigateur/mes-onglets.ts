/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/mes-onglets.ts
//
//  COUVERT PAR : outils/carnet.mjs — renommer, ranger, placer, et ce
//  que l'onglet d'arrivée propose.
//
//  « Mes onglets » (0174), dans « La fiche » : une ligne par partie —
//  ses flèches, son nom, « En onglet » ou « Toujours visible » — et,
//  pour le journal, « Avec l'identité » (0177). La
//  liste et ce qu'on en fait sont dans `src/navigateur/mes-onglets.ts` ;
//  ici, seulement les lignes. C'est `forme-de-la-fiche.ts` qui garde la
//  liste, l'écrit et repeint l'aperçu.
// ════════════════════════════════════════════════════════════════════

import {
  CONTENU_DES_PARTIES,
  deplacerLOnglet,
  NOM_MAX,
  NOMS_DES_PARTIES,
  type OngletDeLaFiche,
  placerLOnglet,
  placesDeLaPartie,
  renommerLOnglet,
} from "../../navigateur/mes-onglets.ts";

export type ChangementDesOnglets = (liste: OngletDeLaFiche[], phrase: string) => void;

/** Repeint les lignes. Un nom qu'on est en train d'écrire n'est pas
 *  repeint sous les doigts : il s'écrit en sortant du champ. */
export function peindreMesOnglets(
  doc: Document,
  boite: HTMLElement,
  liste: readonly OngletDeLaFiche[],
  changer: ChangementDesOnglets,
): void {
  const enCours = doc.activeElement;
  if (enCours instanceof HTMLInputElement && boite.contains(enCours)) return;
  const focus = enCours instanceof HTMLElement && boite.contains(enCours)
    ? enCours.dataset.wmOngletFocus ?? ""
    : "";
  boite.textContent = "";
  liste.forEach((o, i) => {
    const habituel = NOMS_DES_PARTIES[o.partie];
    const li = doc.createElement("li");
    li.className = "wm-onglets__ligne";
    li.setAttribute("data-wm-onglet-ligne", o.partie);

    const fleches = doc.createElement("span");
    fleches.className = "wm-onglets__fleches";
    for (const [mot, sens, nom] of [["↑", -1, "Monter"], ["↓", 1, "Descendre"]] as const) {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = "wm-onglets__fleche";
      b.textContent = mot;
      b.dataset.wmOngletFocus = `${o.partie}${sens}`;
      b.setAttribute("aria-label", `${nom} « ${habituel} »`);
      b.disabled = liste[i + sens] === undefined;
      b.addEventListener("click", () => {
        changer(deplacerLOnglet(liste, i, sens), `Mes onglets : « ${habituel} » rangé`);
      });
      fleches.append(b);
    }

    const nom = doc.createElement("span");
    nom.className = "wm-onglets__nom";
    const champ = doc.createElement("input");
    champ.type = "text";
    champ.className = "wm-partie__champ";
    champ.maxLength = NOM_MAX;
    champ.value = o.nom;
    champ.placeholder = habituel;
    champ.setAttribute("aria-label", `Le nom de la partie « ${habituel} »`);
    champ.setAttribute("data-wm-onglet-nom", o.partie);
    champ.addEventListener("change", () => {
      const neuve = renommerLOnglet(liste, o.partie, champ.value);
      champ.value = neuve[i].nom;
      changer(
        neuve,
        `Mes onglets : « ${habituel} » ${neuve[i].nom === "" ? "garde son nom" : "renommé"}`,
      );
    });
    nom.append(champ);
    if (CONTENU_DES_PARTIES[o.partie] !== "") {
      const dit = doc.createElement("span");
      dit.className = "wm-forme__dit";
      dit.textContent = CONTENU_DES_PARTIES[o.partie];
      nom.append(dit);
    }

    const segs = doc.createElement("span");
    segs.className = "wm-forme__segs";
    segs.setAttribute("role", "group");
    segs.setAttribute("aria-label", `La place de « ${habituel} »`);
    const MOTS_DES_PLACES = {
      onglet: "En onglet",
      visible: "Toujours visible",
      identite: "Avec l'identité",
    } as const;
    for (const place of placesDeLaPartie(o.partie)) {
      const mot = MOTS_DES_PLACES[place];
      const b = doc.createElement("button");
      b.type = "button";
      b.className = "wm-forme__seg";
      b.textContent = mot;
      b.dataset.wmOngletPlace = place;
      b.dataset.wmOngletFocus = `${o.partie}${place}`;
      b.setAttribute("aria-pressed", String(o.place === place));
      b.addEventListener("click", () => {
        if (o.place === place) return;
        changer(
          placerLOnglet(liste, o.partie, place),
          `Mes onglets : « ${habituel} » ${
            place === "onglet"
              ? "en onglet"
              : place === "visible"
              ? "toujours visible"
              : "avec l'identité"
          }`,
        );
      });
      segs.append(b);
    }
    li.append(fleches, nom, segs);
    boite.append(li);
  });
  //  LE FOCUS SUIT LE BOUTON PRESSÉ d'un repeint à l'autre : au clavier,
  //  monter trois fois une partie se fait sans la rechercher.
  if (focus !== "") {
    boite.querySelector<HTMLElement>(`[data-wm-onglet-focus="${focus}"]`)?.focus();
  }
}
