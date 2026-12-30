/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-rappel-du-carnet.ts
//
//  COUVERT PAR : outils/navigation.mjs — le bandeau, sa fermeture,
//  la pastille du bouton, et le silence d'un carnet déjà relié.
//
//  La pastille « à relier » et le bandeau « Dernière étape : relie ton
//  carnet de bord ». « Validé » se lit par `carte_dresseur`, publique :
//  la validation crée le compte de jeu ET enregistre l'adresse que la
//  liaison vérifie. La décision est dans `src/navigateur/
//  rappel-du-carnet.ts` ; ici, on lit, on retient et on pose.
//
//  LA PASTILLE PASSE PAR UN ATTRIBUT DE `<html>`, PAS PAR LE BOUTON.
//  Le bouton naît avec la barre Forumactif rangée, qui arrive quand
//  elle veut. `data-wm-carnet="a-relier"` est posé tout de suite, et la
//  feuille allume la pastille le jour où le bouton est là.
//
//  SILENCE SUR TOUT REFUS : un rappel qu'on n'a pas pu calculer ne se
//  montre pas, et c'est très bien ainsi.
// ════════════════════════════════════════════════════════════════════

import { lireLeLaissez } from "./laissez-garde.ts";
import { appeler } from "./supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import {
  CLEF_CLE_VUE,
  CLEF_RAPPEL_FERME,
  type CleVue,
  cleVueDepuis,
  decider,
  pageDuRappel,
} from "../../navigateur/rappel-du-carnet.ts";

export type Dependances = {
  readonly doc: Document;
  readonly compte: number | null;
  /** La base, pour demander s'il a un compte de jeu. `null` : on ne
   *  sait pas, donc on ne rappelle rien. */
  readonly acces?: () => Promise<ConfigSupabase | null>;
  readonly chemin?: string;
  readonly maintenant?: () => number;
  readonly relie?: () => boolean;
  readonly lireLaCle?: () => Promise<boolean>;
};

const CARNET = "/h17-mon-carnet";
const TUTO = "/h1-par-ou-commencer#carnet";

function stocke(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}
function range(cle: string, valeur: string): void {
  try {
    localStorage.setItem(cle, valeur);
  } catch { /* navigation privée : on oublie, c'est tout */ }
}

function el(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Le bandeau. Un `<section>` avec son titre, pour qu'un lecteur
 *  d'écran l'annonce comme un repère et non comme un bloc de texte. */
export function bandeauDuCarnet(doc: Document, fermer: () => void): HTMLElement {
  const b = el(doc, "section", "wm-rappel-carnet");
  b.setAttribute("aria-labelledby", "wm-rappel-carnet-titre");
  const ic = el(doc, "span", "wm-rappel-carnet__icone");
  ic.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6 2.5h11.5A2.5 2.5 0 0 1 20 5v14a2.5 2.5 0 0 1-2.5 2.5H6A1.5 1.5 0 0 1 4.5 20V4A1.5 1.5 0 0 1 6 2.5Zm2 3v3.5h8V5.5H8Z"/></svg>';
  b.appendChild(ic);
  const mots = el(doc, "div", "wm-rappel-carnet__mots");
  mots.appendChild(el(doc, "p", "wm-rappel-carnet__sur", "Ta présentation est validée"));
  const titre = el(
    doc,
    "p",
    "wm-rappel-carnet__titre",
    "Dernière étape : relie ton carnet de bord",
  );
  titre.id = "wm-rappel-carnet-titre";
  mots.appendChild(titre);
  mots.appendChild(
    el(
      doc,
      "p",
      "wm-rappel-carnet__dit",
      "Une minute, une seule fois. Tu y trouveras ton équipe, ton sac, tes RP et ton Pokédex.",
    ),
  );
  b.appendChild(mots);
  const gestes = el(doc, "div", "wm-rappel-carnet__gestes");
  const relier = el(
    doc,
    "a",
    "wm-rappel-carnet__bouton",
    "Relier mon carnet",
  ) as HTMLAnchorElement;
  relier.href = CARNET;
  const comment = el(
    doc,
    "a",
    "wm-rappel-carnet__bouton wm-rappel-carnet__bouton--doux",
    "Comment ça marche ?",
  ) as HTMLAnchorElement;
  comment.href = TUTO;
  gestes.append(relier, comment);
  b.appendChild(gestes);
  const croix = el(doc, "button", "wm-rappel-carnet__fermer", "×") as HTMLButtonElement;
  croix.type = "button";
  croix.setAttribute("aria-label", "Fermer ce rappel pour trois jours");
  croix.addEventListener("click", () => {
    b.remove();
    fermer();
  });
  b.appendChild(croix);
  return b;
}

/** Le marqueur que lit la feuille. `relie` l'enlève : la pastille ne
 *  doit pas survivre à la liaison. */
function marquer(doc: Document, aRelier: boolean): void {
  if (aRelier) doc.documentElement.dataset.wmCarnet = "a-relier";
  else delete doc.documentElement.dataset.wmCarnet;
}

/** A-t-il un compte de jeu ? `carte_dresseur` rend `null` pour qui n'en
 *  a pas, et c'est la validation qui le crée, avec l'adresse e-mail que
 *  la liaison vérifie. LÈVE si on ne peut pas savoir. */
export async function aUnCompteDeJeu(
  acces: (() => Promise<ConfigSupabase | null>) | undefined,
  compte: number,
): Promise<boolean> {
  const config = acces === undefined ? null : await acces();
  if (config === null) throw new Error("pas de base");
  const carte = await appeler(config, "carte_dresseur", { forumUserId: compte });
  return carte !== null && typeof carte === "object";
}

export async function poserLeRappelDuCarnet(
  d: Dependances,
): Promise<"bandeau" | "pastille" | "rien"> {
  const { doc, compte } = d;
  if (compte === null) return "rien";
  const maintenant = (d.maintenant ?? Date.now)();
  const relie = (d.relie ?? (() => lireLeLaissez() !== null))();
  const ici = pageDuRappel(d.chemin ?? location.pathname, compte);
  let cle: CleVue | null = cleVueDepuis(stocke(CLEF_CLE_VUE), compte, maintenant);
  const ferme = Number(stocke(CLEF_RAPPEL_FERME));
  const fermeLe = Number.isFinite(ferme) && ferme > 0 ? ferme : null;

  let choix = decider({ relie, cle, fermeLe, maintenant, icHaut: ici });
  if (choix.lire) {
    try {
      const lue = await (d.lireLaCle ?? (() => aUnCompteDeJeu(d.acces, compte)))();
      cle = { compte, cle: lue, le: maintenant };
      range(CLEF_CLE_VUE, JSON.stringify(cle));
      choix = decider({ relie, cle, fermeLe, maintenant, icHaut: ici });
    } catch {
      return "rien";
    }
  }
  marquer(doc, choix.pastille);
  if (!choix.bandeau) return choix.pastille ? "pastille" : "rien";
  if (doc.querySelector(".wm-rappel-carnet") !== null) return "bandeau";
  //  `#page-body` est le corps de page de ModernBB, sur l'accueil comme
  //  sur un profil : le bandeau s'y pose en tête, sous la barre.
  const hote = doc.querySelector<HTMLElement>("#page-body") ??
    doc.querySelector<HTMLElement>("#main-content") ?? doc.body;
  if (hote === null) return "pastille";
  hote.prepend(
    bandeauDuCarnet(doc, () => range(CLEF_RAPPEL_FERME, String((d.maintenant ?? Date.now)()))),
  );
  return "bandeau";
}
