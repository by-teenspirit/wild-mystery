/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-tcard.ts
//
//  COUVERT PAR : outils/tcard.mjs — le marqueur rempli, la carte d'un
//  inconnu laissée intacte, et l'absence de requête sans marqueur.
//
//  LA CARTE DRESSEUR SE REMPLIT TOUTE SEULE.
//
//  « Si on change son équipe, la trainer card doit être actualisée […]
//  le mieux ce serait que ce soit automatique », 2 novembre.
//
//  Le code à coller (`templates/carte-dresseur.a-coller.html`) l'avait
//  déjà prévu : « PAR NOTRE CODE, quand `mod-tcard` sera en ligne ».
//  C'est ce fichier. Les valeurs écrites dans le code collé sont des
//  valeurs d'ATTENTE : elles s'affichent tant que le script ne tourne
//  pas, et il les remplace dès qu'il tourne.
//
//  ── À QUI APPARTIENT UNE CARTE ──────────────────────────────────────
//
//  À L'AUTEUR DU MESSAGE OÙ ELLE EST COLLÉE. Pas à un identifiant que
//  le joueur recopierait : un numéro à recopier se recopie faux, et
//  surtout une carte copiée d'un modèle porterait le numéro de
//  quelqu'un d'autre pour toujours.
//
//  Le chemin a été relevé le 2 novembre sur le forum, pas supposé :
//
//      div#p15587.post  →  a[href^="/u"]  →  span.usr_grp_clr
//
//  `.post` est l'ancêtre commun du profil et du corps du message ;
//  c'est le deuxième parent de `.postbody`. Une carte collée dans une
//  signature est dans le même `.post`, donc elle appartient aussi à son
//  auteur, ce qui est exactement ce qu'on veut.
//
//  `data-wm-tcard="42"` l'emporte quand il porte un nombre : c'est la
//  porte de sortie pour une carte posée hors d'un message — une annexe,
//  une page du staff.
//
//  ── CE QU'IL NE FAUT SURTOUT PAS FAIRE : VIDER ──────────────────────
//
//  Si Supabase ne répond pas, ou si l'auteur n'a pas de compte de jeu,
//  on NE TOUCHE À RIEN. La carte garde ses valeurs collées, qui sont
//  vieilles mais plausibles. Une carte vidée par une panne de réseau
//  serait pire que la carte périmée qu'on remplace.
// ════════════════════════════════════════════════════════════════════
import { type Acces, appeler } from "./supabase.ts";
import { avatarsPortes } from "./avatars-portes.ts";
import { especesDepuis } from "./catalogue.ts";
import { surnomAffiche } from "../../navigateur/surnom.ts";
import {
  type Arene,
  type Badge,
  chiffre,
  compteDuPokedex,
  type EspeceDeRhode,
  type LignePokedex,
  zonesCompletes,
} from "../../navigateur/carnet.ts";
import { pokedexParEspece } from "../../navigateur/pokedex-des-formes.ts";
import { adresseDuSprite } from "./module-faune.ts";
import {
  type CarteDeCouverture,
  Sprites,
  type StyleDeSprite,
} from "../../navigateur/sprites.ts";

const MARQUEUR = "[data-wm-tcard]";
const PLACES = 6;

/** Où sont les sprites, et dans quel style les servir.
 *
 *  LES TROIS VONT ENSEMBLE, et c'est pour ça qu'ils voyagent en un
 *  seul objet : une racine sans carte de couverture ne sait pas quelle
 *  espèce est couverte, et une carte sans racine ne sait pas où elle
 *  est servie. Les séparer, c'est ce qui a permis à trois modules
 *  d'écrire chacun sa propre adresse — et de se tromper. */
export type DecorDesSprites = {
  readonly depot: string | null;
  readonly sprites: Sprites | null;
  readonly style: StyleDeSprite;
};

/** Une attaque, dans la forme que `carnet()` rend depuis la 0091 et
 *  que `carte_dresseur()` reprend depuis la 0097. */
export interface CapaciteDeLaCarte {
  position: number;
  id: number;
  nom: string;
  type: string | null;
  puissance: number | null;
  pp: number | null;
  precision: number | null;
  categorie: string | null;
}

export interface PokemonDeLaCarte {
  especeId: number;
  surnom: string | null;
  niveau: number;
  /** « m », « f », « inconnu » ou rien. `carte_dresseur` le rend
   *  depuis la 0088 ; c'est la carte qui ne le lisait pas. */
  sexe?: string | null;
  obscur: boolean;
  place: number | null;
  enPension: boolean;

  /*  ── CE QUE LA 0097 AJOUTE ─────────────────────────────────────
      « Infobulle du pokémon : afficher toutes ses stats + ses
      attaques (au moins dans la Trainer Card). […] Ajoute le rang de
      purification/obscurisation des pokémons dans l'infobulle. Et la
      jauge de PV. » — 3 décembre.

      TOUS FACULTATIFS, et pas par prudence de façade : une carte
      collée avant la migration est relue par ce même code, et la
      base d'un forum qui n'a pas encore appliqué la 0097 ne les rend
      pas. Ce qui manque ne s'affiche pas — on n'invente pas une
      statistique. */
  attaque?: number | null;
  defense?: number | null;
  pv?: number | null;
  pvMax?: number | null;
  /** Vrai quand ces PV sont ceux d'un combat en cours. Hors combat la
   *  jauge est pleine, et c'est la vérité du jeu : rien ne garde les
   *  PV d'un Pokémon entre deux sujets. */
  auCombat?: boolean;
  /** La jauge de cinq. BONHEUR pour un Pokémon ordinaire, CONSCIENCE
   *  pour un obscur — c'est le commentaire de colonne de la 0063, qui
   *  annonçait déjà « l'infobulle n'affiche qu'une jauge ». */
  etoiles?: number | null;
  /** L'identifiant, pas le nom : les 260 talents vivent dans
   *  `data/talents.json`, 149 Ko qu'on ne va pas chercher pour une
   *  ligne d'infobulle. Il est rendu pour qui en aura besoin. */
  talentId?: number | null;
  capacites?: readonly CapaciteDeLaCarte[];
}

export interface CarteDresseur {
  forumUserId: number;
  pseudo: string;
  palier: number | null;
  pokedollars: number;
  badges: Badge[];
  equipe: PokemonDeLaCarte[];
  /** Ce qu'il a croisé et attrapé. Depuis la 0081 — une collection se
   *  montre. Absent des cartes lues avant cette migration : la carte
   *  garde alors son bloc replié sur ses compteurs d'attente. */
  pokedex?: LignePokedex[];
  /** La clé de sa nature — « hardi », « serieux »… C'est elle qui
   *  habille le bandeau. `carte_dresseur` la rend depuis la 0020 ;
   *  c'est la carte qui ne la lisait pas. */
  groupe?: string | null;
  /** L'adresse de son image (0088). Elle est aussi écrite dans le
   *  message au moment où on le poste ; celle-ci la remplace à chaque
   *  lecture, pour que la carte suive « Mon jeu ». */
  avatar?: string | null;
  /** Les comptes des missions et objectifs de palier (0148). Absents
   *  d'une base qui n'a pas la migration : le bloc ne se pose pas. */
  stats?: unknown;
}

/*  ── LES COMPTES DES MISSIONS (0148) ───────────────────────────────

    « Sur les missions de paliers etc. des fois il faut comptabiliser
    des choses, est-ce que tu pourrais afficher les stats importantes
    dans la trainer card ? » — 23 décembre.

    LE BLOC EST POSÉ PAR LE SCRIPT, pas écrit dans le code collé : les
    cartes déjà postées l'ont donc aussi, sans que personne réédite. */
export type Compte = {
  readonly clef: string;
  readonly mot: string;
  readonly surTotal?: string;
};

export const COMPTES: readonly {
  readonly titre: string;
  readonly comptes: readonly Compte[];
}[] = [
  {
    titre: "RP",
    comptes: [
      { clef: "rpClotures", mot: "RP clôturés" },
      { clef: "rpAPlusieurs", mot: "clôturés à plusieurs" },
      { clef: "partenaires", mot: "partenaires de RP" },
      { clef: "memeZone", mot: "RP max dans une même zone" },
    ],
  },
  {
    titre: "Exploration",
    comptes: [
      { clef: "zones", mot: "zones visitées", surTotal: "zonesEnTout" },
      //  CELUI-CI VIENT DU POKÉDEX, pas de la base : les espèces d'une
      //  zone vivent dans `data/`.
      { clef: "zonesCompletes", mot: "zones complètes", surTotal: "zonesEnTout" },
      { clef: "fouilles", mot: "fouilles" },
      { clef: "morceaux", mot: "morceaux de fossile" },
    ],
  },
  {
    titre: "Pokémon",
    comptes: [
      { clef: "captures", mot: "captures" },
      { clef: "chromatiques", mot: "chromatiques" },
      { clef: "typesEnEquipe", mot: "types dans l'équipe" },
      { clef: "pensions", mot: "dépôts en pension" },
    ],
  },
  {
    titre: "Combats et dépenses",
    comptes: [
      { clef: "combatsGagnes", mot: "combats gagnés" },
      { clef: "duelsGagnes", mot: "dont duels" },
      { clef: "koEncaisses", mot: "K.O. encaissés" },
      { clef: "depenses", mot: "₽ dépensés en boutique" },
    ],
  },
];

/** Pose le bloc des comptes, avant le Pokédex ou à la fin de la carte.
 *
 *  UN COMPTE QUE LA BASE NE REND PAS N'EST PAS ÉCRIT À ZÉRO : un zéro
 *  faux se lirait comme une mission pas commencée. */
export function poserLesComptes(carte: Element, stats: unknown): boolean {
  carte.querySelector("[data-wm-tcard-stats]")?.remove();
  const corps = carte.querySelector(".wm-tcard__corps");
  if (corps === null || typeof stats !== "object" || stats === null) return false;
  const lu = stats as Record<string, unknown>;
  const doc = carte.ownerDocument;
  const bloc = doc.createElement("section");
  bloc.className = "wm-tcard__bloc";
  bloc.setAttribute("data-wm-tcard-stats", "");
  const tete = doc.createElement("h4");
  tete.className = "wm-tcard__titre";
  tete.textContent = "Mes statistiques";
  bloc.append(tete);
  for (const { titre, comptes } of COMPTES) {
    const liste = doc.createElement("ul");
    liste.className = "wm-tcard__stats";
    liste.setAttribute("aria-label", titre);
    for (const { clef, mot, surTotal } of comptes) {
      const valeur = nombre(lu[clef]);
      if (valeur === null) continue;
      const total = surTotal === undefined ? null : nombre(lu[surTotal]);
      const li = doc.createElement("li");
      li.className = "wm-tcard__stat";
      const chiffres = doc.createElement("strong");
      chiffres.className = "wm-tcard__stat-chiffre";
      chiffres.textContent = total === null ? chiffre(valeur) : `${valeur} / ${total}`;
      const dit = doc.createElement("span");
      dit.className = "wm-tcard__stat-mot";
      dit.textContent = mot;
      li.append(chiffres, dit);
      liste.append(li);
    }
    if (liste.childElementCount > 0) {
      const sous = doc.createElement("span");
      sous.className = "wm-tcard__soustitre";
      sous.textContent = titre;
      bloc.append(sous, liste);
    }
  }
  if (bloc.childElementCount === 1) return false;
  const dex = carte.querySelector("[data-wm-tcard-dex]")?.closest(".wm-tcard__bloc") ?? null;
  corps.insertBefore(bloc, dex !== null && dex.parentElement === corps ? dex : null);
  return true;
}

/** Repose l'avatar du dresseur, si la base en a un.
 *
 *  ── POURQUOI UNE CARTE POSTÉE A UN AVATAR PÉRIMÉ ──────────────────
 *
 *  « Est-ce que tu peux actualiser la trainer card de Jake pour
 *  qu'elle soit bonne ? » — 1er décembre. Tout y était juste sauf
 *  l'image : `codeDeLaCarte` écrit son adresse dans le `src` au
 *  moment où le joueur poste, et un message posté ne se repeint pas
 *  tout seul. Le reste de la carte, lui, est posé par le script à
 *  chaque lecture — d'où l'écart.
 *
 *  ON N'EFFACE PAS CE QUI EST DANS LE MESSAGE quand la base n'a rien.
 *  Un joueur a pu coller une bonne adresse à la main dans son message
 *  sans jamais remplir « Mon jeu » ; la remplacer par du vide lui
 *  retirerait son image pour une colonne qu'il ne sait pas exister. */
export function poserLAvatar(carte: Element, avatar: string | null | undefined): boolean {
  const adresse = typeof avatar === "string" ? avatar.trim() : "";
  if (adresse === "") return false;
  //  PAS DE `instanceof HTMLImageElement` : il n'existe pas hors du
  //  navigateur, et les tests unitaires du projet tournent sans DOM —
  //  la ligne levait un `ReferenceError` au premier essai. Le sélecteur
  //  suffit : `.wm-dresseur__avatar` est une image dans notre propre
  //  code, et le seul cas à craindre est qu'il n'y en ait pas.
  const img = carte.querySelector(".wm-dresseur__avatar");
  if (img === null) return false;
  //  LES CARTES DU MAÎTRE DU JEU ONT UN CADRE VIDE, pas une image : la
  //  relève ne connaît pas l'avatar au moment où elle poste. Écrire un
  //  `src` sur un `span` n'affiche rien — vu le 23 décembre.
  if (img.tagName === "SPAN") {
    const vraie = img.ownerDocument.createElement("img");
    vraie.className = "wm-dresseur__avatar";
    vraie.alt = "";
    vraie.src = adresse;
    img.replaceWith(vraie);
    return true;
  }
  if (img.getAttribute("src") === adresse) return false;
  img.setAttribute("src", adresse);
  return true;
}

/** Les natures que la feuille sait habiller.
 *
 *  « Ce serait possible d'avoir le fond du groupe aussi ? » —
 *  1er décembre. Le fond EXISTE depuis le 18 novembre : `18-carte-
 *  dresseur.css` dessine la mascotte et la teinte de chaque groupe sur
 *  `[data-wm-nature]`. Son commentaire disait ce qui manquait : « en
 *  attendant, une joueuse peut l'écrire à la main ». Personne ne
 *  l'écrivait, voilà tout.
 *
 *  ── POURQUOI UNE LISTE EN DUR, ET PAS `decor.groupes` ──────────────
 *
 *  Parce que ce qui compte n'est pas la liste des groupes du JEU, mais
 *  celle des groupes que la FEUILLE habille. Les deux doivent
 *  coïncider, et un test les compare — mais le jour où un septième
 *  groupe naît dans `data/groupes.json` sans son image, écrire son nom
 *  dans l'attribut EFFACERAIT le bandeau : `--tcard-mascotte` serait
 *  vide, un `var()` vide rend le `background-image` invalide, et le
 *  dégradé d'origine partirait avec. Le commentaire de la feuille
 *  raconte ce défaut, mesuré le 18 novembre sur un jeton manquant.
 *
 *  MIEUX VAUT UN BANDEAU D'ORIGINE QU'UN BANDEAU ABSENT. */
export const NATURES_HABILLEES: readonly string[] = [
  "hardi",
  "serieux",
  "malin",
  "doux",
  "brave",
  "jovial",
];

/** Pose la nature sur la carte, si la feuille sait l'habiller. */
export function poserLaNature(carte: Element, groupe: string | null | undefined): boolean {
  const cle = (groupe ?? "").trim().toLowerCase();
  //  ON N'EFFACE PAS CE QUI EST ÉCRIT À LA MAIN. Des cartes portent
  //  déjà l'attribut, posé par une joueuse avant que le script sache
  //  le faire : une carte dont la base ne connaît pas le groupe ne doit
  //  pas perdre son bandeau pour autant.
  if (!NATURES_HABILLEES.includes(cle)) return false;
  carte.setAttribute("data-wm-nature", cle);
  return true;
}

/** L'identifiant de forum à qui cette carte appartient.
 *
 *  Rend `null` quand on ne sait pas — et alors on ne demande rien.
 *  Deviner reviendrait à afficher l'équipe de quelqu'un d'autre. */
export function dresseurDeLaCarte(carte: Element): number | null {
  const ecrit = carte.getAttribute("data-wm-tcard") ?? "";
  if (/^\d+$/.test(ecrit.trim())) return Number(ecrit.trim());

  const message = carte.closest(".post");
  if (message === null) return null;
  const lien = message.querySelector<HTMLAnchorElement>("a[href^='/u']");
  if (lien === null) return null;
  const n = (lien.getAttribute("href") ?? "").match(/^\/u(\d+)/);
  return n === null ? null : Number(n[1]);
}

function texte(carte: Element, attribut: string, valeur: string): void {
  const e = carte.querySelector<HTMLElement>(`[${attribut}]`);
  if (e !== null) e.textContent = valeur;
}

/** Une case d'équipe, au format que `18-carte-dresseur.css` attend. */
function caseDEquipe(
  doc: Document,
  p: PokemonDeLaCarte | null,
  especes: ReadonlyMap<number, string>,
  types: ReadonlyMap<number, string[]>,
  decor: DecorDesSprites,
): HTMLLIElement {
  const li = doc.createElement("li");
  li.className = "wm-tcard__pkmn";

  if (p === null) {
    li.classList.add("wm-tcard__pkmn--libre");
    const vide = doc.createElement("span");
    vide.className = "wm-tcard__sprite";
    const mot = doc.createElement("p");
    mot.className = "wm-tcard__libre";
    mot.textContent = "Place libre";
    li.append(vide, mot);
    return li;
  }

  if (p.obscur) li.classList.add("wm-tcard__pkmn--obscur");

  //  LE SPRITE VIENT DU DÉPÔT, jamais du CDN d'un autre projet
  //  (note 371:713). Sans racine connue, on pose la case vide plutôt
  //  qu'une image cassée.
  //
  //  ── IL ÉCRIVAIT `pokemon/<id>.png` À LA MAIN, ET CE DOSSIER N'EXISTE PAS
  //
  //  « Pourquoi le Goupix de Jake ne s'affiche pas dans son équipe,
  //  dans son profil, dans l'affichage d'un sujet ? » — 18 novembre.
  //  Relevé sur `/u4` le jour même :
  //  `assets/pokemon/37.png`, largeur naturelle 0. Le dossier n'a
  //  jamais existé ; les images sont dans `assets/sprites-figes/`,
  //  rangées par style.
  //
  //  C'EST LA TROISIÈME FOIS, et les deux premières sont écrites juste
  //  à côté : `module-carnet.ts` et `module-faune.ts` portent chacun
  //  le commentaire de leur propre réparation. Trois modules avaient
  //  recopié la même adresse fausse. `adresseDuSprite` est la seule
  //  fonction qui sache où sont les images — celle-ci l'appelle
  //  maintenant aussi.
  //
  //  `trainer-card` EST L'EMPLACEMENT, et il décide tout seul que le
  //  sprite ne bouge pas (`BOUGE`, dans `sprites.ts`) : une équipe de
  //  six par carte, plusieurs cartes par sujet, ça ferait trente GIF
  //  dans une page de RP.
  const adresse = decor.depot === null || decor.sprites === null
    ? null
    : adresseDuSprite(decor.sprites, decor.depot, p.especeId, decor.style, "trainer-card");
  if (adresse !== null) {
    const img = doc.createElement("img");
    img.className = "wm-tcard__sprite";
    img.src = adresse;
    img.alt = "";
    img.loading = "lazy";
    li.append(img);
  } else {
    const vide = doc.createElement("span");
    vide.className = "wm-tcard__sprite";
    li.append(vide);
  }

  const nom = doc.createElement("p");
  nom.className = "wm-tcard__nom";
  const surnom = surnomAffiche(p.surnom);
  nom.textContent = surnom !== "" ? surnom : especes.get(p.especeId) ?? `N° ${p.especeId}`;

  const niveau = doc.createElement("p");
  niveau.className = "wm-tcard__niveau";
  //  EN PENSION, LE NIVEAU N'EST PAS CELUI QU'ON CROIT : le pokémon
  //  monte pendant le dépôt et garde sa place dans l'équipe. On le dit
  //  plutôt que d'afficher un niveau figé sans explication.
  niveau.textContent = p.enPension ? `niv. ${p.niveau} · en pension` : `niv. ${p.niveau}`;

  li.append(nom);
  //  L'ESPÈCE ENTRE PARENTHÈSES SOUS LE SURNOM (30 décembre) : « Oxiz »
  //  seul ne dit pas que c'est un Goinfrex.
  if (surnom !== "") {
    const vrai = doc.createElement("p");
    vrai.className = "wm-tcard__espece";
    vrai.textContent = `(${especes.get(p.especeId) ?? `N° ${p.especeId}`})`;
    li.append(vrai);
  }
  li.append(niveau);

  //  LE MOT, SOUS LE NOM ET SON NIVEAU. La teinte de la case le disait
  //  déjà, mais elle le disait SEULE depuis que le liseré de gauche
  //  est parti — et une teinte seule ne suffit pas, c'est la règle qui
  //  tient les trois états du Pokédex et les badges à gagner.
  if (p.obscur) {
    const marque = doc.createElement("p");
    marque.className = "wm-tcard__obscur";
    marque.textContent = "Obscur";
    li.append(marque);
  }

  //  ── LES DEUX TYPES SONT UNE PAIRE, PAS DEUX VOISINS ─────────────
  //
  //  Ils étaient posés en frères directs de la case, donc séparés par
  //  son `gap` au même titre que le sprite, le nom et le niveau —
  //  quatre choses différentes. Les types d'un pokémon en sont UNE.
  //  Le bloc les empile avec leur propre écart, et c'est la même
  //  structure que `wm-equipe__types` côté annexes : deux composants
  //  qui montrent la même chose finissent sinon par la montrer
  //  autrement, et c'est toujours le second qu'on oublie de corriger.
  const sesTypes = types.get(p.especeId) ?? [];
  if (sesTypes.length > 0) {
    const bloc = doc.createElement("p");
    bloc.className = "wm-tcard__types";
    for (const t of sesTypes.slice(0, 2)) {
      const pastille = doc.createElement("span");
      pastille.className = `wm-type wm-type--${t}`;
      pastille.setAttribute("data-wm-type", t);
      //  LE NOM EST TOUJOURS ÉCRIT SUR LA PASTILLE : « ne jamais coder un
      //  type par la couleur seule » (planche 17). Combat et Feu sont
      //  voisins, Insecte et Plante aussi.
      pastille.textContent = t.charAt(0).toUpperCase() + t.slice(1);
      bloc.append(pastille);
    }
    li.append(bloc);
  }

  //  ── L'INFOBULLE ────────────────────────────────────────────────
  //
  //  « Il manque l'infobulle des informations du pokémon. » —
  //  3 décembre.
  //
  //  ELLE ÉTAIT DESSINÉE, STYLÉE, MESURÉE — ET JAMAIS POSÉE. La
  //  planche 39 la décrit depuis le 30 octobre, `18-carte-dresseur`
  //  la place depuis le même jour (§ 4 bis, avec le calcul qui la
  //  centre sur la bonne case sans JavaScript), le gabarit du compte
  //  de test en porte une par case, et le harnais la mesure. Rien
  //  dans le module n'en créait : la maquette avait une bulle, les
  //  vraies cartes non. C'est le défaut classique du harnais qui
  //  mesure le bon style sur la mauvaise page.
  //
  //  LA CASE DEVIENT FOCALISABLE, parce qu'un survol n'existe ni au
  //  doigt ni au clavier : `:focus-within` fait le reste.
  li.setAttribute("tabindex", "0");
  li.append(bulleDeLaCarte(doc, p, especes, sesTypes));
  return li;
}

/** L'infobulle d'une case d'équipe, sur la Trainer Card.
 *
 *  ── POURQUOI PAS CELLE DU SUJET ─────────────────────────────────
 *
 *  `bulleDuPokemon`, dans la colonne d'un message, tient dans une
 *  colonne de 236 px et ne dit que le nom, le niveau et l'état. La
 *  carte, elle, a la largeur d'un message et une planche qui dessine
 *  une bulle plus riche — les types y sont, et le sexe depuis le
 *  1er décembre. Deux endroits, deux places disponibles : ce sont les
 *  CLASSES qui sont partagées, pas la fonction, et c'est la même
 *  `.wm-infobulle` de la planche 39 dans les deux cas.
 *
 *  CE QUI N'Y ÉTAIT PAS, ET QUI Y EST DEPUIS LA 0097. Cet en-tête
 *  disait, le 1er décembre : « La maquette montre une jauge de PV et
 *  un rang de purification. Les PV n'existent pas hors d'un combat
 *  […] et les étoiles de purification comme le talent sont dans la
 *  table sans être rendus par `carte_dresseur`. Les inventer serait
 *  pire que ne pas les montrer ; les ajouter demande une migration,
 *  et elle n'est pas dans la liste du jour. »
 *
 *  Elle est dans celle du 3 décembre. La 0097 rend les trois stats,
 *  les PV, les étoiles et les quatre attaques, et la bulle les
 *  affiche. CHAQUE BLOC RESTE FACULTATIF : une base qui n'a pas
 *  encore la migration rend l'ancienne forme, et la bulle se contente
 *  alors de ce qu'elle a — elle n'invente rien.
 *
 *  `role="tooltip"` ET PAS `aria-hidden`, à la différence du sujet :
 *  la bulle dit ici des choses que le `alt` du sprite ne dit pas —
 *  les types, le sexe. */
export function bulleDeLaCarte(
  doc: Document,
  p: PokemonDeLaCarte,
  especes: ReadonlyMap<number, string>,
  sesTypes: readonly string[],
): HTMLElement {
  const espece = especes.get(p.especeId) ?? `N° ${p.especeId}`;
  const surnom = surnomAffiche(p.surnom);
  const bulle = doc.createElement("div");
  bulle.className = p.obscur ? "wm-infobulle wm-infobulle--obscur" : "wm-infobulle";
  bulle.setAttribute("role", "tooltip");

  const tete = doc.createElement("div");
  tete.className = "wm-infobulle__tete";
  const nom = doc.createElement("p");
  nom.className = "wm-infobulle__nom";
  nom.textContent = surnom === "" ? espece : surnom;
  const niveau = doc.createElement("span");
  niveau.className = "wm-infobulle__niveau";
  niveau.textContent = `Niv. ${p.niveau}`;
  tete.append(nom, niveau);
  bulle.append(tete);

  //  L'ESPÈCE SOUS LE SURNOM, et seulement s'il y en a un : sans
  //  surnom, répéter le nom ferait une ligne vide de sens.
  if (surnom !== "") {
    const dessous = doc.createElement("span");
    dessous.className = "wm-infobulle__espece";
    dessous.textContent = espece;
    bulle.append(dessous);
  }

  //  LE SEXE, QUAND LA BASE LE CONNAÎT. « Inconnu » n'est pas un
  //  signe à montrer : beaucoup d'espèces n'ont pas de sexe, et un
  //  point d'interrogation sur Métamorph n'apprend rien.
  if (p.sexe === "m" || p.sexe === "f") {
    const signes = doc.createElement("div");
    signes.className = "wm-infobulle__signes";
    const signe = doc.createElement("span");
    signe.className = "wm-infobulle__sexe";
    signe.setAttribute("data-wm-sexe", p.sexe);
    //  LE MOT EST DANS LE TITRE, pas seulement le symbole : « ♀ » seul
    //  ne se lit pas à voix haute, et c'est la règle des types.
    signe.title = p.sexe === "f" ? "Femelle" : "Mâle";
    signe.textContent = p.sexe === "f" ? "♀" : "♂";
    signes.append(signe);
    bulle.append(signes);
  }

  if (sesTypes.length > 0) {
    const liste = doc.createElement("ul");
    liste.className = "wm-infobulle__types";
    for (const t of sesTypes.slice(0, 2)) {
      const li = doc.createElement("li");
      li.className = "wm-infobulle__type";
      li.setAttribute("data-wm-type", t);
      li.textContent = t.charAt(0).toUpperCase() + t.slice(1);
      liste.append(li);
    }
    bulle.append(liste);
  }

  //  ── LA JAUGE DE PV (0097) ──────────────────────────────────────
  //
  //  « Et la jauge de PV. » Hors combat elle est pleine, parce que
  //  rien ne garde les PV d'un Pokémon entre deux sujets : c'est le
  //  modèle du jeu, pas un trou. Elle porte alors le MAXIMUM, qui est
  //  une statistique à part entière. Quand le Pokémon est au front,
  //  elle dit où il en est, et c'est le seul moment où elle apprend
  //  quelque chose — donc le seul où on l'annonce comme telle.
  if (nombre(p.pv) !== null && nombre(p.pvMax) !== null && (p.pvMax as number) > 0) {
    const pv = p.pv as number;
    const max = p.pvMax as number;
    const part = Math.max(0, Math.min(100, Math.round((pv / max) * 100)));
    const ligne = doc.createElement("div");
    //  PAS DE PALIER DE COULEUR ICI, contrairement à la jauge d'un
    //  message. La bulle est déjà verte ou violette, et sa jauge est
    //  tirée de `currentcolor` par la planche 39 : une barre rouge
    //  dans une carte verte serait une troisième couleur à lire.
    ligne.className = "wm-infobulle__pv";
    const jauge = doc.createElement("span");
    jauge.className = "wm-infobulle__jauge";
    const plein = doc.createElement("span");
    plein.style.width = `${part}%`;
    jauge.append(plein);
    const chiffre = doc.createElement("span");
    chiffre.className = "wm-infobulle__chiffre";
    chiffre.textContent = p.auCombat === true ? `${pv}/${max} PV` : `${max} PV`;
    ligne.append(jauge, chiffre);
    bulle.append(ligne);
  }

  //  ── LES STATS (0097) ───────────────────────────────────────────
  //
  //  « Toutes ses stats » : ce jeu en a TROIS. La 0045 a posé
  //  `pv_base`, `att_base` et `def_base`, et il n'existe ni vitesse
  //  ni attaque spéciale — ni dans le combat, ni dans aucune table.
  //  Afficher six lignes dont trois inventées montrerait un jeu qui
  //  n'est pas celui-là.
  //
  //  LES PV SONT DÉJÀ AU-DESSUS, dans leur jauge, donc ils ne sont pas
  //  répétés ici : la même valeur deux fois dans une bulle de huit
  //  lignes se lit comme une erreur.
  if (nombre(p.attaque) !== null && nombre(p.defense) !== null) {
    bulle.append(
      surtitre(doc, "Statistiques"),
      deuxStats(doc, [["Attaque", p.attaque as number], ["Défense", p.defense as number]]),
    );
  }

  //  ── LES ATTAQUES (0097) ────────────────────────────────────────
  //
  //  Dans l'ordre des quatre cases, et avec leur type : c'est le type
  //  qui décide d'un combat, et une liste de quatre noms nus
  //  obligerait à ouvrir le carnet pour savoir quoi lancer.
  //
  //  ON REPREND LE VOCABULAIRE DE LA PLANCHE 39 : `__attaques` et
  //  `__attaque` existent dans la feuille depuis le 9 novembre — un
  //  mot à gauche, un nombre à droite, les nombres alignés en colonne.
  //  Inventer `__capacites` aurait fait une seconde écriture du même
  //  alignement, et deux écritures finissent par diverger.
  //
  //  UNE CAPACITÉ DE STATUT N'A PAS DE PUISSANCE, et un tiret dans une
  //  colonne de chiffres fait chercher une panne. Elle dit « Statut »,
  //  ce qui est l'information exacte.
  const attaques = (p.capacites ?? []).slice().sort((a, b) => a.position - b.position);
  if (attaques.length > 0) {
    const liste = doc.createElement("ul");
    liste.className = "wm-infobulle__attaques";
    for (const c of attaques) {
      const li = doc.createElement("li");
      li.className = "wm-infobulle__attaque";
      const nomC = doc.createElement("span");
      nomC.textContent = c.nom;
      const droite = doc.createElement("span");
      const puissance = nombre(c.puissance);
      droite.textContent = puissance !== null && puissance > 0 ? String(puissance) : "Statut";
      li.append(nomC, droite);
      liste.append(li);
    }
    bulle.append(surtitre(doc, "Attaques"), liste);
  }

  //  ── LA JAUGE DE CINQ (0097) ────────────────────────────────────
  //
  //  « Ajoute le rang de purification/obscurisation des pokémons dans
  //  l'infobulle. »
  //
  //  UNE SEULE JAUGE POUR DEUX CHOSES, et c'est le commentaire de
  //  colonne de la 0063 qui l'a décidé : « pour un Pokémon ordinaire
  //  c'est son BONHEUR (une par RP clôturé en équipe) ; pour un
  //  Pokémon obscur c'est sa PURIFICATION […] et l'infobulle
  //  n'affiche qu'une jauge ». Le mot change, la jauge non — et c'est
  //  le mot qui évite que la couleur de fond porte seule
  //  l'information, règle de la planche 39.
  //
  //  `__rang`, `__etoiles` ET `__echelle` SONT DÉJÀ DANS LA FEUILLE :
  //  la planche les dessine depuis le 9 novembre, et les étoiles y
  //  sont du TEXTE — « cinq requêtes pour un rang sur cinq serait
  //  absurde, et un lecteur d'écran doit pouvoir le lire ».
  const etoiles = nombre(p.etoiles);
  if (etoiles !== null) {
    const rang = doc.createElement("div");
    rang.className = "wm-infobulle__rang";
    const pastilles = doc.createElement("span");
    pastilles.className = "wm-infobulle__etoiles";
    const pleines = Math.max(0, Math.min(5, Math.round(etoiles)));
    pastilles.textContent = "★".repeat(pleines) + "☆".repeat(5 - pleines);
    //  LE SIGNE SE VOIT, LE MOT S'ENTEND : « ★★★☆☆ » se lit
    //  « étoile noire étoile noire… » à voix haute.
    pastilles.setAttribute("role", "img");
    pastilles.setAttribute("aria-label", `${pleines} sur 5`);
    const mot = doc.createElement("span");
    mot.className = "wm-infobulle__echelle";
    mot.textContent = p.obscur ? "Purification" : "Bonheur";
    rang.append(pastilles, mot);
    bulle.append(rang);
  }

  //  L'ÉTAT, QUAND IL Y EN A UN. La case le dit déjà pour « obscur »,
  //  mais pas pour la pension — et un pokémon qui occupe une place
  //  sans pouvoir se battre doit le dire là où on le regarde.
  const etat = p.enPension ? "En pension" : p.obscur ? "Obscur" : "";
  if (etat !== "") {
    const mot = doc.createElement("span");
    mot.className = "wm-infobulle__etat";
    mot.textContent = etat;
    bulle.append(mot);
  }
  return bulle;
}

/** Un nombre, ou `null` — y compris quand la base rend une chaîne.
 *
 *  PostgREST rend un `smallint` en nombre, mais la carte est aussi
 *  relue depuis un message collé il y a six mois, et un JSON écrit à
 *  la main met des guillemets partout. Zéro est une valeur, pas un
 *  trou : `etoiles: 0` doit afficher une jauge vide, pas disparaître. */
function nombre(x: unknown): number | null {
  if (typeof x === "number" && Number.isFinite(x)) return x;
  if (typeof x === "string" && x.trim() !== "" && Number.isFinite(Number(x))) {
    return Number(x);
  }
  return null;
}

function surtitre(doc: Document, texte: string): HTMLElement {
  const s = doc.createElement("span");
  s.className = "wm-infobulle__surtitre";
  s.textContent = texte;
  return s;
}

function deuxStats(doc: Document, lignes: readonly [string, number][]): HTMLElement {
  const bloc = doc.createElement("div");
  bloc.className = "wm-infobulle__stats";
  for (const [nom, valeur] of lignes) {
    const ligne = doc.createElement("span");
    ligne.className = "wm-infobulle__stat";
    const g = doc.createElement("span");
    g.textContent = nom;
    const d = doc.createElement("span");
    d.textContent = String(valeur);
    ligne.append(g, d);
    bloc.append(ligne);
  }
  return bloc;
}

/** Les six cases d'une équipe, dans l'élément qui porte
 *  `data-wm-tcard-equipe`.
 *
 *  EXPORTÉE DEPUIS LE 8 NOVEMBRE, pour le profil d'un membre. Les deux
 *  écrans montrent la même équipe du même joueur, lue par le même
 *  appel : deux rendus auraient fini par ne plus se ressembler, et
 *  c'est toujours le second qu'on oublie de corriger. */
export function poserLEquipe(
  carte: Element,
  donnees: CarteDresseur,
  especes: ReadonlyMap<number, string>,
  types: ReadonlyMap<number, string[]>,
  decor: DecorDesSprites,
): void {
  const liste = carte.querySelector("[data-wm-tcard-equipe]");
  if (liste === null) return;
  const doc = carte.ownerDocument;

  const places: (PokemonDeLaCarte | null)[] = Array(PLACES).fill(null);
  for (const p of donnees.equipe) {
    const i = p.place !== null && p.place >= 1 && p.place <= PLACES
      ? p.place - 1
      : places.indexOf(null);
    if (i >= 0 && places[i] === null) places[i] = p;
  }

  liste.replaceChildren(
    ...places.map((p) => caseDEquipe(doc, p, especes, types, decor)),
  );
}

/*  ── LE POKÉDEX DE LA CARTE ────────────────────────────────────────

    « Afficher aussi le pokédex […] pour que tout le monde puisse aussi
    voir ce qu'il a » — 1er décembre, et la 0081 ouvre la fonction.

    ── NEUF CENT CINQUANTE-CINQ CASES, REPLIÉES ──────────────────────

    La grille entière, « vus et attrapés, les 955 » : c'est ce qui a été
    demandé, et c'est ce que le carnet montre déjà à son propriétaire.

    MAIS UNE CARTE N'EST PAS UNE PAGE. Le carnet en porte UNE ; un sujet
    de RP peut porter vingt-cinq cartes, et vingt-cinq fois 955 cases
    font vingt-quatre mille éléments dans un message. Le bloc est donc
    REPLIÉ, et sa grille n'est construite qu'à la première ouverture.

    Ce qui reste visible sans rien ouvrir, ce sont les trois chiffres —
    attrapées, croisées, en tout. C'est ce qui répond d'un coup d'œil à
    « voir ce qu'il a » ; la grille répond au détail.

    ── LES RÈGLES VIENNENT DU CARNET, PAS D'ICI ──────────────────────

    `pokedexAffiche` et `compteDuPokedex`, de `src/navigateur/carnet.ts`.
    Quelles espèces, dans quel ordre, dans quel état, et comment on les
    compte : tout ça est déjà décidé et déjà testé. Seul le DESSIN est
    d'ici, parce qu'une case de 24 px dans une carte n'est pas une case
    cliquable de 44 px avec sa fiche à côté.

    C'est le même partage que pour l'équipe, et pour la même raison :
    deux jeux de règles pour la même donnée divergent, et c'est toujours
    le second qu'on oublie de corriger. */
export function poserLePokedex(
  carte: Element,
  donnees: CarteDresseur,
  catalogue: readonly EspeceDeRhode[],
  decor: DecorDesSprites,
): number {
  const bloc = carte.querySelector<HTMLElement>("[data-wm-tcard-dex]");
  if (bloc === null) return 0;
  const doc = carte.ownerDocument;

  //  DES ESPÈCES, PAS DES FORMES (29 décembre) : la même règle que le
  //  Pokédex du carnet.
  const cases = pokedexParEspece([...catalogue], [...(donnees.pokedex ?? [])]);
  const compte = compteDuPokedex(cases);

  texte(bloc, "data-wm-tcard-dex-attrapees", String(compte.attrapees));
  texte(bloc, "data-wm-tcard-dex-croisees", String(compte.croisees));
  texte(bloc, "data-wm-tcard-dex-total", String(compte.enTout));
  accorderLesChiffres(bloc, compte);
  poserLaJauge(bloc, compte);

  const grille = bloc.querySelector<HTMLElement>("[data-wm-tcard-dex-grille]");
  if (grille === null) return compte.attrapees;

  //  LA GRILLE SE CONSTRUIT UNE FOIS, À LA PREMIÈRE OUVERTURE. Un
  //  second passage la refait à l'identique pour rien, et un bloc
  //  déplié puis replié puis redéplié arrive ici trois fois.
  let faite = false;
  const dessiner = (): void => {
    if (faite) return;
    faite = true;
    grille.replaceChildren(...cases.map((k) => {
      const li = doc.createElement("li");
      li.className = `wm-tcard__dex-case wm-tcard__dex-case--${k.etat}`;
      li.setAttribute("data-wm-etat", k.etat);
      //  ── TROIS ÉTATS, TROIS DESSINS ─────────────────────────────
      //
      //  « Afficher la silhouette de tous les pokémons avant qu'on les
      //  rencontre. Rencontré : afficher le pokémon en noir et blanc,
      //  petite opacité. Capturé : couleur, opaque. » — 3 décembre.
      //
      //  C'est donc le MÊME sprite dans les trois cas, et c'est la
      //  feuille qui l'éteint. Une case inconnue montrait un point ;
      //  elle montre maintenant une ombre, comme dans le carnet. Le
      //  NOM, lui, n'est toujours pas dit pour une espèce jamais
      //  croisée — une ombre se devine, un nom se lit.
      const adresse = decor.depot === null || decor.sprites === null ? null : adresseDuSprite(
        decor.sprites,
        decor.depot,
        k.espece.id,
        decor.style,
        //  FIGÉ, comme la grille du carnet : neuf cent cinquante-cinq
        //  GIF animés font ramer la page avant qu'on l'ait lue, et une
        //  silhouette éteinte n'a aucune raison de s'agiter.
        "pokedex",
      );
      const mot = k.etat === "inconnu"
        ? `Espèce n° ${k.espece.no}, pas encore croisée`
        : `${k.espece.nom}, ${k.etat === "attrape" ? "attrapée" : "croisée"}`;
      if (adresse !== null) {
        const img = doc.createElement("img");
        img.src = adresse;
        //  UNE OMBRE NE PORTE PAS DE NOM : son `alt` est vide, et
        //  c'est la case qui dit « espèce n° 42, pas encore croisée ».
        img.alt = k.etat === "inconnu" ? "" : mot;
        if (k.etat !== "inconnu") img.title = mot;
        img.loading = "lazy";
        li.append(img);
        if (k.etat === "inconnu") li.setAttribute("aria-label", mot);
      } else {
        li.append(doc.createTextNode(k.etat === "inconnu" ? "·" : String(k.espece.no)));
        li.setAttribute("aria-label", mot);
      }
      return li;
    }));
  };

  //  ── LE BOUTON EST POSÉ ICI, PAS DANS LE CODE COLLÉ ─────────────
  //
  //  Le code collé ne porte que `div`, `span`, `b` et `ul` : des
  //  balises que tout le monde a le droit d'écrire dans un message.
  //  Un `<details>` ou un `<button>` collé par un JOUEUR passerait par
  //  le filtre HTML de Forumactif, dont la liste blanche ne les
  //  contient pas (doc 03 §9.6). Posé par le script, il ne traverse
  //  rien.
  //
  //  ET C'EST AUSSI LA RÈGLE DU PROJET : « le joueur colle un
  //  MARQUEUR » (0020). Moins le marqueur porte de machinerie, moins
  //  il y a à recoller le jour où la machinerie change.
  const bouton = doc.createElement("button");
  bouton.type = "button";
  bouton.className = "wm-tcard__dex-plier";
  bouton.setAttribute("aria-expanded", "false");
  bouton.setAttribute("aria-controls", idDeLaGrille(grille));
  const motDuBouton = (ouvert: boolean): string =>
    ouvert ? "Replier le Pokédex" : `Voir les ${compte.enTout} espèces`;
  bouton.textContent = motDuBouton(false);
  grille.hidden = true;
  bouton.addEventListener("click", () => {
    //  `hidden` N'EST PLUS UN BOOLÉEN TOUT SEUL : le DOM moderne y
    //  admet aussi `"until-found"`. On compare donc à `false` plutôt
    //  que de le lire comme un vrai — `deno check` l'a attrapé.
    const ouvert = grille.hidden !== false;
    //  ON DESSINE AVANT DE MONTRER : une grille montrée vide puis
    //  remplie fait sauter la hauteur de la carte sous les yeux.
    if (ouvert) dessiner();
    grille.hidden = !ouvert;
    bouton.setAttribute("aria-expanded", ouvert ? "true" : "false");
    bouton.textContent = motDuBouton(ouvert);
  });
  //  UN SEUL BOUTON, même si ce module repasse : une carte repeinte
  //  deux fois en portait deux, et le second ne pliait rien.
  bloc.querySelector(".wm-tcard__dex-plier")?.remove();
  grille.before(bouton);

  return compte.attrapees;
}

/** La phrase des chiffres, accordée.
 *
 *  « 1 attrapées · 2 croisées sur 955 » est ce qu'affichait la carte
 *  de Jake, parce que le mot est écrit en dur dans le code collé et
 *  que le script n'y posait que le nombre. Le réécrire ICI le corrige
 *  AUSSI sur les cartes déjà postées — un message posté ne se
 *  repeint pas, mais il est relu par ce module à chaque affichage.
 *
 *  LES TROIS `data-` SURVIVENT : c'est par eux que le harnais et
 *  l'accessibilité trouvent les nombres, et les effacer casserait les
 *  deux. */
function accorderLesChiffres(
  bloc: HTMLElement,
  compte: { attrapees: number; croisees: number; enTout: number },
): void {
  const phrase = bloc.querySelector<HTMLElement>(".wm-tcard__dex-chiffres");
  if (phrase === null) return;
  const doc = bloc.ownerDocument;
  const gras = (quoi: string, valeur: number): HTMLElement => {
    const b = doc.createElement("b");
    b.setAttribute(`data-wm-tcard-dex-${quoi}`, "");
    b.textContent = String(valeur);
    return b;
  };
  phrase.replaceChildren(
    gras("attrapees", compte.attrapees),
    doc.createTextNode(compte.attrapees > 1 ? " attrapées · " : " attrapée · "),
    gras("croisees", compte.croisees),
    doc.createTextNode(compte.croisees > 1 ? " croisées sur " : " croisée sur "),
    gras("total", compte.enTout),
  );
}

/** La jauge de capture et de rencontre.
 *
 *  « Mets la jauge de capture/rencontre. » — 3 décembre.
 *
 *  DEUX BARRES L'UNE SUR L'AUTRE, et pas deux côte à côte : ce qui est
 *  attrapé a forcément été croisé, donc les deux comptes ne
 *  s'additionnent pas — les mettre bout à bout compterait deux fois le
 *  même pokémon. La barre pâle va jusqu'à « vu », la barre pleine
 *  jusqu'à « attrapé », et on lit la seconde DANS la première.
 *
 *  ELLE EST POSÉE PAR LE SCRIPT, comme le bouton : les cartes déjà
 *  postées n'ont pas ce bloc dans leur message, et elles l'auront
 *  quand même.
 *
 *  SUR 955, UN POKÉMON NE FAIT PAS UN PIXEL. La feuille donne une
 *  largeur minimale à une barre non vide : sans elle, « j'en ai
 *  attrapé un » et « je n'en ai attrapé aucun » se dessinent pareil,
 *  et c'est la seule chose que la jauge a à dire au début. */
function poserLaJauge(
  bloc: HTMLElement,
  compte: { attrapees: number; croisees: number; enTout: number },
): void {
  const doc = bloc.ownerDocument;
  const total = compte.enTout > 0 ? compte.enTout : 1;
  //  « CROISÉES » COMPTE CE QU'ON A VU SANS L'ATTRAPER (c'est ce que
  //  dit `pokedexAffiche`), donc la barre pâle va jusqu'à la somme.
  const vues = Math.min(compte.croisees + compte.attrapees, total);

  const jauge = doc.createElement("div");
  jauge.className = "wm-tcard__dex-jauge";
  jauge.setAttribute("data-wm-tcard-dex-jauge", "");
  //  UNE SEULE DESCRIPTION, SUR LA JAUGE ENTIÈRE : deux barres
  //  annoncées séparément se liraient comme deux chiffres de plus,
  //  alors que la phrase juste au-dessus les a déjà dits.
  jauge.setAttribute("role", "img");
  jauge.setAttribute(
    "aria-label",
    `${compte.attrapees} attrapée${compte.attrapees > 1 ? "s" : ""} et ` +
      `${compte.croisees} croisée${compte.croisees > 1 ? "s" : ""} ` +
      `sur ${compte.enTout}`,
  );

  const part = (quoi: string, combien: number): HTMLElement | null => {
    if (combien <= 0) return null;
    const barre = doc.createElement("span");
    barre.className = `wm-tcard__dex-part wm-tcard__dex-part--${quoi}`;
    barre.style.width = `${(combien / total) * 100}%`;
    return barre;
  };
  const pale = part("vues", vues);
  const pleine = part("attrapees", compte.attrapees);
  jauge.append(...[pale, pleine].filter((b) => b !== null));

  //  UNE SEULE JAUGE, même si le module repasse — c'est la règle du
  //  bouton juste en dessous, et pour la même raison.
  bloc.querySelector("[data-wm-tcard-dex-jauge]")?.remove();
  const phrase = bloc.querySelector(".wm-tcard__dex-chiffres");
  if (phrase === null) bloc.append(jauge);
  else phrase.after(jauge);
}

/*  `aria-controls` A BESOIN D'UN `id`, et le code collé n'en porte
    pas : plusieurs cartes dans une page auraient le même, et un `id`
    en double casse justement ce que `aria-controls` promet. On en pose
    un, unique, et seulement s'il en manque un. */
let compteurDeGrilles = 0;
function idDeLaGrille(grille: HTMLElement): string {
  if (grille.id === "") grille.id = `wm-tcard-dex-${++compteurDeGrilles}`;
  return grille.id;
}

function poserLesBadges(carte: Element, donnees: CarteDresseur, arenes: Arene[]): void {
  //  LES CASES SONT DÉJÀ DANS LE CODE COLLÉ, dans le bon ordre, avec
  //  leur `data-wm-badge`. On ne les reconstruit pas : on allume celles
  //  qui sont gagnées. Reconstruire ferait deux listes d'arènes à tenir
  //  d'accord — celle du code collé et la nôtre — et c'est la seconde
  //  qui finirait par mentir.
  const obtenus = new Map(donnees.badges.map((b) => [b.arene, b.obtenuLe]));
  for (const li of carte.querySelectorAll<HTMLElement>("[data-wm-badge]")) {
    const slug = li.getAttribute("data-wm-badge") ?? "";
    const arene = arenes.find((a) => a.slug === slug);
    if (arene === undefined) continue;
    const le = obtenus.get(arene.nom) ?? null;
    li.classList.toggle("wm-tcard__badge--agagner", le === null);
    const etat = li.querySelector<HTMLElement>(".wm-tcard__bulle-etat");
    if (etat !== null) etat.textContent = le === null ? "Non obtenu" : "Obtenu";

    let date = li.querySelector<HTMLElement>(".wm-tcard__bulle-date");
    if (le === null) {
      date?.remove();
    } else {
      if (date === null) {
        date = li.ownerDocument.createElement("span");
        date.className = "wm-tcard__bulle-date";
        li.querySelector(".wm-tcard__bulle")?.append(date);
      }
      date.textContent = `Obtenu le ${jour(le)}`;
    }
  }
}

/** « 2026-08-12T…  » → « 12/08/2026 ». Pas `toLocaleDateString` : il
 *  dépend de la locale du navigateur, et une carte française ne doit
 *  pas s'afficher à l'américaine chez quelqu'un dont le système est en
 *  anglais. */
export function jour(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m === null ? iso : `${m[3]}/${m[2]}/${m[1]}`;
}

/** Le compteur de badges du code collé : « 3 / 11 ».
 *
 *  ONZE, PAS SEPT, et c'est voulu ici : la carte dessine les sept
 *  arènes ET les quatre colosseums, donc son compteur compte ce qu'elle
 *  montre. Le compteur de la LIGUE, lui, ne compte que les sept arènes
 *  — il est dans « Mon jeu », pas sur la carte. */
export function compteDeLaCarte(badges: Badge[], arenes: Arene[]): string {
  const noms = new Set(arenes.map((a) => a.nom));
  const obtenus = arenes.length === 0
    ? badges.length
    : badges.filter((b) => noms.has(b.arene)).length;
  return `${obtenus} / ${arenes.length === 0 ? badges.length : arenes.length}`;
}

export function remplirUneCarte(
  carte: Element,
  donnees: CarteDresseur,
  contexte: {
    especes: ReadonlyMap<number, string>;
    types: ReadonlyMap<number, string[]>;
    arenes: Arene[];
    decor: DecorDesSprites;
    /** Les 955 espèces de Rhode, pour le bloc Pokédex. Vide quand la
     *  page n'a aucune carte qui le porte : le fichier pèse 161 Ko et
     *  on ne le lit pas pour rien. */
    pokedex?: readonly EspeceDeRhode[];
  },
): void {
  texte(carte, "data-wm-tcard-palier", donnees.palier === null ? "—" : String(donnees.palier));
  texte(carte, "data-wm-tcard-argent", chiffre(donnees.pokedollars));
  texte(carte, "data-wm-tcard-compte", compteDeLaCarte(donnees.badges, contexte.arenes));
  poserLaNature(carte, donnees.groupe);
  poserLAvatar(carte, donnees.avatar);
  poserLEquipe(carte, donnees, contexte.especes, contexte.types, contexte.decor);
  poserLesBadges(carte, donnees, contexte.arenes);
  poserLesComptes(
    carte,
    typeof donnees.stats === "object" && donnees.stats !== null &&
      (contexte.pokedex?.length ?? 0) > 0
      ? {
        ...donnees.stats,
        zonesCompletes: zonesCompletes(
          pokedexParEspece([...(contexte.pokedex ?? [])], [...(donnees.pokedex ?? [])]),
        ),
      }
      : donnees.stats,
  );
  //  LE POKÉDEX N'EST PAS SUR TOUTES LES CARTES : celles collées avant
  //  le 1er décembre n'ont pas le bloc, et `poserLePokedex` sort alors
  //  sans rien faire. Une carte sans Pokédex reste une carte juste.
  if (contexte.pokedex !== undefined) {
    poserLePokedex(carte, donnees, contexte.pokedex, contexte.decor);
  }
  //  LA CARTE DIT QU'ELLE EST À JOUR. Sans ce marqueur, rien ne
  //  distingue à l'œil une carte remplie d'une carte restée sur ses
  //  valeurs d'attente — et le harnais ne saurait pas non plus.
  carte.setAttribute("data-wm-tcard-remplie", "");
}

/** Les types de chaque espèce, depuis `especes-fiches.json`.
 *
 *  EXPORTÉE AVEC `poserLEquipe` : les deux vont ensemble, et une
 *  seconde lecture de ce fichier écrite à côté s'est trompée de forme
 *  dès le premier essai — `{especes: […]}` au lieu de
 *  `{fiches: {id: …}}`. */
export function typesDepuis(donnees: unknown): ReadonlyMap<number, string[]> {
  const index = new Map<number, string[]>();
  if (typeof donnees !== "object" || donnees === null) return index;
  const fiches = (donnees as { fiches?: unknown }).fiches;
  if (typeof fiches !== "object" || fiches === null) return index;
  for (const [cle, v] of Object.entries(fiches as Record<string, unknown>)) {
    const id = Number(cle);
    const t = (v as { types?: unknown }).types;
    if (Number.isInteger(id) && Array.isArray(t)) {
      index.set(id, t.filter((x): x is string => typeof x === "string"));
    }
  }
  return index;
}

/** Les espèces et les formes de Rhode, depuis `pokedex-carnet.json`.
 *
 *  ON NE FAIT PAS CONFIANCE À LA FORME, comme pour `typesDepuis` : la
 *  réponse traverse un `fetch` et un `JSON.parse`, et une carte qui
 *  planterait sur un champ manquant emporterait l'équipe et les badges
 *  avec elle. Un fichier illisible rend une liste vide, donc un bloc
 *  Pokédex à zéro — faux, mais pas cassé.
 *
 *  CE QU'ON VÉRIFIE : `id` et `no`, les deux seuls champs dont le bloc
 *  se sert. `nom` est nécessaire pour une case croisée ; sans lui on
 *  garderait quand même l'espèce, et la case dirait son numéro. */
export function especesDeRhodeDepuis(donnees: unknown): EspeceDeRhode[] {
  if (typeof donnees !== "object" || donnees === null) return [];
  const liste = (donnees as { especes?: unknown }).especes;
  if (!Array.isArray(liste)) return [];
  const propres: EspeceDeRhode[] = [];
  for (const e of liste) {
    if (typeof e !== "object" || e === null) continue;
    const x = e as Record<string, unknown>;
    if (typeof x.id !== "number" || !Number.isInteger(x.id) || x.id <= 0) continue;
    if (typeof x.no !== "number" || !Number.isInteger(x.no)) continue;
    propres.push({
      no: x.no,
      id: x.id,
      nom: typeof x.nom === "string" ? x.nom : `N° ${x.no}`,
      types: Array.isArray(x.types) ? x.types.filter((t) => typeof t === "string") : [],
      zone: typeof x.zone === "number" ? x.zone : null,
      min: typeof x.min === "number" ? x.min : null,
      max: typeof x.max === "number" ? x.max : null,
      quand: typeof x.quand === "string" ? x.quand : null,
      //  L'ESPÈCE QU'UNE FORME DÉCLINE (29 décembre) : sans elle, Rattata
      //  d'Alola redevenait une case à part sur la carte.
      ...(typeof x.espece === "number" && Number.isInteger(x.espece) && x.espece > 0
        ? { espece: x.espece }
        : {}),
    });
  }
  return propres;
}

function arenesDepuis(donnees: unknown): Arene[] {
  if (typeof donnees !== "object" || donnees === null) return [];
  const l = (donnees as { arenes?: unknown }).arenes;
  return Array.isArray(l) ? (l as Arene[]) : [];
}

async function lire(racine: string, nom: string): Promise<unknown> {
  return await fetch(`${racine}${nom}`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
}

/** Lit la carte de couverture et rend le décor des sprites.
 *
 *  UNE SEULE FONCTION POUR LES DEUX APPELANTS — la carte de dresseur
 *  dans un sujet, et « Son jeu » sur une page de profil. Les deux
 *  posent la MÊME équipe par la même fonction ; leur donner deux
 *  façons de trouver les images, c'est ce qui vient d'être réparé.
 *
 *  SANS COUVERTURE, LE DÉCOR EXISTE QUAND MÊME, avec `sprites: null` :
 *  les cases se posent vides. Une case vide se voit moins qu'une image
 *  cassée, et la carte dit le reste — niveau, nom, types. */
export async function decorDesSprites(
  racineDesDonnees: string,
  depot: string | null,
  style: StyleDeSprite,
): Promise<DecorDesSprites> {
  const couverture = await lire(racineDesDonnees, "sprites-couverture.json");
  return {
    depot,
    sprites: couverture === null
      ? null
      //  LE MOUVEMENT EST DÉJÀ REFUSÉ PAR L'EMPLACEMENT : une carte de
      //  dresseur ne bouge pas. On n'a donc pas à lire la préférence de
      //  mouvement du lecteur ici — `trainer-card` n'est pas dans
      //  `BOUGE`, et c'est tout.
      : new Sprites(couverture as CarteDeCouverture, false),
    style,
  };
}

/** Remplit toutes les cartes de la page.
 *
 *  UNE REQUÊTE PAR DRESSEUR, pas par carte : un sujet où le même joueur
 *  a répondu six fois porte six cartes et une seule demande. */
export async function poserLesCartes(
  doc: Document,
  acces: Acces,
  racineDesDonnees: string,
  depot: string | null,
  style: StyleDeSprite,
  /** Une page du forum, pour l'avatar que chacun porte aujourd'hui. */
  lirePage: (chemin: string) => Promise<Document | null> = () => Promise.resolve(null),
): Promise<number> {
  const cartes = [...doc.querySelectorAll(MARQUEUR)];
  const parDresseur = new Map<number, Element[]>();
  for (const c of cartes) {
    const id = dresseurDeLaCarte(c);
    if (id === null) continue;
    const deja = parDresseur.get(id);
    if (deja === undefined) parDresseur.set(id, [c]);
    else deja.push(c);
  }
  //  RIEN À FAIRE, RIEN À CHARGER. Ni carte, ou aucune dont on sache à
  //  qui elle est : ce module ne doit alors coûter ni un fetch de
  //  données ni un appel, parce qu'il tourne sur TOUTES les pages du
  //  forum et que presque aucune ne porte de carte.
  //
  //  UNE SEULE SORTIE POUR LES DEUX CAS. Il y en avait une seconde
  //  juste au-dessus, sur `cartes.length` : elle ne retenait rien que
  //  celle-ci ne retienne, vérifié en la retirant le 2 novembre.
  if (parDresseur.size === 0) return 0;

  //  ── ON DÉGRAISSE LES CARTES DÉJÀ COLLÉES ────────────────────────
  //
  //  « Y'a toujours trop d'espace sur la trainer card de Jake » —
  //  1er décembre, et c'était vrai : CENT TRENTE `<br>` dans la carte
  //  de `/t1021`, à dix-neuf pixels pièce.
  //
  //  Ils ne viennent pas de nous. Forumactif transforme chaque retour
  //  à la ligne d'un message en `<br>`, et le code de la carte était
  //  posé à la ligne. `degraisser` (`src/navigateur/carte-a-coller.ts`)
  //  a réglé le cas des cartes POSTÉES DEPUIS ; celles d'avant gardent
  //  leurs retours, et un message posté ne se repeint pas tout seul.
  //
  //  POURQUOI TOUS LES RETIRER SANS REGARDER : le code de la carte
  //  n'en contient aucun. Il est fait de `div`, de `p`, de `ul` et de
  //  `span`, et `degraisser` écrase de toute façon tout blanc en une
  //  espace. Un `<br>` dans une carte est donc, sans exception, un
  //  retour à la ligne du message — jamais un morceau de la carte.
  //
  //  Même raison que l'avatar de la 0088 : les cartes d'il y a six
  //  mois se corrigent toutes seules, sans que personne réédite rien.
  for (const c of cartes) {
    for (const saut of c.querySelectorAll("br")) saut.remove();
  }

  //  `pokedex-carnet.json` SERT À TOUTES LES CARTES depuis le 23
  //  décembre : le bloc Pokédex n'est pas sur les vieilles, mais le
  //  compte des zones complètes, si.
  const [especesBrut, typesBrut, arenesBrut, dexBrut, decor] = await Promise.all([
    lire(racineDesDonnees, "especes.json"),
    lire(racineDesDonnees, "especes-fiches.json"),
    lire(racineDesDonnees, "arenes.json"),
    lire(racineDesDonnees, "pokedex-carnet.json"),
    decorDesSprites(racineDesDonnees, depot, style),
  ]);
  const contexte = {
    especes: especesDepuis(especesBrut),
    types: typesDepuis(typesBrut),
    arenes: arenesDepuis(arenesBrut),
    decor,
    pokedex: especesDeRhodeDepuis(dexBrut),
  };

  //  L'AVATAR DU FORUM GAGNE SUR CELUI DE LA BASE, comme au répertoire
  //  depuis le 29 décembre. « L'avatar de la personne s'affiche pas »
  //  (30 décembre) : la base n'en connaissait qu'un seul.
  const portes = avatarsPortes(lirePage);

  let remplies = 0;
  await Promise.all([...parDresseur].map(async ([forumUserId, lesCartes]) => {
    const r = await appeler(acces, "carte_dresseur", { forumUserId }).catch(() => null);
    //  PAS DE COMPTE DE JEU, OU PAS DE RÉSEAU : on laisse la carte
    //  telle qu'elle a été collée (voir l'en-tête), et ON LE DIT.
    //
    //  Sans ce marqueur, une carte laissée intacte est indiscernable
    //  d'une carte que le script n'a jamais touchée — pour qui
    //  l'inspecte comme pour le harnais, qui croyait mesurer un refus
    //  propre alors qu'il mesurait une exception avalée plus haut.
    if (r === null || typeof r !== "object") {
      for (const c of lesCartes) c.setAttribute("data-wm-tcard-sans-compte", "");
      return;
    }
    for (const c of lesCartes) {
      remplirUneCarte(c, r as CarteDresseur, contexte);
      remplies += 1;
    }
  }));
  const images = await portes;
  for (const [forumUserId, lesCartes] of parDresseur) {
    for (const c of lesCartes) poserLAvatar(c, images.get(forumUserId));
  }
  return remplies;
}
