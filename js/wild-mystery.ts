/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  js/wild-mystery.ts
//
//  LA RACINE DE COMPOSITION DU NAVIGATEUR. C'est le pendant de
//  `supabase/functions/releve/index.ts` : le seul fichier côté navigateur
//  où l'on écrit `new …`, et il ne contient aucune règle.
//
//  Ce qu'il fait, dans l'ordre et pour une raison :
//
//  1. **Le thème, avant tout le reste.** Chaque milliseconde de retard se
//     voit comme un éclair blanc chez un joueur en thème sombre. On ne
//     l'attend donc pas : ni `DOMContentLoaded`, ni la session, ni rien.
//  2. **Le marqueur, caché.** `[[WM:…]]` dans un message est un détail de
//     plomberie que les joueurs n'ont pas à lire. On le masque, on ne le
//     retire pas : c'est lui qui permet de reconnaître un bilan déjà
//     posté après une coupure réseau.
//  3. **Le coin d'outils**, une fois le corps de page disponible.
//
//  SANS CE FICHIER, LE FORUM RESTE ENTIER : thème clair, marqueur visible
//  mais inoffensif, pas de bloc en bas à droite. Rien ne casse.
// ════════════════════════════════════════════════════════════════════

import {
  poserLaBarreDuBas,
  poserLaRechercheDeBoutique,
  poserLesProfils,
  poserLesReplis,
} from "../src/adaptateurs/navigateur/module-telephone.ts";
import {
  dessinerLesTrocs,
  direQueLeMarcheEstFerme,
  messagesDuMarche,
  poserLeTableauDuMarche,
  TABLEAU as TABLEAU_DU_MARCHE,
} from "../src/adaptateurs/navigateur/module-marche.ts";
import { clefDuGeste, INCONNU, lireLeMarche, lireMonMarche } from "../src/navigateur/marche.ts";
import {
  dessinerLesDemandesDeMiracle,
  GUICHET as GUICHET_DU_MIRACLE,
  poserLeGuichetDuMiracle,
} from "../src/adaptateurs/navigateur/module-miracle.ts";
import { lireMonMiracle } from "../src/navigateur/miracle.ts";
import {
  dessinerLesDemandesDuRefuge,
  GUICHET as GUICHET_DU_REFUGE,
  poserLeGuichetDuRefuge,
} from "../src/adaptateurs/navigateur/module-refuge.ts";
import { lireLeRefuge, lireMonRefuge } from "../src/navigateur/refuge.ts";
import { Preferences } from "../src/navigateur/preferences.ts";
import { poserLesSpritesNets } from "../src/adaptateurs/navigateur/module-sprites-nets.ts";
import { poserLeStyleDesSprites } from "../src/adaptateurs/navigateur/module-style-des-sprites.ts";
import { StockageLocal } from "../src/adaptateurs/navigateur/stockage.ts";
import { CoinOutils } from "../src/adaptateurs/navigateur/coin-outils.ts";
import { masquerLesMarqueurs } from "../src/adaptateurs/navigateur/marqueurs.ts";
import { habillerLesClotures } from "../src/adaptateurs/navigateur/demande-de-cloture.ts";
import { poserLAttenteDeReleve } from "../src/adaptateurs/navigateur/module-attente.ts";
import { BrouillonForumactif } from "../src/adaptateurs/navigateur/editeur.ts";
import { fichiersDe, lireLeBottin } from "../src/adaptateurs/navigateur/bottin-du-forum.ts";
import { lireLesStarters, poserLaFiche } from "../src/adaptateurs/navigateur/module-fiche.ts";
import { estUneFicheEntiere } from "../src/navigateur/fiche.ts";
import {
  BarreDActions,
  type DresseurADefier,
} from "../src/adaptateurs/navigateur/barre-d-actions.ts";
import { poserLaPassation } from "../src/adaptateurs/navigateur/passation.ts";
import { monCombat } from "../src/adaptateurs/navigateur/mon-combat.ts";
import { combatDuSujet } from "../src/adaptateurs/navigateur/combat-du-sujet.ts";
import { defiDuSujet } from "../src/adaptateurs/navigateur/defi-du-sujet.ts";
import {
  adresseDuSujet,
  forumDeLAdresse,
  sujetDeLAdresse,
} from "../src/navigateur/tableau-des-rp.ts";
import {
  aNommer,
  colonnesDuBilan,
  lignesDepuis,
  parJoueur,
  pseudoParJoueur,
  repertoireDesJoueurs,
} from "../src/navigateur/bilan.ts";
import { cumuler } from "../src/domaine/cloture.ts";
import { lecteurDePseudos } from "../src/adaptateurs/navigateur/module-bilan.ts";
import { suivreLeRecap } from "../src/adaptateurs/navigateur/module-recap.ts";
import { compteADansLesAuteurs, nomDuMembre } from "../src/navigateur/recap.ts";
import {
  type CarteDesVignettes,
  lireLaCarteDesVignettes,
} from "../src/application/vignette-objet.ts";
import { monSujet } from "../src/adaptateurs/navigateur/mon-sujet.ts";
import { avecLeLaissez } from "../src/adaptateurs/navigateur/laissez-utilisable.ts";
import {
  CIBLE as CIBLE_DE_LA_PENSION,
  CIBLE_CONFIER,
  CIBLE_REPRENDRE,
  poserLaPlancheDeDepot,
  poserLaReprise,
  poserLesOeufsALaPension,
  poserLeTableau,
  reprisesDuLecteur,
} from "../src/adaptateurs/navigateur/module-pension.ts";
import { pensionnairesDepuis } from "../src/navigateur/pension.ts";
import {
  lireMesOeufs,
  type MesOeufs,
  nomDansLaDemande,
  nomsDeZones,
} from "../src/navigateur/oeufs.ts";
import {
  lireLEclosion,
  lireLeReprendre,
  lireLesConfies,
  lireMaPension,
  messageDEclosion,
  messageDeReprendre,
  messageDesDepots,
  nomsDEspeces,
} from "../src/navigateur/pension-planche.ts";
import {
  CIBLE as CIBLE_DES_FOSSILES,
  dessinerLesDemandes,
  poserLaPlanche,
  remplirLaReponse,
} from "../src/adaptateurs/navigateur/module-fossiles.ts";
import { lireLesFossiles, SUJET_FOSSILES } from "../src/navigateur/fossiles.ts";
import {
  adresseDuScript,
  CatalogueDistant,
  forumDeLaPage,
  forumDuPost,
  numeroDuFormulaire,
  racineDesDonnees,
  racineDesImages,
  racineDuDepot,
} from "../src/adaptateurs/navigateur/catalogue.ts";
import {
  formatDuLieu,
  type LieuDuNavigateur,
  lieuxDepuis,
  zoneDe,
} from "../src/navigateur/zone.ts";
import { configDepuis, RegistreDistant } from "../src/adaptateurs/navigateur/registre.ts";
import { poserLesEngagements } from "../src/adaptateurs/navigateur/module-engagements.ts";
import { reveillerLaReleve } from "../src/adaptateurs/navigateur/module-reveil.ts";
import {
  ongletsDesBilansPostes,
  poserLeBilan,
} from "../src/adaptateurs/navigateur/module-bilan.ts";
import {
  poserLaBoutique,
  poserLaRevente,
} from "../src/adaptateurs/navigateur/module-boutique.ts";
import { Bourse } from "../src/navigateur/boutique.ts";
import { ctDeLaBoutique, ctDepuis } from "../src/navigateur/ct-du-sac.ts";
import { expliquerLesFaits } from "../src/adaptateurs/navigateur/module-faits-de-ct.ts";
import { dessinerLesCommandes } from "../src/adaptateurs/navigateur/module-commandes.ts";
import {
  dessinerLesDepots,
  dessinerLesReprises,
} from "../src/adaptateurs/navigateur/module-depot.ts";

/** LA BOURSE DU JOUEUR, partagée par les deux rayons.
 *
 *  Une seule pour la page : le sujet de la boutique porte le catalogue
 *  ET le comptoir de rachat, et les deux parlent du même porte-monnaie.
 *  Deux bourses auraient demandé deux lectures du sac pour le même
 *  chiffre, et elles auraient divergé le jour où l'une des deux
 *  lectures échoue. */
const BOURSE = new Bourse();
import {
  type ObjetTarife,
  remplirLeComptoir,
} from "../src/adaptateurs/navigateur/module-revente.ts";
import { sacDuJoueur } from "../src/adaptateurs/navigateur/sac-du-joueur.ts";
import type { Brouillon } from "../src/adaptateurs/navigateur/editeur.ts";
import {
  poserLaBrecheDeZone,
  poserLaBrecheSurLAccueil,
} from "../src/adaptateurs/navigateur/module-breche.ts";
import {
  brecheDepuis,
  type BrecheVue,
  type ReglagesDuForum,
  reglagesDuForum,
  sontAllumees,
} from "../src/navigateur/breche.ts";
import { poserLePanneauDuStaff } from "../src/adaptateurs/navigateur/module-panneau-staff.ts";
import { poserLesEvenementsDeRhode } from "../src/adaptateurs/navigateur/module-coin-du-staff.ts";
import { poserLeSignalement } from "../src/adaptateurs/navigateur/module-signalement.ts";
import { poserLaValidation } from "../src/adaptateurs/navigateur/module-validation.ts";
import { avatarsPortes } from "../src/adaptateurs/navigateur/avatars-portes.ts";
import { poserQuiEstEnLigne } from "../src/adaptateurs/navigateur/module-enligne.ts";
import { poserLaJaugeDeQuota } from "../src/adaptateurs/navigateur/module-messagerie.ts";
import { avatarParmi } from "../src/navigateur/enligne.ts";
import { estLIndex } from "../src/adaptateurs/navigateur/module-vie.ts";
import { poserLeSalon } from "../src/adaptateurs/navigateur/module-salon.ts";
import {
  poserLeCoinQuiSuit,
  tenirLeCoinAJour,
} from "../src/adaptateurs/navigateur/module-mon-coin.ts";
import { ouvrirLeCoin } from "../src/adaptateurs/navigateur/mon-coin-distant.ts";
import {
  envelopperLesDescriptions,
  numeroterLesCategories,
  poserLesPastilles,
  rangerLesSousForums,
  recomposerLesDerniersMessages,
} from "../src/adaptateurs/navigateur/module-categories.ts";
import { habillerLeMessenger } from "../src/adaptateurs/navigateur/module-messenger.ts";
import {
  guetterLEditeur,
  poserLesMentions,
} from "../src/adaptateurs/navigateur/module-mention.ts";
import { poserLeSommaire } from "../src/adaptateurs/navigateur/module-annexes.ts";
import {
  attendreLaToolbar,
  libererLaToolbar,
  poserLaNavigation,
  remplirLesPersonnages,
} from "../src/adaptateurs/navigateur/module-navigation.ts";
import { poserLeRappelDuCarnet } from "../src/adaptateurs/navigateur/module-rappel-du-carnet.ts";
import { poserLAccueil } from "../src/adaptateurs/navigateur/module-accueil.ts";
import {
  comptagesDe,
  comptagesDesPaliers,
  poserLaCarte,
} from "../src/adaptateurs/navigateur/module-carte.ts";
import { poserLeSwitcheroo } from "../src/adaptateurs/navigateur/module-switcheroo.ts";
import {
  rangerLePreambuleDuForum,
  refaireLeFilDAriane,
  replierLesRaccourcis,
} from "../src/adaptateurs/navigateur/module-forum.ts";
import {
  monterLeFilDAriane,
  poserLeBandeauDeZone,
  poserLeRetour,
  poserLesSujets,
} from "../src/adaptateurs/navigateur/module-zone.ts";
import { accueilDepuis } from "../src/navigateur/accueil.ts";
import { sourceDAvatar } from "../src/navigateur/navigation.ts";
import {
  compterLesMessages,
  poserLAccessibilite,
  poserLesNotifications,
} from "../src/adaptateurs/navigateur/module-confort.ts";
import { decorDesSprites, poserLesCartes } from "../src/adaptateurs/navigateur/module-tcard.ts";
import {
  poserLesJauges,
  rendreLesSprites,
} from "../src/adaptateurs/navigateur/module-combat.ts";
import { poserLaPaginationDuBas } from "../src/adaptateurs/navigateur/module-pagination.ts";
import {
  aDesCampsAMarquer,
  marquerLesCamps,
} from "../src/adaptateurs/navigateur/dex-du-sujet.ts";
import { dexDuJoueur } from "../src/adaptateurs/navigateur/dex-du-joueur.ts";
import { type CarteDeCouverture, Sprites } from "../src/navigateur/sprites.ts";
import { poserLesAvertissements } from "../src/adaptateurs/navigateur/module-tw.ts";
import { poserLesCopies } from "../src/adaptateurs/navigateur/module-copier-le-code.ts";
import { poserLeProfil } from "../src/adaptateurs/navigateur/module-profil.ts";
import {
  poserLesPortes,
  poserSonJeu,
} from "../src/adaptateurs/navigateur/module-profil-jeu.ts";
import { poserLesEquipes } from "../src/adaptateurs/navigateur/module-profil-equipe.ts";
import { poserLesPnj } from "../src/adaptateurs/navigateur/module-pnj.ts";
import { lesPnj } from "../src/navigateur/pnj.ts";
import {
  direQuiPosteLesCartes,
  ecrire,
  editeurDeLaPage,
  quiRegarde,
} from "../src/adaptateurs/navigateur/module-carte-a-coller.ts";
import {
  ficheDepuisLaBase,
  guetterLeBoutonDeLaFiche,
} from "../src/adaptateurs/navigateur/module-fiche-a-coller.ts";
import { laissezUtilisable } from "../src/adaptateurs/navigateur/laissez-utilisable.ts";
import { appelerAvecLeJeton } from "../src/adaptateurs/navigateur/auth-supabase.ts";
import {
  guetterLActualisation,
  premierMessageDe,
  reconnaitreSaFiche,
  type RouagesDeLaFichePubliee,
} from "../src/adaptateurs/navigateur/fiche-publiee.ts";
import { estSaFiche } from "../src/navigateur/fiche-de-liens.ts";
import { allumerLesFiches } from "../src/adaptateurs/navigateur/fiche-en-onglets.ts";
import {
  poserLeFormulaireDeDemande,
  poserLeTableauDesDemandes,
  TABLEAU as TABLEAU_DES_DEMANDES,
} from "../src/adaptateurs/navigateur/module-demandes-de-rp.ts";
import { lireLeTableau } from "../src/navigateur/demandes-de-rp.ts";
import { sujetsDeDemandesDepuis } from "../src/adaptateurs/faune/demandes-de-rp.ts";
import { poserLInfobulle } from "../src/adaptateurs/navigateur/module-infobulle.ts";
import { poserLePreLien } from "../src/adaptateurs/navigateur/module-pre-lien.ts";
import { avecLesRoles, preLiensDuStaff } from "../src/navigateur/repertoire-des-pre-liens.ts";
import { arenesDepuis, rolesDepuis } from "../src/navigateur/roles.ts";
import { sortirLesMessagesPris } from "../src/adaptateurs/navigateur/module-messages-pris.ts";
import {
  auteurDeLaFiche,
  poserLaFamille,
} from "../src/adaptateurs/navigateur/module-arbre-genealogique.ts";
import {
  poserLesPostesDesRoles,
  POSTES_DES_ROLES,
} from "../src/adaptateurs/navigateur/module-postes-des-roles.ts";
import {
  forumDuRepertoire,
  lireLesPreLiens,
  memoireDeSession,
  poserLeRepertoireDesPreLiens,
} from "../src/adaptateurs/navigateur/module-repertoire-des-pre-liens.ts";
import { ressembleAUnPreLien } from "../src/navigateur/pre-lien.ts";
import { appeler } from "../src/adaptateurs/navigateur/supabase.ts";
import type { ConfigSupabase } from "../src/adaptateurs/navigateur/registre.ts";
import { blocDesSprites } from "../src/adaptateurs/navigateur/choix-des-sprites.ts";

const prefs = new Preferences(new StockageLocal());
const coin = new CoinOutils(document, prefs);

//  ── LE THÈME, TOUT DE SUITE, AVANT TOUT LE RESTE ────────────────────
//
//  « Quand je suis en mode sombre, j'ai toujours le glitch du mode
//  clair même s'il est léger » — 18 novembre.
//
//  CET APPEL EST HORS DE `desQueLeCorpsEstLa`, ET C'EST TOUT L'OBJET.
//  Ce script est servi dans le `<head>` du forum, sans `defer`
//  (relevé le 18) : quand il s'exécute, `document.body` vaut null.
//  La pose du thème attendait donc `DOMContentLoaded` — la fin de
//  l'analyse de la page entière — alors que le navigateur peint bien
//  avant. D'où l'éclair clair, même court.
//
//  `documentElement` EXISTE DÉJÀ ICI, et `jetons.css` déclare la
//  palette sombre sur `html.wm-sombre` : la toile est sombre dès le
//  premier pixel. L'appel dans `desQueLeCorpsEstLa` reste, pour
//  habiller le corps quand il arrive — les deux ne font pas double
//  emploi, ils ne visent pas le même élément au même moment.
coin.appliquerLeTheme();

//  LU TOUT DE SUITE, et pas plus tard : `document.currentScript` n'est
//  renseigné que pendant l'exécution initiale du script. Après le premier
//  `await` il vaut null, et la racine des données serait introuvable.
const RACINE = racineDesDonnees(adresseDuScript(document));
//  MÊME RAISON, MÊME MOMENT. `assets/` se déduit de la même adresse, et
//  la chercher après un `await` passait par le repli qui relit les
//  balises `<script>` de la page — il marche, mais il n'y a aucune
//  raison de s'en remettre à lui alors que la vraie valeur est là.
const IMAGES = racineDesImages(adresseDuScript(document));
//  ET LA RACINE DU DÉPÔT, pour la même raison. `Sprites` rend un
//  chemin RELATIF À LA RACINE — `assets/sprites-figes/forum/37.png` —
//  parce qu'elle ne sait pas, et n'a pas à savoir, où le dépôt est
//  servi. Le recollage se fait ici, dans la couche qui connaît les
//  adresses, exactement comme dans `js/carnet.ts`.
const DEPOT = racineDuDepot(adresseDuScript(document));

//  LA BARRE FORUMACTIF EST RETENUE TOUT DE SUITE, et pas dans
//  `desQueLeCorpsEstLa` : son avatar clignotait en haut de l'écran le
//  temps qu'on aille chercher `navigation.json`. `documentElement` existe
//  dès que ce script est analysé, donc avant que la barre n'existe.
//  Elle se libère plus bas, rangée ou non.
attendreLaToolbar(document);

//  ── LES SPRITES NETS (22 décembre) ─────────────────────────────────
//  Chaque sprite de la page s'affiche à une échelle nette : voir
//  `module-sprites-nets.ts`.
poserLesSpritesNets(document);

//  ── LE STYLE DES SPRITES CHOISI PAR LE JOUEUR (22 décembre) ────────
//  Ne charge rien tant qu'on garde le style du forum : voir
//  `module-style-des-sprites.ts`.
poserLeStyleDesSprites(
  document,
  new Preferences(new StockageLocal()),
  racineDesDonnees(adresseDuScript(document)),
);

//  Le `<body>` existe dès que notre script s'exécute si le `<script>` est
//  placé en fin de corps ; on se garde du cas contraire sans attendre
//  inutilement dans le cas normal.
function desQueLeCorpsEstLa(faire: () => void): void {
  if (document.body) faire();
  else document.addEventListener("DOMContentLoaded", faire, { once: true });
}

/** La barre d'actions, s'il y a un formulaire de réponse **et** si on est
 *  dans une zone sauvage.
 *
 *  LES DEUX CONDITIONS SONT DES CAS NORMAUX quand elles ne sont pas
 *  remplies : la plupart des pages n'ont pas de formulaire, et la
 *  plupart des forums ne sont pas des zones. On ne signale rien, on ne
 *  cherche pas plus loin.
 *
 *  La règle 4 de la planche 45 : le module n'existe que dans les
 *  dix-sept zones. Un bouton ailleurs écrirait un bloc que la relève ne
 *  lirait jamais — elle ne parcourt que les zones — et le joueur
 *  n'aurait aucun moyen de comprendre pourquoi rien ne se passe. */
async function poserLaBarre(): Promise<void> {
  const brouillon = BrouillonForumactif.surLaPage(document);
  if (brouillon === null) return;
  const formulaire = document.querySelector("#quick_reply") ??
    document.querySelector("form[name=post]");
  if (formulaire === null) return;
  if (RACINE === null) return;

  //  ── DEUX PAGES, DEUX FAÇONS DE SAVOIR DE QUEL FORUM ON PARLE ────
  //
  //  Dans un sujet, c'est le fil d'Ariane. SUR LE FORMULAIRE DE
  //  CRÉATION, IL N'Y EN A PAS : le fil vit dans `viewforum_body` et
  //  dans notre `viewtopic_body`, pas dans `posting_body`. La barre ne
  //  se posait donc jamais là — « quand je crée un sujet, dans les
  //  zones sauvages, il faut pouvoir déjà avoir les options »,
  //  18 novembre.
  //
  //  L'adresse porte `f=`, et c'est ce que Forumactif lit lui-même
  //  pour savoir où il va écrire.
  const catalogue = new CatalogueDistant(RACINE);
  //
  //  ET APRÈS « PRÉVISUALISER », NI L'UN NI L'AUTRE : l'adresse est
  //  `/post` tout court. Le formulaire porte alors le forum d'un sujet
  //  neuf, ou le sujet auquel on répond — dont on lit la page, une fois,
  //  pour savoir dans quelle zone il est.
  const sujet = sujetDeLAdresse(location.pathname) ?? numeroDuFormulaire(document, "t");
  const forum = forumDeLaPage(document) ?? forumDeLAdresse(location.search) ??
    numeroDuFormulaire(document, "f") ?? await forumDuSujet(sujet);
  const zone = zoneDe(forum, await catalogue.zones());
  //  ── UNE VILLE, UNE ARÈNE : ON S'Y BAT ENTRE DRESSEURS (0178) ────
  const lieu = zone === null ? await lieuDuForum(forum) : null;
  if (zone === null && lieu === null) return;

  //  ── ET LE JEU DE CHOIX SUIT LA PAGE ─────────────────────────────
  //
  //  Pas de sujet dans l'adresse : on est en train d'en créer un, donc
  //  « Clôturer le sujet » n'a personne à clôturer, et un combat n'a
  //  pas pu s'ouvrir sur un sujet qui n'existe pas. Le jeu `nouveau`
  //  dit les deux d'un coup.

  //  LA BARRE N'A PLUS BESOIN DES LIEUX, depuis le 15 octobre : le menu
  //  « Où » est parti et c'est le serveur qui tire le lieu. Un
  //  aller-retour réseau de moins au chargement d'un sujet de zone — le
  //  fichier de faune pèse de 7 à 28 Ko selon la zone, et la barre
  //  l'attendait avant de se poser.
  const barre = new BarreDActions(
    document,
    brouillon,
    sujet === null ? "nouveau" : "hors",
    lieu === null ? undefined : { sauvage: false, format: formatDuLieu(lieu) },
  );
  barre.poser(formulaire);
  //  UNE BRÈCHE OUVERTE ICI ajoute son choix (V2). `#breche` vient du
  //  bouton de la zone.
  if (zone !== null) {
    laBrecheOuverte().then((b) => {
      if (b?.vue.zoneId === zone.forumId) {
        barre.ouvrirLaBreche(b.vue.region.nom, location.hash === "#breche");
      }
    }).catch(() => {});
  }

  //  ── ET ELLE BASCULE SI UN COMBAT EST OUVERT ─────────────────────
  //
  //  LA BARRE EST POSÉE AVANT, PAS APRÈS. L'appel à `mon_combat`
  //  demande le réseau, et une barre qui n'apparaîtrait qu'après lui
  //  laisserait le formulaire nu pendant une seconde sur CHAQUE sujet
  //  de zone — alors que neuf sur dix n'ont aucun combat ouvert.
  //
  //  Elle sert donc ses quatre boutons tout de suite et passe aux cinq
  //  autres quand la réponse arrive. Le joueur qui clique entre les
  //  deux voit son choix oublié, et c'est le bon comportement :
  //  « fouiller » n'a aucun sens dans un combat.
  //  LE NUMÉRO DU SUJET S'EST LU PLUS HAUT, dans l'adresse, par la
  //  fonction qui le fait déjà pour le tableau des RP : `t996-test`,
  //  `t996p2`, avec ou sans ancre. On n'en écrit pas une seconde.
  const config = await configSupabase();
  if (config === null) return;

  //  « EN CRÉANT UN SUJET OU EN RÉPONDANT, VOUS AUREZ LE BOUTON » : un
  //  sujet neuf ne porte ni défi ni combat, on n'a que la liste à lire.
  const compte = identifiantDuCompte();
  if (sujet === null) {
    if (compte !== null) {
      barre.poserLeDefi({ ouvert: false }, false, await dresseursADefier(config, compte));
    }
    return;
  }

  //  ── DEUX LECTURES, ET C'EST LA PUBLIQUE QUI DÉCIDE ────────────────
  //
  //  « Quand un combat est ouvert, je n'ai pas les boutons pour le
  //  fermer. » — 18 novembre. La bascule ne tenait qu'à `mon_combat`,
  //  qui demande le laissez-passer : carnet non relié, jeton périmé,
  //  base qui refuse, et la barre restait hors combat. Donc pas de
  //  « Fuir », donc un combat ouvert qu'on ne peut plus fermer — et
  //  chaque nouvelle demande refusée par la relève, à juste titre.
  //
  //  `combat_du_sujet` ne demande rien et répond à la seule question
  //  qui décide des boutons. Elle passe donc en premier, et les deux
  //  partent ENSEMBLE : la privée n'est pas la condition de l'autre,
  //  et les attendre l'une après l'autre doublerait l'attente pour
  //  rien.
  //  ── ET UNE TROISIÈME, DEPUIS LE 23 NOVEMBRE : LE DÉFI ─────────────
  //
  //  Elle part avec les deux autres plutôt qu'après : les trois
  //  répondent à des questions indépendantes, et les enchaîner
  //  tripleraient l'attente d'une page de sujet.
  //  ── ET ELLE DEMANDE POUR LE COMPTE CONNECTÉ (0098) ───────────────
  //
  //  « Je me suis trompée de compte, j'ai répondu avec Arceus. » Un
  //  sujet peut porter plusieurs combats ouverts, un par joueur :
  //  sans dire qui on est, la barre basculait sur le premier venu.
  const [ouvert, mien, defi] = await Promise.all([
    combatDuSujet(sujet, config, undefined, identifiantDuCompte()),
    monCombat(sujet, config),
    defiDuSujet(sujet, config),
  ]);

  //  ── UN DUEL QUI N'EST PAS LE SIEN NE DONNE AUCUN BOUTON ───────────
  //
  //  `combat_du_sujet` dit le genre depuis la 0062, et c'est ce qui
  //  tranche ici. Un combat SAUVAGE fait basculer la barre même sans
  //  lecture privée : « Fuir » est la seule sortie d'un sujet où un
  //  combat traîne, et ça reste vrai sans laissez-passer (18 novembre).
  //
  //  UN DUEL, NON. Deux raisons, et la seconde est la vraie :
  //
  //    · celui qui passe dans le sujet n'a rien à y faire — lui offrir
  //      « Déclarer forfait » lui proposerait d'abandonner un duel qui
  //      n'est pas le sien ;
  //    · et renoncer DEMANDE LA MAIN (0061). Même pour un vrai
  //      combattant dont la lecture privée a échoué, le bouton serait
  //      refusé une fois sur deux. La sortie d'un duel qui s'arrête,
  //      c'est la clôture du sujet — et elle est dans le jeu hors
  //      combat, donc déjà là.
  const estUnDuel = ouvert?.genre === "duel";
  if (mien !== null) barre.basculerEnCombat(mien);
  else if (ouvert !== null && !estUnDuel) barre.basculerEnCombat(null);

  //  LE DÉFI APRÈS LE COMBAT, et l'ordre compte : `poserLeDefi`
  //  reconstruit le groupe, et il ne doit pas ajouter « Défier » à un
  //  jeu de combat. C'est `#lesChoix` qui le tient — le défi ne
  //  s'ajoute qu'à `hors` et `nouveau` —, et le poser en second laisse
  //  cette garde faire son travail une seule fois.
  //
  //  LE SECOND ARGUMENT EST LA LECTURE PUBLIQUE, et il est là parce que
  //  le harnais a attrapé le cas qui s'en passait : sur le duel de deux
  //  autres joueurs, la barre reste hors combat, et « Défier » s'y
  //  ajoutait — un bouton que `ouvrir_un_defi` refuse avec
  //  `COMBAT_EN_COURS`.
  const dresseurs = defi?.ouvert === false && ouvert === null && compte !== null
    ? await dresseursADefier(config, compte)
    : [];
  barre.poserLeDefi(defi, ouvert !== null, dresseurs);
}

/** Le forum d'un sujet, lu dans sa page. `null` sans sujet, ou si la
 *  page ne répond pas : la barre ne se pose alors pas, comme avant. */
async function forumDuSujet(sujet: number | null): Promise<number | null> {
  if (sujet === null || !location.pathname.startsWith("/post")) return null;
  const r = await fetch(adresseDuSujet(sujet), { credentials: "same-origin" }).catch(() =>
    null
  );
  if (r === null || !r.ok) return null;
  return forumDeLaPage(new DOMParser().parseFromString(await r.text(), "text/html"));
}

/** Le lieu de combat de ce forum, ou null. Le fichier ne se lit qu'en
 *  dehors des zones sauvages. */
async function lieuDuForum(forum: number | null): Promise<LieuDuNavigateur | null> {
  if (RACINE === null || forum === null) return null;
  const brut = await fetch(`${RACINE}lieux-de-jeu.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return lieuxDepuis(brut).find((l) => l.forumId === forum) ?? null;
}

/** Les dresseurs qu'on peut défier. Une panne rend une liste vide : le
 *  défi reste possible, à qui l'accepte. */
async function dresseursADefier(
  config: ConfigSupabase,
  forumUserId: number,
): Promise<readonly DresseurADefier[]> {
  const brut = await appeler(config, "dresseurs_a_defier", { forumUserId }).catch(() => null);
  if (!Array.isArray(brut)) return [];
  return brut.filter((d): d is DresseurADefier =>
    typeof d?.forumUserId === "number" && typeof d?.nom === "string" &&
    typeof d?.pokemon === "number"
  );
}

/** Le bilan et « Où j'en suis » ne se posent dans une ville que si l'on
 *  s'y est battu : ailleurs, ils montreraient un cadre vide sur chaque
 *  sujet. */
async function onSeBatIci(forum: number | null, config: ConfigSupabase): Promise<boolean> {
  if (await lieuDuForum(forum) === null) return false;
  const sujet = sujetDeLAdresse(location.pathname);
  if (sujet === null) return false;
  const [lignes, combat] = await Promise.all([
    new RegistreDistant(config).lignesDuSujet(sujet),
    combatDuSujet(sujet, config),
  ]);
  return combat !== null || (Array.isArray(lignes) && lignes.length > 0);
}

/** La configuration Supabase servie dans `data/` : l'URL et la clé
 *  publiable, bornée par les politiques RLS, et rien d'autre.
 *
 *  **La clé de service ne sort jamais de Supabase** (garde-fou n° 10).
 *  Lue par les deux modules qui parlent à la base ; une panne rend null,
 *  et le module concerné ne se pose pas. */
/*  ── LA CARTE DES VIGNETTES, CHARGÉE UNE FOIS POUR DEUX MODULES ────

    Les images des objets ne sont pas chez nous : elles vivent dans le
    dépôt PokeAPI, à un commit épinglé, et toutes n'y sont pas. Il faut
    donc savoir OÙ et LESQUELLES, et c'est ce petit fichier-là qui le
    dit — deux kilo-octets, tirés de la couverture de 615 Ko que cette
    page ne charge pas.

    DEUX MODULES LA DEMANDENT sur un sujet de zone : le bilan posé
    au-dessus du premier message, et le récapitulatif latéral. Deux
    `fetch` pour le même fichier seraient deux allers-retours là où un
    suffit, et surtout deux occasions d'en servir deux versions
    différentes.

    UN ÉCHEC NE COÛTE QUE LES IMAGES : les deux s'écrivent sans elles,
    comme avant le 3 décembre. La promesse est gardée, pas son
    résultat — un refus vaut réponse, et on ne redemande pas. */
let vignettesEnCours: Promise<CarteDesVignettes | null> | null = null;

/** La liste des fossiles, lue une fois par page.
 *
 *  Le bilan du sujet s'en sert pour les images des morceaux. Un échec
 *  rend une liste vide, et les morceaux s'affichent sans image, comme
 *  avant : rien ne casse. */
let fossilesEnCours: Promise<ReturnType<typeof lireLesFossiles>> | null = null;
function listeDesFossiles(): Promise<ReturnType<typeof lireLesFossiles>> {
  fossilesEnCours ??= fetch(`${RACINE}fossiles.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((brut) => lireLesFossiles(brut));
  return fossilesEnCours;
}

function carteDesVignettes(): Promise<CarteDesVignettes | null> {
  vignettesEnCours ??= fetch(`${RACINE}vignettes-objets.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((brut) => lireLaCarteDesVignettes(brut));
  return vignettesEnCours;
}

async function configSupabase(): Promise<ReturnType<typeof configDepuis>> {
  if (RACINE === null) return null;
  const reponse = await fetch(`${RACINE}supabase.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return configDepuis(reponse);
}

/** Le comptoir de rachat : lire le sac, poser les cartes, accrocher
 *  les compteurs.
 *
 *  L'ORDRE COMPTE. `remplirLeComptoir` écrit les cartes dans le bloc,
 *  `poserLaRevente` lit ce bloc pour construire son catalogue et y
 *  accroche les boutons. L'inverse donnerait un comptoir sans
 *  compteurs : au moment où le second passerait, il n'y aurait rien à
 *  équiper.
 *
 *  TROIS LECTURES, ET AUCUNE N'EST BLOQUANTE. Le catalogue et les CT
 *  sont des fichiers du dépôt ; le sac vient de Supabase. Si l'un des
 *  trois manque, le bloc garde sa phrase de repli. */
async function remplirPuisPoserLeComptoir(brouillon: Brouillon | null): Promise<void> {
  const fichier = async (nom: string): Promise<unknown> => {
    if (RACINE === null) return null;
    return await fetch(`${RACINE}${nom}`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  };
  const [objets, vignettes, dits, cent, acces] = await Promise.all([
    fichier("objets.json"),
    fichier("vignettes-objets.json"),
    //  CE QUE FAIT CHAQUE OBJET. Le catalogue du message les porte
    //  depuis le 8 décembre ; le comptoir les lit au même endroit,
    //  pour que les deux rayons disent la même chose du même objet.
    fichier("descriptions-objets.json"),
    //  LES CT NE SONT PAS DANS `objets.json` : sans elles, une commande
    //  de la boutique spéciale se dessinait « objet 992097 ».
    fichier("ct.json"),
    configSupabase(),
  ]);

  const liste = (d: unknown, clef: string): unknown[] => {
    if (typeof d !== "object" || d === null) return [];
    const v = (d as Record<string, unknown>)[clef];
    return Array.isArray(v) ? v : [];
  };
  //  LE HORS-BOUTIQUE VIENT AUSSI : un sac contient des fossiles et
  //  des bons, et le comptoir doit savoir les NOMMER pour pouvoir dire
  //  qu'ils ne se revendent pas — ils n'ont pas de prix, donc ils
  //  tombent d'eux-mêmes.
  const parSlug = typeof dits === "object" && dits !== null
    ? (dits as Record<string, unknown>).descriptions as
      | Record<string, string>
      | undefined
    : undefined;
  const catalogue = ([
    ...liste(objets, "objets"),
    ...liste(objets, "horsBoutique"),
  ] as ObjetTarife[]).map((o) => ({
    ...o,
    description: parSlug?.[o.slug],
  }));

  const base = typeof vignettes === "object" && vignettes !== null
    ? String((vignettes as Record<string, unknown>).base ?? "")
    : "";
  const spriteDe = (slug: string): string | null =>
    base === "" || slug === "" ? null : `${base}/${slug}.png`;

  const sac = await sacDuJoueur({ acces }).catch(() => null);
  const posees = remplirLeComptoir({
    doc: document,
    sac: sac === null ? null : sac.lignes,
    catalogue,
    spriteDe,
  });
  //  PAS DE COMPTEURS SUR UN COMPTOIR VIDE : `poserLaRevente` s'en
  //  irait de lui-même, mais l'appeler pour rien ferait croire, en
  //  lisant, qu'il se passe quelque chose.
  if (posees > 0) poserLaRevente({ doc: document, brouillon, bourse: BOURSE });

  //  ── LES MESSAGES DÉJÀ POSTÉS, DESSINÉS ─────────────────────────
  //
  //  « Quand je dois acheter ou vendre, est-ce qu'on peut générer une
  //  jolie réponse », 8 décembre. Les blocs `[[WM-PANIER:…]]` et les
  //  reçus du Maître du Jeu deviennent des cartes. Ça se fait ICI
  //  parce que c'est ici qu'on a le catalogue et les vignettes : les
  //  relire ailleurs ferait deux chargements du même fichier.
  //
  //  LE SUJET DE LA BOUTIQUE N'EST PAS LE SEUL : un joueur peut
  //  répondre depuis le comptoir spécial, et le Maître du Jeu répond
  //  là où on lui a parlé. `dessinerLesCommandes` ne fait rien sur un
  //  message qui ne porte ni bloc ni reçu, donc le passer sur toute la
  //  page ne coûte rien.
  dessinerLesCommandes({
    doc: document,
    catalogue: [...catalogue, ...ctDeLaBoutique(ctDepuis(cent))],
    spriteDe,
  });
  //  LE SOLDE ARRIVE ICI, et les deux rayons l'apprennent — « est-ce
  //  qu'on peut afficher aussi combien j'ai de pokédollars », 8
  //  décembre. Le rayon d'achat s'est posé bien avant, sans réseau :
  //  il s'est abonné à la bourse, et sa pastille apparaît maintenant.
  BOURSE.poser(sac?.pokedollars ?? null);
}

/** La barre de navigation, le panneau latéral et le menu du compte.
 *
 *  **Deux barres, tenues séparément** : la barre normale
 *  (`#modernbb-nav-menu`) porte le logo et les cinq liens ; la barre
 *  Forumactif (`#fa_toolbar`) porte le compte et les notifications. La
 *  seconde arrive après nous, le module la guette.
 *
 *  Elle part sur TOUTES les pages — c'est le cadre du forum. */
/** Le bloc d'accueil, maquette `390:3170`.
 *
 *  IL NE PART QUE S'IL TROUVE SON HÔTE. `#wm-accueil` est le bloc de
 *  repli que Callista a collé une fois dans le message d'accueil : sur
 *  toutes les autres pages, il n'existe pas, et le module ne fait rien.
 *
 *  Et si le fichier est injoignable, on ne touche à rien non plus : le
 *  repli reste à l'écran. Une page d'accueil blanche est pire qu'une
 *  page d'accueil sans JavaScript. */
async function poserLeBlocDAccueil(): Promise<void> {
  if (RACINE === null) return;
  //  On ne va chercher le fichier QUE si le bloc est là : sur les
  //  centaines d'autres pages du forum, c'est une requête de moins.
  if (document.querySelector("#wm-accueil") === null) return;
  const donnees = await fetch(`${RACINE}accueil.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  poserLAccueil(document, accueilDepuis(donnees));
}

async function poserLaNav(messages: number): Promise<void> {
  if (RACINE === null) {
    //  Pas de racine, donc pas de barre : on rend la sienne à Forumactif
    //  avant même de tenter quoi que ce soit.
    libererLaToolbar(document);
    return;
  }
  const donnees = await fetch(`${RACINE}navigation.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  //  `_userdata` est posé par Forumactif sur chaque page. Déconnectée,
  //  `session_logged_in` vaut 0 : il n'y a pas de compte, donc pas de
  //  menu — et surtout aucun identifiant à inventer.
  poserLaNavigation({
    doc: document,
    donnees,
    identifiant: identifiantDuCompte(),
    avatar: avatarDuCompte(),
    pseudo: pseudoDuCompte(),
    messages,
    //  LE COIN DU STAFF dans le menu du compte, pour les administrateurs
    //  seulement. Les quatre membres du staff le sont.
    staff: Number(
      (globalThis as unknown as { _userdata?: Record<string, unknown> })._userdata?.user_level,
    ) === 1,
    //  Le bloc flottant ne sert QUE de secours : si Forumactif a sa
    //  cloche, c'est elle qui montre les notifications, et deux endroits
    //  pour la même chose en font un de trop. Le module le décide
    //  lui-même, parce que c'est lui qui sait QUAND la toolbar est
    //  arrivée.
    secoursNotifications: () => poserLesNotifications({ doc: document, messages }),
  });
  //  LE RAPPEL DU CARNET (30 décembre) : la pastille « à relier » et le
  //  bandeau de l'accueil, tant que le carnet n'est pas relié sur ce
  //  navigateur. Après la barre, mais il ne l'attend pas.
  poserLeRappelDuCarnet({ doc: document, compte: identifiantDuCompte(), acces: configSupabase })
    .catch(() => {});
}

/** Le pseudo du compte connecté, ou null.
 *
 *  Lu dans `_userdata` et pas dans le libellé de la barre Forumactif :
 *  celui-ci change avec la langue du forum. */
function pseudoDuCompte(): string | null {
  const u = (globalThis as unknown as { _userdata?: Record<string, unknown> })._userdata;
  const n = typeof u?.username === "string" ? u.username.replace(/\s+/g, " ").trim() : "";
  return n === "" ? null : n;
}

/** La source de l'avatar du compte connecté, ou null.
 *
 *  `_userdata.avatar` contient du HTML, pas une adresse : on en tire la
 *  source et on fabrique notre propre `<img>`. Le fragment lui-même
 *  n'entre jamais dans la page. */
function avatarDuCompte(): string | null {
  const u = (globalThis as unknown as { _userdata?: Record<string, unknown> })._userdata;
  return sourceDAvatar(u?.avatar);
}

/** L'identifiant Forumactif du compte connecté, ou null.
 *
 *  `_userdata` est posé par Forumactif sur chaque page. Déconnectée,
 *  `session_logged_in` vaut 0 : il n'y a pas de compte, donc pas de
 *  menu — et surtout aucun identifiant à inventer. */
function identifiantDuCompte(): number | null {
  const u = (globalThis as unknown as { _userdata?: Record<string, unknown> })._userdata;
  return u !== undefined && Number(u.session_logged_in) === 1 &&
      Number.isInteger(Number(u.user_id))
    ? Number(u.user_id)
    : null;
}

/** Les adresses des profils cités par les messages de la page.
 *
 *  CHAQUE MESSAGE PORTE LE LIEN DU PROFIL DE SON AUTEUR, dans sa
 *  colonne de gauche. C'est la seule source de « qui a écrit ici » :
 *  Forumactif ne la rend nulle part ailleurs, et notre base ne
 *  l'enregistre pas — elle ne voit que les actions.
 *
 *  ON PREND TOUT CE QUI COMMENCE PAR `/u` dans les colonnes de
 *  profil : le lien nu, le lien nommé, celui de la fiche de RP. Le
 *  tri se fait dans `compteADansLesAuteurs`, qui sait qu'un `/u14`
 *  n'est pas un `/u1`. */
function adressesDesAuteurs(doc: Document): readonly string[] {
  return [...doc.querySelectorAll<HTMLAnchorElement>('.postprofile a[href^="/u"]')]
    .map((a) => a.getAttribute("href") ?? "");
}

//  `estConnectee()` a disparu le 31 octobre avec son seul appelant :
//  le switcheroo tourne maintenant aussi pour un visiteur déconnecté.
//  `identifiantDuCompte()` reste, lui — il sert ailleurs.

/** Le sommaire des douze annexes, posé dans le trou que la page laisse.
 *
 *  **La porte d'entrée est le nœud `[data-wm-sommaire]`**, pas une liste
 *  d'adresses : Callista peut créer une treizième annexe sans qu'on
 *  touche au code. Le module sort tout de suite sur les autres pages, et
 *  ne demande le fichier que s'il a un trou à remplir — une page de forum
 *  ne doit pas payer une requête pour rien. */
async function poserLesAnnexes(): Promise<void> {
  if (RACINE === null) return;
  if (document.querySelector("[data-wm-sommaire]") === null) return;
  const donnees = await fetch(`${RACINE}annexes.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  poserLeSommaire({ doc: document, donnees });
}

/** L'infobulle de profil, enrichie du palier et des badges.
 *
 *  ── POURQUOI LE MODULE SE POSE AVANT L'APPEL ───────────────────────
 *
 *  Il pose son observateur TOUT DE SUITE et ne demande la
 *  configuration qu'ensuite, dans la fonction qu'on lui passe. Une
 *  bulle survolée pendant que `supabase.json` arrive s'affiche alors
 *  courte — nom, rang, messages — au lieu de n'être pas habillée du
 *  tout, et elle se complète quand la réponse tombe.
 *
 *  SANS CONFIGURATION, RIEN NE CASSE : la promesse est rejetée, le
 *  module l'avale, et la bulle garde ce que le forum en dit. */
function poserLesFaitsDInfobulle(): void {
  poserLInfobulle({
    doc: document,
    demander: async (comptes) => {
      const config = await configSupabase();
      if (config === null) throw new Error("SANS_CONFIG");
      return await appeler(config, "infobulles", { comptes });
    },
  });
}

// ── LES BRÈCHES (0180, pour la V2) ──────────────────────────────────
//
//  « Tu peux les coder mais sans les rendre visibles » — 27 décembre.
//  L'INTERRUPTEUR EST `data/breches.json`. Éteint, on lit ce seul petit
//  fichier sur les pages concernées, et tout s'arrête là.
let reglagesDesBreches: Promise<ReglagesDuForum | null> | null = null;
function lesReglagesDesBreches(): Promise<ReglagesDuForum | null> {
  const lire = (nom: string): Promise<unknown> =>
    fetch(`${RACINE}${nom}`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  reglagesDesBreches ??= (async () => {
    if (RACINE === null) return null;
    const brut = await lire("breches.json");
    return sontAllumees(brut) ? reglagesDuForum(brut, await lire("hors-nature.json")) : null;
  })();
  return reglagesDesBreches;
}

let brecheLue: Promise<{ vue: BrecheVue; reglages: ReglagesDuForum } | null> | null = null;
function laBrecheOuverte(): NonNullable<typeof brecheLue> {
  brecheLue ??= (async () => {
    const reglages = await lesReglagesDesBreches();
    if (reglages === null) return null;
    const config = await configSupabase();
    if (config === null) return null;
    const forumUserId = identifiantDuCompte();
    //  AVEC SA SESSION, ses entrées et ses formes ; sinon la brèche seule.
    const brut =
      (forumUserId === null
        ? undefined
        : await avecLeLaissez(config, "breche_ouverte", { forumUserId })) ??
        await appeler(config, "breche_ouverte", {}).catch(() => null);
    const vue = brecheDepuis(brut, reglages);
    return vue === null ? null : { vue, reglages };
  })();
  return brecheLue;
}

async function poserLaBreche(): Promise<void> {
  const surLIndex = estLIndex(location.pathname);
  if (!surLIndex && document.querySelector("ul.topics") === null) return;
  const lue = await laBrecheOuverte();
  if (lue === null || RACINE === null) return;
  const { vue, reglages } = lue;
  if (!surLIndex) {
    const zone = zoneDe(
      forumDeLaPage(document),
      await new CatalogueDistant(RACINE).zones(),
    );
    if (zone?.forumId !== vue.zoneId) return;
    poserLaBrecheDeZone({
      doc: document,
      breche: vue,
      reglages,
      image: zone.image ?? null,
      spriteDe: (id) => DEPOT === null ? null : `${DEPOT}assets/sprites-figes/forum/${id}.png`,
    });
    return;
  }
  const carte = await fetch(`${RACINE}carte.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const lieu = (carte?.lieux ?? []).find((l: { forumId?: unknown }) =>
    l.forumId === vue.zoneId
  );
  if (lieu === undefined) return;
  //  LA CARTE ET LA VIE SE POSENT D'ELLES-MÊMES, plus ou moins tard : on
  //  regarde la page changer, dix secondes au plus.
  const essayer = () =>
    poserLaBrecheSurLAccueil(document, vue, { nom: lieu.nom, ancre: lieu.ancre ?? null });
  essayer();
  const obs = new MutationObserver(essayer);
  obs.observe(document.body, { childList: true, subtree: true });
  setTimeout(() => obs.disconnect(), 10_000);
}

/** Le salon (0195), sur toutes les pages. « La vie de Rhode » a quitté
 *  l'accueil le 28 décembre : elle vit dans le fil du salon, où l'on
 *  peut y réagir (« Enlève du coup la vie de Rhode dans le forum »).
 *  Rien sans compte connecté ni laissez-passer du carnet. */
async function poserLeSalonPartout(): Promise<void> {
  const compte = identifiantDuCompte();
  if (compte === null) return;
  const config = await configSupabase();
  if (config === null) return;
  await poserLeSalon({ doc: document, acces: config, forumUserId: compte });
}

/** « Mon coin », dans la colonne d'outils, sur toutes les pages.
 *
 *  IL ATTEND LE PREMIER CLIC : pas une requête de plus sur les pages où
 *  personne ne l'ouvre. La bande de l'accueil est partie le 25 décembre
 *  (« sur le côté ça suffit ») ; le carnet garde la sienne. */
function poserMonCoin(): void {
  const compte = identifiantDuCompte();
  if (compte === null) return;
  poserLeCoinQuiSuit(
    document,
    async () => {
      const config = await configSupabase();
      const mien = config === null
        ? null
        : await ouvrirLeCoin(config, compte).catch(() => null);
      if (mien !== null) tenirLeCoinAJour(document, mien);
      return mien;
    },
    //  L'ONGLET « SPRITES » (26 décembre). Sans adresse de dépôt, pas
    //  d'aperçu possible : pas d'onglet.
    () => DEPOT === null ? null : blocDesSprites(document, prefs, DEPOT, { deplie: true }).bloc,
  );
}

/** Le module de bilan, au-dessus du premier message d'un sujet de zone.
 *
 *  MÊME PORTE QUE LA BARRE, et pour la même raison : la règle 4 de la
 *  planche 45. Le registre ne contient que des zones, et un module
 *  ailleurs montrerait toujours un cadre vide.
 *
 *  Il lit la configuration Supabase dans `data/` — la clé publiable,
 *  bornée par les politiques RLS, et rien d'autre. */
async function poserLeModule(): Promise<void> {
  if (RACINE === null) return;

  const catalogue = new CatalogueDistant(RACINE);
  const zone = zoneDe(forumDeLaPage(document), await catalogue.zones());
  const config = await configSupabase();
  if (config === null) return;
  if (zone === null && !await onSeBatIci(forumDeLaPage(document), config)) return;

  //  Le brouillon, s'il y en a un. **Absent est fréquent et normal** : un
  //  visiteur déconnecté, un sujet verrouillé. Le module s'affiche quand
  //  même — il se lit —, simplement sans bouton de clôture.
  let sujetEnCours: ReturnType<typeof monSujet> | null = null;
  const sujetUneFois = (id: number) => (sujetEnCours ??= monSujet(id, config));

  await poserLeBilan({
    doc: document,
    registre: new RegistreDistant(config),
    catalogue,
    brouillon: BrouillonForumactif.surLaPage(document),
    //  LE MÊME DÉCOR QUE LE RÉCAPITULATIF, et c'est voulu : les deux
    //  montrent les mêmes bêtes et les mêmes objets, donc ils doivent
    //  les chercher au même endroit. Deux décors séparés finissent par
    //  ne plus pointer pareil — c'est ce qui est arrivé aux sprites
    //  entre le message posté et le panneau.
    decor: {
      depot: DEPOT,
      vignettes: await carteDesVignettes(),
      //  LES IMAGES DES FOSSILES ET DE LEURS MORCEAUX, qui ne sont pas
      //  dans la carte des vignettes. Sans elles, un morceau trouvé
      //  restait une carte sans image (22 décembre).
      fossiles: (await listeDesFossiles()).fossiles,
    },
    //  LES NOMS DU SUJET ENTIER, depuis la 0104. Même défaut que le
    //  récapitulatif, et même source : sans ça, page 25, les joueurs
    //  des pages précédentes disparaissent du bilan.
    pseudosDuSujet: async (id) => (await sujetUneFois(id))?.pseudos ?? [],
    //  L'ÉQUIPE, POUR LES JAUGES DE L'ÉCRAN DE FIN DE COMBAT. Le même
    //  appel que les pseudos : `mon_sujet` rend les deux, et on ne le
    //  fait qu'une fois.
    moi: pseudoDuCompte(),
    monAvatar: avatarDuCompte(),
    equipeDuSujet: async (id) => (await sujetUneFois(id))?.equipe ?? null,
  });

  //  TON SAC ET TES AUTRES SUJETS (23 décembre) : sous le bilan, pour le
  //  joueur lui-même, ce que ses autres sujets ouverts engagent des
  //  objets utilisés ici. Par le laissez-passer, comme le carnet.
  const sujetId = sujetDeLAdresse(location.pathname);
  const compte = identifiantDuCompte();
  if (sujetId !== null && compte !== null) {
    await poserLesEngagements({
      doc: document,
      sujetId,
      lire: () => avecLeLaissez(config, "engagements_de_la_session", { forumUserId: compte }),
      nomsDObjets: (ids) => new RegistreDistant(config).nomsDObjets(ids),
    });
  }
}

/** Le récapitulatif latéral : « le bilan du sujet qui nous suit, en
 *  petit récap à droite ou à gauche, en vertical, pour savoir où on en
 *  est, en tout temps ».
 *
 *  MÊME PORTE QUE LA BARRE ET QUE LE MODULE DE BILAN : une zone
 *  sauvage, et un sujet. Ailleurs il n'y a ni équipe engagée ni
 *  registre, donc rien à récapituler.
 *
 *  ── COMMENT IL SAIT QUELLE COLONNE EST LA MIENNE ───────────────────
 *
 *  Par le PSEUDO, lu dans `_userdata`, comparé à celui que le module
 *  de bilan tire de la page. Ce n'est pas un raccourci : « le pseudo
 *  vient de la page, pas de la base » est déjà la règle du bilan
 *  depuis le 2 octobre, et les colonnes sont nommées ainsi.
 *
 *  L'AUTRE CHEMIN AURAIT ÉTÉ `joueur_du_compte`, donc une requête de
 *  plus et une SECONDE façon de dire qui je suis — exactement ce que
 *  `0051` a refusé pour la barre. */
//  ── RÉVEILLER LA RELÈVE APRÈS UNE ACTION ────────────────────────────
//
//  « Toutes les cinq minutes, c'est trop long. » Dès qu'on revient sur
//  un sujet dont le dernier message est une action, on sonne la
//  fonction et on guette sa réponse — deux à quatre secondes au lieu
//  de cinq minutes. Le cron reste derrière, pour qui a fermé l'onglet.
async function reveiller(): Promise<void> {
  if (sujetDeLAdresse(location.pathname) === null) return;
  const config = await configSupabase();
  if (config === null) return;
  await reveillerLaReleve({ doc: document, acces: config });
}

/*  LE FORUM DES PRÉSENTATIONS. Voir le commentaire de
    `poserLeFormulaireDeFiche`. */
const FORUM_DES_PRESENTATIONS = 7;
/** Le forum des pré-liens, `/f6-pre-liens`. */
const FORUM_DES_PRE_LIENS = 6;

/** Le formulaire de la fiche, sur la page de réponse des
 *  Présentations.
 *
 *  ── POURQUOI UN NUMÉRO DE FORUM EN DUR ────────────────────────────
 *
 *  `7`, relevé dans l'adresse qu'elle a donnée :
 *  `/f7-presentations`. Il n'y a pas de fichier de données qui nomme
 *  les forums de service — `forums.json` ne porte que les forums de RP
 *  hors carte — et en créer un pour une valeur serait un fichier de
 *  plus à tenir d'accord. Si le forum change de numéro, c'est ici, en
 *  une ligne.
 *
 *  ── ET POURQUOI ON NE REGARDE PAS LE MODE ─────────────────────────
 *
 *  `mode=newtopic` ou `mode=editpost`, le formulaire se pose pareil :
 *  c'est le CONTENU de l'éditeur qui décide ce qu'il fait, pas
 *  l'adresse. Une fiche qu'il reconnaît, il la relit ; un message
 *  qu'il ne reconnaît pas, il n'y touche pas. Distinguer les deux
 *  modes ajouterait une règle sans rien protéger de plus — et
 *  laisserait dehors le cas où quelqu'un rouvre son brouillon par un
 *  chemin qu'on n'avait pas prévu.
 */
function poserLeFormulaireDeFiche(): void {
  if (RACINE === null) return;
  const brouillon = BrouillonForumactif.surLaPage(document);
  if (brouillon === null) return;
  //  ── DEUX FAÇONS DE SAVOIR QU'ON EST SUR UNE FICHE ───────────────
  //
  //  PAR LE FORUM, quand la page le dit : c'est le cas à la création
  //  d'un sujet, `/post?f=7&mode=newtopic`.
  //
  //  PAR LE MESSAGE, quand elle ne le dit pas — et elle ne le dit pas
  //  sur les deux pages qui comptent le plus. « Quand je fais
  //  prévisualiser, ou si je publie et que je modifie, ça doit rester
  //  le formulaire » : l'édition s'ouvre sur `?p=…&mode=editpost`,
  //  sans `f=`, et la prévisualisation re-poste sur `/post` tout
  //  court. Le fil d'Ariane ne sauve pas toujours la mise, puisqu'il
  //  n'y en a pas sur `/post`.
  //
  //  `estUneFicheEntiere` EXIGE QUE LA FICHE OUVRE LE MESSAGE, et pas
  //  seulement qu'elle y figure : sinon une réponse qui CITE une
  //  présentation se ferait remplacer par une fiche à la première
  //  frappe.
  const surLeForum =
    forumDuPost(globalThis.location?.search ?? "", document) === FORUM_DES_PRESENTATIONS;
  if (!surLeForum && !estUneFicheEntiere(brouillon.lire())) return;
  poserLaFiche({
    doc: document,
    brouillon,
    starters: async () => {
      //  `RACINE` FINIT DÉJÀ PAR `data/` — c'est ce que
      //  `racineDesDonnees` rend, et tous les autres appels de ce
      //  fichier l'écrivent ainsi. Un `data/` de plus donnait
      //  `…/data/data/starters.json`, un 404, et un menu vide dont
      //  personne n'aurait su dire pourquoi.
      const r = await fetch(`${RACINE}starters.json`, { credentials: "omit" });
      if (!r.ok) throw new Error(String(r.status));
      return lireLesStarters(await r.json());
    },
    bottin: async () => {
      const config = await configSupabase();
      if (config === null || RACINE === null) throw new Error("BASE_ABSENTE");
      return await lireLeBottin({
        fichier: fichiersDe(RACINE),
        base: (fonction) => appeler(config, fonction, {}),
      });
    },
  });
}

/** Le formulaire du pré-lien, sur la page de réponse de `/f6`.
 *
 *  LES DEUX MÊMES FAÇONS DE SAVOIR QU'ON Y EST que pour la fiche de
 *  présentation, et pour la même raison : à la création d'un sujet
 *  l'adresse porte `f=6`, mais à l'édition et à la prévisualisation
 *  elle ne porte rien. C'est alors le message qui le dit.
 *
 *  `ressembleAUnPreLien` SUFFIT ICI, là où la fiche exige d'ouvrir le
 *  message : un pré-lien n'est pas cité en réponse comme une
 *  présentation l'est — et s'il l'était, le formulaire s'arrêterait
 *  de lui-même à la première retouche détectée. */
function poserLeFormulaireDePreLien(): void {
  const brouillon = BrouillonForumactif.surLaPage(document);
  if (brouillon === null) return;
  const surLeForum =
    forumDuPost(globalThis.location?.search ?? "", document) === FORUM_DES_PRE_LIENS;
  if (!surLeForum && !ressembleAUnPreLien(brouillon.lire())) return;
  poserLePreLien({ doc: document, brouillon });
}

async function poserLeRecapitulatif(): Promise<void> {
  if (RACINE === null) return;

  const sujet = sujetDeLAdresse(location.pathname);
  if (sujet === null) return;

  const catalogue = new CatalogueDistant(RACINE);
  const zone = zoneDe(forumDeLaPage(document), await catalogue.zones());
  const config = await configSupabase();
  if (config === null) return;
  if (zone === null && !await onSeBatIci(forumDeLaPage(document), config)) return;

  const registre = new RegistreDistant(config);
  const moi = pseudoDuCompte();

  //  ── LA CARTE DES VIGNETTES D'OBJET ──────────────────────────────
  //
  //  « Je voudrais afficher les sprites […] de ce que j'ai dans mon
  //  sac. » Les images d'objets ne sont pas chez nous : elles vivent
  //  chez PokeAPI, à un commit épinglé, et toutes n'y sont pas. Il
  //  faut donc savoir OÙ et LESQUELLES, et c'est ce petit fichier-là
  //  qui le dit — un kilo-octet, tiré de la couverture de 615 Ko que
  //  cette page ne charge pas.
  //
  //  UN ÉCHEC NE COÛTE QUE LES IMAGES : le sac s'écrit sans elles,
  //  comme avant le 3 décembre, et le reste du panneau ne s'en
  //  aperçoit pas.
  const vignettes = await carteDesVignettes();

  suivreLeRecap({
    doc: document,
    //  ── `DEPOT` ET PAS `RACINE` ────────────────────────────────────
    //
    //  « Dans "où j'en suis", les sprites des pokémons ne s'affichent
    //  pas. » — 3 décembre, et c'était ce mot-là.
    //
    //  `RACINE` est la racine des DONNÉES —
    //  « …/wild-mystery/data/ » — et le récapitulatif y collait
    //  « assets/sprites-figes/… ». Mesuré sur t1020 : les deux
    //  sprites de l'équipe demandaient
    //  « …/wild-mystery/data/assets/sprites-figes/forum/324.png », qui
    //  n'existe pas, pendant que le message du Maître du Jeu juste
    //  au-dessus servait le bon — « …/wild-mystery/assets/… ».
    //
    //  `DEPOT` est la racine du DÉPÔT, et c'est ce que tous les autres
    //  appels passent déjà. Celui-ci était le seul à passer l'autre.
    decor: { depot: DEPOT, vignettes },
    lire: async () => {
      const [sien, lignesBrutes] = await Promise.all([
        monSujet(sujet, config),
        //  UN REGISTRE ILLISIBLE N'EMPÊCHE PAS L'ÉQUIPE DE S'AFFICHER :
        //  les deux moitiés du récapitulatif sont indépendantes, et la
        //  moitié qui marche vaut mieux que rien.
        registre.lignesDuSujet(sujet).catch(() => []),
      ]);

      //  ── LE PANNEAU EST POUR QUI JOUE DANS CE SUJET ───────────────
      //
      //  « Le "où j'en suis" doit s'afficher seulement pour la
      //  personne qui a ouvert ou qui a participé au sujet. » —
      //  3 décembre. Il se posait partout, pour toute personne
      //  connectée : une lectrice qui passe voyait son équipe et son
      //  sac au bord d'un RP où elle n'a rien à faire.
      //
      //  TROIS SIGNAUX, ET LE « OU » EST ICI. Avoir écrit sur la page
      //  qu'on lit ; avoir un combat ouvert ou qui vient de finir
      //  dans ce sujet ; avoir une ligne de registre à son nom. Les
      //  deux derniers viennent de la base et rattrapent la limite du
      //  premier — sur la page 3 d'un sujet, un joueur qui n'a écrit
      //  que sur la page 1 n'est pas dans la liste des auteurs.
      const aEcritIci = compteADansLesAuteurs(
        adressesDesAuteurs(document),
        identifiantDuCompte(),
      );
      const enJeuIci = sien !== null && (sien.combat !== null || sien.fini !== null);

      const lignes = lignesDepuis(lignesBrutes);
      if (lignes.length === 0 || moi === null) {
        return aEcritIci || enJeuIci ? { sujet: sien, mien: null } : null;
      }

      const tout = cumuler([...parJoueur(lignes).values()].flat());
      const quoi = aNommer(tout);
      const especes = new Map<number, string>();
      for (const id of quoi.especes) {
        const nom = await catalogue.nomEspece(id);
        if (nom !== null) especes.set(id, nom);
      }
      const objets = await registre.nomsDObjets(quoi.objets).catch(() => new Map());

      //  ── ET LES POKÉMON SE NOMMENT, DEPUIS LA 0100 ────────────
      //
      //  Le commentaire d'ici disait : « `xpParPokemon` est indexée
      //  par IDENTIFIANT, et `mon_sujet` ne rend pas les identifiants
      //  de l'équipe […] `ligneEnAttente` écrit donc "ton Pokémon
      //  +48", ce qui est vrai et lisible. »
      //
      //  Ce n'était pas lisible. « Expérience : "ton Pokémon +129xp" ?
      //  Et si j'ai envoyé plusieurs pokémons ? » — 3 décembre.
      //
      //  `mon_sujet` rend maintenant l'identifiant de chaque membre,
      //  et la carte se remplit ici. UNE ÉQUIPE ABSENTE LA LAISSE
      //  VIDE, et le récapitulatif retombe sur « ton Pokémon » :
      //  c'est le cas d'une base pas encore migrée, et c'est celui
      //  d'un carnet non relié.
      const pokemon = new Map<string, { nom: string; especeId: number }>();
      for (const m of sien?.equipe ?? []) {
        if (m.pokemonId === undefined) continue;
        pokemon.set(m.pokemonId, { nom: nomDuMembre(m), especeId: m.especeId });
      }

      //  ── LE SUJET ENTIER, PAS LA PAGE ────────────────────────
      //
      //  « "où j'en suis" ne lit que la page, pas le sujet entier. »
      //  — 4 décembre, sur /t1020p25. Le second argument lit les
      //  pseudos dans les `post--` de la page ; le troisième, dans
      //  les noms que `mon_sujet` rend depuis la 0104. La page
      //  gagne quand elle sait, le sujet rattrape quand elle ignore.
      const colonnes = colonnesDuBilan(
        lignes,
        pseudoParJoueur(
          lignes,
          lecteurDePseudos(document),
          repertoireDesJoueurs(sien?.pseudos),
        ),
        { especes, objets, pokemon },
      );
      const mienne = colonnes.find((c) => c.ligne.pseudo === moi) ?? null;
      //  LE TROISIÈME SIGNAL : une ligne de registre à son nom dans ce
      //  sujet. C'est le plus fort des trois — elle a agi ici — et
      //  c'est le seul qui survit au changement de page.
      if (!aEcritIci && !enJeuIci && mienne === null) return null;
      return { sujet: sien, mien: mienne?.ligne ?? null };
    },
  });
}

/** Le bandeau d'une zone, maquettes `301:13` et `301:26`, et la page
 *  d'un sujet, maquette `305:24`.
 *
 *  **LA PORTE D'ENTRÉE EST LA PAGE ELLE-MÊME**, et pas l'adresse : on
 *  ne demande `zones.json` que si la page porte une liste de sujets ou
 *  des messages — les pages de forum et de sujet, et nulle part
 *  ailleurs. Sur les centaines d'autres pages, c'est une requête de
 *  moins.
 *
 *  ── « ACTIF QUE DANS LES ZONES SAUVAGES », 28 OCTOBRE ──────────────
 *
 *  C'est `zoneDe` qui tranche, et il n'a qu'une source : les dix-sept
 *  entrées de `zones.json`, toutes sous « Zones Palier 1, 2 et 3 ». Une
 *  ville, une arène, un colosseum, la notice, le flood n'y sont pas, et
 *  n'ont donc pas de bandeau — ni leur liste de sujets, ni leurs
 *  sujets. La règle est la même pour la barre d'actions et le module de
 *  bilan, et c'est la même ligne de données qui la porte.
 *
 *  Sur un sujet, le forum ne vient pas d'un attribut du gabarit mais du
 *  fil d'Ariane, que `forumDeLaPage` sait déjà lire : le dernier
 *  maillon en `/fN-` est le forum du sujet. */
async function poserLaZone(): Promise<void> {
  if (RACINE === null) return;
  const surUnSujet = document.querySelector("ul.topics") === null;
  if (surUnSujet && document.querySelector(".post .postbody") === null) return;
  const catalogue = new CatalogueDistant(RACINE);
  const zone = zoneDe(forumDeLaPage(document), await catalogue.zones());
  if (zone === null) return;
  if (!poserLeBandeauDeZone({ doc: document, zone, surUnSujet })) return;
  //  ET LE FIL D'ARIANE LE REJOINT. La publicité de Forumactif s'est
  //  glissée entre les deux : le rapprocher par une marge ne marche
  //  pas, il faut le monter dedans.
  monterLeFilDAriane(document);
  //  ET LA FLÈCHE DE RETOUR, APRÈS LUI : elle lit le fil pour savoir
  //  où remonter, donc elle a besoin qu'il soit en place.
  poserLeRetour(document);
}

/** La carte des territoires, sur l'index seulement.
 *
 *  ── L'ORDRE EST LA MOITIÉ DU TRAVAIL ────────────────────────────────
 *
 *  1. `carte.json` arrive, la carte se dessine avec les comptages que
 *     LA PAGE porte déjà — les huit villes sont des lignes de l'index,
 *     leurs chiffres et leur dernier message sont sous nos yeux. Zéro
 *     requête de plus, et la carte est utilisable tout de suite.
 *  2. Puis les trois pages de palier partent en parallèle, et les
 *     dix-sept zones se remplissent dedans. Trois requêtes, pas
 *     dix-sept : les zones sont des sous-forums, et la page du parent
 *     les liste toutes avec leurs chiffres.
 *
 *  Si les trois tombent, la carte garde les villes, les noms, les
 *  descriptions et les liens. On perd des chiffres, pas la carte.
 *
 *  LES COMPTAGES SE RELÈVENT AVANT QUE LA CARTE SE POSE : elle
 *  s'insère au-dessus de la première catégorie, et lire après coup
 *  marcherait aussi — mais l'ordre inverse se casserait le jour où on
 *  décide de REMPLACER la catégorie au lieu de la précéder. */
/** La planche des fossiles du sujet t99, et le formulaire de sa page
 *  de réponse.
 *
 *  DEUX MOMENTS, UN SEUL FICHIER À LIRE. Sur le sujet, la planche a
 *  besoin du sac ; sur la page de réponse, elle n'a besoin que de la
 *  liste. On ne demande donc le sac que là où il sert — une page de
 *  réponse ne doit pas coûter un appel à la base pour rien.
 *
 *  ET ON NE VA CHERCHER LA LISTE QUE SUR CES DEUX PAGES-LÀ : partout
 *  ailleurs sur le forum, cette fonction sort avant la moindre
 *  requête. */
/** Appelle `quoiFaire` avec l'éditeur SCEditor, en l'attendant.
 *
 *  SCEDITOR SE MONTE APRÈS NOUS, et il n'annonce rien. Le chercher une
 *  fois ne suffit donc pas : on regarde, puis on écoute les
 *  changements du document jusqu'à ce qu'il paraisse.
 *
 *  LA LIMITE EST COURTE ET ELLE EXISTE. Un observateur qui tourne pour
 *  toujours sur une page sans éditeur est une fuite ; et si l'éditeur
 *  n'est pas là au bout de dix secondes, il ne viendra plus. */
function ecrireDansLEditeur(
  doc: Document,
  quoiFaire: (editeur: unknown) => void,
): Promise<void> {
  const tout_de_suite = editeurDeLaPage(doc);
  if (tout_de_suite !== null) {
    quoiFaire(tout_de_suite);
    return Promise.resolve();
  }
  return new Promise((fini) => {
    const obs = new MutationObserver(() => {
      const ed = editeurDeLaPage(doc);
      if (ed === null) return;
      obs.disconnect();
      globalThis.clearTimeout(minuteur);
      quoiFaire(ed);
      fini();
    });
    obs.observe(doc.documentElement, { childList: true, subtree: true });
    const minuteur = globalThis.setTimeout(() => {
      obs.disconnect();
      fini();
    }, 10000);
  });
}

async function poserLesFossiles(): Promise<void> {
  if (RACINE === null) return;
  const surLeSujet = document.querySelector(CIBLE_DES_FOSSILES) !== null;
  const p = new URLSearchParams(location.search);
  const surLaReponse = p.get("mode") === "reply" &&
    p.get("t") === String(SUJET_FOSSILES);
  if (!surLeSujet && !surLaReponse) return;

  const lus = lireLesFossiles(
    await fetch(`${RACINE}fossiles.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  );

  if (surLaReponse) {
    //  ── ON ÉCRIT DANS SCEDITOR, PAS DANS LE TEXTAREA ──────────────
    //
    //  « Quand je clique sur "Ramener ce fossile à la vie", ça ouvre
    //  la page de réponse mais elle ne contient rien. » — 8 décembre.
    //
    //  Ce code écrivait dans `#text_editor_textarea`. Sur la page de
    //  réponse de Forumactif, SCEditor HABILLE ce textarea et le
    //  cache : lui poser une valeur ne se voit nulle part. L'éditeur
    //  tient son propre contenu, et c'est à lui qu'il faut parler.
    //
    //  POURQUOI ÇA MARCHAIT PARFOIS, ET SURTOUT EN ESSAI : si notre
    //  script passe AVANT que SCEditor se monte, l'éditeur lit le
    //  textarea à son montage et reprend le texte. Mais on attend
    //  `fetch(fossiles.json)` avant d'écrire, donc en vrai on passe
    //  toujours après. Une course qu'on perdait toujours.
    //
    //  `ecrire` NE REMET PAS LE BROUILLON À ZÉRO : il relit ce que
    //  l'éditeur contient et ajoute à la suite. Même règle qu'avant,
    //  au bon endroit cette fois.
    await ecrireDansLEditeur(
      document,
      (zone) => remplirLaReponse(document, lus, (texte) => ecrire(zone, texte)),
    );
    if (!surLeSujet) return;
  }

  //  LE SAC VIENT DE `mon_sujet`, la même porte que le récapitulatif
  //  du sujet : rien de nouveau à ouvrir, et un visiteur déconnecté
  //  reçoit `null` — la planche se pose quand même, toute grise.
  const config = await configSupabase();
  const sien = config === null
    ? null
    : await monSujet(SUJET_FOSSILES, config).catch(() => null);
  //  PLUS DE CARTE DE VIGNETTES À CHARGER ICI : la planche ne demande
  //  plus rien à PokéAPI, donc une requête de moins sur t99.
  //  TOUT VIENT DU DÉPÔT depuis le 7 décembre : `entier.png` est la
  //  superposition des trois morceaux de Callista, et `1.png` à
  //  `3.png` les morceaux eux-mêmes. Même base que les médailles du
  //  carnet. Voir `DecorDesFossiles` pour les deux raisons.
  const decor = {
    adresseDeFossile: (clef: string, quoi: "entier" | 1 | 2 | 3) =>
      `${DEPOT}img/fossiles/${clef}/${quoi}.png`,
  };
  poserLaPlanche(document, lus, sien?.sac ?? null, decor);
  //  LES DEMANDES DÉJÀ POSTÉES, DESSINÉES — « ça génère une réponse
  //  avec un joli code (…) le maître du jeu passe derrière », 8
  //  décembre. Le marqueur devient une carte : le fossile, ce qu'on en
  //  sort, et l'espèce attendue.
  dessinerLesDemandes(document, lus, decor);
}

/*  ── LA PENSION ───────────────────────────────────────────────────

    « Il faudrait pouvoir mettre les pokémons que l'on veut en pension,
    que ça vienne de l'équipe ou des boîtes. […] Du coup, pas de
    formulaire. Et quand on a mis un pokémon en pension, avoir un
    bouton pour le faire sortir. » — 14 décembre.

    ── LE TABLEAU EXISTAIT, ET PERSONNE NE L'APPELAIT ────────────────

    `module-pension.ts` est écrit depuis le 4 décembre, il a son
    harnais, et `poserLeTableau` n'était monté QUE par
    `js/harnais-sommaire.ts` — c'est-à-dire par le banc d'essai. Le
    paquet du forum ne contenait pas une seule fois le mot « pension ».
    Le nœud `[data-wm-pension]` de t1028 était donc vide, non pas faute
    de pensionnaires, mais faute d'être rempli.

    C'est le défaut de la fouille du 3 décembre, par le même bout :
    « elle fonctionnait, elle ne disait rien ».

    ── LE SUJET VIENT DE L'ADRESSE, PAS D'UNE CONSTANTE ──────────────

    N'importe quel personnage peut ouvrir sa propre pension, dans son
    propre sujet (0065). Coder 1028 ici ferait marcher celle d'Aulne et
    aucune autre.  */
async function poserLaPension(): Promise<void> {
  const surLeSujet = document.querySelector(CIBLE_DE_LA_PENSION) !== null ||
    document.querySelector(CIBLE_CONFIER) !== null ||
    document.querySelector(CIBLE_REPRENDRE) !== null;
  const p = new URLSearchParams(location.search);
  const surLaReponse = p.get("mode") === "reply" && p.get("t") !== null;
  if (!surLeSujet && !surLaReponse) return;

  //  ── LA PAGE DE RÉPONSE : ON ÉCRIT, ET ON PART ───────────────────
  //
  //  Le fragment devient le texte du message. `ecrireDansLEditeur`
  //  attend SCEditor, qui se monte après nous — c'est la leçon du
  //  8 décembre, et on ne la réapprend pas.
  if (surLaReponse) {
    const confies = lireLesConfies(location.hash);
    const repris = lireLeReprendre(location.hash);
    const eclore = lireLEclosion(location.hash);
    if (confies.length === 0 && repris === null && eclore === null) return;

    /*  ── LE DÉPÔT RELIT `ma_pension`, LA REPRISE NON ────────────────

        Le fragment ne porte que des identifiants, et c'est voulu :
        y écrire le nom, le niveau et l'espèce en ferait une seconde
        vérité, recopiée dans une adresse, qui serait fausse dès qu'un
        Pokémon monte d'un niveau entre le clic et l'envoi.

        DONC ON RELIT. Le sujet est dans `?t=`, le Pokémon est encore
        dans `aConfier` — il n'est pas déposé tant que le message n'est
        pas posté —, et `especes.json` donne les noms. Un aller-retour
        de plus sur une page qu'on vient d'ouvrir à dessein.

        LA REPRISE LIT MAINTENANT AUSSI (18 décembre). Son message
        portait « Lien vers la carte dresseur : réponse ici. », une
        phrase sans objet au-dessus du marqueur ; il dit désormais
        « Je souhaite reprendre Lilia. », et ce nom-là vient de la même
        lecture. Ce n'est plus payer pour rien.  */
    /*  ── LES DEUX, SI LE FRAGMENT PORTE LES DEUX (22 décembre) ────

        « est-ce que tu peux faire en sorte qu'en un seul message je
        puisse reprendre un pokémon et en déposer un autre si je
        veux ? »

        C'était un `if/else` : le dépôt OU la reprise, parce qu'un
        fragment ne portait qu'une clé. Il peut en porter deux, donc on
        écrit les deux morceaux et on les colle.

        RIEN À ÉCRIRE PLUTÔT QU'UN MESSAGE FAUX : si une lecture
        échoue, mieux vaut un éditeur vide — la joueuse voit qu'il
        manque quelque chose — qu'un marqueur sans sa phrase, posté
        dans le sujet du gérant. Ça vaut pour CHAQUE morceau demandé :
        un dépôt illisible ne part pas avec une reprise lisible, sinon
        le message demanderait moins que ce qu'elle a coché, sans le
        dire.  */
    const morceaux: string[] = [];
    if (repris !== null) {
      const dit = await texteDeLaReprise(p.get("t"), repris);
      if (dit === "") return;
      morceaux.push(dit);
    }
    if (confies.length > 0) {
      const dit = await texteDesDepots(p.get("t"), confies);
      if (dit === "") return;
      morceaux.push(dit);
    }
    //  L'ÉCLOSION EN DERNIER, comme la relève la traite.
    if (eclore !== null) {
      const dit = await texteDeLEclosion(eclore);
      if (dit === "") return;
      morceaux.push(dit);
    }
    if (morceaux.length === 0) return;
    //  LA REPRISE D'ABORD, comme la relève les traite : elle libère la
    //  place que le dépôt vient prendre.
    const texte = morceaux.join("\n\n");

    //  LE FRAGMENT PART TOUT DE SUITE : rechargée, la page le rejouerait
    //  et doublerait le texte.
    history.replaceState(null, "", location.pathname + location.search);
    await ecrireDansLEditeur(document, (zone) => {
      ecrire(zone, texte);
    });
    return;
  }

  const sujet = sujetDeLAdresse(location.pathname);
  if (sujet === null) return;
  const config = await configSupabase();
  if (config === null) return;

  //  LES DEUX LECTURES ENSEMBLE : le tableau est public, la planche
  //  est la mienne. Les enchaîner ferait attendre la page deux fois.
  const [liste, mien] = await Promise.all([
    //  LE TABLEAU EST PUBLIC : `pensionnaires_du_sujet` (0106) est
    //  ouverte à tous parce que le sujet l'est, et elle ne rend rien
    //  qu'on n'écrirait pas dans le message à la main.
    appeler(config, "pensionnaires_du_sujet", { sujetId: sujet }).catch(() => null),
    //  LA PLANCHE EST LA MIENNE : elle passe par le laissez-passer,
    //  comme le récapitulatif du sujet.
    avecLeLaissez(config, "ma_pension", { sujetId: sujet }).catch(() => null),
  ]);
  const oeufs = lireMesOeufs(
    mien === null || mien === undefined
      ? null
      : await avecLeLaissez(config, "mes_oeufs", {}).catch(() => null),
  );

  const ma = lireMaPension(mien);
  const rythme = {
    joursParNiveau: ma.joursParNiveau ?? 10,
    plafond: ma.plafond ?? 10,
  };
  /*  LES SPRITES VIENNENT DU DÉPÔT, en style « forum », comme ceux
      des messages du Maître du Jeu. Pas de carte de couverture à
      charger ici : elle pèse plus de cent kilo-octets, et cette page
      en montre au plus une vingtaine.

      SANS RACINE, PAS D'IMAGE — et la planche tient debout sans,
      exactement comme la fiche de combat le fait depuis le
      3 décembre.  */
  const decor = {
    spriteDEspece: (especeId: number) =>
      DEPOT === null || !Number.isInteger(especeId) || especeId <= 0
        ? null
        : `${DEPOT}assets/sprites-figes/forum/${especeId}.png`,
    adresseDeReponse: `/post?t=${sujet}&mode=reply`,
  };

  /*  LE TABLEAU PORTE LES BOUTONS DE REPRISE depuis le 18 décembre,
      donc il a besoin de `ma` — qui est lu plus haut. Sans laissez-
      passer, `ma.sejours` est vide et la table de reprises l'est
      aussi : la liste reste publique et sans bouton.  */
  poserLeTableau(
    document,
    liste === null ? null : pensionnairesDepuis(liste),
    rythme,
    decor,
    reprisesDuLecteur(ma, decor),
  );
  //  CONNECTÉ OU NON : `ma_pension` rend des listes vides sans
  //  laissez-passer, et c'est indistinguable d'un joueur sans pokémon.
  //  On le sait par la lecture elle-même, pas par les listes.
  const connecte = mien !== null;
  /*  LE NOM DE L'ESPÈCE vient de `data/especes.json`, le même fichier
      que le carnet. Il n'est chargé QUE si la planche a quelque chose
      à nommer : sur un sujet de pension sans personne, c'est une
      requête de moins.  */
  //  ── L'ENCART DES MESSAGES DE DÉPÔT ───────────────────────────────
  //
  //  Il se dessine pour TOUT LE MONDE, connecté ou non : le marqueur
  //  porte l'espèce, donc aucun droit n'est en jeu. D'où le `||` : on
  //  charge aussi les noms d'espèces quand il y a un dépôt à habiller,
  //  même si la planche, elle, n'a rien à montrer à ce visiteur.
  const unDepotAHabiller = document.querySelector(".postbody .content .wm-marqueur") !== null &&
    [...document.querySelectorAll(".postbody .content .wm-marqueur")]
      .some((m) => (m.textContent ?? "").includes("[[WM-PENSION:"));

  let noms = new Map<number, string>();
  if (
    RACINE !== null &&
    (ma.aConfier.length > 0 || ma.sejours.length > 0 || unDepotAHabiller ||
      oeufs.oeufs.some((o) => o.origine === "elevage"))
  ) {
    const lu = await fetch(`${RACINE}especes.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    //  LA LECTURE VIT DANS `pension-planche.ts`, et elle y est mesurée
    //  contre le VRAI fichier. Écrite ici, elle attendait un tableau de
    //  paires quand `especes.json` porte un objet — et la planche a
    //  affiché « Pokémon niv. 20 » sur le forum pendant que tout
    //  passait au vert.
    noms = nomsDEspeces(lu);
  }
  const nomDEspece = (especeId: number): string | null => noms.get(especeId) ?? null;

  poserLaPlancheDeDepot(document, ma, decor, nomDEspece, connecte);
  poserLaReprise(document, ma, connecte);
  poserLesOeufsALaPension(
    document,
    oeufs,
    await nomsPourLesOeufs(oeufs, nomDEspece),
    decor,
    connecte,
  );

  //  APRÈS LA PLANCHE, et l'ordre ne compte pas : les deux écrivent
  //  dans des endroits différents du sujet. Posé là parce que c'est
  //  ici qu'on a les noms d'espèces et le composeur de sprites — les
  //  relire ailleurs ferait deux chargements du même fichier.
  const dependances = {
    doc: document,
    nomDEspece,
    spriteDe: (especeId: number) => decor.spriteDEspece(especeId),
  };
  dessinerLesDepots(dependances);
  dessinerLesReprises(dependances);
}

/** LE RÉPERTOIRE DES PRÉ-LIENS (t28) : le premier message porte le
 *  numéro du forum à lire. Ailleurs, rien n'est demandé. */
async function poserLesPreLiens(): Promise<void> {
  const forumId = forumDuRepertoire(document);
  if (forumId === null) return;
  const donnees = (nom: string): Promise<unknown> =>
    fetch(`${RACINE}${nom}.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  const page = async (adresse: string): Promise<string> => {
    const r = await fetch(adresse, { credentials: "same-origin" });
    if (!r.ok) throw new Error(`${adresse} : ${r.status}`);
    return await r.text();
  };
  //  SAFARI EN NAVIGATION PRIVÉE jette rien qu'à nommer le coffre.
  const coffre = {
    getItem: (c: string) => sessionStorage.getItem(c),
    setItem: (c: string, v: string) => sessionStorage.setItem(c, v),
  };
  //  LE BOTTIN DES RÔLES (0201) dit qui tient quoi ; sans lui, les données.
  const lesRoles = async (): Promise<unknown> => {
    const config = await configSupabase();
    return config === null ? null : await appeler(config, "les_roles", {}).catch(() => null);
  };
  const [membres, champions, arenes, personnages, preLiens, roles] = await Promise.all([
    lireLesPreLiens(forumId, page, memoireDeSession(coffre, Date.now)).catch(() => null),
    donnees("champions"),
    donnees("arenes"),
    donnees("personnages"),
    donnees("pre-liens"),
    lesRoles(),
  ]);
  poserLeRepertoireDesPreLiens({
    doc: document,
    membres,
    staff: avecLesRoles(
      preLiensDuStaff({ champions, arenes, personnages, preLiens }),
      rolesDepuis(roles),
    ),
    photo: (slug) => DEPOT === null ? null : `${DEPOT}img/arenes/${slug}.jpg`,
  });
}

/** L'ARBRE GÉNÉALOGIQUE de chaque fiche de liens publiée (0209). La
 *  lecture est publique, comme la fiche : un invité le voit aussi. */
async function poserLesFamilles(): Promise<void> {
  const fiches = [...document.querySelectorAll<HTMLElement>(".post .wm-fdl")];
  if (fiches.length === 0) return;
  const config = await configSupabase();
  if (config === null) return;
  const lire = (fonction: string, p: Record<string, unknown>) =>
    appeler(config, fonction, p).catch(() => null);
  await Promise.all(fiches.map((f) => {
    const auteur = auteurDeLaFiche(f);
    return auteur === null ? false : poserLaFamille(f, auteur, lire, location.hash, true);
  }));
}

/** LES POSTES D'UN SUJET (t1002 et ceux qui portent `data-wm-role`) :
 *  leur état vient du bottin des rôles (0201). */
async function poserLesPostes(): Promise<void> {
  if (document.querySelector(POSTES_DES_ROLES) === null) return;
  const config = await configSupabase();
  if (config === null) return;
  const [brut, arenes] = await Promise.all([
    appeler(config, "les_roles", {}).catch(() => null),
    fetch(`${RACINE}arenes.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);
  poserLesPostesDesRoles(document, rolesDepuis(brut), arenesDepuis(arenes));
}

/** LE MARCHÉ DES DRESSEURS (0140) : le tableau du premier message, et la
 *  carte de chaque annonce, proposition ou réponse de la page.
 *
 *  Le tableau n'est que sur la première page ; les messages, partout. */
async function poserLeMarche(): Promise<void> {
  const gestes = messagesDuMarche(document);
  const messages = [...new Set(gestes.map((g) => g.id))];
  if (messages.length === 0 && document.querySelector(TABLEAU_DU_MARCHE) === null) return;
  const sujetId = sujetDeLAdresse(location.pathname);
  const config = await configSupabase();
  if (sujetId === null || config === null) return direQueLeMarcheEstFerme(document);

  const moi = identifiantDuCompte();
  const [brut, mien, especes] = await Promise.all([
    appeler(config, "marche_du_sujet", { sujetId, messages }).catch(() => null),
    moi === null
      ? null
      : avecLeLaissez(config, "mon_marche", { forumUserId: moi }).catch(() => null),
    fetch(`${RACINE}especes.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);
  const lu = lireLeMarche(brut);
  const dependances = {
    doc: document,
    etat: brut !== null ? lu : {
      annonces: [],
      messages: new Map(gestes.map((g) => [
        clefDuGeste(g.id, g.rang),
        { etat: INCONNU, reponseDe: null },
      ])),
    },
    mien: lireMonMarche(mien),
    moi,
    brouillon: BrouillonForumactif.surLaPage(document),
    especes: nomsDEspeces(especes),
    spriteDe: (id: number) =>
      DEPOT === null ? null : `${DEPOT}assets/sprites-figes/forum/${id}.png`,
  };
  if (brut === null) direQueLeMarcheEstFerme(document);
  else poserLeTableauDuMarche(dependances);
  dessinerLesTrocs(dependances);
}

/** L'ÉCHANGE MIRACLE (0149) : le guichet du premier message, et la
 *  carte de chaque demande de la page. Rien hors d'un sujet qui en porte. */
async function poserLeMiracle(): Promise<void> {
  const guichet = document.querySelector(GUICHET_DU_MIRACLE) !== null;
  const demandes = [...document.querySelectorAll(".wm-marqueur")]
    .some((m) => (m.textContent ?? "").includes("[[WM-MIRACLE:"));
  if (!guichet && !demandes) return;
  const config = await configSupabase();
  const moi = identifiantDuCompte();
  const [mien, especes] = await Promise.all([
    config === null || moi === null || !guichet
      ? null
      : avecLeLaissez(config, "mon_miracle", { forumUserId: moi }).catch(() => null),
    fetch(`${RACINE}especes.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);
  const dependances = {
    doc: document,
    mien: lireMonMiracle(mien),
    moi,
    brouillon: BrouillonForumactif.surLaPage(document),
    especes: nomsDEspeces(especes),
    spriteDe: (id: number) =>
      DEPOT === null ? null : `${DEPOT}assets/sprites-figes/forum/${id}.png`,
  };
  poserLeGuichetDuMiracle(dependances);
  dessinerLesDemandesDeMiracle(dependances);
}

/** LE REFUGE (0155) : les pensionnaires du mois dans le premier
 *  message, et la carte de chaque demande de la page. Rien hors d'un
 *  sujet qui en porte. */
async function poserLeRefuge(): Promise<void> {
  const guichet = document.querySelector(GUICHET_DU_REFUGE) !== null;
  const demandes = [...document.querySelectorAll(".wm-marqueur")]
    .some((m) => (m.textContent ?? "").includes("[[WM-REFUGE:"));
  if (!guichet && !demandes) return;
  const config = await configSupabase();
  const moi = identifiantDuCompte();
  const [refuge, mien, especes] = await Promise.all([
    config === null ? null : appeler(config, "refuge_du_mois", {}).catch(() => null),
    config === null || moi === null || !guichet
      ? null
      : avecLeLaissez(config, "mon_refuge", { forumUserId: moi }).catch(() => null),
    fetch(`${RACINE}especes.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);
  const dependances = {
    doc: document,
    refuge: lireLeRefuge(refuge),
    mien: lireMonRefuge(mien),
    moi,
    brouillon: BrouillonForumactif.surLaPage(document),
    especes: nomsDEspeces(especes),
    spriteDe: (id: number) =>
      DEPOT === null ? null : `${DEPOT}assets/sprites-figes/forum/${id}.png`,
  };
  poserLeGuichetDuRefuge(dependances);
  dessinerLesDemandesDuRefuge(dependances);
}

/** Les noms dont une carte d'œuf a besoin. `zones.json` n'est lu que
 *  s'il y a un œuf sauvage à nommer. */
async function nomsPourLesOeufs(
  mes: MesOeufs,
  nomDEspece: (especeId: number) => string | null,
): Promise<{ zone: (id: number) => string | null; espece: (id: number) => string | null }> {
  const zones = RACINE !== null && mes.oeufs.some((o) => o.origine === "sauvage")
    ? nomsDeZones(
      await fetch(`${RACINE}zones.json`, { credentials: "omit" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    )
    : new Map<number, string>();
  return { zone: (id) => zones.get(id) ?? null, espece: nomDEspece };
}

/** Le message d'éclosion, relu dans `mes_oeufs` comme la reprise relit
 *  `ma_pension` : le fragment ne porte que l'identifiant. */
async function texteDeLEclosion(oeufId: string): Promise<string> {
  const config = await configSupabase();
  if (config === null) {
    pourquoiRien("la configuration Supabase est introuvable");
    return "";
  }
  const mes = lireMesOeufs(await avecLeLaissez(config, "mes_oeufs", {}).catch(() => null));
  const oeuf = mes.oeufs.find((o) => o.id === oeufId);
  if (oeuf === undefined) {
    pourquoiRien(`l'œuf ${oeufId} n'est pas dans les tiens, ou il est déjà éclos`);
    return "";
  }
  let especes = new Map<number, string>();
  if (RACINE !== null && oeuf.origine === "elevage") {
    especes = nomsDEspeces(
      await fetch(`${RACINE}especes.json`, { credentials: "omit" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  }
  const noms = await nomsPourLesOeufs(mes, (id) => especes.get(id) ?? null);
  return messageDEclosion(oeuf.id, nomDansLaDemande(oeuf, noms));
}

/** Dit pourquoi le message de dépôt n'a pas pu être écrit.
 *
 *  ── UNE SORTIE MUETTE EST UNE PANNE QU'ON NE TROUVE PAS ─────────────
 *
 *  `texteDesDepots` rendait `""` par cinq portes et n'en nommait
 *  aucune. Le 18 décembre, il a fallu mesurer les entrées de
 *  performance du navigateur pour seulement savoir que l'appel était
 *  parti — pour une faute d'un mot.
 *
 *  C'est la troisième fois en deux jours : `staff : LISTE_VIDE` criait
 *  sans qu'on sache quoi, et un sujet sauté ressemblait à un sujet sans
 *  rien de neuf. Un éditeur vide ressemble à un script qui n'a pas
 *  tourné. Chacune de ces trois pannes aurait pris une minute avec une
 *  phrase.
 *
 *  `console.warn` ET PAS UN BLOC À L'ÉCRAN : c'est un cas qui ne doit
 *  pas arriver, pas un message à un joueur. Le préfixe est celui du
 *  reste du script, pour qu'un F12 filtre tout d'un coup. */
function pourquoiRien(raison: string): void {
  console.warn(`wild-mystery : dépôt en pension non écrit — ${raison}`);
}

/** Le texte d'un message de dépôt, nom et sprite compris.
 *
 *  `""` QUAND ON NE PEUT PAS L'ÉCRIRE EN ENTIER. Pas de message à
 *  moitié : un marqueur sans sa phrase serait posté dans le sujet du
 *  gérant et n'y dirait rien de lisible.
 *
 *  LES POKÉMON SONT PRIS DANS L'ORDRE DU FRAGMENT, qui est celui que le
 *  joueur a coché. Les trier par espèce ou par niveau ferait que
 *  « le dépôt 2 a été refusé » ne désignerait pas sa deuxième ligne. */
/** Le message de reprise : la phrase, le nom, puis le marqueur.
 *
 *  ── POURQUOI ELLE RELIT, COMME LE DÉPÔT ─────────────────────────────
 *
 *  Le nom du Pokémon n'est pas dans le fragment — on n'y met qu'un
 *  identifiant, parce qu'un surnom est du texte libre et qu'une adresse
 *  n'est pas l'endroit où le faire voyager. Il faut donc le demander.
 *
 *  SI LA LECTURE ÉCHOUE, ON N'ÉCRIT RIEN et `pourquoiRien` dit
 *  pourquoi : un éditeur qui se remplit à moitié ferait poster une
 *  demande sans nom, et un éditeur vide sans un mot est ce qui a coûté
 *  une heure le 18 au matin. */
async function texteDeLaReprise(
  t: string | null,
  pensionId: string,
): Promise<string> {
  const sujet = t === null ? null : Number.parseInt(t, 10);
  if (sujet === null || !Number.isInteger(sujet)) {
    pourquoiRien(`le sujet de la page est illisible (t=${t})`);
    return "";
  }
  const config = await configSupabase();
  if (config === null) {
    pourquoiRien("la configuration Supabase n'a pas pu être lue");
    return "";
  }
  //  `avecLeLaissez` ET PAS `appeler` : sans laissez-passer,
  //  `ma_pension` rend des listes vides, et on ne trouverait jamais le
  //  séjour. C'est la faute du matin, et elle ne se refait pas ici.
  const mien = await avecLeLaissez(config, "ma_pension", { sujetId: sujet })
    .catch(() => null);
  if (mien === null || mien === undefined) {
    pourquoiRien("le carnet n'est pas connecté, ou la pension n'a pas répondu");
    return "";
  }
  const ma = lireMaPension(mien);
  const s = ma.sejours.find((x) => x.pensionId === pensionId);
  if (s === undefined) {
    pourquoiRien(
      `le séjour ${pensionId} n'est pas dans les ${ma.sejours.length} de ce carnet`,
    );
    return "";
  }

  let noms = new Map<number, string>();
  if (RACINE !== null) {
    const lu = await fetch(`${RACINE}especes.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    noms = nomsDEspeces(lu);
  }
  //  LE SURNOM D'ABORD, L'ESPÈCE SINON — la règle du reste de la
  //  planche. Sans ni l'un ni l'autre, « ton Pokémon » vaut mieux
  //  qu'un identifiant dans une phrase.
  const nom = s.surnom ?? noms.get(s.especeId) ?? "ton Pokémon";
  //  LE SÉJOUR PORTE DÉJÀ DE QUOI DESSINER : espèce, niveau, surnom. Il
  //  n'a pas le sexe — `ma_pension` ne le rend pas pour les séjours —
  //  et on ne l'invente pas : la ligne s'en passe.
  return messageDeReprendre(s.pensionId, nom, {
    especeId: s.especeId,
    niveau: s.niveau,
    surnom: s.surnom,
  });
}

async function texteDesDepots(
  t: string | null,
  ids: readonly string[],
): Promise<string> {
  const sujet = t === null ? null : Number.parseInt(t, 10);
  if (sujet === null || !Number.isInteger(sujet)) {
    pourquoiRien(`le sujet de la page est illisible (t=${t})`);
    return "";
  }
  const config = await configSupabase();
  if (config === null) {
    pourquoiRien("la configuration Supabase n'a pas pu être lue");
    return "";
  }

  /*  ── `avecLeLaissez`, ET SURTOUT PAS `appeler` ───────────────────

      Première version : `appeler(config, "ma_pension", …)`. L'appel
      partait, répondait, et rendait DES LISTES VIDES — c'est écrit
      trois lignes plus bas dans ce fichier, à l'endroit où la planche
      du sujet s'en sert pour savoir si le joueur est connecté :

        « ma_pension rend des listes vides sans laissez-passer, et
          c'est indistinguable d'un joueur sans pokémon. »

      Résultat : les deux identifiants du fragment n'étaient dans
      aucune liste, et l'éditeur restait vide sans un mot. J'avais lu
      ce commentaire en écrivant la fonction juste au-dessus.  */
  const mien = await avecLeLaissez(config, "ma_pension", { sujetId: sujet })
    .catch(() => null);
  if (mien === null || mien === undefined) {
    //  `undefined` VEUT DIRE « PAS DE LAISSEZ-PASSER », et c'est le cas
    //  le plus probable : le carnet n'est pas connecté sur cet
    //  appareil. Ça se dit, parce qu'un éditeur vide ne le dit pas.
    pourquoiRien("le carnet n'est pas connecté, ou la pension n'a pas répondu");
    return "";
  }
  const ma = lireMaPension(mien);

  //  CE QUI EST ENCORE À CONFIER, dans l'ordre du fragment. Un
  //  identifiant qui n'y est plus — déposé depuis un autre onglet,
  //  parti au combat — est sauté : la base le refuserait de toute
  //  façon, et l'écrire dans la phrase annoncerait un dépôt qui
  //  n'aurait pas lieu.
  const aDeposer = ids
    .map((id) => ma.aConfier.find((x) => x.id === id && x.empeche === null))
    .filter((x): x is NonNullable<typeof x> => x !== undefined)
    .map((x) => ({
      id: x.id,
      especeId: x.especeId,
      surnom: x.surnom,
      niveau: x.niveau,
      //  LE SEXE VIENT DE LA 0127, et il voyage dans le marqueur pour
      //  que l'encart le montre chez quelqu'un qui n'a pas le droit de
      //  lire la boîte de l'auteur.
      sexe: x.sexe,
    }));
  if (aDeposer.length === 0) {
    pourquoiRien(
      `aucun des ${ids.length} Pokémon demandés n'est confiable ici ` +
        `(${ma.aConfier.length} confiable(s) dans la réponse)`,
    );
    return "";
  }

  /*  LES NOMS VIENNENT DU MÊME FICHIER QUE LA PLANCHE, et la lecture
      vit dans `pension-planche.ts` où elle est mesurée contre le vrai
      fichier — la leçon du 14 décembre, où une lecture écrite ici
      attendait un tableau de paires et affichait « Pokémon niv. 20 »
      pendant que tout passait au vert.  */
  let noms = new Map<number, string>();
  if (RACINE !== null) {
    const lu = await fetch(`${RACINE}especes.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    noms = nomsDEspeces(lu);
  }

  //  PLUS DE SPRITE ICI depuis le 18 décembre : le message est du
  //  texte, et c'est `module-depot.ts` qui dessine l'encart à
  //  l'affichage. Le sprite se compose là-bas, au moment où on sait
  //  quoi montrer.
  return messageDesDepots(
    aDeposer,
    (x) => x.surnom ?? noms.get(x.especeId) ?? `Pokémon niv. ${x.niveau}`,
  );
}

async function poserLesTerritoires(): Promise<void> {
  if (RACINE === null) return;
  if (!estLIndex(location.pathname)) return;
  const donnees = await fetch(`${RACINE}carte.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  if (donnees === null) return;

  const deLaPage = comptagesDe(document);
  const pose = poserLaCarte(document, donnees, {
    //  « Garder pour le joueur les informations qu'il a sélectionnées » :
    //  dans ce navigateur, comme le thème.
    reglages: {
      lire: () => prefs.reglagesDeCarte(),
      poser: (r) => prefs.poserReglagesDeCarte(r),
    },
    palierDuJoueur: palierDuCompte,
  });
  if (pose === null) return;
  pose.enrichir(deLaPage);

  //  Les trois paliers. Leurs adresses se lisent DANS LA PAGE plutôt
  //  que de s'écrire ici : un identifiant en dur dans le code est un
  //  identifiant qui ment le jour où le forum bouge.
  const paliers = Array.from(document.querySelectorAll<HTMLAnchorElement>("a.forumtitle"))
    .map((a) => a.getAttribute("href") ?? "")
    .filter((h) => /\/f(96|97|98)-/.test(h));
  if (paliers.length === 0) return;
  pose.enrichir(await comptagesDesPaliers(document, paliers));
}

/** Le palier du compte connecté, lu par `carte_dresseur` comme sur son
 *  profil. `null` hors connexion, sans compte de jeu, ou si Supabase ne
 *  répond pas : la carte le dit, et ne grise rien. */
async function palierDuCompte(): Promise<number | null> {
  const forumUserId = identifiantDuCompte();
  if (forumUserId === null) return null;
  const config = await configSupabase();
  if (config === null) return null;
  const brut = await appeler(config, "carte_dresseur", { forumUserId }).catch(() => null);
  const palier = (brut as { palier?: unknown } | null)?.palier;
  return typeof palier === "number" && Number.isInteger(palier) ? palier : null;
}

/** « Qui est en ligne ? », maquette `390:3387`.
 *
 *  Les compteurs et le dernier arrivé sont DANS la page — ModernBB
 *  les écrit en bas de l'index. Seul le groupe du moment demande un
 *  fichier, et c'est pour lui qu'on va sur le réseau.
 *
 *  Le bloc se pose quand même si `groupes.json` ne répond pas : on perd
 *  la carte du groupe, pas les chiffres. */
/** L'avatar d'un membre, lu sur sa page de profil, et retenu.
 *
 *  ── POURQUOI UNE REQUÊTE, ET POURQUOI UNE SEULE ─────────────────────
 *
 *  Forumactif ne sert l'avatar du dernier inscrit nulle part sur
 *  l'index. La seule page qui le porte est son profil.
 *
 *  ON LE RETIENT DANS `localStorage`, par adresse de profil : le
 *  dernier inscrit ne change pas d'un rechargement à l'autre, donc
 *  sans mémoire on referait la même requête à chaque visite de
 *  l'index pour la même image. Avec, on la fait une fois par membre.
 *
 *  LA MÉMOIRE RETIENT AUSSI L'ABSENCE — la chaîne vide — sinon un
 *  membre sans avatar coûterait une requête à chaque page.
 *
 *  Tout échoue en silence et rend `null` : le rond garde son fond, et
 *  un forum lent ou hors ligne ne doit pas faire parler une décoration.
 */
async function avatarDe(urlDuProfil: string): Promise<string | null> {
  const cle = `wm-avatar:${urlDuProfil}`;
  try {
    const retenu = localStorage.getItem(cle);
    if (retenu !== null) return retenu === "" ? null : retenu;
  } catch {
    //  Navigation privée, stockage refusé : on continue sans mémoire.
  }
  try {
    const r = await fetch(urlDuProfil, { credentials: "same-origin" });
    if (!r.ok) return null;
    const page = new DOMParser().parseFromString(await r.text(), "text/html");
    const images = Array.from(page.querySelectorAll("img")).map((i) => ({
      //  Les classes de l'image ET de ses parents : Forumactif met
      //  « avatar » tantôt sur l'une, tantôt sur l'autre.
      classes: `${i.className} ${i.closest("[class]")?.className ?? ""} ` +
        `${i.parentElement?.parentElement?.className ?? ""}`,
      src: i.getAttribute("src") ?? "",
      largeur: Number(i.getAttribute("width") ?? "0") || i.naturalWidth || 0,
    })).filter((i) => i.src !== "");
    const trouve = avatarParmi(images);
    try {
      localStorage.setItem(cle, trouve ?? "");
    } catch { /* pas de mémoire, tant pis */ }
    return trouve;
  } catch {
    return null;
  }
}

/** Les cartes dresseur collées dans les messages de la page.
 *
 *  ELLE NE COÛTE RIEN QUAND IL N'Y A PAS DE CARTE : `poserLesCartes`
 *  sort avant tout chargement si la page n'en porte aucune, et c'est le
 *  cas de presque tout le forum. La configuration Supabase, elle, est
 *  déjà lue par le module de bilan — on ne la relit pas pour rien.
 *
 *  ELLE NE DEMANDE PAS LA CLÉ DU CARNET, et c'est le point : une carte
 *  est lue par les AUTRES. `carte_dresseur()` est publique et étroite
 *  (migration 0020), là où `carnet()` exige le secret du joueur. */
/** Rend les sprites des cartes de combat déjà postées.
 *
 *  SA PROPRE CARTE DE COUVERTURE, ET PAS `decorDesSprites` : celle-là
 *  fige tout, parce qu'une carte de dresseur ne bouge pas. Ici c'est
 *  l'inverse qu'on veut, et le refus de mouvement du lecteur est la
 *  seule chose qui puisse l'empêcher.
 *
 *  `prefers-reduced-motion` N'EST PAS UN CONFORT, c'est une demande.
 *  `Sprites` la prend en charge toute seule dès qu'on la lui passe —
 *  elle fige alors partout, rencontre comprise. */
async function rendreLesSpritesDesCartes(): Promise<void> {
  if (RACINE === null || DEPOT === null) return;
  //  PAS DE CARTE DANS LA PAGE, PAS DE FICHIER DEMANDÉ : ce module
  //  tourne sur tout le forum, et la couverture pèse plus de cent
  //  kilo-octets.
  if (document.querySelector("img.wm-combat__sprite, img.wmf__sprite") === null) return;
  const couverture = await fetch(`${RACINE}sprites-couverture.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  if (couverture === null) return;
  const refuse = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  rendreLesSprites(document, {
    depot: DEPOT,
    sprites: new Sprites(couverture as CarteDeCouverture, refuse),
    style: prefs.styleDeSprite(),
  });
}

/** La Poké Ball devant les Pokémon d'en face que le lecteur a déjà
 *  croisés ou pris. Aucun appel sans carte de combat dans la page. */
async function marquerLeDexDuSujet(): Promise<void> {
  if (!aDesCampsAMarquer(document)) return;
  const dex = await dexDuJoueur({ acces: await configSupabase() });
  if (dex !== null) marquerLesCamps(document, dex);
}

async function poserLeJeuDuProfil(): Promise<void> {
  if (RACINE === null) return;
  //  PAS DE SECTION, PAS D'APPEL : ce module tourne sur toutes les
  //  pages du forum, et une seule sur mille est un profil.
  if (document.querySelector(".wm-profil-page__jeu[data-wm-membre]") === null) return;
  const config = await configSupabase();
  if (config === null) return;
  //  SES SUJETS (0210) : à part de « Son jeu », un membre sans compte de
  //  jeu peut avoir une présentation en attente.
  void poserLesPortes(document, config);
  await poserSonJeu(
    document,
    config,
    RACINE,
    await decorDesSprites(RACINE, DEPOT, prefs.styleDeSprite()),
  );
}

async function poserLaCarteDresseur(): Promise<void> {
  if (RACINE === null) return;
  if (document.querySelector("[data-wm-tcard]") === null) return;
  const config = await configSupabase();
  if (config === null) return;
  //  LE STYLE EST CELUI DU LECTEUR, comme dans le carnet : les trois
  //  jeux de sprites existent et le choix est rangé dans ses
  //  préférences. Un module qui servirait le style par défaut à qui a
  //  choisi l'autre ferait deux carnets dans le même forum.
  await poserLesCartes(
    document,
    config,
    RACINE,
    DEPOT,
    prefs.styleDeSprite(),
    async (chemin) => {
      const r = await fetch(chemin, { credentials: "same-origin" });
      return r.ok ? new DOMParser().parseFromString(await r.text(), "text/html") : null;
    },
  );
}

/** Les équipes dans la colonne de gauche des messages.
 *
 *  ELLE NE COÛTE RIEN HORS D'UN SUJET : pas de bloc `data-wm-equipe`,
 *  pas de configuration lue, pas de `especes.json` demandé.
 *
 *  ELLE NE DEMANDE PAS LA CLÉ DU CARNET, comme la carte dresseur :
 *  `carte_dresseur()` est publique et étroite (migration 0020), là où
 *  `carnet()` exige le secret du joueur. Une équipe est lue par les
 *  AUTRES, c'est tout l'objet de ces six carrés. */
async function poserLesEquipesDesMessages(): Promise<void> {
  if (RACINE === null) return;
  if (document.querySelector("[data-wm-equipe]") === null) return;
  const config = await configSupabase();
  if (config === null) return;
  await poserLesEquipes(
    document,
    config,
    RACINE,
    //  LE STYLE EST CELUI DU LECTEUR, comme la carte dresseur et le
    //  carnet : les trois jeux de sprites existent et le choix est
    //  rangé dans ses préférences.
    await decorDesSprites(RACINE, DEPOT, prefs.styleDeSprite()),
  );
}

/** LES PNJ DANS LES MESSAGES DU STAFF (28 décembre) : le profil devient
 *  le PNJ, l'annonce officielle, l'apparition d'un Obscur, la mission.
 *
 *  RIEN N'EST CHARGÉ SUR UNE PAGE SANS PNJ : on regarde d'abord si un
 *  message en porte un. Les quatre fichiers sont au dépôt ; s'il en
 *  manque un, les PNJ qu'il décrivait ne sont pas rendus, les autres
 *  le sont. Le nom des espèces ne sert qu'à l'apparition. */
async function poserLesPnjDesMessages(): Promise<void> {
  if (RACINE === null) return;
  const marques = "[data-wm-pnj], [data-wm-annonce], [data-wm-obscur], [data-wm-mission]";
  if (document.querySelector(`.postbody ${marques}`) === null) return;
  const fichier = (nom: string): Promise<unknown> =>
    fetch(`${RACINE}${nom}`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  const obscur = document.querySelector(".postbody [data-wm-obscur]") !== null;
  const [pnj, arenes, equipes, especes] = await Promise.all([
    fichier("pnj.json"),
    fichier("arenes.json"),
    fichier("equipes-de-champions.json"),
    obscur ? fichier("especes.json") : Promise.resolve(null),
  ]);
  poserLesPnj(document, {
    pnj: lesPnj(pnj, arenes, equipes),
    especes: nomsDEspeces(especes),
    assets: DEPOT === null ? null : `${DEPOT}assets/`,
  });
}

/** Le bouton qui écrit sa fiche de liens, sur `/f78`.
 *
 *  « Qu'on poste ici : f78 quand on a cliqué sur "poster ma fiche de
 *  liens" (depuis le carnet de bord) ou "nouveau sujet" (depuis le
 *  forum). » — 3 décembre. Le carnet savait faire la première moitié ;
 *  celle-ci est la seconde.
 *
 *  ── LE LAISSEZ-PASSER N'EST DEMANDÉ QU'AU CLIC ──────────────────────
 *
 *  `fiche_a_publier` est ouverte à `authenticated`, et c'est la bonne
 *  politique : une fiche contient ce que son auteur a choisi de ne pas
 *  montrer tant qu'il ne publie pas. Mais le lire au chargement
 *  ferait une lecture de `localStorage` et peut-être un
 *  rafraîchissement de jeton sur une page où personne ne cliquera
 *  jamais. Il se lit donc dans le gestionnaire, et son absence se dit
 *  dans le bouton. */
function poserLaFicheAEcrire(): void {
  guetterLeBoutonDeLaFiche({
    doc: document,
    fiche: async () => {
      const config = await configSupabase();
      if (config === null) return null;
      const laissez = await laissezUtilisable({}, config).catch(() => null);
      if (laissez === null) return null;
      const compte = identifiantDuCompte();
      if (compte === null) return null;
      return await ficheDepuisLaBase(config, laissez.jeton, compte);
    },
    //  LE TITRE EST CELUI DU PERSONNAGE, et c'est la convention du
    //  répertoire : on y cherche quelqu'un par son nom.
    titre: () => quiRegarde()?.pseudo ?? "Ma fiche de liens",
  });
}

/** La fiche de liens publiée : retrouvée sur son sujet, et actualisée
 *  depuis le bouton qu'on y pose.
 *
 *  LE LAISSEZ-PASSER N'EST LU QUE SUR LA FICHE DE CELUI QUI REGARDE :
 *  sur tout autre sujet, la page s'arrête avant le moindre appel. */
function poserLaFichePubliee(): void {
  const compte = identifiantDuCompte();
  const appeler = async (fonction: string, p: Record<string, unknown>) => {
    const config = await configSupabase();
    if (config === null) return null;
    const laissez = await laissezUtilisable({}, config).catch(() => null);
    if (laissez === null) return null;
    const r = await appelerAvecLeJeton(config, laissez.jeton, fonction, p).catch(() => null);
    return r !== null && r.ok ? await r.json().catch(() => null) : null;
  };
  const rouages: RouagesDeLaFichePubliee = {
    doc: document,
    moi: () => compte,
    etat: async () => {
      const lu = await appeler("fiche_a_publier", { forumUserId: compte });
      if (typeof lu !== "object" || lu === null) return null;
      const o = lu as Record<string, unknown>;
      return {
        sujetId: typeof o.sujetId === "number" ? o.sujetId : null,
        messageId: typeof o.messageId === "number" ? o.messageId : null,
        aChange: o.aChange === true,
      };
    },
    retrouvee: async (sujetId, messageId) =>
      (await appeler("fiche_retrouvee", { forumUserId: compte, sujetId, messageId })) !== null,
    publiee: async (sujetId, messageId) =>
      (await appeler("fiche_est_publiee", { forumUserId: compte, sujetId, messageId })) !==
        null,
    texte: async () => {
      const config = await configSupabase();
      if (config === null || compte === null) return null;
      const laissez = await laissezUtilisable({}, config).catch(() => null);
      if (laissez === null) return null;
      return await ficheDepuisLaBase(config, laissez.jeton, compte);
    },
  };
  guetterLActualisation(rouages);
  if (estSaFiche(compte, premierMessageDe(document))) {
    reconnaitreSaFiche(rouages).catch(() => {});
  }
}

/** LES DEMANDES DE RP (0150, t311) : le tableau du premier message, et
 *  le formulaire au-dessus de la réponse rapide.
 *
 *  Le tableau se reconnaît à son balisage ; le formulaire, à la liste
 *  `data/demandes-de-rp.json`, lue seulement s'il y a une réponse rapide
 *  sur la page — le tableau n'est que sur la première. */
async function poserLesDemandesDeRp(): Promise<void> {
  const sujetId = sujetDeLAdresse(location.pathname);
  if (sujetId === null) return;
  const tableau = document.querySelector(TABLEAU_DES_DEMANDES) !== null;
  const brouillon = BrouillonForumactif.surLaPage(document);
  const moi = identifiantDuCompte();
  let formulaire = false;
  if (brouillon !== null && moi !== null && RACINE !== null) {
    const liste = await fetch(`${RACINE}demandes-de-rp.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.text() : "{}"))
      .catch(() => "{}");
    let sujets: readonly number[] = [];
    try {
      sujets = sujetsDeDemandesDepuis(liste);
    } catch { /* liste illisible : pas de formulaire */ }
    if (sujets.includes(sujetId)) {
      formulaire = poserLeFormulaireDeDemande({
        doc: document,
        brouillon,
        avatar: avatarDuCompte(),
        lireLeSujet: async (id) => {
          const r = await fetch(`/t${id}-`, { credentials: "same-origin" }).catch(() => null);
          if (r === null || !r.ok) return null;
          const page = new DOMParser().parseFromString(await r.text(), "text/html");
          const ariane = [...page.querySelectorAll('.wm-sujet__ariane a[href^="/f"]')];
          const titre = (page.querySelector(".wm-sujet__titre, h1")?.textContent ?? page.title)
            .trim();
          return {
            titre,
            lieu: (ariane[ariane.length - 1]?.textContent ?? "").trim(),
            adresse: new URL(r.url, location.href).pathname,
          };
        },
      });
    }
  }
  if (!tableau) return;
  const config = await configSupabase();
  const brut = config === null
    ? null
    : await appeler(config, "rp_demandes_du_sujet", { sujetId }).catch(() => null);
  poserLeTableauDesDemandes({
    doc: document,
    cartes: lireLeTableau(brut),
    moi,
    maintenant: Date.now(),
    formulaire: formulaire || document.getElementById("wm-demandes-rp-formulaire") !== null,
    geste: async (messageId, geste) => {
      if (config === null) return false;
      const fait = await avecLeLaissez(config, "rp_demande_geste", { messageId, geste });
      return (fait as { ok?: unknown } | undefined)?.ok === true;
    },
  });
}

async function poserLesPresents(): Promise<void> {
  if (RACINE === null) return;
  if (!estLIndex(location.pathname)) return;
  const groupes = await fetch(`${RACINE}groupes.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  //  Les vignettes des groupes et le Sabelette vivent dans `assets/`,
  //  à côté de `data/` : une seule coupe donne les deux racines, donc
  //  elles ne peuvent pas se désaccorder.
  const images = IMAGES;
  //  LES AVATARS D'UN COUP, dans la liste des membres : une demande pour
  //  tout le monde, et l'image du jour. Sans réponse, le profil un par un.
  const portes = avatarsPortes(async (chemin) => {
    const r = await fetch(chemin, { credentials: "same-origin" });
    if (!r.ok) return null;
    return new DOMParser().parseFromString(await r.text(), "text/html");
  }).catch(() => new Map<number, string>());
  poserQuiEstEnLigne({
    doc: document,
    groupes,
    icone: (cle) => images === null ? null : `${images}groupes/${cle}.png`,
    mascotte: images === null ? null : `${images}groupes/sabelette.png`,
    avatarDe: async (url) => {
      const tous = await portes;
      if (tous.size === 0) return await avatarDe(url);
      return tous.get(Number(/\/u(\d+)/.exec(url)?.[1])) ?? null;
    },
  });
}

desQueLeCorpsEstLa(() => {
  //  AVANT TOUT LE RESTE : un message rangé dans une signature mal
  //  fermée en ressort, pour que chaque module trouve les messages à
  //  leur place (30 décembre).
  sortirLesMessagesPris(document);
  coin.appliquerLeTheme();
  masquerLesMarqueurs(document);
  habillerLesClotures(document);
  //  ── LE COMPTE À REBOURS DE LA PROCHAINE RELÈVE ──────────────────
  //
  //  APRÈS `masquerLesMarqueurs`, ET PAS AVANT. C'est elle qui enferme
  //  les `[[WM-…]]` dans des `<span class="wm-marqueur" hidden>`, et
  //  c'est là que ce module les lit. Posé avant, il ne trouverait aucun
  //  marqueur et ne poserait jamais la ligne — sans lever, sans rien
  //  dire.
  //
  //  IL NE FAIT RIEN SUR PRESQUE TOUTE LA PAGE : il demande un dernier
  //  message qui soit de moi et qui porte l'un des trois marqueurs
  //  d'attente. Pas de garde d'adresse ici, donc : ses propres
  //  conditions sont plus étroites que n'importe quel test de page.
  poserLAttenteDeReleve({ doc: document });
  coin.poser();
  //  La boutique ne demande NI réseau NI zone : elle lit son catalogue
  //  dans le message qui est déjà sous les yeux du joueur. Elle part
  //  donc tout de suite, et elle ne fait rien du tout si la page n'a pas
  //  de `.wm-boutique` — ce qui est le cas de tout le forum sauf un
  //  sujet.
  //  LE MÊME BROUILLON POUR LES DEUX RAYONS : le sujet de la boutique
  //  porte le catalogue et, sous lui, le comptoir de rachat. Deux
  //  blocs, deux paniers, un seul message — on peut acheter et vendre
  //  dans la même réponse.
  const brouillonDeLaPage = BrouillonForumactif.surLaPage(document);
  poserLaBoutique({ doc: document, brouillon: brouillonDeLaPage, bourse: BOURSE });
  expliquerLesFaits(document);
  //  ── LE COMPTOIR DE RACHAT ATTEND LE SAC ─────────────────────────
  //
  //  « tu ne vends que ce que tu as » — 8 décembre. Ses cartes ne sont
  //  pas dans le message : elles viennent du carnet, donc du réseau.
  //  C'est le SEUL bloc du forum dans ce cas, et c'est pour ça qu'il
  //  part à part, après le reste et sans rien lui coûter.
  //
  //  UN INVITÉ NE DÉCLENCHE RIEN : `sacDuJoueur` lit le laissez-passer
  //  dans le navigateur avant toute chose, et rend `null` sans avoir
  //  rien demandé à personne. Le bloc garde alors la phrase de repli
  //  que le message porte déjà.
  //
  //  `.wm-boutique` AUSSI, 23 décembre : la boutique spéciale n'a pas de
  //  comptoir de rachat, donc rien ne se passait chez elle — ni le solde,
  //  ni le dessin des commandes. « Quand je poste une demande, pourquoi
  //  je vois rien ? »
  if (document.querySelector(".wm-revente, .wm-boutique") !== null) {
    remplirPuisPoserLeComptoir(brouillonDeLaPage).catch(() => {});
  }
  //  LE PANNEAU DU STAFF ne se pose que là où le balisage l'appelle —
  //  un sujet de la zone de gestion — et il demande la configuration
  //  Supabase, donc il part à part. Il ne fait rien ailleurs, et sa
  //  panne ne doit rien coûter au reste de la page : ce qu'il sert est
  //  réservé à quatre personnes.
  if (document.querySelector("[data-wm-staff]") !== null) {
    configSupabase()
      .then(async (c) => {
        if (c === null) return;
        const reglages = await lesReglagesDesBreches();
        const zones = reglages === null || RACINE === null
          ? []
          : (await new CatalogueDistant(RACINE).zones()).filter((z) => z.palier === 1);
        poserLePanneauDuStaff(c, reglages === null ? null : { reglages, zones }, {
          forumUserId: identifiantDuCompte() ?? 0,
          fichier: (nom) =>
            RACINE === null
              ? Promise.resolve(null)
              : fetch(`${RACINE}${nom}`, { credentials: "omit" })
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null),
        });
      })
      .catch(() => {});
  }
  //  LES ÉVENTS DE RHODE, pour tout le monde (planche 7) : la page porte
  //  `data-wm-evenements`, et le calendrier se lit sans compte.
  const evenements = document.querySelector<HTMLElement>("[data-wm-evenements]");
  if (evenements !== null) {
    configSupabase()
      .then((c) => {
        if (c === null) return;
        poserLesEvenementsDeRhode(evenements, (p) => appeler(c, "les_evenements", p));
      })
      .catch(() => {});
  }
  //  SIGNALER SA PRÉSENTATION : deux moitiés d'un même geste, sur
  //  deux pages — un bouton sur sa propre fiche, le message déjà
  //  écrit sur le formulaire de réponse de t50. Synchrone, sans
  //  réseau, et il ne fait rien partout ailleurs. Son `catch` est là
  //  pour la même raison que les autres : une fiche de présentation
  //  doit s'afficher même si ce bouton tombe.
  try {
    poserLeSignalement();
  } catch (_e) {
    _e;
  }
  //  VALIDER UNE PRÉSENTATION : le pendant côté staff. Il lit la fiche
  //  du premier message et écrit le recensement dans la réponse
  //  rapide. Tout tient sur une page — pas de fragment, rien à
  //  transporter. Même `catch` et même raison : la fiche doit
  //  s'afficher même si le bouton tombe.
  try {
    poserLaValidation();
  } catch (_e) {
    _e;
  }
  //  La barre attend deux fichiers : elle arrive donc après le reste, et
  //  c'est voulu. Une panne de réseau ne doit priver que d'elle — d'où le
  //  `catch` qui ne fait rien de plus que l'empêcher de remonter.
  //  LE FORMULAIRE DE LA FICHE est synchrone et ne demande rien : il
  //  se pose, et c'est lui qui va chercher la liste des espèces une
  //  fois en place. Il ne fait rien du tout hors de la page de
  //  réponse des Présentations.
  try {
    poserLeFormulaireDeFiche();
  } catch {
    //  Le formulaire ne s'est pas posé : la page de réponse reste
    //  celle du forum, entière. On ne prive personne d'écrire.
  }
  //  LE FORMULAIRE DU PRÉ-LIEN, même règle et même filet : il ne fait
  //  rien hors de la page de réponse de `/f6`, et s'il échoue la page
  //  reste celle du forum.
  try {
    poserLeFormulaireDePreLien();
  } catch {
    //  Même raison qu'au-dessus.
  }
  //  LE TEXTE ÉCRIT DANS LE CARNET, POSÉ ICI. Synchrone, ne demande
  //  rien au réseau, et ne fait rien du tout s'il n'y a pas de
  //  passation qui attend cette page. Il part AVANT la barre d'actions
  //  pour que le compte de mots et les boutons voient le texte posé.
  try {
    poserLaPassation({ doc: document, adresse: location.href });
  } catch {
    //  Le texte n'a pas été posé : il est aussi dans le presse-papiers,
    //  et le carnet le dit. La page du forum reste entière.
  }
  poserLaBarre().catch(() => {});
  poserLeModule().catch(() => {});
  //  LE MESSAGE DE CLÔTURE EN ONGLETS, un par joueur, le sien ouvert
  //  (« la D », 23 décembre). Il ne lit que la page : aucun réseau.
  try {
    ongletsDesBilansPostes({
      doc: document,
      moi: pseudoDuCompte(),
      monAvatar: avatarDuCompte(),
    });
  } catch {
    //  Les blocs restent les uns sous les autres, et tout se lit.
  }
  poserLeRecapitulatif().catch(() => {});
  //  LES SPRITES DES CARTES POSTÉES, RENDUS AU LECTEUR : animés, dans
  //  son style, et les adresses mortes des vieux messages réparées au
  //  passage. Il ne demande qu'un fichier et ne touche rien d'autre,
  //  donc il part tôt et sans rien attendre.
  rendreLesSpritesDesCartes().catch(() => {});
  marquerLeDexDuSujet().catch(() => {});
  //  LA JAUGE DE PV EST SYNCHRONE ET NE DEMANDE RIEN AU RÉSEAU : elle
  //  lit le chiffre écrit dans la carte. Elle est donc à part du
  //  rendu des sprites, qui attend la carte de couverture — et elle
  //  sert aussi les fiches sans sprite.
  //  LA PAGINATION DU BAS : le gabarit n'en sert qu'une, en haut, et
  //  un sujet de cinq pages se lit par le bas.
  try {
    poserLaPaginationDuBas(document);
  } catch {
    //  Pas de pagination à recopier : la page reste celle du gabarit,
    //  qui n'est pas pire qu'avant.
  }
  try {
    poserLesJauges(document);
  } catch {
    //  Une carte qu'on n'a pas su lire garde son chiffre. C'est le
    //  pire qui puisse arriver, et ce n'est pas grave.
  }
  //  APRÈS LE RÉCAPITULATIF, et c'est voulu : le réveil attend puis
  //  recharge la page. Lancé avant, il n'aurait rien changé — mais
  //  l'ordre dit lequel des deux on veut voir en premier si l'un
  //  traîne.
  reveiller().catch(() => {});
  poserLeSalonPartout().catch(() => {});
  poserLaBreche().catch(() => {});
  //  LE PRÉAMBULE DE FORUMACTIF EN PREMIER, AVANT TOUS LES AUTRES.
  //
  //  Sur un forum QUI A DES SOUS-FORUMS, Forumactif pose avant notre
  //  gabarit un bloc d'index complet, qui répète la liste des sujets
  //  hors de `.wm-forum`. Mesuré le 27 octobre sur `/f2` et `/f18` ;
  //  les forums sans sous-forum ne l'ont pas.
  //
  //  Il passe d'abord parce que tous ceux d'en dessous travaillent sur
  //  les mêmes nœuds : les laisser numéroter, recomposer et marquer un
  //  bloc qu'on va jeter, c'est du travail perdu — et `poserLesSujets`
  //  marquerait `data-wm-sujet` sur des lignes en double.
  rangerLePreambuleDuForum(document);
  //  ET LE FIL D'ARIANE PERD SES « :: ». Ce sont des nœuds de texte
  //  servis par `{NAV_CAT_DESC}` : aucune feuille ne les atteint.
  refaireLeFilDAriane(document);
  //  LES QUATRE RACCOURCIS PASSENT DERRIÈRE UN BOUTON « Raccourcis »,
  //  piste C du 22 décembre.
  replierLesRaccourcis(document);
  //  LES DEUX NOMBRES DES BANDES DE CATÉGORIE, tout de suite et sans
  //  réseau : ils se lisent dans la page. Rien n'en dépend — sans eux
  //  la bande garde son titre entre ses filets.
  numeroterLesCategories(document);
  //  ET LE DERNIER MESSAGE PASSE DE TROIS LIGNES À DEUX. La maquette
  //  écrit « par X · quand » ; ModernBB sert la date et l'auteur sur
  //  deux lignes séparées, et la date est un nœud de texte nu qu'aucun
  //  sélecteur n'atteint. Ça se fait donc ici, et pas en CSS. Sur
  //  TOUTES les pages qui en portent — l'index comme les listes de
  //  sujets.
  recomposerLesDerniersMessages(document);
  //  ET LES SOUS-FORUMS DEVIENNENT DES PASTILLES. Même raison : les
  //  virgules qui les séparent sont des nœuds de texte, qu'aucune
  //  règle n'atteint.
  rangerLesSousForums(document);
  //  ET LA DESCRIPTION REÇOIT UNE BOÎTE À ELLE, pour que ce soit ELLE
  //  qui défile et pas le titre au-dessus. Après les sous-forums :
  //  c'est leur rang qui lui sert de frontière.
  envelopperLesDescriptions(document);
  //  ET LES LIGNES DE SUJET REÇOIVENT LEUR ROND ET LEURS ÉTIQUETTES.
  //  Sans réseau : l'état est dans le style en ligne du gabarit, les
  //  étiquettes dans le titre. Sur toutes les pages de forum, pas
  //  seulement les zones — « [LIBRE] » s'écrit aussi en ville.
  //
  //  AVANT `poserLesPastilles`, ET CE N'EST PAS UN DÉTAIL D'ORDRE :
  //  elle passe sur les mêmes `li.row dl.icon`, en sort l'image et
  //  EFFACE le fond en ligne. Après elle, l'état d'un sujet ne se lit
  //  plus — tous les sujets paraissaient lus. Le module sait se
  //  rattraper sur l'image, mais l'ordre juste est celui-ci.
  poserLesSujets(document);
  //  ET L'IMAGE DU FORUM SORT DE SON STYLE EN LIGNE pour entrer dans
  //  le rond de la maquette. Elle est posée par Forumactif en
  //  `background` sur le `<dl>`, position comprise : aucune règle ne
  //  la bat, il faut la déplacer.
  poserLesPastilles(document);
  //  Le bandeau, lui, demande `zones.json` et ne part que si le forum
  //  EST une zone.
  poserLaZone().catch(() => {});
  //  ET LA CARTE DES TERRITOIRES, sur l'index seulement. Elle s'AJOUTE
  //  au-dessus des catégories, elle ne les remplace pas : sans
  //  JavaScript on garde la liste entière, et avec, on a les deux.
  poserLesTerritoires().catch(() => {});
  //  LA PLANCHE DES FOSSILES du sujet t99, et le formulaire de sa
  //  page de réponse. Elle sort avant la moindre requête partout
  //  ailleurs sur le forum.
  poserLesFossiles().catch(() => {});
  //  ET « QUI EST EN LIGNE », tout en bas de l'index : les forums, ce
  //  qui s'y passe, puis qui l'habite.
  poserLesPresents().catch(() => {});
  //  ET LES CARTES DRESSEUR COLLÉES DANS LES MESSAGES se remplissent.
  //  Elles sont lisibles avant qu'on y touche — ce sont les valeurs
  //  collées — donc elles passent après tout ce qui manquerait sans
  //  nous, et une panne ne les vide pas, elle les laisse vieilles.
  poserLaCarteDresseur().catch(() => {});
  poserLesEquipesDesMessages().catch(() => {});
  poserLesPnjDesMessages().catch(() => {});
  direQuiPosteLesCartes(document);
  poserLaFicheAEcrire();
  poserLaFichePubliee();
  //  ET LE BOUTON DU TCHAT DEVIENT UNE BULLE EN BAS À GAUCHE, dès que
  //  FAM l'a posé. Sans réseau de notre côté : on guette un nœud, on le
  //  nomme, on s'arrête. L'allure, elle, est en CSS.
  //  LE NUMÉRO DU COMPTE sert à ranger ses propres messages à droite
  //  dans le tiroir. Sans lui, tout reste à gauche — c'est ce qui se
  //  passait, parce que ce chemin-là n'existait pas.
  habillerLeMessenger(document, identifiantDuCompte());
  //  LE « @ » À CÔTÉ DE CHAQUE AUTEUR, et la touche `@` branchée sur
  //  le panneau de mentions du forum. Les deux sortent tout de suite
  //  sur une page qui n'a ni message ni éditeur.
  poserLesMentions(document);
  //  LES FICHES DE LIENS EN ONGLETS (0158). Rien à attendre : la fiche
  //  est dans le message, servie avec la page. Sans ce module, elle se
  //  lit à la suite.
  allumerLesFiches(document, location.hash, true);
  //  L'ONGLET « FAMILLE » (0209), ajouté à la lecture quand le
  //  personnage de la fiche a un arbre : rien à republier.
  poserLesFamilles().catch(() => {});
  //  LES PASSAGES MASQUÉS, posés depuis les balises `<tw>` des
  //  messages. Rien à attendre : le corps des messages est servi avec
  //  la page, et un avertissement qui arriverait après le texte qu'il
  //  couvre n'avertirait plus de rien.
  poserLesAvertissements(document);
  //  « COPIER LE CODE » sous les fiches de RP de t1030 (28 décembre).
  poserLesCopies(document);
  //  LE PROFIL D'UN MEMBRE. Il se reconnaît tout seul — pas de page,
  //  pas de carte — et il ne fait aucune requête : il déplace ce que
  //  Forumactif a déjà servi.
  poserLeProfil(document);
  //  LA JAUGE DE QUOTA DES MESSAGES PRIVÉS. Elle ne fait rien partout
  //  ailleurs : la phrase qu'elle lit n'existe que sur `/privmsg`.
  poserLaJaugeDeQuota(document);
  //  ET « SON JEU », SI LE PROFIL EN A UN. Celui-là demande à
  //  Supabase ; il part après, et son échec ne touche pas la page.
  poserLeJeuDuProfil().catch(() => {});
  //  L'ÉDITEUR ARRIVE APRÈS NOUS. `sceditor` est monté par le script
  //  de Forumactif, et son iframe n'existe pas encore quand on passe :
  //  on guette son arrivée au lieu de deviner un délai.
  guetterLEditeur(document);
  poserLesAnnexes().catch(() => {});
  //  LE COMPTEUR SE LIT AVANT QUE LA BARRE SOIT RÉÉCRITE. Forumactif le
  //  pose dans le lien « Messagerie », et `poserLaNav` remplace le
  //  contenu de cette barre : lu après, il vaudrait toujours zéro.
  const messages = compterLesMessages(document);
  //  LE `catch` REND LA BARRE. Sans lui, une exception imprévue laisserait
  //  `wm-toolbar-attendue` posée pour de bon, et le joueur n'aurait plus
  //  ni notifications ni déconnexion — une panne pire que celle qu'on
  //  répare.
  poserLaNav(messages).catch(() => libererLaToolbar(document));
  //  Le switcheroo, chargé depuis sa source et épinglé à un commit. Il
  //  remplit « Mes personnages » ; sans lui la section ne s'affiche pas.
  //
  //  **On relit le panneau quand il a fini de se dessiner.** Il arrive
  //  après la barre, et un panneau déjà ouvert à ce moment-là — ou laissé
  //  ouvert d'un clic rapide — montrerait une section vide.
  poserLeSwitcheroo(document)
    .then((pose) => {
      const panneau = document.querySelector("#wm-panneau");
      //  AVEC L'AVATAR DE LA SESSION : c'est lui qui dit si celui rangé
      //  dans la pastille est en retard, et donc si la mise à jour vaut
      //  d'être proposée.
      if (pose && panneau !== null) {
        remplirLesPersonnages(document, panneau, avatarDuCompte());
      }
    })
    .catch(() => {});
  //  Les trois réglages de confort s'ajoutent au coin d'outils, qui vient
  //  d'être posé juste au-dessus. Pas de second bloc flottant.
  poserLAccessibilite(document, prefs);
  poserMonCoin();
  //  LE TÉLÉPHONE : la barre du bas et les blocs repliés. Après tout le
  //  reste, pour compter les blocs une fois que chacun est à sa place.
  poserLaBarreDuBas(document, "forum");
  poserLesReplis(document);
  poserLesProfils(document);
  poserLaRechercheDeBoutique(document);

  //  L'INFOBULLE DE PROFIL, sur toutes les pages (maquette `346:297`).
  //  Elle ne remplace rien à l'écran : Forumactif ouvre déjà sa bulle,
  //  et ce module n'y ajoute que le palier et les badges. Lancée en
  //  dernier, et sans attendre : une bulle survolée dans la première
  //  seconde s'affiche courte et se complète ensuite.
  poserLesFaitsDInfobulle();

  //  LA PENSION : le tableau des pensionnaires, la planche de dépôt et
  //  les boutons de reprise. Elle ne fait rien hors d'un sujet de
  //  pension — ses trois cibles n'y existent pas.
  poserLaPension().catch(() => {});

  //  LE MARCHÉ : il ne fait rien hors d'un sujet qui en porte un.
  poserLeMarche().catch(() => {});
  poserLesDemandesDeRp().catch(() => {});

  //  L'ÉCHANGE MIRACLE : rien non plus hors de son sujet.
  poserLeMiracle().catch(() => {});
  poserLeRefuge().catch(() => {});

  //  LE RÉPERTOIRE DES PRÉ-LIENS : rien non plus hors de son sujet.
  poserLesPreLiens().catch(() => {});

  //  LES POSTES ÉCRITS DANS UN SUJET (t1002) suivent le bottin des rôles.
  poserLesPostes().catch(() => {});

  //  L'accueil en dernier : il remplace un bloc déjà lisible, donc rien
  //  ne presse, et il ne doit pas retarder la barre.
  poserLeBlocDAccueil().catch(() => {});
});
