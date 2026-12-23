/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-boutique.ts
//
//  COUVERT PAR : outils/boutique.mjs — le catalogue réel du dépôt monté
//  dans un navigateur, avec une réponse rapide, et ce que les soixante-huit
//  boutons font au message.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit dire
//   quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  Le panier, posé par-dessus le catalogue écrit dans le message.
//
//  ── ON RECONNAÎT LA BOUTIQUE À SON BALISAGE, PAS À SON NUMÉRO ────────
//
//  La porte d'entrée est la présence de `.wm-boutique` dans la page,
//  jamais `t977`. Trois raisons, et la troisième suffirait :
//
//    · Callista peut déplacer ou renommer le sujet sans rien casser ;
//    · elle peut en ouvrir un deuxième — une boutique saisonnière, un
//      stand d'évent — sans qu'on touche au code ;
//    · un identifiant en dur serait une quatrième source de vérité, et
//      on en a déjà perdu assez à les faire diverger.
//
//  ── SANS JAVASCRIPT, LE SUJET RESTE UNE BOUTIQUE ─────────────────────
//
//  Planche 30 : le catalogue est écrit en dur dans le message, et le
//  script ne fait qu'ajouter des boutons par-dessus une liste qui existe
//  déjà. Si ce fichier ne se charge pas, on lit les prix et on commande
//  à la main. **Rien de ce qu'on ajoute ici n'est nécessaire à la
//  lecture.**
//
//  ── ET RIEN NE PART SANS LE JOUEUR ───────────────────────────────────
//
//  « Commander » écrit le bloc dans la réponse rapide et amène le joueur
//  dessus. C'est lui qui envoie. Même règle que le bouton de clôture, et
//  même raison : il n'existe aucune API d'écriture chez Forumactif, et
//  c'est très bien.
//
//  ── LES « + » NE TOUCHENT PLUS AU MESSAGE, DEPUIS LE 15 OCTOBRE ──────
//
//  Callista, après avoir essayé la barre d'actions : « je n'aime pas le
//  fait que ça ajoute une balise dans mon texte, je veux que ce soit
//  automatique quand je clique […] pareil pour le panier. »
//
//  Le panier s'écrivait à CHAQUE clic, et le commentaire au-dessus de
//  `ecrire` défendait ça : « le joueur voit son bloc se construire
//  pendant qu'il remplit ». L'intention était bonne et le résultat
//  mauvais : on remplit un panier en vingt clics, et pendant ces vingt
//  clics un bloc de syntaxe grossit au milieu de ce qu'on écrit.
//
//  Le panier vit donc dans la PAGE — compteurs, lignes surlignées,
//  total sur le bouton — et le bloc s'écrit à deux moments seulement :
//  au clic sur « Commander », et à l'envoi du formulaire. Le second
//  rattrape le cas qui coûterait une commande : remplir le panier,
//  écrire un mot, et envoyer sans avoir cliqué « Commander ».
// ════════════════════════════════════════════════════════════════════

import {
  ajuster,
  type Article,
  Bourse,
  combien,
  etatDuBouton,
  lignesDuPanier,
  nombreDArticles,
  type Panier,
  PANIER_VIDE,
  pokedollars,
  total as totalDuPanier,
} from "../../navigateur/boutique.ts";
import { poserLaVente, poserLePanier } from "../../navigateur/redaction.ts";
import type { LignePanier } from "../../domaine/panier.ts";
import type { Brouillon } from "./editeur.ts";

/** Le catalogue, lu dans le message.
 *
 *  Le prix est repris du TEXTE affiché, pas d'un attribut : ce que le
 *  joueur lit est ce qu'on additionne. Un attribut qui dirait autre
 *  chose que le texte visible serait un piège, et la planche 30 est
 *  claire — c'est le message qui fait foi côté joueur, et le serveur
 *  côté facture. */
export function catalogueDe(doc: Document, bloc = ".wm-boutique"): readonly Article[] {
  const sortie: Article[] = [];
  const vus = new Set<number>();
  for (
    const li of doc.querySelectorAll<HTMLElement>(`${bloc} li[data-wm-objet]`)
  ) {
    const objetId = Number(li.dataset.wmObjet);
    if (!Number.isInteger(objetId) || objetId <= 0 || vus.has(objetId)) continue;
    const nom = li.querySelector(".wm-boutique__nom")?.textContent?.trim() ?? "";
    const brut = li.querySelector(".wm-boutique__prix")?.textContent ?? "";
    //  « 1 200 ₽ » : on retire tout ce qui n'est pas un chiffre. Les
    //  espaces des milliers peuvent être fines, insécables ou ordinaires
    //  selon ce que l'éditeur de Forumactif a laissé passer.
    const prix = Number(brut.replace(/[^\d]/g, ""));
    if (nom === "" || !Number.isInteger(prix) || prix <= 0) continue;
    vus.add(objetId);
    sortie.push({ objetId, nom, prix });
  }
  return sortie;
}

function element(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Fait défiler jusqu'au formulaire de réponse et y met le curseur.
 *
 *  Le catalogue est long : sans ça, on clique sur « Commander » tout en
 *  haut et il ne se passe rien de visible. */
function amenerAlaReponse(doc: Document): void {
  const cible = doc.querySelector("#quick_reply") ??
    doc.querySelector("form[name=post]") ??
    doc.querySelector("#text_editor_textarea");
  try {
    (cible as HTMLElement | null)?.scrollIntoView?.({ block: "center" });
    doc.querySelector<HTMLTextAreaElement>("#text_editor_textarea")?.focus?.();
  } catch {
    //  Le bloc est écrit, c'est l'essentiel.
  }
}

export type Dependances = {
  readonly doc: Document;
  /** Absent est un cas normal : visiteur déconnecté, sujet verrouillé.
   *  Le catalogue reste lisible, on n'ajoute simplement aucun bouton. */
  readonly brouillon: Brouillon | null;
  /** Ce que le joueur a en poche — voir `Bourse`.
   *
   *  « est-ce qu'on peut afficher aussi combien j'ai de pokédollars
   *  pour savoir si je vais en avoir assez pour acheter ce que je
   *  souhaite ? » — 8 décembre 2026. On remplissait son panier sans
   *  savoir si on pouvait payer, et c'est le serveur qui le disait,
   *  après l'envoi du message.
   *
   *  Absente, la pastille n'existe pas : le rayon fonctionne comme
   *  avant le 8 décembre. */
  readonly bourse?: Bourse;
};

/** ── CE QUI CHANGE D'UN RAYON À L'AUTRE, 8 DÉCEMBRE ─────────────────
 *
 *  « Tu pourrais ajouter l'action de "Vendre un objet du sac" ? »
 *
 *  Vendre fait exactement les mêmes gestes qu'acheter : des compteurs
 *  sur des cartes, un récapitulatif, un bouton qui écrit un bloc dans
 *  la réponse. Copier ces deux cents lignes aurait donné deux endroits
 *  à corriger, et le jour où l'un des deux l'aurait été seul, un des
 *  deux rayons aurait gardé le défaut.
 *
 *  Quatre choses diffèrent, et les voici. */
export type Rayon = {
  /** Le bloc où vivent les cartes. Deux blocs, deux paniers — c'est ce
   *  qui permet aux deux rayons de cohabiter dans un message. */
  readonly bloc: string;
  /** Ce que le bouton écrit dans la réponse. */
  readonly poser: (texte: string, lignes: readonly LignePanier[]) => string;
  /** Ce que la boutique compte pour un article : son prix d'achat, ou
   *  ce qu'elle en donne. */
  readonly compter: (prix: number) => number;
  /** Le verbe, pour le bouton et pour la note. */
  readonly verbe: string;
  /** Dans quel sens va l'argent : −1 on paie, +1 on touche.
   *
   *  UN NOMBRE ET PAS UN BOOLÉEN, parce qu'il sert à CALCULER :
   *  `enPoche + sens * total`. Un drapeau aurait demandé un `if` à
   *  chaque usage, et c'est dans ces `if` que le signe se perd. */
  readonly sens: -1 | 1;
};

const ACHETER: Rayon = {
  bloc: ".wm-boutique",
  poser: poserLePanier,
  compter: (prix) => prix,
  verbe: "Commander",
  sens: -1,
};

const VENDRE: Rayon = {
  bloc: ".wm-revente",
  poser: poserLaVente,
  //  LA MOITIÉ, ARRONDIE VERS LE BAS. La règle est dans le domaine —
  //  `prixDeRevente` — et ce qui ne se revend pas vaut zéro ici : les
  //  cartes du rayon de vente portent déjà le prix de revente, donc
  //  `prix` est ce que la boutique donne, pas ce qu'elle demande.
  compter: (prix) => prix,
  verbe: "Vendre",
  sens: 1,
};

/**
 * Pose les compteurs et le panier. Rend `true` s'ils ont été posés.
 *
 * Ne fait rien du tout si la page n'est pas une boutique, ou s'il n'y a
 * pas de formulaire de réponse.
 */
export function poserLaBoutique(d: Dependances): boolean {
  return poserUnRayon(d, ACHETER);
}

/** Le rayon de vente, s'il y en a un dans la page.
 *
 *  Il vit dans le MÊME sujet que le catalogue, sous lui — « Dans le
 *  sujet de la boutique, sous le catalogue », 8 décembre. Deux blocs,
 *  donc deux paniers : on peut acheter et vendre dans la même réponse
 *  sans que l'un efface l'autre. */
export function poserLaRevente(d: Dependances): boolean {
  return poserUnRayon(d, VENDRE);
}

function poserUnRayon(
  { doc, brouillon, bourse: laBourse }: Dependances,
  rayon: Rayon,
): boolean {
  const bloc = doc.querySelector(rayon.bloc);
  if (bloc === null || brouillon === null) return false;

  const catalogue = catalogueDe(doc, rayon.bloc);
  if (catalogue.length === 0) return false;

  let panier: Panier = PANIER_VIDE;

  //  ── LA BOURSE, 8 DÉCEMBRE ───────────────────────────────────────
  //
  //  « est-ce qu'on peut afficher aussi combien j'ai de pokédollars
  //  pour savoir si je vais en avoir assez pour acheter ce que je
  //  souhaite ? »
  //
  //  DEUX CHIFFRES, ET LE SECOND EST CELUI QU'ON CHERCHE : ce qu'on a,
  //  et ce qu'il restera. Le solde seul oblige à soustraire de tête le
  //  total affiché sur le bouton, carte après carte.
  //
  //  ELLE NE S'AFFICHE PAS SANS SOLDE CONNU. Un « — ₽ » à la place
  //  d'un chiffre est une promesse d'information qu'on ne tient pas.
  const bourse = element(doc, "p", "wm-boutique__bourse");
  bourse.hidden = true;

  //  La barre de validation, posée à la fin du bloc. On la construit
  //  avant les compteurs : ils ont besoin de la rafraîchir.
  const barre = element(doc, "div", "wm-boutique__barre");
  const bouton = doc.createElement("button");
  bouton.type = "button";
  bouton.className = "wm-boutique__valider";
  const note = element(
    doc,
    "p",
    "wm-boutique__note",
    rayon.verbe === "Vendre"
      ? "Le bloc sera écrit dans ta réponse. Rien ne part sans toi, et c'est le serveur qui vérifie ton sac avant de payer."
      : "Le bloc sera écrit dans ta réponse. Rien ne part sans toi, et c'est le serveur qui facture.",
  );

  //  ── LE PANIER SE VOIT, 8 DÉCEMBRE ───────────────────────────────
  //
  //  « De même, il faudrait améliorer comme on ajoute/on enlève des
  //  objets. Avec un suivi de son panier dans le message. »
  //
  //  Le panier existait déjà, mais il ne se lisait nulle part : un
  //  compteur sur chaque carte, un total sur le bouton, et rien qui
  //  dise CE QU'IL Y A DEDANS. Pour le savoir il fallait remonter le
  //  catalogue et relire les trente-quatre compteurs.
  //
  //  LA LISTE EST CACHÉE QUAND LE PANIER EST VIDE, et pas affichée
  //  vide : un encadré « votre panier est vide » sur une page où l'on
  //  n'a encore rien fait est du bruit.
  const recap = element(doc, "ul", "wm-boutique__recap");
  const sommeNom = (objetId: number) =>
    catalogue.find((a) => a.objetId === objetId)?.nom ?? `objet ${objetId}`;

  const redireLePanier = () => {
    recap.textContent = "";
    const lignes = lignesDuPanier(panier, catalogue);
    recap.hidden = lignes.length === 0;
    for (const { objetId, quantite } of lignes) {
      const article = catalogue.find((a) => a.objetId === objetId);
      const li = element(doc, "li", "wm-boutique__ligne");
      li.appendChild(element(doc, "span", "wm-boutique__combien", `${quantite} ×`));
      li.appendChild(element(doc, "span", "wm-boutique__quoi", sommeNom(objetId)));
      li.appendChild(element(
        doc,
        "span",
        "wm-boutique__sous-total",
        pokedollars((article?.prix ?? 0) * quantite),
      ));
      //  UN BOUTON POUR RETIRER LA LIGNE ENTIÈRE. Remonter au
      //  catalogue pour cliquer sept fois sur « − » est le geste que
      //  cette liste doit éviter, pas reproduire.
      const oter = doc.createElement("button");
      oter.type = "button";
      oter.className = "wm-boutique__oter";
      oter.textContent = "×";
      oter.setAttribute("aria-label", `Retirer ${sommeNom(objetId)} du panier`);
      oter.addEventListener("click", () => {
        panier = ajuster(panier, objetId, -quantite);
        rafraichir();
      });
      li.appendChild(oter);
      recap.appendChild(li);
    }
  };

  /** Ce qu'il manque pour payer ce panier. 0 sans solde connu. */
  const manque = (): number => {
    const enPoche = laBourse?.solde ?? null;
    return enPoche === null
      ? 0
      : Math.max(0, -(enPoche + rayon.sens * totalDuPanier(panier, catalogue)));
  };

  const compteurs: (() => void)[] = [];
  const rafraichir = () => {
    const { actif, libelle } = etatDuBouton(panier, catalogue, rayon.verbe, manque());
    bouton.textContent = libelle;
    bouton.disabled = !actif;
    for (const c of compteurs) c();
    redireLePanier();
    redireLaBourse();
  };

  /** Ce qu'on a, et ce qu'il restera.
   *
   *  LE SENS VIENT DU RAYON : acheter retire, vendre ajoute. C'est le
   *  seul endroit du module où les deux rayons ne font pas le même
   *  geste, et `rayon.sens` le porte plutôt qu'un test sur le verbe —
   *  un test sur un libellé se casse le jour où le bouton change de
   *  mot.
   *
   *  « IL TE MANQUE », ET LE BOUTON S'ÉTEINT DEPUIS LE 23 DÉCEMBRE :
   *  « il faut vérifier que j'ai assez d'argent avant de demander ». On
   *  le laissait cliquable le 8, pour préparer son panier et vendre
   *  d'abord — mais dans un même message l'achat passe avant la vente,
   *  donc cette commande-là était refusée à tous les coups. */
  function redireLaBourse(): void {
    const enPoche = laBourse?.solde ?? null;
    bourse.hidden = enPoche === null;
    if (enPoche === null) return;
    const total = totalDuPanier(panier, catalogue);
    const apres = enPoche + rayon.sens * total;
    //  `pokedollars` POSE DÉJÀ LE ₽ : l'ajouter ici donnait « 4 200 ₽ ₽ ».
    const mot = pokedollars;
    bourse.classList.toggle("wm-boutique__bourse--court", apres < 0);
    bourse.textContent = total === 0
      ? `Tu as ${mot(enPoche)}.`
      : apres < 0
      ? `Tu as ${mot(enPoche)} — il te manque ${mot(-apres)}.`
      : rayon.sens < 0
      ? `Tu as ${mot(enPoche)} — il te restera ${mot(apres)}.`
      : `Tu as ${mot(enPoche)} — tu auras ${mot(apres)}.`;
  }

  /** Écrit le panier dans le brouillon. Appelé à DEUX moments : au clic
   *  sur « Commander », et à l'envoi du formulaire — voir l'en-tête.
   *
   *  `poserLePanier` REMPLACE le bloc présent au lieu de l'empiler :
   *  écrire deux fois ne commande pas deux fois. */
  const ecrire = () => {
    //  UN PANIER QU'ON NE PEUT PAS PAYER NE PART PAS, même par le bouton
    //  « Envoyer » du forum : zéro ligne retire aussi le bloc écrit avant
    //  que le panier ne devienne trop cher.
    const lignes = manque() > 0 ? [] : lignesDuPanier(panier, catalogue);
    brouillon.ecrire(rayon.poser(brouillon.lire(), lignes));
  };

  for (
    const li of doc.querySelectorAll<HTMLElement>(`${rayon.bloc} li[data-wm-objet]`)
  ) {
    const objetId = Number(li.dataset.wmObjet);
    const article = catalogue.find((a) => a.objetId === objetId);
    if (article === undefined) continue;

    //  `data-wm-combien` EST POSÉ PAR `module-revente.ts` sur les
    //  cartes du comptoir de rachat. Absent — tout le catalogue — il
    //  ne borne rien.
    const brut = Number(li.dataset.wmCombien);
    const combienOnEnA = Number.isInteger(brut) && brut > 0 ? brut : null;

    const commandes = element(doc, "span", "wm-boutique__commandes");
    const compte = element(doc, "span", "wm-boutique__compte");

    const pas = (delta: number, signe: string, quoi: string) => {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = "wm-boutique__pas";
      b.textContent = signe;
      //  Le signe seul ne dit rien à un lecteur d'écran : il y en a
      //  trente-quatre paires sur la page, toutes identiques.
      b.setAttribute("aria-label", `${quoi} un ${article.nom}`);
      b.addEventListener("click", () => {
        //  PAS DE `ecrire()` ICI. Un clic change le panier, et le panier
        //  est dans la page : compteur, ligne surlignée, total sur le
        //  bouton. Le message du joueur n'est pas touché.
        //
        //  ON NE VEND PAS CE QU'ON N'A PAS, 8 décembre. Le comptoir de
        //  rachat écrit sur chaque carte combien le joueur en possède ;
        //  le « + » s'arrête là. Le serveur refuserait de toute façon,
        //  mais laisser monter le compteur jusqu'à 99 sur un sac qui en
        //  contient deux, c'est promettre un refus.
        if (
          delta > 0 && combienOnEnA !== null &&
          combien(panier, objetId) >= combienOnEnA
        ) return;
        panier = ajuster(panier, objetId, delta);
        rafraichir();
      });
      return b;
    };

    commandes.appendChild(pas(-1, "−", "Retirer"));
    commandes.appendChild(compte);
    commandes.appendChild(pas(+1, "+", "Ajouter"));
    //  DANS LE PIED DE LA CARTE, en face du prix. Ajoutés au `li`, ils
    //  tombaient SOUS le prix — la carte du 8 décembre range le prix
    //  et les boutons sur la même ligne, et c'est le pied qui la
    //  tient. Le repli sur `li` garde le vieux gabarit utilisable :
    //  un message collé il y a un mois n'a pas de pied.
    (li.querySelector(".wm-boutique__pied") ?? li).appendChild(commandes);

    compteurs.push(() => {
      const n = combien(panier, objetId);
      //  « ZÉRO » ET PAS LE VIDE — 8 décembre. La case gardait sa
      //  largeur mais restait blanche : entre « rien de commandé » et
      //  « le compteur n'a pas encore réagi à mon clic », rien ne les
      //  distinguait. Un zéro écrit répond aux deux.
      compte.textContent = String(n);
      li.classList.toggle("wm-boutique__article--pris", n > 0);
      //  Le sous-total ne s'affiche qu'à partir de deux : à un
      //  exemplaire il répéterait le prix affiché à côté.
      compte.title = n > 1 ? pokedollars(article.prix * n) : "";
    });
  }

  bouton.addEventListener("click", () => {
    ecrire();
    rafraichir();
    amenerAlaReponse(doc);
  });

  //  LE RÉCAPITULATIF AVANT LA BARRE : on lit ce qu'on a pris, puis on
  //  commande. L'inverse mettrait le bouton au milieu.
  bloc.appendChild(recap);
  bloc.appendChild(bourse);
  barre.appendChild(bouton);
  barre.appendChild(note);
  bloc.appendChild(barre);

  //  Le joueur peut effacer le bloc à la main. On ne cherche PAS à
  //  relire le panier depuis son texte pour se resynchroniser : le bloc
  //  ne porte que des identifiants et des quantités, et reconstruire un
  //  panier à partir de lui donnerait l'illusion d'un état partagé qui
  //  n'existe pas. Le panier vit dans la page, le temps de la page.
  //  L'ENVOI, PAR LES DEUX CHEMINS, comme la barre d'actions : un
  //  `form.submit()` appelé en JavaScript n'émet pas `submit`, et
  //  Forumactif en appelle. La phase de capture passe avant les scripts
  //  du forum, dont l'un pourrait arrêter la propagation.
  //
  //  On n'écrit QUE si le panier n'est pas vide : un message sans
  //  commande ne doit pas partir avec un bloc de panier vide.
  const formulaire = doc.querySelector("#quick_reply") ?? doc.querySelector("form[name=post]");
  if (formulaire !== null) {
    const aLenvoi = () => {
      if (nombreDArticles(panier) > 0) ecrire();
    };
    formulaire.addEventListener("submit", aLenvoi, { capture: true });
    for (const envoi of formulaire.querySelectorAll('[type="submit"]')) {
      envoi.addEventListener("click", aLenvoi, { capture: true });
    }
  }

  brouillon.surChangement(rafraichir);
  //  LE SOLDE ARRIVE APRÈS LA PAGE : il vient de Supabase, et le rayon
  //  ne l'attend pas pour se poser. Voir `Bourse`.
  laBourse?.surChangement(rafraichir);
  rafraichir();
  return true;
}
