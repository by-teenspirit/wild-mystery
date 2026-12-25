/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-usage.ts
//
//  COUVERT PAR : outils/carnet.mjs — ce qui part, ce qui ne part pas, et
//  le bouton qui arrête tout.
//
//  Les oreilles du compteur d'usage (0166). Il ÉCOUTE le carnet, il ne
//  s'y branche nulle part : aucun écran ne sait qu'il existe, et un
//  bouton ajouté demain est compté sans rien écrire de plus.
//
//  ── « SANS EFFET » ──────────────────────────────────────────────────
//
//  Un bouton cliqué, et pendant une seconde rien ne change dans la page,
//  rien ne part au réseau, l'adresse ne bouge pas : c'est exactement ce
//  qu'une personne décrit par « ça fonctionne pas ». Tournegrin et son
//  attaque « apprenable » auraient été vus le jour même.
//
//  ── IL NE DOIT RIEN CASSER ──────────────────────────────────────────
//
//  Une panne de mesure n'est pas une panne du carnet : tout échec est
//  avalé, et rien n'attend une réponse.
// ════════════════════════════════════════════════════════════════════

import {
  type Appareil,
  appareilDe,
  codeDuRefus,
  compteOn,
  type Entree,
  LENT,
  nomDeLAppel,
  nomDeLErreur,
  nomDuGeste,
  PORTE,
  Usage,
} from "../../navigateur/usage.ts";
import { ongletDeLAdresse } from "../../navigateur/carnet.ts";
import type { Stockage } from "../../navigateur/preferences.ts";

export const CLE_DU_CHOIX = "wm.carnet.usage";
const TOUTES_LES = 60_000;
const SANS_REPONSE = 1000;
const CLIQUABLE = "button, a[href], summary, select, [role='tab'], input[type='checkbox']";

export type Dependances = {
  readonly doc: Document;
  readonly fen: Window & typeof globalThis;
  readonly stockage: Stockage;
  readonly envoyer: (appareil: Appareil, entrees: readonly Entree[]) => Promise<void>;
};

function choixLu(stockage: Stockage): string | null {
  try {
    return stockage.lire(CLE_DU_CHOIX);
  } catch {
    return null;
  }
}

const nomDe = (e: Element): string =>
  nomDuGeste(e.getAttributeNames(), [...e.classList], e.tagName);

/** Pose les oreilles, et la phrase qui le dit au bas du carnet. */
export function poserLUsage({ doc, fen, stockage, envoyer }: Dependances): void {
  const racine = doc.querySelector<HTMLElement>(".wm-carnet");
  if (racine === null) return;
  const refusGlobal =
    (fen.navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  let compte = compteOn(choixLu(stockage), refusGlobal);
  let usage = new Usage();
  const maintenant = () => fen.performance.now();
  const pret = () => racine.getAttribute("data-wm-etat") === "pret";
  const ici = () => pret() ? ongletDeLAdresse(fen.location.hash) : PORTE;
  /** Un mouvement de la page ou du réseau, pour « sans effet ». */
  let dernierMouvement = 0;

  const partir = (): void => {
    const paquets = usage.vider(maintenant());
    if (!compte) return;
    const appareil = appareilDe(fen.innerWidth);
    for (const p of paquets) envoyer(appareil, p).catch(() => {});
  };

  // ── où l'on est, et combien de temps ──────────────────────────────
  usage.entrer(ici(), maintenant());
  fen.addEventListener("hashchange", () => {
    dernierMouvement = maintenant();
    usage.entrer(ici(), maintenant());
  });

  //  LA PREMIÈRE FIN DE CHARGEMENT, et elle seule : une visite, un verdict.
  let conclue = false;
  const visible = (s: string) => doc.querySelector<HTMLElement>(s)?.hidden === false;
  const guetteur = new fen.MutationObserver(() => {
    const etat = racine.getAttribute("data-wm-etat");
    if (etat === "charge") return;
    if (!conclue) {
      conclue = true;
      usage.ajouter(
        "visite",
        etat === "pret"
          ? "ouvert"
          : visible("[data-wm-carnet-connexion]")
          ? "connexion"
          : visible("[data-wm-carnet-lier]")
          ? "liaison"
          : "panne",
        maintenant(),
        PORTE,
      );
    }
    usage.entrer(ici(), maintenant());
  });
  guetteur.observe(racine, { attributes: true, attributeFilter: ["data-wm-etat"] });

  // ── les gestes ────────────────────────────────────────────────────
  new fen.MutationObserver(() => {
    dernierMouvement = maintenant();
  }).observe(racine, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
  });

  doc.addEventListener("click", (e) => {
    const cible = (e.target as Element | null)?.closest?.(CLIQUABLE);
    if (cible === null || cible === undefined || cible.closest("[data-wm-usage]") !== null) {
      return;
    }
    const nom = nomDe(cible);
    const onglet = usage.onglet;
    usage.ajouter("geste", nom);
    //  LES LIENS SORTENT D'ICI, et un champ change d'état sans que le DOM
    //  le dise : seuls les boutons se jugent.
    if (cible.tagName !== "BUTTON") return;
    const quand = maintenant();
    const compteurs = usage;
    fen.setTimeout(() => {
      if (dernierMouvement < quand) compteurs.ajouter("sans-effet", nom, 0, onglet);
    }, SANS_REPONSE);
  }, true);

  //  UN BOUTON GRISÉ N'ENVOIE PAS DE CLIC, mais le doigt s'y est posé : la
  //  personne croyait pouvoir.
  doc.addEventListener("pointerdown", (e) => {
    const cible = (e.target as Element | null)?.closest?.("button");
    if (cible?.disabled || cible?.getAttribute("aria-disabled") === "true") {
      usage.ajouter("grise", nomDe(cible));
    }
  }, true);

  // ── la base, et le script ─────────────────────────────────────────
  //
  //  UN SEUL ENDROIT POUR TOUS LES APPELS du carnet : sept modules parlent
  //  à la base, chacun à sa façon. La réponse passe intacte, on n'en lit
  //  qu'une copie, et seulement quand c'est un refus.
  const appeler = fen.fetch.bind(fen);
  fen.fetch = async (entree: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    dernierMouvement = maintenant();
    const adresse = entree instanceof Request ? entree.url : String(entree);
    const nom = nomDeLAppel(adresse, init?.method ?? "GET");
    if (nom === null || nom === "carnet_usage") return await appeler(entree, init);
    const [quand, onglet, compteurs] = [maintenant(), usage.onglet, usage];
    try {
      const r = await appeler(entree, init);
      const duree = maintenant() - quand;
      if (duree > LENT) compteurs.ajouter("lent", nom, duree, onglet);
      if (!r.ok) {
        r.clone().json().catch(() => null).then((corps: unknown) =>
          compteurs.ajouter("refus", `${nom}:${codeDuRefus(corps, r.status)}`, 0, onglet)
        );
      }
      return r;
    } catch (e) {
      compteurs.ajouter("refus", `${nom}:RESEAU`, 0, onglet);
      throw e;
    }
  };

  fen.addEventListener("error", (e) => {
    if (!(e instanceof fen.ErrorEvent)) return;
    const nom = nomDeLErreur(e.error?.name ?? "", e.filename ?? "", e.lineno ?? 0);
    if (nom !== null) usage.ajouter("erreur", nom);
  });
  fen.addEventListener("unhandledrejection", (e) => {
    const nom = (e.reason as { name?: unknown } | null)?.name;
    usage.ajouter("erreur", `${typeof nom === "string" ? nom : "Error"}@promesse`);
  });

  // ── quand ça part ─────────────────────────────────────────────────
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "hidden") {
      usage.suspendre(maintenant());
      partir();
    } else usage.reprendre(maintenant());
  });
  fen.addEventListener("pagehide", partir);
  fen.setInterval(partir, TOUTES_LES);

  // ── LA PHRASE, ET LE BOUTON ───────────────────────────────────────
  const pied = doc.createElement("p");
  pied.className = "wm-carnet__usage";
  pied.setAttribute("data-wm-usage", "");
  const dit = doc.createElement("span");
  const bouton = doc.createElement("button");
  bouton.type = "button";
  bouton.className = "wm-carnet__usage-bouton";
  pied.append(dit, " ", bouton);
  const peindre = (): void => {
    dit.textContent = compte
      ? "Pour s'améliorer, le carnet compte les clics, le temps passé et les pannes. " +
        "Ni ton nom, ni tes textes."
      : "Le carnet ne compte rien de ce que tu fais dans ce navigateur.";
    bouton.textContent = compte ? "Ne plus compter" : "Compter à nouveau";
  };
  bouton.addEventListener("click", () => {
    compte = !compte;
    //  CE QUI ATTENDAIT EST JETÉ : « ne plus compter » vaut tout de suite.
    usage = new Usage();
    usage.entrer(ici(), maintenant());
    try {
      stockage.ecrire(CLE_DU_CHOIX, compte ? "oui" : "non");
    } catch { /* le choix ne tiendra pas au rechargement */ }
    peindre();
  });
  peindre();
  doc.getElementById("wm-carnet-corps")?.append(pied);
}
