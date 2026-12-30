/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/marqueurs.ts
//
//  Les deux blocs de plomberie qu'un message peut porter, rendus
//  invisibles à l'écran :
//
//    · `[[WM:charge:CODE]]`, que l'adaptateur de publication pose au bas
//      de chaque bilan — écrit par le SERVEUR ;
//    · `[[WM-ACTION:<verbe>]]`, que le bouton de la barre pose dans le
//      message — écrit par le NAVIGATEUR, pour le serveur ;
//    · `[[WM-FOSSILE:<clef>:<entier|morceaux>]]`, que le bouton de la
//      planche des fossiles pose depuis le 8 décembre — « on met un
//      marqueur sur le message, le maître du jeu passe derrière ».
//
//  LE MARQUEUR DE FOSSILE EST MASQUÉ ICI PAR SÉCURITÉ, pas par
//  principe : `module-fossiles.ts` le remplace normalement par une
//  carte. Le jour où `data/fossiles.json` ne se charge pas, c'est ce
//  masque qui évite au joueur de voir sa plomberie.
//
//  Le second a été ajouté le 3 octobre, après l'avoir vu en clair dans un
//  message posté sur `t976` : `[[WM-ACTION:chercher:etang-vaseux]]` au
//  milieu d'un texte de RP. Personne n'a envie de lire ça, et personne
//  n'a envie de l'écrire non plus — c'est précisément pour ça que le bloc
//  est posé par un bouton.
//
//  ON LE MASQUE, ON NE LE RETIRE PAS. C'est lui qui permet de reconnaître
//  un bilan déjà publié quand un envoi échoue sans réponse : sans lui,
//  une coupure réseau devient une incertitude qu'un humain doit lever à
//  la main. Il doit donc rester dans le texte du message, pour toujours,
//  et seulement disparaître de la vue.
//
//  D'où un `<span hidden>` et pas une suppression : le texte reste dans
//  la source du message, la relève le relit, et un joueur qui cite le
//  message le recopie sans s'en apercevoir — ce qui est exactement ce
//  qu'on veut.
// ════════════════════════════════════════════════════════════════════

/** Les deux motifs, en une seule expression.
 *
 *  Le premier est celui de `src/adaptateurs/forumactif/marqueur.ts`, le
 *  second celui de `src/domaine/action.ts`. Ils ne sont pas importés de
 *  là : ce module tourne dans le navigateur et n'a pas à tirer l'ÉCRITURE
 *  des deux blocs avec lui, seulement leur forme.
 *
 *  `WM-ACTION` est écrit en premier dans l'alternative : sans ça,
 *  `\[\[WM:` ne correspondrait pas à `[[WM-ACTION:`, mais une future
 *  expression plus gourmande pourrait les confondre. L'ordre le dit.
 *
 *  Exporté pour être testé seul : c'est la seule chose de ce fichier qui
 *  se vérifie sans navigateur, et c'est aussi la seule qui puisse se
 *  tromper en silence — un motif qui ne reconnaît plus rien ne lève pas,
 *  il laisse juste la plomberie en clair dans les messages.
 *
 *  ── LES DEUX BLOCS DE LA BOUTIQUE ONT MANQUÉ ────────────────────────
 *
 *  `WM-PANIER` et `WM-REVENTE` ajoutés le 11 décembre. Ils existent
 *  depuis le 8 et n'étaient pas dans ce motif : un joueur qui
 *  commandait voyait `[[WM-PANIER:990020x3]]` en clair sous son texte
 *  dès que le catalogue ne se chargeait pas. Exactement ce que le
 *  paragraphe ci-dessus annonce — pas d'erreur, pas de trace, juste la
 *  plomberie à l'écran.
 *
 *  DANS LE CAS ORDINAIRE, `module-commandes.ts` remplace ces deux blocs
 *  par une carte dessinée. Mais il attend le catalogue, donc le réseau,
 *  et ce masquage-ci part au chargement du corps : c'est le filet sous
 *  lui, et le seul affichage que voit un joueur dont le catalogue n'est
 *  jamais arrivé.
 *
 *  Trouvés en écrivant le compte à rebours, qui lit les marqueurs
 *  d'attente et s'étonnait de n'en masquer qu'une partie.
 *
 *  `WM-CARNET` AJOUTÉ LE 18 DÉCEMBRE AUSSI, et celui-là traînait
 *  depuis bien plus longtemps : `reclamation.ts` affirme en
 *  commentaire que « notre CSS les masque déjà aux lecteurs », ce
 *  qu'un CSS ne sait pas faire — on ne cache pas un texte d'après son
 *  contenu. Quarante-huit caractères hexadécimaux s'affichaient donc
 *  sous le message de réclamation. Trouvé par la règle 52, pas par une
 *  relecture.
 *
 *  `WM-OEUF` AJOUTÉ LE 22 DÉCEMBRE, et la règle 52 l'a réclamé avant
 *  que j'y pense — pour la deuxième fois en quatre jours. C'est ce
 *  qu'on attend d'un garde-fou.
 *
 *  `WM-REPRISE` AJOUTÉ LE 18 DÉCEMBRE, dans le même mouvement que son
 *  écriture : le garde-fou 52 refuse une famille déclarée à moitié, et
 *  il a refusé celle-ci avant que je l'oublie.
 *
 *  `WM-MIRACLE` AJOUTÉ LE 23 DÉCEMBRE, avec l'échange miracle (t93),
 *  dans le même mouvement que son écriture. `WM-REFUGE` le même jour,
 *  avec le refuge (t215).
 *
 *  `WM-PENSION` AJOUTÉ LE 18 DÉCEMBRE, et il manquait depuis la veille :
 *  le marqueur du dépôt à plusieurs s'affichait en clair sous le
 *  message du joueur. Même oubli que `WM-PANIER` le 11 décembre — un
 *  marqueur qui naît ailleurs ne se masque pas tout seul.
 *
 *  LE 30 DÉCEMBRE, DEUX TROUS : un marqueur VIDÉ par le forum
 *  (`[[WM-ACTION]]`, sur t1057), et les actions à deux arguments, comme
 *  `defier:12:2`, que le motif n'attendait pas. */
export const MARQUEUR =
  /\[\[WM-ACTION:[a-z]+(?::[a-z0-9-]+)*\]\]|\[\[WM-[A-Z]+\]\]|\[\[WM-CARNET:[^\]]*\]\]|\[\[WM-FOSSILE:[^\]]*\]\]|\[\[WM-MARCHE:[^\]]*\]\]|\[\[WM-MIRACLE:[^\]]*\]\]|\[\[WM-PANIER:[^\]]*\]\]|\[\[WM-PARTENAIRE:[^\]]*\]\]|\[\[WM-REFUGE:[^\]]*\]\]|\[\[WM-OEUF:[^\]]*\]\]|\[\[WM-PENSION:[^\]]*\]\]|\[\[WM-REPRISE:[^\]]*\]\]|\[\[WM-REVENTE:[^\]]*\]\]|\[\[WM:[A-Za-z0-9_-]+:[A-Z0-9-]+\]\]/g;

/** Les blocs de message de ModernBB, et rien d'autre : on ne va pas
 *  réécrire le texte de toute la page. */
const CORPS = ".postbody .content";

function masquerDansUnNoeud(texte: Text, doc: Document): void {
  const contenu = texte.data;
  MARQUEUR.lastIndex = 0;
  if (!MARQUEUR.test(contenu)) return;

  MARQUEUR.lastIndex = 0;
  const morceaux = doc.createDocumentFragment();
  let curseur = 0;
  for (const trouve of contenu.matchAll(MARQUEUR)) {
    const debut = trouve.index ?? 0;
    if (debut > curseur) {
      morceaux.appendChild(doc.createTextNode(contenu.slice(curseur, debut)));
    }
    const cache = doc.createElement("span");
    cache.className = "wm-marqueur";
    cache.hidden = true;
    cache.textContent = trouve[0];
    morceaux.appendChild(cache);
    curseur = debut + trouve[0].length;
  }
  if (curseur < contenu.length) {
    morceaux.appendChild(doc.createTextNode(contenu.slice(curseur)));
  }
  texte.replaceWith(morceaux);
}

/** Masque tous les marqueurs des messages de la page. Rend le nombre de
 *  marqueurs masqués, ce qui rend la fonction vérifiable. */
export function masquerLesMarqueurs(doc: Document): number {
  let masques = 0;
  for (const corps of doc.querySelectorAll(CORPS)) {
    //  On collecte avant de modifier : remplacer un nœud pendant qu'on
    //  parcourt l'arbre fait sauter des nœuds au parcours.
    const parcours = doc.createTreeWalker(corps, NodeFilter.SHOW_TEXT);
    const textes: Text[] = [];
    while (parcours.nextNode()) textes.push(parcours.currentNode as Text);

    for (const texte of textes) {
      MARQUEUR.lastIndex = 0;
      const combien = (texte.data.match(MARQUEUR) ?? []).length;
      if (combien === 0) continue;
      masquerDansUnNoeud(texte, doc);
      masques += combien;
    }
  }
  return masques;
}
