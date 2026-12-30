/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-profil-equipe.ts
//
//  COUVERT PAR : outils/sujet.mjs
//
//  (et pas un harnais à lui : ces carrés ne vivent que dans la page
//  d'un sujet, et `sujet.mjs` la monte déjà avec le vrai paquet. Un
//  harnais de plus serait une ligne de plus dans le CI pour mesurer
//  la même page.)
//
//  L'ÉQUIPE DANS LA COLONNE DE GAUCHE D'UN MESSAGE — les six carrés
//  sous le pseudo, dans la page d'un sujet.
//
//  ── CE QUI MANQUAIT, ET DEPUIS QUAND ────────────────────────────────
//
//  « Ici, on ne voit pas les pokémons de son équipe (notamment le
//  Absol) » — 1er décembre, sur `/t1000`.
//
//  Ce n'était pas une panne. Relevé sur la page le jour même : les 25
//  blocs `wm-profil__equipe` étaient bien là, avec le bon identifiant
//  (`data-wm-equipe="4"` pour Jake), et leurs six cases étaient vides.
//  Elles l'avaient TOUJOURS été : rien, dans tout le dépôt, ne lisait
//  `data-wm-equipe`. Le gabarit de `viewtopic_body` servait six carrés
//  en dur, et aucun script ne venait jamais les remplir.
//
//  LA FEUILLE DE STYLE L'ATTENDAIT POURTANT, noir sur blanc, depuis le
//  28 octobre — `05-sujet.css`, à propos des cases en trop : « Aucun
//  JavaScript pour ça — `mod-sujet` n'aura qu'à poser les sprites. »
//  Ce module est ce `mod-sujet`, et il a mis cinq semaines à exister.
//
//  LA QUESTION AVAIT MÊME DÉJÀ ÉTÉ POSÉE. Le 18 novembre : « Pourquoi
//  le Goupix de Jake ne s'affiche pas dans son équipe, dans son
//  profil, DANS L'AFFICHAGE D'UN SUJET ? » Les deux premiers tiers ont
//  été réparés — c'était une adresse de sprite fausse, et le
//  commentaire est encore dans `module-tcard`. Le troisième ne pouvait
//  pas l'être : il n'y avait rien à réparer, il n'y avait rien du tout.
//  Une réponse qui traite deux tiers d'une question la referme.
//
//  ── UN APPEL PAR DRESSEUR, PAS UN PAR MESSAGE ───────────────────────
//
//  Une page de sujet, c'est jusqu'à 25 messages pour trois ou quatre
//  auteurs. Les blocs sont donc regroupés par identifiant de forum
//  AVANT le premier appel : sur `/t1000`, trois requêtes au lieu de
//  vingt-cinq. C'est la même discipline que `poserLesCartes`, et pour
//  la même raison.
//
//  ── CE QU'ON LIT, ET POURQUOI C'EST DÉJÀ PUBLIC ─────────────────────
//
//  `carte_dresseur`, la MÊME fonction que la carte collée dans les
//  messages et que la section « Son jeu » du profil. Elle rend l'équipe
//  d'un joueur depuis son seul numéro de forum, sans jeton — la table
//  `joueur`, elle, n'est pas lisible publiquement (migration 0001).
//  Rien de nouveau n'est donc exposé : ces carrés montrent ce que la
//  carte dresseur du même joueur montre déjà.
//
//  ── POURQUOI PAS `poserLEquipe` ─────────────────────────────────────
//
//  Parce que ce n'est pas le même objet. `poserLEquipe` rend six cases
//  avec le nom, le niveau, les types et « Place libre » — une carte de
//  dresseur fait 320 px de large. Ici les carrés font 56 px, mesure de
//  la maquette `305:24`, et il n'y entre qu'un sprite.
//
//  Les deux lisent la même réponse et rangent les places de la même
//  façon ; ce qui diffère, c'est ce qu'il y a de la place pour montrer.
//
//  ── LE NOM VIT DANS LE `alt`, ET C'EST EXPRÈS ───────────────────────
//
//  Un carré de 56 px ne porte pas de texte. L'image est donc la SEULE
//  information : son `alt` doit la dire en entier — nom, et niveau.
//  Un `alt` vide conviendrait à une image décorative ; celle-ci ne
//  l'est pas.
//
//  Le `title` est en plus, pour la souris. Il ne se lit ni au doigt ni
//  au clavier, et c'est pour ça qu'il n'est jamais seul.
// ════════════════════════════════════════════════════════════════════

import { type Acces, appeler } from "./supabase.ts";
import { especesDepuis } from "./catalogue.ts";
import { surnomAffiche } from "../../navigateur/surnom.ts";
import { adresseDuSprite } from "./module-faune.ts";
import { estLeCompteurDePoints } from "../../navigateur/points-du-forum.ts";
import { pokedollars } from "../../navigateur/boutique.ts";
import type { CarteDresseur, DecorDesSprites, PokemonDeLaCarte } from "./module-tcard.ts";

const MARQUEUR = "[data-wm-equipe]";
const PLACES = 6;

/*  ── LES DEUX COMPTES QUI NE JOUENT PAS ───────────────────────────

    « Pour Arceus & le Maître du Jeu, est-ce que tu peux faire une
    exception et ne pas afficher l'équipe pour eux ? » — 3 décembre.

    CE NE SONT PAS DES DRESSEURS. Le Maître du Jeu (u3) est le compte
    qui poste les cartes de rencontre et les tours ; Arceus (u1) est
    la voix du staff. Ni l'un ni l'autre n'a de fiche validée, donc
    `carte_dresseur` leur rend six places vides — et six carrés vides
    sous un pseudo ne se lisent pas comme « ce compte ne joue pas »,
    ils se lisent comme une panne.

    ON RETIRE LE BLOC, ON NE LE VIDE PAS : un cadre vide reste un
    cadre. Et on ne les interroge pas non plus — deux requêtes par
    page pour deux réponses qu'on sait d'avance.

    LES NUMÉROS SONT RELEVÉS sur la liste des membres, comme partout
    ailleurs dans ce dépôt : /u1 Arceus, /u3 Maître du Jeu. */
export const COMPTES_SANS_EQUIPE: readonly number[] = [1, 3];

/** Les six places, dans l'ordre de l'équipe.
 *
 *  `place` VIENT DE LA BASE et vaut 1 à 6 ; une place hors bornes ou
 *  nulle prend le premier creux. C'est le rangement de `poserLEquipe`,
 *  repris tel quel : deux écrans qui montrent la même équipe doivent
 *  la montrer dans le même ordre. */
export function lesPlaces(
  equipe: readonly PokemonDeLaCarte[],
): (PokemonDeLaCarte | null)[] {
  const places: (PokemonDeLaCarte | null)[] = Array(PLACES).fill(null);
  for (const p of equipe) {
    const i = p.place !== null && p.place >= 1 && p.place <= PLACES
      ? p.place - 1
      : places.indexOf(null);
    if (i >= 0 && places[i] === null) places[i] = p;
  }
  return places;
}

/** Ce que l'image dit d'un Pokémon quand on ne voit que son sprite.
 *
 *  LE SURNOM D'ABORD, l'espèce entre parenthèses derrière : c'est son
 *  nom pour son dresseur, et l'espèce reste lisible. Sans surnom,
 *  l'espèce seule. Et en pension, on le dit — un niveau figé sans
 *  explication est la question suivante. */
export function nomDuSprite(
  p: PokemonDeLaCarte,
  especes: ReadonlyMap<number, string>,
): string {
  const espece = especes.get(p.especeId) ?? `N° ${p.especeId}`;
  const surnom = surnomAffiche(p.surnom);
  const qui = surnom === "" ? espece : `${surnom} (${espece})`;
  const etat = p.enPension ? ", en pension" : p.obscur ? ", obscur" : "";
  return `${qui}, niv. ${p.niveau}${etat}`;
}

/** L'infobulle d'une case : son nom, son surnom, son niveau.
 *
 *  « Sur l'équipe dans un sujet, quand on passe la souris sur un
 *  pokémon, peut-on avoir une infobulle avec son nom, son surnom et
 *  son niveau ? » — 1er décembre.
 *
 *  ── IL Y AVAIT DÉJÀ UN `title`, ET IL NE SUFFIT PAS ────────────────
 *
 *  Le sprite porte « Braise (Goupix), niv. 12 » dans son `title`
 *  depuis le premier jour. Mais l'infobulle du navigateur met une
 *  seconde à venir, s'affiche en police système, ne se montre pas au
 *  doigt, et ne ressemble à rien du forum. Le `title` reste —
 *  c'est lui que lisent les outils qui n'ont pas de CSS — et la bulle
 *  vient par-dessus.
 *
 *  ── LA MÊME BULLE QUE PARTOUT, `.wm-infobulle` DE LA PLANCHE 39 ────
 *
 *  Celle des annexes et celle des fiches de combat. Trois bulles
 *  différentes pour la même chose dans le même forum, c'est trois
 *  choses à retenir pour le lecteur.
 *
 *  LE SURNOM ET L'ESPÈCE SONT SÉPARÉS ICI, là où `nomDuSprite` les
 *  colle : la bulle a de la place, et « Braise » au-dessus de
 *  « Goupix » se lit mieux que la parenthèse. Sans surnom, une seule
 *  ligne — pas un vide.
 *
 *  `aria-hidden` : tout ce qu'elle dit est déjà dans le `alt` de
 *  l'image, et le faire entendre deux fois de suite est un défaut
 *  d'accessibilité, pas une aide. */
export function bulleDuPokemon(
  doc: Document,
  p: PokemonDeLaCarte,
  especes: ReadonlyMap<number, string>,
): HTMLElement {
  const espece = especes.get(p.especeId) ?? `N° ${p.especeId}`;
  const surnom = surnomAffiche(p.surnom);
  const bulle = doc.createElement("span");
  bulle.className = "wm-infobulle wm-infobulle--case";
  bulle.setAttribute("aria-hidden", "true");

  const tete = doc.createElement("span");
  tete.className = "wm-infobulle__tete";
  const nom = doc.createElement("span");
  nom.className = "wm-infobulle__nom";
  nom.textContent = surnom === "" ? espece : surnom;
  tete.append(nom);
  const niveau = doc.createElement("span");
  niveau.className = "wm-infobulle__niveau";
  niveau.textContent = `Niv. ${p.niveau}`;
  tete.append(niveau);
  bulle.append(tete);

  if (surnom !== "") {
    const dessous = doc.createElement("span");
    dessous.className = "wm-infobulle__espece";
    dessous.textContent = espece;
    bulle.append(dessous);
  }

  //  L'ÉTAT, QUAND IL Y EN A UN. « Obscur » et « en pension » sont
  //  déjà dans le `alt` ; la bulle les répète parce qu'elle est ce
  //  qu'on regarde, et qu'un Pokémon en pension qui occupe une case
  //  sans pouvoir se battre doit le dire là où on le voit.
  const etat = p.enPension ? "En pension" : p.obscur ? "Obscur" : "";
  if (etat !== "") {
    const mot = doc.createElement("span");
    mot.className = "wm-infobulle__etat";
    mot.textContent = etat;
    bulle.append(mot);
  }
  return bulle;
}

/** Remplit les six carrés d'UN bloc.
 *
 *  UNE CASE SANS POKÉMON RESTE VIDE, et surtout sans `<img>` : elle
 *  garde son pointillé et dit la place à prendre — « affiche les 6
 *  cases mais laisse celles qui sont vides en vide », 1er décembre. */
export function poserUnBloc(
  bloc: Element,
  equipe: readonly PokemonDeLaCarte[],
  especes: ReadonlyMap<number, string>,
  decor: DecorDesSprites,
): number {
  const cases = [...bloc.querySelectorAll(".wm-profil__case")].slice(0, PLACES);
  if (cases.length === 0) return 0;
  const doc = bloc.ownerDocument;
  const places = lesPlaces(equipe);
  let poses = 0;

  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    //  ON REPART DU CARRÉ VIDE à chaque passage : ce module peut être
    //  rappelé (une page qui change d'onglet, un second jeu de
    //  données), et deux sprites empilés dans un carré de 56 px ne se
    //  verraient que sur l'un des deux styles.
    c.replaceChildren();
    const p = places[i];
    if (p === null) continue;

    //  LE SPRITE EST FIGÉ, emplacement `trainer-card` : six par
    //  message et jusqu'à vingt-cinq messages par page, ça ferait
    //  cent cinquante GIF animés dans un RP. C'est le raisonnement
    //  de `sprites.ts` pour la carte de dresseur, et c'est le même
    //  objet affiché au même endroit.
    const adresse = decor.depot === null || decor.sprites === null ? null : adresseDuSprite(
      decor.sprites,
      decor.depot,
      p.especeId,
      decor.style,
      "trainer-card",
    );
    //  PAS D'ADRESSE, PAS D'IMAGE CASSÉE. Le carré reste au pointillé,
    //  ce qui est faux — il y a un Pokémon — mais moins faux qu'un
    //  logo d'image manquante, et `data-wm-equipe-sans-sprite` le dit
    //  à qui inspecte.
    if (adresse === null) {
      bloc.setAttribute("data-wm-equipe-sans-sprite", "");
      continue;
    }

    const nom = nomDuSprite(p, especes);
    const img = doc.createElement("img");
    img.src = adresse;
    img.alt = nom;
    img.title = nom;
    img.loading = "lazy";
    //  L'ÉTAT OBSCUR EST SUR LA CASE, pas sur l'image : c'est elle qui
    //  porte le fond, et une teinte sur un PNG transparent ne se
    //  verrait pas.
    if (p.obscur) c.setAttribute("data-wm-obscur", "");
    else c.removeAttribute("data-wm-obscur");
    c.appendChild(img);
    //  LA CASE DEVIENT FOCALISABLE POUR QUE LA BULLE S'OUVRE AU DOIGT
    //  ET AU CLAVIER : `:focus-within` n'attrape rien sur un élément
    //  qui ne peut pas recevoir le focus. C'est ce que fait déjà la
    //  grille des annexes, et pour la même raison — « un `:hover` seul
    //  n'existe pas au doigt ».
    if (c instanceof HTMLElement) c.tabIndex = 0;
    c.appendChild(bulleDuPokemon(doc, p, especes));
    poses++;
  }
  return poses;
}

/** Le solde du jeu, sous les six carrés.
 *
 *  « Ce serait bien de voir les pokédollars dans les sujets surtout » —
 *  23 décembre. Il est HORS DES ONGLETS, comme l'équipe : rien à ouvrir
 *  pour le lire. Il vient de la même réponse que l'équipe, donc il ne
 *  coûte aucun appel de plus. */
export function poserLeSolde(bloc: Element, solde: unknown): void {
  bloc.querySelector(".wm-profil__solde")?.remove();
  //  PAS DE NOMBRE, PAS DE LIGNE : « 0 ₽ » voudrait dire qu'il est ruiné.
  if (typeof solde !== "number" || !Number.isFinite(solde)) return;
  const doc = bloc.ownerDocument;
  const p = doc.createElement("p");
  p.className = "wm-profil__solde";
  const mot = doc.createElement("span");
  mot.className = "wm-profil__cle";
  mot.textContent = "Pokédollars";
  const nombre = doc.createElement("strong");
  nombre.className = "wm-profil__argent";
  nombre.textContent = pokedollars(solde);
  p.append(mot, nombre);
  bloc.append(p);
}

/** Retire les points de Forumactif des champs du profil. Ils portent le
 *  nom de l'argent du jeu sans en être : voir `points-du-forum.ts`. */
export function retirerLesPoints(doc: Document): void {
  for (const champ of doc.querySelectorAll(".wm-profil__panneau .wm-profil__champ")) {
    const cle = champ.querySelector(".wm-profil__cle")?.textContent ?? "";
    if (estLeCompteurDePoints(cle)) champ.remove();
  }
}

/** Les blocs de la page, par dresseur.
 *
 *  Un identifiant qui n'en est pas un est ÉCARTÉ et pas deviné :
 *  afficher l'équipe de quelqu'un d'autre sous le pseudo d'un joueur
 *  serait pire que de ne rien afficher. */
export function parDresseur(doc: Document): Map<number, Element[]> {
  const sortie = new Map<number, Element[]>();
  for (const bloc of doc.querySelectorAll(MARQUEUR)) {
    const ecrit = (bloc.getAttribute("data-wm-equipe") ?? "").trim();
    if (!/^\d+$/.test(ecrit)) continue;
    const id = Number(ecrit);
    if (id <= 0) continue;
    //  LE BLOC DES DEUX COMPTES NARRATEURS DISPARAÎT, cadre compris.
    if (COMPTES_SANS_EQUIPE.includes(id)) {
      bloc.remove();
      continue;
    }
    const deja = sortie.get(id);
    if (deja === undefined) sortie.set(id, [bloc]);
    else deja.push(bloc);
  }
  return sortie;
}

/** Remplit toutes les équipes de la page. Rend le nombre de sprites
 *  posés — zéro quand la page n'en porte aucune, ou quand personne de
 *  la page n'a de compte de jeu. */
export async function poserLesEquipes(
  doc: Document,
  acces: Acces,
  racineDesDonnees: string,
  decor: DecorDesSprites,
): Promise<number> {
  retirerLesPoints(doc);
  const groupes = parDresseur(doc);
  if (groupes.size === 0) return 0;

  //  `especes.json` N'EST LU QU'UNE FOIS, et seulement s'il y a des
  //  blocs : il pèse 23 Ko et ce module tourne sur tout le forum.
  const especes = especesDepuis(
    await fetch(`${racineDesDonnees}especes.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  );

  let poses = 0;
  await Promise.all([...groupes].map(async ([forumUserId, blocs]) => {
    const r = await appeler(acces, "carte_dresseur", { forumUserId }).catch(() => null);
    //  PAS DE COMPTE DE JEU, OU PAS DE RÉSEAU : les six carrés restent
    //  comme le gabarit les a servis, et ON LE DIT. Sans ce marqueur,
    //  une équipe vide parce que le joueur n'a pas de compte est
    //  indiscernable d'une équipe vide parce que le module n'a jamais
    //  tourné — c'est exactement la confusion du 1er décembre, et elle
    //  a coûté une demi-heure de recherche dans les données.
    if (r === null || typeof r !== "object") {
      for (const b of blocs) b.setAttribute("data-wm-equipe-sans-compte", "");
      return;
    }
    const d = r as CarteDresseur;
    for (const b of blocs) {
      b.removeAttribute("data-wm-equipe-sans-compte");
      poses += poserUnBloc(b, d.equipe ?? [], especes, decor);
      poserLeSolde(b, d.pokedollars);
    }
  }));
  return poses;
}
