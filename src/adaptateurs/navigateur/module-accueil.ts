/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-accueil.ts
//
//  COUVERT PAR : outils/accueil.mjs — le bloc d'accueil, son repli et ses images.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit dire
//   quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  Le bloc d'accueil, maquette `390:3170` : contexte, liens rapides,
//  partenaires, votes, staff, actualités, pré-liens, et la mascotte.
//
//  QUE DU DOM. Ce qui s'affiche et ce qui est écarté se décide dans
//  `src/navigateur/accueil.ts`, où c'est testé sans navigateur. Ici on
//  dessine, et rien d'autre.
//
//  ── IL REMPLACE UN BLOC DÉJÀ LÀ, IL N'EN CRÉE PAS UN ────────────────
//
//  Callista colle une fois pour toutes, dans le message d'accueil du
//  forum, un bloc court : le texte du contexte et les sept liens, en
//  dur. Ce module le REMPLACE par la version complète.
//
//  L'ordre compte, et c'est tout l'intérêt : **sans JavaScript, la page
//  reste lisible**. C'est la même règle que le sujet de boutique, et
//  c'est la seule raison pour laquelle ce bloc de repli existe.
//
//  Corollaire : quand le fichier de données est illisible ou vide, on
//  ne touche à RIEN. Une page d'accueil blanche est pire qu'une page
//  d'accueil sans JavaScript.
//
//  ── L'INFOBULLE DES PRÉ-LIENS N'EST PAS UN `title` ──────────────────
//
//  Elle contient un LIEN — « voir le pré-lien » —, et une infobulle
//  native ne se clique pas, ne se lit pas au doigt, et disparaît au
//  moindre mouvement. C'est donc un vrai panneau : il s'ouvre au
//  survol ET au clavier, il se ferme à Échap, et il est borné à
//  l'écran comme tout ce qui flotte dans ce projet.
// ════════════════════════════════════════════════════════════════════

import type { Accueil, Lien, Prelien } from "../../navigateur/accueil.ts";
import { echelleDeLAccueil, estVide, lignesDUnPrelien } from "../../navigateur/accueil.ts";

const SVG = "http://www.w3.org/2000/svg";

function element(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  if (classe !== "") e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Un lien, ou un simple texte quand l'adresse manque.
 *
 *  LA DÉCISION EST ICI ET NULLE PART AILLEURS. Un `<a href="">`
 *  recharge la page sans rien dire ; un texte gris se voit. */
function lienOuTexte(doc: Document, lien: Lien, classe: string): HTMLElement {
  if (lien.url === "") {
    const span = element(doc, "span", `${classe} ${classe}--sans-adresse`, lien.texte);
    //  Dit à voix haute ce que le gris dit à l'œil.
    span.title = "Adresse à renseigner";
    return span;
  }
  const a = doc.createElement("a");
  a.className = classe;
  a.href = lien.url;
  a.textContent = lien.texte;
  return a;
}

/** L'étoile des partenaires, en tracé.
 *
 *  Dessinée plutôt que téléchargée : c'est une forme de huit traits,
 *  elle suit la couleur du texte, et elle ne coûte pas une requête de
 *  plus par partenaire. */
function etoile(doc: Document): SVGSVGElement {
  const s = doc.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("focusable", "false");
  const p = doc.createElementNS(SVG, "path");
  //  Quatre branches longues et quatre courtes : c'est ce qui fait
  //  l'éclat plutôt qu'une étoile de mer.
  p.setAttribute(
    "d",
    "M12 2v7M12 15v7M2 12h7M15 12h7M6.3 6.3l3.3 3.3M14.4 14.4l3.3 3.3M17.7 6.3l-3.3 3.3M9.6 14.4l-3.3 3.3",
  );
  p.setAttribute("fill", "none");
  p.setAttribute("stroke", "currentColor");
  p.setAttribute("stroke-width", "1.6");
  p.setAttribute("stroke-linecap", "round");
  s.appendChild(p);
  return s;
}

/** La puce des liens rapides, en tracé.
 *
 *  ── ELLE A ÉTÉ UN ŒIL, ET L'ŒIL NE DISAIT RIEN ─────────────────────
 *
 *  La maquette met `visibility` dans la pastille, donc un œil, et on
 *  l'a recopié. Callista le 8 octobre : « une icône adaptée pour les
 *  liens rapides ». Elle a raison, et la raison est simple : un œil
 *  veut dire « voir », « afficher », « révéler ». Ces sept entrées ne
 *  révèlent rien — ce sont des liens vers sept pages. Ce qu'elles
 *  font, c'est EMMENER.
 *
 *  Donc une flèche vers la droite, qui est le signe de « va là ». Elle
 *  garde la pastille ronde terre de la maquette, sa taille et sa place
 *  — c'est le pictogramme dedans qui change, rien d'autre.
 *
 *  Tracée, pas en ligature : c'est la règle du coin d'outils, et elle
 *  nous a déjà coûté une page affichant le mot « visibility » en clair
 *  sur sept lignes. */
function puce(doc: Document): SVGSVGElement {
  const s = doc.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("class", "wm-accueil__oeil");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("focusable", "false");
  const p = doc.createElementNS(SVG, "path");
  //  La hampe et la pointe en un seul tracé, à bouts ronds : la
  //  pastille fait 12 px de côté, un angle vif y bave.
  p.setAttribute("d", "M4 12h14M12.5 6.2 18.6 12l-6.1 5.8");
  p.setAttribute("fill", "none");
  p.setAttribute("stroke", "currentColor");
  p.setAttribute("stroke-width", "2.4");
  p.setAttribute("stroke-linecap", "round");
  p.setAttribute("stroke-linejoin", "round");
  s.appendChild(p);
  return s;
}

/** Le chevron du lien « Voir le pré-lien ».
 *
 *  La même flèche que la puce des liens rapides, sans sa pastille et
 *  sans sa hampe : le lien est déjà écrit, le signe dit seulement
 *  qu'on sort du panneau. Tracé pour la même raison que l'autre — une
 *  ligature non chargée écrit son mot en clair. */
function chevron(doc: Document): SVGSVGElement {
  const s = doc.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("class", "wm-accueil__chevron");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("focusable", "false");
  const p = doc.createElementNS(SVG, "path");
  p.setAttribute("d", "M9 5.5 16 12l-7 6.5");
  p.setAttribute("fill", "none");
  p.setAttribute("stroke", "currentColor");
  p.setAttribute("stroke-width", "2.6");
  p.setAttribute("stroke-linecap", "round");
  p.setAttribute("stroke-linejoin", "round");
  s.appendChild(p);
  return s;
}

function vignette(doc: Document, src: string, classe: string): HTMLElement {
  const cadre = element(doc, "span", classe);
  if (src !== "") {
    const img = doc.createElement("img");
    img.src = src;
    //  Vide : le nom est déjà écrit à côté, et le répéter ferait bégayer
    //  un lecteur d'écran.
    img.alt = "";
    img.loading = "lazy";
    cadre.appendChild(img);
  }
  return cadre;
}

// ── les sept blocs ──────────────────────────────────────────────────

function blocContexte(doc: Document, a: Accueil): HTMLElement | null {
  if (a.contexte === null) return null;
  const bloc = element(doc, "section", "wm-accueil__contexte");
  bloc.appendChild(element(doc, "h2", "wm-accueil__titre", a.contexte.titre));
  if (a.contexte.chapo !== "") {
    bloc.appendChild(element(doc, "p", "wm-accueil__chapo", a.contexte.chapo));
  }
  for (const p of a.contexte.paragraphes) {
    bloc.appendChild(element(doc, "p", "wm-accueil__texte", p));
  }
  if (a.contexte.lien !== null) {
    const pied = element(doc, "p", "wm-accueil__pied");
    pied.appendChild(lienOuTexte(doc, a.contexte.lien, "wm-accueil__lien"));
    bloc.appendChild(pied);
  }
  return bloc;
}

/** Le gros bloc qui pousse vers les annexes.
 *
 *  IL TIENT TOUTE LA LARGEUR, EN TÊTE DU PANNEAU, et c'est tout son
 *  propos : « c'est là que la personne va pouvoir découvrir tout
 *  l'univers du forum, donc faut le pousser à aller cliquer dessus ».
 *  Les trois liens qu'il remplace — Contexte, Règlement, Annexes —
 *  étaient des lignes de six pixels de haut dans une liste de sept,
 *  à égalité avec « Bottin ».
 *
 *  LE BOUTON EST UN VRAI LIEN, pas un `div` cliquable : on le voit
 *  dans la barre d'état avant de cliquer, il s'ouvre dans un onglet au
 *  clic du milieu, et un lecteur d'écran l'annonce comme un lien. */
function blocDecouvrir(doc: Document, a: Accueil): HTMLElement | null {
  const d = a.decouvrir;
  if (d === null) return null;
  const bloc = element(doc, "section", "wm-accueil__decouvrir");
  if (d.surtitre !== "") {
    bloc.appendChild(
      element(doc, "p", "wm-accueil__decouvrir-surtitre", d.surtitre),
    );
  }
  bloc.appendChild(element(doc, "h2", "wm-accueil__decouvrir-titre", d.titre));
  if (d.texte !== "") {
    bloc.appendChild(element(doc, "p", "wm-accueil__decouvrir-texte", d.texte));
  }
  if (d.lien !== null) {
    const bouton = lienOuTexte(doc, d.lien, "wm-accueil__decouvrir-bouton");
    //  La flèche vient APRÈS le mot, comme sur le bouton de page
    //  suivante des annexes : elle dit « ça continue par là », et elle
    //  est décorative — le mot porte déjà le sens.
    bouton.appendChild(chevron(doc));
    bloc.appendChild(bouton);
  }
  //  LE POKÉMON EN TRANSPARENCE, « tout à droite pour remplir un peu le
  //  cadre » (9 novembre). Il est DÉCORATIF : `alt` vide ET
  //  `aria-hidden`, parce qu'il ne dit rien que le titre ne dise déjà.
  //  Il arrive EN DERNIER — le CSS le sort du flux, mais sans CSS il se
  //  glisserait sinon entre le texte et son bouton.
  if (d.image !== "") {
    const img = doc.createElement("img");
    img.className = "wm-accueil__decouvrir-image";
    img.src = d.image;
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    bloc.appendChild(img);
  }
  return bloc;
}

function blocLiens(doc: Document, a: Accueil): HTMLElement | null {
  if (a.liens.length === 0) return null;
  const nav = element(doc, "nav", "wm-accueil__liens");
  nav.setAttribute("aria-label", "Accès rapides");
  const ul = element(doc, "ul", "wm-accueil__liste-liens");
  for (const lien of a.liens) {
    const li = element(doc, "li", "");
    const rangee = lienOuTexte(doc, lien, "wm-accueil__rapide");
    //  L'œil est AVANT le texte, comme la maquette, et il est posé
    //  après coup pour que `lienOuTexte` reste le seul endroit qui
    //  décide du lien.
    rangee.insertBefore(puce(doc), rangee.firstChild);
    li.appendChild(rangee);
    ul.appendChild(li);
  }
  nav.appendChild(ul);
  return nav;
}

function blocVotes(doc: Document, a: Accueil): HTMLElement | null {
  if (a.votes.liste.length === 0) return null;
  const bloc = element(doc, "section", "wm-accueil__votes wm-accueil__carte");
  bloc.appendChild(
    element(doc, "h2", "wm-accueil__titre-carte", a.votes.titre || "Votez !"),
  );
  const liste = element(doc, "ul", "wm-accueil__votes-liste");
  for (const v of a.votes.liste) {
    const li = element(doc, "li", "");
    const lien = doc.createElement("a");
    lien.className = "wm-accueil__vote";
    lien.href = v.url;
    //  Un bouton de vote mène ailleurs : on le dit, et on ne lègue pas
    //  notre référent au site de vote.
    lien.rel = "noopener nofollow";
    lien.target = "_blank";
    //  Le nom N'EST PAS visible — la maquette ne montre que les
    //  vignettes —, donc il doit être annoncé.
    lien.setAttribute("aria-label", `Voter sur ${v.nom}`);
    lien.appendChild(vignette(doc, v.image, "wm-accueil__vote-image"));
    li.appendChild(lien);
    liste.appendChild(li);
  }
  bloc.appendChild(liste);
  return bloc;
}

function blocPartenaires(doc: Document, a: Accueil): HTMLElement | null {
  const p = a.partenaires;
  if (p.liste.length === 0 && p.lien === null) return null;
  const bloc = element(doc, "section", "wm-accueil__partenaires wm-accueil__carte");
  bloc.appendChild(
    element(doc, "h2", "wm-accueil__titre-carte", p.titre || "Nos partenaires"),
  );
  if (p.liste.length > 0) {
    const liste = element(doc, "ul", "wm-accueil__partenaires-liste");
    for (const partenaire of p.liste) {
      const li = element(doc, "li", "");
      const enfant = partenaire.url === ""
        ? element(doc, "span", "wm-accueil__partenaire wm-accueil__partenaire--sans-adresse")
        : (() => {
          const lien = doc.createElement("a");
          lien.className = "wm-accueil__partenaire";
          lien.href = partenaire.url;
          lien.rel = "noopener";
          lien.target = "_blank";
          return lien;
        })();
      //  Le nom n'est jamais visible dans la maquette : c'est une
      //  rangée d'étoiles. Il est donc annoncé, toujours.
      enfant.setAttribute("aria-label", partenaire.nom);
      enfant.title = partenaire.nom;
      if (partenaire.image !== "") {
        enfant.appendChild(vignette(doc, partenaire.image, "wm-accueil__partenaire-image"));
      } else {
        enfant.appendChild(etoile(doc));
      }
      li.appendChild(enfant);
      liste.appendChild(li);
    }
    bloc.appendChild(liste);
  }
  if (p.lien !== null) {
    const pied = element(doc, "p", "wm-accueil__pied");
    pied.appendChild(lienOuTexte(doc, p.lien, "wm-accueil__lien"));
    bloc.appendChild(pied);
  }
  return bloc;
}

//  ── LE STAFF EN ONGLETS ─────────────────────────────────────────────
//
//  « Il va falloir prévoir 4 personnes du staff sur la PA. C'est
//  faisable ? » — 12 novembre. Mesuré : non, pas en les empilant.
//  Entre le haut du bloc et la carte des actualités, qui le chevauche
//  volontairement depuis le 8 octobre, il y a 338 px. Un membre en fait
//  70, l'écart 24 : quatre demandent 352. Quatorze de trop, et le
//  quatrième passait sous les actualités.
//
//  CE N'ÉTAIT PAS UN PROBLÈME DE RANGEMENT. Chaque membre porte cinq
//  informations — portrait, pseudo, rôle, personnages, présence — soit
//  vingt pour quatre personnes dans un bloc de 479 px. Resserrer les
//  écarts ou passer à deux colonnes ne faisait que choisir l'endroit où
//  ça déborde ; les deux essais ont été refusés, à juste titre.
//
//  LA MAQUETTE DE CALLISTA TRANCHE AUTREMENT : les portraits deviennent
//  des ONGLETS, et on ne montre qu'un membre à la fois. La place cesse
//  d'être le sujet — le bloc tiendrait aussi bien à six.
//
//  ── CE QUI A ÉTÉ REPRIS DE LA MAQUETTE, ET POURQUOI ────────────────
//
//  Quatre portraits cerclés pareil, et une fiche en dessous : rien ne
//  disait de qui elle parlait. C'est la seule chose qu'un système
//  d'onglets doit faire. Callista a tranché la forme du signal :
//  « le premier est toujours actif, les autres sont grisés/noir et
//  blanc, au clic on repasse en couleur, c'est tout. »
//
//  La fiche porte une flèche qui pointe son portrait — un second
//  repère, celui-là géométrique, pour qui ne distingue pas bien une
//  photo grise d'une photo en couleur.
//
//  DANS LA FICHE, l'ordre a changé : le rôle monte en surtitre (il
//  situe, il ne nomme pas), le pseudo reste seul titre, la présence
//  devient un point et un mot à sa suite — c'était une pastille
//  bordée, donc la forme d'un bouton, et c'était l'élément le plus
//  fort d'une fiche où il est le moins utile. Les personnages passent
//  en étiquettes sous un intitulé : ce sont des comptes qu'on peut
//  aller voir, et deux noms séparés d'un point se lisaient comme une
//  légende.
//
//  ── SANS JAVASCRIPT ────────────────────────────────────────────────
//
//  Le repli de `pages/accueil-repli.html` écrit les membres à la
//  suite, sans onglets. Ce module ne construit la barre que s'il
//  tourne : il n'y a donc jamais de rangée de portraits qui ne répond
//  pas au clic.
function ficheStaff(doc: Document, m: Accueil["staff"][number]): HTMLElement {
  const fiche = element(doc, "div", "wm-accueil__fiche");

  if (m.role !== "") {
    fiche.appendChild(element(doc, "p", "wm-accueil__fiche-role", m.role));
  }

  const tete = element(doc, "div", "wm-accueil__fiche-tete");
  tete.appendChild(
    m.profil === "" ? element(doc, "p", "wm-accueil__fiche-pseudo", m.pseudo) : (() => {
      const lien = doc.createElement("a");
      lien.className = "wm-accueil__fiche-pseudo";
      lien.href = m.profil;
      lien.textContent = m.pseudo;
      return lien;
    })(),
  );
  if (m.presence !== "") {
    const etat = element(doc, "p", "wm-accueil__fiche-presence");
    //  LE POINT EST UN NŒUD VIDE ET CACHÉ AUX LECTEURS D'ÉCRAN. La
    //  pastille d'avant le dessinait en `::before` ; ici la feuille ne
    //  peut pas, parce que le mot doit rester aligné sur sa ligne de
    //  base et le point sur son centre — deux alignements, deux boîtes.
    const point = element(doc, "span", "wm-accueil__fiche-point");
    point.setAttribute("aria-hidden", "true");
    etat.append(point, doc.createTextNode(m.presence));
    tete.appendChild(etat);
  }
  fiche.appendChild(tete);

  if (m.personnages.length > 0) {
    //  SINGULIER QUAND IL N'Y EN A QU'UN. Les quatre administratrices
    //  n'ont qu'un personnage chacune (18 novembre) : « Ses personnages
    //  — Jake Dalziel » se lit comme une liste tronquée.
    fiche.appendChild(
      element(
        doc,
        "p",
        "wm-accueil__fiche-intitule",
        m.personnages.length === 1 ? "Son personnage" : "Ses personnages",
      ),
    );
    const liste = element(doc, "ul", "wm-accueil__fiche-persos");
    for (const p of m.personnages) {
      const li = element(doc, "li", "");
      li.appendChild(lienOuTexte(doc, p, "wm-accueil__fiche-perso"));
      liste.appendChild(li);
    }
    fiche.appendChild(liste);
  }
  return fiche;
}

function blocStaff(doc: Document, a: Accueil): HTMLElement | null {
  if (a.staff.length === 0) return null;
  const bloc = element(doc, "section", "wm-accueil__staff");
  bloc.setAttribute("aria-label", "L'équipe");
  //  LE BANDEAU A ÉTÉ UNE IMAGE, ET UNE IMAGE NE SUIT PAS LE THÈME.
  //  `bandeau-staff.png` est un dégradé plat de 99 × 318, relevé dans
  //  la maquette : bleu poussiéreux en haut, crème en bas. Posé en
  //  thème sombre, il restait clair — un bloc blanc au milieu d'une
  //  page nuit, repéré par Callista le 7 octobre.
  //
  //  Il est maintenant peint par la feuille, en jetons.
  bloc.appendChild(
    element(doc, "h2", "wm-accueil__titre-cote wm-accueil__bandeau", "Staff"),
  );

  const dedans = element(doc, "div", "wm-accueil__staff-dedans");

  //  ── LA BARRE DE PORTRAITS ────────────────────────────────────────
  //
  //  `role="tablist"` et des `<button>`, pas des `<div>` cliquables :
  //  un bouton se prend au clavier, s'annonce comme actionnable et
  //  répond à Entrée sans qu'on écrive une ligne pour ça.
  const barre = element(doc, "div", "wm-accueil__staff-onglets");
  barre.setAttribute("role", "tablist");
  barre.setAttribute("aria-label", "Les membres de l'équipe");

  const fiches: HTMLElement[] = [];
  const boutons: HTMLButtonElement[] = [];

  a.staff.forEach((m, i) => {
    const bouton = doc.createElement("button");
    bouton.type = "button";
    bouton.className = "wm-accueil__onglet";
    bouton.setAttribute("role", "tab");
    bouton.setAttribute("aria-selected", i === 0 ? "true" : "false");
    //  HORS TABULATION SAUF L'ACTIF : dans une barre d'onglets, Tab
    //  entre et sort du groupe, et ce sont les flèches qui circulent
    //  dedans. Quatre arrêts de tabulation pour quatre portraits
    //  feraient quatre obstacles entre les liens rapides et la suite.
    bouton.tabIndex = i === 0 ? 0 : -1;
    //  LE NOM EST SUR LE BOUTON, parce que le portrait est décoratif et
    //  que sans lui le bouton n'aurait rien à annoncer.
    bouton.setAttribute("aria-label", m.pseudo);
    bouton.appendChild(vignette(doc, m.avatar, "wm-accueil__onglet-portrait"));
    barre.appendChild(bouton);
    boutons.push(bouton);

    const fiche = ficheStaff(doc, m);
    fiche.setAttribute("role", "tabpanel");
    if (i !== 0) fiche.hidden = true;
    fiches.push(fiche);
  });

  //  LES IDENTIFIANTS SONT POSÉS APRÈS COUP, et préfixés : la page
  //  d'accueil vit dans un message de forum, où d'autres blocs peuvent
  //  déjà employer des identifiants courts.
  boutons.forEach((b, i) => {
    b.id = `wm-staff-onglet-${i}`;
    fiches[i].id = `wm-staff-fiche-${i}`;
    b.setAttribute("aria-controls", fiches[i].id);
    fiches[i].setAttribute("aria-labelledby", b.id);
  });

  const montrer = (n: number) => {
    boutons.forEach((b, i) => {
      b.setAttribute("aria-selected", i === n ? "true" : "false");
      b.tabIndex = i === n ? 0 : -1;
      fiches[i].hidden = i !== n;
    });
  };

  boutons.forEach((b, i) => {
    b.addEventListener("click", () => montrer(i));
    b.addEventListener("keydown", (e: KeyboardEvent) => {
      //  LES FLÈCHES CIRCULENT, ET ELLES BOUCLENT. C'est ce que font
      //  déjà les sous-onglets des annexes ; deux barres d'onglets sur
      //  le même forum qui ne répondent pas pareil, c'est une de trop.
      const pas = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      const bout = e.key === "Home" ? 0 : e.key === "End" ? boutons.length - 1 : -1;
      if (pas === 0 && bout === -1) return;
      e.preventDefault();
      const n = bout !== -1 ? bout : (i + pas + boutons.length) % boutons.length;
      montrer(n);
      boutons[n].focus();
    });
  });

  dedans.appendChild(barre);
  for (const f of fiches) dedans.appendChild(f);
  bloc.appendChild(dedans);
  return bloc;
}

/*  ── CE QUI RESSORT DANS UNE ACTUALITÉ ─────────────────────────────

    « Et mettre en avant certaines infos des paragraphes. » —
    3 décembre.

    LE TEXTE EST ÉCRIT PAR ELLE, donc c'est elle qui dit ce qui
    ressort : un mot entouré de deux astérisques dans
    `data/accueil.json` devient un `<strong>`. Deviner à sa place —
    les dates, les nombres, les noms propres — mettrait en gras des
    choses qu'elle n'a pas choisies, et dans un texte qui est le sien.

    AUCUNE BALISE N'EST INJECTÉE : on découpe et on construit des
    noeuds. Un `innerHTML` sur un champ de données serait une porte
    ouverte, et ce fichier est servi depuis Pages. */
export function morceauxEnGras(texte: string): readonly { gras: boolean; texte: string }[] {
  const sortie: { gras: boolean; texte: string }[] = [];
  let reste = texte;
  for (;;) {
    const debut = reste.indexOf("**");
    if (debut === -1) break;
    const fin = reste.indexOf("**", debut + 2);
    if (fin === -1) break;
    //  LES DEUX ASTÉRISQUES COLLÉS — `****` — NE SONT PAS UN GRAS VIDE :
    //  on les laisse au texte plutôt que de produire un noeud creux.
    if (fin === debut + 2) {
      sortie.push({ gras: false, texte: reste.slice(0, fin + 2) });
      reste = reste.slice(fin + 2);
      continue;
    }
    if (debut > 0) sortie.push({ gras: false, texte: reste.slice(0, debut) });
    sortie.push({ gras: true, texte: reste.slice(debut + 2, fin) });
    reste = reste.slice(fin + 2);
  }
  if (reste !== "") sortie.push({ gras: false, texte: reste });
  return sortie;
}

/** Pose le texte d'une actualité dans un noeud, gras compris. */
function poserLeTexte(doc: Document, hote: HTMLElement, texte: string): void {
  for (const m of morceauxEnGras(texte)) {
    if (!m.gras) {
      hote.appendChild(doc.createTextNode(m.texte));
      continue;
    }
    const fort = doc.createElement("strong");
    fort.className = "wm-news__fort";
    fort.textContent = m.texte;
    hote.appendChild(fort);
  }
}

function blocActualites(doc: Document, a: Accueil): HTMLElement | null {
  if (a.actualites.liste.length === 0) return null;
  const bloc = element(doc, "section", "wm-accueil__actus");
  bloc.appendChild(
    element(doc, "h2", "wm-accueil__titre-carte wm-accueil__titre-actus", a.actualites.titre),
  );
  const carte = element(doc, "div", "wm-accueil__carte");
  //  `.wm-news` est le composant de la bibliothèque (`13-composants`),
  //  dessiné d'après « Entrée de nouvelle » : on le réutilise, on n'en
  //  refait pas un.
  //
  //  ET IL FAUT LE NOMMER AU BON ÉTAGE. `.wm-news` est la PILE, qui
  //  empile en colonne avec 18 px d'écart ; `.wm-news__entree` est la
  //  RANGÉE, qui pose le point, la date et le texte côte à côte. La
  //  première version mettait `.wm-news` sur chaque `<li>` : chaque
  //  entrée devenait donc une colonne, et la date se retrouvait seule
  //  au-dessus d'un trou de 18 px. Ça se voyait à l'écran, et aucun
  //  test ne le voyait — d'où celui qui mesure maintenant la hauteur
  //  d'une entrée.
  const liste = element(doc, "ol", "wm-accueil__actus-liste wm-news");
  for (const n of a.actualites.liste) {
    //  Le point est le `::before` de la rangée : pas de nœud pour lui.
    const li = element(doc, "li", "wm-news__entree");
    if (n.date !== "") li.appendChild(element(doc, "span", "wm-news__date", n.date));
    const texte = element(doc, "span", "wm-news__texte");
    const corps = n.url === "" ? element(doc, "span", "wm-news__titre") : (() => {
      const lien = doc.createElement("a");
      lien.className = "wm-news__titre";
      lien.href = n.url;
      return lien;
    })();
    poserLeTexte(doc, corps, n.titre);
    texte.appendChild(corps);
    if (n.categorie !== "") {
      texte.appendChild(element(doc, "span", "wm-news__categorie", n.categorie));
    }
    li.appendChild(texte);
    liste.appendChild(li);
  }
  carte.appendChild(liste);
  if (a.actualites.lien !== null) {
    const pied = element(doc, "p", "wm-accueil__pied");
    pied.appendChild(lienOuTexte(doc, a.actualites.lien, "wm-accueil__lien"));
    carte.appendChild(pied);
  }
  bloc.appendChild(carte);
  return bloc;
}

/** Recale un panneau flottant pour qu'il tienne dans l'écran.
 *
 *  ── POURQUOI LA FEUILLE N'Y SUFFIT PAS ──────────────────────────────
 *
 *  Le panneau est centré sur sa bulle (`left: 50%` + `translateX(-50%)`)
 *  et borné à `calc(100vw - 32px)`. Ça tient tant que la bulle est au
 *  milieu. Mesuré par le harnais le 7 octobre : à 520, 390 et 320 px de
 *  large, une bulle de la première colonne pousse son panneau de 232 px
 *  HORS de l'écran par la gauche, et aucune borne de largeur ne rattrape
 *  un décalage.
 *
 *  On le décale donc, des DEUX côtés — c'est la même leçon que le menu
 *  du compte, qui sortait par la gauche quand on n'avait borné que la
 *  droite. */
function bornerAuxBords(doc: Document, panneau: HTMLElement): void {
  const vue = doc.defaultView;
  if (vue === null) return;
  //  On repart de zéro avant de mesurer : sans ça, un décalage posé à
  //  l'ouverture précédente fausse la mesure suivante.
  panneau.style.removeProperty("margin-left");
  const r = panneau.getBoundingClientRect();
  const marge = 16;
  let decalage = 0;
  if (r.left < marge) decalage = marge - r.left;
  else if (r.right > vue.innerWidth - marge) decalage = vue.innerWidth - marge - r.right;
  //  ── DES PIXELS D'ÉCRAN VERS DES PIXELS DE MISE EN PAGE ──────────
  //
  //  `getBoundingClientRect` rend ce qu'on VOIT ; une marge en CSS est
  //  posée dans le repère du bloc. Depuis que l'accueil est mis à
  //  l'échelle par `zoom`, les deux ne sont plus la même unité, et
  //  écrire un nombre mesuré dans une propriété CSS le multiplie par
  //  le facteur. Relevé au harnais : à 390 px, le bec sortait de la
  //  bulle de huit pixels, et de plus en plus à mesure qu'on
  //  rétrécissait.
  //
  //  On divise donc par le facteur avant d'écrire. Le ratio se LIT sur
  //  l'élément plutôt que de se recalculer : c'est le même nombre que
  //  `mettreALEchelle` a posé, et le relire évite d'avoir deux
  //  sources pour une seule vérité.
  const facteur = echelleLue(vue, panneau);
  const enPage = (px: number) => Math.round(px / facteur);
  if (decalage !== 0) panneau.style.marginLeft = `${enPage(decalage)}px`;
  //  ET LE BEC SUIT LE PANNEAU EN SENS INVERSE. Il pointe la bulle,
  //  qui n'a pas bougé : si le panneau glisse de 40 px vers la droite
  //  pour rentrer dans l'écran et que le bec reste à son milieu, il
  //  désigne un point 40 px à côté de la bulle. La feuille le pose à
  //  `--wm-bec`, qui vaut la moitié moins le décalage.
  panneau.style.setProperty("--wm-bec", `calc(50% - ${enPage(decalage)}px)`);
}

/** Le facteur d'échelle qui s'applique à un nœud.
 *
 *  Il est posé sur `.wm-accueil` par `mettreALEchelle`, et il descend
 *  par héritage : n'importe quel enfant peut le lire. Un facteur
 *  absent, nul ou illisible vaut 1 — c'est le cas de toutes les pages
 *  qui ne sont pas l'accueil. */
function echelleLue(vue: Window, noeud: Element): number {
  const brut = vue.getComputedStyle(noeud).getPropertyValue("--wm-accueil-echelle");
  const n = Number.parseFloat(brut);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Une bulle de pré-lien, et son panneau.
 *
 *  LE PANNEAU EST DANS LA BULLE, pas posé sur le corps. Il suit donc la
 *  grille quand elle se réorganise, et il n'a pas de coordonnées à
 *  tenir à jour. La feuille le borne à l'écran. */
function bullePrelien(doc: Document, p: Prelien, i: number): HTMLElement {
  const bulle = element(doc, "li", "wm-accueil__prelien");

  const bouton = doc.createElement("button");
  bouton.type = "button";
  bouton.className = "wm-accueil__prelien-bouton";
  bouton.setAttribute("aria-expanded", "false");
  const idPanneau = `wm-prelien-${i}`;
  bouton.setAttribute("aria-controls", idPanneau);
  bouton.setAttribute("aria-label", p.personnage);
  bouton.appendChild(vignette(doc, p.avatar, "wm-accueil__prelien-avatar"));

  const panneau = element(doc, "div", "wm-accueil__prelien-panneau");
  panneau.id = idPanneau;
  panneau.hidden = true;
  //  ── UNE EN-TÊTE, PAS UNE PREMIÈRE LIGNE ─────────────────────────
  //
  //  Le nom était un paragraphe en gras sur un filet. Ça hiérarchisait,
  //  mais ça ne disait toujours pas DE QUI on parle : la bulle qu'on
  //  vient de survoler est une pastille ronde, et le panneau qui
  //  s'ouvre à côté n'en reprenait rien.
  //
  //  L'avatar revient donc en tête du panneau, dans une bande teintée
  //  qui va d'un bord à l'autre. Deux choses gagnées : on reconnaît la
  //  bulle d'où ça sort, et le panneau a enfin un haut, un corps et un
  //  pied au lieu d'une pile de lignes.
  const tete = element(doc, "div", "wm-accueil__prelien-tete");
  tete.append(
    vignette(doc, p.avatar, "wm-accueil__prelien-figure"),
    element(doc, "p", "wm-accueil__prelien-nom", p.personnage),
  );
  panneau.appendChild(tete);
  //  ── CLÉ ET VALEUR SUR DEUX LIGNES, DANS UNE LISTE DE DÉFINITIONS ──
  //
  //  Elles tenaient sur une seule, séparées par une espace et deux
  //  nuances de gris : « Lien attendu Un rival d'enfance ». À 10 px,
  //  l'œil ne voyait qu'une phrase, et la phrase ne voulait rien dire.
  //
  //  `dl` n'est pas un ornement : un lecteur d'écran annonce « Lien
  //  attendu, Un rival d'enfance » comme un couple, là où deux `span`
  //  dans un `p` ne disaient rien de leur rapport. Et il laisse la
  //  feuille poser l'étiquette en capitales au-dessus de sa valeur
  //  sans une espace insécable de bricolage.
  const lignes = lignesDUnPrelien(p);
  if (lignes.length > 0) {
    const dl = element(doc, "dl", "wm-accueil__prelien-liste");
    for (const ligne of lignes) {
      const l = element(doc, "div", "wm-accueil__prelien-ligne");
      l.append(
        element(doc, "dt", "wm-accueil__prelien-clef", ligne.cle),
        element(doc, "dd", "wm-accueil__prelien-valeur", ligne.valeur),
      );
      dl.appendChild(l);
    }
    panneau.appendChild(dl);
  }
  if (p.url !== "") {
    const lien = doc.createElement("a");
    lien.className = "wm-accueil__lien wm-accueil__prelien-lien";
    lien.href = p.url;
    lien.append(doc.createTextNode("Voir le pré-lien"), chevron(doc));
    panneau.appendChild(lien);
  }

  const montrer = (ouvert: boolean): void => {
    //  ON LE MONTRE D'ABORD, ON LE BORNE ENSUITE : un élément `hidden`
    //  est en `display: none` et mesure zéro, donc la borne se
    //  calculerait sur rien. Même ordre que le menu du compte.
    panneau.hidden = !ouvert;
    bouton.setAttribute("aria-expanded", String(ouvert));
    bulle.classList.toggle("wm-accueil__prelien--ouvert", ouvert);
    if (ouvert) bornerAuxBords(doc, panneau);
  };

  bouton.addEventListener("click", (e) => {
    e.stopPropagation();
    montrer(panneau.hidden === true);
  });
  //  AU SURVOL AUSSI, parce que c'est ce qu'on attend d'une infobulle.
  //  Mais le survol n'est qu'un raccourci : le clic et le clavier
  //  restent les chemins qui marchent au doigt.
  bulle.addEventListener("mouseenter", () => montrer(true));
  bulle.addEventListener("mouseleave", () => {
    //  …sauf si le focus est resté dedans : sortir la souris ne doit
    //  pas escamoter le panneau sous le curseur du clavier.
    if (!bulle.contains(doc.activeElement)) montrer(false);
  });
  //  PAS D'OUVERTURE AU FOCUS, et c'est le harnais qui l'a imposé :
  //  Échap refermait, puis `bouton.focus()` relançait l'ouverture, et
  //  le panneau ne se fermait jamais. Au clavier, Entrée sur le bouton
  //  est déjà un clic — rien n'est perdu, et le piège disparaît.
  panneau.addEventListener("click", (e) => e.stopPropagation());
  doc.addEventListener("click", () => montrer(false));
  doc.addEventListener("keydown", (e) => {
    if ((e as KeyboardEvent).key !== "Escape" || panneau.hidden === true) return;
    montrer(false);
    //  Le focus revient à la bulle : sans ça il reste dans un panneau
    //  devenu `hidden`, et la tabulation repart du haut de la page.
    bouton.focus();
  });

  bulle.append(bouton, panneau);
  return bulle;
}

function blocPreliens(doc: Document, a: Accueil): HTMLElement | null {
  if (a.preliens.liste.length === 0) return null;
  const bloc = element(doc, "section", "wm-accueil__preliens");
  bloc.setAttribute("aria-label", a.preliens.titre || "Pré-liens");
  const liste = element(doc, "ul", "wm-accueil__preliens-liste");
  a.preliens.liste.forEach((p, i) => liste.appendChild(bullePrelien(doc, p, i)));
  bloc.appendChild(liste);
  bloc.appendChild(
    element(doc, "p", "wm-accueil__titre-cote", a.preliens.titre || "Pré-liens"),
  );
  return bloc;
}

// ── l'assemblage ────────────────────────────────────────────────────

/**
 * Dessine le bloc d'accueil à la place du bloc de repli.
 *
 * Rend `true` s'il a été posé. `false` veut dire « il n'y avait rien à
 * faire » — pas de bloc sur cette page, ou pas de données —, et dans
 * les deux cas on n'a touché à rien.
 */
export function poserLAccueil(doc: Document, a: Accueil): boolean {
  const hote = doc.querySelector<HTMLElement>("#wm-accueil");
  //  Pas de bloc : on n'est pas sur l'accueil. Ce n'est pas une panne.
  if (hote === null) return false;
  //  Rien à dire : on LAISSE le repli. Une page blanche est pire qu'une
  //  page sans JavaScript.
  if (estVide(a)) return false;

  const panneau = element(doc, "div", "wm-accueil__panneau");
  if (a.images.fond !== "") {
    panneau.style.setProperty("--wm-accueil-fond", `url("${CSS.escape(a.images.fond)}")`);
    panneau.classList.add("wm-accueil__panneau--image");
  }

  //  ── DEUX RANGÉES, PAS DEUX COLONNES ───────────────────────────────
  //
  //  C'est la lecture que les cotes de la maquette imposent, et on y
  //  est venu après deux essais. Dans son cadre de 1172 :
  //
  //    rangée du haut   contexte + liens   32 → 667   |  staff  698 → 1151
  //    rangée du bas    partenaires + pré-liens 155 → 731 | actus 755 → 1151
  //
  //  **Les deux rangées n'ont pas la même coupe** : 635 contre 474 en
  //  haut, 699 contre 396 en bas. Deux colonnes qui descendraient tout
  //  du long ne peuvent pas rendre ça — et c'est ce qu'on avait, avec
  //  deux conséquences visibles : les pré-liens passaient sous la carte
  //  des partenaires, faute des 64 px qui manquaient à la colonne de
  //  gauche ; et la colonne de gauche, plus courte que celle de droite,
  //  laissait un trou de 250 px sous « Lire le contexte » pendant que
  //  la rangée du bas attendait la plus longue des deux.
  //
  //  Deux rangées indépendantes, chacune avec sa coupe, règlent les
  //  deux d'un coup.
  //  EN TÊTE DE TOUT, avant les deux rangées : c'est le premier bloc
  //  qu'on voit en arrivant, et c'est voulu.
  const decouvrir = blocDecouvrir(doc, a);
  if (decouvrir !== null) panneau.appendChild(decouvrir);

  const haut = element(doc, "div", "wm-accueil__bande");
  const gaucheHaut = element(doc, "div", "wm-accueil__rangee");
  for (const bloc of [blocContexte(doc, a), blocLiens(doc, a)]) {
    if (bloc !== null) gaucheHaut.appendChild(bloc);
  }
  if (gaucheHaut.childElementCount > 0) haut.appendChild(gaucheHaut);
  const staff = blocStaff(doc, a);
  if (staff !== null) haut.appendChild(staff);

  const bas = element(doc, "div", "wm-accueil__bande wm-accueil__bande--bas");
  const gaucheBas = element(doc, "div", "wm-accueil__rangee wm-accueil__rangee--bas");
  for (const bloc of [blocPartenaires(doc, a), blocPreliens(doc, a)]) {
    if (bloc !== null) gaucheBas.appendChild(bloc);
  }
  if (gaucheBas.childElementCount > 0) bas.appendChild(gaucheBas);
  const actus = blocActualites(doc, a);
  if (actus !== null) bas.appendChild(actus);

  if (haut.childElementCount > 0) panneau.appendChild(haut);
  if (bas.childElementCount > 0) panneau.appendChild(bas);

  if (a.images.mascotte !== "") {
    const img = doc.createElement("img");
    img.className = "wm-accueil__mascotte";
    img.src = a.images.mascotte;
    //  Décorative : la page ne perd rien à ne pas l'annoncer, et la
    //  décrire ferait lire un nom de Pokémon au milieu du contexte.
    img.alt = "";
    img.loading = "lazy";
    panneau.appendChild(img);
  }

  //  ON VIDE EN DERNIER. Si quelque chose avait levé plus haut, le bloc
  //  de repli serait encore là — et c'est exactement ce qu'on veut.
  hote.textContent = "";
  hote.classList.add("wm-accueil--pose");
  const votes = blocVotes(doc, a);
  if (votes !== null) hote.appendChild(votes);
  hote.appendChild(panneau);
  mettreALEchelle(hote);
  return true;
}

/** Garde la composition à la largeur de son hôte, en la réduisant.
 *
 *  ── CE QUE ÇA REMPLACE ──────────────────────────────────────────────
 *
 *  Sept blocs qui se mettaient en colonne sous 1 100 px, la carte des
 *  votes qui remontait en tête, la mascotte qui disparaissait, les
 *  titres verticaux qui se recouchaient. Un téléphone voyait une
 *  autre page que l'écran. « Fais en sorte que la PA s'affiche pareil
 *  en mobile et en desktop », 8 octobre, et le choix confirmé est bien
 *  la MÊME composition en plus petit.
 *
 *  ── POURQUOI ON MESURE LE PARENT, PAS LE BLOC ───────────────────────
 *
 *  Parce que le bloc, lui, fait désormais 1 292 quoi qu'il arrive :
 *  c'est le `zoom` qui le fait tenir. Le mesurer rendrait toujours la
 *  même chose, et une boucle d'observation qui se regarde elle-même
 *  est le meilleur moyen de faire tourner un navigateur à vide.
 *
 *  ── POURQUOI UN OBSERVATEUR ET PAS `resize` SUR LA FENÊTRE ──────────
 *
 *  La largeur disponible ne dépend pas que de la fenêtre : le panneau
 *  latéral, le tiroir du tchat et les colonnes de widgets de ModernBB
 *  la changent sans que la fenêtre bouge. `ResizeObserver` voit les
 *  quatre ; `window.resize` n'en voit qu'un. */
export function mettreALEchelle(hote: HTMLElement): void {
  const parent = hote.parentElement;
  if (parent === null) return;
  const poser = (): void => {
    const e = echelleDeLAccueil(parent.getBoundingClientRect().width);
    hote.style.setProperty("--wm-accueil-echelle", String(Math.round(e * 10000) / 10000));
  };
  poser();
  const vue = hote.ownerDocument.defaultView;
  //  `ResizeObserver` manque sur les très vieux navigateurs. Sans lui,
  //  l'échelle est posée une fois au chargement et ne suit pas les
  //  rotations d'écran — c'est un repli, pas une panne.
  if (vue !== null && typeof vue.ResizeObserver === "function") {
    new vue.ResizeObserver(poser).observe(parent);
  }
}
