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
import { palierDepuis } from "../../navigateur/palier-du-carnet.ts";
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

const ONGLETS = [
  { cle: "releve", nom: "La relève" },
  { cle: "ranger", nom: "À ranger" },
  { cle: "repondre", nom: "À répondre" },
  { cle: "membres", nom: "Membres" },
  { cle: "carnet", nom: "Le carnet" },
] as const;
type CleDOnglet = typeof ONGLETS[number]["cle"];

const MEMOIRE = "wm.staff.onglet";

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

export function poserLePanneauDuStaff(
  acces: ConfigSupabase,
  breches: BrechesDuPanneau | null = null,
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
  const vue = elem("div", "wm-staff__vue");
  membres.append(barre, vue);

  let catalogue: Membre[] = [];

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
    const ouvert = trouves.length > 0;
    suggestions.hidden = !ouvert;
    champ.setAttribute("aria-expanded", ouvert ? "true" : "false");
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
      afficherPasValide(connu);
      return;
    }
    vue.replaceChildren(elem("p", "wm-staff__mot", "Un instant…"));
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

  function afficher(vu: JoueurVu): void {
    vue.replaceChildren();
    const tete = elem("div", "wm-staff__tete");
    const avatar = catalogue.find((m) => m.forumUserId === vu.forumUserId)?.avatar;
    tete.append(bulle(vu.pseudo, avatar, true), quiEst(vu.pseudo, vu.forumUserId));
    vue.append(tete, offrir(vu), palier(vu), medailles(vu), evenements(vu));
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

  function offrir(vu: JoueurVu): HTMLElement {
    const bloc = elem("section", "wm-staff__bloc wm-staff__offrir");
    bloc.append(
      elem("h4", "wm-staff__surtitre", "Offrir quelque chose"),
      elem(
        "p",
        "wm-staff__aide",
        "Pour un gain d'événement, un lot, un geste du staff. Ça arrive dans son sac " +
          "ou son porte-monnaie, et le motif reste noté avec ton nom. En cas d'erreur, " +
          "« Retirer des Pokédollars » reprend un montant, jamais sous zéro.",
      ),
    );

    let quoi: "argent" | "objet" | "retrait" = "argent";
    const choix = elem("div", "wm-staff__choix");
    choix.setAttribute("role", "group");
    choix.setAttribute("aria-label", "Quoi offrir");
    const parArgent = bouton("wm-staff__puce", "Des Pokédollars");
    const parObjet = bouton("wm-staff__puce", "Un objet");
    const parRetrait = bouton(
      "wm-staff__puce wm-staff__puce--retrait",
      "Retirer des Pokédollars",
    );
    choix.append(parArgent, parObjet, parRetrait);

    const ligneArgent = elem("div", "wm-staff__champ-ligne");
    const lblMontant = elem("label", "wm-staff__etiquette-champ", "Combien de Pokédollars ?");
    const montant = document.createElement("input");
    montant.className = "wm-staff__champ wm-staff__montant";
    montant.id = `wm-staff-montant-${vu.forumUserId}`;
    montant.inputMode = "numeric";
    montant.value = "";
    montant.placeholder = "500";
    lblMontant.setAttribute("for", montant.id);
    ligneArgent.append(lblMontant, montant);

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
    colObjet.append(lblObjet, objet, liste);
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
        quoi,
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
      ligneArgent.hidden = quoi === "objet";
      ligneObjet.hidden = quoi !== "objet";
      envoyer.textContent = decrire().bouton;
    };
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
        //  LE MOTIF SE VIDE : un second clic par réflexe ne renvoie pas
        //  le même cadeau, il demande un nouveau motif.
        motif.value = "";
        rafraichir();
      } catch (e) {
        dit.className = "wm-staff__mot wm-staff__mot--refus wm-staff__offrir-mot";
        dit.textContent = message(e);
      } finally {
        envoyer.disabled = false;
      }
    });

    bloc.append(choix, ligneArgent, ligneObjet, ligneMotif, actions);
    rafraichir();
    return bloc;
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

  // ── LE PALIER ET SES DEUX MISSIONS (0185) ─────────────────────────
  //
  //  La base compte huit objectifs sur dix. Les deux missions, le staff
  //  les écrit et les donne : c'est ici qu'il dit qu'elles sont faites.
  function palier(vu: JoueurVu): HTMLElement {
    const bloc = elem("section", "wm-staff__bloc wm-staff__palier");
    const dit = elem("p", "wm-staff__mot", "Un instant…");
    dit.setAttribute("role", "status");
    const liste = elem("ul", "wm-staff__medaille-liste");
    bloc.append(elem("h4", "wm-staff__surtitre", "Son palier et ses missions"), dit, liste);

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
        return;
      }
      const jour = dateCourte(p.auPlusTot.toISOString().slice(0, 10));
      dit.textContent = `Palier ${p.palier}. Vers le palier ${p.vers} : ${p.faits} objectifs ` +
        `sur ${p.objectifs.length}, ouverture au plus tôt le ${jour}.`;
      liste.replaceChildren(
        ...p.objectifs.filter((o) => o.genre === "mission").map((o, i) => {
          const li = elem("li", "wm-staff__ligne");
          const txt = elem("div", "wm-staff__ligne-texte");
          txt.append(
            elem("strong", "wm-staff__nom", `Mission ${i + 1} du palier ${p.vers}`),
            elem("span", "wm-staff__date", o.fait ? "faite" : "pas encore faite"),
          );
          const b = bouton("wm-staff__creux wm-staff__mission", o.fait ? "Retirer" : "Faite");
          b.setAttribute(
            "aria-label",
            o.fait ? `Retirer la mission ${i + 1}` : `Noter la mission ${i + 1} comme faite`,
          );
          b.addEventListener(
            "click",
            () => void demander("noter_une_mission", { clef: o.clef, faite: !o.fait }, b),
          );
          li.append(txt, b);
          return li;
        }),
      );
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

  // ── MONTAGE ────────────────────────────────────────────────────────
  direDans(releve, "on regarde…");
  direDans(clos, "on regarde…");
  direDans(repondre, "on regarde…");
  const corps = elem("div", "wm-staff__corps");
  corps.append(barreDOnglets, ...panneaux.values(), motDErreur);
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
