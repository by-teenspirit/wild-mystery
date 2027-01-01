/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/liens.ts
//
//  COUVERT PAR : outils/carnet.mjs — l'ajout, l'ordre, l'état de la
//  fiche, et la publication qui ouvre le formulaire natif au lieu de
//  poster.
//
//  Note de code `397:1564` : « Le carnet écrit la fiche, le joueur la
//  publie ».
//
//  ── LE BOUTON NE POSTE PAS, ET C'EST LE CŒUR ────────────────────────
//
//  « Il pourrait poster, il a les identifiants. Mais la fiche serait
//  signée d'un robot, le joueur ne pourrait plus l'éditer lui-même, et
//  ce n'est plus sa page. Une seconde de clic vaut mieux que ça. »
//
//  Donc : le formulaire natif s'ouvre — en création la première fois,
//  en édition ensuite, la fiche à jour déjà dedans — et la personne
//  relit et envoie. En ouvrant ensuite son sujet, la page dit au carnet
//  où la fiche est partie (`fiche-publiee.ts`, 23 décembre) : plus de
//  numéros à taper.
//
//  ── LA FABRIQUE N'EST PAS ICI ───────────────────────────────────────
//
//  Le BBCode vient de `fiche_en_bbcode`, dans la base (0034). Cette
//  page ne le construit pas, ne le modifie pas et ne choisit pas ce qui
//  y entre : si le tri sur `affiche` vivait ici, un défaut d'une ligne
//  publierait ce que quelqu'un avait éteint.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import { appelerAvecLeJeton } from "./auth-supabase.ts";
import { adresseDuSujet } from "../../navigateur/tableau-des-rp.ts";
import {
  ADRESSE_DES_FICHES,
  adresseDActualisation,
  estUnAutreSujet,
  FORUM_DES_FICHES as FORUM_DU_DEPOT,
  laListeMontre,
} from "../../navigateur/fiche-de-liens.ts";
import { signalerLaFicheEcrite } from "./fiche-ecrite.ts";
import { premierMessageDe } from "./fiche-publiee.ts";
import {
  ajouterLaCategorie,
  categoriesDansLOrdre,
  deplacerLaCategorie,
  retirerLaCategorie,
} from "../../navigateur/categories-des-liens.ts";

export type Lien = {
  cible_forum_id: number;
  cible_pseudo: string;
  court: string;
  long: string;
  image: string;
  ordre: number;
  /** Le groupe du lien dans la fiche publiée (0158) : « La famille ». */
  categorie?: string;
  /** Qui a fait l'image, quand ce n'est pas son avatar. */
  credit?: string;
};

export type EtatDeLaFiche = {
  texte: string;
  empreinte: string;
  sujetId: number | null;
  messageId: number | null;
  publieLe: string | null;
  aChange: boolean;
};

/** Où envoyer le joueur pour publier, selon ce qui existe déjà.
 *
 *  PREMIÈRE FOIS : un nouveau sujet dans le forum des fiches. ENSUITE :
 *  l'édition de SON message, pas une réponse — sinon la fiche se
 *  retrouve en trois morceaux au fil des mises à jour, et personne ne
 *  sait plus laquelle lire. */
/*  ── f78 DEPUIS LE 3 DÉCEMBRE, ET PLUS f46 ─────────────────────────

    « Qu'on poste ici : https://mysteryinrhode.forumactif.com/f78-
    repertoires-liens-rp ». C'était f46 depuis la 0034, et ce numéro
    n'a jamais été confirmé en ligne — il venait d'un relevé de
    l'index, pas d'une phrase de Callista.

    LE MÊME NUMÉRO QUE LES NOUVELLES DU DASHBOARD, et il vient du même
    endroit : `src/navigateur/fiche-de-liens.ts`. Un numéro écrit à
    deux endroits finit par être deux numéros.  */
export const FORUM_DES_FICHES = FORUM_DU_DEPOT;

export function adresseDePublication(e: EtatDeLaFiche | null): string {
  const message = e === null ? null : e.messageId;
  if (message !== null) return adresseDActualisation(message);
  //  `wm=fiche` DIT À LA PAGE DE SE REMPLIR TOUTE SEULE. Sans lui, on
  //  arrivait sur un sujet vide : « quand je clique sur publier ça me
  //  fait un sujet vide » (30 décembre).
  return `/post?f=${FORUM_DES_FICHES}&mode=newtopic&wm=fiche`;
}

/** Le sujet de la fiche n'est plus sur le forum.
 *
 *  « J'ai supprimé ma fiche […] ça ne détecte pas le fait que je n'ai
 *  plus de sujet à mettre à jour » (31 décembre). DEUX FAÇONS DE LE
 *  SAVOIR :
 *
 *  · le sujet répond, mais c'est un autre (`estUnAutreSujet`) : le forum
 *    a redonné son numéro ;
 *  · il répond 404 ET la liste du forum des fiches ne le montre plus.
 *    Le 404 seul ne suffit pas : quand on ouvre trop de pages d'affilée,
 *    Forumactif répond « n'existe pas » pour des sujets bien vivants
 *    (mesuré le 1er janvier), alors que les listes restent lisibles.
 *
 *  TOUTE AUTRE RÉPONSE, panne comprise, laisse la fiche publiée : à
 *  tort, on en ferait poster une deuxième. */
export async function leSujetADisparu(sujetId: number, moi: number): Promise<boolean> {
  const demander = (adresse: string) => fetch(adresse, { credentials: "same-origin" });
  try {
    const r = await demander(adresseDuSujet(sujetId));
    if (r.ok) {
      const page = new DOMParser().parseFromString(await r.text(), "text/html");
      return estUnAutreSujet(moi, premierMessageDe(page));
    }
    if (r.status !== 404) return false;
    const liste = await demander(ADRESSE_DES_FICHES);
    return liste.ok && !laListeMontre(await liste.text(), sujetId);
  } catch {
    return false;
  }
}

/** L'état d'une fiche dont le sujet n'existe plus : à publier. */
export function sansSonSujet(e: EtatDeLaFiche): EtatDeLaFiche {
  return { ...e, sujetId: null, messageId: null, publieLe: null, aChange: false };
}

/** Ce que le bandeau dit, selon l'état. */
export function motDeLEtat(e: EtatDeLaFiche | null): string {
  if (e === null || e.publieLe === null) return "Ta fiche n'est pas encore publiée.";
  if (e.aChange) return "Ta fiche a changé depuis que tu l'as publiée.";
  return "Ta fiche publiée est à jour.";
}

/** Ce qu'il reste à faire, étape par étape.
 *
 *  « Si elle est perdue, c'est qu'on explique pas assez bien » (30
 *  décembre). La phrase d'avant parlait d'un deuxième bouton que rien ne
 *  montrait. Une étape, un geste, et le nom exact du bouton. */
export function lesPas(jamais: boolean, bouton: string): readonly string[] {
  return jamais
    ? [
      "Remplis ta fiche juste en dessous. Rien n'est obligatoire, et tout s'enregistre tout seul.",
      `Clique sur « ${bouton} ». Un nouvel onglet s'ouvre sur le forum, avec ta fiche déjà écrite.`,
      "Dans cet onglet, clique sur « Envoyer ». C'est en ligne !",
    ]
    : [
      `Clique sur « ${bouton} ». Ton message s'ouvre dans un nouvel onglet, avec la nouvelle ` +
      "version déjà écrite.",
      "Dans cet onglet, clique sur « Envoyer ».",
    ];
}

export function motDuBouton(e: EtatDeLaFiche | null): string {
  if (e === null || e.publieLe === null) return "Publier ma fiche";
  return "Mettre à jour ma fiche";
}

// ── l'écran ────────────────────────────────────────────────────────

export type ReglagesLiens = {
  readonly doc: Document;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
  readonly forumUserId: number;
};

const ATTENTE_MS = 2000;

async function rest(
  r: ReglagesLiens,
  chemin: string,
  options: RequestInit = {},
): Promise<{ ok: boolean; corps: unknown }> {
  const reponse = await fetch(`${r.acces.url}/rest/v1/${chemin}`, {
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
  if (reponse === null || !reponse.ok) {
    console.error("wm/liens :", chemin, "→", reponse?.status);
    return { ok: false, corps: null };
  }
  const corps = reponse.status === 204 ? null : await reponse.json().catch(() => null);
  //  L'APERÇU DE LA FICHE SE REPEINT après chaque écriture réussie.
  signalerLaFicheEcrite(options.method);
  return { ok: true, corps };
}

export function poserLesLiens(r: ReglagesLiens): boolean {
  const doc = r.doc;
  const q = <T extends HTMLElement>(s: string) => doc.querySelector<T>(s);
  const cartes = q("[data-wm-liens-cartes]");
  const compte = q("[data-wm-liens-compte]");
  const etatDit = q("[data-wm-liens-etat]");
  const etatSous = q("[data-wm-liens-etat-dit]");
  const voir = q<HTMLAnchorElement>("[data-wm-liens-voir]");
  const publier = q<HTMLButtonElement>("[data-wm-liens-publier]");
  if (
    cartes === null || compte === null || etatDit === null ||
    etatSous === null || voir === null || publier === null
  ) {
    console.error("wm/liens : la page n'a pas toutes ses pièces");
    return false;
  }

  let liens: Lien[] = [];
  /** L'AVATAR DE CHAQUE PERSONNE LIÉE (0177) — celui que la fiche
   *  prendra : « j'ai rajouté Erin mais je vois pas son avatar
   *  s'afficher ». Vide quand le membre n'en a pas encore. */
  const avatars = new Map<number, string>();
  const avatarDe = (forumId: number): string => {
    const a = avatars.get(forumId) ?? "";
    return a.startsWith("https://") ? a : "";
  };
  let etat: EtatDeLaFiche | null = null;
  /** Le sujet que le carnet connaissait et que le forum n'a plus. */
  let disparu: number | null = null;

  const pas = doc.createElement("ol");
  pas.className = "wm-liens__pas";
  pas.setAttribute("data-wm-liens-pas", "");
  etatSous.after(pas);
  //  LE MÊME BOUTON EN BAS : la fiche est longue, et on la finit loin du
  //  bandeau.
  const fin = doc.querySelector('[data-wm-carnet-page="mes-liens"] .wm-atelier__blocs');
  const enBas = fin === null ? null : doc.createElement("button");
  if (fin !== null && enBas !== null) {
    const rangee = doc.createElement("div");
    rangee.className = "wm-liens__bandeau wm-liens__bandeau--bas";
    const mot = doc.createElement("p");
    mot.className = "wm-liens__bandeau-titre";
    mot.textContent = "Ta fiche te plaît ?";
    enBas.type = "button";
    enBas.className = "wm-carnet__bouton wm-carnet__bouton--plein";
    enBas.setAttribute("data-wm-liens-publier-bas", "");
    enBas.addEventListener("click", () => publier.click());
    rangee.append(mot, enBas);
    fin.append(rangee);
  }

  const peindreLEtat = () => {
    etatDit.textContent = disparu !== null && etat?.publieLe === null
      ? "Ton ancienne fiche n'est plus sur le forum : tu peux en publier une nouvelle."
      : motDeLEtat(etat);
    publier.textContent = motDuBouton(etat);
    const sujet = etat === null ? null : etat.sujetId;
    voir.hidden = sujet === null;
    if (sujet !== null) voir.href = adresseDuSujet(sujet);
    const bouton = motDuBouton(etat);
    if (enBas !== null) enBas.textContent = bouton;
    const jamais = etat === null || etat.publieLe === null;
    const aFaire = jamais || etat?.aChange === true;
    pas.hidden = !aFaire;
    etatSous.hidden = jamais;
    etatSous.textContent = jamais
      ? ""
      : `Publiée le ${new Date(etat?.publieLe ?? "").toLocaleDateString("fr-FR")}. ` +
        (aFaire ? "Les autres voient encore l'ancienne version :" : "Tu n'as rien à faire.");
    pas.replaceChildren(
      ...lesPas(jamais, bouton).map((mot) => {
        const li = doc.createElement("li");
        li.className = "wm-liens__pas-un";
        li.textContent = mot;
        return li;
      }),
    );
  };

  //  ── MES CATÉGORIES (0174) ────────────────────────────────────────
  //
  //  Rangées dans `fiche_forme.liens_categories` ; celles écrites sur un
  //  lien et jamais rangées viennent après, à leur premier lien.
  let rangees: string[] = [];
  /** La catégorie qu'un premier clic sur « × » a désignée : le second
   *  la retire. Ses liens passent sans catégorie. */
  let aRetirer: string | null = null;
  const categories = () => categoriesDansLOrdre(rangees, liens);
  const boiteDesCategories = q("[data-wm-liens-categories]");
  const neuveCategorie = q<HTMLInputElement>("[data-wm-liens-categorie-neuve]");
  const choixNeuf = q<HTMLSelectElement>("[data-wm-liens-neuf-categorie]");
  const renvoi = q("[data-wm-liens-renvoi]");

  const garderLesCategories = async (liste: string[]) => {
    rangees = liste;
    peindreLesCartes();
    await rest(r, "fiche_forme?on_conflict=joueur_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ joueur_id: r.joueurId, liens_categories: liste }),
    });
  };

  /** Un menu des catégories, « Sans catégorie » en tête. */
  const remplirLeMenu = (menu: HTMLSelectElement, valeur: string) => {
    menu.textContent = "";
    for (const c of ["", ...categories()]) {
      const o = doc.createElement("option");
      o.value = c;
      o.textContent = c === "" ? "Sans catégorie" : c;
      menu.append(o);
    }
    menu.value = categories().includes(valeur) ? valeur : "";
  };

  const peindreLesCategories = () => {
    const liste = categories();
    if (choixNeuf !== null) remplirLeMenu(choixNeuf, choixNeuf.value);
    if (renvoi !== null) {
      renvoi.textContent = `${liens.length} lien${liens.length > 1 ? "s" : ""}, ` +
        `${liste.length} catégorie${liste.length > 1 ? "s" : ""}. ` +
        "Les ajouter, les écrire, les ranger et choisir leur affichage se fait dans " +
        "« Gestion des liens ».";
    }
    if (boiteDesCategories === null) return;
    boiteDesCategories.textContent = "";
    if (liste.length === 0) {
      const vide = doc.createElement("li");
      vide.className = "wm-liens__vide";
      vide.textContent = "Aucune catégorie : tes liens se suivent.";
      boiteDesCategories.append(vide);
    }
    liste.forEach((c, i) => {
      const li = doc.createElement("li");
      li.className = "wm-liens__categorie";
      li.setAttribute("data-wm-liens-categorie-rangee", c);
      const nom = doc.createElement("span");
      nom.textContent = c;
      const nb = liens.filter((l) => (l.categorie ?? "").trim() === c).length;
      const compteur = doc.createElement("span");
      compteur.className = "wm-forme__dit";
      compteur.textContent = String(nb);
      li.append(nom, compteur);
      for (const [mot, sens, dit] of [["←", -1, "Avancer"], ["→", 1, "Reculer"]] as const) {
        const b = doc.createElement("button");
        b.type = "button";
        b.className = "wm-liens__categorie-bouton";
        b.textContent = mot;
        b.disabled = liste[i + sens] === undefined;
        b.setAttribute("aria-label", `${dit} la catégorie « ${c} »`);
        b.addEventListener(
          "click",
          () => void garderLesCategories(deplacerLaCategorie(liste, i, sens)),
        );
        li.append(b);
      }
      const x = doc.createElement("button");
      x.type = "button";
      x.className = "wm-liens__categorie-bouton";
      const confirme = aRetirer === c;
      x.textContent = confirme
        ? `Retirer ? (${nb} lien${nb > 1 ? "s" : ""} sans catégorie)`
        : "×";
      x.setAttribute(
        "aria-label",
        confirme ? `Confirmer : retirer « ${c} »` : `Retirer la catégorie « ${c} »`,
      );
      x.setAttribute("data-wm-liens-categorie-retirer", c);
      x.addEventListener("click", () => {
        if (aRetirer !== c) {
          aRetirer = c;
          peindreLesCategories();
          boiteDesCategories.querySelector<HTMLElement>(
            `[data-wm-liens-categorie-retirer="${CSS.escape(c)}"]`,
          )?.focus();
          return;
        }
        aRetirer = null;
        void (async () => {
          const touches = liens.filter((l) => (l.categorie ?? "").trim() === c);
          for (const l of touches) l.categorie = "";
          await Promise.all(touches.map((l) => patch(l, { categorie: "" })));
          await garderLesCategories(retirerLaCategorie(liste, c));
          await relireLEtat();
        })();
      });
      li.append(x);
      boiteDesCategories.append(li);
    });
  };
  const ajouterUneCategorie = () => {
    if (neuveCategorie === null) return;
    const avant = categories();
    const apres = ajouterLaCategorie(avant, neuveCategorie.value);
    neuveCategorie.value = "";
    if (apres.length !== avant.length) void garderLesCategories(apres);
  };
  q("[data-wm-liens-categorie-ajouter]")?.addEventListener("click", ajouterUneCategorie);
  neuveCategorie?.addEventListener("keydown", (e) => {
    if ((e as KeyboardEvent).key === "Enter") {
      e.preventDefault();
      ajouterUneCategorie();
    }
  });

  //  ── UNE SEULE LISTE, OUVERTE SUR PLACE (0167) ─────────────────────
  //
  //  « ne sépare pas en 2 blocs : un bloc pour ajouter un lien et un bloc
  //  pour les modifier, c'est nul » — 25 décembre. Chaque ligne se lit
  //  fermée (son image, son nom, ses quelques mots) et s'ouvre sur place
  //  pour être modifiée. L'ajout est la première ligne du même bloc.
  //
  //  LE RANGEMENT EST CELUI DE LA FICHE : par catégorie, ou une seule
  //  liste. `forme-de-la-fiche.ts` le pose sur la partie et le dit.
  const ouverts = new Set<number>();
  const partie = doc.querySelector<HTMLElement>('[data-wm-partie="liens"]');
  const parCategorie = () => (partie?.dataset.wmRangement ?? "categorie") === "categorie";

  const patch = (l: Lien, valeurs: Record<string, unknown>) =>
    rest(r, `lien?cible_forum_id=eq.${l.cible_forum_id}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(valeurs),
    });

  /** L'IMAGE D'UN LIEN (0168) — « on doit pouvoir utiliser l'avatar de
   *  la personne, mettre un avatar […] ». Son avatar par défaut, ou une
   *  autre image et son crédit. LA FORME EST COMMUNE (0174) : « les
   *  images : ce sont les mêmes pour tous les liens pour un souci de
   *  cohérence donc cette gestion se fait dans "la fiche" ». */
  const imageDuLien = (l: Lien): HTMLElement => {
    const boite = doc.createElement("div");
    boite.className = "wm-liens__image";
    const source = doc.createElement("div");
    source.className = "wm-forme__rangee";
    const motSource = doc.createElement("span");
    motSource.className = "wm-forme__mot";
    motSource.textContent = "Image";
    const segs = doc.createElement("span");
    segs.className = "wm-forme__segs";
    let autre = l.image !== "";
    const adresse = doc.createElement("input");
    adresse.type = "url";
    adresse.inputMode = "url";
    adresse.className = "wm-liens__carte-court-champ";
    adresse.placeholder = "https://…";
    adresse.value = l.image;
    adresse.setAttribute("aria-label", "L'adresse de l'image du lien");
    adresse.setAttribute("data-wm-liens-image", "");
    //  SANS AVATAR ENREGISTRÉ, « Son avatar » ne montrerait rien : on le dit.
    const sansAvatar = doc.createElement("p");
    sansAvatar.className = "wm-carnet__bloc-dit wm-liens__sans-avatar";
    sansAvatar.setAttribute("data-wm-liens-sans-avatar", "");
    sansAvatar.textContent =
      "Pas encore d'avatar enregistré pour ce membre : choisis « Une autre image ».";
    const peindreSource = () => {
      adresse.hidden = !autre;
      sansAvatar.hidden = autre || avatarDe(l.cible_forum_id) !== "";
      for (const b of segs.querySelectorAll("button")) {
        b.setAttribute("aria-pressed", String((b.dataset.v === "autre") === autre));
      }
    };
    for (const [v, mot] of [["avatar", "Son avatar"], ["autre", "Une autre image"]] as const) {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = "wm-forme__seg";
      b.dataset.v = v;
      b.textContent = mot;
      b.addEventListener("click", () => {
        autre = v === "autre";
        peindreSource();
        if (autre) adresse.focus();
        else if (l.image !== "") {
          l.image = "";
          adresse.value = "";
          void patch(l, { image: "" }).then(relireLEtat);
        }
      });
      segs.append(b);
    }
    adresse.addEventListener("change", () => {
      const v = adresse.value.trim();
      if (v !== "" && !/^https:\/\//.test(v)) {
        adresse.setCustomValidity("Une adresse d'image commence par https://");
        adresse.reportValidity();
        return;
      }
      adresse.setCustomValidity("");
      l.image = v.slice(0, 400);
      void patch(l, { image: l.image }).then(relireLEtat);
    });
    source.append(motSource, segs);

    //  LE CRÉDIT, avec une autre image : il s'affiche sous le lien.
    const credit = doc.createElement("input");
    credit.type = "text";
    credit.maxLength = 60;
    credit.className = "wm-liens__carte-court-champ";
    credit.placeholder = "Crédit : qui a fait l'image";
    credit.value = l.credit ?? "";
    credit.setAttribute("aria-label", "Qui a fait l'image du lien");
    credit.setAttribute("data-wm-liens-credit", "");
    credit.addEventListener("change", () => {
      l.credit = credit.value.trim().slice(0, 60);
      void patch(l, { credit: l.credit }).then(relireLEtat);
    });
    const peindreLeCredit = () => credit.hidden = !autre;
    for (const b of segs.querySelectorAll("button")) {
      b.addEventListener("click", peindreLeCredit);
    }
    peindreSource();
    peindreLeCredit();
    boite.append(source, sansAvatar, adresse, credit);
    return boite;
  };

  const ligneDuLien = (l: Lien, i: number): HTMLLIElement => {
    const li = doc.createElement("li");
    const ouvert = ouverts.has(l.cible_forum_id);
    li.className = "wm-liens__carte" + (ouvert ? " wm-liens__carte--ouverte" : "");
    li.setAttribute("data-wm-liens-carte", String(l.cible_forum_id));

    const image = doc.createElement("span");
    image.className = "wm-liens__carte-cadre";
    const vue = l.image.startsWith("https://") ? l.image : avatarDe(l.cible_forum_id);
    if (vue !== "") {
      const img = doc.createElement("img");
      img.className = "wm-liens__carte-image";
      img.src = vue;
      img.alt = "";
      image.append(img);
    }
    li.append(image);

    const corps = doc.createElement("div");
    corps.className = "wm-liens__carte-corps";
    const tete = doc.createElement("div");
    tete.className = "wm-liens__carte-tete";
    const nom = doc.createElement("span");
    nom.className = "wm-liens__carte-nom";
    nom.textContent = l.cible_pseudo !== "" ? l.cible_pseudo : `Membre ${l.cible_forum_id}`;
    tete.append(nom);
    if (!ouvert && l.court !== "") {
      const court = doc.createElement("span");
      court.className = "wm-liens__carte-court";
      court.textContent = l.court;
      tete.append(court);
    }
    const bouton = doc.createElement("button");
    bouton.type = "button";
    bouton.className = "wm-liens__carte-ouvrir";
    bouton.textContent = ouvert ? "Fermer" : "Modifier";
    bouton.setAttribute("aria-expanded", String(ouvert));
    bouton.setAttribute(
      "aria-label",
      `${ouvert ? "Fermer" : "Modifier"} le lien avec ${nom.textContent}`,
    );
    bouton.addEventListener("click", () => {
      if (ouverts.has(l.cible_forum_id)) ouverts.delete(l.cible_forum_id);
      else ouverts.add(l.cible_forum_id);
      peindreLesCartes();
      if (!ouvert) {
        cartes.querySelector<HTMLElement>(
          `[data-wm-liens-carte="${l.cible_forum_id}"] [data-wm-liens-court]`,
        )?.focus();
      }
    });
    tete.append(bouton);
    corps.append(tete);
    if (!ouvert && l.long !== "") {
      const apercu = doc.createElement("p");
      apercu.className = "wm-liens__carte-resume";
      apercu.textContent = l.long;
      corps.append(apercu);
    }

    if (ouvert) {
      const edition = doc.createElement("div");
      edition.className = "wm-liens__carte-edition";

      const court = doc.createElement("input");
      court.type = "text";
      court.maxLength = 60;
      court.className = "wm-liens__carte-court-champ";
      court.value = l.court;
      court.placeholder = "En quelques mots : sœur adoptive, tendu…";
      court.setAttribute("data-wm-liens-court", "");
      court.setAttribute("aria-label", `En quelques mots, le lien avec ${nom.textContent}`);
      court.addEventListener("change", () => {
        l.court = court.value.trim().slice(0, 60);
        void patch(l, { court: l.court }).then(relireLEtat);
      });

      //  LA CATÉGORIE (0158), choisie parmi « Mes catégories » (0174) :
      //  un « Famille » et un « La famille » ne font plus deux groupes
      //  par mégarde. Sans catégorie dans la fiche, le menu disparaît.
      const categorie = doc.createElement("select");
      categorie.className = "wm-liens__carte-categorie";
      remplirLeMenu(categorie, (l.categorie ?? "").trim());
      categorie.hidden = !parCategorie();
      categorie.setAttribute("data-wm-liens-categorie", "");
      categorie.setAttribute("aria-label", `La catégorie du lien avec ${nom.textContent}`);
      categorie.addEventListener("change", () => {
        l.categorie = categorie.value;
        void patch(l, { categorie: l.categorie }).then(() => {
          peindreLesCartes();
          return relireLEtat();
        });
      });

      const long = doc.createElement("textarea");
      long.className = "wm-liens__carte-long";
      long.value = l.long;
      long.placeholder = "Ce qu'il y a entre eux, en quelques lignes.";
      long.setAttribute("aria-label", `La description du lien avec ${nom.textContent}`);
      let minuteur: ReturnType<typeof setTimeout> | undefined;
      long.addEventListener("input", () => {
        if (minuteur !== undefined) clearTimeout(minuteur);
        minuteur = setTimeout(() => {
          l.long = long.value;
          void patch(l, { long: long.value }).then(relireLEtat);
        }, ATTENTE_MS);
      });

      //  LES FLÈCHES PLUTÔT QUE LE GLISSER-DÉPOSER : elles marchent au
      //  clavier, au doigt et à la souris.
      const outils = doc.createElement("div");
      outils.className = "wm-liens__carte-outils";
      const monter = doc.createElement("button");
      monter.type = "button";
      monter.textContent = "↑ monter";
      monter.disabled = i === 0;
      monter.addEventListener("click", () => void deplacer(i, -1));
      const descendre = doc.createElement("button");
      descendre.type = "button";
      descendre.textContent = "↓ descendre";
      descendre.disabled = i === liens.length - 1;
      descendre.addEventListener("click", () => void deplacer(i, 1));
      const oter = doc.createElement("button");
      oter.type = "button";
      oter.textContent = "retirer";
      oter.addEventListener("click", () => {
        void (async () => {
          await rest(r, `lien?cible_forum_id=eq.${l.cible_forum_id}`, {
            method: "DELETE",
            headers: { Prefer: "return=minimal" },
          });
          liens = liens.filter((x) => x.cible_forum_id !== l.cible_forum_id);
          ouverts.delete(l.cible_forum_id);
          peindreLesCartes();
          await relireLEtat();
        })();
      });
      outils.append(monter, descendre, oter);
      edition.append(court, categorie, long, imageDuLien(l), outils);
      corps.append(edition);
    }
    li.append(corps);
    return li;
  };

  const peindreLesCartes = () => {
    peindreLesCategories();
    compte.textContent = liens.length === 0
      ? ""
      : `${liens.length} lien${liens.length > 1 ? "s" : ""}`;
    //  UNE ZONE OÙ L'ON ÉCRIT N'EST PAS REPEINTE sous les doigts.
    if (
      cartes.contains(doc.activeElement) && doc.activeElement !== doc.body &&
      doc.activeElement?.tagName !== "BUTTON"
    ) return;
    cartes.textContent = "";
    if (liens.length === 0) {
      const vide = doc.createElement("p");
      vide.className = "wm-liens__vide";
      vide.textContent = "Aucun lien pour l'instant. La première ligne en ajoute un.";
      cartes.append(vide);
      return;
    }
    if (!parCategorie()) {
      liens.forEach((l, i) => cartes.append(ligneDuLien(l, i)));
      return;
    }
    //  PAR CATÉGORIE, dans l'ordre de « Mes catégories », « sans
    //  catégorie » en dernier — comme la fiche.
    const groupes = new Map<string, number[]>();
    liens.forEach((l, i) => {
      const c = (l.categorie ?? "").trim();
      groupes.set(c, [...(groupes.get(c) ?? []), i]);
    });
    const noms = categories().filter((c) => groupes.has(c));
    if (groupes.has("")) noms.push("");
    for (const c of noms) {
      if (noms.length > 1 || c !== "") {
        const titre = doc.createElement("li");
        titre.className = "wm-liens__groupe";
        titre.setAttribute("aria-hidden", "true");
        titre.textContent = c !== "" ? c : "Sans catégorie";
        cartes.append(titre);
      }
      for (const i of groupes.get(c) ?? []) cartes.append(ligneDuLien(liens[i], i));
    }
  };
  doc.addEventListener("wm:liens-rangement", () => peindreLesCartes());

  /** L'ordre de cette liste EST celui de la fiche : on réécrit les deux
   *  rangs échangés, pas la liste entière. */
  const deplacer = async (i: number, pas: number) => {
    const j = i + pas;
    if (j < 0 || j >= liens.length) return;
    const a = liens[i];
    const b = liens[j];
    [a.ordre, b.ordre] = [b.ordre, a.ordre];
    liens = [...liens].sort((x, y) => x.ordre - y.ordre || x.cible_forum_id - y.cible_forum_id);
    peindreLesCartes();
    await Promise.all([a, b].map((l) =>
      rest(r, `lien?cible_forum_id=eq.${l.cible_forum_id}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ ordre: l.ordre }),
      })
    ));
    await relireLEtat();
  };

  const relireLEtat = async () => {
    const reponse = await appelerAvecLeJeton(r.acces, r.jeton, "fiche_a_publier", {
      forumUserId: r.forumUserId,
    }).catch(() => null);
    if (reponse === null || !reponse.ok) return;
    const lu = await reponse.json().catch(() => null);
    etat = (lu ?? null) as EtatDeLaFiche | null;
    const sujet = etat?.sujetId ?? null;
    if (etat !== null && sujet !== null && sujet === disparu) etat = sansSonSujet(etat);
    peindreLEtat();
  };

  /** ET LE SUJET EST-IL ENCORE LÀ ? Demandé au forum à l'ouverture et
   *  au clic, pas à chaque retouche. */
  const relireEtVerifier = async () => {
    disparu = null;
    await relireLEtat();
    const sujet = etat?.sujetId ?? null;
    if (etat === null || sujet === null || !await leSujetADisparu(sujet, r.forumUserId)) return;
    disparu = sujet;
    etat = sansSonSujet(etat);
    peindreLEtat();
  };

  // ── ajouter ──────────────────────────────────────────────────────

  //  ── CHERCHER LA PERSONNE (0168) ─────────────────────────────────
  //
  //  « on a rarement le numéro du membre et c'est chiant d'aller le
  //  chercher. Propose plutôt une recherche intuitive. » Deux lettres
  //  suffisent ; choisir quelqu'un remplit son pseudo et son numéro dans
  //  les cases « à la main », qui restent la source de l'ajout.
  const cherche = q<HTMLInputElement>("[data-wm-liens-cherche]");
  const trouves = q<HTMLElement>("[data-wm-liens-trouves]");
  const choisi = q<HTMLElement>("[data-wm-liens-choisi]");
  let minuteurDeRecherche: ReturnType<typeof setTimeout> | undefined;
  let derniereRecherche = 0;
  let avatarChoisi = "";
  const choisir = (forumId: number, nom: string, avatar = "") => {
    avatarChoisi = avatar.startsWith("https://") ? avatar : "";
    const pseudo = q<HTMLInputElement>("[data-wm-liens-neuf-pseudo]");
    const id = q<HTMLInputElement>("[data-wm-liens-neuf-id]");
    if (pseudo !== null) pseudo.value = nom;
    if (id !== null) {
      id.value = String(forumId);
      id.setCustomValidity("");
    }
    if (trouves !== null) trouves.textContent = "";
    if (cherche !== null) cherche.value = nom;
    if (choisi !== null) {
      choisi.hidden = false;
      choisi.textContent = `Lien avec ${nom}. Écris quelques mots, puis ajoute-le.`;
    }
    peindreLApercuNeuf();
    peindreLeRecap();
    q<HTMLInputElement>("[data-wm-liens-neuf-court]")?.focus();
  };
  cherche?.addEventListener("input", () => {
    if (minuteurDeRecherche !== undefined) clearTimeout(minuteurDeRecherche);
    if (choisi !== null) choisi.hidden = true;
    const id = q<HTMLInputElement>("[data-wm-liens-neuf-id]");
    if (id !== null) id.value = "";
    avatarChoisi = "";
    peindreLApercuNeuf();
    peindreLeRecap();
    const texte = cherche.value.trim();
    if (texte.length < 2) {
      if (trouves !== null) trouves.textContent = "";
      return;
    }
    minuteurDeRecherche = setTimeout(() => {
      const n = ++derniereRecherche;
      void (async () => {
        const rep = await rest(r, "rpc/membres_a_lier", {
          method: "POST",
          body: JSON.stringify({ p: { texte, forumUserId: r.forumUserId } }),
        });
        //  UNE RÉPONSE EN RETARD NE REMPLACE PAS UNE PLUS RÉCENTE.
        if (n !== derniereRecherche || trouves === null) return;
        const gens = Array.isArray(rep.corps)
          ? rep.corps as { forum_user_id: number; pseudo: string; avatar: string }[]
          : [];
        trouves.textContent = "";
        if (gens.length === 0) {
          const rien = doc.createElement("li");
          rien.className = "wm-liens__trouve-rien";
          rien.textContent =
            "Personne à ce nom. « Je ne la trouve pas » permet de l'ajouter à la main.";
          trouves.append(rien);
          return;
        }
        for (const g of gens) {
          const li = doc.createElement("li");
          const b = doc.createElement("button");
          b.type = "button";
          b.className = "wm-liens__trouve";
          b.setAttribute("data-wm-liens-trouve", String(g.forum_user_id));
          const deja = liens.some((l) => l.cible_forum_id === g.forum_user_id);
          b.disabled = deja;
          if (g.avatar.startsWith("https://")) {
            const img = doc.createElement("img");
            img.src = g.avatar;
            img.alt = "";
            b.append(img);
          }
          const nom = doc.createElement("span");
          nom.textContent = g.pseudo;
          b.append(nom);
          if (deja) {
            const dit = doc.createElement("span");
            dit.className = "wm-liens__trouve-dit";
            dit.textContent = "déjà lié";
            b.append(dit);
          }
          b.addEventListener("click", () => choisir(g.forum_user_id, g.pseudo, g.avatar));
          li.append(b);
          trouves.append(li);
        }
      })();
    }, 250);
  });

  //  L'IMAGE DU LIEN NEUF : son avatar, ou une autre image et son crédit.
  let sourceNeuve: "avatar" | "autre" = "avatar";

  //  L'APERÇU DE L'IMAGE (0177) : « Son avatar » montre l'avatar tout de
  //  suite — il n'y a rien d'autre à valider pour l'image.
  const apercuNeuf = q<HTMLElement>("[data-wm-liens-neuf-apercu]");
  const cibleNeuve = (): number => {
    const v = Number(q<HTMLInputElement>("[data-wm-liens-neuf-id]")?.value ?? "");
    return Number.isInteger(v) && v > 0 ? v : 0;
  };
  const peindreLApercuNeuf = () => {
    if (apercuNeuf === null) return;
    apercuNeuf.textContent = "";
    const adresse = (q<HTMLInputElement>("[data-wm-liens-neuf-image]")?.value ?? "").trim();
    const vue = sourceNeuve === "autre"
      ? (/^https:\/\/[^"'<>\s]+$/.test(adresse) ? adresse : "")
      : avatarChoisi;
    if (vue !== "") {
      const img = doc.createElement("img");
      img.src = vue;
      img.alt = "";
      apercuNeuf.append(img);
      return;
    }
    const dit = doc.createElement("span");
    dit.className = "wm-forme__dit";
    dit.textContent = sourceNeuve === "autre"
      ? "colle l'adresse : l'image paraît ici"
      : cibleNeuve() > 0
      ? "pas encore d'avatar enregistré pour ce membre : choisis « Une autre image »"
      : "son avatar paraît ici quand tu as choisi la personne";
    apercuNeuf.append(dit);
  };

  //  LE BOUTON DIT CE QU'IL FAIT (0177) — « pourquoi je dois cliquer sur
  //  "ajouter le lien", c'est pas clair » : il est à part, en bas, et
  //  nomme la personne. Il ajoute tout le lien d'un coup.
  const recap = q<HTMLElement>("[data-wm-liens-recap]");
  const boutonAjout = q<HTMLButtonElement>("[data-wm-liens-ajouter]");
  const peindreLeRecap = () => {
    const cible = cibleNeuve();
    const nom = (q<HTMLInputElement>("[data-wm-liens-neuf-pseudo]")?.value ?? "").trim() ||
      (cible > 0 ? `Membre ${cible}` : "");
    const deja = cible > 0 && liens.some((l) => l.cible_forum_id === cible);
    if (boutonAjout !== null) {
      boutonAjout.textContent = cible > 0 && !deja
        ? `Ajouter ${nom} à mes liens`
        : "Ajouter le lien";
    }
    if (recap === null) return;
    recap.textContent = cible === 0
      ? "Choisis d'abord la personne, tout en haut."
      : deja
      ? `${nom} est déjà dans tes liens : sa carte est plus bas, dans « Mes liens ».`
      : "Le sous-titre, la description, la catégorie et l'image partent ensemble, avec ce bouton.";
  };
  for (const sel of ["[data-wm-liens-neuf-pseudo]", "[data-wm-liens-neuf-id]"]) {
    q(sel)?.addEventListener("input", () => {
      peindreLApercuNeuf();
      peindreLeRecap();
    });
  }
  q("[data-wm-liens-neuf-image]")?.addEventListener("input", peindreLApercuNeuf);
  const peindreLaSourceNeuve = () => {
    for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-liens-neuf-source]")) {
      b.setAttribute("aria-pressed", String(b.dataset.wmLiensNeufSource === sourceNeuve));
    }
    for (const z of doc.querySelectorAll<HTMLElement>("[data-wm-liens-neuf-autre]")) {
      z.hidden = sourceNeuve === "avatar";
    }
  };
  for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-liens-neuf-source]")) {
    b.addEventListener("click", () => {
      sourceNeuve = b.dataset.wmLiensNeufSource === "autre" ? "autre" : "avatar";
      peindreLaSourceNeuve();
      peindreLApercuNeuf();
      if (sourceNeuve === "autre") q<HTMLInputElement>("[data-wm-liens-neuf-image]")?.focus();
    });
  }

  q("[data-wm-liens-ajouter]")?.addEventListener("click", () => {
    const pseudo = q<HTMLInputElement>("[data-wm-liens-neuf-pseudo]");
    const id = q<HTMLInputElement>("[data-wm-liens-neuf-id]");
    const court = q<HTMLInputElement>("[data-wm-liens-neuf-court]");
    const long = q<HTMLTextAreaElement>("[data-wm-liens-neuf-long]");
    if (pseudo === null || id === null || court === null) return;
    const cible = Number(id.value);
    if (!Number.isInteger(cible) || cible <= 0) {
      if (cherche !== null && cherche.value.trim() !== "") {
        cherche.setCustomValidity("Choisis la personne dans la liste.");
        cherche.reportValidity();
        cherche.setCustomValidity("");
        return;
      }
      const aLaMain = q<HTMLDetailsElement>(".wm-liens__a-la-main");
      if (aLaMain !== null) aLaMain.open = true;
      id.setCustomValidity("Il faut la personne : cherche-la, ou donne son numéro de membre.");
      id.reportValidity();
      return;
    }
    id.setCustomValidity("");
    if (liens.some((l) => l.cible_forum_id === cible)) {
      id.setCustomValidity("Tu as déjà un lien avec cette personne.");
      id.reportValidity();
      return;
    }
    const champImage = q<HTMLInputElement>("[data-wm-liens-neuf-image]");
    const champCredit = q<HTMLInputElement>("[data-wm-liens-neuf-credit]");
    const image = sourceNeuve === "autre" ? (champImage?.value ?? "").trim() : "";
    if (image !== "" && !/^https:\/\/[^"'<>\s]+$/.test(image)) {
      champImage?.setCustomValidity("Une adresse d'image commence par https://");
      champImage?.reportValidity();
      champImage?.setCustomValidity("");
      return;
    }
    void (async () => {
      const neuf: Lien = {
        cible_forum_id: cible,
        cible_pseudo: pseudo.value.trim().slice(0, 60),
        court: court.value.trim().slice(0, 60),
        long: (long?.value ?? "").trim().slice(0, 900),
        image: image.slice(0, 400),
        ordre: liens.length,
        categorie: choixNeuf?.value ?? "",
        credit: image !== "" ? (champCredit?.value ?? "").trim().slice(0, 60) : "",
      };
      const fait = await rest(r, "lien", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ joueur_id: r.joueurId, ...neuf }),
      });
      if (!fait.ok) return;
      if (avatarChoisi !== "") avatars.set(cible, avatarChoisi);
      avatarChoisi = "";
      liens = [...liens, neuf];
      pseudo.value = "";
      id.value = "";
      court.value = "";
      if (long !== null) long.value = "";
      if (cherche !== null) cherche.value = "";
      if (choisi !== null) choisi.hidden = true;
      if (champImage !== null) champImage.value = "";
      if (champCredit !== null) champCredit.value = "";
      sourceNeuve = "avatar";
      peindreLaSourceNeuve();
      peindreLApercuNeuf();
      peindreLeRecap();
      peindreLesCartes();
      //  LE LIEN NEUF SE MONTRE dans la liste, juste en dessous.
      cartes.querySelector(`[data-wm-liens-carte="${cible}"]`)?.scrollIntoView({
        block: "nearest",
      });
      await relireLEtat();
    })();
  });

  // ── publier ──────────────────────────────────────────────────────

  //  L'ONGLET S'OUVRE DANS LE CLIC, SANS RIEN ATTENDRE. « je ne peux pas
  //  reposter ma fiche de lien » (Ekko, 1er janvier) : depuis qu'on
  //  demandait au forum, au clic, si l'ancien sujet existait encore, deux
  //  allers-retours passaient avant `open`, et le navigateur ne voyait
  //  plus un clic mais une fenêtre surgie toute seule. Il la bloquait
  //  sans rien dire. L'état est lu et vérifié à l'ouverture de l'onglet
  //  et au retour sur la page : au clic, il est déjà là.
  publier.addEventListener("click", () => {
    if (etat === null) {
      etatSous.hidden = false;
      etatSous.textContent = "Ta fiche n'a pas encore pu être lue. Attends un instant et " +
        "clique de nouveau, ou recharge la page.";
      void relireEtVerifier();
      return;
    }
    const adresse = adresseDePublication(etat);
    //  LE TEXTE EST AUSSI COPIÉ, au cas où l'éditeur ne se laisserait
    //  pas remplir : la page d'édition et celle d'un nouveau sujet
    //  l'écrivent elles-mêmes dans le message.
    void navigator.clipboard?.writeText(etat.texte).catch(() => {});
    //  PLUS DE NUMÉROS À TAPER : la page du sujet dit au carnet où la
    //  fiche est partie, quand son auteur l'ouvre.
    globalThis.open(adresse, "_blank", "noopener");
    etatSous.hidden = false;
    etatSous.textContent = "Regarde l'onglet qui vient de s'ouvrir : ta fiche y est déjà " +
      "écrite. Il te reste à cliquer sur « Envoyer ».";
    pas.hidden = true;
  });

  //  ON REVIENT SUR LE CARNET après avoir envoyé, ou supprimé, sa fiche
  //  dans un autre onglet : l'état se relit, pour que le prochain clic
  //  ouvre la bonne page.
  doc.addEventListener("visibilitychange", () => {
    if (charge && doc.visibilityState === "visible") void relireEtVerifier();
  });

  // ── et on charge, à la première ouverture ────────────────────────

  let charge = false;
  const charger = () => {
    if (charge) return;
    charge = true;
    void (async () => {
      const [lus, forme, vus] = await Promise.all([
        rest(r, "lien?select=*&order=ordre,cible_forum_id"),
        rest(r, `fiche_forme?select=liens_categories&joueur_id=eq.${r.joueurId}`),
        rest(r, "rpc/avatars_de_mes_liens", {
          method: "POST",
          body: JSON.stringify({ p: { joueurId: r.joueurId } }),
        }),
      ]);
      if (Array.isArray(lus.corps)) liens = lus.corps as Lien[];
      if (Array.isArray(vus.corps)) {
        for (const v of vus.corps as { forum_user_id: number; avatar: string }[]) {
          avatars.set(v.forum_user_id, String(v.avatar ?? ""));
        }
      }
      const ligne = Array.isArray(forme.corps) ? forme.corps[0] : null;
      rangees = Array.isArray(ligne?.liens_categories) ? ligne.liens_categories : [];
      peindreLesCartes();
      await relireEtVerifier();
    })();
  };

  peindreLEtat();
  peindreLesCartes();
  peindreLApercuNeuf();
  peindreLeRecap();
  for (const l of doc.querySelectorAll('[data-wm-carnet-onglet="mes-liens"]')) {
    l.addEventListener("click", charger);
  }
  if (globalThis.location?.hash === "#mes-liens") charger();

  return true;
}
