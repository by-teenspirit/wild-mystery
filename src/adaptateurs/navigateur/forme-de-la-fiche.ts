/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/forme-de-la-fiche.ts
//
//  COUVERT PAR : outils/carnet.mjs — les choix, l'essai au survol,
//  l'enregistrement au clic, la zone qui change, et l'appareil.
//
//  « j'aimerai aussi que la personne puisse avoir un aperçu concret et
//  rapide, en temps réel, des choix qu'elle fait » — 24 décembre 2026.
//
//  ── L'APERÇU EST LA VRAIE FICHE ─────────────────────────────────────
//
//  Il ne se dessine pas ici : il vient de `fiche_apercu`, la même
//  fonction que le message publié (migration 0158). Un aperçu peint par
//  le navigateur aurait dit un jour autre chose que le sujet.
//
//  ── SURVOLER ESSAIE, CLIQUER GARDE ──────────────────────────────────
//
//  Le survol d'une option demande la fiche avec cet essai, sans rien
//  écrire, et l'aperçu s'entoure de pointillés. Le clic écrit la forme
//  et repeint, et la zone changée s'entoure une seconde. Le forum, lui,
//  ne change qu'au clic sur « Mettre à jour ma fiche » : c'est le
//  bandeau de `liens.ts` qui le propose, et `surChangement` le réveille.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import { appelerAvecLeJeton } from "./auth-supabase.ts";
import { allumerLesFiches } from "./fiche-en-onglets.ts";
import { ecouterLaFicheEcrite } from "./fiche-ecrite.ts";
import {
  champsDesImages,
  champsDuBandeau,
  colonnesDuFond3,
  direLeChangement,
  estUnChamp,
  estUnChoix,
  estUneBascule,
  estUnTexte,
  type Fond3,
  fond3,
  type Forme,
  formeDepuis,
  MOTS_DU_FOND3,
  nettoyerLeChamp,
  PARTIES_EN_IMAGES,
  reglagesDuBandeau,
  valeurPermise,
} from "../../navigateur/forme-de-la-fiche.ts";
import {
  appliquerLeRaccourci,
  arriveeDeLaListe,
  miseDeLaListe,
  type MiseEnPage,
  nomDeLOnglet,
  type OngletDeLaFiche,
  ongletsDeLaMise,
  ongletsDepuis,
  ongletsOuvrables,
  raccourciDeLaListe,
} from "../../navigateur/mes-onglets.ts";
import { peindreMesOnglets } from "./mes-onglets.ts";

/** Ce que l'aperçu peut essayer : la forme, et la liste des onglets. */
type Essai = Partial<Forme> & { onglets?: OngletDeLaFiche[] };

/** Ce que chaque disposition donne, sous ses boutons. */
const DIT_DES_IMAGES: Record<Forme["chronologie_disposition"], string> = {
  bandeau: "Une image en largeur, basse : elle se recadre.",
  gifs: "Un ou deux gifs, côte à côte, centrés.",
  rond: "Une à trois vignettes rondes.",
  carre: "Une à trois vignettes carrées.",
};
export type ReglagesDeLaForme = {
  readonly doc: Document;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
  readonly forumUserId: number;
  readonly surChangement?: () => void;
};

/** Le temps d'attendre qu'une souris se pose avant de demander l'essai :
 *  traverser trois boutons ne doit pas faire trois requêtes. */
const POSE_MS = 120;
/** Le temps que la zone changée reste entourée. */
const REPERE_MS = 1200;
/** Le temps de regrouper plusieurs écritures qui se suivent (un lien et
 *  sa relecture) en un seul repeint. L'écriture est déjà faite. */
const RELECTURE_MS = 200;

export function poserLaForme(r: ReglagesDeLaForme): boolean {
  const doc = r.doc;
  const racine = doc.querySelector<HTMLElement>("[data-wm-forme]");
  const cadre = doc.querySelector<HTMLElement>("[data-wm-forme-apercu]");
  const fiche = doc.querySelector<HTMLElement>("[data-wm-forme-fiche]");
  const etiquette = doc.querySelector<HTMLElement>("[data-wm-forme-etiquette]");
  if (racine === null || cadre === null || fiche === null || etiquette === null) return false;

  let forme: Forme = formeDepuis(null);
  /** « Mes onglets » (0174) : `null` tant que le joueur n'y a pas
   *  touché — la liste se déduit alors de la mise en page. */
  let onglets: OngletDeLaFiche[] | null = null;
  const liste = (): OngletDeLaFiche[] =>
    onglets ?? ongletsDeLaMise(forme.mise_en_page as MiseEnPage);
  const boiteDesOnglets = racine.querySelector<HTMLElement>("[data-wm-onglets]");
  /** « Un autre » choisi, avant même qu'une adresse soit collée. */
  let veutUnAutre = false;
  let demande = 0;
  let minuteurDePose: ReturnType<typeof setTimeout> | undefined;
  let minuteurDeRepere: ReturnType<typeof setTimeout> | undefined;

  const rest = (chemin: string, options: RequestInit = {}) =>
    fetch(`${r.acces.url}/rest/v1/${chemin}`, {
      credentials: "omit",
      ...options,
      headers: {
        apikey: r.acces.clePubliable,
        Authorization: `Bearer ${r.jeton}`,
        ...enTeteDuMembre(),
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(options.headers ?? {}),
      },
    }).catch(() => null);

  // ── l'aperçu ─────────────────────────────────────────────────────

  /** L'onglet ouvert dans l'aperçu, gardé d'un repeint à l'autre : un
   *  joueur qui règle ses liens ne doit pas être renvoyé sur l'identité
   *  à chaque clic. */
  const ouvert = (): string => {
    const f = fiche.querySelector<HTMLElement>(".wm-fdl");
    return f?.dataset.wmOuvert ?? "";
  };

  /** Demande la fiche, avec ou sans essai, et la pose. Une réponse
   *  dépassée par une demande plus récente est jetée : sinon un survol
   *  rapide finirait sur l'avant-dernier essai. */
  const peindre = async (essai: Essai | null, phrase = ""): Promise<void> => {
    const n = ++demande;
    cadre.setAttribute("aria-busy", "true");
    const reponse = await appelerAvecLeJeton(r.acces, r.jeton, "fiche_apercu", {
      forumUserId: r.forumUserId,
      essai: essai ?? {},
    }).catch(() => null);
    if (n !== demande) return;
    cadre.removeAttribute("aria-busy");
    if (reponse === null || !reponse.ok) {
      cadre.dataset.wmFormeEtat = "panne";
      etiquette.textContent = "L'aperçu ne répond pas. Tes choix sont gardés quand même.";
      return;
    }
    const html = await reponse.json().catch(() => null);
    if (n !== demande || typeof html !== "string") return;
    const garde = ouvert();
    //  LE HTML VIENT DE `fiche_rendue`, qui échappe tout ce qu'un
    //  joueur écrit — c'est le texte même qui part dans le sujet.
    fiche.innerHTML = html;
    allumerLesFiches(fiche, garde !== "" ? `#fiche-${garde}` : "");
    cadre.dataset.wmFormeEtat = essai !== null ? "essai" : "garde";
    etiquette.textContent = phrase;
  };

  const reperer = (phrase: string) => {
    if (minuteurDeRepere !== undefined) clearTimeout(minuteurDeRepere);
    cadre.dataset.wmFormeEtat = "change";
    //  LA DERNIÈRE PHRASE RESTE LISIBLE après que l'entourage s'efface :
    //  c'est ce que le banc relit, sans courir après une seconde.
    cadre.dataset.wmFormeDernier = phrase;
    etiquette.textContent = phrase;
    minuteurDeRepere = setTimeout(() => {
      if (cadre.dataset.wmFormeEtat === "change") {
        cadre.dataset.wmFormeEtat = "garde";
        etiquette.textContent = "";
      }
    }, REPERE_MS);
  };

  // ── les boutons suivent la forme ─────────────────────────────────

  const peindreLesChoix = () => {
    for (const b of racine.querySelectorAll<HTMLElement>("[data-wm-forme-choix]")) {
      const cle = b.dataset.wmFormeChoix ?? "";
      if (!estUnChoix(cle)) continue;
      b.setAttribute("aria-pressed", String(forme[cle] === b.dataset.wmFormeValeur));
    }
    for (const b of racine.querySelectorAll<HTMLElement>("[data-wm-forme-bascule]")) {
      const cle = b.dataset.wmFormeBascule ?? "";
      if (!estUneBascule(cle)) continue;
      b.setAttribute("aria-checked", String(forme[cle]));
    }
    for (const c of racine.querySelectorAll<HTMLInputElement>("[data-wm-forme-champ]")) {
      const cle = c.dataset.wmFormeChamp ?? "";
      if (!estUnChamp(cle) || doc.activeElement === c) continue;
      c.value = forme[cle];
    }
    //  CE QUI N'A PAS DE SENS ICI NE S'AFFICHE PAS : l'onglet d'arrivée
    //  sans onglets, l'onglet Identité quand l'identité est fixe, les
    //  champs d'un autre bandeau, l'image ronde sans la liste.
    //  MES ONGLETS (0174) : l'arrivée ne propose que les parties en
    //  onglet, sous leur nom ; un raccourci n'est pressé que si la liste
    //  le reproduit exactement.
    const l = liste();
    const ouvrables = ongletsOuvrables(l);
    const arrivee = arriveeDeLaListe(l, forme.onglet);
    for (const b of racine.querySelectorAll<HTMLElement>('[data-wm-forme-choix="onglet"]')) {
      const o = l.find((x) => x.partie === b.dataset.wmFormeValeur);
      b.hidden = o === undefined || !ouvrables.includes(o.partie);
      if (o !== undefined) b.textContent = nomDeLOnglet(o);
      b.setAttribute("aria-pressed", String(o?.partie === arrivee));
    }
    //  DANS L'ORDRE DE LA LISTE, comme la barre de la fiche.
    const rangeeArrivee = racine.querySelector<HTMLElement>("[data-wm-forme-rangee-onglet]");
    rangeeArrivee?.toggleAttribute("hidden", ouvrables.length === 0);
    const segsArrivee = rangeeArrivee?.querySelector<HTMLElement>(".wm-forme__segs");
    for (const p of ouvrables) {
      const b = segsArrivee?.querySelector(`[data-wm-forme-valeur="${p}"]`);
      if (b) segsArrivee?.append(b);
    }
    const raccourci = raccourciDeLaListe(l);
    for (
      const b of racine.querySelectorAll<HTMLElement>('[data-wm-forme-choix="mise_en_page"]')
    ) b.setAttribute("aria-pressed", String(b.dataset.wmFormeValeur === raccourci));
    if (boiteDesOnglets !== null) {
      peindreMesOnglets(
        doc,
        boiteDesOnglets,
        l,
        (neuve, phrase) => void garderLesOnglets(neuve, phrase),
      );
    }
    const champs = champsDuBandeau(forme.bandeau);
    for (const z of racine.querySelectorAll<HTMLElement>("[data-wm-forme-zone-champ]")) {
      z.hidden = !champs.includes(z.dataset.wmFormeZoneChamp as typeof champs[number]);
    }
    //  AU-DESSUS DE LA CHRONOLOGIE (0172), DE L'HISTOIRE ET DU JOURNAL
    //  (0175) : un champ par image que la disposition prend, et ce
    //  qu'elle donne en une ligne.
    for (const partie of PARTIES_EN_IMAGES) {
      const disposition = forme[`${partie}_disposition`];
      const champs = champsDesImages(partie, disposition);
      for (
        const z of racine.querySelectorAll<HTMLElement>(
          `[data-wm-forme-champ^="${partie}_image"]`,
        )
      ) z.hidden = !champs.includes(z.dataset.wmFormeChamp as typeof champs[number]);
      const dit = racine.querySelector<HTMLElement>(`[data-wm-forme-dit-images="${partie}"]`);
      if (dit !== null) dit.textContent = DIT_DES_IMAGES[disposition];
    }
    //  L'AVATAR : « Le mien » ou « Un autre » (0167). Le champ de
    //  l'adresse n'apparaît qu'avec « Un autre » — choisi, ou déjà
    //  rempli.
    const autre = forme.portrait !== "" || veutUnAutre;
    racine.querySelector<HTMLElement>("[data-wm-forme-rangee-avatar]")?.toggleAttribute(
      "hidden",
      forme.bandeau !== "avatar",
    );
    for (const b of racine.querySelectorAll<HTMLElement>("[data-wm-forme-avatar]")) {
      b.setAttribute("aria-pressed", String((b.dataset.wmFormeAvatar === "autre") === autre));
    }
    const zonePortrait = racine.querySelector<HTMLElement>(
      '[data-wm-forme-zone-champ="portrait"]',
    );
    if (zonePortrait !== null) zonePortrait.hidden = forme.bandeau !== "avatar" || !autre;
    //  LE FOND EN UN CHOIX (0167).
    for (const b of racine.querySelectorAll<HTMLElement>("[data-wm-forme-fond3]")) {
      b.setAttribute("aria-pressed", String(b.dataset.wmFormeFond3 === fond3(forme)));
    }
    //  LE RANGEMENT DES LIENS se dit à `liens.ts`, qui range ses lignes
    //  par catégorie ou en une seule liste, comme la fiche.
    const partieLiens = doc.querySelector<HTMLElement>('[data-wm-partie="liens"]');
    if (partieLiens !== null && partieLiens.dataset.wmRangement !== forme.liens_rangement) {
      partieLiens.dataset.wmRangement = forme.liens_rangement;
      doc.dispatchEvent(new CustomEvent("wm:liens-rangement"));
    }
    const reglages = reglagesDuBandeau(forme);
    racine.querySelector<HTMLElement>("[data-wm-forme-rangee-cote]")?.toggleAttribute(
      "hidden",
      !reglages.cote,
    );
    for (const z of racine.querySelectorAll<HTMLElement>("[data-wm-forme-si-image]")) {
      z.hidden = !reglages.fondImage;
    }
    const nomDuGif = racine.querySelector<HTMLElement>("[data-wm-forme-nom-gif-un]");
    if (nomDuGif !== null) nomDuGif.textContent = reglages.nomDuPremierGif;
    racine.querySelector<HTMLElement>("[data-wm-forme-rangee-ronde]")?.toggleAttribute(
      "hidden",
      forme.liens_affichage !== "liste",
    );
  };

  // ── écrire ───────────────────────────────────────────────────────

  const garder = async (
    cle: keyof Forme,
    valeur: string | boolean,
    autres: Partial<Forme> = {},
    phrase = "",
  ): Promise<void> => {
    // deno-lint-ignore no-explicit-any
    (forme as any)[cle] = valeur;
    Object.assign(forme, autres);
    //  L'ONGLET D'ARRIVÉE SUIT LA MISE EN PAGE : un « Identité » choisi
    //  en trois onglets ne veut plus rien dire quand l'identité est fixe.
    const corps: Record<string, unknown> = { joueur_id: r.joueurId, [cle]: valeur, ...autres };
    //  UN RACCOURCI CHANGE LES PLACES (0174), et garde l'ordre et les
    //  noms que le joueur a choisis.
    if (cle === "mise_en_page") {
      onglets = appliquerLeRaccourci(liste(), valeur as MiseEnPage);
      corps.onglets = onglets;
    }
    //  L'ONGLET D'ARRIVÉE SUIT LES ONGLETS : un onglet qui n'en est plus
    //  un ne peut pas s'ouvrir à l'arrivée.
    const ouvrables = ongletsOuvrables(liste());
    if (
      ouvrables.length > 0 && !ouvrables.includes(forme.onglet as OngletDeLaFiche["partie"])
    ) {
      forme.onglet = ouvrables[0];
      corps.onglet = forme.onglet;
    }
    peindreLesChoix();
    const reponse = await rest("fiche_forme?on_conflict=joueur_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(corps),
    });
    if (reponse === null || !reponse.ok) {
      etiquette.textContent = "Ce choix n'a pas été enregistré. Réessaie dans un instant.";
      return;
    }
    await peindre(null);
    reperer(phrase !== "" ? phrase : direLeChangement(cle, valeur));
    r.surChangement?.();
  };

  /** MES ONGLETS (0174) : la liste entière, et la mise en page qu'elle
   *  vaut — la colonne d'avant reste juste pour qui la lit encore. */
  const garderLesOnglets = async (neuve: OngletDeLaFiche[], phrase: string): Promise<void> => {
    onglets = neuve;
    forme.mise_en_page = miseDeLaListe(neuve);
    const corps: Record<string, unknown> = {
      joueur_id: r.joueurId,
      onglets: neuve,
      mise_en_page: forme.mise_en_page,
    };
    const ouvrables = ongletsOuvrables(neuve);
    if (
      ouvrables.length > 0 && !ouvrables.includes(forme.onglet as OngletDeLaFiche["partie"])
    ) {
      forme.onglet = ouvrables[0];
      corps.onglet = forme.onglet;
    }
    peindreLesChoix();
    const reponse = await rest("fiche_forme?on_conflict=joueur_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(corps),
    });
    if (reponse === null || !reponse.ok) {
      etiquette.textContent = "Ce choix n'a pas été enregistré. Réessaie dans un instant.";
      return;
    }
    await peindre(null);
    reperer(phrase);
    r.surChangement?.();
  };

  // ── survoler, cliquer ────────────────────────────────────────────

  const essayer = (essai: Partial<Forme>, phrase: string) => {
    if (minuteurDePose !== undefined) clearTimeout(minuteurDePose);
    minuteurDePose = setTimeout(() => void peindre(essai, phrase), POSE_MS);
  };
  const revenir = () => {
    if (minuteurDePose !== undefined) clearTimeout(minuteurDePose);
    if (cadre.dataset.wmFormeEtat === "essai") {
      minuteurDePose = setTimeout(() => void peindre(null), POSE_MS);
    }
  };

  for (const b of racine.querySelectorAll<HTMLElement>("[data-wm-forme-choix]")) {
    const cle = b.dataset.wmFormeChoix ?? "";
    if (!estUnChoix(cle)) continue;
    const valeur = valeurPermise(cle, b.dataset.wmFormeValeur);
    if (valeur === null) continue;
    const essai = () => {
      if (forme[cle] === valeur && cle !== "mise_en_page") return;
      essayer(
        (cle === "mise_en_page"
          ? { [cle]: valeur, onglets: appliquerLeRaccourci(liste(), valeur as MiseEnPage) }
          : { [cle]: valeur }) as Essai,
        `Essai : ${direLeChangement(cle, valeur).toLowerCase()} · clique pour garder`,
      );
    };
    b.addEventListener("mouseenter", essai);
    b.addEventListener("focus", essai);
    b.addEventListener("mouseleave", revenir);
    b.addEventListener("blur", revenir);
    b.addEventListener("click", () => {
      if (minuteurDePose !== undefined) clearTimeout(minuteurDePose);
      if (
        forme[cle] !== valeur ||
        (cle === "mise_en_page" && raccourciDeLaListe(liste()) !== valeur)
      ) {
        void garder(cle, valeur);
      }
    });
  }

  for (const b of racine.querySelectorAll<HTMLElement>("[data-wm-forme-bascule]")) {
    const cle = b.dataset.wmFormeBascule ?? "";
    if (!estUneBascule(cle)) continue;
    b.addEventListener("click", () => void garder(cle, !forme[cle]));
  }

  //  LES CHAMPS S'ESSAIENT EN TAPANT et s'écrivent en sortant : une
  //  adresse à moitié collée ne doit rien enregistrer.
  for (const c of racine.querySelectorAll<HTMLInputElement>("[data-wm-forme-champ]")) {
    const cle = c.dataset.wmFormeChamp ?? "";
    if (!estUnChamp(cle)) continue;
    const propre = () => nettoyerLeChamp(cle, c.value);
    c.addEventListener("input", () => {
      essayer({ [cle]: propre() } as Partial<Forme>, "Essai · sors du champ pour garder");
    });
    c.addEventListener("change", () => {
      const v = propre();
      if (!estUnTexte(cle) && c.value.trim() !== "" && v === "") {
        //  L'ESSAI EN ROUTE EST ANNULÉ, sinon sa réponse arriverait après
        //  et effacerait la phrase.
        if (minuteurDePose !== undefined) clearTimeout(minuteurDePose);
        void peindre(null, "Une adresse d'image commence par https:// — rien n'est gardé.");
        return;
      }
      if (v !== forme[cle]) void garder(cle, v);
    });
  }

  //  L'AVATAR, LE MIEN OU UN AUTRE (0167). « Le mien » efface l'autre
  //  adresse ; « Un autre » ouvre son champ, et n'écrit rien tant
  //  qu'aucune adresse n'est collée.
  for (const b of racine.querySelectorAll<HTMLElement>("[data-wm-forme-avatar]")) {
    b.addEventListener("click", () => {
      if (b.dataset.wmFormeAvatar === "autre") {
        veutUnAutre = true;
        peindreLesChoix();
        racine.querySelector<HTMLInputElement>('[data-wm-forme-champ="portrait"]')?.focus();
        return;
      }
      veutUnAutre = false;
      if (forme.portrait !== "") void garder("portrait", "", {}, "Avatar : le tien");
      else peindreLesChoix();
    });
  }

  //  LE FOND EN UN CHOIX (0167) : deux colonnes écrites d'un coup.
  for (const b of racine.querySelectorAll<HTMLElement>("[data-wm-forme-fond3]")) {
    const choix = b.dataset.wmFormeFond3 as Fond3;
    const voulu = colonnesDuFond3(choix);
    b.addEventListener("mouseenter", () => {
      if (fond3(forme) !== choix) {
        essayer(voulu, `Essai : fond en ${MOTS_DU_FOND3[choix]} · clique pour garder`);
      }
    });
    b.addEventListener("mouseleave", revenir);
    b.addEventListener("click", () => {
      if (minuteurDePose !== undefined) clearTimeout(minuteurDePose);
      if (fond3(forme) === choix) return;
      void garder(
        "fond",
        voulu.fond,
        { fond_flou: voulu.fond_flou },
        `Fond : ${MOTS_DU_FOND3[choix]}`,
      );
    });
  }

  // ── l'appareil ───────────────────────────────────────────────────

  //  L'APERÇU EST HORS DU BLOC DES RÉGLAGES (25 décembre) : il suit tout
  //  l'onglet. Ses boutons se cherchent donc dans la page.
  for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-forme-appareil]")) {
    b.addEventListener("click", () => {
      cadre.dataset.wmFormeAppareil = b.dataset.wmFormeAppareil ?? "ordinateur";
      for (const x of doc.querySelectorAll<HTMLElement>("[data-wm-forme-appareil]")) {
        x.setAttribute("aria-pressed", String(x === b));
      }
    });
  }

  //  LA FICHE À LA LARGEUR DE LA COLONNE : 714 px réduits, jamais
  //  agrandis. Sur « Téléphone », 380 px tels quels si la place y est.
  const ajuster = () => {
    const place = cadre.clientWidth - 16;
    const largeur = cadre.dataset.wmFormeAppareil === "telephone" ? 380 : 714;
    fiche.style.zoom = String(Math.min(1, Math.max(0.3, place / largeur)));
  };
  if (typeof ResizeObserver === "function") new ResizeObserver(ajuster).observe(cadre);
  for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-forme-appareil]")) {
    b.addEventListener("click", ajuster);
  }
  ajuster();

  //  SUR UN ÉCRAN ÉTROIT, l'aperçu est collé en haut au-dessus des
  //  champs ; on peut le réduire pour écrire, et le rouvrir.
  const vue = doc.querySelector<HTMLElement>("[data-wm-forme-vue]");
  const replier = doc.querySelector<HTMLElement>("[data-wm-forme-replier]");
  replier?.addEventListener("click", () => {
    const ouvert = replier.getAttribute("aria-expanded") !== "false";
    replier.setAttribute("aria-expanded", String(!ouvert));
    replier.textContent = ouvert ? "Afficher" : "Réduire";
    vue?.classList.toggle("wm-forme__vue--repliee", ouvert);
  });

  // ── le reste de l'onglet écrit aussi la fiche ────────────────────

  //  UN CHAMP CORRIGÉ, UN LIEN AJOUTÉ, UNE DATE ALLUMÉE : « on doit
  //  pouvoir voir tout ce qu'on actualise, qu'on remplit, corrige »
  //  (25 décembre). Les modules qui écrivent le signalent une fois la
  //  base d'accord (`fiche-ecrite.ts`) ; on repeint, et on entoure.
  let minuteurDeRelecture: ReturnType<typeof setTimeout> | undefined;
  ecouterLaFicheEcrite(doc, () => {
    //  PAS AVANT LE PREMIER APERÇU : la première ouverture de l'onglet
    //  écrit parfois elle-même (les blocs par défaut d'une fiche jamais
    //  rangée), et l'aperçu qui arrive les montre déjà.
    if (!pret) return;
    if (minuteurDeRelecture !== undefined) clearTimeout(minuteurDeRelecture);
    minuteurDeRelecture = setTimeout(() => {
      void peindre(null).then(() => reperer("Fiche mise à jour"));
    }, RELECTURE_MS);
  });

  // ── à la première ouverture de l'onglet ──────────────────────────
  //
  //  PAS AU CHARGEMENT DU CARNET : la règle est « un seul appel au
  //  chargement », et la forme ne sert qu'à qui ouvre sa fiche. Les mêmes
  //  portes que `histoire.ts` : le clic sur l'onglet, ou l'adresse.
  let charge = false;
  let pret = false;
  const charger = () => {
    if (charge) return;
    charge = true;
    void (async () => {
      const reponse = await rest(`fiche_forme?select=*&joueur_id=eq.${r.joueurId}`);
      const lu = reponse !== null && reponse.ok ? await reponse.json().catch(() => null) : null;
      forme = formeDepuis(Array.isArray(lu) ? lu[0] : null);
      onglets = ongletsDepuis(Array.isArray(lu) ? lu[0]?.onglets : null);
      peindreLesChoix();
      await peindre(null);
      pret = true;
    })();
  };
  //  UNE AUTRE PARTIE A ÉCRIT LA FORME (0168) : « Reprendre ma
  //  présentation » pose les trigger warnings et le faceclaim. On relit
  //  la ligne, pour que les cases disent ce que la base dit.
  doc.addEventListener("wm:forme-relire", () => {
    void (async () => {
      const reponse = await rest(`fiche_forme?select=*&joueur_id=eq.${r.joueurId}`);
      const lu = reponse !== null && reponse.ok ? await reponse.json().catch(() => null) : null;
      if (!Array.isArray(lu)) return;
      forme = formeDepuis(lu[0] ?? null);
      onglets = ongletsDepuis(lu[0]?.onglets);
      peindreLesChoix();
      await peindre(null);
    })();
  });
  for (const l of doc.querySelectorAll('[data-wm-carnet-onglet="mes-liens"]')) {
    l.addEventListener("click", charger);
  }
  const ou = globalThis.location?.hash;
  if (ou === "#mes-liens" || ou === "#mon-histoire") charger();
  peindreLesChoix();
  return true;
}
