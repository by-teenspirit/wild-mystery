// ════════════════════════════════════════════════════════════════════
//  supabase/functions/releve/index.ts
//
//  LA RACINE DE COMPOSITION. C'est le seul fichier du projet où l'on écrit
//  `new …Supabase(…)` et `new Forumactif…(…)`, et le garde-fou refuse qu'on
//  le fasse ailleurs.
//
//  Elle ne contient AUCUNE RÈGLE. Elle lit des secrets, assemble des
//  adaptateurs, prend un verrou, lance une tâche, rend le verrou, et
//  répond. Tout ce qui décide est dans `domaine/` ; tout ce qui orchestre
//  est dans `application/`. Si une condition métier apparaît ici un jour,
//  c'est qu'elle est au mauvais endroit.
//
//  LES SECRETS
//  Ils ne vivent que dans Supabase › Project Settings › Edge Functions ›
//  Secrets. Jamais dans le dépôt, jamais dans un fichier servi par
//  jsDelivr, et jamais écrits dans un journal — ce fichier ne consigne que
//  des noms de variables manquantes, jamais leur contenu.
// ════════════════════════════════════════════════════════════════════

import { appelPostgrest } from "../../../src/adaptateurs/supabase/appel.ts";
//  LE PORT, PAS L'ADAPTATEUR : ce fichier construit les adaptateurs mais
//  déclare ses dépendances par leurs ports, et le journal ne fait pas
//  exception.
import type { JournalDeReleve } from "../../../src/application/ports.ts";
import { RegistreSupabase } from "../../../src/adaptateurs/supabase/registre.ts";
import {
  BilansEnAttenteSupabase,
  ClotureSupabase,
  VerrousSupabase,
} from "../../../src/adaptateurs/supabase/cloture.ts";
import {
  CartesDeRencontreSupabase,
  CombatsSupabase,
  DefisSupabase,
  ToursSupabase,
} from "../../../src/adaptateurs/supabase/combat.ts";
import { TableDesTypesEnFichier } from "../../../src/adaptateurs/faune/types.ts";
import { JouerUnTour } from "../../../src/application/jouer-un-tour.ts";
import {
  CatalogueSupabase,
  EtatDuJeuSupabase,
  HeuresSupabase,
} from "../../../src/adaptateurs/supabase/jeu.ts";
import {
  CartesSupabase,
  JournalSupabase,
  PokedexSupabase,
  ReclamationsSupabase,
  SuiviSupabase,
  VerrouSupabase,
} from "../../../src/adaptateurs/supabase/releve.ts";
import { ForumactifEnLecture } from "../../../src/adaptateurs/forumactif/lecture.ts";
import { AdministrateursForumactif } from "../../../src/adaptateurs/forumactif/membres.ts";
import { PresentationsForumactif } from "../../../src/adaptateurs/forumactif/presentations.ts";
import {
  ForumactifEnPublication,
  transportFetch,
} from "../../../src/adaptateurs/forumactif/publication.ts";
import { FauneEnFichiers, lecteurHttp } from "../../../src/adaptateurs/faune/fichiers.ts";
import { FossilesEnFichiers } from "../../../src/adaptateurs/faune/fossiles.ts";
import { LaboratoiresEnFichiers } from "../../../src/adaptateurs/faune/laboratoires.ts";
import { ButinEnFichiers } from "../../../src/adaptateurs/faune/butin.ts";
import { VignettesEnFichiers } from "../../../src/adaptateurs/faune/vignettes.ts";
import { AdressesEnFichiers } from "../../../src/adaptateurs/faune/adresses.ts";
import { ComptoirsEnFichiers } from "../../../src/adaptateurs/faune/comptoirs.ts";
import { SujetDuCarnetEnFichier } from "../../../src/adaptateurs/faune/sujet-du-carnet.ts";
import { ReconnaitreUnCarnet } from "../../../src/application/reconnaitre-un-carnet.ts";
import { PublierLesCartes } from "../../../src/application/publier-les-cartes.ts";
import { BoutiqueSupabase } from "../../../src/adaptateurs/supabase/boutique.ts";
import {
  CurseurSupabase,
  DemandesSupabase,
  FossilesSupabase,
} from "../../../src/adaptateurs/supabase/fossile.ts";
import { FouillesSupabase } from "../../../src/adaptateurs/supabase/fouille.ts";
import {
  PensionsSupabase,
  SujetsDePensionSupabase,
} from "../../../src/adaptateurs/supabase/pension.ts";
import { DuelsSupabase } from "../../../src/adaptateurs/supabase/duels.ts";
import { OeufsSupabase } from "../../../src/adaptateurs/supabase/oeuf.ts";
import { RefusSupabase } from "../../../src/adaptateurs/supabase/refus.ts";
import { TraitsEnFichiers } from "../../../src/adaptateurs/faune/traits.ts";
import {
  MedaillesSupabase,
  MenageSupabase,
  PaliersSupabase,
  PseudosSupabase,
  RpSupabase,
  StaffSupabase,
  VisagesSupabase,
} from "../../../src/adaptateurs/supabase/services.ts";
import { MarcheSupabase } from "../../../src/adaptateurs/supabase/marche.ts";
import { MarchesEnFichier } from "../../../src/adaptateurs/faune/marches.ts";
import { TenirLeMarche } from "../../../src/application/tenir-le-marche.ts";
import { MiracleSupabase } from "../../../src/adaptateurs/supabase/miracle.ts";
import { MiraclesEnFichier } from "../../../src/adaptateurs/faune/miracles.ts";
import { TenirLEchangeMiracle } from "../../../src/application/tenir-l-echange-miracle.ts";
import { RefugeSupabase } from "../../../src/adaptateurs/supabase/refuge.ts";
import { RefugesEnFichier } from "../../../src/adaptateurs/faune/refuges.ts";
import { TenirLeRefuge } from "../../../src/application/tenir-le-refuge.ts";
import { TenirLesDemandesDeRp } from "../../../src/application/tenir-les-demandes-de-rp.ts";
import { RepondreAuxDemandesDeRp } from "../../../src/application/repondre-aux-demandes-de-rp.ts";
import {
  AnnoncesDesDemandesSupabase,
  DemandesDeRpSupabase,
} from "../../../src/adaptateurs/supabase/demandes-de-rp.ts";
import { SujetsDeDemandesEnFichier } from "../../../src/adaptateurs/faune/demandes-de-rp.ts";
import { SignataireHmac } from "../../../src/adaptateurs/systeme/horloge-et-signature.ts";
import { CloturerUnSujet } from "../../../src/application/cloturer-un-sujet.ts";
import { LireLesNouveauxMessages } from "../../../src/application/lire-les-nouveaux-messages.ts";
import { LireLaPension } from "../../../src/application/lire-la-pension.ts";
import { ParcourirLesZones } from "../../../src/application/parcourir-les-zones.ts";
import { PosterLesBilans } from "../../../src/application/poster-les-bilans.ts";
import { VerrouillerLesSujets } from "../../../src/application/verrouiller-les-sujets.ts";
import { PosterLesFouilles } from "../../../src/application/poster-les-fouilles.ts";
import { PosterLesPensions } from "../../../src/application/poster-les-pensions.ts";
import { PosterLesRefus } from "../../../src/application/poster-les-refus.ts";
import { PosterLesRencontres } from "../../../src/application/poster-les-rencontres.ts";
import { PosterLesTours } from "../../../src/application/poster-les-tours.ts";
import { ServirUneCommande } from "../../../src/application/servir-une-commande.ts";
import { RangerLePokedex } from "../../../src/application/ranger-le-pokedex.ts";
import { RendreLesFossiles } from "../../../src/application/rendre-les-fossiles.ts";
import { RecevoirLesFossiles } from "../../../src/application/recevoir-les-fossiles.ts";
import { DecernerLesMedailles } from "../../../src/application/decerner-les-medailles.ts";
import { RetenirLesVisages } from "../../../src/application/retenir-les-visages.ts";
import { SuivreLeStaff } from "../../../src/application/suivre-le-staff.ts";
import { SynchroniserLePalier } from "../../../src/application/synchroniser-le-palier.ts";
import { OublierLesAbandons } from "../../../src/application/oublier-les-abandons.ts";
import { TenirLesBreches } from "../../../src/application/tenir-les-breches.ts";
import { AvantagesSupabase } from "../../../src/adaptateurs/supabase/avantages.ts";
import { BrechesSupabase } from "../../../src/adaptateurs/supabase/breches.ts";
import { BrechesEnFichier } from "../../../src/adaptateurs/faune/breches.ts";
import { CompterLEntraide } from "../../../src/application/compter-l-entraide.ts";
import { CompterLesReponses } from "../../../src/application/compter-les-reponses.ts";
import { ReponsesDeRpSupabase } from "../../../src/adaptateurs/supabase/reponses-de-rp.ts";
import { EntraideSupabase } from "../../../src/adaptateurs/supabase/entraide.ts";
import { ReleverLesRp } from "../../../src/application/relever-les-rp.ts";

/**
 * La version de ce déploiement, et elle sert à DEUX choses.
 *
 * 1 · Elle est rendue dans chaque réponse. On sait donc toujours quel code
 *     a répondu, au lieu de le déduire d'un message d'erreur.
 * 2 · Elle force l'outil Supabase à voir un changement. Cette fonction
 *     importe du code situé HORS de son dossier (`src/`), et le CLI ne
 *     semble regarder que `supabase/functions/` pour décider s'il y a
 *     quelque chose à redéployer : il répond « No change found » alors
 *     qu'un fichier importé a changé, et c'est l'ancien code qui reste en
 *     ligne. Toucher à CE fichier à chaque livraison supprime le piège.
 *
 * À incrémenter à chaque envoi. Vu le 2 octobre 2026.
 */
const VERSION = "2026-12-31-un-message-corrige-se-relit";

/** L'empreinte du code que cette fonction emporte vraiment.
 *
 *  ── POURQUOI ELLE EXISTE ────────────────────────────────────────
 *
 *  Le 16 décembre, sept lots ont été poussés et tagués, et les cartes
 *  du laboratoire ont continué de sortir à l'ANCIENNE forme — avec le
 *  code en clair qu'on venait justement d'enlever. La relève tournait
 *  pourtant : elle répondait en une minute.
 *
 *  `supabase functions deploy` avait répondu « No change found ».
 *  Aucun des sept lots n'avait touché CE fichier, et le CLI ne regarde
 *  que `supabase/functions/`.
 *
 *  LE RAPPEL ÉCRIT N'AVAIT PAS SUFFI. Le commentaire ci-dessus dit « à
 *  incrémenter à chaque envoi » depuis le 2 octobre, et la planche 131
 *  l'a redit le 10 décembre. Un geste qu'il faut penser à faire est un
 *  geste qu'on oublie.
 *
 *  CETTE LIGNE EST ENGENDRÉE : `outils/empreinte-releve.py` demande à
 *  Deno le graphe réel des modules, garde les quatre-vingt-un fichiers
 *  de `src/`, et résume leur contenu. Un import qui change change
 *  l'empreinte, donc ce fichier, donc le CLI voit un changement.
 *  La règle 50 du garde-fou refuse qu'elle prenne du retard. */
const EMPREINTE = "487ffe08285a87ad";

// ── les secrets, tous lus au même endroit ───────────────────────────

const ATTENDUS = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "FORUM_URL",
  "FORUM_COMPTE",
  "FORUM_MOTDEPASSE",
  "WM_SECRET_SIGNATURE",
  "WM_CLE_DE_RELEVE",
  "WM_RACINE_DONNEES",
] as const;

type Reglages = Record<(typeof ATTENDUS)[number], string>;

/** Lit la configuration, et refuse de démarrer s'il manque quelque chose.
 *
 *  Démarrer à moitié configuré serait pire que ne pas démarrer : la relève
 *  tournerait, ne trouverait rien, et noterait « 0 traité » toutes les cinq
 *  minutes sans que personne ne comprenne pourquoi. Le message nomme les
 *  variables manquantes — **jamais leur valeur.** */
function lireLesReglages(): Reglages {
  const manquantes: string[] = [];
  const valeurs: Record<string, string> = {};

  for (const nom of ATTENDUS) {
    const valeur = Deno.env.get(nom) ?? "";
    if (valeur.trim() === "") manquantes.push(nom);
    else valeurs[nom] = valeur;
  }

  if (manquantes.length > 0) {
    throw new Error(
      `Configuration incomplète. À poser dans Supabase › Edge Functions › Secrets : ` +
        manquantes.join(", "),
    );
  }
  return valeurs as Reglages;
}

/** Comparaison à durée constante. Comparer deux clés avec `===` laisse
 *  fuir, par le temps de réponse, la longueur du préfixe commun. */
function memeCle(a: string, b: string): boolean {
  const ao = new TextEncoder().encode(a);
  const bo = new TextEncoder().encode(b);
  if (ao.length !== bo.length) return false;
  let different = 0;
  for (let i = 0; i < ao.length; i++) different |= ao[i] ^ bo[i];
  return different === 0;
}

// ── l'assemblage ────────────────────────────────────────────────────

const NOM_DU_VERROU = "releve";
/** Un peu moins que l'intervalle d'appel (cinq minutes), pour qu'un passage
 *  mort libère son verrou avant le suivant plutôt qu'après. */
const VERROU_SECONDES = 240;

type Montage = {
  readonly parcourir: ParcourirLesZones;
  /** La reprise des bilans appliqués mais pas encore publiés. Tâche
   *  séparée, et c'est le fond de la correction du 2 octobre : la clôture
   *  est le seul point de non-retour, la publication se repasse. */
  readonly bilans: PosterLesBilans;
  /** Après le bilan, le sujet se ferme : « [Clôturé] » devant le titre,
   *  puis le verrou (0143). */
  readonly verrous: VerrouillerLesSujets;
  readonly rencontres: PosterLesRencontres;
  readonly tours: PosterLesTours;
  /** La réponse d'une fouille, postée sous le message qui l'a demandée.
   *  **La bredouille en fait partie** : une fouille sur cinq ne trouve
   *  rien, et le silence se lisait comme une panne (0095). */
  readonly fouilles: PosterLesFouilles;
  readonly pensions: PosterLesPensions;
  /** La raison d'un refus, postée sous le message qui l'a provoqué.
   *  Avant la 0099 elle partait au journal, et le joueur voyait un
   *  clic sans effet — « j'ai utilisé une potion, c'est marqué nulle
   *  part ». */
  readonly refus: PosterLesRefus;
  /** Tâche 3 : la boutique. Les paniers posés dans les sujets de comptoir
   *  deviennent des commandes servies, et chacune reçoit son reçu. */
  readonly boutique: ServirUneCommande;
  readonly comptoirs: ComptoirsEnFichiers;
  readonly carnet: ReconnaitreUnCarnet;
  readonly sujetDuCarnet: SujetDuCarnetEnFichier;
  readonly cartes: PublierLesCartes;
  /** Tâche 4 bis : le comptoir du laboratoire. Il LIT les paniers que
   *  les joueurs posent dans t99 et met une demande d'analyse en file
   *  par fossile réclamé.
   *
   *  ── CE QU'IL RÉPARE, ET DEPUIS QUAND ─────────────────────────────
   *
   *  La moitié arrière tournait à vide depuis des semaines :
   *  `analyse_fossile` savait recevoir, `RendreLesFossiles` savait
   *  annoncer, et le panier écrivait `[[WM-FOSSILE:…]]` dans un message
   *  que PERSONNE ne lisait. La relève ne connaît que les blocs
   *  `[[WM-ACTION:…]]`, et aucun de ses quinze verbes ne réveille un
   *  fossile. Un joueur pouvait remplir son panier, l'envoyer, et
   *  n'obtenir jamais de réponse.
   *
   *  Le comptoir était écrit et éprouvé depuis le 11 décembre. Il
   *  n'était appelé par rien — c'est ce que cette ligne corrige. */
  readonly fossilesARecevoir: RecevoirLesFossiles;
  /** Tâche 4 ter : le comptoir de la pension. Il LIT le sujet de la
   *  pension publique et y résout les dépôts et les reprises.
   *
   *  ── LE SEUL COMPTOIR QUI N'EN AVAIT PAS ──────────────────────────
   *
   *  Sa lecture était accrochée au balayage des zones, et t1028 vit
   *  dans /f14-samaragd, que la relève ne parcourt pas. Le dépôt n'a
   *  donc jamais fonctionné de bout en bout — ni par le marqueur, ni
   *  par l'action. Mesuré le 18 décembre, sur un dépôt resté sans
   *  réponse. */
  readonly pensionARelire: LireLaPension;
  /** Le journal, pour que le comptoir s'y inscrive comme les autres
   *  tâches. Les autres reçoivent le leur dans leur constructeur ; le
   *  comptoir n'en prend pas, parce qu'il ne POSTE rien — mais il lit,
   *  et ce qu'il lit doit se relire. */
  readonly journal: JournalDeReleve;
  /** Les sujets où il va lire, depuis `data/laboratoires.json`. Pas une
   *  constante : le sujet peut être déplacé ou doublé sans toucher au
   *  code, comme pour les comptoirs de boutique. */
  readonly laboratoires: LaboratoiresEnFichiers;
  /** Tâche 5 : le laboratoire. Les analyses de fossiles sont tranchées
   *  et annoncées. **Aucun réglage** : chaque analyse porte son sujet,
   *  donc la réponse part là où la demande a été faite. */
  readonly fossilesARendre: RendreLesFossiles;
  /** Tâche 7 : le pokédex, remis d'accord avec le registre. **Zéro est
   *  la réponse attendue** — `appliquer_cloture` l'écrit déjà. */
  readonly pokedex: RangerLePokedex;
  /** Tâche 6 : le palier suit les badges. **Elle n'écrit rien sur le
   *  forum** — un rang se change dans le panneau d'administration, où la
   *  relève n'entre pas. Ce qu'elle tient est la règle, pas l'affichage :
   *  `joueur.palier` est ce qui ouvre les zones. */
  readonly palier: SynchroniserLePalier;
  /** Tâche 10 : les médailles tombent toutes seules. **Elle ne crédite
   *  rien** — `decerner()` (migration 0072) verse les pokédollars, le
   *  sac et la ligne de journal, pour les trois portes. Ici on compte
   *  et on appelle. */
  readonly medailles: DecernerLesMedailles;
  /** Tâche 11 : qui est administratrice, d'après le forum. C'est la
   *  seule tâche du passage qui DONNE ET RETIRE des droits — d'où le
   *  refus d'appliquer une liste vide, des deux côtés. */
  readonly staff: SuivreLeStaff;
  /** Tâche 12 : le faceclaim d'une présentation postée se retient sept
   *  jours. Lue avec la session du Maître du Jeu : la section est
   *  fermée aux visiteurs. */
  readonly visages: RetenirLesVisages;
  /** Tâche 13 : le marché des dresseurs. */
  readonly marche: TenirLeMarche;
  /** Tâche 14 : l'échange miracle (t93). */
  readonly miracle: TenirLEchangeMiracle;
  /** Tâche 15 : les demandes de RP de t311 (0150). */
  readonly partenaires: TenirLesDemandesDeRp;
  /** Tâche 16 : le Maître du Jeu répond aux demandes de t311 (0154). */
  readonly reponses: RepondreAuxDemandesDeRp;
  /** Tâche 17 : le refuge de Rhode (t215, 0155). */
  readonly refuge: TenirLeRefuge;
  /** Tâche 8 : le ménage du registre. **La seule tâche qui ne tourne pas
   *  à chaque passage** : elle se limite elle-même à une fois par
   *  semaine, en lisant la date de son dernier passage dans le journal. */
  readonly menage: OublierLesAbandons;
  readonly rp: ReleverLesRp;
  /** Tâche 18 : l'aide à la création et les idées, une fois par heure
   *  (0179). Elle ne décerne rien : elle note, les médailles comptent. */
  readonly entraide: CompterLEntraide;
  readonly reponsesDeRp: CompterLesReponses;
  /** Tâche 19 : les brèches (0180), éteintes jusqu'à la V2. */
  readonly breches: TenirLesBreches;
  readonly verrou: VerrouSupabase;
};

function assembler(reglages: Reglages): Montage {
  const appeler = appelPostgrest({
    base: reglages.SUPABASE_URL,
    // La clé de service contourne les politiques RLS. C'est voulu : la
    // relève agit pour tout le monde. Elle ne sort jamais d'ici.
    cle: reglages.SUPABASE_SERVICE_ROLE_KEY,
  });

  const forumEnLecture = new ForumactifEnLecture(async (chemin) => {
    // La lecture se fait en simple visiteur : les zones de jeu sont
    // ouvertes aux invités (décision du 1er octobre), donc aucune session à
    // maintenir pour lire. C'est la pièce la plus fragile du montage en
    // moins.
    const reponse = await fetch(reglages.FORUM_URL + chemin, {
      headers: { "accept-language": "fr" },
    });
    if (!reponse.ok) throw new Error(`${chemin} : HTTP ${reponse.status}`);
    return await reponse.text();
  });

  const forumEnEcriture = new ForumactifEnPublication(
    transportFetch(reglages.FORUM_URL),
    { compte: reglages.FORUM_COMPTE, motDePasse: reglages.FORUM_MOTDEPASSE },
  );

  //  Les adaptateurs partagés une seule fois : ils n'ont pas d'état, mais
  //  en construire trois copies ferait croire le contraire au prochain
  //  lecteur.
  const faune = new FauneEnFichiers(lecteurHttp(), reglages.WM_RACINE_DONNEES);
  //  MÊME RACINE QUE LA FAUNE : les deux fichiers sont servis au même
  //  endroit, et une racine de plus serait une occasion de les
  //  désaccorder.
  const fossiles = new FossilesEnFichiers(lecteurHttp(), reglages.WM_RACINE_DONNEES);
  //  LA TABLE DE BUTIN, servie depuis le dépôt comme les zones et les
  //  fossiles. Elle porte les cinq parts d'une fouille et, par zone, les
  //  objets qu'on y trouve. Contrairement aux fossiles, elle REFUSE
  //  d'être illisible : sans elle on ne sait plus ce qu'une fouille rend
  //  (voir son en-tête).
  const butin = new ButinEnFichiers(lecteurHttp(), reglages.WM_RACINE_DONNEES);
  //  ── LES TRAITS D'ESPÈCE, ENFIN BRANCHÉS ──────────────────────────
  //
  //  Le taux de genre et la liste des talents visibles, pour que le
  //  tirage donne un sexe et un talent. L'adaptateur existait depuis le
  //  1er décembre et PERSONNE NE LE CONSTRUISAIT : le port est
  //  facultatif, donc la relève tournait avec `null`, et chaque sauvage
  //  sortait « sexe inconnu, talent 0 » sans que rien ne le dise. Même
  //  famille de défaut que la fouille muette, trouvée en la réparant.
  const traits = new TraitsEnFichiers(lecteurHttp(), reglages.WM_RACINE_DONNEES);
  //  LES VIGNETTES D'OBJET, pour le bilan posté (3 décembre). Deux
  //  kilos tirés de la couverture de 615 Ko, et lus une fois par
  //  passage : la clôture les demande au moment d'écrire.
  const vignettes = new VignettesEnFichiers(lecteurHttp(), reglages.WM_RACINE_DONNEES);
  //  LES ADRESSES D'IMAGES RÉUNIES, pour le message d'une fouille. La
  //  carte des vignettes ci-dessus ET la table des fossiles : deux
  //  sources, deux bases, un seul besoin. Voir `AdressesEnFichiers`.
  const adressesDObjets = new AdressesEnFichiers(
    vignettes,
    fossiles,
    reglages.WM_RACINE_DONNEES,
  );
  //  LA FILE DES FOUILLES (0095). Un adaptateur unique pour les deux
  //  bouts : la relève y inscrit ce qu'une fouille a donné, la tâche de
  //  publication y lit ce qui reste à dire.
  const fouilles = new FouillesSupabase(appeler);
  //  LA PENSION (0065 et 0108). Un seul adaptateur pour les quatre
  //  gestes ET pour la file des accusés : la base est la même, et les
  //  séparer aurait donné deux objets qui tiennent le même `appeler`.
  const pensions = new PensionsSupabase(appeler);
  //  LA FILE DES REFUS (0099). Même forme et même raison : un
  //  adaptateur unique pour les deux bouts, la lecture y inscrit ce
  //  qu'elle refuse et la tâche de publication y lit ce qui reste à
  //  dire.
  const refus = new RefusSupabase(appeler);
  //  LA TABLE DES TYPES, lue une fois par passage. Elle ne change
  //  jamais — dix-huit types, cent vingt paires — et c'est la même que
  //  celle de l'annexe 12 : `data/types.json`, dérivé des CSV PokéAPI.
  const typesDuJeu = new TableDesTypesEnFichier(
    lecteurHttp(),
    reglages.WM_RACINE_DONNEES,
  );
  const jeu = new EtatDuJeuSupabase(appeler);
  const registre = new RegistreSupabase(appeler);
  const signataire = new SignataireHmac(reglages.WM_SECRET_SIGNATURE);

  //  UNE SEULE INSTANCE DE `Combats` : l'ouverture et les tours doivent
  //  voir la même base, et deux adaptateurs sur le même appel seraient
  //  deux endroits où corriger une lecture.
  const combats = new CombatsSupabase(appeler);

  //  Tâche 1 : les blocs d'action deviennent des lignes de registre. Elle
  //  s'exécute SUR UN SUJET ; c'est `ParcourirLesZones` qui l'appelle, au
  //  bon moment — avant la clôture, voir son en-tête.
  //  REFUSER, ARRÊTER, ET LE 2V2 (0178).
  const duels = new DuelsSupabase(appeler);
  const avantages = new AvantagesSupabase(appeler);
  const breches = new BrechesSupabase(appeler);
  const catalogueDesBreches = new BrechesEnFichier(
    lecteurHttp(),
    reglages.WM_RACINE_DONNEES,
    faune,
  );
  const lecture = new LireLesNouveauxMessages(
    faune,
    forumEnLecture,
    jeu,
    new HeuresSupabase(appeler),
    registre,
    { maintenant: () => new Date() },
    signataire,
    fossiles,
    butin,
    //  L'OUVERTURE DU COMBAT. Elle est ici et pas dans une tâche à part
    //  parce que le NIVEAU du sauvage sort du tirage et n'est écrit
    //  nulle part ensuite : l'ouvrir plus tard obligerait à le retirer
    //  au sort, donc à inventer un autre Pokémon que celui qui est
    //  apparu.
    combats,
    //  LA RÉSOLUTION D'UN TOUR. Elle ne calcule rien elle-même : le
    //  domaine le fait, elle orchestre et refuse ce qui n'a pas de
    //  sens — une capacité qui n'est pas des quatre, un combat qui
    //  n'est pas le sien.
    new JouerUnTour(combats, typesDuJeu, new HeuresSupabase(appeler), duels, avantages),
    //  LES DÉFIS (0060). Un port à part parce qu'un défi n'a rien à
    //  jouer : il n'a pas encore d'adversaire, donc pas de second
    //  Pokémon. C'est son acceptation qui ouvre le duel, et le duel
    //  entre alors dans la file des cartes tout seul — la file est
    //  `combat.carte_poste_le is null`, pas une table à part.
    new DefisSupabase(appeler),
    //  LES TRAITS, pour le sexe et le talent du sauvage (voir plus haut).
    traits,
    //  CE QUI FAIT PARLER LA FOUILLE (0095). Sans ce port, une fouille
    //  s'inscrit au registre et ne dit rien : c'est exactement le
    //  défaut du 3 décembre, et le laisser à `null` ici le ramènerait.
    fouilles,
    //  ET CE QUI FAIT VOIR LE REFUS (0099). Même raison, un cran plus
    //  loin : sans ce port, une action refusée ne laisse aucune trace
    //  que le joueur puisse lire.
    refus,
    //  LA PENSION (0108). Sans ce port, les quatre verbes de la pension
    //  partent au journal et rien ne se passe — c'est-à-dire l'état du
    //  6 décembre : la base savait déposer depuis la 0065, et aucune
    //  ligne du dépôt ne l'appelait.
    pensions,
    //  LE LECTEUR DES DÉPÔTS À PLUSIEURS (17 décembre). C'est le même
    //  `forumEnLecture` que plus haut : il sait lire un sujet page par
    //  page depuis le 19 novembre, et `depotsDuSujet` s'appuie dessus.
    //
    //  SANS CE PORT, LA PLANCHE ÉCRIRAIT UN MARQUEUR QUE PERSONNE NE
    //  LIT — un message posté, aucun dépôt, aucun refus, aucune trace.
    //  C'est la panne du 7 décembre dans sa forme exacte : « aucune
    //  ligne du dépôt n'appelait confier_un_pokemon ».
    forumEnLecture,
    //  LES ÉCLOSIONS (22 décembre). Le lecteur des `[[WM-OEUF:…]]`, puis
    //  les œufs eux-mêmes. « Il est toujours pas passé » — 23 décembre,
    //  le message 15860 de /t1028 : la lecture des demandes existait et
    //  était testée, et la relève la sautait à chaque passage parce que
    //  ces deux ports restaient nuls ici. Troisième fois que la même
    //  panne arrive par la même porte, après la pension et les dépôts.
    forumEnLecture,
    new OeufsSupabase(appeler),
    duels,
    //  LES BRÈCHES (0180, V2). `data/breches.json` les tient éteintes :
    //  le verbe se lit, et rien ne se passe.
    breches,
    catalogueDesBreches,
    //  LES AVANTAGES DES GROUPES (0183). Sans ce port, ils restent des
    //  phrases dans l'annexe : c'était l'état jusqu'au 27 décembre.
    avantages,
  );

  const parcourir = new ParcourirLesZones(
    faune,
    forumEnLecture,
    forumEnLecture,
    new SuiviSupabase(appeler),
    jeu,
    new CloturerUnSujet(
      registre,
      jeu,
      new ClotureSupabase(appeler),
      forumEnEcriture,
      new CatalogueSupabase(appeler),
      signataire,
      //  ── LA RACINE DU DÉPÔT, ET ELLE MANQUAIT ──────────────────
      //
      //  `redigerLeBilan(lignes, racine)` recevait le CODE du sujet
      //  en second argument : les sprites du bilan posté demandaient
      //  « WM-XXXXXXX/assets/sprites-figes/… », une adresse relative
      //  résolue contre le domaine du forum, donc un 404 à chaque
      //  fois. Personne ne l'a vu parce que les images portent
      //  `alt=""` : une image cassée sans texte de remplacement ne
      //  laisse rien du tout à l'écran.
      reglages.WM_RACINE_DONNEES,
      //  LE COMPOSEUR, PLUS LA SEULE CARTE (22 décembre) : c'est lui
      //  qui connaît les images des fossiles et de leurs morceaux.
      adressesDObjets,
      avantages,
    ),
    lecture,
    new JournalSupabase(appeler),
    //  LES VILLES, LE MONDE, LES ARÈNES ET LES COLOSSEUMS (0178).
    faune,
    //  LES MESSAGES TROP COURTS, UNE FOIS CORRIGÉS (0211).
    refus,
  );

  const bilans = new PosterLesBilans(
    new BilansEnAttenteSupabase(appeler),
    forumEnEcriture,
    new JournalSupabase(appeler),
  );

  //  LE VERROU DES SUJETS CLOS. Le Maître du Jeu fait ici le geste d'un
  //  modérateur : il lui en faut les droits sur le forum, sans quoi
  //  chaque sujet échoue dix fois puis s'affiche dans le panneau du
  //  staff avec l'erreur.
  const verrous = new VerrouillerLesSujets(
    new VerrousSupabase(appeler),
    forumEnEcriture,
    new JournalSupabase(appeler),
  );

  //  LES CARTES DE RENCONTRE. Même forme que les bilans, et pour la
  //  même raison : ouvrir un combat et poster sa carte ne sont pas
  //  atomiques, donc le combat est le point de non-retour et la carte
  //  se repasse (planche 99, migration 0047).
  //  LE MESSAGE DE CHAQUE TOUR. Un tour qui ne part pas laisse le
  //  joueur devant un combat dont il ne connaît pas l'état, et il
  //  jouera le tour suivant à l'aveugle — c'est pire qu'un bilan qui
  //  tarde, donc cette tâche passe dans le même passage que la
  //  résolution.
  const tours = new PosterLesTours(
    new ToursSupabase(appeler),
    forumEnEcriture,
    signataire,
    new JournalSupabase(appeler),
    reglages.WM_RACINE_DONNEES,
    10,
    avantages,
  );

  const rencontres = new PosterLesRencontres(
    new CartesDeRencontreSupabase(appeler),
    forumEnEcriture,
    signataire,
    new JournalSupabase(appeler),
    reglages.WM_RACINE_DONNEES,
    10,
    //  LE NOM DU TALENT dans la bulle de la carte. Même oubli que pour
    //  le tirage : l'adaptateur existait, personne ne le passait.
    traits,
    duels,
    avantages,
  );

  //  LA RÉPONSE D'UNE FOUILLE (0095). La dernière des trois actions à
  //  ne rien dire : la recherche poste sa carte, le combat son tour, et
  //  la fouille laissait le joueur devant un écran muet — « la fouille
  //  ne fonctionne pas », 3 décembre. Elle fonctionnait.
  const fouillesAPoster = new PosterLesFouilles(
    fouilles,
    forumEnEcriture,
    signataire,
    new JournalSupabase(appeler),
    10,
    //  LE SPRITE DE CE QU'ON TROUVE AU SOL (11 décembre). DEUX SOURCES,
    //  et c'est l'adaptateur qui le sait : les objets du catalogue chez
    //  PokéAPI, les fossiles dans le dépôt — leurs images sont celles de
    //  Callista, et les quatre de Galar n'existent pas au commit épinglé.
    //  Composé une fois par passage, et son absence ne coûte qu'une
    //  image.
    adressesDObjets,
    avantages,
  );

  //  L'ACCUSÉ DE RÉCEPTION DE LA PENSION (0108). « Le Maître du Jeu
  //  doit passer dans la Pension d'Aulne juste après le message d'un
  //  joueur simplement pour l'informer que sa demande a bien été prise
  //  en compte. Mais la pension l'accepte toute seule. »
  const pensionsAPoster = new PosterLesPensions(
    pensions,
    forumEnEcriture,
    signataire,
    new JournalSupabase(appeler),
    //  `combien` À SA VALEUR PAR DÉFAUT : il est positionnel, et la
    //  racine vient après lui. Le sauter aurait fait lire la racine
    //  comme un nombre.
    10,
    //  LA RACINE DU DÉPÔT, pour le sprite du pensionnaire (17
    //  décembre). Sans elle, le message part sans image — l'état
    //  d'avant, et pas un écrin vide.
    reglages.WM_RACINE_DONNEES,
  );

  //  LA RAISON D'UN REFUS (0099). La quatrième file, et la même forme
  //  que les trois autres : « le refus part dans une ligne d'erreur
  //  que personne ne lit — il faudra qu'il se voie. »
  const refusAPoster = new PosterLesRefus(
    refus,
    forumEnEcriture,
    signataire,
    new JournalSupabase(appeler),
  );

  //  Tâche 3 : la boutique. Elle tient SON curseur, celui du forum qui
  //  porte le comptoir — `ParcourirLesZones` tient ceux des zones, et
  //  deux tâches qui avancent le même curseur se voleraient des
  //  messages. Un second comptoir dans le même forum se souvient donc
  //  par sujet : voir `parSujet` dans `data/comptoirs.json`.
  const boutique = new ServirUneCommande(
    forumEnLecture,
    new BoutiqueSupabase(appeler),
    forumEnEcriture,
    new SuiviSupabase(appeler),
    new JournalSupabase(appeler),
    signataire,
    new CurseurSupabase(appeler),
  );

  return {
    parcourir,
    bilans,
    verrous,
    rencontres,
    tours,
    fouilles: fouillesAPoster,
    pensions: pensionsAPoster,
    refus: refusAPoster,
    boutique,
    pokedex: new RangerLePokedex(
      new PokedexSupabase(appeler),
      new JournalSupabase(appeler),
    ),
    comptoirs: new ComptoirsEnFichiers(lecteurHttp(), reglages.WM_RACINE_DONNEES),
    //  Tâche 10 : l'ouverture d'un carnet. Elle lit UN sujet et
    //  n'écrit rien sur le forum — elle lie une empreinte publique au
    //  compte qui l'a postée, et la clé naît ailleurs, quand la page
    //  prouve qu'elle connaît le secret.
    carnet: new ReconnaitreUnCarnet(
      forumEnLecture,
      new ReclamationsSupabase(appeler),
      new SuiviSupabase(appeler),
      new JournalSupabase(appeler),
    ),
    sujetDuCarnet: new SujetDuCarnetEnFichier(lecteurHttp(), reglages.WM_RACINE_DONNEES),
    //  Tâche 11 : un sujet de carte dresseur par joueur. Elle POSTE,
    //  donc elle passe tard — avec les tâches qui écrivent sur le
    //  forum — et elle ne poste qu'une fois par joueur, pour toujours :
    //  la carte se remplit toute seule ensuite.
    //
    //  Le gabarit est celui que les joueurs collent à la main, servi
    //  dans `data/` par `outils/minifier-le-code.py`. Un second
    //  gabarit écrit ici dériverait du premier au premier changement.
    cartes: new PublierLesCartes(
      new CartesSupabase(appeler),
      forumEnEcriture,
      new JournalSupabase(appeler),
      () => lecteurHttp()(reglages.WM_RACINE_DONNEES + "data/carte-a-coller.html"),
    ),
    //  Tâche 4 bis : le comptoir du laboratoire. Il ne poste RIEN — la
    //  tâche 5 juste en dessous s'en charge. Mettre en file et annoncer
    //  sont deux gestes, et les joindre rendrait le verdict avant que
    //  la base l'ait accepté.
    /*  LE COMPTOIR DE LA PENSION, avec le MÊME `lecture` que le
        balayage des zones : il sait déjà résoudre `confier`,
        `reprendre` et les dépôts. Seule la façon de trouver le sujet
        change — par la base, plutôt que par la liste des forums
        parcourus. */
    pensionARelire: new LireLaPension(
      new SujetsDePensionSupabase(appeler),
      lecture,
      new CurseurSupabase(appeler),
    ),
    fossilesARecevoir: new RecevoirLesFossiles(
      forumEnLecture,
      new CurseurSupabase(appeler),
      fossiles,
      new DemandesSupabase(appeler),
      signataire,
    ),
    journal: new JournalSupabase(appeler),
    laboratoires: new LaboratoiresEnFichiers(
      lecteurHttp(),
      reglages.WM_RACINE_DONNEES,
    ),
    //  Tâche 5 : le laboratoire. Même forme que `PosterLesBilans` — une
    //  file en base, et un message par ligne — et pour la même raison :
    //  rendre un fossile est le point de non-retour, l'annoncer se
    //  repasse.
    fossilesARendre: new RendreLesFossiles(
      new FossilesSupabase(appeler),
      forumEnEcriture,
      new JournalSupabase(appeler),
      10,
      //  LES TRAITS, pour le sexe et le talent du pokémon réveillé
      //  (0105). Sans eux il sortirait « sexe inconnu, pas de talent »
      //  là où un pokémon capturé en a — et c'était l'état du 3 au
      //  4 décembre, la 0103 ayant ouvert la porte sans que personne
      //  passe.
      traits,
      //  LA RACINE DU DÉPÔT, pour le sprite du pokémon réveillé — « fais
      //  une card comme d'habitude », 14 décembre. Sans elle le message
      //  repart en texte nu, ce qui était son état jusque-là : la carte
      //  est un ajout, pas une dépendance.
      reglages.WM_RACINE_DONNEES,
    ),
    //  Tâche 6 : le palier suit les badges. Elle n'écrit RIEN sur le
    //  forum — le rang affiché se change dans le panneau
    //  d'administration, où la relève n'entre pas. Ce qu'elle tient est
    //  la règle : `joueur.palier` est ce qui ouvre les zones.
    palier: new SynchroniserLePalier(
      new PaliersSupabase(appeler),
      new JournalSupabase(appeler),
    ),
    //  Tâche 8 : le ménage du registre. La SEULE tâche qui ne tourne pas
    //  à chaque passage — elle se limite elle-même à une fois par
    //  semaine, en lisant la date de son dernier passage dans le
    //  journal. Un sujet mort depuis soixante jours n'est pas pressé.
    //  Tâche 10 : les médailles. Comme le palier, elle n'écrit rien sur
    //  le forum : `decerner()` pose déjà la ligne de la vie de Rhode, et
    //  personne n'a dit qu'il fallait l'annoncer ailleurs.
    //  Tâche 11 : le staff. Lue AVEC la session du compte de
    //  publication — en invité, la page du groupe ne nomme personne et
    //  ne s'en plaint pas (voir `AdministrateursForumactif`).
    staff: new SuivreLeStaff(
      new AdministrateursForumactif((chemin) => forumEnEcriture.lireConnectee(chemin)),
      new StaffSupabase(appeler),
      new JournalSupabase(appeler),
    ),
    visages: new RetenirLesVisages(
      new PresentationsForumactif((chemin) => forumEnEcriture.lireConnectee(chemin)),
      new VisagesSupabase(appeler),
      new JournalSupabase(appeler),
    ),
    marche: new TenirLeMarche(
      new MarchesEnFichier(lecteurHttp(), reglages.WM_RACINE_DONNEES),
      forumEnLecture,
      new MarcheSupabase(appeler),
      forumEnEcriture,
      new CurseurSupabase(appeler),
      signataire,
      new JournalSupabase(appeler),
      reglages.WM_RACINE_DONNEES,
    ),
    miracle: new TenirLEchangeMiracle(
      new MiraclesEnFichier(lecteurHttp(), reglages.WM_RACINE_DONNEES),
      forumEnLecture,
      faune,
      traits,
      new MiracleSupabase(appeler),
      forumEnEcriture,
      new CurseurSupabase(appeler),
      signataire,
      new JournalSupabase(appeler),
      reglages.WM_RACINE_DONNEES,
    ),
    refuge: new TenirLeRefuge(
      new RefugesEnFichier(lecteurHttp(), reglages.WM_RACINE_DONNEES),
      forumEnLecture,
      faune,
      traits,
      new RefugeSupabase(appeler),
      forumEnEcriture,
      new CurseurSupabase(appeler),
      signataire,
      new JournalSupabase(appeler),
      reglages.WM_RACINE_DONNEES,
    ),
    partenaires: new TenirLesDemandesDeRp(
      new SujetsDeDemandesEnFichier(lecteurHttp(), reglages.WM_RACINE_DONNEES),
      forumEnLecture,
      new DemandesDeRpSupabase(appeler),
      new CurseurSupabase(appeler),
      new JournalSupabase(appeler),
    ),
    reponses: new RepondreAuxDemandesDeRp(
      new AnnoncesDesDemandesSupabase(appeler),
      forumEnEcriture,
      signataire,
      new JournalSupabase(appeler),
    ),
    medailles: new DecernerLesMedailles(
      new MedaillesSupabase(appeler),
      new JournalSupabase(appeler),
    ),
    menage: new OublierLesAbandons(
      new MenageSupabase(appeler),
      new JournalSupabase(appeler),
      { maintenant: () => new Date() },
    ),
    //  TÂCHE 9 — le tableau des RP. Une page de recherche PAR
    //  PERSONNAGE : à trente personnages, la faire à chaque passage
    //  demanderait plus de huit mille pages par jour au forum, qui est
    //  un hébergement partagé. Elle se limite elle-même à une fois par
    //  heure, en lisant son dernier passage dans le journal.
    breches: new TenirLesBreches(
      catalogueDesBreches,
      faune,
      breches,
      new JournalSupabase(appeler),
    ),
    reponsesDeRp: new CompterLesReponses(
      forumEnLecture,
      new ReponsesDeRpSupabase(appeler),
      new CurseurSupabase(appeler),
      new JournalSupabase(appeler),
    ),
    entraide: new CompterLEntraide(
      forumEnLecture,
      new EntraideSupabase(appeler),
      new CurseurSupabase(appeler),
      new JournalSupabase(appeler),
      { maintenant: () => new Date() },
    ),
    rp: new ReleverLesRp(
      forumEnLecture,
      new RpSupabase(appeler),
      new JournalSupabase(appeler),
      { maintenant: () => new Date() },
      //  L'ANNUAIRE, RELU À CHAQUE PASSAGE DE CETTE TÂCHE. C'est le
      //  même lecteur : `/memberlist` est une page du forum comme une
      //  autre. Une à deux pages par heure, contre une par personnage
      //  pour la recherche — ça ne change pas l'ordre de grandeur, et
      //  ça répare « personne n'a écrit » après un changement de pseudo.
      forumEnLecture,
      new PseudosSupabase(appeler),
      new EntraideSupabase(appeler),
    ),
    verrou: new VerrouSupabase(appeler),
  };
}

// ── le point d'entrée ───────────────────────────────────────────────

function json(corps: unknown, statut: number): Response {
  return new Response(JSON.stringify(corps, null, 1), {
    status: statut,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

Deno.serve(async (requete: Request): Promise<Response> => {
  let reglages: Reglages;
  try {
    reglages = lireLesReglages();
  } catch (e) {
    return json({ erreur: (e as Error).message }, 500);
  }

  // Sans cette clé, n'importe qui pourrait déclencher la relève en boucle.
  if (!memeCle(requete.headers.get("x-wm-cle") ?? "", reglages.WM_CLE_DE_RELEVE)) {
    //  L'EMPREINTE VOYAGE AVEC LA VERSION, et c'est le seul endroit
    //  où elle sort : un refus de clé ne révèle rien et dit déjà le
    //  numéro. Pouvoir lire l'empreinte EN LIGNE répond à la question
    //  du 16 décembre — « est-ce bien le code d'aujourd'hui qui
    //  tourne ? » — sans avoir à deviner depuis la forme d'une carte.
    return json(
      { version: VERSION, empreinte: EMPREINTE, erreur: "clé de relève absente ou fausse" },
      401,
    );
  }

  const {
    parcourir,
    bilans,
    verrous,
    rencontres,
    tours,
    fouilles,
    pensions,
    refus,
    boutique,
    comptoirs,
    carnet,
    sujetDuCarnet,
    cartes,
    fossilesARecevoir,
    pensionARelire,
    journal,
    laboratoires,
    fossilesARendre,
    pokedex,
    palier,
    medailles,
    staff,
    visages,
    marche,
    miracle,
    refuge,
    partenaires,
    reponses,
    menage,
    rp,
    entraide,
    reponsesDeRp,
    breches,
    verrou,
  } = assembler(reglages);

  if (!await verrou.prendre(NOM_DU_VERROU, VERROU_SECONDES)) {
    // Ce n'est pas une erreur : c'est le passage précédent qui travaille
    // encore. 409 pour que ça se voie dans les journaux sans alerter.
    return json({ version: VERSION, ignore: "un passage est déjà en cours" }, 409);
  }

  const debut = Date.now();
  try {
    // L'ORDRE COMPTE, et il a changé le 2 octobre au soir.
    //
    // On parcourt d'abord, on publie ensuite. `CloturerUnSujet` ne poste
    // plus rien : il applique la clôture et laisse le bilan dans la file.
    // `PosterLesBilans` est donc le SEUL publicateur — un seul endroit qui
    // écrit dans le sujet, un seul endroit qui marque le bilan comme posté.
    //
    // Publier en second plutôt qu'en premier n'ajoute aucune attente : un
    // sujet clôturé à l'instant voit son bilan partir dans le même passage,
    // quelques secondes plus tard. L'inverse l'aurait fait attendre cinq
    // minutes.
    const bilan = await parcourir.executer();
    const repris = await bilans.executer();
    //  LE VERROU JUSTE APRÈS LE BILAN, dans le même passage : un sujet
    //  verrouillé avant son bilan ne pourrait plus le recevoir, et la
    //  file (0143) ne rend que des sujets dont le bilan est posté.
    const verrouilles = await verrous.executer();

    //  LES CARTES DE RENCONTRE PARTENT APRÈS LE PARCOURS, dans le même
    //  passage : un Pokémon qui apparaît voit sa carte postée quelques
    //  secondes plus tard, pas cinq minutes. Avant le parcours, elle
    //  aurait toujours un passage de retard.
    const cartesDeCombat = await rencontres.executer();
    //  LES TOURS APRÈS LES CARTES, dans le même passage : une rencontre
    //  qui s'ouvre et un tour qui se joue dans le même parcours
    //  partent tous les deux, dans l'ordre où le joueur les a vécus.
    const toursJoues = await tours.executer();
    //  LES FOUILLES AVEC LES DEUX AUTRES, dans le même passage et pour
    //  la même raison : le joueur a cliqué, posté, et attend de savoir
    //  ce qu'il a trouvé. Cinq minutes de silence, c'est ce qu'elle a
    //  lu comme une panne.
    const fouillesDites = await fouilles.executer();
    /*  ── LE COMPTOIR DE LA PENSION (18 décembre) ────────────────────

        « Le Maître du Jeu n'est pas passé » — sur un dépôt posté dans
        t1028, qui vit dans /f14-samaragd. Les curseurs de la relève
        couvrent sept forums, et f14 n'en fait pas partie : la lecture
        des dépôts, accrochée au balayage des zones, n'a jamais été
        appelée sur le sujet de la pension.

        LE DÉPÔT N'A DONC JAMAIS MARCHÉ DE BOUT EN BOUT, ni par
        `[[WM-PENSION:…]]`, ni par `[[WM-ACTION:confier:…]]` — et
        `reprendre` non plus, lu au même endroit.

        C'ÉTAIT LE SEUL COMPTOIR SANS SA TÂCHE. La boutique a la sienne,
        le laboratoire la sienne, le carnet la sienne. Celle-ci lit le
        même sujet à chaque passage, avec le curseur par sujet que les
        autres utilisent déjà.

        ── ET IL LIT AVANT QUE LE POSTEUR PARLE ───────────────────────

        PREMIÈRE VERSION : je l'avais mis cent trente lignes plus bas,
        après `pensions.executer()`. Mesuré sur le dépôt de Lilia : le
        comptoir l'a résolu à 12:00:14, le posteur était passé à
        12:00:11, et l'accusé a attendu la passe de 12:05.

        LA RÈGLE ÉTAIT ÉCRITE TROIS LIGNES AU-DESSUS DU POSTEUR, depuis
        la 0108 : « juste après le message d'un joueur : juste après,
        c'est ce passage — pas le suivant ». Je l'ai lue en plaçant mon
        bloc, et je l'ai quand même mis après.

        DONC CE BLOC RESTE AVANT `pensions.executer()`. Le déplacer plus
        bas remet cinq minutes de silence sur chaque dépôt.  */
    const pension = { sujets: 0, traitees: 0, erreurs: [] as string[] };
    try {
      const bilan = await pensionARelire.passer();
      pension.sujets = bilan.sujets;
      pension.traitees = bilan.traitees;
      pension.erreurs.push(...bilan.erreurs);
    } catch (e) {
      pension.erreurs.push(`pension : ${(e as Error).message}`);
    }
    await journal.noter("comptoir-pension", pension.traitees, pension.erreurs);

    //  ET L'ACCUSÉ DE LA PENSION, dans le même passage (0108). « Juste
    //  après le message d'un joueur » : juste après, c'est ce passage —
    //  pas le suivant.
    const pensionsDites = await pensions.executer();
    //  ET LES REFUS DANS LE MÊME PASSAGE (0099), pour exactement la
    //  même raison : le joueur a cliqué, posté, et il attend. Un
    //  refus qui arrive cinq minutes plus tard se lit comme une
    //  panne, et un refus qui n'arrive jamais aussi.
    const refusDits = await refus.executer();

    //  ── LA BOUTIQUE PASSE EN DERNIER, ET C'EST UN CHOIX ──────────────
    //
    //  Elle est indépendante du reste : aucune zone, aucun registre,
    //  aucune clôture. Elle pourrait donc passer n'importe quand. En
    //  dernier, parce que c'est la seule tâche qui débite de l'argent, et
    //  qu'un passage qui meurt avant elle n'aura rien débité — alors
    //  qu'un passage qui meurt après aura au moins rendu les clôtures.
    //
    //  Un comptoir en panne n'empêche pas les autres : la boucle isole
    //  chacun, comme `ParcourirLesZones` isole chaque zone.
    const achats: { servies: number; refusees: number; erreurs: string[] } = {
      servies: 0,
      refusees: 0,
      erreurs: [],
    };
    try {
      for (const comptoir of await comptoirs.comptoirs()) {
        try {
          const passage = await boutique.executer(comptoir);
          achats.servies += passage.servies.length;
          achats.refusees += passage.refusees.length;
          achats.erreurs.push(...passage.erreurs);
        } catch (e) {
          achats.erreurs.push(`comptoir t${comptoir.sujetId} : ${(e as Error).message}`);
        }
      }
    } catch (e) {
      //  La LISTE des comptoirs est illisible : on ne sait pas où lire,
      //  donc on ne lit nulle part. Le reste du passage a déjà réussi et
      //  doit être rendu quand même.
      achats.erreurs.push(`data/comptoirs.json : ${(e as Error).message}`);
    }

    //  LE MARCHÉ JUSTE APRÈS LA BOUTIQUE : ce sont les deux tâches qui
    //  déplacent de l'argent. Il ne lève jamais.
    const echanges = await marche.executer();
    //  L'ÉCHANGE MIRACLE JUSTE APRÈS : il déplace un Pokémon, et un
    //  Pokémon annoncé au marché ne peut pas partir. Il ne lève jamais.
    const miracles = await miracle.executer();
    //  LE REFUGE : il garnit le mois s'il est neuf, l'annonce, puis fait
    //  adopter. Il ne lève jamais.
    const refuges = await refuge.executer();

    //  LES DEMANDES DE RP (t311) : rien ne bouge d'argent. Elle ne lève
    //  jamais.
    const demandesDeRp = await partenaires.executer();
    //  PUIS LE MAÎTRE DU JEU RÉPOND, au même passage : une demande
    //  déposée juste au-dessus a sa réponse tout de suite. Elle ne lève
    //  jamais.
    const reponsesDuMj = await reponses.executer();

    //  ── LE COMPTOIR AVANT LE LABORATOIRE, DANS LE MÊME PASSAGE ───────
    //
    //  On LIT les paniers, puis on REND les analyses. Dans cet ordre, un
    //  panier posé entre deux passages reçoit sa réponse au premier tour
    //  qui le voit — pas au suivant. Cinq minutes de moins à attendre,
    //  et c'est précisément ce que le compte à rebours annonce au
    //  joueur : « Le Maître du Jeu passera dans ton sujet dans X ». Dans
    //  l'ordre inverse, cette promesse serait fausse une fois sur une.
    //
    //  LA LISTE DES LABOS PEUT ÊTRE ILLISIBLE sans que le reste tombe :
    //  même raison et même forme que les comptoirs juste au-dessus. On
    //  ne sait pas où lire, donc on ne lit nulle part, et le passage
    //  rend ce qu'il a déjà réussi.
    const comptoir = {
      messages: 0,
      demandes: 0,
      ecartees: [] as string[],
      erreurs: [] as string[],
    };
    try {
      for (const labo of await laboratoires.laboratoires()) {
        try {
          const bilan = await fossilesARecevoir.passer(labo.sujetId);
          comptoir.messages += bilan.messages;
          comptoir.demandes += bilan.demandes;
          comptoir.ecartees.push(...bilan.ecartees);
          comptoir.erreurs.push(...bilan.erreurs);
        } catch (e) {
          //  UN LABO QUI TOMBE N'EMPORTE PAS LES AUTRES. Il n'y en a
          //  qu'un aujourd'hui, et c'est justement pour ça qu'on écrit
          //  la boucle comme s'il y en avait trois : le jour où
          //  Callista ouvre un stand d'évent, rien à relire ici.
          comptoir.erreurs.push(`laboratoire t${labo.sujetId} : ${(e as Error).message}`);
        }
      }
    } catch (e) {
      comptoir.erreurs.push(`data/laboratoires.json : ${(e as Error).message}`);
    }

    //  ── ET IL SE JOURNALISE COMME LES AUTRES ─────────────────────────
    //
    //  OUBLIÉ LE 12 DÉCEMBRE, et ça a coûté une enquête. Ses chiffres
    //  partaient dans la réponse HTTP du relais, que personne ne relit :
    //  `releve_journal` portait bien une ligne `fossiles` à chaque
    //  passage — celle du laboratoire, qui ANNONCE —, et rien du tout
    //  sur le comptoir, qui LIT. Le 14, devant un panier resté sans
    //  réponse, la question « est-ce qu'il a seulement tourné ? » n'avait
    //  aucune réponse en base.
    //
    //  `traites` COMPTE LES DEMANDES MISES EN FILE, pas les messages lus :
    //  c'est le chiffre qui se compare à `fossiles` juste en dessous, les
    //  demandes entrant ici et sortant là.
    //
    //  LES ÉCARTS VONT AVEC LES ERREURS, et c'est voulu : un panier
    //  refusé par le domaine n'est pas une panne, mais sans cette ligne
    //  personne ne saurait que le sien a été écarté — et c'est
    //  exactement la question qu'un joueur pose au staff.
    await journal.noter(
      "comptoir-fossile",
      comptoir.demandes,
      [
        ...comptoir.erreurs,
        ...comptoir.ecartees.map((quoi) => `écarté : ${quoi}`),
      ],
    );

    //  ── LE LABORATOIRE AVANT LE POKÉDEX, ET C'EST UN CHOIX ───────────
    //
    //  Une réanimation écrit un pokémon ET une ligne de pokédex. La
    //  passer après le rangement ferait vérifier par le pokédex le
    //  travail du passage PRÉCÉDENT — c'est exactement ce que l'en-tête
    //  du rangement reproche à l'ordre inverse.
    //
    //  Elle ne lève jamais : chaque analyse est isolée, et une analyse
    //  bloquée faute de donnée n'arrête pas les autres.
    const labo = await fossilesARendre.executer();

    //  ── LE POKÉDEX EN DERNIER, APRÈS LES CLÔTURES ────────────────────
    //
    //  Il réconcilie ce que les clôtures viennent d'écrire : le passer
    //  avant reviendrait à vérifier le travail du passage PRÉCÉDENT.
    //  Il n'écrit rien sur le forum et ne lève jamais.
    const rangement = await pokedex.executer();

    //  ── LE PALIER APRÈS LE POKÉDEX, ET LE MÉNAGE EN TOUT DERNIER ─────
    //
    //  Le palier compte ce que tout le passage vient d'écrire : fouilles,
    //  combats, échanges (0185). Les réponses de RP se comptent juste
    //  avant lui. Comme le pokédex, ils n'écrivent rien sur le forum et
    //  ne lèvent jamais.
    const reponsesComptees = await reponsesDeRp.executer();
    const paliers = await palier.executer();

    //  ── LES MÉDAILLES APRÈS LE PALIER ────────────────────────────────
    //
    //  Après TOUT ce qui écrit : captures, clôtures, évolutions,
    //  pokédex. Une médaille se compte sur un état, et la compter avant
    //  la fin du passage la ferait tomber un passage plus tard — pour
    //  « Chance insolente », ça veut dire cinq minutes après la capture
    //  du chromatique, au lieu de tout de suite.
    //
    //  Elle ne lève jamais, et elle n'écrit rien sur le forum.
    const succes = await medailles.executer();

    //  ── QUI EST ADMINISTRATRICE ──────────────────────────────────────
    //
    //  En dernier, parce qu'elle ne sert à aucune des autres : son
    //  résultat est lu par le panneau du staff, au clic, pas par le
    //  passage. La mettre en tête ferait attendre tout le reste
    //  derrière une page du forum.
    const equipe = await staff.executer();

    //  Tâche 12 : les visages. APRÈS LE JEU : une réservation qui attend
    //  le passage suivant ne coûte rien, un combat si.
    const reservations = await visages.executer();

    //  ── L'OUVERTURE DES CARNETS, AVEC LES TÂCHES QUI N'ÉCRIVENT PAS ──
    //
    //  Elle lit un sujet et dépose des liens en base. Elle ne dépend
    //  d'aucune des autres et aucune ne dépend d'elle, donc sa place
    //  est parmi celles de la fin — avec le pokédex et le palier —
    //  plutôt qu'au milieu de ce qui touche au jeu.
    const carnets = await carnet.executer(await sujetDuCarnet.sujet());

    //  LES CARTES APRÈS LES CARNETS, et ce n'est pas indifférent : un
    //  joueur qui vient d'ouvrir son carnet n'existe en base que
    //  depuis la ligne du dessus. Dans cet ordre, il a sa carte au
    //  même passage plutôt qu'au suivant.
    const cartesPosees = await cartes.executer(await sujetDuCarnet.forumDesCartes());

    //  LE MÉNAGE EN DERNIER, parce qu'il EFFACE. Même raisonnement que
    //  pour la boutique, qui passe tard parce qu'elle débite : un passage
    //  qui meurt avant lui n'a rien effacé, et tout ce qui précède a
    //  déjà été rendu. Et il n'efface que du registre de sujets
    //  abandonnés depuis deux mois — rien qui soit attendu aujourd'hui.
    //  LE TABLEAU DES RP AVANT LE MÉNAGE, parce qu'il ne fait que
    //  LIRE le forum et remplacer sa propre table. S'il tombe, rien
    //  de ce qui précède n'est perdu, et son erreur se lit dans le
    //  journal sous son propre nom.
    const tableaux = await rp.executer();
    //  L'ENTRAIDE JUSTE APRÈS : elle aussi ne fait que lire, et elle ne
    //  lève jamais.
    const coupsDeMain = await entraide.executer();
    //  Éteintes, elle ne demande rien à la base. Elle ne lève jamais.
    const passageDesBreches = await breches.executer();

    const nettoyage = await menage.executer();

    return json({
      version: VERSION,
      //  Ce que la tâche 1 a inscrit au registre pendant le même parcours.
      //  Rendu à part des clôtures : zéro clôture et douze inscriptions est
      //  un passage normal et actif, pas un passage vide.
      inscrites: bilan.inscrites,
      traitees: bilan.traitees,
      issues: bilan.issues,
      erreurs: bilan.erreurs,
      carnetsOuverts: carnets.liees,
      cartesPubliees: cartesPosees.publiees,
      bilans_publies: repris.publies.length,
      bilans_en_echec: repris.erreurs,
      verrous_poses: verrouilles.verrouilles.length,
      verrous_en_echec: verrouilles.erreurs,
      cartes_de_combat: cartesDeCombat.publiees.length,
      cartes_de_combat_en_echec: cartesDeCombat.erreurs,
      tours_de_combat: toursJoues.publies.length,
      tours_de_combat_en_echec: toursJoues.erreurs,
      fouilles_dites: fouillesDites.publiees.length,
      fouilles_en_echec: fouillesDites.erreurs,
      pensions_dites: pensionsDites.publiees.length,
      pensions_en_echec: pensionsDites.erreurs,
      refus_dits: refusDits.publies.length,
      refus_en_echec: refusDits.erreurs,
      commandes_servies: achats.servies,
      commandes_refusees: achats.refusees,
      boutique_en_echec: achats.erreurs,
      marche_traites: echanges.traites,
      marche_conclus: echanges.conclus,
      marche_refuses: echanges.refuses,
      marche_en_echec: echanges.erreurs,
      miracle_traites: miracles.traites,
      miracle_echanges: miracles.echanges,
      miracle_refuses: miracles.refuses,
      miracle_en_echec: miracles.erreurs,
      refuge_garni: refuges.garni,
      refuge_annonce: refuges.annonce,
      refuge_traites: refuges.traites,
      refuge_adoptions: refuges.adoptions,
      refuge_refuses: refuges.refuses,
      refuge_en_echec: refuges.erreurs,
      partenaires_deposees: demandesDeRp.deposees,
      partenaires_rejointes: demandesDeRp.rejointes,
      partenaires_illisibles: demandesDeRp.illisibles,
      partenaires_en_echec: demandesDeRp.erreurs,
      partenaires_reponses: reponsesDuMj.dites,
      partenaires_reponses_en_echec: reponsesDuMj.erreurs,
      //  LE COMPTOIR : ce qu'on a MIS EN FILE ce passage-ci. À lire avec
      //  `fossiles_rendus` juste en dessous : les demandes entrent ici
      //  et sortent là, au même tour depuis le 12 décembre.
      fossiles_demandes: comptoir.demandes,
      fossiles_messages_lus: comptoir.messages,
      pension_sujets_relus: pension.sujets,
      pension_traitees: pension.traitees,
      pension_en_echec: pension.erreurs,
      //  CE QUE LE DOMAINE A REFUSÉ, tel quel : un fossile inconnu, une
      //  paire impossible, seize demandes d'un coup. Ce n'est pas une
      //  panne, c'est un joueur qui s'est trompé — mais sans cette
      //  ligne, personne ne saurait que son panier a été écarté.
      fossiles_ecartees: comptoir.ecartees,
      //  ET CE QUI EMPÊCHE D'AVANCER. Non vide veut dire : le curseur a
      //  piétiné, et le prochain passage relira ces messages.
      fossiles_a_relire: comptoir.erreurs,
      fossiles_rendus: labo.rendus.length,
      fossiles_refuses: labo.refuses.length,
      //  Tourne une fois par heure : `rp_saute` à vrai est le cas
      //  ordinaire, onze passages sur douze.
      rp_saute: !tableaux.tourne,
      rp_personnages: tableaux.joueurs,
      rp_sujets: tableaux.sujets,
      //  ATTENDU À ZÉRO LA PLUPART DU TEMPS, et c'est bon signe : un
      //  renommage est rare. Un nombre non nul dit qu'un membre a
      //  changé de pseudo sur le forum et que la relève vient de le
      //  rattraper — sans cette ligne, sa recherche rendait zéro sujet
      //  et son carnet annonçait que personne n'avait écrit.
      rp_renommes: tableaux.renommes,
      rp_en_echec: tableaux.erreurs,
      reponses_de_rp: reponsesComptees.comptees,
      reponses_de_rp_en_echec: reponsesComptees.erreurs,
      entraide_sautee: !coupsDeMain.tourne,
      entraide_aides: coupsDeMain.aides,
      entraide_idees: coupsDeMain.idees,
      entraide_en_echec: coupsDeMain.erreurs,
      breche_ouverte: passageDesBreches.ouverte,
      breches_en_echec: passageDesBreches.erreurs,
      //  Attendu à ZÉRO. Un nombre non nul veut dire qu'il manque une
      //  ligne dans `fossile_espece` : le joueur n'a rien perdu, n'est
      //  pas prévenu, et sa demande repartira toute seule le jour où la
      //  ligne existera. Les identifiants sont dans `fossiles_en_echec`.
      fossiles_bloques: labo.bloquees.length,
      fossiles_en_echec: labo.erreurs,
      //  Attendu à ZÉRO. Un nombre non nul veut dire qu'une ligne du
      //  pokédex était en retard sur le registre — à regarder, pas à
      //  ignorer.
      pokedex_corrige: rangement.corrigees,
      pokedex_en_echec: rangement.erreurs,
      //  ── LE PALIER EST RENDU NOMINATIVEMENT, ET C'EST VOULU ─────────
      //
      //  C'est la seule trace de ce qu'il faut faire À LA MAIN : mettre
      //  le rang Forumactif de ces joueurs à jour. Un compte sans les
      //  noms obligerait à aller chercher qui a bougé — et la table
      //  `joueur` n'est lisible que par son propriétaire, donc la relève
      //  est le seul endroit d'où ce rapprochement est possible.
      //
      //  La liste vide est la réponse ordinaire : les badges ne tombent
      //  pas toutes les cinq minutes.
      paliers_changes: paliers.changements,
      palier_en_echec: paliers.erreurs,
      //  La liste vide est la réponse ordinaire : une médaille ne tombe
      //  pas toutes les cinq minutes.
      medailles_decernees: succes.decernees,
      medailles_en_echec: succes.erreurs,
      //  Les mouvements de droits, nommément. Un droit qui apparaît ou
      //  disparaît sans trace est un droit qu'on ne peut pas auditer.
      staff_entres: equipe.entres,
      staff_sortis: equipe.sortis,
      staff_total: equipe.total,
      staff_en_echec: equipe.erreurs,
      presentations_en_attente: reservations.presentations,
      visages_retenus: reservations.retenus.length,
      visages_liberes: reservations.liberes.length,
      visages_en_echec: reservations.erreurs,
      //  `false` est la réponse ordinaire : le ménage ne tourne qu'une
      //  fois par semaine, donc 287 passages sur 288 le sautent.
      menage_tourne: nettoyage.tourne,
      menage_sujets_oublies: nettoyage.fait?.sujets ?? 0,
      menage_en_echec: nettoyage.erreurs,
      duree_ms: Date.now() - debut,
    }, 200);
  } catch (e) {
    // Une panne ici est anormale : `ParcourirLesZones` isole déjà chaque
    // zone et chaque sujet. Si on arrive là, c'est la relève elle-même qui
    // est cassée, et ça doit se voir.
    return json({
      version: VERSION,
      erreur: (e as Error).message,
      duree_ms: Date.now() - debut,
    }, 500);
  } finally {
    // `finally` et pas après le `try` : un verrou qu'on ne rend pas bloque
    // la relève pendant quatre minutes à chaque panne.
    await verrou.rendre(NOM_DU_VERROU);
  }
});
