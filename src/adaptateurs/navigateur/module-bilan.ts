/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-bilan.ts
//
//  Le module posé au-dessus du premier message d'un sujet de zone.
//  Il montre ce que le registre contient — des faits —, pas un verdict.
//
//  ── IL NE DEMANDE AUCUN CHANGEMENT DE TEMPLATE ───────────────────────
//
//  La règle 3 du `45-…` dit qu'il s'insère en JavaScript, à
//  l'affichage. On a longtemps écrit qu'il lui fallait un point
//  d'ancrage dans `viewtopic_body` : c'était faux, et ça a retardé le
//  module pour rien. Le premier message est trouvable (`post--<id>`),
//  et un nœud s'insère avant lui.
//
//  ── SANS JAVASCRIPT, LA PAGE NE PERD RIEN ────────────────────────────
//
//  Le module ne s'affiche pas, et c'est tout : le bilan de clôture est
//  un vrai message posté, donc il reste lisible dans dix ans sans une
//  ligne de script (`45-…` §6).
// ════════════════════════════════════════════════════════════════════

import type { ObjetDessine, SpriteDuBilan } from "../../application/bilan.ts";
import {
  adresseDeLOeuf,
  adresseDesPokedollars,
  type CarteDesVignettes,
  composerLesAdresses,
} from "../../application/vignette-objet.ts";
import type { Fossile } from "../../navigateur/fossiles.ts";
import { type MembreDuRecap, type NomDeJoueur, nomDuMembre } from "../../navigateur/recap.ts";
import {
  type CaptureDuBilan,
  type ComptesDUnJoueur,
  ecartDePokedollars,
  etiquetteDuSegment,
  initialeDe,
  jaugeEnMots,
  niveauxDuGain,
  nombreLu,
  ordreDesOnglets,
  pastilleDuGain,
  type PokemonGagnant,
  resumeDesComptes,
  resumeDuJoueur,
  suiteDuGain,
  type VueDuBilan,
  vueDuBilan,
} from "../../navigateur/vue-du-bilan.ts";
import { adresseDuSprite } from "./module-recap.ts";
import {
  aNommer,
  colonnesDuBilan,
  etatDuBoutonDeCloture,
  lignesDepuis,
  parJoueur,
  pseudoParJoueur,
  repertoireDesJoueurs,
  sujetClos,
} from "../../navigateur/bilan.ts";
import { basculerLaCloture, clotureDemandee } from "../../navigateur/redaction.ts";
import { cumuler } from "../../domaine/cloture.ts";
import type { Catalogue } from "./catalogue.ts";
import type { Brouillon } from "./editeur.ts";
import type { LectureDuRegistre } from "./registre.ts";

// ── L'ÉCRAN DE FIN DE COMBAT ─────────────────────────────────────────
//
//  La piste C du 22 décembre : « on va faire C », en clair. Un bloc
//  au-dessus du premier message, l'équipe à gauche avec une jauge par
//  Pokémon, ce que le sujet a rapporté et coûté à droite.
//
//  LES SPRITES RESTENT, TOUS : « c'est important pour moi d'afficher
//  les sprites ». Une capture, un gain, un objet, une espèce croisée
//  ont chacun leur image quand elle existe. Une carte sans image reste
//  une carte : son nom suffit à la dire.
//
//  CE QUI EST MONTRÉ EST DÉCIDÉ AILLEURS. `vueDuBilan` range, ces
//  fonctions-ci ne font que poser. Les essais lisent la vue ; le
//  harnais du sujet lit la page (`outils/sujet.mjs`, « bilan C »).

function image(doc: Document, classe: string, adresse: string): HTMLImageElement {
  const img = doc.createElement("img");
  img.className = classe;
  img.src = adresse;
  img.alt = "";
  img.loading = "lazy";
  return img;
}

function spriteDe(
  doc: Document,
  decor: DecorDuBilan | null,
  especeId: number | null,
  classe: string,
): HTMLImageElement | null {
  if (decor === null || especeId === null) return null;
  const adresse = adresseDuSprite(decor.depot, especeId);
  return adresse === null ? null : image(doc, classe, adresse);
}

/** Une ligne de l'équipe : le sprite, le nom, les niveaux, la jauge. */
function ligneDeGain(
  doc: Document,
  decor: DecorDuBilan | null,
  g: PokemonGagnant,
): HTMLElement {
  const ligne = element(doc, "div", "wm-bilan__gain");
  const sprite = spriteDe(doc, decor, g.especeId, "wm-bilan__gain-sprite");
  if (sprite !== null) ligne.appendChild(sprite);

  const corps = element(doc, "div", "wm-bilan__gain-corps");
  const tete = element(doc, "p", "wm-bilan__gain-tete");
  tete.appendChild(element(doc, "span", "wm-bilan__gain-nom", g.nom));
  const niveaux = niveauxDuGain(g.jauge);
  if (niveaux !== null) {
    tete.appendChild(element(doc, "span", "wm-bilan__gain-niveau", niveaux));
  }
  const pastille = pastilleDuGain(g.jauge);
  if (pastille !== null) {
    tete.appendChild(element(doc, "span", "wm-bilan__gain-pastille", pastille));
  }
  corps.appendChild(tete);

  if (g.jauge !== null) {
    //  UN SEGMENT PAR NIVEAU TRAVERSÉ, et la jauge se lit en entier
    //  pour un lecteur d'écran : les segments, eux, se taisent.
    const jauge = element(doc, "div", "wm-bilan__jauge");
    jauge.setAttribute("role", "img");
    jauge.setAttribute("aria-label", jaugeEnMots(g) ?? "");
    for (const s of g.jauge.segments) {
      const segment = element(doc, "div", "wm-bilan__segment");
      if (s.jusqua !== undefined) segment.classList.add("wm-bilan__segment--plie");
      segment.setAttribute("aria-hidden", "true");
      const barre = element(doc, "div", "wm-bilan__barre");
      const acquis = element(doc, "span", "wm-bilan__acquis");
      acquis.style.width = `${s.acquis}%`;
      const gagne = element(doc, "span", "wm-bilan__gagne");
      gagne.style.width = `${s.gagne}%`;
      barre.append(acquis, gagne);
      segment.append(barre, element(doc, "span", "wm-bilan__palier", etiquetteDuSegment(s)));
      jauge.appendChild(segment);
    }
    corps.appendChild(jauge);
  }

  corps.appendChild(element(doc, "p", "wm-bilan__gain-suite", suiteDuGain(g)));
  ligne.appendChild(corps);
  return ligne;
}

function titreDeSection(doc: Document, titre: string): HTMLElement {
  return element(doc, "p", "wm-bilan__section", titre);
}

/** Une carte de Pokémon : capturé ou croisé. */
function carteDePokemon(
  doc: Document,
  decor: DecorDuBilan | null,
  p: CaptureDuBilan | SpriteDuBilan,
  classe: string,
): HTMLElement {
  const carte = element(doc, "span", classe);
  const sprite = spriteDe(doc, decor, p.especeId, "wm-bilan__sprite");
  if (sprite !== null) carte.appendChild(sprite);
  carte.appendChild(element(doc, "span", "wm-bilan__nom", p.nom));
  if (p.legende !== "") carte.appendChild(element(doc, "span", "wm-bilan__legende", p.legende));
  return carte;
}

function carteDObjet(doc: Document, o: ObjetDessine): HTMLElement {
  const carte = element(doc, "span", "wm-bilan__objet");
  if (o.adresse !== null) carte.appendChild(image(doc, "wm-bilan__objet-image", o.adresse));
  carte.append(
    element(doc, "span", "wm-bilan__objet-nom", o.nom),
    element(doc, "span", "wm-bilan__objet-dit", `× ${o.quantite}`),
  );
  return carte;
}

/** Les pokédollars, en carte comme un objet : ils ont leur image.
 *
 *  CE N'EST PAS UN SOLDE. Le module ne connaît pas la bourse et ne doit
 *  pas la montrer : rien n'est versé avant la clôture. */
function carteDePokedollars(doc: Document, decor: DecorDuBilan | null, n: number): HTMLElement {
  const carte = element(doc, "span", "wm-bilan__objet wm-bilan__objet--argent");
  const adresse = adresseDesPokedollars(decor?.depot ?? null);
  if (adresse !== null) carte.appendChild(image(doc, "wm-bilan__objet-image", adresse));
  carte.append(
    element(doc, "span", "wm-bilan__objet-nom", "Pokédollars"),
    element(doc, "span", "wm-bilan__objet-dit", ecartDePokedollars(n)),
  );
  return carte;
}

/** La colonne d'un joueur : l'équipe, puis ce qu'il a pris et laissé. */
function colonneDuJoueur(
  doc: Document,
  decor: DecorDuBilan | null,
  v: VueDuBilan,
  mien: boolean,
  //  DANS UN ONGLET, LE PSEUDO EST DÉJÀ ÉCRIT sur l'onglet : le redire
  //  en tête du panneau, c'est le doublon qu'elle a demandé de retirer
  //  le 7 décembre.
  avecPseudo = true,
): HTMLElement {
  const colonne = element(doc, "article", "wm-bilan__colonne");
  if (avecPseudo) colonne.appendChild(element(doc, "h3", "wm-bilan__pseudo", `@${v.pseudo}`));

  if (v.vide) {
    //  Nommé mais rien à verser : on le dit, comme le fait le message
    //  posté. Une colonne vide ressemblerait à un bogue.
    colonne.appendChild(element(doc, "p", "wm-bilan__rien", "Rien à verser pour l'instant."));
    return colonne;
  }

  const corps = element(doc, "div", "wm-bilan__corps");

  if (v.gains.length > 0) {
    const equipe = element(doc, "div", "wm-bilan__equipe");
    equipe.appendChild(titreDeSection(doc, mien ? "Ton équipe" : "Son équipe"));
    //  UN SEUL POKÉMON A GAGNÉ : il a la place, en grand. Trois l'ont
    //  fait : trois lignes, le plus gros gain en haut.
    const liste = element(doc, "div", "wm-bilan__gains");
    //  SEULEMENT DANS SA PROPRE COLONNE : chez un autre joueur, on n'a
    //  ni son sprite ni sa jauge, et « un de ses Pokémon » en grand
    //  titre prenait toute la place pour ne rien dire.
    if (v.gains.length === 1 && mien) liste.classList.add("wm-bilan__gains--seul");
    for (const g of v.gains) liste.appendChild(ligneDeGain(doc, decor, g));
    equipe.appendChild(liste);
    corps.appendChild(equipe);
  }

  const butin = element(doc, "div", "wm-bilan__butin");
  const bande = (classe: string, cartes: readonly HTMLElement[]) => {
    const b = element(doc, "div", classe);
    b.append(...cartes);
    return b;
  };

  if (v.captures.length > 0) {
    butin.append(
      titreDeSection(doc, "Capturé"),
      bande(
        "wm-bilan__prises",
        v.captures.map((c) =>
          carteDePokemon(doc, decor, c, "wm-bilan__prise wm-bilan__prise--capture")
        ),
      ),
    );
  }

  const gagne = v.gagne.map((o) => carteDObjet(doc, o));
  if (v.pokedollars > 0) gagne.push(carteDePokedollars(doc, decor, v.pokedollars));
  if (gagne.length > 0) {
    butin.append(titreDeSection(doc, "Gagné"), bande("wm-bilan__objets", gagne));
  }

  const depense = v.depense.map((o) => carteDObjet(doc, o));
  if (v.pokedollars < 0) depense.push(carteDePokedollars(doc, decor, v.pokedollars));
  if (depense.length > 0) {
    butin.append(titreDeSection(doc, "Dépensé"), bande("wm-bilan__objets", depense));
  }

  if (v.croises.length > 0) {
    butin.append(
      titreDeSection(doc, "Croisé"),
      bande(
        "wm-bilan__prises",
        v.croises.map((c) => carteDePokemon(doc, decor, c, "wm-bilan__prise")),
      ),
    );
  }

  if (butin.childElementCount > 0) corps.appendChild(butin);
  colonne.appendChild(corps);
  return colonne;
}

/** L'identifiant du sujet, lu dans l'adresse.
 *
 *  `/t976-test2` → 976. C'est le même nombre que `registre.sujet_id` :
 *  la relève écrit l'identifiant que Forumactif donne au sujet. */
export function sujetDepuisAdresse(chemin: string): number | null {
  //  `pNN` TOLÉRÉ : sur la page 2 d'un sujet le chemin est
  //  `/t1036p25-fouille`, et sans ça le bouton disparaissait du sujet
  //  le jour où il passait à vingt-six messages. Voir la planche 103
  //  et le motif de `lecture.ts`.
  const trouve = /^\/t(\d+)(?:p\d+)?-/.exec(chemin);
  return trouve === null ? null : Number(trouve[1]);
}

/** Le pseudo de l'auteur d'un message, pris dans la page.
 *
 *  Chaque message porte `post--<messageId>` et le pseudo de son auteur ;
 *  le registre porte le même `messageId`. On relie les deux là où ils se
 *  rencontrent déjà, plutôt que d'ouvrir la table des joueurs. */
/** Le pseudo que porte un libellé d'auteur, nettoyé de son décor.
 *
 *  ── L'AROBASE ÉTAIT NOTRE PROPRE BOUTON ─────────────────────────────
 *
 *  « "Où j'en suis" n'a pas été mis à jour suite à ma capture » —
 *  23 novembre. Mesuré dans la page du sujet 1014 :
 *
 *      <div class="postprofile-name">
 *        <button class="wm-mentionner">@</button>
 *        <a href="/u4">…Jake Dalziel…</a>
 *      </div>
 *
 *  `textContent` recolle tout : « @Jake Dalziel ». Et
 *  `_userdata.username` rend « Jake Dalziel ».
 *
 *  Le récapitulatif cherche SA colonne par `ligne.pseudo === moi`. Avec
 *  l'arobase d'un côté et pas de l'autre, la comparaison ne pouvait
 *  jamais réussir : **le bloc des gains ne s'affichait pour personne,
 *  et en silence.** Le module au-dessus du premier message, lui, ne
 *  comparait rien — il affichait —, donc il marchait, et c'est ce qui a
 *  rendu la panne difficile à voir : la même donnée, juste à côté,
 *  parfaitement juste.
 *
 *  **UN MODULE QUI DÉCORE LE DOM CASSE LE MODULE QUI LE LIT.** C'est
 *  `module-mention` qui pose ce bouton, et rien ne disait aux autres de
 *  l'éviter.
 *
 *  ── DEUX NETTOYAGES, POUR DEUX SOURCES DIFFÉRENTES ──────────────────
 *
 *  `sansDecor` retire NOS boutons : c'est la cause, et elle se répare à
 *  la cause. Elle tient quel que soit le libellé du bouton — « @ »
 *  aujourd'hui, autre chose demain.
 *
 *  L'arobage de tête est retiré en plus, et ce n'est pas la même chose :
 *  un thème qui préfixerait ses auteurs d'un « @ » produirait le même
 *  symptôme sans qu'aucun bouton soit en cause. Deux sources, deux
 *  nettoyages — et aucun des deux ne couvre l'autre. */
export function pseudoLu(brut: string | null | undefined): string {
  return (brut ?? "").replace(/\s+/g, " ").trim().replace(/^@\s*/, "").trim();
}

/** Le libellé d'un auteur, débarrassé de ce que NOS modules y ont posé.
 *
 *  ON CLONE PLUTÔT QUE DE LIRE LE LIEN : `.postprofile-name` contient
 *  une ancre vers le profil quand le compte existe encore, et rien
 *  quand il a été supprimé. Lire l'ancre marcherait neuf fois sur dix
 *  et rendrait la chaîne vide la dixième. Retirer ce qu'on a ajouté
 *  marche dans les dix cas. */
function sansDecor(nom: Element | null): string {
  if (nom === null) return "";
  const copie = nom.cloneNode(true) as Element;
  for (const pose of copie.querySelectorAll("[class*='wm-']")) pose.remove();
  return copie.textContent ?? "";
}

/** L'avatar de chaque auteur de la page, par pseudo.
 *
 *  POUR LA BULLE DES ONGLETS. Forumactif pose l'avatar du posteur dans
 *  `.postprofile-avatar` ; un joueur qui n'a écrit que sur une autre
 *  page du sujet n'en a pas ici, et sa bulle porte son initiale. */
export function lecteurDAvatars(doc: Document): ReadonlyMap<string, string> {
  const avatars = new Map<string, string>();
  for (const post of doc.querySelectorAll<HTMLElement>('[class*="post--"]')) {
    const pseudo = pseudoLu(sansDecor(post.querySelector(".postprofile-name")));
    const src = post.querySelector<HTMLImageElement>(".postprofile-avatar img")?.getAttribute(
      "src",
    );
    if (pseudo !== "" && src && !avatars.has(pseudo)) avatars.set(pseudo, src);
  }
  return avatars;
}

export function lecteurDePseudos(doc: Document): (messageId: number) => string | null {
  const pseudos = new Map<number, string>();
  for (const post of doc.querySelectorAll<HTMLElement>('[class*="post--"]')) {
    const trouve = /post--(\d+)/.exec(post.className);
    if (trouve === null) continue;
    const texte = pseudoLu(sansDecor(post.querySelector(".postprofile-name")));
    if (texte !== "") pseudos.set(Number(trouve[1]), texte);
  }
  return (messageId) => pseudos.get(messageId) ?? null;
}

function element(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Le premier message du sujet, devant lequel le module se pose. */
function premierMessage(doc: Document): Element | null {
  return doc.querySelector('[class*="post--"]');
}

export type Dependances = {
  readonly doc: Document;
  readonly registre: LectureDuRegistre;
  /** Les pseudos du sujet entier, quand on sait les demander.
   *
   *  MÊME DÉFAUT QUE LE RÉCAPITULATIF, trouvé le 4 décembre en
   *  cherchant le sien : le seul répertoire de ce module était les
   *  blocs `post--` de la page affichée, et `colonnesDuBilan` écarte
   *  tout joueur qu'il ne sait pas nommer. Page 25, les joueurs des
   *  pages précédentes disparaissaient du bilan aussi.
   *
   *  FACULTATIF : un appelant qui ne l'a pas — ou une base pas encore
   *  à la 0104 — laisse le module lire la page, ce qu'il a toujours
   *  fait. */
  readonly pseudosDuSujet?: (sujetId: number) => Promise<readonly NomDeJoueur[]>;
  readonly catalogue: Catalogue;
  /** Le brouillon de la réponse rapide, quand la page en a un.
   *
   *  **Absent est un cas normal et fréquent** : un visiteur déconnecté,
   *  un sujet verrouillé, un forum en lecture seule. Le module s'affiche
   *  quand même — il se lit —, simplement sans bouton de clôture. */
  readonly brouillon?: Brouillon | null;
  /** De quoi dessiner les images : la racine du dépôt pour les sprites
   *  d'espèce, la carte des vignettes pour les objets.
   *
   *  FACULTATIF, ET SON ABSENCE NE COÛTE QUE LES IMAGES. Le module
   *  reste exactement celui d'avant le 3 décembre — les rubriques
   *  écrites, et rien de plus. */
  readonly decor?: DecorDuBilan | null;
  /** Le pseudo du compte qui regarde, pour trouver SA colonne. */
  readonly moi?: string | null;
  /** Son avatar, lu dans `_userdata` : sa bulle a une image même s'il
   *  n'a rien posté sur cette page. */
  readonly monAvatar?: string | null;
  /** Son équipe, telle que `mon_sujet` la rend : le niveau et
   *  l'expérience de chacun, de quoi dessiner les jauges.
   *
   *  FACULTATIF, ET SON ABSENCE NE COÛTE QUE LES JAUGES : les gains
   *  s'écrivent quand même, « +285 XP », sans barre. */
  readonly equipeDuSujet?: (sujetId: number) => Promise<readonly MembreDuRecap[] | null>;
};

export type DecorDuBilan = {
  readonly depot: string | null;
  readonly vignettes?: CarteDesVignettes | null;
  /** Les fossiles, pour l'image d'un fossile entier ou d'un morceau.
   *
   *  « Normalement on a 3 images pour les morceaux de fossiles, je les
   *  avais fournies » — 22 décembre. Elles sont dans `img/fossiles/`,
   *  pas dans la carte des vignettes : sans cette liste, un morceau
   *  trouvé s'affichait sans image. */
  readonly fossiles?: readonly Pick<Fossile, "id" | "morceauId" | "clef">[] | null;
};

/** Le bouton de clôture du module (règle 6 de la planche 45).
 *
 *  ── IL N'EST JAMAIS GRISÉ ────────────────────────────────────────────
 *
 *  Le `45-…` §7 l'interdit : « pas de bouton grisé quand il manque
 *  quelque chose : on explique ». Et le navigateur ne SAIT pas ce qui
 *  manque — il faudrait le sac, la place en boîte et le solde, que seul
 *  le joueur lui-même peut lire. C'est le serveur qui vérifie, et qui
 *  poste un refus en nommant ce qui manque (règle 7). Un bouton grisé
 *  mentirait deux fois : sur ce qu'il sait, et sur ce qui est possible.
 *
 *  ── IL NE POSTE RIEN ─────────────────────────────────────────────────
 *
 *  Il écrit `[cloture]` dans la réponse rapide et amène le joueur
 *  dessus. C'est le joueur qui envoie. La même fonction que le bouton de
 *  la barre, pour qu'ils ne puissent pas se contredire. */
function boutonDeCloture(doc: Document, brouillon: Brouillon): HTMLElement {
  const zone = element(doc, "div", "wm-bilan__cloture");
  const bouton = doc.createElement("button");
  bouton.type = "button";
  bouton.className = "wm-bilan__bouton";

  const note = element(doc, "p", "wm-bilan__cloture-note");

  const rafraichir = () => {
    const { demandee, libelle, note: texte } = etatDuBoutonDeCloture(
      clotureDemandee(brouillon.lire()),
    );
    bouton.textContent = libelle;
    bouton.setAttribute("aria-pressed", String(demandee));
    bouton.classList.toggle("wm-bilan__bouton--pose", demandee);
    note.textContent = texte;
  };

  bouton.addEventListener("click", () => {
    brouillon.ecrire(basculerLaCloture(brouillon.lire()));
    rafraichir();
    //  On amène le joueur à sa réponse : le module est en haut du sujet,
    //  le formulaire tout en bas. Sans ça, il clique et il ne voit rien
    //  se passer — ce serait le bouton le plus déroutant du forum.
    amenerAlaReponse(doc);
  });

  //  Le joueur peut effacer le mot à la main, ou cliquer sur le bouton de
  //  la barre : le nôtre doit suivre plutôt que de mentir.
  brouillon.surChangement(rafraichir);
  rafraichir();

  zone.appendChild(bouton);
  zone.appendChild(note);
  return zone;
}

/** Fait défiler jusqu'au formulaire de réponse, et y met le curseur.
 *
 *  Tout est enveloppé : `scrollIntoView` et `focus` n'existent pas dans
 *  tous les environnements de test, et un bouton qui lève après avoir
 *  correctement écrit le mot serait un comble. */
function amenerAlaReponse(doc: Document): void {
  const cible = doc.querySelector("#quick_reply") ??
    doc.querySelector("form[name=post]") ??
    doc.querySelector("#text_editor_textarea");
  try {
    (cible as HTMLElement | null)?.scrollIntoView?.({ block: "center" });
    doc.querySelector<HTMLTextAreaElement>("#text_editor_textarea")?.focus?.();
  } catch {
    //  Rien à faire : le mot est écrit, c'est l'essentiel.
  }
}

/** Un joueur dans une rangée d'onglets : son nom, sa ligne de
 *  résumé, la bulle de son avatar, et le panneau qu'il ouvre. */
type EntreeDOnglet = {
  readonly pseudo: string;
  readonly resume: string;
  readonly avatar: string | null;
  readonly panneau: HTMLElement;
};

/** La rangée d'onglets, branchée sur ses panneaux. Le premier est
 *  ouvert ; l'appelant les a rangés, le sien en tête.
 *
 *  LA MÊME POUR LES DEUX BILANS : celui du sujet et le message de
 *  clôture (« la D », 23 décembre). Deux rangées écrites séparément
 *  finiraient par ne plus se comporter pareil au clavier. */
function rangeeDOnglets(
  doc: Document,
  entrees: readonly EntreeDOnglet[],
  prefixe: string,
): HTMLElement {
  const onglets = element(doc, "div", "wm-bilan__onglets");
  onglets.setAttribute("role", "tablist");
  onglets.setAttribute("aria-label", "Joueurs du sujet");
  const boutons: HTMLButtonElement[] = [];

  const ouvrir = (n: number, focus: boolean) => {
    boutons.forEach((b, k) => {
      b.setAttribute("aria-selected", String(k === n));
      b.tabIndex = k === n ? 0 : -1;
      entrees[k].panneau.hidden = k !== n;
    });
    if (focus) boutons[n].focus();
  };

  entrees.forEach(({ pseudo, resume, avatar, panneau }, n) => {
    const id = `${prefixe}-${n}`;
    const bouton = doc.createElement("button");
    bouton.type = "button";
    bouton.className = "wm-bilan__onglet";
    bouton.id = id;
    bouton.setAttribute("role", "tab");
    bouton.setAttribute("aria-controls", `${id}-panneau`);
    if (avatar !== null) {
      bouton.appendChild(image(doc, "wm-bilan__bulle", avatar));
    } else {
      const lettre = element(
        doc,
        "span",
        "wm-bilan__bulle wm-bilan__bulle--lettre",
        initialeDe(pseudo),
      );
      lettre.setAttribute("aria-hidden", "true");
      bouton.appendChild(lettre);
    }
    const textes = element(doc, "span", "wm-bilan__onglet-textes");
    textes.append(
      element(doc, "span", "wm-bilan__onglet-nom", pseudo),
      element(doc, "span", "wm-bilan__onglet-resume", resume),
    );
    bouton.appendChild(textes);
    bouton.addEventListener("click", () => ouvrir(n, false));
    //  LES FLÈCHES, DÉBUT ET FIN, comme tout groupe d'onglets : un
    //  seul arrêt de tabulation pour la rangée, on se déplace dedans.
    bouton.addEventListener("keydown", (e: KeyboardEvent) => {
      const cible = e.key === "ArrowRight"
        ? (n + 1) % entrees.length
        : e.key === "ArrowLeft"
        ? (n - 1 + entrees.length) % entrees.length
        : e.key === "Home"
        ? 0
        : e.key === "End"
        ? entrees.length - 1
        : null;
      if (cible === null) return;
      e.preventDefault();
      ouvrir(cible, true);
    });
    panneau.id = `${id}-panneau`;
    panneau.setAttribute("role", "tabpanel");
    panneau.setAttribute("aria-labelledby", id);
    boutons.push(bouton);
    onglets.appendChild(bouton);
  });
  ouvrir(0, false);
  return onglets;
}

// ── LE MESSAGE DE CLÔTURE EN ONGLETS ─────────────────────────────────
//
//  « La D » — 23 décembre, pour le message posté à la clôture. Le
//  serveur écrit un bloc par joueur (`.wm-bilanp__joueur`), lisible
//  sans script ; ici, à deux joueurs ou plus, ces blocs deviennent des
//  onglets, le sien en premier et ouvert. Un message posté avant le
//  23 décembre n'a pas ces blocs, et reste tel qu'il est.

/** Ce que compte un bloc de joueur du message posté, relu dans la page. */
function comptesDuBloc(bloc: Element): ComptesDUnJoueur {
  const section = (titre: string) =>
    [...bloc.querySelectorAll(".wm-bilanp__section")]
      .find((s) => s.textContent?.trim() === titre)?.nextElementSibling ?? null;
  const cartes = (titre: string, classe: string) => [
    ...(section(titre)?.querySelectorAll(classe) ?? []),
  ];
  return {
    captures: cartes("CAPTURÉ", ".wm-bilanp__prise").length,
    //  LES NIVEAUX NE SONT PAS DANS LE MESSAGE : il dit l'expérience,
    //  pas le niveau d'arrivée. L'onglet parle donc en XP.
    niveaux: 0,
    xp: cartes("EXPÉRIENCE", ".wm-bilanp__legende")
      .reduce((n, l) => n + nombreLu(l.textContent), 0),
    trouvailles: cartes("TROUVÉ", ".wm-bilanp__objet-dit")
      .reduce((n, l) => n + nombreLu(l.textContent), 0),
    croises: cartes("CROISÉ", ".wm-bilanp__prise").length,
  };
}

export function ongletsDesBilansPostes(
  { doc, moi = null, monAvatar = null }: {
    readonly doc: Document;
    readonly moi?: string | null;
    readonly monAvatar?: string | null;
  },
): number {
  const avatars = lecteurDAvatars(doc);
  let poses = 0;
  doc.querySelectorAll<HTMLElement>(".wm-bilanp").forEach((bilan, k) => {
    if (bilan.previousElementSibling?.classList.contains("wm-bilan__onglets")) return;
    const blocs = [...bilan.querySelectorAll<HTMLElement>(":scope > .wm-bilanp__joueur")];
    if (blocs.length < 2) return;
    const joueurs = blocs.map((bloc) => {
      const pseudo = pseudoLu(bloc.querySelector(".wm-bilanp__pseudo")?.textContent);
      const mien = moi !== null && pseudo === moi;
      return {
        pseudo,
        resume: resumeDesComptes(comptesDuBloc(bloc), mien),
        avatar: (mien ? monAvatar : null) ?? avatars.get(pseudo) ?? null,
        panneau: bloc,
      };
    });
    bilan.classList.add("wm-bilanp--onglets");
    bilan.before(rangeeDOnglets(doc, ordreDesOnglets(joueurs, moi), `wm-bilanp-${k}-onglet`));
    poses += 1;
  });
  return poses;
}

/**
 * Pose le module, et rend `true` s'il a été posé.
 *
 * Il ne se pose pas quand il n'y a rien à montrer : un sujet sans
 * registre n'a pas besoin d'un cadre vide au-dessus de son premier
 * message. Le joueur verra le module apparaître à sa première action,
 * ce qui est le bon moment pour le découvrir.
 */
export async function poserLeBilan(
  {
    doc,
    registre,
    catalogue,
    brouillon = null,
    decor = null,
    pseudosDuSujet,
    moi = null,
    monAvatar = null,
    equipeDuSujet,
  }: Dependances,
): Promise<boolean> {
  const sujetId = sujetDepuisAdresse(doc.location?.pathname ?? "");
  if (sujetId === null) return false;

  const ancre = premierMessage(doc);
  if (ancre === null) return false;

  const lignes = lignesDepuis(await registre.lignesDuSujet(sujetId));
  if (lignes.length === 0) return false;

  //  On ne demande que les noms qu'on va écrire. `aNommer` travaille sur
  //  le cumul de TOUS les joueurs : une seule requête d'objets pour le
  //  sujet entier, pas une par colonne.
  const tout = cumuler([...parJoueur(lignes).values()].flat());
  const quoi = aNommer(tout);
  const especes = new Map<number, string>();
  for (const id of quoi.especes) {
    const nom = await catalogue.nomEspece(id);
    if (nom !== null) especes.set(id, nom);
  }
  const objets = await registre.nomsDObjets(quoi.objets);

  //  ── LES POKÉMON NE SONT PAS NOMMÉS ICI, ET C'EST ASSUMÉ ─────────
  //
  //  `xpParPokemon` est indexée par identifiant, et le module écrivait
  //  l'UUID : « EXPÉRIENCE : 3f2a7c1e-… +48 ». Jamais vu par un
  //  joueur — aucune clôture n'avait encore versé d'expérience — mais
  //  le premier bilan complet l'aurait montré.
  //
  //  TABLE VIDE PLUTÔT QU'UNE REQUÊTE DE PLUS : le module se pose sur
  //  chaque sujet de zone, et il ne demande déjà que les noms qu'il va
  //  écrire. `ligneEnAttente` écrit « ton Pokémon » pour ce qu'elle ne
  //  sait pas nommer, ce qui est vrai et lisible.
  //
  //  LE BILAN POSTÉ, LUI, LES NOMME — `pokemon_nommes` (0053), lue par
  //  la relève. C'est lui qui reste dans le sujet ; ce module est un
  //  aperçu de ce qui sera versé.
  //  UN RÉPERTOIRE ILLISIBLE NE FAIT PAS TOMBER LE BILAN : on
  //  retombe sur les pseudos de la page, qui valent mieux que rien.
  const [noms, equipe] = await Promise.all([
    pseudosDuSujet === undefined ? [] : pseudosDuSujet(sujetId).catch(() => []),
    equipeDuSujet === undefined ? null : equipeDuSujet(sujetId).catch(() => null),
  ]);

  //  ── « TON POKÉMON », C'ÉTAIT UNE CARTE VIDE ───────────────────────
  //
  //  Ce module passait une carte des Pokémon vide : chaque gain
  //  d'expérience s'écrivait « ton Pokémon », faute de nom. L'équipe de
  //  `mon_sujet` porte l'identifiant de chacun, et c'est celui du
  //  registre. On ne nomme que les siens : c'est la seule équipe qu'on
  //  a, et les identifiants ne se croisent pas d'un joueur à l'autre.
  const pokemon = new Map<string, { nom: string; especeId: number }>();
  for (const m of equipe ?? []) {
    if (m.pokemonId !== undefined) {
      pokemon.set(m.pokemonId, { nom: nomDuMembre(m), especeId: m.especeId });
    }
  }

  const colonnes = colonnesDuBilan(
    lignes,
    pseudoParJoueur(lignes, lecteurDePseudos(doc), repertoireDesJoueurs(noms)),
    { especes, objets, pokemon },
  );
  if (colonnes.length === 0) return false;

  const adresse = decor === null
    ? () => null
    : composerLesAdresses(decor.vignettes ?? null, decor.fossiles ?? null, decor.depot);

  const module = element(doc, "section", "wm-bilan");
  module.setAttribute("aria-label", "Bilan du sujet");
  const cadre = element(doc, "div", "wm-bilan__cadre");
  const titre = element(doc, "h2", "wm-bilan__titre", "Bilan du sujet");
  cadre.appendChild(titre);

  const vues = ordreDesOnglets(
    colonnes.map(({ ligne }) => {
      const mien = moi !== null && ligne.pseudo === moi;
      return {
        pseudo: ligne.pseudo,
        mien,
        vue: vueDuBilan(
          ligne,
          mien ? equipe : null,
          adresse,
          mien,
          adresseDeLOeuf(decor?.depot ?? null),
        ),
      };
    }),
    moi,
  );

  const grille = element(doc, "div", "wm-bilan__colonnes");
  if (vues.length === 1) {
    const [{ vue, mien }] = vues;
    grille.appendChild(colonneDuJoueur(doc, decor, vue, mien));
  } else {
    //  ── UN ONGLET PAR JOUEUR (piste D, 22 décembre) ─────────────────
    //
    //  « Si je suis le joueur, je vois MON onglet en premier, ouvert. »
    //  Le titre du bloc se tait à l'écran : les onglets disent déjà de
    //  qui on lit le bilan. Il reste pour les lecteurs d'écran.
    titre.classList.add("wm-bilan__titre--cache");
    module.classList.add("wm-bilan--onglets");
    const avatars = lecteurDAvatars(doc);
    const entrees = vues.map(({ pseudo, mien, vue }) => ({
      pseudo,
      resume: resumeDuJoueur(vue, mien),
      avatar: (mien ? monAvatar : null) ?? avatars.get(pseudo) ?? null,
      panneau: colonneDuJoueur(doc, decor, vue, mien, false),
    }));
    for (const e of entrees) grille.appendChild(e.panneau);
    module.appendChild(rangeeDOnglets(doc, entrees, "wm-bilan-onglet"));
  }
  cadre.appendChild(grille);

  const pied = element(doc, "div", "wm-bilan__pied");
  //  UN SUJET DÉJÀ CLÔTURÉ n'a plus rien à clôturer.
  const clos = sujetClos(doc.title ?? "");
  //  La phrase qui empêche le malentendu le plus coûteux du projet.
  pied.appendChild(element(
    doc,
    "p",
    "wm-bilan__note",
    clos ? "Le sujet est clôturé." : "Rien n'est acquis tant que le sujet n'est pas clôturé.",
  ));
  //  Le bouton ferme le module : c'est la dernière chose qu'on lit, et
  //  c'est la seule qu'on puisse faire depuis ici.
  if (brouillon !== null && !clos) pied.appendChild(boutonDeCloture(doc, brouillon));
  cadre.appendChild(pied);
  module.appendChild(cadre);

  ancre.parentNode?.insertBefore(module, ancre);
  return true;
}
