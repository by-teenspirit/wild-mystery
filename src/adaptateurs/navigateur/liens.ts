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

import type { ConfigSupabase } from "./registre.ts";
import { appelerAvecLeJeton } from "./auth-supabase.ts";
import { adresseDuSujet } from "../../navigateur/tableau-des-rp.ts";
import {
  adresseDActualisation,
  FORUM_DES_FICHES as FORUM_DU_DEPOT,
} from "../../navigateur/fiche-de-liens.ts";
import { signalerLaFicheEcrite } from "./fiche-ecrite.ts";

export type Lien = {
  cible_forum_id: number;
  cible_pseudo: string;
  court: string;
  long: string;
  image: string;
  ordre: number;
  /** Le groupe du lien dans la fiche publiée (0158) : « La famille ». */
  categorie?: string;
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
  return `/post?f=${FORUM_DES_FICHES}&mode=newtopic`;
}

/** Ce que le bandeau dit, selon l'état. */
export function motDeLEtat(e: EtatDeLaFiche | null): string {
  if (e === null || e.publieLe === null) return "Ta fiche n'est pas encore publiée.";
  if (e.aChange) return "Ta fiche a changé depuis que tu l'as publiée.";
  return "Ta fiche publiée est à jour.";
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
  let etat: EtatDeLaFiche | null = null;

  const peindreLEtat = () => {
    etatDit.textContent = motDeLEtat(etat);
    publier.textContent = motDuBouton(etat);
    const sujet = etat === null ? null : etat.sujetId;
    voir.hidden = sujet === null;
    if (sujet !== null) voir.href = adresseDuSujet(sujet);
    etatSous.textContent = etat === null || etat.publieLe === null
      ? "Le bouton copie le texte et ouvre le formulaire du forum. C'est toi qui envoies."
      : `Publiée le ${new Date(etat.publieLe).toLocaleDateString("fr-FR")}. ` +
        "Mettre à jour rouvre ton message avec le nouveau contenu — tu relis, tu valides.";
  };

  const peindreLesCategories = () => {
    let liste = doc.getElementById("wm-liens-categories");
    if (liste === null) {
      liste = doc.createElement("datalist");
      liste.id = "wm-liens-categories";
      cartes.after(liste);
    }
    liste.textContent = "";
    const vues = [
      ...new Set(liens.map((l) => (l.categorie ?? "").trim()).filter((c) => c !== "")),
    ];
    for (const c of vues) {
      const o = doc.createElement("option");
      o.value = c;
      liste.append(o);
    }
  };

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

  const ligneDuLien = (l: Lien, i: number): HTMLLIElement => {
    const li = doc.createElement("li");
    const ouvert = ouverts.has(l.cible_forum_id);
    li.className = "wm-liens__carte" + (ouvert ? " wm-liens__carte--ouverte" : "");
    li.setAttribute("data-wm-liens-carte", String(l.cible_forum_id));

    const image = doc.createElement("span");
    image.className = "wm-liens__carte-cadre";
    if (l.image !== "" && l.image.startsWith("https://")) {
      const img = doc.createElement("img");
      img.className = "wm-liens__carte-image";
      img.src = l.image;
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

      //  LA CATÉGORIE (0158) : « La famille », « Les proches ». La liste
      //  propose celles déjà écrites, pour qu'un « Famille » et un
      //  « La famille » ne fassent pas deux groupes par mégarde. Sans
      //  catégorie, la case disparaît (0167).
      const categorie = doc.createElement("input");
      categorie.type = "text";
      categorie.maxLength = 40;
      categorie.className = "wm-liens__carte-categorie";
      categorie.value = l.categorie ?? "";
      categorie.placeholder = "Catégorie : la famille, les proches…";
      categorie.hidden = !parCategorie();
      categorie.setAttribute("list", "wm-liens-categories");
      categorie.setAttribute("data-wm-liens-categorie", "");
      categorie.setAttribute("aria-label", `La catégorie du lien avec ${nom.textContent}`);
      categorie.addEventListener("change", () => {
        l.categorie = categorie.value.trim().slice(0, 40);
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
      edition.append(court, categorie, long, outils);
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
    //  PAR CATÉGORIE, dans l'ordre où chacune paraît, « sans catégorie »
    //  en dernier — comme la fiche.
    const groupes = new Map<string, number[]>();
    liens.forEach((l, i) => {
      const c = (l.categorie ?? "").trim();
      groupes.set(c, [...(groupes.get(c) ?? []), i]);
    });
    const noms = [...groupes.keys()].filter((c) => c !== "");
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
    peindreLEtat();
  };

  // ── ajouter ──────────────────────────────────────────────────────

  q("[data-wm-liens-ajouter]")?.addEventListener("click", () => {
    const pseudo = q<HTMLInputElement>("[data-wm-liens-neuf-pseudo]");
    const id = q<HTMLInputElement>("[data-wm-liens-neuf-id]");
    const court = q<HTMLInputElement>("[data-wm-liens-neuf-court]");
    if (pseudo === null || id === null || court === null) return;
    const cible = Number(id.value);
    if (!Number.isInteger(cible) || cible <= 0) {
      id.setCustomValidity("Il faut le numéro de membre, celui de son profil.");
      id.reportValidity();
      return;
    }
    id.setCustomValidity("");
    if (liens.some((l) => l.cible_forum_id === cible)) {
      id.setCustomValidity("Tu as déjà un lien avec cette personne.");
      id.reportValidity();
      return;
    }
    void (async () => {
      const neuf: Lien = {
        cible_forum_id: cible,
        cible_pseudo: pseudo.value.trim().slice(0, 60),
        court: court.value.trim().slice(0, 60),
        long: "",
        image: "",
        ordre: liens.length,
      };
      const fait = await rest(r, "lien", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ joueur_id: r.joueurId, ...neuf }),
      });
      if (!fait.ok) return;
      liens = [...liens, neuf];
      pseudo.value = "";
      id.value = "";
      court.value = "";
      //  LE LIEN NEUF S'OUVRE, pour écrire la suite tout de suite, et le
      //  tiroir d'ajout se referme.
      ouverts.add(cible);
      const tiroir = q<HTMLDetailsElement>("[data-wm-liens-tiroir]");
      if (tiroir !== null) tiroir.open = false;
      peindreLesCartes();
      await relireLEtat();
    })();
  });

  // ── publier ──────────────────────────────────────────────────────

  publier.addEventListener("click", () => {
    void (async () => {
      await relireLEtat();
      if (etat === null) return;
      //  LE TEXTE EST AUSSI COPIÉ, au cas où l'éditeur ne se laisserait
      //  pas remplir : la page d'édition l'écrit elle-même dans le
      //  message, et le bouton du forum fait de même pour un nouveau
      //  sujet.
      await navigator.clipboard?.writeText(etat.texte).catch(() => {});
      etatSous.textContent = etat.messageId === null
        ? "Le forum s'ouvre sur un nouveau sujet : « Écrire ma fiche de liens » la remplit. " +
          "Envoie, et le carnet la retrouvera."
        : "Ton message s'ouvre avec ta fiche à jour dedans. Relis, et envoie.";
      //  PLUS DE NUMÉROS À TAPER : la page du sujet dit au carnet où la
      //  fiche est partie, quand son auteur l'ouvre.
      globalThis.open(adresseDePublication(etat), "_blank", "noopener");
    })();
  });

  // ── et on charge, à la première ouverture ────────────────────────

  let charge = false;
  const charger = () => {
    if (charge) return;
    charge = true;
    void (async () => {
      const lus = await rest(r, "lien?select=*&order=ordre,cible_forum_id");
      if (Array.isArray(lus.corps)) liens = lus.corps as Lien[];
      peindreLesCartes();
      await relireLEtat();
    })();
  };

  peindreLEtat();
  peindreLesCartes();
  for (const l of doc.querySelectorAll('[data-wm-carnet-onglet="mes-liens"]')) {
    l.addEventListener("click", charger);
  }
  if (globalThis.location?.hash === "#mes-liens") charger();

  return true;
}
