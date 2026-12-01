// ════════════════════════════════════════════════════════════════════
//  src/navigateur/carte-a-coller.ts
//
//  LE CODE DE LA CARTE DRESSEUR, écrit une fois.
//
//  « Au lieu que le staff poste la Trainer Card des joueurs, c'est
//  possible qu'à partir du carnet de bord, la personne peut poster
//  elle-même sa trainer card ? avec un bouton ? » — 1er décembre, et
//  « ce que je veux, c'est poster la Trainer Card ici : /f45 ».
//
//  ── POURQUOI CE FICHIER EXISTE, ET PAS DEUX ─────────────────────────
//
//  Jusqu'ici le code de la carte ne vivait que dans
//  `templates/carte-dresseur.a-coller.html`, écrit à la main. Un bouton
//  qui l'écrit dans l'éditeur en aurait fait une SECONDE copie, et deux
//  copies du même HTML finissent par diverger — c'est écrit trois fois
//  dans ce dépôt, chaque fois après coup : `module-carnet`,
//  `module-faune` et `module-tcard` avaient recopié la même adresse de
//  sprite fausse.
//
//  Donc l'inverse : CE FICHIER EST LA SOURCE, et le gabarit en dérive.
//
//      deno task carte-a-coller
//
//  réécrit le bloc entre « DÉBUT DU CODE À COPIER » et « FIN DU CODE À
//  COPIER » dans le gabarit, puis `minifier-le-code.py` en fait le
//  `.min.html`. Le commentaire du gabarit, lui, reste écrit à la main :
//  c'est de la prose, pas du code.
//
//  ── IL N'Y A AUCUNE DONNÉE ÉCRITE EN DUR ICI ────────────────────────
//
//  Les onze badges arrivent en argument, depuis `data/arenes.json`, qui
//  porte déjà leur nom, leur type et leur `genre` — « arene » ou
//  « colosseum ». Les écrire ici les figerait une douzième fois : le
//  jour où une arène change de nom, le gabarit mentirait.
//
//  ── CE QUE LA CARTE PORTE, ET CE QUE LE SCRIPT REMPLIT ──────────────
//
//  Elle porte un MARQUEUR (`data-wm-tcard`) et des coquilles. Le script
//  les remplit à chaque affichage depuis `carte_dresseur` : la carte est
//  donc juste partout, tout le temps, sans que personne y revienne.
//
//  C'EST POUR ÇA QU'IL N'Y A PAS DE BOUTON « ACTUALISER ». Il n'y aurait
//  rien à actualiser, et il laisserait croire le contraire — quelqu'un
//  finirait par le cliquer tous les lundis pour rien.
//
//  ── LES COQUILLES SONT SERVIES PLEINES, ET C'EST VOULU ──────────────
//
//  Six places d'équipe, onze badges éteints, et un Pokédex à zéro : une
//  carte lue sans JavaScript montre une carte VIDE, ce qui est vrai,
//  plutôt qu'un bloc absent. C'est la même décision que la colonne de
//  profil d'un sujet, prise le 28 octobre.
//
//  ── ET LE CODE RESTE EN BALISES QUE LES JOUEURS PEUVENT ÉCRIRE ──────
//
//  `div`, `span`, `p`, `h4`, `ul`, `li`, `img`, `section`. Pas de
//  `details`, pas de `button` : la liste blanche du HTML protégé de
//  Forumactif ne les contient pas (doc 03 §9.6), et c'est un code que
//  les JOUEURS collent ou envoient. Le bouton qui déplie le Pokédex est
//  posé par `module-tcard`, donc il ne traverse jamais ce filtre.
// ════════════════════════════════════════════════════════════════════

/** Une arène ou un colosseum, telle que `data/arenes.json` la porte. */
export type ArenePourLaCarte = {
  readonly nom: string;
  readonly type: string;
  /** « arene » ou « colosseum ». C'est lui qui range le badge dans sa
   *  famille, et pas le début de son nom : deviner sur un libellé
   *  casse le jour où quelqu'un renomme une arène. */
  readonly genre: string;
};

/** Qui est le dresseur, pour l'en-tête de sa carte. */
export type LeDresseur = {
  readonly pseudo: string;
  /** Son numéro de membre du forum. Écrit sur quatre chiffres, comme
   *  la maquette : « Dresseur nº 0004 ». */
  readonly numero: number | null;
  /** L'adresse de son image. Vide quand on ne la connaît pas — la
   *  carte montre alors le cadre sans image plutôt qu'une image
   *  cassée. */
  readonly avatar: string;
};

/** Les valeurs d'attente du gabarit, pour qui le remplit à la main. */
export const A_REMPLIR: LeDresseur = {
  pseudo: "TON PERSONNAGE",
  numero: null,
  avatar: "ADRESSE DE TON AVATAR",
};

const PLACES = 6;

function echapper(t: string): string {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** « Dresseur nº 0004 », ou les quatre zéros du gabarit.
 *
 *  QUATRE CHIFFRES, et pas le numéro tel quel : c'est la maquette
 *  `301:88`, et un « nº 4 » à côté d'un « nº 1024 » ne s'aligne pas.
 *  Au-delà de 9999, on l'écrit en entier plutôt que de le couper. */
export function numeroDeDresseur(numero: number | null): string {
  if (numero === null || !Number.isInteger(numero) || numero <= 0) return "0000";
  return String(numero).padStart(4, "0");
}

/** Dégraisse un code avant de l'écrire dans un message.
 *
 *  « Le code doit être en .min sinon ça donne trop d'espaces » —
 *  1er décembre, en regardant `/t1021`. Relevé sur le message posté :
 *  121 rafales d'espaces pour 7 436 caractères.
 *
 *  ── LA MÊME RÈGLE QUE `outils/minifier-le-code.py` ─────────────────
 *
 *  Et elle y est expliquée : « un joueur qui copie du HTML indenté
 *  dans l'éditeur Forumactif voit l'éditeur transformer une partie des
 *  retours à la ligne en `<br />`, et la carte sort trouée d'espaces.
 *  Une seule ligne ne lui laisse rien à transformer. » Le gabarit à
 *  coller passait par cet outil ; le bouton, lui, écrivait le code
 *  tel que `codeDeLaCarte` le met en forme — c'est-à-dire indenté,
 *  parce qu'il doit aussi se relire dans le dépôt.
 *
 *  UNE ESPACE, PAS ZÉRO. C'est le mot de l'outil Python, et la raison
 *  est la même : « entre deux éléments EN LIGNE, l'espace qui les
 *  sépare est du rendu ». Tout réduire à rien recollait « TON
 *  PERSONNAGE » et « Dresseur nº 0000 » en un seul mot.
 *
 *  PAS DE GARDE POUR `<pre>` ICI. L'outil Python en a une, parce qu'il
 *  dégraisse n'importe quel gabarit ; ce code-ci est écrit par un
 *  JOUEUR dans un message, et `pre` n'est pas dans la liste blanche du
 *  HTML protégé de Forumactif (doc 03 §9.6) — un test l'interdit déjà
 *  dans ce fichier. */
export function degraisser(html: string): string {
  //  LES COMMENTAIRES D'ABORD : ils contiennent des balises d'exemple,
  //  et les traiter après ferait sortir ces exemples.
  return html.replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").trim();
}

/** Le titre du sujet, quand c'est LE JOUEUR qui poste sa carte.
 *
 *  « Il faudrait aussi pré-remplir le titre : Trainer Card de Jake
 *  Dalziel » — 1er décembre, et ce sont ses mots.
 *
 *  ── POURQUOI CE N'EST PAS `titreDeLaCarte` DE L'APPLICATION ────────
 *
 *  `src/application/publier-les-cartes.ts` en a un autre — « Carte
 *  dresseur — <pseudo> » — et son commentaire dit pourquoi on n'y
 *  touche pas : « il sert aussi de filet anti-doublon, donc il doit
 *  être STABLE : changer sa forme ferait recréer un sujet à chacun ».
 *  C'est le chemin où la relève postait les cartes elle-même, et la
 *  règle du projet l'a retiré : « aucun robot ne poste la fiche de son
 *  personnage ». Le renommer casserait l'anti-doublon de l'ancien
 *  chemin pour embellir le nouveau.
 *
 *  SANS PSEUDO, PAS DE « de » TOUT SEUL : un titre « Trainer Card
 *  de » serait pire qu'un titre court. */
export function titreDuSujet(pseudo: string): string {
  const nom = pseudo.trim();
  return nom === "" ? "Trainer Card" : `Trainer Card de ${nom}`;
}

function uneCaseLibre(): string {
  return `<li class="wm-tcard__pkmn wm-tcard__pkmn--libre">
        <span class="wm-tcard__sprite"></span>
        <p class="wm-tcard__libre">Place libre</p>
      </li>`;
}

function unBadge(a: ArenePourLaCarte): string {
  //  ÉTEINT À LA POSE. Le script allume ceux qui sont gagnés et pose
  //  leur date ; une carte collée dit donc « Non obtenu » partout, ce
  //  qui est vrai d'un joueur qui vient d'arriver.
  return `<li class="wm-tcard__badge wm-tcard__badge--agagner" data-wm-badge="${
    echapper(a.type)
  }" tabindex="0">
            <span class="wm-tcard__bulle">
              <span class="wm-tcard__bulle-nom">Badge - ${echapper(a.nom)}</span>
              <span class="wm-tcard__bulle-etat">Non obtenu</span>
            </span>
          </li>`;
}

function uneFamille(
  titre: string,
  badges: readonly ArenePourLaCarte[],
  marqueur: boolean,
): string {
  //  `data-wm-tcard-badges` NE VA QUE SUR LA PREMIÈRE LISTE, celle des
  //  arènes : c'est elle que `poserLesBadges` prend pour point de
  //  départ, et deux marqueurs lui feraient repeindre deux fois.
  const m = marqueur ? " data-wm-tcard-badges" : "";
  return `<div class="wm-tcard__famille">
        <span class="wm-tcard__soustitre">${echapper(titre)}</span>
        <ul class="wm-tcard__badges"${m}>
          ${badges.map(unBadge).join("\n          ")}
        </ul>
        </div>`;
}

/** Le code de la carte, tel qu'on le colle ou qu'on l'envoie.
 *
 *  LE MÊME POUR LES DEUX USAGES : c'est le gabarit avec les valeurs
 *  d'attente, et c'est le message du bouton avec celles du joueur. Une
 *  seule fonction, donc un seul code à relire. */
export function codeDeLaCarte(
  qui: LeDresseur,
  arenes: readonly ArenePourLaCarte[],
): string {
  const colosseums = arenes.filter((a) => a.genre === "colosseum");
  const vraies = arenes.filter((a) => a.genre !== "colosseum");
  const total = vraies.length + colosseums.length;

  const familles = [uneFamille("Arènes", vraies, true)];
  //  PAS DE FAMILLE VIDE : un titre « Colosseums » sans badge dessous
  //  dirait qu'il y en a et qu'ils ne s'affichent pas.
  if (colosseums.length > 0) {
    familles.push(uneFamille("Colosseums", colosseums, false));
  }

  return `<div class="wm-tcard" data-wm-tcard>

  <div class="wm-dresseur">
    <img class="wm-dresseur__avatar" src="${echapper(qui.avatar)}" alt="" />

    <div class="wm-dresseur__infos">
      <p class="wm-dresseur__identite">
        <span class="wm-dresseur__nom">${echapper(qui.pseudo)}</span>
        <span class="wm-dresseur__numero">Dresseur nº ${numeroDeDresseur(qui.numero)}</span>
      </p>
    </div>

    <ul class="wm-tcard__compteurs">
      <li class="wm-tcard__compteur">
        <span class="wm-tcard__chiffre" data-wm-tcard-palier>1</span>
        <span class="wm-tcard__libelle">palier</span>
      </li>
      <li class="wm-tcard__compteur">
        <span class="wm-tcard__chiffre" data-wm-tcard-argent>0</span>
        <span class="wm-tcard__libelle">pokédollars</span>
      </li>
      <li class="wm-tcard__compteur">
        <span class="wm-tcard__chiffre" data-wm-tcard-compte>0 / ${total}</span>
        <span class="wm-tcard__libelle">badges</span>
      </li>
    </ul>
  </div>

  <div class="wm-tcard__corps">

    <section class="wm-tcard__bloc">
      <h4 class="wm-tcard__titre">Mon équipe</h4>
      <ul class="wm-tcard__equipe" data-wm-tcard-equipe>
        ${Array.from({ length: PLACES }, uneCaseLibre).join("\n        ")}
      </ul>
    </section>

    <section class="wm-tcard__bloc">
      <h4 class="wm-tcard__titre">Mes badges</h4>
      <div class="wm-tcard__familles">
        ${familles.join("\n        ")}
      </div>
    </section>

    <section class="wm-tcard__bloc">
      <div class="wm-tcard__dex" data-wm-tcard-dex>
        <h4 class="wm-tcard__titre">Mon Pokédex</h4>
        <p class="wm-tcard__dex-chiffres">
          <b data-wm-tcard-dex-attrapees>0</b> attrapées
          &middot; <b data-wm-tcard-dex-croisees>0</b> croisées
          sur <b data-wm-tcard-dex-total>955</b>
        </p>
        <ul class="wm-tcard__dex-grille" data-wm-tcard-dex-grille></ul>
      </div>
    </section>

  </div>
</div>`;
}

/** Les arènes d'un `data/arenes.json` déjà lu, vérifiées.
 *
 *  ON NE FAIT PAS CONFIANCE À LA FORME : le fichier traverse un
 *  `fetch` et un `JSON.parse`, et un code de carte écrit depuis une
 *  liste à moitié lue partirait dans un message que le joueur enverrait
 *  sans le relire. Une entrée sans nom ou sans type est écartée. */
export function arenesPourLaCarte(donnees: unknown): ArenePourLaCarte[] {
  if (typeof donnees !== "object" || donnees === null) return [];
  const liste = (donnees as { arenes?: unknown }).arenes;
  if (!Array.isArray(liste)) return [];
  const propres: ArenePourLaCarte[] = [];
  for (const a of liste) {
    if (typeof a !== "object" || a === null) continue;
    const x = a as Record<string, unknown>;
    if (typeof x.nom !== "string" || x.nom === "") continue;
    if (typeof x.type !== "string" || x.type === "") continue;
    propres.push({
      nom: x.nom,
      type: x.type,
      genre: typeof x.genre === "string" ? x.genre : "arene",
    });
  }
  return propres;
}
