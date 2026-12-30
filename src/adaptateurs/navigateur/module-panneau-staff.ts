/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-panneau-staff.ts
//
//  COUVERT PAR : outils/panneau-staff.mjs — le panneau monté dans un
//  navigateur, avec une base simulée, et ce que les boutons font.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit
//   dire quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  Le panneau du staff, posé sur un sujet de la zone de gestion.
//
//  ── QUATRE ONGLETS, UNE CHOSE À LA FOIS ─────────────────────────────
//
//  « On part sur la B » — 25 décembre, sur la maquette « Panneau du
//  staff, deux directions » : La relève · À ranger · À répondre ·
//  Membres. Un onglet porte un point (la relève) ou un nombre (ce qui
//  attend) : on sait où regarder avant d'ouvrir quoi que ce soit.
//  Un cinquième depuis le 26 décembre, « Le carnet » : ce qui coince
//  dans le carnet de bord (0166), dans `module-usage-staff.ts`.
//
//  ── LA SECTION CACHÉE N'EST PAS LA SÉCURITÉ ─────────────────────────
//
//  `/f106-gestion` ne montre rien aux invités, et c'est bien. Mais ce
//  qui protège est `est_staff()`, côté base, qui refuse l'appel quelle
//  que soit la page d'où il part.
//
//  ── IL FAUT LE LAISSEZ-PASSER DU CARNET ─────────────────────────────
//
//  Les fonctions du staff sont ouvertes à `authenticated` : il faut le
//  jeton de la session, celui que le carnet garde déjà. Sans lui, le
//  panneau dit de se connecter plutôt que d'échouer en silence.
//
//  ── ON RECONNAÎT LE PANNEAU À SON BALISAGE ──────────────────────────
//
//  `[data-wm-staff]` dans la page, jamais un numéro de sujet.
// ════════════════════════════════════════════════════════════════════

import { type PorteDuStaff, poserLesBrechesDuStaff } from "./module-breche.ts";
import {
  compteDe,
  missionsDuPalier,
  palierDepuis,
  partDe,
} from "../../navigateur/palier-du-carnet.ts";
import {
  depuisEnClair,
  type EtatDeLaReleve,
  jugerLaReleve,
} from "../../domaine/etat-de-la-releve.ts";
import { type ConfigSupabase } from "./registre.ts";
import { appelerAvecLeJeton } from "./auth-supabase.ts";
import { laissezUtilisable } from "./laissez-utilisable.ts";
import { poserLUsageDuStaff } from "./module-usage-staff.ts";
import {
  type OutilsDuCoin,
  poserLeCalendrierDuStaff,
  poserLeGuideDuCoin,
  poserLeSalonDuStaff,
  poserLesMissions,
  poserLesRoles,
  poserValiderEtLier,
} from "./module-coin-du-staff.ts";
import { lesPnj } from "../../navigateur/pnj.ts";
import {
  adresseDuScript,
  especesDepuis,
  racineDesDonnees,
  racineDuDepot,
} from "./catalogue.ts";
import { deLArene } from "../../navigateur/vie.ts";
import { type DecorDesSprites, decorDesSprites } from "./module-tcard.ts";
import { Preferences } from "../../navigateur/preferences.ts";
import { StockageLocal } from "./stockage.ts";
import { chiffres, equipe, historique, identite, sac } from "./module-fiche-staff.ts";
import {
  avecLeMotif,
  avecLeRecent,
  changementDeGroupeEnClair,
  dejaDansLeSac,
  enChiffres,
  ficheDepuis,
  type FicheDuMembre,
  GROUPES_DANS_L_ORDRE,
  motifsDepuis,
  recentsDepuis,
  type Volet,
  voletDepuis,
} from "../../navigateur/fiche-du-membre.ts";
import {
  donArrive,
  especeTapee,
  NATURES_DE_POKEMON,
  preparerLeDon,
  type Sexe,
  SEXE_EN_CLAIR,
  sexesDe,
  talentsDe,
} from "../../navigateur/donner-un-pokemon.ts";
import {
  ancreDuMessage,
  autresPages,
  dateAcceptable,
  dateCourte,
  dateDuJour,
  enClair,
  etatDuSujetClos,
  type JoueurVu,
  lireLesEvenements,
  lireLesSujetsARanger,
  lirEtatDeLaReleve,
  type MedailleACocher,
  nomDuSujetClos,
  numeroDeMembre,
  numeroDeProfil,
  type SujetARanger,
  SUJETS_SUIVIS,
  type SujetSuivi,
} from "../../navigateur/panneau-staff.ts";
import {
  attendLeStaff,
  cadeauArrive,
  compteDeLaTache,
  decoupe,
  decrireLeCadeau,
  type DernierMessage,
  lireLesMembres,
  lireLesObjets,
  medailleRetiree,
  type Membre,
  type MembresDuForum,
  membresTrouves,
  type Objet,
  objetNomme,
  parQui,
  pointDeLaReleve,
  prenom,
  quandDeLaTache,
  retirable,
  reunirLesMembres,
} from "../../navigateur/panneau-staff-onglets.ts";

const CATEGORIES: Record<string, string> = {
  capture: "Capture",
  progression: "Progression",
  rp: "Écriture",
  forum: "Forum",
  entraide: "Entraide",
  speciale: "Spéciales",
};

//  LE COIN DU STAFF, 28 décembre : quatre outils de plus, dans l'ordre
//  de la maquette (planche 5). Ils vivent dans `module-coin-du-staff.ts`.
const ONGLETS = [
  { cle: "releve", nom: "La relève" },
  { cle: "ranger", nom: "À ranger" },
  { cle: "repondre", nom: "À répondre" },
  { cle: "valider", nom: "Valider et lier" },
  { cle: "membres", nom: "Membres" },
  { cle: "missions", nom: "Missions" },
  { cle: "calendrier", nom: "Le calendrier" },
  { cle: "salon", nom: "Le salon" },
  { cle: "roles", nom: "Les rôles" },
  { cle: "carnet", nom: "Le carnet" },
] as const;
type CleDOnglet = typeof ONGLETS[number]["cle"];

const MEMOIRE = "wm.staff.onglet";
const MEMOIRE_VOLET = "wm.staff.volet";
const MEMOIRE_RECENTS = "wm.staff.recents";
const MEMOIRE_MOTIFS = "wm.staff.motifs";

/** Un stockage refusé ne casse rien : on repart de zéro. */
function garder(cle: string, valeur: string): void {
  try {
    localStorage.setItem(cle, valeur);
  } catch { /* refusé */ }
}
function relire(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}

/** Les volets de la fiche d'un membre. */
const NOMS_DES_VOLETS: readonly (readonly [Volet, string])[] = [
  ["donner", "Donner"],
  ["progres", "Palier et badges"],
  ["medailles", "Médailles"],
  ["evenements", "Événements"],
  ["historique", "Historique"],
];

/** Le refus de la base, en clair. Il LÈVE : un panneau qui dit « rien
 *  ne s'est passé » quand la base a dit « PAS_STAFF » envoie le staff
 *  chercher la panne ailleurs. */
async function appel(
  acces: ConfigSupabase,
  jeton: string,
  fonction: string,
  p: Record<string, unknown>,
): Promise<unknown> {
  const reponse = await appelerAvecLeJeton(acces, jeton, fonction, p);
  const corps = await reponse.json().catch(() => null);
  if (reponse.ok) return corps;
  const dit = typeof corps === "object" && corps !== null
    ? String((corps as { message?: unknown }).message ?? "")
    : "";
  const code = dit.match(/[A-Z_]{4,}/);
  throw new Error(enClair(code === null ? `HTTP_${reponse.status}` : code[0]));
}

/** Le dernier message d'un sujet suivi : sa dernière page, son dernier
 *  bloc.
 *
 *  L'auteur se lit dans `.postprofile-name`, jamais dans le corps : un
 *  message qui cite quelqu'un porte son lien de profil. */
async function dernierMessage(sujet: SujetSuivi): Promise<DernierMessage | null> {
  const lireLaPage = async (chemin: string) => {
    const reponse = await fetch(chemin, { credentials: "same-origin" });
    if (!reponse.ok) throw new Error(`HTTP_${reponse.status}`);
    return new DOMParser().parseFromString(await reponse.text(), "text/html");
  };
  let doc = await lireLaPage(sujet.chemin);
  const suivantes = autresPages(
    [...doc.querySelectorAll(".pagination a")].map((a) => a.getAttribute("href") ?? ""),
    sujet.chemin,
  );
  const derniere = suivantes.at(-1);
  if (derniere !== undefined) doc = await lireLaPage(derniere);
  const blocs = [...doc.querySelectorAll(".post")]
    .filter((b) => b.querySelector(".postprofile-name") !== null);
  const bloc = blocs.at(-1);
  if (bloc === undefined) return null;
  const lien = bloc.querySelector('.postprofile-name a[href*="/u"]');
  const ancre = ancreDuMessage(bloc.id);
  const page = derniere ?? sujet.chemin;
  return {
    auteur: lien === null ? null : numeroDeProfil(lien.getAttribute("href") ?? ""),
    nom: (bloc.querySelector(".postprofile-name")?.textContent ?? "").trim(),
    lien: ancre === null ? page : `${page}#${ancre}`,
  };
}

function elem(nom: string, classe: string, texte = ""): HTMLElement {
  const e = document.createElement(nom);
  e.className = classe;
  if (texte !== "") e.textContent = texte;
  return e;
}

function bouton(classe: string, texte: string): HTMLButtonElement {
  const b = elem("button", classe, texte) as HTMLButtonElement;
  b.type = "button";
  return b;
}

function lireLeJoueur(brut: unknown): JoueurVu | null {
  if (typeof brut !== "object" || brut === null) return null;
  const d = brut as Record<string, unknown>;
  if (typeof d.pseudo !== "string" || !Array.isArray(d.aDecerner)) return null;
  return {
    forumUserId: Number(d.forumUserId),
    pseudo: d.pseudo,
    obtenues: Number(d.obtenues ?? 0),
    total: Number(d.total ?? 0),
    aDecerner: d.aDecerner as MedailleACocher[],
    automatiques: Array.isArray(d.automatiques) ? d.automatiques as MedailleACocher[] : [],
    obtenuesListe: Array.isArray(d.obtenuesListe)
      ? d.obtenuesListe as JoueurVu["obtenuesListe"]
      : [],
  };
}

const ILLISIBLE = "La base a répondu quelque chose d'illisible.";
const message = (e: unknown) => e instanceof Error ? e.message : String(e);

/** Ce qu'il faut pour le bloc des brèches ; absent tant qu'elles sont
 *  éteintes (`data/breches.json`). */
export type BrechesDuPanneau = Pick<PorteDuStaff, "reglages" | "zones">;

/** Ce que les outils du coin demandent en plus. */
export type CoinDuPanneau = {
  /** Le compte qui agit (`_userdata.user_id`), 0 s'il est inconnu. */
  readonly forumUserId: number;
  /** Un fichier de `data/`, ou `null`. */
  readonly fichier: (nom: string) => Promise<unknown>;
};

export function poserLePanneauDuStaff(
  acces: ConfigSupabase,
  breches: BrechesDuPanneau | null = null,
  coin: CoinDuPanneau = { forumUserId: 0, fichier: () => Promise.resolve(null) },
): void {
  const hote = document.querySelector<HTMLElement>("[data-wm-staff]");
  if (hote === null) return;

  async function leJeton(): Promise<string | null> {
    return (await laissezUtilisable({}, acces))?.jeton ?? null;
  }

  // ── LES ONGLETS ────────────────────────────────────────────────────
  const barreDOnglets = elem("div", "wm-staff__onglets");
  barreDOnglets.setAttribute("role", "tablist");
  barreDOnglets.setAttribute("aria-label", "Le panneau du staff");
  const boutons = new Map<CleDOnglet, HTMLButtonElement>();
  const panneaux = new Map<CleDOnglet, HTMLElement>();
  const nombres = new Map<CleDOnglet, HTMLElement>();
  const point = elem("span", "wm-staff__point wm-staff__point--inconnu");
  point.setAttribute("aria-hidden", "true");

  for (const o of ONGLETS) {
    const b = bouton("wm-staff__onglet", "");
    b.setAttribute("role", "tab");
    b.id = `wm-staff-onglet-${o.cle}`;
    b.setAttribute("aria-controls", `wm-staff-panneau-${o.cle}`);
    b.dataset.wmOnglet = o.cle;
    if (o.cle === "releve") b.append(point);
    b.append(elem("span", "wm-staff__onglet-nom", o.nom));
    const n = elem("span", "wm-staff__nombre");
    n.hidden = true;
    b.append(n);
    nombres.set(o.cle, n);
    b.addEventListener("click", () => ouvrir(o.cle));
    boutons.set(o.cle, b);
    barreDOnglets.append(b);

    const panneau = elem("section", `wm-staff__panneau wm-staff__panneau--${o.cle}`);
    panneau.id = `wm-staff-panneau-${o.cle}`;
    panneau.setAttribute("role", "tabpanel");
    panneau.setAttribute("aria-labelledby", b.id);
    panneaux.set(o.cle, panneau);
  }

  /*  LES FLÈCHES PASSENT D'UN ONGLET À L'AUTRE, comme l'attend un
      lecteur d'écran face à `role="tablist"`. */
  barreDOnglets.addEventListener("keydown", (ev) => {
    const cles = ONGLETS.map((o) => o.cle);
    const ici = cles.indexOf(
      (document.activeElement as HTMLElement | null)?.dataset.wmOnglet as CleDOnglet,
    );
    if (ici < 0) return;
    const vers = ev.key === "ArrowRight"
      ? (ici + 1) % cles.length
      : ev.key === "ArrowLeft"
      ? (ici - 1 + cles.length) % cles.length
      : ev.key === "Home"
      ? 0
      : ev.key === "End"
      ? cles.length - 1
      : -1;
    if (vers < 0) return;
    ev.preventDefault();
    ouvrir(cles[vers]);
    boutons.get(cles[vers])?.focus();
  });

  function ouvrir(cle: CleDOnglet): void {
    for (const o of ONGLETS) {
      const choisi = o.cle === cle;
      const b = boutons.get(o.cle)!;
      b.setAttribute("aria-selected", choisi ? "true" : "false");
      b.tabIndex = choisi ? 0 : -1;
      panneaux.get(o.cle)!.hidden = !choisi;
    }
    //  UNE COMMODITÉ, PAS UNE DONNÉE : le panneau rouvre sur le dernier
    //  onglet, et un stockage refusé ne casse rien.
    try {
      localStorage.setItem(MEMOIRE, cle);
    } catch { /* stockage refusé : on rouvrira sur la relève */ }
    if (cle === "carnet") chargerLUsage();
    outilsDuCoin.get(cle)?.();
  }

  function compter(cle: CleDOnglet, n: number | null): void {
    const bulle = nombres.get(cle)!;
    bulle.hidden = n === null || n === 0;
    bulle.textContent = n === null || n === 0 ? "" : String(n);
    const nom = ONGLETS.find((o) => o.cle === cle)!.nom;
    boutons.get(cle)!.setAttribute(
      "aria-label",
      n === null || n === 0 ? nom : `${nom}, ${n} en attente`,
    );
  }

  const motDErreur = elem("p", "wm-staff__mot wm-staff__mot--refus");
  motDErreur.hidden = true;
  function montrerLeRefus(texte: string): void {
    motDErreur.textContent = texte;
    motDErreur.hidden = false;
  }

  /** Un panneau qui ne peut rien montrer le dit chez lui, sans
   *  emporter les autres. */
  function direDans(panneau: HTMLElement, texte: string, refus = false): void {
    panneau.replaceChildren(
      elem("p", refus ? "wm-staff__mot wm-staff__mot--refus" : "wm-staff__mot", texte),
    );
  }

  // ── LES MEMBRES, CHARGÉS UNE FOIS ─────────────────────────────────
  //  La recherche et « À répondre » en ont besoin tous les deux : un
  //  seul appel, partagé.
  let membresPromis: Promise<MembresDuForum> | null = null;
  function lesMembres(): Promise<MembresDuForum> {
    membresPromis ??= (async () => {
      const jeton = await leJeton();
      if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
      const lu = lireLesMembres(await appel(acces, jeton, "membres_pour_le_staff", {}));
      if (lu === null) throw new Error(ILLISIBLE);
      return lu;
    })();
    membresPromis.catch(() => {
      membresPromis = null;
    });
    return membresPromis;
  }

  // ════════════════════════════════════════════════════════════════
  //  LA RELÈVE (0157)
  //
  //  « si le MJ est bien passé » — 24 décembre. LE VERDICT D'ABORD, en
  //  une phrase ; le détail des tâches dessous.
  // ════════════════════════════════════════════════════════════════
  //  SON PROPRE BLOC : il se vide à chaque lecture, et le panneau porte
  //  aussi les brèches quand elles sont allumées.
  const releve = elem("div", "wm-staff__releve");
  panneaux.get("releve")!.append(releve);

  function dessinerLaReleve(etat: EtatDeLaReleve): void {
    const verdict = pointDeLaReleve(etat);
    point.className = `wm-staff__point wm-staff__point--${verdict}`;
    releve.replaceChildren();

    if (etat.taches.length === 0) {
      releve.append(
        elem("p", "wm-staff__mot wm-staff__mot--refus", "Aucun passage depuis deux jours."),
      );
      return;
    }

    const depuis = depuisEnClair(etat.depuisEnSecondes);
    const boite = elem("div", `wm-staff__verdict wm-staff__verdict--${verdict}`);
    const signe = elem("span", "wm-staff__signe", verdict === "bon" ? "✓" : "!");
    signe.setAttribute("aria-hidden", "true");
    const dit = elem("div", "wm-staff__verdict-texte");
    let titre: string;
    let sous: string;
    if (etat.enErreur.length > 0) {
      titre = `Un souci : ${etat.enErreur.join(", ")} en erreur`;
      sous = `Dernier passage ${depuis}. L'erreur est écrite sur la tâche, plus bas.`;
    } else if (etat.sArreteDevant !== null) {
      titre = `Le passage s'arrête devant « ${etat.sArreteDevant} »`;
      sous = `Dernier passage ${depuis}. Tout ce qui vient après n'a pas tourné.`;
    } else if (verdict === "souci") {
      titre = `Le Maître du Jeu n'est pas passé depuis ${depuis.replace(/^il y a /, "")}`;
      sous = "Il passe d'habitude toutes les 5 minutes.";
    } else {
      titre = `Le Maître du Jeu est passé ${depuis}`;
      sous = `Les ${etat.taches.length} tâches ont tourné, aucune erreur.`;
    }
    dit.append(
      elem("strong", "wm-staff__verdict-titre", titre),
      elem("span", "wm-staff__verdict-sous", sous),
    );
    boite.append(signe, dit);
    releve.append(
      boite,
      elem(
        "p",
        "wm-staff__aide",
        "Il passe toutes les 5 minutes. Si ce message dit plus de 15 minutes, " +
          "ou s'il signale une erreur, c'est ici qu'on regarde en premier.",
      ),
    );

    const liste = elem("ul", "wm-staff__taches");
    for (const t of etat.taches) {
      const li = elem("li", `wm-staff__tache wm-staff__tache--${t.verdict}`);
      li.append(elem("span", "wm-staff__tache-nom", t.tache));
      const quand = quandDeLaTache(t);
      if (quand !== null) li.append(elem("span", "wm-staff__tache-quand", quand));
      const compte = compteDeLaTache(t.traites);
      if (compte !== null) li.append(elem("span", "wm-staff__tache-compte", compte));
      for (const e of t.erreurs) li.append(elem("p", "wm-staff__tache-erreur", e));
      liste.append(li);
    }
    releve.append(liste);
  }

  async function chargerLaReleve(): Promise<void> {
    const jeton = await leJeton();
    if (jeton === null) {
      direDans(releve, "Ouvre ton carnet pour voir la relève.");
      return;
    }
    try {
      const lu = lirEtatDeLaReleve(await appel(acces, jeton, "releve_etat", {}));
      if (lu === null) {
        direDans(releve, ILLISIBLE, true);
        return;
      }
      dessinerLaReleve(jugerLaReleve(lu, new Date()));
    } catch (e) {
      point.className = "wm-staff__point wm-staff__point--souci";
      direDans(releve, message(e), true);
    }
  }

  // ════════════════════════════════════════════════════════════════
  //  À RANGER (0143)
  //
  //  La relève pose « [Clôturé] » et le verrou ; le staff déplace le
  //  sujet, puis le coche ici, et la ligne s'en va.
  // ════════════════════════════════════════════════════════════════
  const clos = panneaux.get("ranger")!;
  clos.classList.add("wm-staff__clos");

  function dessinerLesClos(sujets: readonly SujetARanger[]): void {
    compter("ranger", sujets.length);
    clos.replaceChildren(
      elem(
        "p",
        "wm-staff__aide",
        "Après une clôture, le Maître du Jeu poste le bilan et verrouille le sujet. " +
          "Il te reste à le déplacer dans les archives, puis à le cocher ici.",
      ),
    );
    if (sujets.length === 0) {
      clos.append(elem("p", "wm-staff__mot", "Rien à ranger."));
      return;
    }
    const liste = elem("ul", "wm-staff__liste");
    for (const s of sujets) {
      const etat = etatDuSujetClos(s);
      const li = elem("li", "wm-staff__carte wm-staff__clos-ligne");
      li.dataset.wmEtat = etat.cle;
      li.dataset.wmSujet = String(s.sujetId);
      const tete = elem("div", "wm-staff__carte-tete");
      const lien = document.createElement("a");
      lien.className = "wm-staff__nom wm-staff__clos-titre";
      lien.href = `/t${s.sujetId}-`;
      lien.textContent = nomDuSujetClos(s);
      tete.append(lien, elem("span", "wm-staff__date", `Clôturé le ${dateCourte(s.closLe)}`));
      const ranger = bouton("wm-staff__creux wm-staff__ranger", "Je l'ai déplacé");
      ranger.setAttribute("aria-label", `« ${nomDuSujetClos(s)} » : je l'ai déplacé`);
      ranger.addEventListener("click", async () => {
        ranger.disabled = true;
        try {
          const jeton = await leJeton();
          if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
          await appel(acces, jeton, "ranger_un_sujet", { sujetId: s.sujetId });
          //  ON RELIT : un autre membre du staff a pu ranger un sujet
          //  entre-temps.
          await chargerLesClos();
        } catch (e) {
          ranger.disabled = false;
          montrerLeRefus(message(e));
        }
      });
      li.append(
        tete,
        elem(
          "span",
          `wm-staff__etiquette wm-staff__clos-etat wm-staff__etiquette--${etat.cle}`,
          etat.texte,
        ),
        ranger,
      );
      liste.append(li);
    }
    clos.append(liste);
  }

  async function chargerLesClos(): Promise<void> {
    const jeton = await leJeton();
    if (jeton === null) {
      direDans(clos, "Ouvre ton carnet pour voir les sujets à ranger.");
      return;
    }
    try {
      const sujets = lireLesSujetsARanger(
        await appel(acces, jeton, "sujets_clos_a_ranger", {}),
      );
      if (sujets === null) {
        direDans(clos, ILLISIBLE, true);
        return;
      }
      dessinerLesClos(sujets);
    } catch (e) {
      direDans(clos, message(e), true);
    }
  }

  // ════════════════════════════════════════════════════════════════
  //  À RÉPONDRE (0164)
  //
  //  « que si la dernière personne qui a posté n'est pas un membre du
  //  staff » — 25 décembre. Les trois sujets où l'on écrit au staff.
  //  UNE LECTURE QUI ÉCHOUE LE DIT : « on ne sait pas » n'est pas
  //  « rien à faire ».
  // ════════════════════════════════════════════════════════════════
  const repondre = panneaux.get("repondre")!;

  async function chargerARepondre(): Promise<void> {
    let staff: ReadonlySet<number>;
    try {
      staff = (await lesMembres()).staff;
    } catch (e) {
      direDans(repondre, message(e), true);
      return;
    }
    const lus = await Promise.all(SUJETS_SUIVIS.map(async (sujet) => {
      try {
        return { sujet, dernier: await dernierMessage(sujet), lu: true };
      } catch {
        return { sujet, dernier: null, lu: false };
      }
    }));
    const attendent = lus.filter((l) => attendLeStaff(l.dernier, staff));
    compter("repondre", attendent.length);

    repondre.replaceChildren(
      elem(
        "p",
        "wm-staff__aide",
        "Les trois sujets où les membres écrivent au staff. Un sujet n'apparaît ici " +
          "que si le dernier message n'est pas celui du staff : quelqu'un attend une réponse.",
      ),
    );
    if (attendent.length === 0) {
      repondre.append(elem("p", "wm-staff__mot", "Personne n'attend de réponse."));
    } else {
      const liste = elem("ul", "wm-staff__liste");
      for (const { sujet, dernier } of attendent) {
        const li = elem("li", "wm-staff__carte wm-staff__attente");
        li.dataset.wmSujet = sujet.clef;
        const tete = elem("div", "wm-staff__carte-tete");
        const qui = elem("span", "wm-staff__date", "Dernier message de ");
        qui.append(elem("strong", "wm-staff__qui", dernier!.nom || "quelqu'un"));
        tete.append(elem("strong", "wm-staff__nom", sujet.nom), qui);
        const aller = document.createElement("a");
        aller.className = "wm-staff__plein wm-staff__repondre";
        aller.href = dernier!.lien;
        aller.textContent = "Lire et répondre";
        li.append(tete, aller);
        liste.append(li);
      }
      repondre.append(liste);
    }
    const autres = lus.filter((l) => !attendent.includes(l));
    if (autres.length > 0) {
      const pied = elem("ul", "wm-staff__calmes");
      for (const { sujet, lu } of autres) {
        const li = elem(
          "li",
          "wm-staff__calme",
          lu
            ? `✓ ${sujet.nom} : le staff a répondu en dernier.`
            : `${sujet.nom} : lecture impossible, le forum n'a pas répondu.`,
        );
        li.dataset.wmVu = lu ? "calme" : "inconnu";
        pied.append(li);
      }
      repondre.append(pied);
    }
  }

  // ════════════════════════════════════════════════════════════════
  //  MEMBRES
  //
  //  « On peut rechercher facilement un membre même avec le début de
  //  son nom ? » — 25 décembre. Le numéro et `/u7` marchent encore.
  // ════════════════════════════════════════════════════════════════
  const membres = panneaux.get("membres")!;
  const barre = elem("form", "wm-staff__barre");
  const etiquette = elem("label", "wm-staff__etiquette-champ", "Chercher un membre");
  etiquette.setAttribute("for", "wm-staff-cherche");
  const champ = document.createElement("input");
  champ.id = "wm-staff-cherche";
  champ.className = "wm-staff__champ";
  champ.type = "text";
  champ.autocomplete = "off";
  champ.placeholder = "Le début d'un nom, ou un numéro de membre";
  champ.setAttribute("role", "combobox");
  champ.setAttribute("aria-autocomplete", "list");
  champ.setAttribute("aria-expanded", "false");
  champ.setAttribute("aria-controls", "wm-staff-suggestions");
  const suggestions = elem("ul", "wm-staff__suggestions");
  suggestions.id = "wm-staff-suggestions";
  suggestions.setAttribute("role", "listbox");
  suggestions.setAttribute("aria-label", "Membres trouvés");
  suggestions.hidden = true;
  barre.append(etiquette, champ, suggestions);
  const recents = elem("div", "wm-staff__choix wm-staff__recents");
  recents.setAttribute("role", "group");
  recents.setAttribute("aria-label", "Les derniers membres ouverts");
  const vue = elem("div", "wm-staff__vue");
  //  LES MOTIFS DÉJÀ ÉCRITS se reproposent dans tous les champs
  //  « Pourquoi ? » : le lot d'un événement part à plusieurs personnes.
  const motifsConnus = document.createElement("datalist");
  motifsConnus.id = "wm-staff-motifs";
  function proposerLesMotifs(): void {
    motifsConnus.replaceChildren(
      ...motifsDepuis(relire(MEMOIRE_MOTIFS)).map((m) => {
        const o = document.createElement("option");
        o.value = m;
        return o;
      }),
    );
  }
  function retenirLeMotif(motif: string): void {
    const suite = avecLeMotif(motifsDepuis(relire(MEMOIRE_MOTIFS)), motif);
    garder(MEMOIRE_MOTIFS, JSON.stringify(suite));
    proposerLesMotifs();
  }
  proposerLesMotifs();
  function montrerLesRecents(): void {
    const l = recentsDepuis(relire(MEMOIRE_RECENTS));
    recents.hidden = l.length === 0;
    recents.replaceChildren(...l.map((m) => {
      const b = bouton("wm-staff__puce wm-staff__recent", m.pseudo);
      b.setAttribute("aria-pressed", m.forumUserId === ouvert ? "true" : "false");
      b.addEventListener("click", () => choisir(m));
      return b;
    }));
  }
  membres.append(barre, recents, motifsConnus, vue);

  let catalogue: Membre[] = [];
  /** Le membre affiché, et sa fiche quand elle a répondu. */
  let ouvert: number | null = null;
  let fiche: FicheDuMembre | null = null;

  /** La bulle d'un membre : son avatar, ou son initiale s'il n'en a pas.
   *
   *  « quand je cherche Jake : la bulle doit afficher son avatar » — 26
   *  décembre. L'avatar vient de la liste des membres du forum. */
  function bulle(
    pseudo: string,
    avatar: string | null | undefined,
    grande = false,
  ): HTMLElement {
    const b = elem(
      "span",
      `wm-staff__initiale${grande ? " wm-staff__initiale--grande" : ""}`,
      avatar ? "" : pseudo.slice(0, 1).toUpperCase(),
    );
    b.setAttribute("aria-hidden", "true");
    if (avatar) {
      const img = document.createElement("img");
      img.className = "wm-staff__avatar";
      img.src = avatar;
      img.alt = "";
      img.loading = "lazy";
      //  UN AVATAR QUI NE CHARGE PAS rend l'initiale, pas une image cassée.
      img.addEventListener("error", () => {
        img.remove();
        b.textContent = pseudo.slice(0, 1).toUpperCase();
      });
      b.append(img);
    }
    return b;
  }

  /** La liste des membres du FORUM : tout le monde, validé ou non, avec
   *  son avatar. Le gabarit de la liste est le nôtre (`wm-membres`). */
  async function laListeDuForum(): Promise<Membre[]> {
    const lire = async (chemin: string) => {
      const r = await fetch(chemin, { credentials: "same-origin" });
      if (!r.ok) throw new Error(`HTTP_${r.status}`);
      return new DOMParser().parseFromString(await r.text(), "text/html");
    };
    const premiere = await lire("/memberlist");
    const suivantes = [
      ...new Set(
        [...premiere.querySelectorAll(".pagination a")]
          .map((a) => a.getAttribute("href") ?? "")
          .filter((h) => /start=\d+/.test(h)),
      ),
    ].slice(0, 20);
    const pages = [premiere, ...await Promise.all(suivantes.map(lire))];
    const vus: Membre[] = [];
    for (const doc of pages) {
      for (const ligne of doc.querySelectorAll(".wm-membres__ligne")) {
        const lien = ligne.querySelector<HTMLAnchorElement>('a.wm-membres__nom[href^="/u"]');
        const numero = numeroDeProfil(lien?.getAttribute("href") ?? "");
        const pseudo = (lien?.textContent ?? "").trim();
        if (numero === null || pseudo === "") continue;
        const img = ligne.querySelector<HTMLImageElement>(".wm-membres__avatar img");
        vus.push({ forumUserId: numero, pseudo, avatar: img?.getAttribute("src") ?? null });
      }
    }
    return vus;
  }

  /** Le forum ET la base. L'un des deux peut manquer : on cherche avec
   *  ce qui a répondu. */
  let repertoirePromis: Promise<Membre[]> | null = null;
  function leRepertoire(): Promise<Membre[]> {
    repertoirePromis ??= Promise.all([
      laListeDuForum().catch(() => [] as Membre[]),
      lesMembres().then((m) => [...m.membres]).catch(() => [] as Membre[]),
    ]).then(([forum, base]) => reunirLesMembres(forum, base));
    return repertoirePromis;
  }

  function proposer(): void {
    const trouves = membresTrouves(catalogue, champ.value);
    suggestions.replaceChildren();
    for (const m of trouves) {
      const li = elem("li", "wm-staff__suggestion-ligne");
      li.setAttribute("role", "presentation");
      const b = bouton("wm-staff__suggestion", "");
      b.setAttribute("role", "option");
      const initiale = bulle(m.pseudo, m.avatar);
      const { avant, gras, apres } = decoupe(m.pseudo, champ.value);
      const nom = elem("span", "wm-staff__suggestion-nom");
      nom.append(
        document.createTextNode(avant),
        elem("strong", "", gras),
        document.createTextNode(apres),
      );
      b.append(
        initiale,
        nom,
        ...(m.enJeu === false
          ? [elem("span", "wm-staff__etiquette wm-staff__pas-valide", "pas encore validé")]
          : []),
        elem("span", "wm-staff__suggestion-numero", `n° ${m.forumUserId}`),
      );
      b.addEventListener("click", () => choisir(m));
      li.append(b);
      suggestions.append(li);
    }
    const montree = trouves.length > 0;
    suggestions.hidden = !montree;
    champ.setAttribute("aria-expanded", montree ? "true" : "false");
  }

  function choisir(m: Membre): void {
    champ.value = m.pseudo;
    suggestions.hidden = true;
    champ.setAttribute("aria-expanded", "false");
    void chercher(m.forumUserId);
  }

  champ.addEventListener("focus", () => {
    void leRepertoire().then((tous) => {
      catalogue = tous;
      proposer();
    });
  });
  champ.addEventListener("input", () => {
    motDErreur.hidden = true;
    proposer();
  });
  champ.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" && !suggestions.hidden) {
      ev.preventDefault();
      suggestions.querySelector<HTMLButtonElement>("button")?.focus();
    } else if (ev.key === "Escape") {
      suggestions.hidden = true;
      champ.setAttribute("aria-expanded", "false");
    }
  });
  suggestions.addEventListener("keydown", (ev) => {
    const tous = [...suggestions.querySelectorAll<HTMLButtonElement>("button")];
    const ici = tous.indexOf(document.activeElement as HTMLButtonElement);
    if (ev.key === "ArrowDown" && ici < tous.length - 1) {
      ev.preventDefault();
      tous[ici + 1].focus();
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      (ici > 0 ? tous[ici - 1] : champ).focus();
    } else if (ev.key === "Escape") {
      champ.focus();
      suggestions.hidden = true;
    }
  });

  barre.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const trouves = membresTrouves(catalogue, champ.value);
    if (trouves.length === 1) {
      choisir(trouves[0]);
      return;
    }
    //  LE NUMÉRO MARCHE SANS LA LISTE : si `membres_pour_le_staff`
    //  n'a pas répondu, le panneau reste utilisable.
    const numero = numeroDeMembre(champ.value);
    if (numero !== null) {
      suggestions.hidden = true;
      void chercher(numero);
      return;
    }
    montrerLeRefus(
      trouves.length === 0
        ? "Personne ne correspond. Essaie le début du nom, ou un numéro de membre comme 4 ou /u4."
        : "Plusieurs membres correspondent : choisis dans la liste.",
    );
  });

  /** Un compte inscrit mais pas validé : il n'a pas de personnage en
   *  jeu, donc ni sac, ni médailles. On le montre quand même, avec ce
   *  qu'on sait de lui. */
  function afficherPasValide(m: Membre): void {
    const tete = elem("div", "wm-staff__tete");
    tete.append(bulle(m.pseudo, m.avatar, true), quiEst(m.pseudo, m.forumUserId));
    vue.replaceChildren(
      tete,
      elem(
        "p",
        "wm-staff__mot wm-staff__pas-valide-mot",
        "Pas encore validé : son personnage n'est pas en jeu. Offrir et décerner " +
          "seront possibles une fois sa présentation validée.",
      ),
    );
  }

  function quiEst(pseudo: string, numero: number): HTMLElement {
    const qui = elem("div", "wm-staff__qui-est");
    const sous = elem("span", "wm-staff__compte", `membre n° ${numero} · `);
    const profil = document.createElement("a");
    profil.href = `/u${numero}`;
    profil.textContent = "voir le profil";
    sous.append(profil);
    qui.append(elem("span", "wm-staff__pseudo", pseudo), sous);
    return qui;
  }

  async function chercher(numero: number): Promise<void> {
    motDErreur.hidden = true;
    const connu = catalogue.find((m) => m.forumUserId === numero);
    if (connu?.enJeu === false) {
      ouvert = null;
      montrerLesRecents();
      afficherPasValide(connu);
      return;
    }
    //  LE MÊME MEMBRE QU'ON RELIT, après un geste : sa fiche reste en
    //  place jusqu'à la réponse. La vider faisait remonter la page.
    if (numero !== ouvert) {
      ouvert = null;
      vue.replaceChildren(elem("p", "wm-staff__mot", "Un instant…"));
    }
    const jeton = await leJeton();
    if (jeton === null) {
      vue.replaceChildren();
      montrerLeRefus("Ouvre ton carnet d'abord : le panneau a besoin de ta session.");
      return;
    }
    try {
      const vu = lireLeJoueur(
        await appel(acces, jeton, "medailles_a_decerner", { forumUserId: numero }),
      );
      if (vu === null) {
        vue.replaceChildren();
        montrerLeRefus(ILLISIBLE);
        return;
      }
      afficher(vu);
    } catch (e) {
      //  « JOUEUR_INCONNU » pour un compte que le forum connaît : c'est un
      //  membre pas encore validé, pas une erreur.
      if (connu !== undefined && /aucun personnage validé/i.test(message(e))) {
        afficherPasValide({ ...connu, enJeu: false });
        return;
      }
      vue.replaceChildren();
      montrerLeRefus(message(e));
    }
  }

  // ── LA FICHE (0191) ───────────────────────────────────────────────
  //
  //  « Améliore le panneau staff encore, surtout la partie du joueur » —
  //  28 décembre. Tout s'empilait sur une colonne : sept blocs et plus
  //  de quarante boutons. D'abord ce qu'il A, puis un volet à la fois.
  let decorPromis: Promise<DecorDesSprites> | null = null;
  function leDecor(): Promise<DecorDesSprites | null> {
    const script = adresseDuScript(document);
    const racine = racineDesDonnees(script);
    if (racine === null) return Promise.resolve(null);
    decorPromis ??= decorDesSprites(
      racine,
      racineDuDepot(script),
      new Preferences(new StockageLocal()).styleDeSprite(),
    );
    return decorPromis;
  }

  /** Ce qui s'affiche depuis la fiche, et se refait après chaque geste. */
  let dessinerLaFiche: () => void = () => {};
  async function chargerLaFiche(numero: number): Promise<void> {
    try {
      const jeton = await leJeton();
      if (jeton === null) return;
      const [lue] = await Promise.all([
        appel(acces, jeton, "fiche_du_membre", { forumUserId: numero }).then(ficheDepuis),
        leDecor().then((d) => decor = d),
      ]);
      if (ouvert !== numero) return;
      fiche = lue;
      ficheEnPanne = lue === null;
    } catch {
      if (ouvert !== numero) return;
      ficheEnPanne = true;
    }
    dessinerLaFiche();
  }
  let decor: DecorDesSprites | null = null;
  let ficheEnPanne = false;

  function afficher(vu: JoueurVu): void {
    if (fiche?.forumUserId !== vu.forumUserId) {
      fiche = null;
      ficheEnPanne = false;
    }
    ouvert = vu.forumUserId;
    garder(
      MEMOIRE_RECENTS,
      JSON.stringify(avecLeRecent(recentsDepuis(relire(MEMOIRE_RECENTS)), vu)),
    );
    montrerLesRecents();

    const tete = elem("div", "wm-staff__tete");
    const avatar = catalogue.find((m) => m.forumUserId === vu.forumUserId)?.avatar;
    const qui = quiEst(vu.pseudo, vu.forumUserId);
    tete.append(bulle(vu.pseudo, avatar, true), qui);
    const resume = elem("div", "wm-staff__resume");

    const leSac = elem("div", "wm-staff__sac-hote");
    const passe = elem("section", "wm-staff__bloc wm-staff__passe");
    const donner = elem("div", "wm-staff__volet");
    const don = donnerUnPokemon(vu);
    const cadeau = offrir(vu, don);
    donner.append(cadeau.bloc, don.bloc, leSac);
    const progres = elem("div", "wm-staff__volet");
    const leGroupe = sonGroupe(vu);
    progres.append(palier(vu), leGroupe.bloc, badges(vu));
    const contenus: Readonly<Record<Volet, HTMLElement>> = {
      donner,
      progres,
      medailles: medailles(vu),
      evenements: evenements(vu),
      historique: passe,
    };

    const barreDesVolets = elem("div", "wm-staff__volets");
    barreDesVolets.setAttribute("role", "tablist");
    barreDesVolets.setAttribute("aria-label", `La fiche de ${vu.pseudo}`);
    const boutonsDesVolets = NOMS_DES_VOLETS.map(([cle, nom]) => {
      const b = bouton("wm-staff__volet-bouton", nom);
      b.id = `wm-staff-volet-${cle}`;
      b.dataset.wmVolet = cle;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", `wm-staff-contenu-${cle}`);
      b.addEventListener("click", () => montrer(cle));
      contenus[cle].id = `wm-staff-contenu-${cle}`;
      contenus[cle].setAttribute("role", "tabpanel");
      contenus[cle].setAttribute("aria-labelledby", b.id);
      return b;
    });
    const montrer = (cle: Volet): void => {
      for (const b of boutonsDesVolets) {
        const sien = b.dataset.wmVolet === cle;
        b.setAttribute("aria-selected", sien ? "true" : "false");
        b.tabIndex = sien ? 0 : -1;
      }
      for (const [v] of NOMS_DES_VOLETS) contenus[v].hidden = v !== cle;
      motDErreur.hidden = true;
      garder(MEMOIRE_VOLET, cle);
    };
    barreDesVolets.addEventListener("keydown", (ev) => {
      const ici = boutonsDesVolets.indexOf(document.activeElement as HTMLButtonElement);
      const pas = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
      if (ici < 0 || pas === 0) return;
      ev.preventDefault();
      const b = boutonsDesVolets.at((ici + pas) % boutonsDesVolets.length)!;
      b.click();
      b.focus();
    });
    barreDesVolets.append(...boutonsDesVolets);

    dessinerLaFiche = () => {
      if (fiche === null) {
        const mot = elem(
          "p",
          "wm-staff__mot",
          ficheEnPanne
            ? "Son résumé n'a pas répondu. Les gestes, plus bas, marchent quand même."
            : "Un instant…",
        );
        resume.replaceChildren(mot);
        passe.replaceChildren(mot.cloneNode(true));
        leSac.replaceChildren();
        return;
      }
      const f = fiche;
      qui.querySelector(".wm-staff__identite")?.remove();
      qui.append(identite(f, (n) => {
        champ.value = f.autres.find((a) => a.forumUserId === n)?.pseudo ?? "";
        void chercher(n);
      }));
      resume.replaceChildren(chiffres(f), equipe(f, decor));
      const deplie = leSac.querySelector("details")?.open === true;
      const s = sac(f) as HTMLDetailsElement;
      s.open = deplie;
      leSac.replaceChildren(s);
      passe.replaceChildren(...historique(f));
      cadeau.rafraichir();
      leGroupe.rafraichir(f.groupe);
    };
    dessinerLaFiche();
    vue.replaceChildren(tete, resume, barreDesVolets, ...Object.values(contenus));
    montrer(voletDepuis(relire(MEMOIRE_VOLET)));
    void chargerLaFiche(vu.forumUserId);
  }

  // ── OFFRIR (0164) — en premier, demandé sur la maquette ───────────
  let objets: Objet[] | null = null;
  async function lesObjets(): Promise<Objet[]> {
    if (objets !== null) return objets;
    const reponse = await fetch(`${acces.url}/rest/v1/objet?select=slug,nom&order=nom`, {
      credentials: "omit",
      headers: { apikey: acces.clePubliable, Accept: "application/json" },
    });
    if (!reponse.ok) {
      throw new Error(`Le catalogue des objets n'a pas répondu (HTTP ${reponse.status}).`);
    }
    const lu = lireLesObjets(await reponse.json());
    if (lu === null) throw new Error(ILLISIBLE);
    objets = lu;
    return lu;
  }

  type DonDePokemon = { readonly bloc: HTMLElement; readonly preparer: () => void };

  function offrir(
    vu: JoueurVu,
    don: DonDePokemon,
  ): { readonly bloc: HTMLElement; readonly rafraichir: () => void } {
    const bloc = elem("section", "wm-staff__bloc wm-staff__offrir");
    bloc.append(
      elem("h4", "wm-staff__surtitre", "Offrir quelque chose"),
      elem(
        "p",
        "wm-staff__aide",
        "Ça lui arrive tout de suite. Le motif est obligatoire : il reste dans " +
          "l'historique, avec ton nom.",
      ),
    );

    let quoi: "argent" | "objet" | "retrait" | "pokemon" = "argent";
    const choix = elem("div", "wm-staff__choix");
    choix.setAttribute("role", "group");
    choix.setAttribute("aria-label", "Quoi offrir");
    const parArgent = bouton("wm-staff__puce", "Des Pokédollars");
    const parObjet = bouton("wm-staff__puce", "Un objet");
    const parRetrait = bouton(
      "wm-staff__puce wm-staff__puce--retrait",
      "Retirer des Pokédollars",
    );
    const parPokemon = bouton("wm-staff__puce wm-staff__puce--pokemon", "Un Pokémon");
    choix.append(parArgent, parObjet, parPokemon, parRetrait);

    const ligneArgent = elem("div", "wm-staff__champ-ligne");
    const lblMontant = elem("label", "wm-staff__etiquette-champ", "Combien de Pokédollars ?");
    const montant = document.createElement("input");
    montant.className = "wm-staff__champ wm-staff__montant";
    montant.id = `wm-staff-montant-${vu.forumUserId}`;
    montant.inputMode = "numeric";
    montant.value = "";
    montant.placeholder = "500";
    lblMontant.setAttribute("for", montant.id);
    const solde = elem("p", "wm-staff__compte wm-staff__solde");
    ligneArgent.append(lblMontant, montant, solde);

    const ligneObjet = elem("div", "wm-staff__champ-ligne wm-staff__champ-ligne--deux");
    const colObjet = elem("div", "wm-staff__colonne");
    const lblObjet = elem("label", "wm-staff__etiquette-champ", "Quel objet ?");
    const objet = document.createElement("input");
    objet.className = "wm-staff__champ wm-staff__objet";
    objet.id = `wm-staff-objet-${vu.forumUserId}`;
    objet.placeholder = "Le début du nom de l'objet";
    objet.autocomplete = "off";
    const liste = document.createElement("datalist");
    liste.id = `wm-staff-objets-${vu.forumUserId}`;
    objet.setAttribute("list", liste.id);
    lblObjet.setAttribute("for", objet.id);
    const deja = elem("p", "wm-staff__compte wm-staff__deja-au-sac");
    colObjet.append(lblObjet, objet, liste, deja);
    const colQuantite = elem("div", "wm-staff__colonne wm-staff__colonne--etroite");
    const lblQuantite = elem("label", "wm-staff__etiquette-champ", "Combien ?");
    const quantite = document.createElement("input");
    quantite.className = "wm-staff__champ wm-staff__quantite";
    quantite.id = `wm-staff-quantite-${vu.forumUserId}`;
    quantite.inputMode = "numeric";
    quantite.value = "1";
    lblQuantite.setAttribute("for", quantite.id);
    colQuantite.append(lblQuantite, quantite);
    ligneObjet.append(colObjet, colQuantite);

    const ligneMotif = elem("div", "wm-staff__champ-ligne");
    const lblMotif = elem("label", "wm-staff__etiquette-champ", "Pourquoi ? ");
    lblMotif.append(elem("span", "wm-staff__facultatif", "(obligatoire)"));
    const motif = document.createElement("input");
    motif.className = "wm-staff__champ wm-staff__motif";
    motif.id = `wm-staff-motif-${vu.forumUserId}`;
    motif.maxLength = 300;
    motif.placeholder = "Par exemple : gagnante de l'événement de Noël";
    lblMotif.setAttribute("for", motif.id);
    motif.setAttribute("list", motifsConnus.id);
    ligneMotif.append(lblMotif, motif);

    const actions = elem("div", "wm-staff__actions");
    const envoyer = bouton("wm-staff__donner wm-staff__offrir-bouton", "Offrir");
    const dit = elem("p", "wm-staff__mot wm-staff__offrir-mot");
    dit.setAttribute("aria-live", "polite");
    actions.append(envoyer, dit);

    const decrire = () =>
      decrireLeCadeau({
        forumUserId: vu.forumUserId,
        prenom: prenom(vu.pseudo),
        quoi: quoi === "pokemon" ? "argent" : quoi,
        montant: montant.value,
        objet: objetNomme(objets ?? [], objet.value),
        quantite: quantite.value,
        motif: motif.value,
      });
    const rafraichir = () => {
      parArgent.setAttribute("aria-pressed", quoi === "argent" ? "true" : "false");
      parObjet.setAttribute("aria-pressed", quoi === "objet" ? "true" : "false");
      parRetrait.setAttribute("aria-pressed", quoi === "retrait" ? "true" : "false");
      lblMontant.textContent = quoi === "retrait"
        ? "Combien de Pokédollars retirer ?"
        : "Combien de Pokédollars ?";
      parPokemon.setAttribute("aria-pressed", quoi === "pokemon" ? "true" : "false");
      ligneArgent.hidden = quoi !== "argent" && quoi !== "retrait";
      ligneObjet.hidden = quoi !== "objet";
      //  UN POKÉMON A SON PROPRE FORMULAIRE, motif et bouton compris.
      ligneMotif.hidden = quoi === "pokemon";
      actions.hidden = quoi === "pokemon";
      don.bloc.hidden = quoi !== "pokemon";
      solde.textContent = fiche === null
        ? ""
        : `Son solde : ${enChiffres(fiche.pokedollars)} Pokédollars.`;
      deja.textContent = dejaDansLeSac(
        fiche,
        objetNomme(objets ?? [], objet.value)?.nom ?? null,
      );
      envoyer.textContent = decrire().bouton;
    };
    parPokemon.addEventListener("click", () => {
      quoi = "pokemon";
      rafraichir();
      don.preparer();
    });
    parArgent.addEventListener("click", () => {
      quoi = "argent";
      rafraichir();
    });
    parRetrait.addEventListener("click", () => {
      quoi = "retrait";
      rafraichir();
    });
    parObjet.addEventListener("click", () => {
      quoi = "objet";
      rafraichir();
      lesObjets().then((tous) => {
        liste.replaceChildren(...tous.map((o) => {
          const opt = document.createElement("option");
          opt.value = o.nom;
          return opt;
        }));
        rafraichir();
      }).catch((e) => {
        dit.className = "wm-staff__mot wm-staff__mot--refus wm-staff__offrir-mot";
        dit.textContent = message(e);
      });
    });
    for (const c of [montant, objet, quantite, motif]) c.addEventListener("input", rafraichir);

    envoyer.addEventListener("click", async () => {
      const cadeau = decrire();
      if (!cadeau.ok) {
        dit.className = "wm-staff__mot wm-staff__mot--refus wm-staff__offrir-mot";
        dit.textContent = cadeau.manque;
        return;
      }
      envoyer.disabled = true;
      dit.className = "wm-staff__mot wm-staff__offrir-mot";
      dit.textContent = "Un instant…";
      try {
        const jeton = await leJeton();
        if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
        const lu = cadeauArrive(await appel(acces, jeton, cadeau.fonction, cadeau.appel));
        dit.className = "wm-staff__mot wm-staff__reussi wm-staff__offrir-mot";
        dit.textContent = lu ?? "C'est fait.";
        retenirLeMotif(motif.value);
        //  LE MOTIF SE VIDE : un second clic par réflexe ne renvoie pas
        //  le même cadeau, il demande un nouveau motif.
        motif.value = "";
        rafraichir();
        void chargerLaFiche(vu.forumUserId);
      } catch (e) {
        dit.className = "wm-staff__mot wm-staff__mot--refus wm-staff__offrir-mot";
        dit.textContent = message(e);
      } finally {
        envoyer.disabled = false;
      }
    });

    bloc.append(choix, ligneArgent, ligneObjet, ligneMotif, actions);
    rafraichir();
    return { bloc, rafraichir };
  }

  // ── LES MÉDAILLES À DÉCERNER À LA MAIN ─────────────────────────────
  function medailles(vu: JoueurVu): HTMLElement {
    const bloc = elem("section", "wm-staff__bloc wm-staff__medailles");
    bloc.append(
      elem("h4", "wm-staff__surtitre", "Médailles à décerner toi-même"),
      elem(
        "p",
        "wm-staff__aide",
        "Le Maître du Jeu décerne seul celles qu'il sait compter (captures, niveaux, " +
          "badges, RP, messages…). Celles-ci, il ne peut pas les voir : c'est à vous de juger. " +
          "Celles déjà obtenues n'apparaissent pas.",
      ),
    );

    if (vu.aDecerner.length === 0) {
      bloc.append(
        elem("p", "wm-staff__mot", "Rien à décerner à la main : la relève s'occupe du reste."),
      );
    } else {
      const cats = [...new Set(vu.aDecerner.map((m) => m.categorie))];
      let filtre: string | null = null;
      const puces = elem("div", "wm-staff__choix");
      puces.setAttribute("role", "group");
      puces.setAttribute("aria-label", "Familles de médailles");
      const ligneDate = elem("div", "wm-staff__date-ligne");
      const lblDate = elem("label", "wm-staff__etiquette-champ", "Obtenue le");
      const date = document.createElement("input");
      date.className = "wm-staff__champ wm-staff__date-champ";
      date.id = `wm-staff-date-${vu.forumUserId}`;
      date.type = "date";
      date.value = dateDuJour(new Date());
      //  LE NAVIGATEUR BORNE AUSSI, mais on revérifie avant d'envoyer :
      //  `max` ne tient pas si le champ est tapé à la main.
      date.max = dateDuJour(new Date());
      lblDate.setAttribute("for", date.id);
      ligneDate.append(lblDate, date);

      const liste = elem("ul", "wm-staff__medaille-liste");
      const lignes: { li: HTMLElement; categorie: string }[] = [];
      for (const med of vu.aDecerner) {
        const li = elem("li", "wm-staff__ligne");
        const txt = elem("div", "wm-staff__ligne-texte");
        txt.append(
          elem("strong", "wm-staff__nom", med.nom),
          elem("span", "wm-staff__exigence", med.exigence),
          elem("span", "wm-staff__gain", med.recompense),
        );
        const donner = bouton("wm-staff__creux wm-staff__donner-medaille", "Décerner");
        donner.setAttribute("aria-label", `Décerner « ${med.nom} »`);
        donner.addEventListener("click", async () => {
          if (!dateAcceptable(date.value, new Date())) {
            montrerLeRefus("Cette date n'est pas une date passée.");
            return;
          }
          donner.disabled = true;
          try {
            const jeton = await leJeton();
            if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
            await appel(acces, jeton, "decerner_depuis_le_staff", {
              forumUserId: vu.forumUserId,
              medaille: med.slug,
              le: date.value,
            });
            //  ON RELIT PLUTÔT QUE DE RETIRER LA LIGNE : la récompense
            //  vient d'être versée, et le compte a bougé.
            await chercher(vu.forumUserId);
          } catch (e) {
            donner.disabled = false;
            montrerLeRefus(message(e));
          }
        });
        li.append(txt, donner);
        liste.append(li);
        lignes.push({ li, categorie: med.categorie });
      }

      const filtrer = () => {
        for (const { li, categorie } of lignes) {
          li.hidden = filtre !== null && categorie !== filtre;
        }
        for (const b of puces.querySelectorAll<HTMLButtonElement>("button")) {
          b.setAttribute(
            "aria-pressed",
            (b.dataset.wmFiltre ?? null) === (filtre ?? "") ? "true" : "false",
          );
        }
      };
      if (cats.length > 1) {
        const tout = bouton("wm-staff__puce", `Toutes · ${vu.aDecerner.length}`);
        tout.dataset.wmFiltre = "";
        tout.addEventListener("click", () => {
          filtre = null;
          filtrer();
        });
        puces.append(tout);
        for (const c of cats) {
          const n = vu.aDecerner.filter((m) => m.categorie === c).length;
          const b = bouton("wm-staff__puce", `${CATEGORIES[c] ?? c} · ${n}`);
          b.dataset.wmFiltre = c;
          b.addEventListener("click", () => {
            filtre = c;
            filtrer();
          });
          puces.append(b);
        }
        bloc.append(puces);
      }
      bloc.append(ligneDate, liste);
      filtrer();
    }

    //  ── CELLES QUE LA RELÈVE COMPTE, SI BESOIN (0188) ──────────────
    //
    //  « ou une médaille si besoin » — 27 décembre. Repliées : la relève
    //  les pose elle-même, à la date où la condition a été remplie, et
    //  on ne les force que quand elle s'est trompée. Le motif est exigé.
    if ((vu.automatiques ?? []).length > 0) {
      const forcees = document.createElement("details");
      forcees.className = "wm-staff__deja-bloc wm-staff__forcer";
      forcees.append(elem(
        "summary",
        "wm-staff__score",
        `Si la relève en a raté une · ${(vu.automatiques ?? []).length} automatiques`,
      ));
      const ligne = elem("div", "wm-staff__champ-ligne wm-staff__champ-ligne--deux");
      const colM = elem("div", "wm-staff__colonne");
      const lblM = elem("label", "wm-staff__etiquette-champ", "Laquelle ?");
      const choixM = document.createElement("select");
      choixM.className = "wm-staff__champ wm-staff__forcer-medaille";
      choixM.id = `wm-staff-forcer-${vu.forumUserId}`;
      lblM.setAttribute("for", choixM.id);
      for (const m of vu.automatiques ?? []) {
        const o = document.createElement("option");
        o.value = m.slug;
        o.textContent = `${m.nom} — ${m.exigence}`;
        choixM.append(o);
      }
      colM.append(lblM, choixM);
      const colP = elem("div", "wm-staff__colonne");
      const lblP = elem("label", "wm-staff__etiquette-champ", "Pourquoi ? (obligatoire)");
      const motifP = document.createElement("input");
      motifP.className = "wm-staff__champ wm-staff__forcer-motif";
      motifP.id = `wm-staff-forcer-motif-${vu.forumUserId}`;
      motifP.maxLength = 300;
      motifP.placeholder = "Par exemple : le compteur a raté un RP";
      lblP.setAttribute("for", motifP.id);
      colP.append(lblP, motifP);
      ligne.append(colM, colP);
      const act = elem("div", "wm-staff__actions");
      const go = bouton("wm-staff__creux wm-staff__forcer-bouton", "Décerner quand même");
      const ditF = elem("p", "wm-staff__mot");
      ditF.setAttribute("aria-live", "polite");
      act.append(go, ditF);
      go.addEventListener("click", async () => {
        if (motifP.value.trim() === "") {
          ditF.className = "wm-staff__mot wm-staff__mot--refus";
          ditF.textContent = "Dis pourquoi : le motif reste au registre.";
          return;
        }
        go.disabled = true;
        try {
          const jeton = await leJeton();
          if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
          await appel(acces, jeton, "decerner_depuis_le_staff", {
            forumUserId: vu.forumUserId,
            medaille: choixM.value,
            forcer: true,
            motif: motifP.value.trim(),
          });
          await chercher(vu.forumUserId);
        } catch (e) {
          go.disabled = false;
          ditF.className = "wm-staff__mot wm-staff__mot--refus";
          ditF.textContent = message(e);
        }
      });
      forcees.append(
        elem(
          "p",
          "wm-staff__aide",
          "La relève les pose seule, à la date où la condition est remplie. " +
            "N'en force une que si elle s'est trompée : la récompense est versée tout de suite.",
        ),
        ligne,
        act,
      );
      bloc.append(forcees);
    }

    //  « DÉJÀ OBTENUES » S'OUVRE après un retrait, pour qu'on voie ce
    //  qui reste ; sinon il reste plié : on le consulte, on y agit peu.
    const deja = document.createElement("details");
    deja.className = "wm-staff__deja-bloc";
    deja.open = aDireApresRetrait !== null;
    deja.append(
      elem("summary", "wm-staff__score", `Déjà obtenues : ${vu.obtenues} sur ${vu.total}`),
    );
    if (aDireApresRetrait !== null) {
      deja.append(elem(
        "p",
        aDireApresRetrait.complet
          ? "wm-staff__mot wm-staff__reussi wm-staff__retrait-mot"
          : "wm-staff__mot wm-staff__mot--refus wm-staff__retrait-mot",
        aDireApresRetrait.texte,
      ));
      aDireApresRetrait = null;
    }
    if (vu.obtenuesListe.length > 0) {
      const l = elem("ul", "wm-staff__deja-liste");
      for (const o of vu.obtenuesListe) {
        const li = elem("li", "wm-staff__deja");
        li.dataset.wmMedaille = o.slug;
        const txt = elem("div", "wm-staff__ligne-texte");
        txt.append(
          elem("span", "wm-staff__nom", o.nom),
          elem("span", "wm-staff__date", `le ${dateCourte(o.obtenueLe)} · ${parQui(o.par)}`),
        );
        li.append(txt);
        if (retirable(o.par)) li.append(boutonDeRetrait(vu, o.slug, o.nom));
        l.append(li);
      }
      deja.append(l);
    }
    bloc.append(deja);
    return bloc;
  }

  // ── DONNER UN POKÉMON (0188) ──────────────────────────────────────
  //
  //  « De choisir le talent, le sexe, le niveau et la nature. tu
  //  t'occupes de ses attaques automatiquement. » Les talents et les
  //  sexes possibles viennent des fichiers du dépôt, chargés quand on
  //  choisit « Un Pokémon » : 150 Ko qu'on ne va pas chercher pour rien.
  type Fichiers = { especes: ReadonlyMap<number, string>; talents: unknown; genres: unknown };
  let fichiers: Promise<Fichiers> | null = null;
  function lesFichiers(): Promise<Fichiers> {
    if (fichiers !== null) return fichiers;
    const racine = racineDesDonnees(adresseDuScript(document));
    const lire = (nom: string) =>
      racine === null
        ? Promise.reject(new Error("Le dossier des données est introuvable."))
        : fetch(`${racine}${nom}`, { credentials: "omit" }).then((r) => {
          if (!r.ok) throw new Error(`${nom} n'a pas répondu (HTTP ${r.status}).`);
          return r.json();
        });
    fichiers = Promise.all([lire("especes.json"), lire("talents.json"), lire("genres.json")])
      .then(([e, t, g]) => ({ especes: especesDepuis(e), talents: t, genres: g }));
    fichiers.catch(() => {
      fichiers = null;
    });
    return fichiers;
  }

  function donnerUnPokemon(vu: JoueurVu): DonDePokemon {
    const bloc = elem("section", "wm-staff__bloc wm-staff__donner-pokemon");
    bloc.setAttribute("aria-label", "Donner un Pokémon");
    bloc.append(
      elem(
        "p",
        "wm-staff__aide",
        "Ses attaques sont posées toutes seules. Il va dans l'équipe s'il y a de la " +
          "place, sinon dans la première case libre.",
      ),
    );
    const id = (x: string) => `wm-staff-don-${x}-${vu.forumUserId}`;
    const champ = (etiquette: string, el: HTMLElement, cle: string, etroite = false) => {
      const col = elem(
        "div",
        `wm-staff__colonne${etroite ? " wm-staff__colonne--etroite" : ""}`,
      );
      const lbl = elem("label", "wm-staff__etiquette-champ", etiquette);
      el.id = id(cle);
      lbl.setAttribute("for", el.id);
      col.append(lbl, el);
      return col;
    };

    const espece = document.createElement("input");
    espece.className = "wm-staff__champ wm-staff__don-espece";
    espece.placeholder = "Un nom ou un numéro : Pikachu, 25";
    espece.autocomplete = "off";
    const listeEspeces = document.createElement("datalist");
    listeEspeces.id = id("especes");
    espece.setAttribute("list", listeEspeces.id);
    const niveau = document.createElement("input");
    niveau.className = "wm-staff__champ wm-staff__don-niveau";
    niveau.inputMode = "numeric";
    niveau.placeholder = "5";
    const sexe = document.createElement("select");
    sexe.className = "wm-staff__champ wm-staff__don-sexe";
    const nature = document.createElement("select");
    nature.className = "wm-staff__champ wm-staff__don-nature";
    for (const n of ["", ...NATURES_DE_POKEMON]) {
      const o = document.createElement("option");
      o.value = n;
      o.textContent = n === "" ? "Sans nature" : n;
      nature.append(o);
    }
    const talent = document.createElement("select");
    talent.className = "wm-staff__champ wm-staff__don-talent";
    const chroma = document.createElement("input");
    chroma.type = "checkbox";
    chroma.className = "wm-staff__don-chroma";
    const ancienne = document.createElement("input");
    ancienne.type = "checkbox";
    ancienne.className = "wm-staff__don-ancienne";
    const motif = document.createElement("input");
    motif.className = "wm-staff__champ wm-staff__don-motif";
    motif.maxLength = 300;
    motif.placeholder = "Par exemple : l'ancienne équipe de sa présentation";
    motif.setAttribute("list", motifsConnus.id);

    const coche = (el: HTMLInputElement, texte: string, cle: string) => {
      const lbl = elem("label", "wm-staff__coche");
      el.id = id(cle);
      lbl.append(el, document.createTextNode(` ${texte}`));
      return lbl;
    };

    const ligne1 = elem("div", "wm-staff__champ-ligne wm-staff__champ-ligne--deux");
    ligne1.append(
      champ("L'espèce", espece, "espece"),
      champ("Le niveau", niveau, "niveau", true),
    );
    ligne1.append(listeEspeces);
    const ligne2 = elem("div", "wm-staff__champ-ligne wm-staff__champ-ligne--deux");
    ligne2.append(
      champ("Le sexe", sexe, "sexe", true),
      champ("La nature", nature, "nature", true),
      champ("Le talent", talent, "talent"),
    );
    const ligne3 = elem("div", "wm-staff__champ-ligne wm-staff__champ-ligne--deux");
    ligne3.append(
      coche(chroma, "Chromatique", "chroma"),
      coche(ancienne, "De son ancienne équipe", "ancienne"),
    );
    const ligne4 = elem("div", "wm-staff__champ-ligne");
    ligne4.append(champ("Pourquoi ? (obligatoire)", motif, "motif"));
    const actions = elem("div", "wm-staff__actions");
    const envoyer = bouton("wm-staff__donner wm-staff__don-bouton", "Donner ce Pokémon");
    const dit = elem("p", "wm-staff__mot");
    dit.setAttribute("aria-live", "polite");
    actions.append(envoyer, dit);
    bloc.append(ligne1, ligne2, ligne3, ligne4, actions);

    let sexesPossibles: Sexe[] = ["m", "f", "inconnu"];
    let lu: Fichiers | null = null;
    const especeChoisie = () => lu === null ? null : especeTapee(espece.value, lu.especes);
    const remplir = () => {
      const e = especeChoisie();
      sexesPossibles = lu === null || e === null
        ? ["m", "f", "inconnu"]
        : sexesDe(lu.genres, e);
      const garde = sexe.value;
      sexe.replaceChildren(...sexesPossibles.map((x) => {
        const o = document.createElement("option");
        o.value = x;
        o.textContent = SEXE_EN_CLAIR[x];
        return o;
      }));
      if (sexesPossibles.includes(garde as Sexe)) sexe.value = garde;
      const talents = lu === null || e === null ? [] : talentsDe(lu.talents, e);
      talent.replaceChildren(
        ...[{ id: 0, nom: "Sans talent", cache: false }, ...talents].map((t) => {
          const o = document.createElement("option");
          o.value = String(t.id);
          o.textContent = t.cache ? `${t.nom} (caché)` : t.nom;
          return o;
        }),
      );
      if (talents.length > 0) talent.value = String(talents[0].id);
    };
    const preparer = (): void => {
      if (lu !== null) return;
      dit.className = "wm-staff__mot";
      dit.textContent = "Un instant…";
      lesFichiers().then((f) => {
        lu = f;
        listeEspeces.replaceChildren(
          ...[...f.especes.values()].sort((a, b) => a.localeCompare(b, "fr")).map((nom) => {
            const o = document.createElement("option");
            o.value = nom;
            return o;
          }),
        );
        dit.textContent = "";
        remplir();
      }).catch((e) => {
        dit.className = "wm-staff__mot wm-staff__mot--refus";
        dit.textContent = message(e);
      });
    };
    espece.addEventListener("input", remplir);
    remplir();

    envoyer.addEventListener("click", async () => {
      const pret = preparerLeDon({
        forumUserId: vu.forumUserId,
        especeId: especeChoisie(),
        niveau: niveau.value,
        sexe: sexe.value as Sexe,
        nature: nature.value,
        talentId: Number(talent.value) > 0 ? Number(talent.value) : null,
        chromatique: chroma.checked,
        ancienneEquipe: ancienne.checked,
        motif: motif.value,
      }, sexesPossibles);
      if (!pret.ok) {
        dit.className = "wm-staff__mot wm-staff__mot--refus";
        dit.textContent = pret.manque;
        return;
      }
      envoyer.disabled = true;
      dit.className = "wm-staff__mot";
      dit.textContent = "Un instant…";
      try {
        const jeton = await leJeton();
        if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
        const r = await appel(acces, jeton, "donner_un_pokemon", pret.appel);
        dit.className = "wm-staff__mot wm-staff__reussi";
        dit.textContent = donArrive(r) ?? "C'est fait.";
        retenirLeMotif(motif.value);
        //  LE MOTIF SE VIDE, comme pour « Offrir » : un second clic par
        //  réflexe ne donne pas un second Pokémon.
        motif.value = "";
        void chargerLaFiche(vu.forumUserId);
      } catch (e) {
        dit.className = "wm-staff__mot wm-staff__mot--refus";
        dit.textContent = message(e);
      } finally {
        envoyer.disabled = false;
      }
    });
    return { bloc, preparer };
  }

  // ── LES ONZE BADGES, ET LE PALIER À LA MAIN (0188) ────────────────
  //
  //  « Gère pour qu'on puisse accorder un badge, au cas où un palier
  //  (même si tu dois faire ça automatiquement) » — 27 décembre. Le
  //  palier monte tout seul avec les objectifs ; ceci est la porte pour
  //  le reste. Un motif pour tout, et tout part au registre.
  function badges(vu: JoueurVu): HTMLElement {
    const bloc = elem("section", "wm-staff__bloc wm-staff__badges");
    const dit = elem("p", "wm-staff__mot", "Un instant…");
    dit.setAttribute("role", "status");
    const liste = elem("ul", "wm-staff__medaille-liste");
    const ligneMotif = elem("div", "wm-staff__champ-ligne wm-staff__champ-ligne--deux");
    const colMotif = elem("div", "wm-staff__colonne");
    const lblMotif = elem("label", "wm-staff__etiquette-champ", "Pourquoi ? (obligatoire)");
    const motif = document.createElement("input");
    motif.className = "wm-staff__champ wm-staff__badge-motif";
    motif.id = `wm-staff-badge-motif-${vu.forumUserId}`;
    motif.maxLength = 300;
    motif.placeholder = "Par exemple : combat d'arène joué avec le staff";
    motif.setAttribute("list", motifsConnus.id);
    lblMotif.setAttribute("for", motif.id);
    colMotif.append(lblMotif, motif);
    const colDate = elem("div", "wm-staff__colonne wm-staff__colonne--etroite");
    const lblDate = elem("label", "wm-staff__etiquette-champ", "Obtenu le");
    const date = document.createElement("input");
    date.type = "date";
    date.className = "wm-staff__champ wm-staff__date-champ";
    date.id = `wm-staff-badge-date-${vu.forumUserId}`;
    date.value = dateDuJour(new Date());
    date.max = dateDuJour(new Date());
    lblDate.setAttribute("for", date.id);
    colDate.append(lblDate, date);
    ligneMotif.append(colMotif, colDate);

    const lignePalier = elem("div", "wm-staff__champ-ligne wm-staff__champ-ligne--deux");
    const choixPalier = document.createElement("select");
    choixPalier.className = "wm-staff__champ wm-staff__palier-choix";
    choixPalier.id = `wm-staff-palier-${vu.forumUserId}`;
    for (const n of [1, 2, 3]) {
      const o = document.createElement("option");
      o.value = String(n);
      o.textContent = `Palier ${n}`;
      choixPalier.append(o);
    }
    const lblPalier = elem("label", "wm-staff__etiquette-champ", "Poser son palier");
    lblPalier.setAttribute("for", choixPalier.id);
    const colPalier = elem("div", "wm-staff__colonne wm-staff__colonne--etroite");
    colPalier.append(lblPalier, choixPalier);
    const poser = bouton("wm-staff__creux wm-staff__palier-bouton", "Poser ce palier");
    lignePalier.append(colPalier, poser);

    bloc.append(
      elem("h4", "wm-staff__surtitre", "Ses badges et son palier"),
      elem(
        "p",
        "wm-staff__aide",
        "Un badge ne tombe pas seul : c'est toi qui l'accordes après le combat. Le palier, " +
          "lui, monte tout seul ; ne le pose à la main que pour un cas particulier.",
      ),
      ligneMotif,
      dit,
      liste,
      lignePalier,
    );

    const demander = async (
      fonction: string,
      p: Record<string, unknown>,
      b: HTMLButtonElement | null,
    ): Promise<void> => {
      if (b !== null && fonction !== "badges_du_membre" && motif.value.trim() === "") {
        dit.className = "wm-staff__mot wm-staff__mot--refus";
        dit.textContent = "Dis pourquoi : le motif reste au registre.";
        motif.focus();
        return;
      }
      if (b !== null) b.disabled = true;
      try {
        const jeton = await leJeton();
        if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
        peindre(
          await appel(acces, jeton, fonction, {
            forumUserId: vu.forumUserId,
            motif: motif.value.trim(),
            ...p,
          }),
        );
        if (b !== null) {
          retenirLeMotif(motif.value);
          motif.value = "";
          void chargerLaFiche(vu.forumUserId);
        }
      } catch (e) {
        dit.className = "wm-staff__mot wm-staff__mot--refus";
        dit.textContent = message(e);
        if (b !== null) b.disabled = false;
      }
    };

    const peindre = (brut: unknown): void => {
      const r = (brut ?? {}) as { palier?: unknown; badges?: unknown };
      const lignes = Array.isArray(r.badges)
        ? r.badges as { arene: string; obtenuLe: string | null }[]
        : [];
      const n = lignes.filter((l) => l.obtenuLe !== null).length;
      dit.className = "wm-staff__mot";
      dit.textContent = `Palier ${String(r.palier ?? "?")} · ${n} badge${
        n > 1 ? "s" : ""
      } sur 11.`;
      if (typeof r.palier === "number") choixPalier.value = String(r.palier);
      liste.replaceChildren(...lignes.map((l) => {
        const li = elem("li", "wm-staff__ligne");
        const txt = elem("div", "wm-staff__ligne-texte");
        txt.append(
          elem("strong", "wm-staff__nom", `Badge ${deLArene(l.arene)}`),
          elem(
            "span",
            "wm-staff__date",
            l.obtenuLe === null ? "pas encore" : `obtenu le ${dateCourte(l.obtenuLe)}`,
          ),
        );
        const b = bouton(
          "wm-staff__creux wm-staff__badge",
          l.obtenuLe === null ? "Accorder" : "Retirer",
        );
        b.setAttribute(
          "aria-label",
          `${l.obtenuLe === null ? "Accorder" : "Retirer"} le badge ${deLArene(l.arene)}`,
        );
        if (l.obtenuLe !== null) b.classList.add("wm-staff__retirer");
        let arme = false;
        b.addEventListener("click", () => {
          //  RETIRER SE FAIT EN DEUX CLICS, comme pour une médaille.
          if (l.obtenuLe !== null && !arme) {
            arme = true;
            b.textContent = "Confirmer le retrait";
            b.classList.add("wm-staff__retirer--arme");
            return;
          }
          if (l.obtenuLe === null && !dateAcceptable(date.value, new Date())) {
            dit.className = "wm-staff__mot wm-staff__mot--refus";
            dit.textContent = "Cette date n'est pas une date passée.";
            return;
          }
          void demander(
            l.obtenuLe === null ? "accorder_un_badge" : "retirer_un_badge",
            l.obtenuLe === null ? { arene: l.arene, le: date.value } : { arene: l.arene },
            b,
          );
        });
        li.append(txt, b);
        return li;
      }));
    };

    poser.addEventListener(
      "click",
      () => void demander("accorder_un_palier", { palier: Number(choixPalier.value) }, poser),
    );
    void demander("badges_du_membre", {}, null);
    return bloc;
  }

  // ── LE PALIER ET SES DEUX MISSIONS (0185) ─────────────────────────
  //
  //  La base compte huit objectifs sur dix. Les deux missions, le staff
  //  les écrit et les donne : c'est ici qu'il dit qu'elles sont faites.
  // ── SON GROUPE (0202) ─────────────────────────────────────────────
  //
  //  « Ajoute le bouton changer de groupe » — 29 décembre. La base suit
  //  partout ; le groupe Forumactif, non : la phrase de retour le
  //  rappelle. Deux clics, comme pour libérer un rôle : un groupe ne se
  //  change pas par mégarde.
  function sonGroupe(
    vu: JoueurVu,
  ): { readonly bloc: HTMLElement; readonly rafraichir: (g: string | null) => void } {
    const bloc = elem("section", "wm-staff__bloc wm-staff__changer-groupe");
    const ligne = elem("div", "wm-staff__champ-ligne");
    const lbl = elem("label", "wm-staff__etiquette-champ", "Son groupe");
    const choix = document.createElement("select");
    choix.className = "wm-staff__champ wm-staff__changer-groupe-choix";
    choix.id = `wm-staff-groupe-${vu.forumUserId}`;
    lbl.setAttribute("for", choix.id);
    for (const g of GROUPES_DANS_L_ORDRE) {
      const o = document.createElement("option");
      o.value = g.cle;
      o.textContent = g.nom;
      choix.append(o);
    }
    const changer = bouton(
      "wm-staff__donner wm-staff__changer-groupe-bouton",
      "Changer de groupe",
    );
    ligne.append(lbl, choix, changer);
    const dit = elem("p", "wm-staff__mot");
    dit.setAttribute("role", "status");
    bloc.append(
      elem("h4", "wm-staff__surtitre", "Changer de groupe"),
      elem(
        "p",
        "wm-staff__aide",
        "Le répertoire, les bottins, ses avantages et ses objectifs suivent tout seuls. " +
          "Son groupe Forumactif, non : change-le aussi dans le panneau du forum.",
      ),
      ligne,
      dit,
    );

    let actuel: string | null = null;
    let arme = false;
    const desarmer = (): void => {
      arme = false;
      changer.textContent = "Changer de groupe";
      changer.disabled = actuel === null || choix.value === actuel;
    };
    choix.addEventListener("change", () => {
      dit.textContent = "";
      desarmer();
    });
    changer.addEventListener("click", async () => {
      if (!arme) {
        arme = true;
        changer.textContent = `Oui, passer en ${choix.selectedOptions[0]?.textContent ?? ""}`;
        return;
      }
      changer.disabled = true;
      try {
        const jeton = await leJeton();
        if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
        const r = await appel(acces, jeton, "staff_changer_de_groupe", {
          forumUserId: vu.forumUserId,
          groupe: choix.value,
        });
        dit.className = "wm-staff__mot";
        dit.textContent = changementDeGroupeEnClair(r) ?? ILLISIBLE;
        actuel = choix.value;
        desarmer();
        //  LA FICHE SE RELIT : son étiquette de groupe change aussi.
        void chargerLaFiche(vu.forumUserId);
      } catch (e) {
        dit.className = "wm-staff__mot wm-staff__mot--refus";
        dit.textContent = message(e);
        desarmer();
      }
    });
    const rafraichir = (g: string | null): void => {
      //  UN COMPTE SANS GROUPE n'est pas validé : la validation le donne.
      bloc.hidden = g === null;
      if (g === null || g === actuel) return;
      actuel = g;
      choix.value = g;
      desarmer();
    };
    rafraichir(null);
    return { bloc, rafraichir };
  }

  function palier(vu: JoueurVu): HTMLElement {
    const bloc = elem("section", "wm-staff__bloc wm-staff__palier");
    const dit = elem("p", "wm-staff__mot", "Un instant…");
    dit.setAttribute("role", "status");
    const liste = elem("ul", "wm-staff__medaille-liste");
    const objectifs = elem("ul", "wm-staff__objectifs");
    bloc.append(
      elem("h4", "wm-staff__surtitre", "Son palier et ses missions"),
      dit,
      objectifs,
      liste,
    );

    const demander = async (
      fonction: string,
      p: Record<string, unknown>,
      b: HTMLButtonElement | null,
    ): Promise<void> => {
      if (b !== null) b.disabled = true;
      try {
        const jeton = await leJeton();
        if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
        peindre(
          await appel(acces, jeton, fonction, { forumUserId: vu.forumUserId, ...p }),
        );
      } catch (e) {
        dit.className = "wm-staff__mot wm-staff__mot--refus";
        dit.textContent = message(e);
        if (b !== null) b.disabled = false;
      }
    };

    const peindre = (brut: unknown): void => {
      const p = palierDepuis(brut);
      dit.className = "wm-staff__mot";
      if (p === null) {
        dit.textContent = "Rien à noter : palier 3 atteint, ou personnage sans groupe.";
        liste.replaceChildren();
        objectifs.replaceChildren();
        return;
      }
      //  CE QUI LUI MANQUE, pas seulement combien : c'est la question
      //  qu'on nous pose.
      objectifs.replaceChildren(
        ...p.objectifs.filter((o) => o.genre !== "mission").map((o) => {
          const li = elem(
            "li",
            `wm-staff__objectif${o.fait ? " wm-staff__objectif--fait" : ""}`,
          );
          const trait = elem("span", "wm-staff__objectif-trait");
          const plein = elem("span", "wm-staff__objectif-plein");
          plein.style.width = `${partDe(o)}%`;
          trait.append(plein);
          trait.setAttribute("aria-hidden", "true");
          li.append(
            elem("span", "wm-staff__objectif-nom", o.titre),
            elem("span", "wm-staff__objectif-compte", compteDe(o)),
            trait,
          );
          return li;
        }),
      );
      const jour = dateCourte(p.auPlusTot.toISOString().slice(0, 10));
      dit.textContent = `Palier ${p.palier}. Vers le palier ${p.vers} : ${p.faits} objectifs ` +
        `sur ${p.objectifs.length}, ouverture au plus tôt le ${jour}.`;
      //  ── UN SEUL BOUTON (28 décembre) ─────────────────────────────
      //
      //  « juste un bouton pour dire que 1 mission a été faite ». Il
      //  coche la prochaine ; « Annuler la dernière » rattrape un clic
      //  de trop.
      const m = missionsDuPalier(p);
      const li = elem("li", "wm-staff__ligne");
      const txt = elem("div", "wm-staff__ligne-texte");
      txt.append(
        elem("strong", "wm-staff__nom", `Missions du palier ${p.vers}`),
        elem(
          "span",
          "wm-staff__date wm-staff__missions-compte",
          `${m.faites} faite${m.faites > 1 ? "s" : ""} sur ${m.total}`,
        ),
      );
      const gestes = elem("div", "wm-staff__actions");
      if (m.prochaine !== null) {
        const faite = bouton("wm-staff__donner wm-staff__mission", "Une mission faite");
        faite.setAttribute(
          "aria-label",
          `Noter une mission de plus comme faite pour le palier ${p.vers}`,
        );
        const clef = m.prochaine;
        faite.addEventListener(
          "click",
          () => void demander("noter_une_mission", { clef, faite: true }, faite),
        );
        gestes.append(faite);
      }
      if (m.derniere !== null) {
        const annuler = bouton(
          "wm-staff__creux wm-staff__mission-annuler",
          "Annuler la dernière",
        );
        const clef = m.derniere;
        annuler.addEventListener(
          "click",
          () => void demander("noter_une_mission", { clef, faite: false }, annuler),
        );
        gestes.append(annuler);
      }
      li.append(txt, gestes);
      liste.replaceChildren(li);
    };

    void demander("missions_du_membre", {}, null);
    return bloc;
  }

  // ── LES ÉVÉNEMENTS DU FORUM (0179) ────────────────────────────────
  //
  //  Trois médailles les comptent. Personne d'autre que le staff ne sait
  //  qui y était : c'est ici que ça se note, d'un clic par personne.
  function evenements(vu: JoueurVu): HTMLElement {
    const bloc = elem("section", "wm-staff__bloc wm-staff__evenements");
    bloc.append(
      elem("h4", "wm-staff__surtitre", "Les événements du forum"),
      elem(
        "p",
        "wm-staff__aide",
        "Note ici ceux auxquels ce personnage a participé. Les médailles d'événement " +
          "tombent ensuite toutes seules. Un événement ajouté une fois reste proposé " +
          "pour les autres membres.",
      ),
    );
    const liste = elem("ul", "wm-staff__medaille-liste");
    const dit = elem("p", "wm-staff__mot", "Un instant…");
    dit.setAttribute("role", "status");

    const nom = document.createElement("input");
    nom.type = "text";
    nom.className = "wm-staff__champ wm-staff__evenement-nom";
    nom.id = `wm-staff-evenement-${vu.forumUserId}`;
    nom.maxLength = 120;
    nom.placeholder = "Le nom de l'événement";
    const jour = document.createElement("input");
    jour.type = "date";
    jour.className = "wm-staff__champ wm-staff__date-champ";
    jour.id = `wm-staff-evenement-jour-${vu.forumUserId}`;
    jour.max = dateDuJour(new Date());
    const ajouter = bouton("wm-staff__creux wm-staff__evenement-ajouter", "Il y était");

    const noter = async (
      e: { nom: string; jour: string; present: boolean },
      b: HTMLButtonElement,
    ) => {
      b.disabled = true;
      try {
        const jeton = await leJeton();
        if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
        peindre(
          await appel(acces, jeton, "noter_une_participation", {
            forumUserId: vu.forumUserId,
            ...e,
          }),
        );
        return true;
      } catch (x) {
        dit.className = "wm-staff__mot wm-staff__mot--refus";
        dit.textContent = message(x);
        return false;
      } finally {
        b.disabled = false;
      }
    };

    const peindre = (brut: unknown): void => {
      const lus = lireLesEvenements(brut);
      if (lus === null) throw new Error(ILLISIBLE);
      const venus = lus.filter((e) => e.present).length;
      dit.className = "wm-staff__mot";
      dit.textContent = lus.length === 0
        ? "Aucun événement noté pour l'instant."
        : `Présent à ${venus} sur ${lus.length}.`;
      liste.replaceChildren(...lus.map((e) => {
        const li = elem("li", "wm-staff__ligne");
        const txt = elem("div", "wm-staff__ligne-texte");
        txt.append(
          elem("strong", "wm-staff__nom", e.nom),
          elem(
            "span",
            "wm-staff__date",
            `le ${dateCourte(e.jour)}${e.present ? " · présent" : ""}`,
          ),
        );
        const b = bouton(
          "wm-staff__creux wm-staff__evenement",
          e.present ? "Retirer" : "Il y était",
        );
        b.setAttribute(
          "aria-label",
          e.present ? `Retirer « ${e.nom} »` : `Noter sa présence à « ${e.nom} »`,
        );
        b.addEventListener(
          "click",
          () => void noter({ nom: e.nom, jour: e.jour, present: !e.present }, b),
        );
        li.append(txt, b);
        return li;
      }));
    };

    ajouter.addEventListener("click", async () => {
      if (await noter({ nom: nom.value.trim(), jour: jour.value, present: true }, ajouter)) {
        nom.value = "";
      }
    });
    const ligne = elem("div", "wm-staff__date-ligne");
    const lNom = elem("label", "wm-staff__etiquette-champ", "Un nouvel événement");
    lNom.setAttribute("for", nom.id);
    const lJour = elem("label", "wm-staff__etiquette-champ", "Le");
    lJour.setAttribute("for", jour.id);
    ligne.append(lNom, nom, lJour, jour, ajouter);
    bloc.append(dit, liste, ligne);

    void (async () => {
      try {
        const jeton = await leJeton();
        if (jeton === null) return;
        peindre(
          await appel(acces, jeton, "evenements_du_membre", { forumUserId: vu.forumUserId }),
        );
      } catch (e) {
        dit.className = "wm-staff__mot wm-staff__mot--refus";
        dit.textContent = message(e);
      }
    })();
    return bloc;
  }

  // ── RETIRER UNE MÉDAILLE DU STAFF (0165) ──────────────────────────
  //
  //  « En cas d'erreur » — 25 décembre. DEUX CLICS : le premier arme
  //  le bouton, le second retire. Pas de boîte de dialogue du
  //  navigateur, qui figerait la page.
  let aDireApresRetrait: { texte: string; complet: boolean } | null = null;

  function boutonDeRetrait(vu: JoueurVu, slug: string, nom: string): HTMLButtonElement {
    const b = bouton("wm-staff__creux wm-staff__retirer", "Retirer");
    b.setAttribute("aria-label", `Retirer « ${nom} »`);
    let arme = false;
    b.addEventListener("click", async () => {
      if (!arme) {
        arme = true;
        b.textContent = "Confirmer le retrait";
        b.classList.add("wm-staff__retirer--arme");
        b.setAttribute("aria-label", `Confirmer le retrait de « ${nom} » et de sa récompense`);
        return;
      }
      b.disabled = true;
      try {
        const jeton = await leJeton();
        if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
        const lu = medailleRetiree(
          await appel(acces, jeton, "retirer_une_medaille", {
            forumUserId: vu.forumUserId,
            medaille: slug,
          }),
        );
        aDireApresRetrait = lu ?? { texte: "C'est retiré.", complet: true };
        //  ON RELIT : la médaille revient dans « à décerner » si elle est
        //  à la main, et le compte a bougé.
        await chercher(vu.forumUserId);
      } catch (e) {
        b.disabled = false;
        montrerLeRefus(message(e));
      }
    });
    return b;
  }

  // ── LE CARNET (0166) ──────────────────────────────────────────────
  const chargerLUsage = poserLUsageDuStaff(panneaux.get("carnet")!, async (p) => {
    const jeton = await leJeton();
    if (jeton === null) throw new Error("Ouvre ton carnet pour voir ces chiffres.");
    return await appel(acces, jeton, "carnet_usage_lire", p);
  });

  // ── LES OUTILS DU COIN (0196) ─────────────────────────────────────
  const outils: OutilsDuCoin = {
    doc: document,
    appeler: async (fonction, p) => {
      const jeton = await leJeton();
      if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
      return await appel(acces, jeton, fonction, p);
    },
    direLeRefus: message,
    lirePage: async (chemin) => {
      const r = await fetch(chemin, { credentials: "same-origin" });
      if (!r.ok) throw new Error(`HTTP_${r.status}`);
      return await r.text();
    },
    dernierAuteur: async (chemin) =>
      (await dernierMessage({ clef: "mission", nom: "", chemin }))?.auteur ?? null,
    fichier: coin.fichier,
    membres: leRepertoire,
    forumUserId: coin.forumUserId,
  };
  const outilsDuCoin = new Map<CleDOnglet, () => void>([
    ["valider", poserValiderEtLier(panneaux.get("valider")!, outils)],
    ["missions", poserLesMissions(panneaux.get("missions")!, outils)],
    ["calendrier", poserLeCalendrierDuStaff(panneaux.get("calendrier")!, outils)],
    ["salon", poserLeSalonDuStaff(panneaux.get("salon")!, outils)],
    ["roles", poserLesRoles(panneaux.get("roles")!, outils)],
  ]);

  // ── MONTAGE ────────────────────────────────────────────────────────
  montrerLesRecents();
  direDans(releve, "on regarde…");
  direDans(clos, "on regarde…");
  direDans(repondre, "on regarde…");
  const corps = elem("div", "wm-staff__corps");
  //  DANS LE COIN DU STAFF, les onglets deviennent un sommaire à gauche,
  //  et le guide de la page vient se ranger dessous (planche 5).
  if (hote.hasAttribute("data-wm-coin")) {
    corps.classList.add("wm-staff__corps--coin");
    const cote = elem("nav", "wm-staff__cote");
    cote.setAttribute("aria-label", "Le coin du staff");
    cote.append(elem("p", "wm-staff__cote-titre", "Les outils"), barreDOnglets);
    const guide = document.querySelector<HTMLElement>("[data-wm-coin-guide]");
    if (guide !== null) cote.append(guide);
    const droite = elem("div", "wm-staff__droite");
    droite.append(...panneaux.values(), motDErreur);
    barreDOnglets.setAttribute("aria-orientation", "vertical");
    corps.append(cote, droite);
    void poserLeGuideDuCoin(document, coin.fichier, lesPnj);
    //  « Ouvrir Valider et lier », depuis le guide plus bas.
    document.addEventListener("click", (ev) => {
      const a = (ev.target as Element | null)?.closest?.("[data-wm-ouvrir]");
      const cle = a?.getAttribute("data-wm-ouvrir") ?? "";
      if (!ONGLETS.some((o) => o.cle === cle)) return;
      ev.preventDefault();
      ouvrir(cle as CleDOnglet);
      boutons.get(cle as CleDOnglet)?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  } else corps.append(barreDOnglets, ...panneaux.values(), motDErreur);
  hote.replaceChildren(corps);

  let depart: CleDOnglet = "releve";
  try {
    const garde = localStorage.getItem(MEMOIRE);
    if (ONGLETS.some((o) => o.cle === garde)) depart = garde as CleDOnglet;
  } catch { /* stockage refusé : on ouvre sur la relève */ }
  ouvrir(depart);

  void (async () => {
    if (await leJeton() === null) {
      direDans(releve, "Ouvre ton carnet pour voir la relève.");
      direDans(clos, "Ouvre ton carnet pour voir les sujets à ranger.");
      direDans(repondre, "Ouvre ton carnet pour voir les sujets qui attendent.");
      return;
    }
    void chargerLaReleve();
    void chargerLesClos();
    void chargerARepondre();
    if (breches !== null) {
      void poserLesBrechesDuStaff({
        doc: document,
        hote: panneaux.get("releve")!,
        ...breches,
        appeler: async (fonction, p) => {
          const jeton = await leJeton();
          if (jeton === null) throw new Error("Ouvre ton carnet d'abord.");
          return await appel(acces, jeton, fonction, p);
        },
        direLeRefus: message,
      });
    }
  })();
}
