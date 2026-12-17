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

import {
  rubriquesEnAttente,
  type SectionDuBilan,
  sectionsDuBilan,
} from "../../application/bilan.ts";
import type { CarteDesVignettes } from "../../application/vignette-objet.ts";
import type { NomDeJoueur } from "../../navigateur/recap.ts";
import { adresseDuSprite } from "./module-recap.ts";
import {
  aNommer,
  colonnesDuBilan,
  etatDuBoutonDeCloture,
  lignesDepuis,
  parJoueur,
  pseudoParJoueur,
  repertoireDesJoueurs,
} from "../../navigateur/bilan.ts";
import { basculerLaCloture, clotureDemandee } from "../../navigateur/redaction.ts";
import { cumuler } from "../../domaine/cloture.ts";
import type { Catalogue } from "./catalogue.ts";
import type { Brouillon } from "./editeur.ts";
import type { LectureDuRegistre } from "./registre.ts";

/** Une section du bilan : son titre, puis ses cartes.
 *
 *  ── UNE SEULE FOIS, ET PLUS DEUX ────────────────────────────────────
 *
 *  « tu affiches à la fois en texte et en card+sprite les pokémons, ça
 *  fait doublon. bien séparer les pokémons vus & capturés ainsi que les
 *  objets utilisés et trouvés. » — 7 décembre 2026.
 *
 *  Ce module avait exactement le même défaut que le message posté :
 *  une rangée de cartes, puis les mêmes noms en rubriques juste en
 *  dessous. Les deux sont réparés par la même fonction —
 *  `sectionsDuBilan` vit dans `application/bilan.ts` et sert les deux,
 *  comme `spritesDuBilan` et `objetsDuBilan` avant elle.
 *
 *  UNE CARTE SANS IMAGE RESTE UNE CARTE. C'était l'inverse avant : un
 *  Pokémon hors Pokédex ou un objet sans vignette étaient retirés de
 *  la rangée, parce qu'une rubrique en texte les nommait à côté. Cette
 *  rubrique n'existe plus, donc les retirer les ferait disparaître. */
function sectionDuBilan(
  doc: Document,
  decor: DecorDuBilan,
  s: SectionDuBilan,
): readonly HTMLElement[] {
  const sortie: HTMLElement[] = [
    element(doc, "p", "wm-bilan__section", s.titre),
  ];

  if (s.pokemons !== undefined) {
    const bande = element(doc, "div", "wm-bilan__prises");
    for (const v of s.pokemons) {
      const prise = element(doc, "span", "wm-bilan__prise");
      const adresse = v.especeId === null ? null : adresseDuSprite(decor.depot, v.especeId);
      if (adresse !== null) {
        const img = doc.createElement("img");
        img.className = "wm-bilan__sprite";
        img.src = adresse;
        //  VIDE : le nom est écrit juste à côté, et le répéter ferait
        //  bégayer un lecteur d'écran.
        img.alt = "";
        img.loading = "lazy";
        prise.appendChild(img);
      }
      prise.appendChild(element(doc, "span", "wm-bilan__nom", v.nom));
      if (v.legende !== "") {
        prise.appendChild(element(doc, "span", "wm-bilan__legende", v.legende));
      }
      bande.appendChild(prise);
    }
    sortie.push(bande);
  }

  if (s.objets !== undefined) {
    const bande = element(doc, "div", "wm-bilan__objets");
    for (const o of s.objets) {
      const case_ = element(doc, "span", "wm-bilan__objet");
      if (o.adresse !== null) {
        const img = doc.createElement("img");
        img.className = "wm-bilan__objet-image";
        img.src = o.adresse;
        img.alt = "";
        img.loading = "lazy";
        case_.appendChild(img);
      }
      case_.append(
        element(doc, "span", "wm-bilan__objet-nom", o.nom),
        //  LE SENS EST DANS LE TITRE DE LA SECTION : « TROUVÉ » au-dessus
        //  de l'une, « UTILISÉ » au-dessus de l'autre. L'écrire aussi sur
        //  chaque carte était le même doublon, en plus petit.
        element(doc, "span", "wm-bilan__objet-dit", `× ${o.quantite}`),
      );
      bande.appendChild(case_);
    }
    sortie.push(bande);
  }

  return sortie;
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
};

export type DecorDuBilan = {
  readonly depot: string | null;
  readonly vignettes?: CarteDesVignettes | null;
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

/**
 * Pose le module, et rend `true` s'il a été posé.
 *
 * Il ne se pose pas quand il n'y a rien à montrer : un sujet sans
 * registre n'a pas besoin d'un cadre vide au-dessus de son premier
 * message. Le joueur verra le module apparaître à sa première action,
 * ce qui est le bon moment pour le découvrir.
 */
export async function poserLeBilan(
  { doc, registre, catalogue, brouillon = null, decor = null, pseudosDuSujet }: Dependances,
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
  const noms = pseudosDuSujet === undefined
    ? []
    : await pseudosDuSujet(sujetId).catch(() => []);
  const colonnes = colonnesDuBilan(
    lignes,
    pseudoParJoueur(lignes, lecteurDePseudos(doc), repertoireDesJoueurs(noms)),
    { especes, objets, pokemon: new Map() },
  );
  if (colonnes.length === 0) return false;

  const module = element(doc, "section", "wm-bilan");
  module.setAttribute("aria-label", "Bilan du sujet");
  module.appendChild(element(doc, "h2", "wm-bilan__titre", "Bilan du sujet"));

  const grille = element(doc, "div", "wm-bilan__colonnes");
  for (const { ligne } of colonnes) {
    const colonne = element(doc, "article", "wm-bilan__colonne");
    //  L'AROBASE EST ÉCRITE ICI, EXPRÈS. Elle arrivait jusque-là par
    //  accident, collée au pseudo lu dans le thème ; maintenant que la
    //  lecture la retire, c'est l'affichage qui la pose. À l'écran,
    //  rien ne bouge — et le pseudo, lui, est redevenu un pseudo.
    colonne.appendChild(element(doc, "h3", "wm-bilan__pseudo", `@${ligne.pseudo}`));

    //  ── LES IMAGES D'ABORD, LES MOTS ENSUITE ──────────────────────
    //
    //  « c'est ici que je voulais tous les sprites » — 3 décembre, en
    //  pointant ce module. Les deux autres endroits qui disent la même
    //  chose les avaient déjà : le bilan POSTÉ et le panneau « où j'en
    //  suis ». Celui-ci était resté aux rubriques seules.
    //
    //  LES MÊMES FONCTIONS QUE LE MESSAGE POSTÉ, pas une seconde
    //  façon de choisir quoi montrer : `spritesDuBilan` et
    //  `objetsDuBilan` vivent dans `application/bilan.ts` et servent
    //  les deux. Deux listes écrites séparément finiraient par ne plus
    //  dire la même chose — c'est exactement ce qui est arrivé aux
    //  adresses de sprite entre le message et le panneau.
    const sections = decor === null ? [] : sectionsDuBilan(ligne, decor.vignettes ?? null);
    for (const s of sections) {
      for (const noeud of sectionDuBilan(doc, decor as DecorDuBilan, s)) {
        colonne.appendChild(noeud);
      }
    }

    //  ── ET LES POKÉDOLLARS, QUI N'ONT PAS DE CARTE ────────────────
    //
    //  La seule rubrique qui reste en texte, parce qu'elle ne nomme
    //  rien. Ici c'est un ÉCART en attente — « +350 » — et pas un
    //  solde : rien n'est acquis avant la clôture.
    const rubriques = rubriquesEnAttente(ligne)
      .filter((x) => x.etiquette === "POKÉDOLLARS");
    if (sections.length === 0 && rubriques.length === 0) {
      //  Nommé mais rien à verser : on le dit, comme le fait le message
      //  posté. Une colonne vide ressemblerait à un bogue.
      colonne.appendChild(
        element(doc, "p", "wm-bilan__rien", "Rien à verser pour l'instant."),
      );
    } else if (rubriques.length > 0) {
      const liste = element(doc, "dl", "wm-bilan__rubriques");
      for (const { etiquette, valeur } of rubriques) {
        liste.appendChild(element(doc, "dt", "wm-bilan__etiquette", etiquette));
        liste.appendChild(element(doc, "dd", "wm-bilan__valeur", valeur));
      }
      colonne.appendChild(liste);
    }
    grille.appendChild(colonne);
  }
  module.appendChild(grille);

  //  La phrase qui empêche le malentendu le plus coûteux du projet.
  module.appendChild(element(
    doc,
    "p",
    "wm-bilan__note",
    "Rien n'est acquis tant que le sujet n'est pas clôturé.",
  ));

  //  Le bouton ferme le module : c'est la dernière chose qu'on lit, et
  //  c'est la seule qu'on puisse faire depuis ici.
  if (brouillon !== null) module.appendChild(boutonDeCloture(doc, brouillon));

  ancre.parentNode?.insertBefore(module, ancre);
  return true;
}
