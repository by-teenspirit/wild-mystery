/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-usage-staff.ts
//
//  COUVERT PAR : outils/panneau-staff.mjs
//
//  L'onglet « Le carnet » du panneau du staff : ce qui coince dans le
//  carnet, puis les onglets les plus ouverts (0166).
//
//  « A » — 26 décembre, sur la maquette « Statistiques du carnet de
//  bord ». Les phrases viennent de `usage-lecture.ts`.
//
//  IL NE DEMANDE RIEN TANT QU'ON NE L'OUVRE PAS : le panneau fait déjà
//  trois lectures au chargement, et ces chiffres-là ne pressent pas.
// ════════════════════════════════════════════════════════════════════

import type { Appareil } from "../../navigateur/usage.ts";
import { dateCourte } from "../../navigateur/panneau-staff.ts";
import {
  dureeEnClair,
  lireLeReleve,
  type Probleme,
  PUCES,
  regarder,
  type Releve,
  resume,
} from "../../navigateur/usage-lecture.ts";

/** Au-delà, la liste se replie : la première ligne est celle à corriger. */
const D_ABORD = 6;

function elem(nom: string, classe: string, texte = ""): HTMLElement {
  const e = document.createElement(nom);
  e.className = classe;
  if (texte !== "") e.textContent = texte;
  return e;
}

function liste(
  nom: string,
  choix: readonly (readonly [string, string])[],
  change: () => void,
): { champ: HTMLElement; valeur: () => string } {
  const champ = elem("label", "wm-staff__filtre");
  const select = elem("select", "wm-staff__champ") as HTMLSelectElement;
  for (const [valeur, dit] of choix) select.append(new Option(dit, valeur));
  select.addEventListener("change", change);
  champ.append(elem("span", "wm-staff__filtre-nom", nom), select);
  return { champ, valeur: () => select.value };
}

function ligneDeProbleme(p: Probleme): HTMLElement {
  const li = elem("li", "wm-staff__souci");
  const texte = elem("div", "wm-staff__souci-texte");
  texte.append(
    elem("strong", "wm-staff__souci-titre", p.titre),
    elem("span", "wm-staff__souci-detail", p.detail),
  );
  li.append(
    elem("span", `wm-staff__genre wm-staff__genre--${p.genre}`, PUCES[p.genre]),
    texte,
    elem("span", "wm-staff__souci-ou", p.onglet),
  );
  return li;
}

/** Remplit l'onglet, et rend de quoi le charger à son ouverture. */
export function poserLUsageDuStaff(
  panneau: HTMLElement,
  lire: (p: Record<string, unknown>) => Promise<unknown>,
): () => void {
  const filtres = elem("div", "wm-staff__filtres");
  const corps = elem("div", "wm-staff__usage");
  corps.setAttribute("aria-live", "polite");
  let releve: Releve | null = null;
  let demande = 0;

  const periode = liste("Période", [
    ["30", "30 derniers jours"],
    ["7", "7 derniers jours"],
    ["183", "6 derniers mois"],
  ], () => void charger());
  const appareil = liste("Appareil", [
    ["tous", "Tous"],
    ["telephone", "Téléphone"],
    ["tablette", "Tablette"],
    ["ordinateur", "Ordinateur"],
  ], () => dessiner());
  const visites = liste("Visites", [
    ["joueurs", "Des joueurs"],
    ["staff", "Du staff"],
  ], () => void charger());
  filtres.append(periode.champ, appareil.champ, visites.champ);
  panneau.replaceChildren(filtres, corps);

  const mot = (texte: string, refus = false) =>
    elem("p", refus ? "wm-staff__mot wm-staff__mot--refus" : "wm-staff__mot", texte);

  function dessiner(): void {
    if (releve === null) return;
    const lequel = appareil.valeur() as Appareil | "tous";
    const vue = regarder(releve, lequel);
    const depuis = releve.premier === null
      ? ""
      : ` On compte depuis le ${dateCourte(releve.premier)}.`;
    if (vue.visites === 0 && vue.problemes.length === 0) {
      corps.replaceChildren(mot(`Aucune visite comptée ici pour l'instant.${depuis}`));
      return;
    }

    const soucis = elem("section", "wm-staff__bloc");
    soucis.append(elem("h3", "wm-staff__titre", "À corriger d'abord"));
    if (vue.problemes.length === 0) {
      soucis.append(mot("Rien n'a coincé sur cette période."));
    } else {
      const ul = elem("ul", "wm-staff__soucis");
      vue.problemes.slice(0, D_ABORD).forEach((p) => ul.append(ligneDeProbleme(p)));
      soucis.append(ul);
      const reste = vue.problemes.slice(D_ABORD);
      if (reste.length > 0) {
        const plus = elem(
          "button",
          "wm-staff__creux wm-staff__plus",
          reste.length === 1 ? "Voir le dernier" : `Voir les ${reste.length} autres`,
        ) as HTMLButtonElement;
        plus.type = "button";
        plus.addEventListener("click", () => {
          const suite = reste.map(ligneDeProbleme);
          ul.append(...suite);
          plus.remove();
          //  LE BOUTON DISPARAÎT SOUS LE CLAVIER : on le repose sur la suite.
          suite[0].tabIndex = -1;
          suite[0].focus();
        });
        soucis.append(plus);
      }
    }

    const onglets = elem("section", "wm-staff__bloc");
    onglets.append(
      elem("h3", "wm-staff__titre", "Les onglets les plus ouverts"),
      mot(resume(vue, lequel) + depuis),
    );
    const max = Math.max(1, ...vue.onglets.map((o) => o.ouvertures));
    const barres = elem("ul", "wm-staff__barres");
    for (const o of vue.onglets) {
      const li = elem("li", "wm-staff__barre-ligne");
      if (o.ouvertures > 0) {
        li.title = `${o.nom} : ${o.ouvertures} ouverture${o.ouvertures > 1 ? "s" : ""}, ` +
          `${dureeEnClair(o.temps)} en moyenne`;
      }
      const piste = elem("span", "wm-staff__piste");
      const trait = elem("span", "wm-staff__trait");
      trait.style.width = `${(o.ouvertures / max) * 100}%`;
      piste.append(trait);
      li.append(
        elem("span", "wm-staff__barre-nom", o.nom),
        piste,
        elem("span", "wm-staff__barre-compte", String(o.ouvertures)),
      );
      barres.append(li);
    }
    onglets.append(barres);
    corps.replaceChildren(soucis, onglets);
  }

  async function charger(): Promise<void> {
    //  DEUX FILTRES CHANGÉS VITE : seule la dernière réponse s'affiche.
    const mienne = ++demande;
    corps.setAttribute("aria-busy", "true");
    if (releve === null) corps.replaceChildren(mot("on regarde…"));
    try {
      const lu = lireLeReleve(
        await lire({ jours: Number(periode.valeur()), equipe: visites.valeur() === "staff" }),
      );
      if (mienne !== demande) return;
      if (lu === null) throw new Error("La base a répondu quelque chose d'illisible.");
      releve = lu;
      dessiner();
    } catch (e) {
      if (mienne !== demande) return;
      releve = null;
      corps.replaceChildren(mot(e instanceof Error ? e.message : String(e), true));
    } finally {
      if (mienne === demande) corps.removeAttribute("aria-busy");
    }
  }

  return () => {
    if (releve === null) void charger();
  };
}
