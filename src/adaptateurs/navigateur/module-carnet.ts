/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-carnet.ts
//
//  COUVERT PAR : outils/carnet.mjs — la page servie à son adresse, la
//  clé demandée puis gardée, et les trois onglets remplis d'un seul
//  appel.
//
//  LE CARNET DE BORD : LA PAGE, LES ONGLETS, LES TROIS VUES.
//
//  Les règles d'affichage sont dans `src/navigateur/carnet.ts`, qui ne
//  connaît pas le DOM et se teste sans navigateur. Ici on pose des
//  éléments, et c'est tout ce qu'on fait.
//
//  ── UN SEUL APPEL, ET IL EST AU CHARGEMENT ──────────────────────────
//
//  « Changer d'onglet ne déclenche aucune requête » (note 371:707).
//  Tout est peint une fois, les onglets ne font que montrer et cacher.
//  C'est aussi ce qui rend le retour arrière du navigateur instantané.
//
//  ── LA CLÉ EST DANS LE NAVIGATEUR DU JOUEUR ─────────────────────────
//
//  Elle prouve l'identité à chaque appel (migration 0019) : c'est un
//  secret porteur, comme un cookie de session. Il est rangé dans le
//  `localStorage` de forumactif.com, sous la clé `wm.carnet.cle`.
//
//  CE QUE ÇA VEUT DIRE, ET QU'IL FAUT DIRE : sur un ordinateur
//  partagé, la personne suivante ouvre le carnet. C'est pour ça que la
//  page porte un bouton « oublier ma clé sur cet ordinateur », et que
//  le staff peut la renouveler — `carnet_nouvelle_cle` invalide
//  l'ancienne, c'est la seule façon de révoquer.
// ════════════════════════════════════════════════════════════════════
import { adresseDuSprite } from "./module-faune.ts";
import { ADRESSE_DES_CARTES } from "./module-carte-a-coller.ts";
import { titreDeLaCarte } from "../../application/publier-les-cartes.ts";
import { adresseDuSujet } from "../../navigateur/tableau-des-rp.ts";
import {
  annonceCourte,
  annonceDite,
  annonceDuCarnet,
  chercheQuelqueChose,
  correspond,
  type CritereDeRecherche,
  niveauLu,
  type OrdreDeTri,
  ORDRES_DE_TRI,
  origineDite,
  placesTriees,
  RECHERCHE_VIDE,
} from "../../navigateur/boites.ts";
import { adresseDuForum } from "../../navigateur/carte.ts";
import {
  type Engagement,
  engagementsDepuis,
  manquera,
  nomDuSujet,
} from "../../navigateur/engagements.ts";
import { FAMILLE_CT, numeroDeCt } from "../../navigateur/ct-du-sac.ts";
import {
  casesVides,
  jaugeDuSac,
  legendeDuSac,
  lignesDeLOnglet,
  marqueDeLaFamille,
  ongletsDuSac,
  ongletVoisin,
  soldeDuSac,
  TOUT,
} from "../../navigateur/sac-de-jeu.ts";
import {
  type FiltreDEtat,
  filtrerLePokedex,
  ligneDesCaptures,
  motDuPalier,
  niveauxDeLaZone,
  pageDuPokedex,
  pagesAMontrer,
  paliersDesTuiles,
  PAR_PAGE,
  phraseDeLEtat,
  resumeDeLaTuile,
  TOUTES,
  tuilesDesPaliers,
  tuilesDuPokedex,
} from "../../navigateur/pokedex-du-carnet.ts";
import { Sprites, type StyleDeSprite } from "../../navigateur/sprites.ts";
import {
  aptesALObjet,
  type CarteDesEvolutions,
  type CheminsDuPokemon,
  conditionEnClair,
  formesEnClair,
  lireLesChemins,
  manqueEnClair,
  objetsATenirPourLEchange,
} from "../../navigateur/evolutions.ts";
import {
  type CatalogueDesFormes,
  compteDeLEspece,
  compteDesFormes,
  lireLesFormesEues,
  motDuSexe,
  ongletsDeLEspece,
  pokedexParEspece,
} from "../../navigateur/pokedex-des-formes.ts";
import {
  type Arene,
  type Carnet,
  type CaseDePokedex,
  CASES_PAR_BOITE,
  chiffre,
  type ClefDOnglet,
  combienDeBoites,
  compteDuPokedex,
  type EspeceDeRhode,
  FAMILLES_DU_SAC,
  jauge,
  nomAffiche,
  type ObjetDuCatalogue,
  ongletDeLAdresse,
  ONGLETS,
  ouLaTrouver,
  PokemonDuCarnet,
  remplissageDesBoites,
  sacRange,
  type SectionDuSac,
} from "../../navigateur/carnet.ts";
import {
  type MesOeufs,
  type Noms,
  pourquoiPasEncore,
  provenanceDeLOeuf,
  titreDeLOeuf,
  trouveLe,
} from "../../navigateur/oeufs.ts";
import { dessinDOeuf } from "./carte-d-oeuf.ts";
import {
  aChange,
  demandeDeRenommage,
  motDuRenommage,
  restant,
  SURNOM_MAXIMUM,
  trop,
} from "../../navigateur/surnom.ts";
import {
  type CapaciteDuPlan,
  cePlacementDonne,
  combienEnAttente,
  lirePlan,
  motDeLOubli,
  motDesEnAttente,
  motDuDeplacement,
  peutOublier,
  planTrie,
  pourquoiPasOublier,
} from "../../navigateur/capacites.ts";

/** Le mot qu'on montre pour chacun des quatre états du plan.
 *
 *  `connue` ET `a_venir` SONT MUETS : la première est déjà dans les
 *  quatre cases juste au-dessus, la seconde se lit dans son niveau.
 *  N'écrire que ce qui appelle une action garde la liste lisible. */
const MOT_DE_L_ETAT: Readonly<Record<string, string>> = {
  en_attente: "attend une place",
  apprenable: "apprenable",
  connue: "",
  a_venir: "",
};

export interface Decor {
  especes: ReadonlyMap<number, string>;
  objets: ObjetDuCatalogue[];
  arenes: Arene[];
  pokedex: EspeceDeRhode[];
  zones: { forumId: number; nom: string; palier: number }[];
  /** Les six natures, telles que `data/groupes.json` les range. */
  groupes: { cle: string; nom: string }[];
  /** `null` quand on ne sait pas d'où viennent les images : on pose
   *  alors les cases vides plutôt que des images cassées. */
  images: string | null;
  /** La racine du dépôt servi — `assets/` et `img/` sont dedans.
   *
   *  ELLE EST DISTINCTE DE `images`, qui pointe sur `assets/`. Les
   *  badges vivent dans `img/badges/`, pas dans `assets/`, et le
   *  carnet leur demandait `assets/badges/` : onze 404 silencieux. */
  depot: string | null;
  /** La carte de couverture des sprites, ou `null` si elle n'a pas pu
   *  être lue. Sans elle, cases vides plutôt qu'images cassées. */
  sprites: Sprites | null;
  /** Le style choisi par le joueur : forum, rétro ou GBA/DS. */
  style: StyleDeSprite;
  /** Qui évolue vers qui, lu dans `data/evolutions.json`. Vide : les
   *  deux blocs d'évolution ne paraissent pas, et le reste du carnet
   *  tient — c'est un agrément, pas une condition. */
  evolutions: CarteDesEvolutions;
  /** Les formes et les sexes de chaque espèce (`data/formes.json`).
   *  Absent : le Pokédex n'a pas de second compte, ni d'onglets. */
  formes?: CatalogueDesFormes;
}

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  nom: K,
  classe?: string,
  texte?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(nom);
  if (classe !== undefined) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/*  UN SPRITE D'ESPÈCE.
 *
 *  IL ÉCRIVAIT `assets/pokemon/<id>.png` À LA MAIN. Ce dossier est
 *  VIDE dans le dépôt — zéro fichier suivi — donc les neuf cent
 *  trente-trois sprites du carnet étaient en 404 : la boîte, le sac,
 *  l'équipe, la pension et le Pokédex, tous muets. Les images
 *  existent, 1 838 dans `assets/sprites-figes/` et trois styles, et
 *  `Sprites` est écrite depuis des semaines pour les trouver. C'est
 *  la même fonction que l'annexe de la carte appelle depuis le 4
 *  novembre ; il fallait l'appeler ici aussi.
 *
 *  Quand l'espèce n'est pas couverte, on rend une case vide : une
 *  silhouette manquante se voit moins qu'une image cassée. */
export function sprite(doc: Document, decor: Decor, id: number, classe: string): HTMLElement {
  const adresse = decor.depot === null
    ? null
    : adresseDuSprite(decor.sprites, decor.depot, id, decor.style);
  if (adresse === null) return el(doc, "span", classe);
  const img = el(doc, "img", classe);
  img.src = adresse;
  img.alt = "";
  //  NEUF CENT TRENTE-TROIS SPRITES SUR LE POKÉDEX : sans `lazy`, le
  //  navigateur les demande tous à l'ouverture de la page.
  img.loading = "lazy";
  return img;
}

/** L'adresse de la vignette d'un objet du sac, ou `null` quand on n'en
 *  connaît aucune.
 *
 *  ── DEUX SOURCES, ET L'ORDRE COMPTE (14 décembre) ─────────────────
 *
 *  « Dans les objets, les fossiles et morceaux de fossile s'affichent
 *  mal. » Relevé dans son sac : dix cases sur quatorze portaient « Ob »
 *  et un numéro, parce que les trente fossiles n'ont pas de vignette
 *  chez PokéAPI — voir `fossiles-du-sac.ts` pour le détail.
 *
 *  1 · L'IMAGE DU DÉPÔT, quand l'objet en déclare une. C'est le cas
 *      des trente fossiles, et d'eux seuls pour l'instant.
 *  2 · LA VIGNETTE POKÉAPI, par le slug, pour tous les autres.
 *
 *  `null` AU LIEU D'UNE ADRESSE DOUTEUSE : l'appelant pose alors les
 *  deux premières lettres du nom. Une image cassée est pire que pas
 *  d'image, et c'est déjà le raisonnement d'`adresseDObjet`.
 *
 *  LE DÉPÔT PEUT MANQUER — page ouverte autrement, script recopié à la
 *  main. On retombe alors sur le slug, ce qui vaut mieux que rien pour
 *  les objets qui en ont un. */
function vignetteDeLObjet(objet: ObjetDuCatalogue, decor: Decor): string | null {
  if (objet.image !== undefined && objet.image !== "" && decor.depot !== null) {
    return `${decor.depot}${objet.image}`;
  }
  return objet.slug === "" ? null : decor.sprites?.adresseDObjet(objet.slug) ?? null;
}

/* ── la barre latérale ────────────────────────────────────────────── */

export function poserLaBarre(
  doc: Document,
  c: Carnet,
  actif: ClefDOnglet,
  decor?: Decor,
): void {
  const d = c.dresseur;
  const nom = doc.querySelector("[data-wm-carnet-nom]");
  if (nom !== null) nom.textContent = d?.pseudo ?? "—";

  //  ── LE SOUS-TITRE PORTE LE GROUPE ───────────────────────────────
  //
  //  « Dans le sous-titre, ajoute le groupe » — 1er décembre, en même
  //  temps que le retrait de l'emblème.
  //
  //  SON NOM, PAS SA CLÉ, et seulement si le décor est là pour le
  //  traduire : `poserLaBarre` est appelée sans décor sur la première
  //  passe, et écrire « serieux » serait pire que ne rien écrire.
  const etat = doc.querySelector("[data-wm-carnet-etat]");
  if (etat !== null) {
    const nomDuGroupe = decor?.groupes.find((g) => g.cle === (d?.groupe ?? ""))?.nom ?? "";
    etat.textContent = d === null ? "" : [
      nomDuGroupe,
      `Palier ${d.palier ?? "—"}`,
      `${chiffre(d.pokedollars)} pokédollars`,
    ].filter((m) => m !== "").join(" · ");
  }

  //  LE PORTRAIT EST POSÉ D'ICI, et pas seulement depuis « Mon jeu » :
  //  la barre est la seule fonction qui repasse à chaque onglet, et
  //  l'avatar doit être là même quand on regarde ses boîtes.
  poserLePortrait(doc, c);

  for (const o of doc.querySelectorAll<HTMLAnchorElement>("[data-wm-carnet-onglet]")) {
    const clef = o.getAttribute("data-wm-carnet-onglet");
    if (clef === actif) o.setAttribute("aria-current", "page");
    else o.removeAttribute("aria-current");
  }
}

/* ── Mon jeu ──────────────────────────────────────────────────────── */

/** « 2026-09-03T… » → « 03/09/2026 ». Pas `toLocaleDateString`, qui
 *  suit la langue du système : une page française ne doit pas dater à
 *  l'américaine chez quelqu'un dont l'ordinateur est en anglais. */
export function jour(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m === null ? iso : `${m[3]}/${m[2]}/${m[1]}`;
}

/*  ── LE PORTRAIT, AUX DEUX ENDROITS À LA FOIS ──────────────────────

    « Dans la barre latérale : l'image doit correspondre à celle de
    l'avatar qu'on met dans Mon Jeu » — 1er décembre. Donc une seule
    fonction, un seul marqueur, et `querySelectorAll` : deux lectures
    du même champ pourraient se contredire, deux marqueurs
    différents finiraient par dériver.

    `typeof === "string"` ET PAS `?? null` : tant que la 0084 n'est pas
    posée, la réponse n'a PAS la clé `avatar`, et elle vaut `undefined`
    et non `null`. Les deux doivent se taire pareil.  */
function poserLePortrait(doc: Document, c: Carnet): void {
  const brut = c.dresseur?.avatar;
  const adresse = typeof brut === "string" ? brut.trim() : "";
  for (const cadre of doc.querySelectorAll("[data-wm-carnet-portrait]")) {
    if (!(cadre instanceof HTMLElement)) continue;
    if (adresse === "") {
      cadre.replaceChildren();
      cadre.hidden = true;
      continue;
    }
    //  DÉJÀ POSÉE, ON N'Y TOUCHE PAS. `poserLaBarre` repasse à chaque
    //  changement d'onglet : refabriquer l'image huit fois relancerait
    //  huit requêtes pour la même adresse.
    const deja = cadre.firstElementChild;
    if (deja instanceof HTMLImageElement && deja.getAttribute("src") === adresse) {
      cadre.hidden = false;
      continue;
    }
    const img = el(doc, "img", "wm-carnet__portrait-image");
    img.src = adresse;
    //  UN `alt` VIDE, ET C'EST LE BON CHOIX : le nom du personnage est
    //  écrit juste à côté, en gros. Le répéter dans l'image le ferait
    //  dire deux fois de suite par un lecteur d'écran.
    img.alt = "";
    img.loading = "lazy";
    cadre.replaceChildren(img);
    cadre.hidden = false;
  }
}

/** Ce que le champ d'avatar demande au serveur. Il rend `true` si
 *  l'écriture a été acceptée.
 *
 *  UNE FONCTION PASSÉE, PAS UN `fetch` ICI : c'est le motif de
 *  `Rangeur` juste en dessous, et la raison est la même — la racine de
 *  composition connaît les accès et le jeton, ce module connaît le
 *  DOM. */
export type GardeurDAvatar = (adresse: string) => Promise<boolean>;

/*  ── LE CHAMP QUI CHANGE L'IMAGE ───────────────────────────────────

    « Dans "Mon jeu", pourquoi je peux pas modifier mon image ? » —
    1er décembre.

    IL NE PARAÎT QUE S'IL PEUT ÉCRIRE. Sans `garder` — un carnet ouvert
    par la clé, par exemple, où l'on n'a pas de jeton — le formulaire
    reste caché : un champ qu'on remplit pour rien est pire qu'un champ
    absent.

    ON POSE CE QUI EST EN BASE, puis on laisse la personne. Pas de
    `input` qui écrit à chaque frappe : une adresse se colle en un
    geste, et enregistrer à la lettre ferait une écriture par
    caractère.  */
function poserLeChampDAvatar(
  doc: Document,
  c: Carnet,
  garder?: GardeurDAvatar,
): void {
  const forme = doc.querySelector<HTMLFormElement>("[data-wm-carnet-avatar-forme]");
  const champ = doc.querySelector<HTMLInputElement>("[data-wm-carnet-avatar-champ]");
  const bouton = doc.querySelector<HTMLButtonElement>("[data-wm-carnet-avatar-garder]");
  const dit = doc.querySelector("[data-wm-carnet-avatar-dit]");
  const crayon = doc.querySelector<HTMLButtonElement>("[data-wm-carnet-avatar-ouvrir]");
  if (
    forme === null || champ === null || bouton === null || dit === null || crayon === null
  ) return;
  //  LE CHAMP NAÎT REPLIÉ (27 décembre) : on change d'image une fois par
  //  mois, on ouvre son Dashboard tous les jours. Le crayon l'ouvre, et
  //  c'est lui qui se cache quand on ne peut rien écrire.
  crayon.hidden = garder === undefined || c.dresseur === null;
  if (garder === undefined || c.dresseur === null) {
    forme.hidden = true;
    return;
  }

  //  DEUX FOIS NE DONNE PAS DEUX ÉCOUTEURS. `poserMonJeu` repasse à
  //  chaque lecture du carnet, et un second `submit` branché écrirait
  //  deux fois à chaque clic.
  if (forme.dataset.wmBranche === "oui") {
    if (doc.activeElement !== champ) champ.value = c.dresseur.avatar ?? "";
    return;
  }
  forme.dataset.wmBranche = "oui";
  champ.value = c.dresseur.avatar ?? "";
  crayon.addEventListener("click", () => {
    forme.hidden = !forme.hidden;
    crayon.setAttribute("aria-expanded", String(!forme.hidden));
    if (!forme.hidden) champ.focus();
  });

  forme.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const adresse = champ.value.trim();
    //  VIDER LE CHAMP RETIRE L'IMAGE, et c'est voulu : c'est le seul
    //  geste par lequel on revient en arrière sans passer par le staff.
    bouton.disabled = true;
    dit.textContent = adresse === "" ? "On retire l'image…" : "On garde l'adresse…";
    void (async () => {
      const fait = await garder(adresse).catch(() => false);
      bouton.disabled = false;
      if (!fait) {
        dit.textContent = "L'adresse n'a pas pu être gardée. Recharge la page et réessaie.";
        return;
      }
      //  ON REPEINT DEPUIS CE QU'ON VIENT D'ÉCRIRE, sans relire le
      //  carnet entier : une seconde lecture pour un champ serait une
      //  requête de plus pour la même information.
      if (c.dresseur !== null) c.dresseur.avatar = adresse === "" ? null : adresse;
      poserLePortrait(doc, c);
      dit.textContent = adresse === ""
        ? "C'est retiré. Ta fiche du répertoire n'a plus d'image."
        : "C'est gardé. L'image est à jour ici, dans la barre et sur ta fiche.";
    })();
  });
}

/*  ── LE LIEN VERS SA TRAINER CARD ──────────────────────────────────

    LE MAÎTRE DU JEU LA POSTE à la validation (23 décembre) : il n'y a
    plus rien à poster d'ici, seulement à y aller.

    LE LIEN EST RÉCRIT PAR LE SCRIPT, et pas seulement dans la page : une
    page HTML du forum se recolle à la main, et l'ancienne menait à un
    éditeur.

    ELLE SE RETROUVE PAR SON TITRE, celui que la relève écrit : l'auteur
    du sujet est le Maître du Jeu, pour toutes les cartes. LES PAGES
    SUIVANTES SONT LUES AUSSI : une carte ne reçoit jamais de réponse,
    donc elle ne remonte jamais.

    SANS RÉPONSE, LE LIEN MÈNE À LA SECTION : elle y est, ou elle va y
    arriver.  */
const PAGES_DE_CARTES_AU_PLUS = 10;

export async function reglerLeLienDeLaCarte(
  doc: Document,
  pseudo: string | null,
  sujets: (chemin: string) => Promise<Document | null>,
): Promise<boolean> {
  const lien = doc.querySelector<HTMLAnchorElement>("[data-wm-carnet-poster-carte]");
  if (lien === null) return false;
  lien.textContent = "Ma Trainer Card";
  lien.setAttribute("href", ADRESSE_DES_CARTES);
  const dit = lien.parentElement?.querySelector(".wm-carnet__bloc-dit") ?? null;
  if (dit !== null) {
    dit.textContent = "Le Maître du Jeu la crée quand ton personnage est validé. " +
      "Elle se remplit toute seule, tu n'as rien à poster.";
  }
  if (pseudo === null || pseudo.trim() === "") return false;
  const voulu = titreDeLaCarte(pseudo.trim());
  const pages = [ADRESSE_DES_CARTES];
  for (let i = 0; i < pages.length && i < PAGES_DE_CARTES_AU_PLUS; i += 1) {
    const page = await sujets(pages[i]).catch(() => null);
    if (page === null) return false;
    for (const a of page.querySelectorAll<HTMLAnchorElement>("a.topictitle")) {
      if ((a.textContent ?? "").replace(/\s+/g, " ").trim() !== voulu) continue;
      lien.setAttribute("href", (a.getAttribute("href") ?? "").replace(/[?#].*$/, ""));
      return true;
    }
    for (const a of page.querySelectorAll<HTMLAnchorElement>('a[href*="/f45p"]')) {
      const suite = (a.getAttribute("href") ?? "").replace(/[?#].*$/, "");
      if (/^\/f45p\d+-/.test(suite) && !pages.includes(suite)) pages.push(suite);
    }
  }
  return false;
}

export function poserMonJeu(
  doc: Document,
  c: Carnet,
  decor: Decor,
  garderLAvatar?: GardeurDAvatar,
): void {
  const d = c.dresseur;
  const nom = doc.querySelector("[data-wm-carnet-jeu-nom]");
  if (nom !== null) nom.textContent = d?.pseudo ?? "—";

  //  LE GROUPE PAR SON NOM, PAS PAR SA CLÉ. `d.groupe` vaut
  //  « serieux » ; `decor.groupes` donne « Les sérieux ». C'est la même
  //  paire que le répertoire a failli confondre le 30 novembre : la
  //  clé sert aux couleurs, le nom s'affiche.
  const groupe = doc.querySelector("[data-wm-carnet-jeu-groupe]");
  if (groupe instanceof HTMLElement) {
    const connu = decor.groupes.find((g) => g.cle === (d?.groupe ?? "")) ?? null;
    groupe.textContent = connu?.nom ?? "";
    groupe.hidden = connu === null;
  }

  const argent = doc.querySelector("[data-wm-carnet-argent]");
  if (argent !== null) argent.textContent = d === null ? "—" : chiffre(d.pokedollars);

  const palier = doc.querySelector("[data-wm-carnet-palier]");
  if (palier !== null) {
    palier.textContent = d?.palier === null || d === null ? "—" : String(d.palier);
  }

  poserLePortrait(doc, c);
  poserLeChampDAvatar(doc, c, garderLAvatar);
}

/* ── Mon sac ──────────────────────────────────────────────────────── */

/*  ── LE SAC COMME DANS LES JEUX ──────────────────────────────────────

    « Et tu pourrais mieux afficher le sac ? Un peu comme dans les jeux
    vidéos, des carrés avec des items et leur nombre en bas à droite de
    chaque item. A droite, les infos de l'objet, une petite description,
    son image en plus grand. Si c'est une CT, permettre de l'apprendre à
    l'un de nos pokémons : lequel, pour remplacer quelle attaque ? »
    — 3 décembre.

    DEUX COLONNES, LES MÊMES QUE LE POKÉDEX : la grille à gauche, ce
    qu'on a choisi à droite. Même forme parce que même geste — on
    parcourt, on clique, on lit.

    ── LA CT S'APPREND D'ICI, ET C'EST LA SEULE ────────────────────────

    « Rien ne se clique ici », disait cette page depuis le 2 novembre, et
    la règle reste vraie pour tout le reste : une Potion se sort EN RP,
    dans le message où on s'en sert, et c'est la relève qui la retire.

    LA CT EST DIFFÉRENTE DEPUIS LA 0090 : elle ne se « sort » pas dans
    une scène, elle change une case d'attaque. Le geste existait déjà
    dans « Mes boîtes », côté Pokémon. Ici il part de l'objet, ce qui est
    l'autre moitié de la même question : « j'ai cette CT, qui peut
    l'apprendre ? »

    AUCUNE DONNÉE NOUVELLE : `ctPossibles` est posé par la 0091 sur
    chaque Pokémon, et il croise déjà le sac. On le relit à l'envers.
*/

/** Ce que la fiche d'un objet sait faire. Absente = le sac s'affiche
 *  en lecture seule, ce qui reste utile. */
export type ActionsDuSac = ActionsDAttaque;

const SUPER_BONBON = "rare-candy";

export function poserMonSac(
  doc: Document,
  c: Carnet,
  decor: Decor,
  attaques?: ActionsDuSac,
  /** Ce que les sujets ouverts engagent (0146). Absent = le sac se lit
   *  comme avant, sans rien dire de plus. */
  engagements?: ReadonlyMap<number, Engagement>,
): void {
  const hote = doc.querySelector("[data-wm-carnet-sac]");
  const fiche = doc.querySelector("[data-wm-carnet-sac-fiche]");
  if (hote === null || !(fiche instanceof HTMLElement)) return;
  const sections = sacRange(c.sac, decor.objets);

  const dit = doc.querySelector("[data-wm-carnet-sac-dit]");
  if (dit !== null) {
    const objets = sections.reduce((n, s) => n + s.lignes.length, 0);
    dit.textContent = objets === 0
      ? "Ton sac est vide. Il se remplit en jouant : fouilles, boutique, récompenses."
      : `${objets} objet${objets > 1 ? "s" : ""}, ${sections.length} poche${
        sections.length > 1 ? "s" : ""
      }. Pas de limite de place.`;
  }

  //  LES OBJETS QUI FONT ÉVOLUER QUELQU'UN, tous confondus : c'est ce
  //  qui distingue « cet objet ne sert à personne CHEZ MOI » de « cet
  //  objet ne fait évoluer personne du tout ». Sans cette carte, une
  //  Potion recevrait la phrase « aucun de tes pokémon ne peut s'en
  //  servir », ce qui est vrai et absurde.
  const pierres = new Set<number>();
  for (const formes of decor.evolutions.values()) {
    for (const f of formes) {
      if (f.par === "objet" && typeof f.objetId === "number") pierres.add(f.objetId);
    }
  }

  //  L'ONGLET ET L'OBJET CHOISIS SURVIVENT À UN REPEINT : apprendre une
  //  CT relit le carnet et repose le sac, et revenir à « Tout » sur le
  //  premier objet ferait perdre sa place au joueur au milieu du geste.
  //  Ils vivent sur l'hôte, pas dans une variable de module : deux
  //  carnets dans la même page (le harnais en monte) ne se mélangent pas.
  const onglets = ongletsDuSac(sections);
  const ongletVoulu = hote instanceof HTMLElement ? hote.dataset.wmOnglet ?? TOUT : TOUT;
  let onglet = onglets.some((o) => o.cle === ongletVoulu && (o.n > 0 || o.cle === TOUT))
    ? ongletVoulu
    : TOUT;
  const choisiAvant = hote instanceof HTMLElement ? Number(hote.dataset.wmChoisi) : NaN;
  let choisi: number | null = Number.isInteger(choisiAvant) ? choisiAvant : null;
  let dernierMot = "";

  const relireEtRepeindre = async (): Promise<void> => {
    const neuf = attaques === undefined ? null : await attaques.relire();
    if (neuf === null) {
      peindreLaFiche();
      return;
    }
    //  ON REMPLACE LE CARNET EN PLACE : le sac, les CT possibles et
    //  les quatre cases ont tous bougé d'un coup, et les recoller à la
    //  main ici serait réécrire la base de tête.
    c.sac = neuf.sac;
    c.pokemon = neuf.pokemon;
    c.engagements = neuf.engagements;
    poserMonSac(doc, c, decor, attaques, engagementsDepuis(neuf.engagements) ?? undefined);
  };

  /** Les Pokémon qui peuvent apprendre CETTE CT, l'équipe et les boîtes
   *  confondues.
   *
   *  `ctPossibles` EST DÉJÀ LE CROISEMENT (0091) : ce que l'espèce sait
   *  apprendre, moins ce qu'elle connaît déjà, et seulement pour les CT
   *  du sac. On le relit à l'envers, de la CT vers les Pokémon. */
  const quiPeutApprendre = (numero: number): PokemonDuCarnet[] =>
    c.pokemon.filter((p) =>
      !p.enPension && (p.ctPossibles ?? []).some((m) => m.numero === numero)
    );

  const peindreLaFiche = (): void => {
    const ligne = choisi === null
      ? undefined
      : sections.flatMap((s) => s.lignes).find((l) => l.objet.id === choisi);
    if (ligne === undefined) {
      fiche.hidden = true;
      fiche.textContent = "";
      return;
    }
    const { objet, quantite } = ligne;
    fiche.hidden = false;
    const dedans: Node[] = [];

    //  L'IMAGE EN GRAND, dans son cadre, comme la fiche du Pokédex.
    const cadre = el(doc, "p", "wm-carnet__sac-cadre");
    const adresse = vignetteDeLObjet(objet, decor);
    if (adresse !== null) {
      const img = el(doc, "img", "wm-carnet__sac-grande");
      img.src = adresse;
      img.alt = "";
      cadre.append(img);
    }
    dedans.push(cadre);

    const poche = FAMILLES_DU_SAC.find((f) => f.famille === objet.famille);
    dedans.push(
      el(doc, "p", "wm-carnet__sac-poche", poche?.titre ?? "Pas encore au catalogue"),
      el(doc, "p", "wm-carnet__sac-nom", objet.nom),
      el(doc, "p", "wm-carnet__sac-combien", `Tu en as ${quantite}.`),
    );
    //  LA JAUGE : ce qui est engagé, ce qui reste libre (piste F du
    //  canvas « Mon sac », 23 décembre). Elle est là même quand rien
    //  n'est engagé — une barre toute verte dit « tout est libre » mieux
    //  qu'une barre absente.
    //
    //  OÙ IL EST ENGAGÉ (23 décembre). « Comment va-t-on gérer le sac à
    //  travers les divers sujets ouverts ? » : rien n'est réservé, la
    //  première clôture consomme — et la fiche le dit, sujet par sujet,
    //  avant qu'un refus de clôture ne l'apprenne au joueur.
    const engage = engagements?.get(objet.id);
    const j = jaugeDuSac(quantite, engage);
    const barre = el(doc, "p", "wm-carnet__sac-jauge");
    barre.setAttribute("aria-hidden", "true");
    const pris = el(doc, "span", "wm-carnet__sac-jauge-engage");
    pris.style.width = `${Math.round(j.part * 100)}%`;
    barre.append(pris);
    dedans.push(
      barre,
      el(
        doc,
        "p",
        j.manque > 0 ? "wm-carnet__sac-dit wm-carnet__sac-dit--manque" : "wm-carnet__sac-dit",
        j.texte + ".",
      ),
    );
    if (engage !== undefined) {
      if (j.manque > 0) {
        dedans.push(el(
          doc,
          "p",
          "wm-carnet__sac-dit",
          "La première clôture prendra ce qu'il y a, les suivantes attendront un rachat.",
        ));
      }
      dedans.push(el(doc, "p", "wm-carnet__sac-titre", "Engagé dans"));
      const ou = el(doc, "ul", "wm-carnet__sac-engage");
      for (const sj of engage.sujets) {
        const li = el(doc, "li");
        const a = el(doc, "a", "", nomDuSujet(sj)) as HTMLAnchorElement;
        a.href = adresseDuSujet(sj.sujetId);
        li.append(
          a,
          doc.createTextNode(" "),
          el(doc, "span", "wm-carnet__sac-engage-n", `×${sj.quantite}`),
        );
        ou.append(li);
      }
      dedans.push(ou);
    }
    if (objet.aQuoiCaSert !== undefined && objet.aQuoiCaSert !== "") {
      dedans.push(el(doc, "p", "wm-carnet__sac-dit", objet.aQuoiCaSert));
    }

    const numero = objet.famille === FAMILLE_CT ? numeroDeCt(objet.id) : null;
    if (numero !== null) dedans.push(...blocDeLaCt(numero));
    else if (objet.slug === SUPER_BONBON) dedans.push(...blocDuBonbon());
    else if (pierres.has(objet.id)) dedans.push(...blocDeLaPierre(objet.id));

    if (dernierMot !== "") {
      dedans.push(el(doc, "p", "wm-carnet__sac-dit wm-carnet__sac-dit--fort", dernierMot));
    }
    fiche.replaceChildren(...dedans);
  };

  /** Apprendre la CT : à qui, et à la place de quoi.
   *
   *  DEUX TEMPS, PARCE QUE LA BASE EN A DEUX. `utiliser_une_ct` pose la
   *  capacité quand une case est libre, et rend `A_CHOISIR` quand les
   *  quatre sont prises : la 0087 refuse d'oublier à la place du joueur.
   *  L'écran montre alors les quatre, avec le nom de ce qu'on perd écrit
   *  sur le bouton. */
  const blocDeLaCt = (numero: number): Node[] => {
    const sortie: Node[] = [];
    const aptes = quiPeutApprendre(numero);

    //  UNE CT QUI ATTEND UNE PLACE passe avant le reste : c'est le
    //  geste en cours, et le laisser sous la liste des Pokémon ferait
    //  recommencer depuis le début.
    for (const p of c.pokemon) {
      for (const a of p.enAttente ?? []) {
        if (a.niveau !== 1) continue;
        sortie.push(
          el(
            doc,
            "p",
            "wm-carnet__sac-titre",
            `${a.nom} attend une place chez ${nomAffiche(p, decor.especes)}`,
          ),
        );
        const choix = el(doc, "div", "wm-carnet__sac-choix");
        for (let i = 1; i <= 4; i++) {
          const prise = (p.capacites ?? []).find((x) => x.position === i);
          const b = el(
            doc,
            "button",
            "wm-carnet__bouton",
            prise === undefined ? `Case ${i}` : `Oublier ${prise.nom}`,
          );
          b.type = "button";
          if (attaques === undefined) b.disabled = true;
          b.addEventListener("click", () => {
            void (async () => {
              if (attaques === undefined) return;
              b.disabled = true;
              const fait = await attaques.apprendre(p.id, a.id, i);
              dernierMot = fait
                ? `${a.nom} est en case ${i}.`
                : `${a.nom} n'a pas pu être posée. Recharge la page.`;
              await relireEtRepeindre();
            })();
          });
          choix.append(b);
        }
        sortie.push(choix);
      }
    }

    sortie.push(el(doc, "p", "wm-carnet__sac-titre", "Qui peut l'apprendre"));
    if (aptes.length === 0) {
      //  « PERSONNE » EST UNE RÉPONSE, et elle évite d'ouvrir l'annexe
      //  pour comprendre pourquoi il ne se passe rien.
      sortie.push(el(
        doc,
        "p",
        "wm-carnet__sac-dit",
        "Aucun de tes Pokémon ne sait l'apprendre — ou ils la connaissent déjà.",
      ));
      return sortie;
    }
    const liste = el(doc, "div", "wm-carnet__sac-choix");
    for (const p of aptes) {
      const b = el(doc, "button", "wm-carnet__bouton", nomAffiche(p, decor.especes));
      b.type = "button";
      if (attaques === undefined) b.disabled = true;
      b.addEventListener("click", () => {
        void (async () => {
          if (attaques === undefined) return;
          b.disabled = true;
          const r = await attaques.utiliserUneCt(p.id, numero);
          dernierMot = r === null
            ? "La CT n'a pas pu être utilisée. Recharge la page."
            : r.apprise
            ? `${r.capacite ?? "La capacité"} est apprise par ${nomAffiche(p, decor.especes)}.`
            : r.raison === "A_CHOISIR"
            ? `Ses quatre cases sont prises : choisis celle qu'il oublie.`
            : `Refusée (${r.raison ?? "sans raison dite"}).`;
          await relireEtRepeindre();
        })();
      });
      liste.append(b);
    }
    sortie.push(liste);
    //  LA CT SE CONSOMME, et le dire AVANT le clic vaut mieux que de le
    //  découvrir après : c'est entre mille et cent mille pokédollars.
    sortie.push(el(doc, "p", "wm-carnet__sac-dit", "Une CT se consomme en l'utilisant."));
    return sortie;
  };

  /*  « Les pokémons que l'on peut évoluer par pierre, ça affiche dans
      le sac, quand on veut l'utiliser, quels pokémons sont aptes. »
      — 3 décembre.

      C'EST LA PIERRE QUI DÉCIDE, PAS LE NIVEAU : une Pierre Feu
      transforme un Goupix de niveau 5 comme un de niveau 60. La réponse
      n'a donc de sens que l'objet en main — c'est pour ça qu'elle est
      ici et pas dans le Dashboard.

      ET IL N'Y A RIEN À CLIQUER : l'évolution se demande dans un sujet,
      par le bloc d'action, et c'est la relève qui la fait. Un bouton ici
      laisserait croire que le carnet décide. */
  /*  ── LE SUPER BONBON (26 décembre) ───────────────────────────────

      « Vous lui donnez des super bonbons : ils font gagner 1 niveau par
      super bonbon. » Un clic, un bonbon, un niveau — la base compte, et
      refuse pendant un combat.  */
  const blocDuBonbon = (): Node[] => {
    const liste = el(doc, "div", "wm-carnet__sac-choix");
    for (const p of c.pokemon) {
      if (p.niveau >= 100) continue;
      const b = el(
        doc,
        "button",
        "wm-carnet__bouton",
        `${nomAffiche(p, decor.especes)} (niv. ${p.niveau})`,
      );
      b.type = "button";
      if (attaques?.donnerUnBonbon === undefined) b.disabled = true;
      b.addEventListener("click", () => {
        void (async () => {
          if (attaques?.donnerUnBonbon === undefined) return;
          b.disabled = true;
          const r = await attaques.donnerUnBonbon(p.id);
          const nom = nomAffiche(p, decor.especes);
          dernierMot = r?.fait === true
            ? `${nom} passe au niveau ${r.niveau} !`
            : r?.raison === "EN_COMBAT"
            ? `${nom} se bat en ce moment. Attends la fin du combat.`
            : r?.raison === "PAS_DE_BONBON"
            ? "Il ne te reste plus de Super Bonbon."
            : "Le Super Bonbon n'a pas pu être donné. Recharge la page.";
          await relireEtRepeindre();
        })();
      });
      liste.append(b);
    }
    return [
      el(doc, "p", "wm-carnet__sac-titre", "À qui le donner"),
      liste,
      el(doc, "p", "wm-carnet__sac-dit", "Un Super Bonbon fait gagner un niveau."),
    ];
  };

  const blocDeLaPierre = (objetId: number): Node[] => {
    const aptes = aptesALObjet(objetId, c.pokemon, decor.evolutions);
    const sortie: Node[] = [el(doc, "p", "wm-carnet__sac-titre", "Qui peut s'en servir")];
    if (aptes.length === 0) {
      sortie.push(el(
        doc,
        "p",
        "wm-carnet__sac-dit",
        "Aucun de tes Pokémon ne peut s'en servir.",
      ));
      return sortie;
    }
    const liste = el(doc, "ul", "wm-carnet__sac-aptes");
    const dit = el(doc, "p", "wm-carnet__sac-dit", "");
    dit.setAttribute("aria-live", "polite");
    for (const a of aptes) {
      const li = el(doc, "li");
      li.append(
        sprite(doc, decor, a.bete.especeId, "wm-carnet__sac-apte-sprite"),
        el(doc, "span", "wm-carnet__sac-apte-nom", nomAffiche(a.bete, decor.especes)),
        el(doc, "span", "wm-carnet__sac-apte-vers", `→ ${formesEnClair(a.formes)}`),
      );
      //  LA PIERRE S'UTILISE D'ICI (0189), une forme par bouton : Évoli
      //  n'a qu'une forme par pierre, mais Pikachu en a deux (Raichu et
      //  celui d'Alola) — le choix reste au joueur.
      if (attaques?.evoluer !== undefined) {
        for (const f of a.formes) {
          const b = el(doc, "button", "wm-carnet__bouton", `En ${f.nom}`);
          b.type = "button";
          b.setAttribute("data-wm-sac-evoluer", String(f.vers));
          b.setAttribute(
            "aria-label",
            `Faire évoluer ${nomAffiche(a.bete, decor.especes)} en ${f.nom}`,
          );
          b.addEventListener("click", () => {
            b.disabled = true;
            void (async () => {
              const avant = nomAffiche(a.bete, decor.especes);
              const r = await attaques.evoluer!(a.bete.id, f.vers);
              dernierMot = r === null
                ? "L'évolution n'a pas pu se faire. Recharge la page."
                : r.evolue
                ? `${avant} évolue en ${r.nom ?? f.nom} !`
                : manqueEnClair(r.raison ?? "");
              await relireEtRepeindre();
            })();
          });
          li.append(b);
        }
      }
      liste.append(li);
    }
    sortie.push(liste);
    dit.textContent = attaques?.evoluer !== undefined
      ? "La pierre est consommée, et il garde son niveau, ses attaques et son surnom."
      : "L'évolution se fait dans Mes boîtes, sur sa fiche.";
    sortie.push(dit);
    return sortie;
  };

  /*  ── LA GRILLE DE JEU (piste F, 23 décembre) ────────────────────

      Les poches en onglets au-dessus, l'argent à droite ; une grille de
      cases toutes pareilles, chacune avec son nom, sa quantité en haut à
      droite et la marque de sa poche en haut à gauche ; les cases vides
      dessinées jusqu'au bout de la ligne ; la légende dessous. La fiche
      garde sa place à droite : choisir un objet ne déplace plus rien.

      LA BARRE ET LE PIED ENCADRENT LA GRILLE ET LA FICHE. Ils sont posés
      autour de `.wm-carnet__sac` par le script, une fois, pour que la
      page HTML du forum n'ait pas à être recollée. */
  const cadre = hote.closest(".wm-carnet__sac");
  const barre = cadre === null ? null : avant(cadre, "wm-carnet__sac-barre", "div");
  const pied = cadre === null ? null : apres(cadre, "wm-carnet__sac-pied", "div");

  const peindreLaBarre = (): void => {
    if (barre === null) return;
    const liste = el(doc, "div", "wm-carnet__sac-onglets");
    liste.setAttribute("role", "tablist");
    liste.setAttribute("aria-label", "Les poches du sac");
    for (const o of onglets) {
      const b = el(doc, "button", "wm-carnet__sac-onglet", o.mot);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", o.cle === onglet ? "true" : "false");
      b.dataset.wmPoche = o.cle;
      b.append(el(doc, "small", "wm-carnet__sac-onglet-n", String(o.n)));
      //  UNE POCHE VIDE SE VOIT, ET NE S'OUVRE PAS : il n'y a rien à
      //  montrer dedans, et la grille vide se lirait comme une panne.
      if (o.n === 0 && o.cle !== TOUT) b.disabled = true;
      b.addEventListener("click", () => changerDOnglet(o.cle));
      liste.append(b);
    }
    const fleche = (sens: 1 | -1, mot: string, signe: string): HTMLElement => {
      const f = el(doc, "button", "wm-carnet__sac-fleche", signe);
      f.type = "button";
      f.setAttribute("aria-label", mot);
      f.addEventListener("click", () => changerDOnglet(ongletVoisin(onglets, onglet, sens)));
      return f;
    };
    const total = onglets.find((o) => o.cle === TOUT)?.n ?? 0;
    barre.replaceChildren(
      fleche(-1, "Poche précédente", "‹"),
      liste,
      fleche(1, "Poche suivante", "›"),
      el(doc, "p", "wm-carnet__sac-solde", soldeDuSac(c.dresseur?.pokedollars ?? 0, total)),
    );
  };

  const changerDOnglet = (cle: string): void => {
    onglet = cle;
    if (hote instanceof HTMLElement) hote.dataset.wmOnglet = cle;
    const montrees = lignesDeLOnglet(sections, onglet);
    if (!montrees.some((l) => l.objet.id === choisi)) choisir(montrees[0]?.objet.id ?? null);
    peindreLaBarre();
    peindreLaGrille();
    peindreLaFiche();
  };

  const choisir = (id: number | null): void => {
    choisi = id;
    dernierMot = "";
    if (hote instanceof HTMLElement) {
      if (id === null) delete hote.dataset.wmChoisi;
      else hote.dataset.wmChoisi = String(id);
    }
  };

  let colonnes = 0;
  const grille = el(doc, "ul", "wm-carnet__cases");

  /** Les cases vides au bout de la grille. Leur nombre dépend du
   *  nombre de colonnes, qui dépend de la largeur : on le relit à
   *  chaque changement de taille, et sur un onglet caché (largeur
   *  nulle) on part de cinq, la largeur du carnet sur un ordinateur. */
  const remplir = (): void => {
    const lues = getComputedStyle(grille).gridTemplateColumns.split(" ")
      .filter((x) => x !== "" && x !== "none").length;
    const n = lues > 0 ? lues : 5;
    if (n === colonnes && grille.querySelector(".wm-carnet__case-vide") !== null) return;
    colonnes = n;
    for (const v of [...grille.querySelectorAll(".wm-carnet__case-vide")]) v.remove();
    const pleines = grille.querySelectorAll("li:not(.wm-carnet__case-vide)").length;
    for (let i = 0; i < casesVides(pleines, n); i += 1) {
      const li = el(doc, "li", "wm-carnet__case-vide");
      li.setAttribute("aria-hidden", "true");
      grille.append(li);
    }
  };

  const peindreLaGrille = (): void => {
    const montrees = lignesDeLOnglet(sections, onglet);
    grille.replaceChildren(...montrees.map(({ objet, quantite }) => {
      const li = el(doc, "li");
      const b = el(doc, "button", "wm-carnet__case-objet");
      b.type = "button";
      b.setAttribute("aria-pressed", choisi === objet.id ? "true" : "false");
      //  LE NOM ET LA QUANTITÉ DANS L'ÉTIQUETTE : le nom est écrit sur
      //  la case, mais l'étiquette lit les deux d'un trait, et dit ce
      //  qui manquera — une marque ne se voit pas au lecteur d'écran.
      const e = engagements?.get(objet.id);
      const manque = e === undefined ? 0 : manquera(e);
      b.setAttribute(
        "aria-label",
        manque > 0
          ? `${objet.nom}, ${quantite} en stock, il en manquera ${manque} pour tes sujets ouverts`
          : e !== undefined
          ? `${objet.nom}, ${quantite} en stock, dont ${e.engage} engagé${
            e.engage > 1 ? "s" : ""
          } dans tes sujets ouverts`
          : `${objet.nom}, ${quantite} en stock`,
      );
      if (manque > 0) b.classList.add("wm-carnet__case-objet--manque");
      const marque = marqueDeLaFamille(objet.famille);
      b.append(
        el(doc, "span", `wm-carnet__case-marque wm-carnet__case-marque--${marque.forme}`),
      );
      if (e !== undefined) {
        b.append(el(
          doc,
          "span",
          manque > 0
            ? "wm-carnet__case-engage wm-carnet__case-engage--manque"
            : "wm-carnet__case-engage",
        ));
      }
      const image = el(doc, "span", "wm-carnet__case-image");
      const adresse = vignetteDeLObjet(objet, decor);
      if (adresse !== null) {
        const img = el(doc, "img");
        img.src = adresse;
        img.alt = "";
        img.loading = "lazy";
        image.append(img);
      } else {
        //  SANS VIGNETTE, LES PREMIÈRES LETTRES : une case vide ne se
        //  distingue pas de la case d'à côté.
        image.append(el(doc, "span", "wm-carnet__case-faute", objet.nom.slice(0, 2)));
      }
      b.append(
        image,
        el(doc, "span", "wm-carnet__case-nom", objet.nom),
        el(doc, "span", "wm-carnet__case-combien", String(quantite)),
      );
      b.addEventListener("click", () => {
        choisir(objet.id);
        for (const autre of grille.querySelectorAll("[aria-pressed='true']")) {
          autre.setAttribute("aria-pressed", "false");
        }
        b.setAttribute("aria-pressed", "true");
        peindreLaFiche();
      });
      li.append(b);
      return li;
    }));
    colonnes = 0;
    remplir();
    peindreLePied(montrees);
  };

  const peindreLePied = (montrees: SectionDuSac["lignes"]): void => {
    if (pied === null) return;
    const legende = el(doc, "ul", "wm-carnet__sac-legende");
    legende.setAttribute("aria-label", "Légende des marques");
    for (const m of legendeDuSac(montrees)) {
      const li = el(doc, "li");
      li.append(
        el(doc, "span", `wm-carnet__case-marque wm-carnet__case-marque--${m.forme}`),
        doc.createTextNode(m.mot),
      );
      legende.append(li);
    }
    if (engagements !== undefined && montrees.some((l) => engagements.has(l.objet.id))) {
      const li = el(doc, "li");
      li.append(el(doc, "span", "wm-carnet__case-engage"), doc.createTextNode("engagé"));
      legende.append(li);
    }
    pied.replaceChildren(
      el(
        doc,
        "p",
        "wm-carnet__sac-consigne",
        montrees.length === 0
          ? "Rien dans cette poche."
          : "Clique une case pour voir sa fiche.",
      ),
      legende,
    );
  };

  //  UN OBJET EST TOUJOURS CHOISI quand le sac n'est pas vide : la fiche
  //  a sa colonne, et une colonne vide à côté d'une grille pleine se lit
  //  comme une panne. On garde le choix d'avant s'il est encore là.
  const visibles = lignesDeLOnglet(sections, onglet);
  if (!visibles.some((l) => l.objet.id === choisi)) choisir(visibles[0]?.objet.id ?? null);

  hote.replaceChildren(grille);
  peindreLaBarre();
  peindreLaGrille();
  peindreLaFiche();

  //  LA LARGEUR CHANGE — fenêtre, barre repliée, onglet qu'on ouvre —
  //  et le nombre de colonnes avec elle.
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => remplir()).observe(grille);
  }
}

/** L'élément de classe `classe` juste avant `ici`, créé s'il manque.
 *  Le sac le pose une fois et le repeint ensuite. */
function avant(ici: Element, classe: string, balise: string): HTMLElement {
  const deja = ici.previousElementSibling;
  if (deja instanceof HTMLElement && deja.classList.contains(classe)) return deja;
  const neuf = ici.ownerDocument.createElement(balise);
  neuf.className = classe;
  ici.before(neuf);
  return neuf;
}

/** Même chose, juste après. */
function apres(ici: Element, classe: string, balise: string): HTMLElement {
  const deja = ici.nextElementSibling;
  if (deja instanceof HTMLElement && deja.classList.contains(classe)) return deja;
  const neuf = ici.ownerDocument.createElement(balise);
  neuf.className = classe;
  ici.after(neuf);
  return neuf;
}

/* ── Mon Pokédex ──────────────────────────────────────────────────── */

/** Les formes eues, quand le carnet les a lues (0200). */
type FormesEues = ReadonlyMap<string, string | null>;

function poserLaFiche(
  doc: Document,
  k: CaseDePokedex,
  decor: Decor,
  eues: FormesEues | null = null,
): void {
  const fiche = doc.querySelector("[data-wm-carnet-fiche]");
  if (!(fiche instanceof HTMLElement)) return;
  fiche.hidden = false;
  const zone = decor.zones.find((z) => z.forumId === k.espece.zone);

  const inconnue = k.etat === "inconnu";

  //  ── UNE ESPÈCE JAMAIS CROISÉE NE DIT QUE SON NUMÉRO ──────────────
  //
  //  « Tant que je n'ai pas rencontré le pokémon, je n'ai que son
  //  numéro et aucune autre info, pas même son nom et son image reste
  //  en silhouette. » — 3 décembre.
  //
  //  LA FICHE DISAIT TOUT. La grille cachait bien le nom sous une
  //  ombre, et le clic l'écrivait en gros juste à côté, avec ses
  //  types. Les deux écrans ne tenaient pas la même règle, et c'est
  //  celui qui en dit le plus qui gagne toujours.
  const titre = el(doc, "p", "wm-carnet__fiche-no", `N° ${k.espece.no} · Rhode`);

  const dl = el(doc, "dl", "wm-carnet__fiche-dl");
  const ligne = (mot: string, valeur: string) => {
    dl.append(el(doc, "dt", "", mot), el(doc, "dd", "", valeur));
  };
  if (inconnue) {
    //  « Soit tu fais une phrase normale. Soit tu mets : croisée : pas
    //  encore. » — 3 décembre. C'était « Pas encore | croisée », qui
    //  coupait la phrase entre les deux colonnes et ne se lisait dans
    //  aucun sens.
    ligne("Croisée", "pas encore");
    //  « si on peut indiquer la zone dans laquelle le trouver, ce serait
    //  super » — 29 décembre. La zone dit où chercher sans dire quoi :
    //  le nom et l'image restent cachés.
    ligne(
      "Où",
      k.espece.zone === null ? ouLaTrouver(k.espece) : zone?.nom ?? `zone ${k.espece.zone}`,
    );
  } else {
    ligne("Attrapés", ligneDesCaptures(k));
    //  UNE ESPÈCE SANS ZONE NE DIT PAS « zone null ». Soixante-seize
    //  d'entre elles ne vivent nulle part : fossiles, leurs évolutions,
    //  et les formes régionales depuis le 6 novembre. Elles disent par
    //  où on les obtient, et taisent les niveaux et le moment — il n'y
    //  a rien de vrai à en dire.
    if (k.espece.zone === null) {
      ligne("Où", ouLaTrouver(k.espece));
    } else {
      ligne("Où", zone?.nom ?? `zone ${k.espece.zone}`);
      ligne("Niveaux", `${k.espece.min} à ${k.espece.max}`);
      //  ── « QUAND » DEVIENT « RENCONTRE » ───────────────────────────
      //
      //  « "Quand". ça ne sert à rien du coup ? » — 3 décembre.
      //
      //  SI, ET BEAUCOUP : la relève choisit la table de rencontre
      //  avec l'heure LOCALE du joueur (`conditionDeLaZone`, migration
      //  0009). Une espèce de nuit ne sort pas à midi. Ce qui ne
      //  servait à rien, c'était le mot : « Quand : de nuit » se lit
      //  comme une note d'ambiance.
      ligne(
        "Rencontre",
        k.espece.quand === "les deux"
          ? "de jour comme de nuit"
          : `seulement de ${k.espece.quand}`,
      );
    }
    if (k.croiseLe !== null) ligne("Première fois", jour(k.croiseLe));
  }

  const enfants: Node[] = [
    cadreDuPokedex(doc, decor, k),
    titre,
  ];
  if (!inconnue) {
    enfants.push(el(doc, "p", "wm-carnet__fiche-nom", k.espece.nom));
    enfants.push(
      el(doc, "p", `wm-carnet__fiche-etat wm-carnet__fiche-etat--${k.etat}`, phraseDeLEtat(k)),
    );
    const types = el(doc, "div", "wm-carnet__fiche-types");
    for (const t of k.espece.types) {
      const p = el(
        doc,
        "span",
        `wm-type wm-type--${t}`,
        t.charAt(0).toUpperCase() + t.slice(1),
      );
      p.setAttribute("data-wm-type", t);
      types.append(p);
    }
    enfants.push(types);
    const formes = blocDesFormes(doc, k, decor, eues);
    if (formes !== null) enfants.push(formes);
  }
  enfants.push(dl);

  //  ── OÙ LE TROUVER, ET PAS « LE VOIR SUR LA CARTE » ───────────────
  //
  //  « "le voir sur la carte" ça mène à nulle part de concret. à quoi
  //  sert vraiment ce bouton ? » — 3 décembre. À rien : il menait à
  //  l'annexe de la région avec un `#zone-9` au bout, et cette page
  //  n'a aucune ancre de ce nom. On atterrissait en haut d'un mur de
  //  texte.
  //
  //  LE FORUM DE LA ZONE EST LA RÉPONSE CONCRÈTE : c'est là qu'on
  //  écrit pour chasser. « Chercher dans la Forêt Marécageuse » dit
  //  ce qu'on y fera, et le lien y mène vraiment.
  if (k.espece.zone !== null) {
    const lien = el(
      doc,
      "a",
      "wm-carnet__ailleurs",
      `Chercher dans ${zone?.nom ?? "cette zone"}`,
    );
    lien.href = adresseDuForum(k.espece.zone);
    enfants.push(lien);
  }
  fiche.replaceChildren(...enfants);
}

/** Les formes d'une espèce, en onglets, et dans chacun ses cases ♂ / ♀.
 *
 *  « au clic, on affiche en onglet les différentes formes (mâles,
 *  femelles, formes spéciales), si on a un Caninos mâle mais pas
 *  femelle, ne pas afficher le Caninos femelle comme obtenu » — 29
 *  décembre. Une case pas encore eue est une ombre, comme la grille.
 *
 *  RIEN À MONTRER pour une espèce d'une seule forme et sans sexe (Métamorph) :
 *  la ligne « Attrapés » le dit déjà. Les images sont celles de PokéAPI à
 *  leur taille (96 px), jamais agrandies. */
function blocDesFormes(
  doc: Document,
  k: CaseDePokedex,
  decor: Decor,
  eues: FormesEues | null,
): HTMLElement | null {
  const catalogue = decor.formes;
  if (catalogue === undefined) return null;
  const onglets = ongletsDeLEspece(k.espece.id, catalogue, eues ?? new Map());
  if (onglets.length === 1 && onglets[0].cases.length === 1) return null;
  const bloc = el(doc, "section", "wm-carnet__formes");
  bloc.setAttribute("data-wm-dex-formes", "");
  const compte = compteDeLEspece(k.espece.id, catalogue, eues ?? new Map());
  bloc.append(el(
    doc,
    "p",
    "wm-carnet__formes-titre",
    eues === null
      ? onglets.length > 1 ? `Formes · ${onglets.length}` : "Mâle et femelle"
      : `Formes · ${compte.eues} sur ${compte.enTout}`,
  ));
  const corps = el(doc, "div", "wm-carnet__formes-sexes");
  const peindre = (i: number) => {
    corps.replaceChildren(...onglets[i].cases.map((c) => {
      const carte = el(
        doc,
        "div",
        `wm-carnet__forme wm-carnet__forme--${c.obtenue ? "eue" : "pas-encore"}`,
      );
      carte.setAttribute("data-wm-dex-forme", c.sexe || "sans");
      if (catalogue.images !== null) {
        const img = el(doc, "img", "wm-carnet__forme-image");
        img.src = `${catalogue.images}/${c.image}.png`;
        img.alt = "";
        img.loading = "lazy";
        carte.append(img);
      }
      carte.append(
        el(
          doc,
          "b",
          "wm-carnet__forme-sexe",
          c.sexe === "" ? onglets[i].nom || "Obtenue" : motDuSexe(c.sexe),
        ),
        el(
          doc,
          "span",
          "wm-carnet__forme-dit",
          eues === null
            ? "…"
            : c.obtenue
            ? (c.obtenuLe ? `obtenu le ${jour(c.obtenuLe)}` : "obtenu")
            : "pas encore",
        ),
      );
      return carte;
    }));
  };
  if (onglets.length > 1) {
    const barre = el(doc, "div", "wm-sous-onglets wm-carnet__formes-onglets");
    barre.setAttribute("role", "tablist");
    barre.setAttribute("aria-label", `Les formes de ${k.espece.nom}`);
    const boutons = onglets.map((o, i) => {
      const b = el(doc, "button", "wm-sous-onglets__onglet", o.nom || "Normale");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("data-wm-dex-onglet", String(i));
      b.setAttribute("aria-selected", String(i === 0));
      b.addEventListener("click", () => {
        for (const autre of boutons) autre.setAttribute("aria-selected", "false");
        b.setAttribute("aria-selected", "true");
        peindre(i);
      });
      return b;
    });
    barre.append(...boutons);
    bloc.append(barre);
  }
  peindre(0);
  bloc.append(corps);
  return bloc;
}

/** Le grand portrait de la fiche, dans son cadre.
 *
 *  ── LE SPRITE DE LA GRILLE EST TROP PETIT POUR ÊTRE AGRANDI ────────
 *
 *  « comme l'image est bloquée, elle est pixellisée. Tu peux pas
 *  utiliser directement le png et pas le gif bloqué sur une image ? »
 *  — 3 décembre.
 *
 *  C'EST DÉJÀ UN PNG, et c'est bien là le problème : `sprites.py`
 *  découpe la première image du gif d'Ultra-Soleil, qui fait quatre-
 *  vingt-seize pixels de côté. Dans une case de grille, parfait ; dans
 *  un portrait de cent soixante, chaque pixel en vaut presque trois.
 *
 *  L'ILLUSTRATION OFFICIELLE FAIT 475 PX, elle est dans le même dépôt
 *  épinglé, et c'est une image fixe par nature — il n'y a rien à
 *  figer. Elle n'existe que pour les espèces du dex national : les
 *  quatre fossiles de Galar que nous avons inventés n'en ont pas, et
 *  `onerror` rend alors le sprite de la grille.
 *
 *  UN `onerror` ICI, ALORS QUE LA GRILLE N'EN VEUT PAS. La règle de
 *  `sprites.py` — « un repli coûterait une requête ratée et un
 *  clignotement par vignette absente, chez chaque visiteur, à chaque
 *  page » — vise NEUF CENT TRENTE-TROIS images posées d'un coup. Ici
 *  il y en a UNE, après un clic, et seulement pour les quelques
 *  espèces que nous avons inventées. */
function cadreDuPokedex(doc: Document, decor: Decor, k: CaseDePokedex): HTMLElement {
  //  « si le pokemon est pas capturé, quand je clique sur le pokemon en
  //  question, ce qui s'affiche à droite : ça doit pas afficher son
  //  sprite en couleur » — 29 décembre. Le portrait prend l'état de la
  //  case : ombre si jamais croisé, gris si croisé, couleur si attrapé.
  const cadre = el(doc, "p", `wm-carnet__fiche-cadre wm-carnet__fiche-cadre--${k.etat}`);
  const petit = sprite(doc, decor, k.espece.id, "wm-carnet__fiche-sprite");
  cadre.append(petit);
  //  UNE SILHOUETTE RESTE UNE SILHOUETTE : on ne va pas chercher une
  //  illustration de 475 px pour la peindre en noir.
  if (k.etat === "inconnu" || !(petit instanceof HTMLImageElement)) return cadre;
  const grande = decor.sprites?.adresseEnGrand(k.espece.id) ?? null;
  if (grande === null) return cadre;
  petit.src = grande;
  const repli = sprite(doc, decor, k.espece.id, "");
  if (repli instanceof HTMLImageElement) {
    const adresse = repli.src;
    petit.addEventListener("error", () => {
      if (petit.src !== adresse) petit.src = adresse;
    }, { once: true });
  }
  return cadre;
}

/** La Poké Ball d'une espèce attrapée. Dessinée, pas une image : elle
 *  doit se voir sur la case même quand le dépôt des sprites ne répond
 *  pas, et c'est elle qui distingue « attrapée » de « croisée » sans
 *  compter sur la couleur du sprite. */
function pokeBall(doc: Document): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = doc.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", "wm-carnet__case-ball");
  svg.setAttribute("aria-hidden", "true");
  const trait = (e: SVGElement, attrs: Record<string, string>): SVGElement => {
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    svg.append(e);
    return e;
  };
  trait(doc.createElementNS(ns, "circle"), {
    cx: "8",
    cy: "8",
    r: "6.5",
    class: "wm-ball__fond",
  });
  trait(doc.createElementNS(ns, "path"), {
    d: "M1.5 8a6.5 6.5 0 0 1 13 0z",
    class: "wm-ball__haut",
  });
  trait(doc.createElementNS(ns, "path"), { d: "M1.5 8h13", class: "wm-ball__trait" });
  trait(doc.createElementNS(ns, "circle"), {
    cx: "8",
    cy: "8",
    r: "2",
    class: "wm-ball__fond",
  });
  return svg;
}

/** Une case de la grille : la Poké Ball, le sprite, le numéro, le nom. */
function caseDuPokedex(doc: Document, decor: Decor, k: CaseDePokedex): HTMLButtonElement {
  const bouton = el(doc, "button", `wm-carnet__case wm-carnet__case--${k.etat}`);
  bouton.type = "button";
  bouton.setAttribute("data-wm-zone", String(k.espece.zone));
  bouton.setAttribute("data-wm-etat", k.etat);
  bouton.setAttribute("data-wm-espece", String(k.espece.id));
  bouton.setAttribute("aria-pressed", "false");
  if (k.etat === "attrape") bouton.append(pokeBall(doc));
  const cadre = el(doc, "span", "wm-carnet__case-sprite");
  //  LA SILHOUETTE D'UNE ESPÈCE JAMAIS CROISÉE (3 décembre) : le même
  //  sprite, éteint en ombre par la feuille. Le nom, lui, n'est pas
  //  écrit : une ombre se devine, un nom se lit.
  const image = sprite(doc, decor, k.espece.id, "");
  cadre.append(image.tagName === "IMG" ? image : el(doc, "span", "", "?"));
  bouton.append(
    cadre,
    el(doc, "span", "wm-carnet__case-no", `N° ${k.espece.no}`),
    el(doc, "span", "wm-carnet__case-nom", k.etat === "inconnu" ? "" : k.espece.nom),
  );
  bouton.setAttribute(
    "aria-label",
    k.etat === "inconnu"
      ? `Espèce n° ${k.espece.no}, pas encore croisée`
      : `${k.espece.nom}, n° ${k.espece.no}, ${k.etat === "attrape" ? "attrapée" : "croisée"}`,
  );
  return bouton;
}

/** Ce que le joueur a choisi sur l'onglet. Il vit le temps de la page :
 *  seule la zone s'écrit dans l'adresse, pour qu'un lien soit
 *  partageable (note 389:1143). */
interface EtatDuPokedex {
  zone: string;
  paliers: Set<number>;
  etat: FiltreDEtat;
  recherche: string;
  page: number;
  choisi: number | null;
  ouvert: boolean;
}

const FILTRES_D_ETAT: { clef: FiltreDEtat; mot: string }[] = [
  { clef: "toutes", mot: "Toutes" },
  { clef: "croise", mot: "Croisées" },
  { clef: "attrape", mot: "Attrapées" },
];

export function poserMonPokedex(
  doc: Document,
  c: Carnet,
  decor: Decor,
  /** `mon_pokedex_des_formes` (0200). Absent : pas de second compte. */
  formesEues?: () => Promise<unknown>,
): void {
  const grille = doc.querySelector("[data-wm-carnet-grille]");
  if (!(grille instanceof HTMLElement)) return;
  //  UNE CASE PAR ESPÈCE (29 décembre) : « Mais ça nous empêche pas de
  //  remplir le pokedex sans les formes. » Un Rattata d'Alola coche
  //  Rattata ; ses formes se voient dans la fiche.
  const cases = pokedexParEspece(decor.pokedex, c.pokedex);
  const compte = compteDuPokedex(cases);
  const tuiles = tuilesDuPokedex(cases, decor.zones);

  const ecrire = (selecteur: string, texte: string) => {
    const n = doc.querySelector(selecteur);
    if (n !== null) n.textContent = texte;
  };
  ecrire("[data-wm-carnet-dex-compte]", chiffre(compte.attrapees));
  ecrire("[data-wm-carnet-dex-croisees]", chiffre(compte.croisees));
  ecrire("[data-wm-carnet-dex-total]", chiffre(compte.enTout));

  //  LE DIÈSE SE RELIT À L'OUVERTURE : `…#zone-36` arrive sur la zone.
  //  `#attrape` et `#croise` viennent de l'ancien écran, où les états
  //  étaient des filtres comme les zones ; on les honore encore.
  const demande = globalThis.location?.hash.replace(/^#/, "") ?? "";
  //  ── LE SECOND POKÉDEX, CELUI DES FORMES ─────────────────────────
  //
  //  Une bascule au-dessus de la grille : « Espèces » compte comme
  //  avant, « Toutes les formes » compte chaque forme et chaque sexe, et
  //  pose sur chaque case vue une pastille « 2/4 ».
  let eues: FormesEues | null = null;
  let mode: "especes" | "formes" = "especes";
  const especesDuDex = cases.map((k) => k.espece.id);
  const bascule = decor.formes === undefined ? null : el(doc, "div", "wm-dex__bascule");
  const peindreLaBascule = () => {
    if (bascule === null || decor.formes === undefined) return;
    const f = eues === null ? null : compteDesFormes(especesDuDex, decor.formes, eues);
    const bouton = (m: "especes" | "formes", mot: string) => {
      const b = el(doc, "button", "wm-dex__bascule-bouton", mot);
      b.type = "button";
      b.setAttribute("data-wm-dex-mode", m);
      b.setAttribute("aria-pressed", String(mode === m));
      b.addEventListener("click", () => {
        mode = m;
        peindreLaBascule();
        dessiner();
      });
      return b;
    };
    bascule.setAttribute("role", "group");
    bascule.setAttribute("aria-label", "Ce que le Pokédex compte");
    bascule.replaceChildren(
      bouton("especes", `Espèces · ${chiffre(compte.attrapees)} / ${chiffre(compte.enTout)}`),
      bouton(
        "formes",
        f === null
          ? "Toutes les formes"
          : `Toutes les formes · ${chiffre(f.eues)} / ${chiffre(f.enTout)}`,
      ),
    );
  };
  if (bascule !== null) {
    bascule.setAttribute("data-wm-dex-bascule", "");
    const totaux = doc.querySelector(".wm-dex__totaux");
    doc.querySelector("[data-wm-dex-bascule]")?.remove();
    totaux?.before(bascule);
    peindreLaBascule();
  }

  const etat: EtatDuPokedex = {
    zone: tuiles.some((t) => t.clef === demande) ? demande : TOUTES,
    paliers: new Set(),
    etat: demande === "attrape" || demande === "croise" ? demande : "toutes",
    recherche: "",
    page: 1,
    choisi: null,
    ouvert: false,
  };

  const bouton = doc.querySelector<HTMLButtonElement>("[data-wm-dex-zone]");
  const choix = doc.querySelector<HTMLElement>("[data-wm-dex-choix]");
  const retour = doc.querySelector<HTMLButtonElement>("[data-wm-dex-retour]");
  const cherche = doc.querySelector<HTMLInputElement>("[data-wm-dex-cherche]");

  const ouvrir = (oui: boolean) => {
    etat.ouvert = oui;
    if (choix !== null) choix.hidden = !oui;
    bouton?.setAttribute("aria-expanded", String(oui));
    if (oui) dessinerLeChoix();
  };

  const allerALaZone = (clef: string) => {
    etat.zone = clef;
    etat.page = 1;
    ouvrir(false);
    //  `replaceState` et pas `hash` : changer le fragment réveillerait
    //  le routeur d'onglets, qui croirait qu'on demande un autre onglet.
    globalThis.history?.replaceState(null, "", `#${clef}`);
    dessiner();
  };

  const dessinerLeChoix = () => {
    const hotePaliers = doc.querySelector("[data-wm-dex-paliers]");
    const hoteZones = doc.querySelector("[data-wm-dex-zones]");
    if (hotePaliers === null || hoteZones === null) return;
    const puce = (mot: string, presse: boolean, agir: () => void) => {
      const b = el(doc, "button", "wm-carnet__filtre", mot);
      b.type = "button";
      b.setAttribute("aria-pressed", String(presse));
      b.addEventListener("click", agir);
      return b;
    };
    //  LES PALIERS SE COCHENT À PLUSIEURS, et « Tous » les décoche.
    hotePaliers.replaceChildren(
      puce("Tous les paliers", etat.paliers.size === 0, () => {
        etat.paliers.clear();
        dessinerLeChoix();
      }),
      ...paliersDesTuiles(tuiles).map((p) =>
        puce(motDuPalier(p), etat.paliers.has(p), () => {
          if (etat.paliers.has(p)) etat.paliers.delete(p);
          else etat.paliers.add(p);
          dessinerLeChoix();
        })
      ),
    );
    hoteZones.replaceChildren(
      ...tuilesDesPaliers(tuiles, etat.paliers).map((t) => {
        const li = el(doc, "li");
        const b = el(doc, "button", "wm-dex__tuile");
        b.type = "button";
        b.setAttribute("data-wm-dex-tuile", t.clef);
        b.setAttribute("aria-pressed", String(t.clef === etat.zone));
        const barre = el(doc, "span", "wm-dex__mini");
        barre.setAttribute("aria-hidden", "true");
        const pris = el(doc, "i", "wm-dex__mini-pris");
        pris.style.width = `${(jauge(t.attrapees, t.especes).part * 100).toFixed(2)}%`;
        const vus = el(doc, "i", "wm-dex__mini-vus");
        vus.style.width = `${
          (jauge(t.croisees - t.attrapees, t.especes).part * 100).toFixed(2)
        }%`;
        barre.append(pris, vus);
        const bas = el(doc, "small", "wm-dex__tuile-bas");
        bas.append(
          el(doc, "span", "", resumeDeLaTuile(t)),
          el(doc, "span", "", `${chiffre(t.especes)} esp.`),
        );
        b.append(
          el(doc, "span", "wm-dex__petit", motDuPalier(t.palier)),
          el(doc, "b", "wm-dex__tuile-nom", t.nom),
          barre,
          bas,
        );
        b.addEventListener("click", () => allerALaZone(t.clef));
        li.append(b);
        return li;
      }),
    );
  };

  bouton?.addEventListener("click", () => ouvrir(!etat.ouvert));
  //  ÉCHAP REFERME, et rend la main au bouton qui a ouvert.
  choix?.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    ouvrir(false);
    bouton?.focus();
  });
  retour?.addEventListener("click", () => allerALaZone(TOUTES));
  cherche?.addEventListener("input", () => {
    etat.recherche = cherche.value;
    etat.page = 1;
    dessiner();
  });

  const filtres = doc.querySelector("[data-wm-carnet-filtres]");
  filtres?.replaceChildren(...FILTRES_D_ETAT.map((f) => {
    const b = el(doc, "button", "wm-carnet__filtre", f.mot);
    b.type = "button";
    b.setAttribute("data-wm-filtre", f.clef);
    b.addEventListener("click", () => {
      etat.etat = f.clef;
      etat.page = 1;
      dessiner();
    });
    return b;
  }));

  const dessiner = () => {
    const tuile = tuiles.find((t) => t.clef === etat.zone) ?? tuiles[0];
    const enZone = tuile.clef !== TOUTES;

    //  ── LA LIGNE DE LA ZONE ────────────────────────────────────────
    ecrire("[data-wm-dex-zone-nom]", enZone ? tuile.nom : "Toutes les espèces");
    ecrire("[data-wm-dex-zone-palier]", enZone ? motDuPalier(tuile.palier) : "");
    ecrire(
      "[data-wm-dex-zone-resume]",
      enZone
        ? `${tuile.croisees} vu${tuile.croisees > 1 ? "s" : ""} · ${tuile.attrapees} pris sur ${
          chiffre(tuile.especes)
        }`
        : "Choisis une zone pour n'en voir que les espèces.",
    );
    if (retour !== null) retour.hidden = !enZone;

    //  ── LE DÉTAIL DE LA ZONE, au-dessus de la grille ───────────────
    const tete = doc.querySelector("[data-wm-dex-tete]");
    if (tete !== null) {
      const gauche = el(doc, "div", "wm-dex__tete-titre");
      gauche.append(
        el(doc, "span", "wm-dex__petit", motDuPalier(tuile.palier)),
        el(
          doc,
          "h2",
          "wm-carnet__bloc-titre",
          `${enZone ? tuile.nom : "Les espèces de Rhode"} · ${chiffre(tuile.especes)} espèces`,
        ),
      );
      const droite = el(doc, "p", "wm-dex__tete-chiffres");
      const fort = (n: number) => el(doc, "b", "", chiffre(n));
      droite.append(
        fort(tuile.croisees),
        ` croisée${tuile.croisees > 1 ? "s" : ""} · `,
        fort(tuile.attrapees),
        ` attrapée${tuile.attrapees > 1 ? "s" : ""}`,
      );
      const forum = tuile.clef.startsWith("zone-") ? Number(tuile.clef.slice(5)) : null;
      const niveaux = forum === null ? null : niveauxDeLaZone(cases, forum);
      if (niveaux !== null) droite.append(` · niveaux ${niveaux.min} à ${niveaux.max}`);
      tete.replaceChildren(gauche, droite);
    }

    for (const b of filtres?.querySelectorAll("[data-wm-filtre]") ?? []) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-wm-filtre") === etat.etat));
    }

    //  ── LA GRILLE : quarante cases à la fois ───────────────────────
    //
    //  ON NE POSE QUE LA PAGE. L'ancien écran posait les neuf cent
    //  cinquante-cinq cases d'un coup et les cachait par filtre : neuf
    //  cent cinquante-cinq images demandées à chaque visite de l'onglet.
    const vues = filtrerLePokedex(cases, etat);
    const p = pageDuPokedex(vues.length, etat.page);
    etat.page = p.page;
    const montrees = vues.slice(p.debut, p.fin);
    //  UNE FICHE EST TOUJOURS OUVERTE, comme dans le sac : la première
    //  espèce vue de la page, ou la première tout court.
    if (!montrees.some((k) => k.espece.id === etat.choisi)) {
      etat.choisi = (montrees.find((k) => k.etat !== "inconnu") ?? montrees[0])?.espece.id ??
        null;
    }
    grille.replaceChildren(...montrees.map((k) => {
      const li = el(doc, "li");
      const b = caseDuPokedex(doc, decor, k);
      b.setAttribute("aria-pressed", String(k.espece.id === etat.choisi));
      //  LA PASTILLE « 2/4 », en mode formes, sur une case déjà vue et
      //  qui a plus d'une case à remplir.
      if (
        mode === "formes" && eues !== null && decor.formes !== undefined && k.etat !== "inconnu"
      ) {
        const n = compteDeLEspece(k.espece.id, decor.formes, eues);
        if (n.enTout > 1) {
          const pastille = el(doc, "span", "wm-carnet__case-formes", `${n.eues}/${n.enTout}`);
          pastille.setAttribute("data-wm-dex-pastille", "");
          pastille.setAttribute("aria-label", `${n.eues} formes sur ${n.enTout}`);
          if (n.eues === n.enTout) pastille.classList.add("wm-carnet__case-formes--toutes");
          b.append(pastille);
        }
      }
      b.addEventListener("click", () => {
        etat.choisi = k.espece.id;
        for (const autre of grille.querySelectorAll("[aria-pressed='true']")) {
          autre.setAttribute("aria-pressed", "false");
        }
        b.setAttribute("aria-pressed", "true");
        poserLaFiche(doc, k, decor, eues);
      });
      li.append(b);
      return li;
    }));
    const vide = doc.querySelector<HTMLElement>("[data-wm-dex-vide]");
    if (vide !== null) vide.hidden = montrees.length > 0;
    const choisie = montrees.find((k) => k.espece.id === etat.choisi);
    const fiche = doc.querySelector<HTMLElement>("[data-wm-carnet-fiche]");
    if (choisie !== undefined) poserLaFiche(doc, choisie, decor, eues);
    else if (fiche !== null) fiche.hidden = true;

    //  ── LES PAGES ──────────────────────────────────────────────────
    const nav = doc.querySelector("[data-wm-dex-pages]");
    if (nav !== null) {
      if (p.pages <= 1) nav.replaceChildren();
      else {
        const aller = (n: number) => {
          etat.page = n;
          dessiner();
          grille.closest(".wm-dex__liste")?.scrollIntoView?.({ block: "start" });
        };
        const fleche = (mot: string, label: string, n: number, eteinte: boolean) => {
          const b = el(doc, "button", "wm-dex__page wm-dex__page--fleche", mot);
          b.type = "button";
          b.setAttribute("aria-label", label);
          b.disabled = eteinte;
          b.addEventListener("click", () => aller(n));
          return b;
        };
        nav.replaceChildren(
          fleche("‹", "Page précédente", p.page - 1, p.page === 1),
          ...pagesAMontrer(p.page, p.pages).map((n) => {
            if (n === null) return el(doc, "span", "wm-dex__ellipse", "…");
            const b = el(doc, "button", "wm-dex__page", String(n));
            b.type = "button";
            b.setAttribute("data-wm-dex-page", String(n));
            if (n === p.page) b.setAttribute("aria-current", "page");
            b.addEventListener("click", () => aller(n));
            return b;
          }),
          fleche("›", "Page suivante", p.page + 1, p.page === p.pages),
          el(
            doc,
            "span",
            "wm-dex__pages-dit",
            `${chiffre(vues.length)} espèces · ${PAR_PAGE} par page`,
          ),
        );
      }
    }
  };

  dessiner();
  //  LES FORMES EUES ARRIVENT APRÈS, ET SEULEMENT SI ON VIENT LES VOIR :
  //  le carnet s'ouvre sur le Dashboard en un appel (planche 72), et le
  //  Pokédex des formes ne doit pas lui en ajouter un. On les demande au
  //  premier passage sur l'onglet, ou tout de suite s'il est déjà ouvert.
  if (formesEues !== undefined && decor.formes !== undefined) {
    let demande = false;
    const charger = () => {
      if (demande) return;
      demande = true;
      void formesEues().then((brut) => {
        eues = lireLesFormesEues(brut);
        peindreLaBascule();
        dessiner();
      }).catch(() => {});
    };
    doc.querySelector('[data-wm-carnet-onglet="mon-pokedex"]')
      ?.addEventListener("click", charger);
    grille.addEventListener("click", charger);
    bascule?.addEventListener("click", charger);
    if (grille.offsetParent !== null) charger();
  }
}

/* ── les onglets ──────────────────────────────────────────────────── */

export function poserLesOnglets(doc: Document, surChangement: (c: ClefDOnglet) => void): void {
  const montrer = () => {
    const actif = ongletDeLAdresse(globalThis.location?.hash ?? "");
    for (const o of ONGLETS) {
      const section = doc.querySelector<HTMLElement>(`[data-wm-carnet-page="${o.clef}"]`);
      if (section !== null) section.hidden = o.clef !== actif;
    }
    surChangement(actif);
  };
  globalThis.addEventListener?.("hashchange", montrer);
  montrer();
}

/* ── l'état de la page ────────────────────────────────────────────── */

export function poserLEtat(doc: Document, etat: "dehors" | "charge" | "pret"): void {
  const racine = doc.querySelector(".wm-carnet");
  if (racine !== null) racine.setAttribute("data-wm-etat", etat);
}

export function direLeSouci(doc: Document, mot: string): void {
  const e = doc.querySelector("[data-wm-carnet-souci]");
  if (e !== null) e.textContent = mot;
}

/* ── Mes boîtes ───────────────────────────────────────────────────── */
/*
    LE SEUL ONGLET QUI ÉCRIT DANS LE JEU — et il n'écrit pas lui-même :
    `ranger()` est le seul chemin, parce que le navigateur n'a de droit
    d'écriture ni sur `position` ni sur `boite_no` (0008, 0035).

    CE QUI EST GRISÉ ICI EST UNE POLITESSE, PAS UNE SÉCURITÉ. La note le
    dit : « le navigateur grise ce qu'il peut, mais c'est la fonction
    ranger() qui refuse — un appel bricolé ne passe pas ». Donc on grise
    pour que personne ne tente un geste qui échouera, et on ne compte
    sur rien de tout ça pour protéger quoi que ce soit.
*/

/*  TRENTE CASES, ET UNE SEULE DÉFINITION. Elle vivait ici ; depuis le
    14 décembre elle vit dans `navigateur/carnet.ts`, avec le calcul du
    remplissage qui s'en sert. On la réexporte parce que des appelants
    la prennent d'ici — mais on ne la REDÉFINIT pas : « une valeur qui
    vit à deux endroits finit par y valoir deux choses », et cette
    leçon-là a déjà coûté un message annonçant un niveau 15 sur un
    pokémon de niveau 5. */
export { CASES_PAR_BOITE };

/** Ce que l'onglet demande au serveur quand on range. */
export type Rangeur = (
  pokemonId: string,
  vers: { emplacement: "equipe" | "boite"; boiteNo: number; position: number },
) => Promise<boolean>;

/** La première place libre de l'équipe, ou `null` si les six sont prises.
 *
 *  UNE PLACE OCCUPÉE PAR UN POKÉMON EN PENSION N'EST PAS LIBRE : il y
 *  reste tant qu'on ne l'a pas récupéré, et `ranger()` refuserait. */
export function placeLibreDeLEquipe(pokemon: readonly PokemonDuCarnet[]): number | null {
  const prises = new Set(
    pokemon.filter((p) => p.emplacement === "equipe").map((p) => p.place),
  );
  for (let i = 1; i <= 6; i++) if (!prises.has(i)) return i;
  return null;
}

/** La première case libre d'une boîte, ou `null` si les trente sont prises. */
export function caseLibreDeLaBoite(
  pokemon: readonly PokemonDuCarnet[],
  boite: number,
): number | null {
  const prises = new Set(
    pokemon.filter((p) => p.emplacement === "boite" && p.boite === boite).map((p) => p.place),
  );
  for (let i = 1; i <= CASES_PAR_BOITE; i++) if (!prises.has(i)) return i;
  return null;
}

/* ── les attaques, dans le détail d'un pokémon ────────────────────── */
/*
    « Ajoute les attaques dans le carnet. » — 1er décembre.

    TROIS LISTES, ET ELLES VIENNENT TOUTES DE LA 0091 : les quatre
    cases, ce qui attend une place, et les CT du sac qu'on peut lui
    donner. Le nom et les chiffres voyagent avec chaque capacité — on
    ne va pas les chercher dans `data/capacites.json`, qui ne porte que
    les offensives et laisserait une case de statut vide.

    APRÈS UNE ÉCRITURE, ON RELIT. On pourrait déplacer la capacité
    d'une liste à l'autre dans l'état local : ce serait plus vif, et ça
    montrerait un état que la base n'a peut-être pas écrit. Le carnet
    se relit en un appel ; c'est le prix du vrai.
*/

/** Ce que le détail sait demander au serveur. Absent = le bloc des
 *  attaques s'affiche en lecture seule, sans boutons. */
export type ActionsDAttaque = {
  /** Rend la réponse de `utiliser_une_ct`, ou `null` si l'appel a
   *  échoué. */
  utiliserUneCt(
    pokemonId: string,
    numero: number,
  ): Promise<{ apprise: boolean; raison?: string; capacite?: string } | null>;
  /** Rend `true` si la capacité a bien été posée. */
  apprendre(pokemonId: string, capaciteId: number, position: number): Promise<boolean>;
  /** Donner un Super Bonbon (0178). `null` si l'appel a échoué. */
  donnerUnBonbon?(
    pokemonId: string,
  ): Promise<{ fait: boolean; niveau?: number; raison?: string } | null>;
  /*  ── LA GESTION, 0122 (15 décembre) ───────────────────────────────

      « Puis la gestion des capacités. »

      LES TROIS SONT FACULTATIVES, et c'est la même raison que
      `renommer` : l'onglet se monte aussi dans les harnais et dans les
      pages sans laissez-passer. Un bouton qui ne peut rien faire est
      pire que pas de bouton, donc sans elles on ne les dessine pas.  */
  /** Libère une case. Rend le nom de la capacité oubliée, `null` si la
   *  case était déjà vide, et `undefined` si l'appel a échoué — trois
   *  issues distinctes, parce qu'elles se disent différemment. */
  oublier?(pokemonId: string, position: number): Promise<string | null | undefined>;
  /** Change une capacité de case. Rend `echange` pour que la phrase
   *  dise ce qui s'est passé, ou `undefined` sur un échec. */
  deplacer?(
    pokemonId: string,
    de: number,
    vers: number,
  ): Promise<{ echange: boolean } | undefined>;
  /** Le plan d'apprentissage de l'espèce, vu depuis CE pokémon. */
  aVenir?(pokemonId: string): Promise<unknown>;
  /** Relit le carnet entier après une écriture. */
  relire(): Promise<Carnet | null>;
  /*  ── LES ÉVOLUTIONS, 0189 (27 décembre) ───────────────────────────

      « on doit pouvoir gérer les évolutions seul dans le carnet de bord
      (avec l'annonce dans le dashboard et l'action dans mes boîtes) ».
      Facultatives comme la gestion : sans elles, pas de bouton.  */
  /** Les chemins d'un Pokémon et ce qui manque (`evolutions_du_pokemon`). */
  evolutions?(pokemonId: string): Promise<unknown>;
  /** `faire_evoluer` : `{ evolue, raison?, nom? }`, ou `null` sur un échec. */
  evoluer?(
    pokemonId: string,
    versEspeceId: number,
  ): Promise<{ evolue: boolean; raison?: string; nom?: string } | null>;
  /*  ── L'OBJET TENU, 0198 (29 décembre) ────────────────────────────
      Pour l'échange : un Onix qui tient la Peau Métal devient Steelix
      en changeant de dresseur. Facultatifs : sans eux, pas de bouton. */
  /** `tenir_un_objet` : `{ fait, raison? }`, ou `null` sur un échec. */
  tenir?(
    pokemonId: string,
    objetId: number,
  ): Promise<{ fait: boolean; raison?: string } | null>;
  /** `reprendre_l_objet` : `{ fait, raison? }`, ou `null` sur un échec. */
  reprendre?(pokemonId: string): Promise<{ fait: boolean; raison?: string } | null>;
};

/** « Puissance 40 · 100 % · 35 PP », ou « Statut · 10 PP ».
 *
 *  ZÉRO N'EST PAS « frappe pour rien » : depuis la 0090 il veut dire
 *  « le combat ne sait pas la résoudre ». Écrire « Puissance 0 » ferait
 *  croire à une attaque ratée. */
export function ligneDeChiffres(c: {
  puissance: number;
  pp: number;
  precision: number;
}): string {
  const bouts = c.puissance > 0 ? [`Puissance ${c.puissance}`] : ["Sans dégâts"];
  if (c.precision > 0) bouts.push(`${c.precision} %`);
  bouts.push(`${c.pp} PP`);
  return bouts.join(" · ");
}

/** Les types d'une espèce, lus dans le Pokédex du décor. */
function typesDe(decor: Decor, especeId: number): string[] {
  return decor.pokedex.find((e) => e.id === especeId)?.types ?? [];
}

/** Les pastilles de type, avec le nom écrit : « ne jamais coder un
 *  type par la couleur seule ». */
function pastillesDeType(doc: Document, types: readonly string[]): HTMLElement {
  const bloc = el(doc, "span", "wm-boites__types");
  for (const t of types.slice(0, 2)) {
    const p = el(doc, "span", `wm-type wm-type--${t}`, t.charAt(0).toUpperCase() + t.slice(1));
    p.setAttribute("data-wm-type", t);
    bloc.append(p);
  }
  return bloc;
}

/** ♀ ou ♂, avec le mot pour qui ne lit pas le signe. Rien pour une
 *  espèce sans sexe. */
function signeDuSexe(doc: Document, sexe: string | null): HTMLElement | null {
  if (sexe !== "m" && sexe !== "f") return null;
  const s = el(doc, "span", "wm-boites__sexe", sexe === "f" ? "♀" : "♂");
  s.setAttribute("data-wm-sexe", sexe);
  s.title = sexe === "f" ? "Femelle" : "Mâle";
  s.setAttribute("aria-label", s.title);
  return s;
}

/** Le sprite posé sur son disque : la même pièce dans l'équipe et
 *  dans le détail, à deux tailles. */
function portrait(doc: Document, decor: Decor, especeId: number, classe: string): HTMLElement {
  const disque = el(doc, "span", `wm-boites__portrait ${classe}`);
  disque.append(sprite(doc, decor, especeId, ""));
  return disque;
}

/** Ce que l'onglet demande au serveur quand on renomme.
 *
 *  Il rend LE SURNOM TEL QUE LA BASE L'A GARDÉ, ou `undefined` si
 *  l'appel a échoué. Pas un booléen : `renommer_un_pokemon` renvoie le
 *  texte nettoyé, et c'est lui qu'on affiche — sinon le joueur
 *  garderait à l'écran un surnom que personne d'autre ne voit. */
export type Renommeur = (
  pokemonId: string,
  surnom: string | null,
) => Promise<string | null | undefined>;

/** Ce que l'onglet demande au serveur pour trier (0134). Rend la
 *  réponse de `trier_les_boites`, ou `null` si l'appel a échoué. */
export type Trieur = (ordre: OrdreDeTri, boite: number | null) => Promise<unknown | null>;

/** Ce que « Mes boîtes » laisse faire une fois posé : recevoir les
 *  œufs, qui sont lus à part. */
export type BoitesPosees = {
  readonly poserLesOeufs: (mes: MesOeufs, noms: Noms) => void;
};

/** La boîte des œufs, qu'aucune boîte de la base ne numérote. */
const BOITE_DES_OEUFS = 0;

/** La pastille « Marché », à la couleur de la sorte, comme au marché. */
function marqueDuMarche(
  doc: Document,
  sorte: "echange" | "vente" | "don",
  classe = "wm-boites__marche",
): HTMLElement {
  const m = el(doc, "span", `${classe} ${classe}--${sorte}`, "Marché");
  m.setAttribute("aria-hidden", "true");
  return m;
}

export function poserMesBoites(
  doc: Document,
  c: Carnet,
  decor: Decor,
  ranger: Rangeur,
  attaques?: ActionsDAttaque,
  renommer?: Renommeur,
  trier?: Trieur,
): BoitesPosees {
  const equipe = doc.querySelector("[data-wm-boites-equipe]");
  const grille = doc.querySelector("[data-wm-boites-grille]");
  const detail = doc.querySelector("[data-wm-boites-detail]");
  if (equipe === null || grille === null || detail === null) {
    return { poserLesOeufs: () => {} };
  }

  let boiteOuverte = 1;
  let choisi: string | null = null;
  //  LA BOÎTE DES ŒUFS (22 décembre) porte le numéro 0, qu'aucune boîte
  //  de la base ne porte. Ses œufs arrivent après le carnet.
  let oeufs: { readonly mes: MesOeufs; readonly noms: Noms } | null = null;
  let oeufChoisi: string | null = null;
  let critere: CritereDeRecherche = RECHERCHE_VIDE;
  const typesParEspece = new Map(decor.pokedex.map((e) => [e.id, e.types]));

  /*  ── LE GLISSER-DÉPOSER (14 décembre) ──────────────────────────

      « Tu peux rajouter un drag & drop dans les boîtes pour mettre les
      pokémons dans le sac ou dans l'équipe ? »

      IL S'AJOUTE AU CLIC, IL NE LE REMPLACE PAS. Un glisser ne marche
      ni au doigt sur la plupart des navigateurs mobiles, ni au clavier,
      et la moitié des joueurs lit le carnet sur son téléphone. Les deux
      gestes appellent le même `bouger`.

      L'IDENTIFIANT VOYAGE DANS UNE VARIABLE, pas seulement dans le
      `dataTransfer`. Safari vide le transfert pendant `dragover`, donc
      on ne peut pas y lire l'identifiant pour décider si une case
      accepte le dépôt — et c'est justement à ce moment-là qu'il faut
      le savoir. Le transfert est quand même rempli : c'est lui qui
      donne au navigateur son image de glisse. */
  let glisse: string | null = null;

  /** Ce que le serveur vient de répondre au dernier rangement.
   *
   *  PAS DE BOUTON « VALIDER » : dans un glisser-déposer, un bouton de
   *  validation est une faute — on relâche, et plus rien ne dit si
   *  c'est fait. La phrase le dit, et le geste suivant l'efface. */
  let motDuRangement = "";

  /** Rend un bouton saisissable à la souris.
   *
   *  `enPension` NE L'EST PAS : `ranger()` refuserait, et un pokémon
   *  qu'on peut attraper mais pas déposer est pire qu'un pokémon qu'on
   *  ne peut pas attraper. */
  const aSaisir = (bouton: HTMLElement, id: string, bougeable: boolean) => {
    if (!bougeable) return;
    bouton.draggable = true;
    bouton.addEventListener("dragstart", (e) => {
      glisse = id;
      bouton.classList.add("wm-boites__pris");
      //  LE TRANSFERT EST QUAND MÊME REMPLI : c'est lui qui donne au
      //  navigateur l'image qui suit le curseur, et c'est lui qu'un
      //  autre onglet lirait.
      (e as DragEvent).dataTransfer?.setData("text/plain", id);
      if ((e as DragEvent).dataTransfer !== null) {
        (e as DragEvent).dataTransfer!.effectAllowed = "move";
      }
    });
    bouton.addEventListener("dragend", () => {
      glisse = null;
      bouton.classList.remove("wm-boites__pris");
      for (const v of doc.querySelectorAll(".wm-boites__vise")) {
        v.classList.remove("wm-boites__vise");
      }
    });
  };

  /** Rend une case réceptive au dépôt.
   *
   *  `preventDefault` SUR `dragover` EST CE QUI AUTORISE LE DÉPÔT —
   *  sans lui le navigateur refuse, sans rien dire, et on cherche
   *  longtemps pourquoi « ça ne marche pas ». */
  const aRecevoir = (cible: HTMLElement, ou: () => Parameters<Rangeur>[1] | null) => {
    cible.addEventListener("dragover", (e) => {
      if (glisse === null) return;
      e.preventDefault();
      if ((e as DragEvent).dataTransfer !== null) {
        (e as DragEvent).dataTransfer!.dropEffect = "move";
      }
      cible.classList.add("wm-boites__vise");
    });
    cible.addEventListener("dragleave", () => cible.classList.remove("wm-boites__vise"));
    cible.addEventListener("drop", (e) => {
      e.preventDefault();
      cible.classList.remove("wm-boites__vise");
      const id = glisse ?? (e as DragEvent).dataTransfer?.getData("text/plain") ?? "";
      glisse = null;
      if (id === "") return;
      const vers = ou();
      if (vers === null) return;
      void bouger(id, vers);
    });
  };

  const peindre = () => {
    const dansLEquipe = c.pokemon.filter((p) => p.emplacement === "equipe");
    const enPension = dansLEquipe.filter((p) => p.enPension).length;
    const compte = doc.querySelector("[data-wm-boites-compte]");
    if (compte !== null) compte.textContent = `${dansLEquipe.length} / 6`;

    /*  ── LE BANDEAU DES CAPACITÉS EN ATTENTE (0122) ──────────────

        Il compte sur TOUT le carnet, équipe et boîtes confondues :
        la question est « ai-je quelque chose à ranger ? », et elle ne
        se pose pas boîte par boîte.

        `hidden` PLUTÔT QU'UNE PHRASE À ZÉRO : voir le gabarit.  */
    const attente = doc.querySelector("[data-wm-boites-attente]");
    if (attente instanceof HTMLElement) {
      const mot = motDesEnAttente(combienEnAttente(c.pokemon));
      attente.textContent = mot ?? "";
      attente.hidden = mot === null;
    }

    const dit = doc.querySelector("[data-wm-boites-equipe-dit]");
    if (dit !== null) {
      const avecToi = dansLEquipe.length - enPension;
      const libres = 6 - dansLEquipe.length;
      dit.textContent = `${avecToi} avec toi` +
        (enPension > 0 ? `, ${enPension} en pension` : "") +
        (libres > 0
          ? `, ${libres} place${libres > 1 ? "s" : ""} libre${libres > 1 ? "s" : ""}`
          : "") +
        ".";
    }

    //  ── les six places ───────────────────────────────────────────
    equipe.textContent = "";
    for (let place = 1; place <= 6; place++) {
      const p = dansLEquipe.find((x) => x.place === place);
      const li = el(doc, "li");
      const bouton = el(doc, "button", "wm-boites__place");
      bouton.type = "button";
      if (p === undefined) {
        bouton.classList.add("wm-boites__place--vide");
        const plus = el(doc, "span", "wm-boites__plus", "+");
        plus.setAttribute("aria-hidden", "true");
        bouton.append(plus, el(doc, "span", "wm-boites__nom", "Place libre"));
        //  UNE PLACE LIBRE REÇOIT CE QUI EST CHOISI DANS LA BOÎTE.
        bouton.addEventListener("click", () => {
          if (choisi === null) return;
          void bouger(choisi, { emplacement: "equipe", boiteNo: 0, position: place });
        });
        aRecevoir(bouton, () => ({ emplacement: "equipe", boiteNo: 0, position: place }));
      } else {
        if (p.enPension) bouton.classList.add("wm-boites__place--pension");
        //  UN SURNOMMÉ GARDE SON ESPÈCE SOUS SON NOM : « Onix · Niv. 26 ».
        const surnomme = (p.surnom ?? "").trim() !== "";
        const espece = decor.especes.get(p.especeId) ?? "";
        const sous = el(
          doc,
          "span",
          "wm-boites__sous",
          p.enPension
            ? "En pension"
            : surnomme && espece !== ""
            ? `${espece} · Niv. ${p.niveau}`
            : `Niv. ${p.niveau}`,
        );
        const sexe = signeDuSexe(doc, p.sexe);
        if (sexe !== null && !p.enPension) sous.append(sexe);
        const texte = el(doc, "span", "wm-boites__place-texte");
        texte.append(el(doc, "span", "wm-boites__nom", nomAffiche(p, decor.especes)), sous);
        //  ANNONCÉ AU MARCHÉ (0153) : il reste à sa place et se joue, mais
        //  il peut partir au premier qui le demande. On le dit.
        const annonce = p.enPension ? null : annonceDuCarnet(p.auMarche);
        if (annonce !== null) {
          bouton.classList.add(`wm-boites__place--marche`);
          texte.append(marqueDuMarche(doc, annonce.sorte));
        }
        bouton.append(portrait(doc, decor, p.especeId, "wm-boites__portrait--equipe"), texte);
        if (p.id === choisi) bouton.setAttribute("aria-current", "true");
        bouton.disabled = p.enPension;
        bouton.addEventListener("click", () => {
          choisi = p.id;
          peindre();
        });
        aSaisir(bouton, p.id, !p.enPension);
        //  UNE PLACE OCCUPÉE REÇOIT AUSSI : `ranger()` échange les deux
        //  depuis la 0035, et c'est ce qu'on attend en lâchant un
        //  pokémon sur un autre.
        aRecevoir(bouton, () => ({ emplacement: "equipe", boiteNo: 0, position: place }));
      }
      li.append(bouton);
      equipe.append(li);
    }

    //  ── la boîte ouverte ─────────────────────────────────────────
    const dedans = c.pokemon.filter(
      (p) => p.emplacement === "boite" && p.boite === boiteOuverte,
    );
    const tous = c.pokemon.filter((p) => p.emplacement === "boite").length;
    const combien = combienDeBoites(c.dresseur);
    const remplissage = remplissageDesBoites(c.pokemon, combien, CASES_PAR_BOITE);
    //  LA BOÎTE OUVERTE SE NOMME AU-DESSUS DE SA GRILLE, avec son compte.
    const cherche = chercheQuelqueChose(critere);
    const trouves = cherche
      ? c.pokemon
        .filter((p) =>
          p.emplacement === "boite" &&
          correspond(
            p,
            decor.especes.get(p.especeId) ?? "",
            typesParEspece.get(p.especeId) ?? [],
            critere,
          )
        )
        .sort((a, b) => a.boite - b.boite || (a.place ?? 0) - (b.place ?? 0))
      : [];
    const titre = doc.querySelector("[data-wm-boites-titre]");
    const dansLesOeufs = !cherche && boiteOuverte === BOITE_DES_OEUFS;
    if (titre !== null) {
      titre.textContent = cherche
        ? "Recherche"
        : dansLesOeufs
        ? "Œufs"
        : `Boîte ${boiteOuverte}`;
    }
    const outils = doc.querySelector<HTMLElement>("[data-wm-boites-outils]");
    if (outils !== null) outils.hidden = dansLesOeufs;
    const remplie = doc.querySelector("[data-wm-boites-remplie]");
    if (remplie !== null) {
      const ici = remplissage.find((b) => b.numero === boiteOuverte);
      const n = oeufs?.mes.oeufs.length ?? 0;
      remplie.textContent = cherche
        ? `${trouves.length} résultat${trouves.length > 1 ? "s" : ""}`
        : dansLesOeufs
        ? `${n} œuf${n > 1 ? "s" : ""}`
        : ici === undefined
        ? ""
        : `${ici.pris} / ${ici.places}`;
    }
    const ditBoite = doc.querySelector("[data-wm-boites-dit]");
    if (ditBoite !== null) {
      //  LE TOTAL SUIT LE NOMBRE DE BOÎTES. Il disait « sur 90 places »
      //  en dur — trois fois trente — et il en annonçait trois alors
      //  que la base en donne quinze depuis la 0119.
      (ditBoite as HTMLElement).hidden = dansLesOeufs;
      ditBoite.textContent = tous === 0
        ? "Tes boîtes sont vides."
        : `${tous} Pokémon rangé${tous > 1 ? "s" : ""} sur ` +
          `${combien * CASES_PAR_BOITE} places.`;
    }

    /*  ── LES ONGLETS SE DESSINENT ICI, PLUS DANS LE GABARIT ────────

        « Fait une quinzaine de boîtes aussi + le taux de remplissage de
        chaque boîte » — 14 décembre.

        Ils étaient trois, écrits à la main dans `pages/carnet.html`.
        Quinze onglets dans une page qui a 128 000 caractères, c'est du
        poids pour rien et une vérité de plus à tenir d'accord avec la
        base. Le nombre vient de `carnet()` depuis la 0119.

        LE COMPTE SE LIT SUR L'ONGLET, et c'est tout l'objet de la
        demande : avec trois boîtes on les ouvrait toutes, avec quinze
        personne ne va cliquer quinze fois pour trouver où il reste de
        la place.

        L'ANCIEN GABARIT CONTINUE DE MARCHER : sans le conteneur, on
        repeint les onglets déjà là, comme avant. */
    const porteOnglets = doc.querySelector("[data-wm-boites-onglets]");
    if (porteOnglets !== null) {
      porteOnglets.textContent = "";
      for (const boite of remplissage) {
        const b = el(doc, "button", "wm-boites__boite");
        b.type = "button";
        b.setAttribute("data-wm-boites-onglet", String(boite.numero));
        b.setAttribute(
          "aria-pressed",
          !cherche && boite.numero === boiteOuverte ? "true" : "false",
        );
        if (boite.pleine) b.classList.add("wm-boites__boite--pleine");
        //  UN POINT SUR LES BOÎTES OÙ LA RECHERCHE A TROUVÉ QUELQUE CHOSE.
        if (trouves.some((p) => p.boite === boite.numero)) {
          b.classList.add("wm-boites__boite--trouve");
        }
        /*  ── TROIS MORCEAUX : LE NUMÉRO, LA JAUGE, LE COMPTE ───────

            Première version : quinze pastilles rondes portant « Boîte
            N » et « 12/30 ». « Je suis pas très fan de l'affichage des
            onglets des boîtes » — 14 décembre, et elle avait raison :
            le mot « Boîte » quinze fois, sur deux lignes de pastilles,
            pour dire ce que le numéro dit déjà.

            LA JAUGE PORTE LE REMPLISSAGE, le chiffre le confirme. Une
            barre se compare d'un coup d'œil sur quinze lignes — c'est
            exactement ce qu'on vient chercher : où reste-t-il de la
            place. Le chiffre reste écrit pour qui ne lit pas les
            barres.  */
        const jauge = el(doc, "span", "wm-boites__boite-jauge");
        const dedans = el(doc, "span");
        //  LE SEUL STYLE EN LIGNE DU CARNET, et il porte une mesure,
        //  pas une décision d'apparence : la largeur EST la donnée.
        dedans.style.width = `${Math.round((boite.pris / boite.places) * 100)}%`;
        jauge.append(dedans);
        jauge.setAttribute("aria-hidden", "true");
        b.append(
          el(doc, "span", "wm-boites__boite-n", String(boite.numero)),
          jauge,
          el(doc, "span", "wm-boites__boite-compte", String(boite.pris)),
        );
        //  LE NOM LU À VOIX HAUTE DIT LES DEUX CHOSES : « Boîte 3, 12
        //  sur 30 ». Deux `<span>` côte à côte se liraient « Boîte 3
        //  12 30 ».
        b.setAttribute(
          "aria-label",
          `Boîte ${boite.numero}, ${boite.pris} sur ${boite.places}`,
        );
        b.addEventListener("click", () => {
          boiteOuverte = boite.numero;
          viderLaRecherche();
          peindre();
        });
        /*  DÉPOSER SUR UN ONGLET RANGE DANS CETTE BOÎTE, à la première
            case libre. C'est le geste qui rend quinze boîtes
            utilisables : sans lui, ranger un pokémon dans la boîte 12
            demanderait d'ouvrir la 12, de revenir, de le choisir, et
            d'y retourner.

            UNE BOÎTE PLEINE NE REÇOIT PAS, et le dit. */
        aRecevoir(b, () => {
          const place = caseLibreDeLaBoite(c.pokemon, boite.numero);
          if (place === null) {
            motDuRangement = `La boîte ${boite.numero} est pleine.`;
            peindre();
            return null;
          }
          return { emplacement: "boite", boiteNo: boite.numero, position: place };
        });
        porteOnglets.append(b);
      }
      const n = oeufs?.mes.oeufs.length ?? 0;
      if (n > 0) {
        const b = el(doc, "button", "wm-boites__boite wm-boites__boite--oeufs");
        b.type = "button";
        b.setAttribute("data-wm-boites-onglet", "oeufs");
        b.setAttribute("aria-pressed", dansLesOeufs ? "true" : "false");
        b.setAttribute("aria-label", `Œufs, ${n}`);
        b.append(dessinDOeuf(doc), el(doc, "span", "wm-boites__boite-compte", String(n)));
        b.addEventListener("click", () => {
          boiteOuverte = BOITE_DES_OEUFS;
          choisi = null;
          viderLaRecherche();
          peindre();
        });
        porteOnglets.append(b);
      }
    } else {
      for (const b of doc.querySelectorAll("[data-wm-boites-onglet]")) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-wm-boites-onglet") === String(boiteOuverte) ? "true" : "false",
        );
      }
    }

    //  L'ACCUSÉ DE RANGEMENT, là où le geste a eu lieu. `aria-live`
    //  est sur le gabarit : la phrase arrive sans qu'on déplace le
    //  focus, ce qu'un glisser-déposer ne doit jamais faire.
    const mot = doc.querySelector("[data-wm-boites-mot]");
    if (mot !== null) mot.textContent = motDuRangement;

    grille.textContent = "";
    grille.toggleAttribute("data-wm-recherche", cherche);
    if (cherche) {
      //  LES RÉSULTATS DES QUINZE BOÎTES, chacun avec le numéro de la
      //  sienne. On choisit, puis on range depuis la fiche.
      for (const p of trouves) {
        const li = el(doc, "li");
        const bouton = el(doc, "button", "wm-boites__case");
        bouton.type = "button";
        bouton.setAttribute("aria-current", p.id === choisi ? "true" : "false");
        const niveau = el(doc, "span", "wm-boites__case-niveau", String(p.niveau));
        niveau.setAttribute("aria-hidden", "true");
        const ou = el(doc, "span", "wm-boites__case-boite", `B${p.boite}`);
        ou.setAttribute("aria-hidden", "true");
        bouton.append(sprite(doc, decor, p.especeId, ""), niveau, ou);
        bouton.setAttribute(
          "aria-label",
          `${nomAffiche(p, decor.especes)}, niveau ${p.niveau}, boîte ${p.boite}`,
        );
        bouton.addEventListener("click", () => {
          choisi = p.id;
          peindre();
        });
        aSaisir(bouton, p.id, !p.enPension);
        li.append(bouton);
        grille.append(li);
      }
      if (trouves.length === 0) {
        grille.append(
          el(doc, "li", "wm-boites__rien", "Aucun Pokémon ne répond à cette recherche."),
        );
      }
      peindreLeDetail();
      return;
    }
    if (dansLesOeufs && oeufs !== null) {
      const lesOeufs = oeufs.mes.oeufs;
      for (let place = 1; place <= Math.max(CASES_PAR_BOITE, lesOeufs.length); place++) {
        const o = lesOeufs[place - 1];
        const li = el(doc, "li");
        const bouton = el(doc, "button", "wm-boites__case");
        bouton.type = "button";
        if (o === undefined) {
          bouton.classList.add("wm-boites__case--vide");
          bouton.disabled = true;
          bouton.setAttribute("aria-label", `Case ${place}, libre`);
        } else {
          bouton.classList.add("wm-boites__case--oeuf", `wm-oeuf--${o.origine}`);
          bouton.setAttribute("aria-current", o.id === oeufChoisi ? "true" : "false");
          bouton.setAttribute("aria-label", titreDeLOeuf(o));
          bouton.append(dessinDOeuf(doc));
          bouton.addEventListener("click", () => {
            oeufChoisi = o.id;
            peindre();
          });
        }
        li.append(bouton);
        grille.append(li);
      }
      peindreLeDetail();
      return;
    }
    for (let place = 1; place <= CASES_PAR_BOITE; place++) {
      const p = dedans.find((x) => x.place === place);
      const li = el(doc, "li");
      const bouton = el(doc, "button", "wm-boites__case");
      bouton.type = "button";
      bouton.setAttribute(
        "aria-current",
        p !== undefined && p.id === choisi ? "true" : "false",
      );
      if (p === undefined) {
        bouton.classList.add("wm-boites__case--vide");
        bouton.setAttribute("aria-label", `Case ${place}, libre`);
        bouton.addEventListener("click", () => {
          if (choisi === null) return;
          void bouger(choisi, {
            emplacement: "boite",
            boiteNo: boiteOuverte,
            position: place,
          });
        });
        aRecevoir(bouton, () => ({
          emplacement: "boite",
          boiteNo: boiteOuverte,
          position: place,
        }));
      } else {
        const niveau = el(doc, "span", "wm-boites__case-niveau", String(p.niveau));
        niveau.setAttribute("aria-hidden", "true");
        bouton.append(sprite(doc, decor, p.especeId, ""), niveau);
        const annonce = p.enPension ? null : annonceDuCarnet(p.auMarche);
        bouton.setAttribute(
          "aria-label",
          `${nomAffiche(p, decor.especes)}, niveau ${p.niveau}` +
            (p.enPension ? ", en pension" : "") +
            (annonce === null ? "" : `, au marché ${annonceCourte(annonce)}`),
        );
        if (annonce !== null) {
          bouton.classList.add("wm-boites__case--marche");
          bouton.append(marqueDuMarche(doc, annonce.sorte, "wm-boites__case-marche"));
        }
        bouton.addEventListener("click", () => {
          choisi = p.id;
          peindre();
        });
        aSaisir(bouton, p.id, !p.enPension);
        //  SA CASE L'ATTEND (0138) : on ne dépose rien dessus. ET ON LE
        //  DIT EN TOUTES LETTRES : grisé seul, il avait l'air endormi.
        if (p.enPension) {
          bouton.classList.add("wm-boites__case--pension");
          bouton.append(el(doc, "span", "wm-boites__case-pension", "Pension"));
        } else {
          aRecevoir(bouton, () => ({
            emplacement: "boite",
            boiteNo: boiteOuverte,
            position: place,
          }));
        }
      }
      li.append(bouton);
      grille.append(li);
    }

    peindreLeDetail();
  };

  /** Ce que le serveur vient de dire, affiché sous les boutons.
   *
   *  PAS UNE ALERTE : une boîte modale au milieu d'un carnet qu'on
   *  consulte casse le fil. La phrase s'écrit là où le geste a eu
   *  lieu, et le prochain geste l'efface. */
  let dernierMot = "";

  /** Relit le carnet et repeint. Les deux listes sont remplacées EN
   *  PLACE : `c` est capturé par tout le reste de l'onglet, et lui
   *  substituer un autre objet laisserait les autres blocs sur
   *  l'ancien. */
  const relireEtRepeindre = async () => {
    const neuf = await attaques?.relire() ?? null;
    if (neuf !== null) {
      c.pokemon.length = 0;
      c.pokemon.push(...neuf.pokemon);
      c.sac.length = 0;
      c.sac.push(...neuf.sac);
    }
    //  LE PLAN A PU CHANGER (apprise, oubliée, CT) : on le redemande.
    //  L'ancien reste affiché en attendant, sans clignoter.
    plansDemandes.clear();
    apprendALaPlaceDe = null;
    peindre();
  };

  /** Les trois listes d'attaques d'un pokémon, prêtes à être posées. */
  const blocDesAttaques = (p: PokemonDuCarnet): HTMLElement[] => {
    //  TANT QUE LA 0091 N'EST PAS PASSÉE, la clé n'existe pas et on
    //  n'affiche RIEN — pas un bloc vide qui ferait croire à un
    //  pokémon sans attaques. Même règle que l'avatar de la 0084.
    if (p.capacites === undefined) return [];

    const sortie: HTMLElement[] = [];
    const titre = (mot: string) => el(doc, "p", "wm-boites__attaques-titre", mot);

    /*  ── LE GESTE EN COURS SUR LES CASES (0122, 15 décembre) ──────

        DEUX CHEMINS, COMME POUR LES POKÉMONS : le glisser-déposer, et
        le clic-puis-clic. Le second n'est pas une politesse — un
        glisser ne marche ni au doigt sur la plupart des navigateurs
        mobiles, ni au clavier, et la moitié des joueurs lit le carnet
        sur son téléphone. C'est écrit en toutes lettres dans le
        harnais des boîtes depuis le 14 décembre.

        `glisseAttaque` EN VARIABLE et pas dans le `dataTransfer` :
        Safari vide le transfert pendant `dragover`, et c'est la leçon
        du glisser-déposer des boîtes, payée le même jour. */
    const demander = async (de: number, vers: number) => {
      const a = p.capacites?.find((x) => x.position === de);
      const prevu = cePlacementDonne(p.capacites, de, vers);
      if (a === undefined || prevu === null || attaques?.deplacer === undefined) return;
      const fait = await attaques.deplacer(p.id, de, vers);
      dernierMot = fait === undefined
        ? `${a.nom} n'a pas pu être déplacée. Recharge la page.`
        : motDuDeplacement(a.nom, vers, fait.echange);
      await relireEtRepeindre();
    };

    //  ── les quatre cases ─────────────────────────────────────────
    sortie.push(titre("Ses attaques"));
    const liste = el(doc, "ul", "wm-boites__attaques");
    const bougeable = attaques?.deplacer !== undefined;
    for (let i = 1; i <= 4; i++) {
      const a = p.capacites.find((x) => x.position === i);
      const li = el(doc, "li", "wm-boites__attaque");
      li.setAttribute("data-wm-case", String(i));
      if (a === undefined) {
        li.classList.add("wm-boites__attaque--vide");
        li.append(el(doc, "span", "wm-boites__attaque-nom", "Case libre"));
      } else {
        li.setAttribute("data-wm-type", a.type);
        li.append(
          el(doc, "span", "wm-boites__attaque-nom", a.nom),
          el(doc, "span", "wm-boites__attaque-chiffres", ligneDeChiffres(a)),
        );
        //  OUBLIER : UN BOUTON PAR CASE PLEINE, et il porte le nom de
        //  ce qu'on perd. La 0122 refuse la dernière ; `peutOublier`
        //  redit le même refus pour que le bouton soit gris AVANT le
        //  clic, et `pourquoiPasOublier` l'écrit dans l'étiquette —
        //  un bouton gris sans explication se lit comme une panne.
        if (attaques?.oublier !== undefined) {
          const possible = peutOublier(p.capacites, i);
          const o = el(doc, "button", "wm-boites__attaque-oubli", "Oublier");
          o.type = "button";
          o.disabled = !possible;
          o.setAttribute(
            "aria-label",
            possible ? `Oublier ${a.nom}` : pourquoiPasOublier(p.capacites, i) ?? "",
          );
          if (!possible) o.title = pourquoiPasOublier(p.capacites, i) ?? "";
          o.addEventListener("click", (e) => {
            e.stopPropagation();
            void (async () => {
              o.disabled = true;
              const nom = await attaques.oublier!(p.id, i);
              dernierMot = nom === undefined
                ? `${a.nom} n'a pas pu être oubliée. Recharge la page.`
                : nom === null
                ? "Cette case était déjà vide."
                : motDeLOubli(nom);
              await relireEtRepeindre();
            })();
          });
          li.append(o);
        }
      }

      if (bougeable) {
        li.classList.add("wm-boites__attaque--bougeable");
        if (a !== undefined) {
          li.draggable = true;
          li.addEventListener("dragstart", (e) => {
            glisseAttaque = i;
            li.classList.add("wm-boites__attaque--prise");
            (e as DragEvent).dataTransfer?.setData("text/plain", String(i));
          });
          li.addEventListener("dragend", () => {
            glisseAttaque = null;
            li.classList.remove("wm-boites__attaque--prise");
            for (const v of liste.querySelectorAll(".wm-boites__attaque--visee")) {
              v.classList.remove("wm-boites__attaque--visee");
            }
          });
        }
        li.addEventListener("dragover", (e) => {
          if (glisseAttaque === null || glisseAttaque === i) return;
          e.preventDefault();
          li.classList.add("wm-boites__attaque--visee");
        });
        li.addEventListener("dragleave", () => {
          li.classList.remove("wm-boites__attaque--visee");
        });
        li.addEventListener("drop", (e) => {
          e.preventDefault();
          const de = glisseAttaque;
          glisseAttaque = null;
          li.classList.remove("wm-boites__attaque--visee");
          if (de !== null) void demander(de, i);
        });

        //  LE CLIC-PUIS-CLIC. Premier clic sur une case pleine : on la
        //  prend. Second clic ailleurs : on la pose. Un second clic sur
        //  la même case repose — sinon on reste coincé.
        li.addEventListener("click", () => {
          if (prisAttaque === null) {
            if (a === undefined) return;
            prisAttaque = i;
            peindreLeDetail();
            return;
          }
          const de = prisAttaque;
          prisAttaque = null;
          if (de === i) {
            peindreLeDetail();
            return;
          }
          void demander(de, i);
        });
        if (prisAttaque === i) li.classList.add("wm-boites__attaque--prise");
      }
      liste.append(li);
    }
    sortie.push(liste);
    if (bougeable) {
      sortie.push(el(
        doc,
        "p",
        "wm-boites__dit",
        prisAttaque === null
          ? "Glisse une attaque pour changer son ordre, ou clique-la puis clique sa nouvelle case."
          : "Clique la case où tu veux la poser.",
      ));
    }

    /*  ── CE QU'IL APPRENDRA (0122) ────────────────────────────────

        « J'aimerais bien afficher toujours les capacités que l'on peut
        apprendre » — 22 décembre. Le plan se demande à l'ouverture de
        la fiche, une fois par Pokémon : la réponse est gardée tant que
        la page est ouverte. */
    if (attaques?.aVenir !== undefined) {
      sortie.push(titre("Ce qu'il apprend en montant"));
      if (!plansDemandes.has(p.id)) {
        plansDemandes.add(p.id);
        const aVenir = attaques.aVenir;
        void (async () => {
          plans.set(p.id, lirePlan(await aVenir(p.id)));
          if (choisi === p.id) peindreLeDetail();
        })();
      }
      const plan = plans.get(p.id);
      if (plan === undefined) {
        sortie.push(el(doc, "p", "wm-boites__dit", "Un instant…"));
      } else if (plan.length === 0) {
        sortie.push(el(
          doc,
          "p",
          "wm-boites__dit",
          "Son espèce n'apprend rien par la montée de niveau. Les CT restent possibles.",
        ));
      } else {
        const liste = el(doc, "ul", "wm-boites__plan-capacites");
        for (const c of planTrie(plan)) {
          const li = el(doc, "li", "wm-boites__plan-ligne");
          li.setAttribute("data-wm-etat", c.etat);
          if (c.type !== "") li.setAttribute("data-wm-type", c.type);
          li.append(
            el(doc, "span", "wm-boites__plan-niveau", `Niv. ${c.niveau}`),
            el(doc, "span", "wm-boites__plan-nom", c.nom),
          );
          liste.append(li);
          if (c.etat !== "apprenable") {
            li.append(el(doc, "span", "wm-boites__plan-etat", MOT_DE_L_ETAT[c.etat] ?? ""));
            continue;
          }

          /*  « APPRENABLE » EST UN BOUTON (0151, 23 décembre). C'était
              une étiquette : elle annonçait un geste que rien ne
              permettait de faire.

              UNE CASE LIBRE : elle s'y pose, en un clic. QUATRE CASES
              PRISES : le clic ouvre le choix, et chaque bouton nomme ce
              qu'on perd — comme pour une capacité en attente. */
          const poser = async (b: HTMLButtonElement, i: number) => {
            b.disabled = true;
            const fait = await attaques.apprendre(p.id, c.capaciteId, i);
            dernierMot = fait
              ? `${c.nom} est en case ${i}.`
              : `${c.nom} n'a pas pu être apprise. Recharge la page.`;
            await relireEtRepeindre();
          };
          const libre = [1, 2, 3, 4].find((i) => !p.capacites!.some((x) => x.position === i));
          const ouvert = libre === undefined && apprendALaPlaceDe === c.capaciteId;
          const b = el(
            doc,
            "button",
            "wm-boites__plan-apprendre",
            ouvert ? "Annuler" : "Apprendre",
          );
          b.type = "button";
          b.setAttribute("aria-label", ouvert ? "Annuler" : `Apprendre ${c.nom}`);
          if (libre === undefined) b.setAttribute("aria-expanded", String(ouvert));
          b.addEventListener("click", () => {
            if (libre !== undefined) {
              void poser(b, libre);
              return;
            }
            apprendALaPlaceDe = ouvert ? null : c.capaciteId;
            peindreLeDetail();
          });
          li.append(b);
          if (!ouvert) continue;

          const choix = el(doc, "li", "wm-boites__remplacer wm-boites__plan-choix");
          for (const prise of [...p.capacites].sort((x, y) => x.position - y.position)) {
            const r = el(doc, "button", "wm-carnet__bouton", `Remplacer ${prise.nom}`);
            r.type = "button";
            r.addEventListener("click", () => void poser(r, prise.position));
            choix.append(r);
          }
          liste.append(choix);
        }
        sortie.push(liste);
      }
    }

    //  ── ce qui attend une place ──────────────────────────────────
    //
    //  UN BOUTON PAR CASE, et le nom de ce qu'on perd écrit dessus :
    //  « Remplacer Charge ». La 0087 refuse d'oublier à la place du
    //  joueur ; l'écran ne doit pas non plus lui faire oublier sans
    //  qu'il lise quoi.
    for (const a of p.enAttente ?? []) {
      sortie.push(titre(`${a.nom} attend une place`));
      sortie.push(el(doc, "p", "wm-boites__dit", ligneDeChiffres(a)));
      if (attaques === undefined) continue;
      const choix = el(doc, "div", "wm-boites__remplacer");
      for (let i = 1; i <= 4; i++) {
        const prise = p.capacites.find((x) => x.position === i);
        const b = el(
          doc,
          "button",
          "wm-carnet__bouton",
          prise === undefined ? `Case ${i}` : `Remplacer ${prise.nom}`,
        );
        b.type = "button";
        b.addEventListener("click", () => {
          void (async () => {
            b.disabled = true;
            const fait = await attaques.apprendre(p.id, a.id, i);
            dernierMot = fait
              ? `${a.nom} est en case ${i}.`
              : `${a.nom} n'a pas pu être posée. Recharge la page.`;
            await relireEtRepeindre();
          })();
        });
        choix.append(b);
      }
      sortie.push(choix);
    }

    //  ── les CT du sac ────────────────────────────────────────────
    const ct = p.ctPossibles ?? [];
    if (ct.length > 0) {
      sortie.push(titre("Les CT de ton sac qu'il peut apprendre"));
      const rangee = el(doc, "div", "wm-boites__ct");
      for (const m of ct) {
        const b = el(
          doc,
          "button",
          "wm-carnet__bouton",
          `CT${String(m.numero).padStart(2, "0")} — ${m.nom}`,
        );
        b.type = "button";
        b.setAttribute("data-wm-type", m.type);
        if (attaques === undefined) b.disabled = true;
        b.addEventListener("click", () => {
          void (async () => {
            if (attaques === undefined) return;
            b.disabled = true;
            const r = await attaques.utiliserUneCt(p.id, m.numero);
            dernierMot = r === null
              ? "La CT n'a pas pu être utilisée. Recharge la page."
              : r.apprise
              ? `${m.nom} est apprise.`
              : r.raison === "A_CHOISIR"
              ? `${m.nom} attend une place : choisis laquelle tu remplaces.`
              : `${m.nom} a été refusée (${r.raison ?? "sans raison dite"}).`;
            await relireEtRepeindre();
          })();
        });
        rangee.append(b);
      }
      sortie.push(rangee);
      //  LA CT SE CONSOMME, et le dire AVANT le clic vaut mieux que de
      //  le découvrir après : c'est entre mille et cent mille
      //  pokédollars.
      sortie.push(el(
        doc,
        "p",
        "wm-boites__dit",
        "Une CT se consomme en l'utilisant.",
      ));
    }

    if (dernierMot !== "") {
      sortie.push(el(doc, "p", "wm-boites__dit wm-boites__dit--fort", dernierMot));
    }
    return sortie;
  };

  /*  ── LE NOM, ET LE SURNOM QUI SE CHANGE (14 décembre) ────────────

      « Permet aussi l'édition du surnom. »

      LE CHAMP REMPLACE LE NOM, il ne s'ajoute pas en dessous. Un
      formulaire ouvert en permanence dans un panneau de détail prend
      la place de ce qu'on est venu lire ; un nom qu'on peut cliquer
      pour l'écrire est la forme qu'on connaît partout ailleurs.

      PAS DE BOUTON « VALIDER » SÉPARÉ DU CHAMP : Entrée enregistre,
      Échap annule, et le bouton est là pour ceux qui ne le savent pas.
      C'est la même décision que le glisser-déposer des boîtes — « dans
      un glisser-déposer, un bouton de validation est une faute ».

      LE COMPTEUR DESCEND PENDANT LA FRAPPE. La base refuse au-delà de
      trente ; l'écran le dit avant qu'on ait fini d'écrire, ce qui est
      la seule différence utile entre les deux bornes.

      SANS `renommer`, ON N'AFFICHE PAS LE BOUTON. L'onglet se monte
      aussi dans les harnais et dans les pages qui n'ont pas de
      laissez-passer : un bouton qui ne peut rien faire est pire que
      pas de bouton. */
  let enTrainDeRenommer = false;

  /*  ── L'ÉTAT DES CAPACITÉS (0122, 15 décembre) ──────────────────

      TROIS VARIABLES, ET AUCUNE N'EST DE L'ÉTAT DE DONNÉES : ce sont
      des gestes en cours. Elles vivent ici, dans la fermeture de
      l'onglet, et pas dans `c.pokemon` — le carnet relu par
      `relireEtRepeindre` ne doit pas les écraser.  */
  /** La case qu'on est en train de glisser, ou `null`. En variable et
   *  pas dans le `dataTransfer` : Safari le vide pendant `dragover`. */
  let glisseAttaque: number | null = null;
  /** La case prise au premier clic, pour le chemin sans glisser. */
  let prisAttaque: number | null = null;
  /** Le plan d'apprentissage affiché, et de QUI : sans le pokémon, on
   *  montrerait celui du précédent après un changement de sélection. */
  //  LE PLAN DE CHAQUE POKÉMON OUVERT, et ceux déjà demandés : un seul
  //  appel par Pokémon tant que la page vit.
  const plans = new Map<string, CapaciteDuPlan[]>();
  const plansDemandes = new Set<string>();

  /*  ── ÉVOLUER, SUR SA FICHE (0189) ─────────────────────────────────

      Chaque forme qu'il peut prendre, ce qu'il faut pour y arriver, et
      un bouton quand tout est réuni. LA BASE DIT CE QUI MANQUE : le sac,
      les étoiles, le niveau où il les a eues, l'heure de Rhode. On la
      lit une fois par Pokémon et par espèce : une évolution change
      l'espèce, et la liste avec.  */
  const cheminsLus = new Map<string, CheminsDuPokemon | "attend">();
  const blocDEvolution = (p: PokemonDuCarnet): HTMLElement[] => {
    if (attaques?.evolutions === undefined || attaques.evoluer === undefined) return [];
    const formes = decor.evolutions.get(p.especeId) ?? [];
    if (formes.length === 0) return [];
    const clef = `${p.id}:${p.especeId}:${p.niveau}`;
    const bloc = el(doc, "section", "wm-boites__evolution");
    bloc.setAttribute("data-wm-boites-evolution", "");
    bloc.append(el(doc, "p", "wm-boites__attaques-titre", "Évoluer"));
    const lu = cheminsLus.get(clef);
    if (lu === undefined) {
      cheminsLus.set(clef, "attend");
      void attaques.evolutions(p.id).then((brut) => {
        cheminsLus.set(clef, lireLesChemins(brut));
        if (choisi === p.id) peindreLeDetail();
      });
    }
    if (lu === undefined || lu === "attend") {
      bloc.append(el(doc, "p", "wm-boites__dit", "Un instant…"));
      return [bloc];
    }
    if (lu.empeche !== null) {
      bloc.append(el(doc, "p", "wm-boites__dit", manqueEnClair(lu.empeche)));
    }
    bloc.append(...blocDeLObjetTenu(p, lu));
    const liste = el(doc, "ul", "wm-boites__evolution-liste");
    for (const ch of lu.chemins) {
      const li = el(doc, "li", "wm-boites__evolution-forme");
      li.append(
        sprite(doc, decor, ch.vers, "wm-boites__evolution-sprite"),
      );
      const txt = el(doc, "div", "wm-boites__evolution-texte");
      txt.append(
        el(doc, "strong", "wm-boites__evolution-nom", ch.nom),
        el(doc, "span", "wm-boites__evolution-condition", conditionEnClair(ch)),
      );
      if (ch.manque !== null) {
        txt.append(el(doc, "span", "wm-boites__evolution-manque", manqueEnClair(ch.manque)));
      }
      li.append(txt);
      if (ch.manque === null && lu.empeche === null) {
        const b = el(
          doc,
          "button",
          "wm-carnet__bouton wm-carnet__bouton--plein",
          `En ${ch.nom} →`,
        );
        b.type = "button";
        b.setAttribute("data-wm-boites-evoluer", String(ch.vers));
        b.setAttribute(
          "aria-label",
          `Faire évoluer ${nomAffiche(p, decor.especes)} en ${ch.nom}`,
        );
        b.addEventListener("click", () => {
          b.disabled = true;
          void (async () => {
            const avant = nomAffiche(p, decor.especes);
            const r = await attaques.evoluer!(p.id, ch.vers);
            dernierMot = r === null
              ? "L'évolution n'a pas pu se faire. Recharge la page."
              : r.evolue
              ? `${avant} évolue en ${r.nom ?? ch.nom} !`
              : manqueEnClair(r.raison ?? "");
            cheminsLus.clear();
            await relireEtRepeindre();
          })();
        });
        li.append(b);
      }
      liste.append(li);
    }
    bloc.append(liste);
    return [bloc];
  };
  /** Ce qu'il tient, et ce qu'on peut lui faire tenir pour l'échange
   *  (0198). La base décide ; ici, on ne montre que l'utile. */
  const blocDeLObjetTenu = (p: PokemonDuCarnet, lu: CheminsDuPokemon): HTMLElement[] => {
    if (attaques?.tenir === undefined || attaques.reprendre === undefined) return [];
    const nomDe = (id: number): string =>
      decor.objets.find((o) => o.id === id)?.nom ?? `objet n° ${id}`;
    const tenu = lu.objetTenu;
    const offres = objetsATenirPourLEchange(p, decor.evolutions, c.sac, tenu?.id ?? null);
    if (tenu === null && offres.length === 0) return [];
    const zone = el(doc, "div", "wm-boites__tenu");
    zone.setAttribute("data-wm-boites-tenu", tenu === null ? "" : String(tenu.id));
    const geste = async (
      fait: Promise<{ fait: boolean; raison?: string } | null>,
      bien: string,
    ): Promise<void> => {
      const r = await fait;
      dernierMot = r === null
        ? "L'objet n'a pas pu changer de main. Recharge la page."
        : r.fait
        ? bien
        : manqueEnClair(r.raison ?? "");
      cheminsLus.clear();
      await relireEtRepeindre();
    };
    if (tenu !== null) {
      zone.append(el(doc, "p", "wm-boites__dit", `Il tient ${tenu.nom}.`));
      const b = el(doc, "button", "wm-carnet__bouton", "Le reprendre");
      b.type = "button";
      b.setAttribute("data-wm-boites-reprendre", "");
      b.addEventListener("click", () => {
        b.disabled = true;
        void geste(attaques.reprendre!(p.id), `${tenu.nom} est de retour dans ton sac.`);
      });
      zone.append(b);
    }
    for (const id of offres) {
      const nom = nomDe(id);
      const b = el(doc, "button", "wm-carnet__bouton", `Lui faire tenir ${nom}`);
      b.type = "button";
      b.setAttribute("data-wm-boites-tenir", String(id));
      b.addEventListener("click", () => {
        b.disabled = true;
        void geste(
          attaques.tenir!(p.id, id),
          `${nomAffiche(p, decor.especes)} tient ${nom}.`,
        );
      });
      zone.append(b);
    }
    return [zone];
  };
  /** La capacité « apprenable » dont on choisit la place, quatre cases
   *  prises. */
  let apprendALaPlaceDe: number | null = null;

  const blocDuNom = (p: PokemonDuCarnet): Node[] => {
    const espece = decor.especes.get(p.especeId) ?? "ce Pokémon";

    if (!enTrainDeRenommer) {
      /*  LE BOUTON EST LE FRÈRE DU NOM, PAS SON ENFANT.

          C'est un défaut payé le 15 décembre, et il est instructif :
          la première version mettait le bouton DANS `.wm-boites__detail-nom`.
          Le harnais lit ce nœud avec `textContent` depuis des
          semaines — il s'est mis à lire « EnBoiteRenommer », et le
          contrôle du détail est tombé alors que rien de ce qu'il
          mesurait n'avait changé.

          La réparation n'était pas d'assouplir le contrôle. Un nœud
          qui porte un nom doit porter LE NOM ; c'est la ligne qui
          porte les deux. */
      const ligne = el(doc, "div", "wm-boites__nom-ligne");
      ligne.append(el(doc, "p", "wm-boites__detail-nom", nomAffiche(p, decor.especes)));
      //  AVEC UN SURNOM, L'ESPÈCE RESTE ÉCRITE à côté, en petit : « Caillou
      //  · Onix ». Le surnom seul faisait oublier ce qu'on regardait.
      if ((p.surnom ?? "").trim() !== "") {
        ligne.append(el(doc, "span", "wm-boites__detail-espece", espece));
      }
      if (renommer !== undefined) {
        const changer = el(doc, "button", "wm-boites__renommer");
        changer.type = "button";
        changer.textContent = p.surnom === null || p.surnom === "" ? "Surnommer" : "Renommer";
        //  L'ÉTIQUETTE NOMME LE POKÉMON : dans une liste de boutons lue
        //  au lecteur d'écran, trois « Renommer » de suite ne disent
        //  pas lequel.
        changer.setAttribute("aria-label", `Renommer ${nomAffiche(p, decor.especes)}`);
        changer.addEventListener("click", () => {
          enTrainDeRenommer = true;
          dernierMot = "";
          peindreLeDetail();
          detail.querySelector<HTMLInputElement>("[data-wm-surnom]")?.select();
        });
        ligne.append(changer);
      }
      return [ligne];
    }

    const forme = el(doc, "div", "wm-boites__surnom");
    const champ = doc.createElement("input");
    champ.type = "text";
    champ.className = "wm-boites__surnom-champ";
    champ.value = p.surnom ?? "";
    champ.setAttribute("data-wm-surnom", "");
    champ.setAttribute("aria-label", `Surnom de ${espece}`);
    //  `maxLength` N'EST PAS LA BORNE, c'est une commodité : il empêche
    //  de taper au-delà, mais un collage le contourne sur certains
    //  navigateurs. Le vrai refus est dans `trop()` et dans la base.
    champ.maxLength = SURNOM_MAXIMUM;
    champ.placeholder = espece;

    const compteur = el(doc, "span", "wm-boites__surnom-compteur");
    const boutons = el(doc, "div", "wm-boites__surnom-boutons");
    const garder = el(doc, "button", "wm-carnet__bouton wm-carnet__bouton--plein");
    garder.type = "button";
    garder.textContent = "Enregistrer";
    const laisser = el(doc, "button", "wm-carnet__bouton");
    laisser.type = "button";
    laisser.textContent = "Annuler";

    const rafraichir = () => {
      const reste = restant(champ.value);
      compteur.textContent = String(reste);
      compteur.classList.toggle("wm-boites__surnom-compteur--trop", reste < 0);
      garder.disabled = trop(champ.value);
    };

    const fermer = () => {
      enTrainDeRenommer = false;
      peindreLeDetail();
    };

    const envoyer = () => {
      if (trop(champ.value)) return;
      //  ON N'APPELLE PAS LA BASE POUR RIEN : ouvrir le champ et le
      //  refermer sans rien taper ne doit rien écrire.
      if (!aChange(champ.value, p.surnom)) {
        fermer();
        return;
      }
      const demande = demandeDeRenommage(p.id, champ.value);
      garder.disabled = true;
      void (async () => {
        const rendu = await renommer!(demande.pokemonId, demande.surnom);
        if (rendu === undefined) {
          dernierMot = "Le surnom n'a pas pu être enregistré. Réessaie dans un moment.";
          garder.disabled = false;
          return;
        }
        //  CE QUE LA BASE A GARDÉ, pas ce qui a été tapé : c'est elle
        //  qui a fait le ménage, et c'est la seule façon de le voir.
        p.surnom = rendu;
        dernierMot = motDuRenommage(espece, rendu);
        fermer();
      })();
    };

    champ.addEventListener("input", rafraichir);
    champ.addEventListener("keydown", (e) => {
      const touche = (e as KeyboardEvent).key;
      if (touche === "Enter") {
        e.preventDefault();
        envoyer();
      } else if (touche === "Escape") {
        e.preventDefault();
        fermer();
      }
    });
    garder.addEventListener("click", envoyer);
    laisser.addEventListener("click", fermer);

    boutons.append(garder, laisser);
    forme.append(champ, compteur, boutons);
    rafraichir();
    //  LA RÈGLE SOUS LE CHAMP, comme celle des boîtes : elle répond à
    //  « est-ce que je peux l'enlever ? », qui est la question suivante.
    return [
      forme,
      el(
        doc,
        "p",
        "wm-boites__dit",
        `Laisse le champ vide pour revenir à ${espece}.`,
      ),
    ];
  };

  /** La fiche d'un œuf : d'où il vient, quand il a été trouvé, et
   *  quand il pourra éclore. */
  const peindreLOeuf = () => {
    const o = oeufs?.mes.oeufs.find((x) => x.id === oeufChoisi);
    detail.toggleAttribute("data-wm-ouvert", o !== undefined);
    if (o === undefined || oeufs === null) {
      detail.append(el(doc, "p", "wm-boites__dit", "Choisis un œuf."));
      return;
    }
    const fermer = el(doc, "button", "wm-boites__fermer", "Fermer");
    fermer.type = "button";
    fermer.addEventListener("click", () => {
      oeufChoisi = null;
      peindre();
    });
    detail.append(fermer);
    const tete = el(doc, "div", `wm-boites__tete wm-oeuf--${o.origine}`);
    const grand = el(doc, "span", "wm-boites__oeuf-grand");
    grand.append(dessinDOeuf(doc));
    const texte = el(doc, "div", "wm-boites__tete-texte");
    texte.append(el(doc, "p", "wm-boites__detail-nom", titreDeLOeuf(o)));
    tete.append(grand, texte);
    detail.append(tete);
    const faits = el(doc, "dl", "wm-boites__faits");
    const fait = (mot: string, valeur: string) => {
      const ligne = el(doc, "div");
      ligne.append(el(doc, "dt", undefined, mot), el(doc, "dd", undefined, valeur));
      faits.append(ligne);
    };
    const d = provenanceDeLOeuf(o, oeufs.noms);
    if (d !== null) {
      fait(o.origine === "sauvage" ? "Zone" : "Parent", d.replace(/^Mère : /, ""));
    }
    const quand = trouveLe(o);
    if (quand !== null) fait("Trouvé le", quand.replace(/^Trouvé le /, ""));
    detail.append(faits);
    detail.append(el(
      doc,
      "p",
      "wm-boites__dit",
      pourquoiPasEncore(o, oeufs.mes) ??
        "Il peut éclore : demande-le depuis le sujet de la pension.",
    ));
    const ligne = el(doc, "p", "wm-boites__oeuf-lien");
    const lien = el(doc, "a", "wm-carnet__ailleurs", "La pension →");
    lien.href = "/f18-station-service";
    ligne.append(lien);
    detail.append(ligne);
  };

  const peindreLeDetail = () => {
    detail.textContent = "";
    const p = c.pokemon.find((x) => x.id === choisi);
    if (p === undefined && boiteOuverte === BOITE_DES_OEUFS && oeufs !== null) {
      peindreLOeuf();
      return;
    }
    //  AU TÉLÉPHONE, LA FICHE S'OUVRE PAR-DESSUS quand un Pokémon est
    //  choisi, et ce bouton la referme. Ailleurs, la feuille le cache.
    detail.toggleAttribute("data-wm-ouvert", p !== undefined);
    if (p === undefined) {
      detail.append(el(doc, "p", "wm-boites__dit", "Choisis un Pokémon pour le déplacer."));
      return;
    }
    const fermer = el(doc, "button", "wm-boites__fermer", "Fermer");
    fermer.type = "button";
    fermer.addEventListener("click", () => {
      choisi = null;
      peindre();
    });
    detail.append(fermer);
    //  ── LA TÊTE : LE PORTRAIT, LE NOM, ET CE QUI LE DIT D'UN COUP ─
    const tete = el(doc, "div", "wm-boites__tete");
    const texte = el(doc, "div", "wm-boites__tete-texte");
    const etiquettes = el(doc, "div", "wm-boites__etiquettes");
    etiquettes.append(el(doc, "span", "wm-boites__niveau", `Niv. ${p.niveau}`));
    const sexe = signeDuSexe(doc, p.sexe);
    if (sexe !== null) etiquettes.append(sexe);
    etiquettes.append(pastillesDeType(doc, typesDe(decor, p.especeId)));
    texte.append(...blocDuNom(p), etiquettes);
    tete.append(portrait(doc, decor, p.especeId, "wm-boites__portrait--detail"), texte);
    detail.append(tete);

    const faits = el(doc, "dl", "wm-boites__faits");
    const fait = (mot: string, valeur: string) => {
      const ligne = el(doc, "div");
      ligne.append(el(doc, "dt", undefined, mot), el(doc, "dd", undefined, valeur));
      faits.append(ligne);
    };
    //  D'OÙ IL VIENT (0134) : « Attrapé le » n'est vrai que d'une
    //  capture. Un œuf éclos, un fossile, un starter le disent autrement.
    const origine = origineDite(p.origine);
    if (origine.mot !== null) fait("Origine", origine.mot);
    fait(origine.date, p.captureLe === null ? "—" : jour(p.captureLe));
    //  LE LIEU DE CAPTURE N'EST PAS STOCKÉ : la base garde le SUJET
    //  (`capture_dans`), pas la zone. La planche 72 l'avait relevé comme
    //  une divergence ; tant qu'elle n'est pas comblée, on montre la
    //  scène, qui est vraie, plutôt qu'un lieu qu'on devinerait.
    //  LA SCÈNE N'EXISTE QUE POUR UNE CAPTURE : pour un œuf, la base
    //  garde un numéro de MESSAGE dans la même colonne, pas un sujet.
    if (p.captureDans !== null && (p.origine === undefined || p.origine === "capture")) {
      const ligne = el(doc, "div");
      const dd = el(doc, "dd");
      const a = el(doc, "a", undefined, "la scène");
      a.href = adresseDuSujet(p.captureDans);
      dd.append(a);
      ligne.append(el(doc, "dt", undefined, "Dans"), dd);
      faits.append(ligne);
    }
    detail.append(faits);
    detail.append(...blocDEvolution(p));
    detail.append(...blocDesAttaques(p));

    const annonce = p.enPension ? null : annonceDuCarnet(p.auMarche);
    if (annonce !== null) {
      const dit = el(
        doc,
        "p",
        "wm-boites__dit wm-boites__dit--marche",
        annonceDite(annonce) + " ",
      );
      const lien = el(doc, "a", "wm-carnet__ailleurs", "Voir l'annonce →");
      lien.href = `${adresseDuSujet(annonce.sujetId)}#${annonce.messageId}`;
      dit.append(lien);
      detail.append(dit);
    }

    if (p.enPension) {
      detail.append(el(
        doc,
        "p",
        "wm-boites__dit",
        p.emplacement === "equipe"
          ? "Il est en pension : il garde sa place dans l'équipe jusqu'à ce que tu le récupères."
          : `Il est en pension : il garde sa case dans la boîte ${p.boite} jusqu'à ce que tu le récupères.`,
      ));
      return;
    }

    /*  ── RANGER DANS UNE AUTRE BOÎTE (22 décembre) ──────────────

        « Je voudrais aussi passer un pokémon d'une boîte à l'autre,
        comment je fais ? » Le glisser sur le numéro d'une boîte le
        faisait déjà, mais rien ne le disait. La fiche propose la boîte,
        et la boîte ouverte d'abord. Une boîte pleine est grisée. */
    const remplissage = remplissageDesBoites(
      c.pokemon,
      combienDeBoites(c.dresseur),
      CASES_PAR_BOITE,
    );
    const vers = el(doc, "div", "wm-boites__vers");
    const choix = doc.createElement("select");
    choix.className = "wm-boites__vers-boite";
    choix.setAttribute("aria-label", "Boîte où le ranger");
    for (const b of remplissage) {
      const o = doc.createElement("option");
      o.value = String(b.numero);
      o.textContent = `Boîte ${b.numero} · ${b.pris}/${b.places}`;
      o.disabled = b.pleine || (p.emplacement === "boite" && p.boite === b.numero);
      choix.append(o);
    }
    const parDefaut = remplissage.find((b) =>
      b.numero === boiteOuverte && !b.pleine &&
      !(p.emplacement === "boite" && p.boite === b.numero)
    ) ?? remplissage.find((b) =>
      !b.pleine && !(p.emplacement === "boite" && p.boite === b.numero)
    );
    if (parDefaut !== undefined) choix.value = String(parDefaut.numero);
    const ranger = el(doc, "button", "wm-carnet__bouton", "Ranger →");
    ranger.type = "button";
    ranger.setAttribute("data-wm-boites-bouger", "");
    ranger.disabled = parDefaut === undefined;
    ranger.addEventListener("click", () => {
      const n = Number(choix.value);
      const libre = caseLibreDeLaBoite(c.pokemon, n);
      if (libre === null) return;
      void bouger(p.id, { emplacement: "boite", boiteNo: n, position: libre });
    });
    vers.append(el(doc, "span", "wm-boites__vers-mot", "Ranger dans"), choix, ranger);

    if (p.emplacement === "equipe") {
      detail.append(vers);
      detail.append(el(
        doc,
        "p",
        "wm-boites__dit",
        "Il ira à la première case libre. Tu peux aussi le glisser sur une case vide, ou sur le numéro d'une boîte.",
      ));
      return;
    }

    const libre = placeLibreDeLEquipe(c.pokemon);
    const bouton = el(doc, "button", "wm-carnet__bouton wm-carnet__bouton--plein");
    bouton.type = "button";
    bouton.setAttribute("data-wm-boites-equipe-vers", "");
    bouton.textContent = "Mettre dans l'équipe →";
    bouton.disabled = libre === null;
    bouton.addEventListener("click", () => {
      if (libre === null) return;
      void bouger(p.id, { emplacement: "equipe", boiteNo: 0, position: libre });
    });
    detail.append(bouton);
    detail.append(el(
      doc,
      "p",
      "wm-boites__dit",
      libre === null
        ? "Ton équipe est au complet. Range-en un d'abord."
        : "Une place est libre, tu peux la prendre tout de suite.",
    ));
    detail.append(vers);
  };

  /** Le déplacement, et ce qu'on fait de l'état local après.
   *
   *  ON NE REPEINT QU'APRÈS LA RÉPONSE DU SERVEUR. Déplacer la case
   *  tout de suite serait plus vif, et montrerait un rangement que la
   *  base vient peut-être de refuser — « un appel bricolé ne passe
   *  pas » vaut aussi pour un appel honnête qui arrive trop tard. */
  const bouger: Rangeur = async (id, vers) => {
    const avantLui = c.pokemon.find((x) => x.id === id);
    const fait = await ranger(id, vers);
    /*  ── CE QUI S'EST PASSÉ, ÉCRIT SOUS LES BOÎTES ─────────────────

        « Est-ce qu'il faut valider quelque part ou avoir une info comme
        quoi c'est enregistré ? » — 14 décembre.

        PAS DE BOUTON. L'écriture part au moment du dépôt, et l'écran ne
        bouge QU'APRÈS la réponse de la base : il n'y a donc rien à
        annuler si elle refuse, et rien à valider si elle accepte. Ce
        qui manquait, c'est la phrase.

        ELLE NOMME LE POKÉMON ET SA DESTINATION, parce que « enregistré »
        tout seul ne dit pas lequel : on peut en déplacer trois de
        suite. */
    const nom = avantLui === undefined ? "Le Pokémon" : nomAffiche(avantLui, decor.especes);
    if (!fait) {
      motDuRangement = `${nom} n'a pas pu être déplacé. ` +
        "Recharge la page si ça se répète.";
      peindre();
      return false;
    }
    /*  « ENREGISTRÉ » EN TOUTES LETTRES, 14 décembre au soir.

        « Tu peux préciser dans le sac qu'il y a une sauvegarde
        automatique quand on déplace un pokémon ? »

        La phrase disait déjà OÙ le pokémon avait atterri — « Lilia est
        dans ton équipe, place 2. » —, ce qui prouve que la base a
        répondu, mais seulement à qui sait que l'écran ne bouge qu'après
        sa réponse. Personne ne sait ça. Le mot manquait.

        LA RÈGLE EST AUSSI ÉCRITE AU-DESSUS DU BLOC, avant le geste :
        les deux ne font pas double emploi, l'une rassure avant de
        lâcher, l'autre confirme après. */
    motDuRangement = vers.emplacement === "equipe"
      ? `${nom} est dans ton équipe, place ${vers.position}. Enregistré.`
      : `${nom} est en boîte ${vers.boiteNo}, case ${vers.position}. Enregistré.`;
    const p = c.pokemon.find((x) => x.id === id);
    const occupant = c.pokemon.find((x) =>
      x.id !== id && x.emplacement === vers.emplacement &&
      x.place === vers.position &&
      (vers.emplacement !== "boite" || x.boite === vers.boiteNo)
    );
    if (p !== undefined) {
      const avant = { emplacement: p.emplacement, boite: p.boite, place: p.place };
      p.emplacement = vers.emplacement;
      p.boite = vers.emplacement === "boite" ? vers.boiteNo : 0;
      p.place = vers.position;
      if (occupant !== undefined) {
        occupant.emplacement = avant.emplacement;
        occupant.boite = avant.boite;
        occupant.place = avant.place;
      }
    }
    peindre();
    return true;
  };

  for (const b of doc.querySelectorAll("[data-wm-boites-onglet]")) {
    b.addEventListener("click", () => {
      boiteOuverte = Number(b.getAttribute("data-wm-boites-onglet")) || 1;
      peindre();
    });
  }

  /*  ── CHERCHER ET TRIER (22 décembre) ────────────────────────────

      « Est-ce qu'on peut ajouter une recherche aussi ? en fonction du
      nom du pokémon, de son niveau, de son type », puis « est-ce qu'on
      peut rajouter quelque chose pour trier ses boîtes ? » et « vraiment
      ranger ».

      LA BARRE SE DESSINE UNE FOIS : la repeindre à chaque frappe ferait
      perdre le curseur du champ. */
  const outils = doc.querySelector("[data-wm-boites-outils]");
  const champTexte = doc.createElement("input");
  const champType = doc.createElement("select");
  const champMin = doc.createElement("input");
  const champMax = doc.createElement("input");
  const viderLaRecherche = () => {
    critere = RECHERCHE_VIDE;
    champTexte.value = "";
    champType.value = "";
    champMin.value = "";
    champMax.value = "";
  };
  if (outils !== null) {
    outils.textContent = "";
    const recherche = el(doc, "div", "wm-boites__recherche");
    recherche.setAttribute("role", "search");
    champTexte.type = "search";
    champTexte.className = "wm-boites__cherche";
    champTexte.placeholder = "Nom ou surnom";
    champTexte.setAttribute("aria-label", "Chercher un Pokémon par son nom ou son surnom");
    champTexte.setAttribute("data-wm-boites-cherche", "");
    champType.className = "wm-boites__filtre";
    champType.setAttribute("aria-label", "Type");
    champType.setAttribute("data-wm-boites-type", "");
    const tous = doc.createElement("option");
    tous.value = "";
    tous.textContent = "Tous les types";
    champType.append(tous);
    const types = [...new Set(decor.pokedex.flatMap((e) => e.types))].sort((a, b) =>
      a.localeCompare(b, "fr")
    );
    for (const t of types) {
      const o = doc.createElement("option");
      o.value = t;
      o.textContent = t.charAt(0).toUpperCase() + t.slice(1);
      champType.append(o);
    }
    for (
      const [champ, mot, cle] of [
        [champMin, "Niv. min", "min"],
        [champMax, "Niv. max", "max"],
      ] as const
    ) {
      champ.type = "number";
      champ.min = "1";
      champ.max = "100";
      champ.inputMode = "numeric";
      champ.className = "wm-boites__niv";
      champ.placeholder = mot;
      champ.setAttribute(
        "aria-label",
        mot === "Niv. min" ? "Niveau minimum" : "Niveau maximum",
      );
      champ.setAttribute(`data-wm-boites-niv-${cle}`, "");
    }
    const relire = () => {
      critere = {
        texte: champTexte.value,
        type: champType.value,
        niveauMin: niveauLu(champMin.value),
        niveauMax: niveauLu(champMax.value),
      };
      peindre();
    };
    for (const champ of [champTexte, champMin, champMax]) {
      champ.addEventListener("input", relire);
    }
    champType.addEventListener("change", relire);
    recherche.append(champTexte, champType, champMin, champMax);
    outils.append(recherche);

    //  LE TRI RANGE VRAIMENT : `trier_les_boites` écrit les nouvelles
    //  cases dans la base, et l'écran applique celles qu'elle rend.
    if (trier !== undefined) {
      const tri = el(doc, "details", "wm-boites__trier");
      tri.setAttribute("data-wm-boites-trier", "");
      tri.append(el(doc, "summary", undefined, "Trier"));
      const corps = el(doc, "div", "wm-boites__trier-corps");
      const ordre = doc.createElement("select");
      ordre.className = "wm-boites__filtre";
      ordre.setAttribute("aria-label", "Trier par");
      ordre.setAttribute("data-wm-boites-ordre", "");
      for (const o of ORDRES_DE_TRI) {
        const opt = doc.createElement("option");
        opt.value = o.cle;
        opt.textContent = o.mot;
        ordre.append(opt);
      }
      const portee = doc.createElement("select");
      portee.className = "wm-boites__filtre";
      portee.setAttribute("aria-label", "Quelles boîtes");
      portee.setAttribute("data-wm-boites-portee", "");
      for (const [v, mot] of [["une", "La boîte ouverte"], ["toutes", "Toutes les boîtes"]]) {
        const opt = doc.createElement("option");
        opt.value = v;
        opt.textContent = mot;
        portee.append(opt);
      }
      const go = el(doc, "button", "wm-carnet__bouton wm-carnet__bouton--plein", "Ranger");
      go.type = "button";
      go.setAttribute("data-wm-boites-trier-ok", "");
      go.addEventListener("click", () => {
        void (async () => {
          const cle = ordre.value as OrdreDeTri;
          const une = portee.value === "une";
          go.disabled = true;
          const places = placesTriees(await trier(cle, une ? boiteOuverte : null));
          go.disabled = false;
          const mot = ORDRES_DE_TRI.find((o) => o.cle === cle)?.mot.toLowerCase() ?? cle;
          if (places === null) {
            motDuRangement = "Le tri n'a pas pu se faire. Recharge la page si ça se répète.";
          } else {
            for (const pl of places) {
              const k = c.pokemon.find((x) => x.id === pl.id);
              if (k === undefined) continue;
              k.boite = pl.boite;
              k.place = pl.place;
            }
            motDuRangement = une
              ? `Boîte ${boiteOuverte} triée par ${mot}. Enregistré.`
              : `Tes boîtes sont triées par ${mot}. Enregistré.`;
            tri.open = false;
          }
          peindre();
        })();
      });
      corps.append(ordre, portee, go);
      tri.append(corps);
      outils.append(tri);
    }
  }

  peindre();
  return {
    poserLesOeufs: (mes, noms) => {
      oeufs = { mes, noms };
      if (mes.oeufs.length === 0 && boiteOuverte === BOITE_DES_OEUFS) boiteOuverte = 1;
      peindre();
    },
  };
}
