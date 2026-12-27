// ════════════════════════════════════════════════════════════════════
//  src/navigateur/brouillon.ts
//
//  Ce que l'onglet « Écrire » fait au texte et au temps. Pur : aucun
//  DOM, aucun `fetch`, aucune horloge — l'instant arrive en argument.
//
//  Note de code `385:1005` et ses sections LE COMPTEUR, LA BARRE
//  D'OUTILS, « ENVOYER DANS LE SUJET », LES SESSIONS, LA FIN DE SESSION.
//
//  ── TROIS POINTS DE LA NOTE QUI NE SONT PLUS VRAIS ──────────────────
//
//  1. « Même fonction que côté serveur, recopiée telle quelle. » Il n'y
//     en a pas. La note date d'une époque où l'expérience venait des
//     mots ; la décision du 1er octobre l'a fait venir des dégâts, et
//     `src/domaine/experience.ts` le dit en commentaire : « Jamais aux
//     mots ». Donc rien à recopier, et le chiffre affiché n'est plus
//     « celui qui sert à l'XP » : c'est un compte de mots, utile à qui
//     écrit, et rien d'autre. Il reste présenté comme une estimation.
//
//  2. « SANS JAVASCRIPT : l'onglet affiche les brouillons en lecture. »
//     Impossible — une page HTML de Forumactif n'a aucun rendu côté
//     serveur, donc sans JavaScript il n'y a aucun `fetch`, donc aucun
//     brouillon à afficher. Contradiction B de la planche 72, tranchée :
//     une phrase qui le dit, pas une vue dégradée qui n'affichera jamais
//     rien.
//
//  3. La note se contredit sur le minuteur : `401:1232` dit « pas de
//     minuteur », `404:1215` en décrit un, avec ses durées. La seconde
//     est postérieure, donc le minuteur existe — mais la partie de
//     `401:1232` qui tient toujours est le reste : pas d'objectif de
//     mots, pas de barre de progression.
// ════════════════════════════════════════════════════════════════════

/** Les mots d'un texte en BBCode, tels que l'onglet les compte.
 *
 *  LES CITATIONS NE COMPTENT PAS, et c'est le point entier de cette
 *  fonction : répondre en citant trois paragraphes de quelqu'un d'autre
 *  n'est pas écrire trois paragraphes. Les blocs imbriqués partent avec,
 *  parce qu'une citation dans une citation est encore moins de soi.
 *
 *  Le compte est une ESTIMATION et l'interface le dit : la relève lit le
 *  message publié, pas le brouillon, et un message édité après coup est
 *  recompté. */
export function compterLesMots(texte: string): number {
  return motsDe(texte).length;
}

/** Les mots eux-mêmes — la liste, pour qui veut autre chose que le compte. */
export function motsDe(texte: string): readonly string[] {
  const sansCitations = retirerLesCitations(texte);
  //  LES BALISES PARTENT APRÈS LES CITATIONS : l'inverse effacerait les
  //  `[quote]` et laisserait leur contenu dans le compte.
  const nu = sansCitations
    .replace(/\[\/?[a-z0-9*]+(?:=[^\]]*)?\]/gi, " ")
    //  LES BALISES HTML AUSSI : la zone d'écriture met en forme (27
    //  décembre), et un `<span data-wm-voix="moi">` n'est pas un mot.
    .replace(/<(?:br|hr|\/?(?:div|p|li|ul|ol|h\d|blockquote|center))\b[^>]*>/gi, " ")
    .replace(/<\/?[a-zA-Z][^>]*>/g, "")
    .replace(/&[a-z]+;|&#\d+;/gi, " ");
  return nu.split(/\s+/).filter((m) => m !== "");
}

/** Le texte sans ses blocs de citation, imbrications comprises.
 *
 *  UNE EXPRESSION RÉGULIÈRE NE SAIT PAS COMPTER LES IMBRICATIONS, donc
 *  on les retire du plus profond vers le plus large, tant qu'il en
 *  reste. Le nombre de passes est borné : chaque passe retire au moins
 *  un bloc, et il y en a un nombre fini. */
export function retirerLesCitations(texte: string): string {
  const bloc = /\[quote(?:=[^\]]*)?\](?:(?!\[quote)[\s\S])*?\[\/quote\]/gi;
  let avant = texte;
  for (let passe = 0; passe < 32; passe++) {
    const apres = avant.replace(bloc, " ");
    if (apres === avant) return apres;
    avant = apres;
  }
  return avant;
}

// ── LA BARRE D'OUTILS ──────────────────────────────────────────────

/** Un bouton de la barre : ce qu'il écrit autour du texte choisi. */
export type Outil = {
  readonly nom: string;
  readonly mot: string;
  readonly ouvre: string;
  readonly ferme: string;
};

/** Les sept outils, et pas trente.
 *
 *  « L'éditeur complet reste celui du forum » — ce qui est ici est ce
 *  dont on a besoin pour écrire une scène sans quitter la page : les
 *  quatre formes du texte, la citation parce qu'on répond, le centrage
 *  parce que les RP s'en servent pour les en-têtes, et le lien.
 *
 *  DU BBCODE, PAS DU HTML : c'est ce que le formulaire de Forumactif
 *  attend, et il échappe le HTML qu'on lui donne. */
export const OUTILS: readonly Outil[] = [
  { nom: "gras", mot: "G", ouvre: "[b]", ferme: "[/b]" },
  { nom: "italique", mot: "I", ouvre: "[i]", ferme: "[/i]" },
  { nom: "souligne", mot: "S", ouvre: "[u]", ferme: "[/u]" },
  { nom: "barre", mot: "B", ouvre: "[strike]", ferme: "[/strike]" },
  { nom: "citation", mot: "«»", ouvre: "[quote]", ferme: "[/quote]" },
  { nom: "centre", mot: "≡", ouvre: "[center]", ferme: "[/center]" },
  { nom: "lien", mot: "⚯", ouvre: "[url=]", ferme: "[/url]" },
];

/** Le texte après un clic sur un outil, et où remettre le curseur.
 *
 *  LA SÉLECTION EST RENDUE AVEC, parce qu'un éditeur qui perd le curseur
 *  à chaque clic de gras fait écrire ailleurs. Sans sélection, les deux
 *  balises sont posées et le curseur va entre elles : c'est ce qu'on
 *  attend quand on clique avant de taper. */
export function poserLOutil(
  texte: string,
  outil: Outil,
  de: number,
  a: number,
): { readonly texte: string; readonly de: number; readonly a: number } {
  const debut = Math.max(0, Math.min(de, texte.length));
  const fin = Math.max(debut, Math.min(a, texte.length));
  const choisi = texte.slice(debut, fin);
  const neuf = texte.slice(0, debut) + outil.ouvre + choisi + outil.ferme +
    texte.slice(fin);
  //  Avec une sélection, on la garde choisie — pour pouvoir enchaîner
  //  gras puis italique sans re-sélectionner.
  const ouvert = debut + outil.ouvre.length;
  return { texte: neuf, de: ouvert, a: ouvert + choisi.length };
}

// ── « ENVOYER DANS LE SUJET » ──────────────────────────────────────

/** L'adresse du formulaire natif, pré-rempli par le navigateur.
 *
 *  LE BOUTON NE POSTE PAS. Il ouvre le formulaire de Forumactif et y
 *  écrit le corps ; le joueur relit et envoie. « Il pourrait poster, il
 *  a les identifiants. Mais la fiche serait signée d'un robot, le joueur
 *  ne pourrait plus l'éditer lui-même, et ce n'est plus sa page. »
 *
 *  Le corps NE VA PAS dans l'adresse : un message de RP dépasse de loin
 *  ce qu'une URL supporte, et il finirait dans les journaux du serveur.
 *  Il est posé dans le champ après l'ouverture. */
export const FORUM_DE_DEPART = 45;

export function adresseDuFormulaire(
  sujetId: number | null,
  forumId?: number | null,
): string | null {
  if (sujetId === null) {
    //  LE FORUM CHOISI, OU CELUI DE DÉPART. « Pouvoir ouvrir un nouveau
    //  sujet et sélectionner l'endroit où on veut le poster dans le
    //  forum. » — 1er décembre. Sans choix, on garde le comportement
    //  d'avant : le formulaire s'ouvre, et le joueur déplace le menu
    //  lui-même.
    const ou = forumId !== undefined && forumId !== null &&
        Number.isInteger(forumId) && forumId > 0
      ? forumId
      : FORUM_DE_DEPART;
    return `/post?mode=newtopic&f=${ou}`;
  }
  if (!Number.isInteger(sujetId) || sujetId <= 0) return null;
  return `/post?t=${sujetId}&mode=reply`;
}

// ── OÙ ÇA PART ─────────────────────────────────────────────────────
//
//  « Pouvoir ouvrir un nouveau sujet et sélectionner l'endroit où on
//  veut le poster dans le forum. » — 1er décembre.
//
//  DEUX FICHIERS, PARCE QU'IL Y A DEUX VÉRITÉS, et c'est déjà la règle
//  du tag de lieu : `carte.json` sait ce qu'est un lieu de Rhode —
//  zone, ville, ligue — et `forums.json` ne porte que ce qui n'en est
//  pas un. Recopier les vingt-six premiers dans le second ferait deux
//  listes pour une même vérité, et la seconde serait fausse le jour où
//  une zone bouge.

/** Un endroit où un nouveau sujet peut aller. */
export type Destination = {
  readonly forumId: number;
  readonly nom: string;
  /** Le mot de la famille — « zone sauvage », « ville », « ligue »… Il
   *  groupe la liste, et il vient de `forums.json`. */
  readonly famille: string;
};

//  L'ORDRE DES FAMILLES EST CELUI DE LA CARTE : on écrit surtout dans
//  les zones et les villes, et le reste du monde vient après. Une
//  famille inconnue tombe à la fin plutôt que de disparaître.
const RANG: readonly string[] = [
  "zone sauvage",
  "ville",
  "ligue",
  "reste du monde",
  "voyage dans le temps",
  "réseaux sociaux",
  "sms",
];

/** La liste des destinations, lue des deux fichiers de données.
 *
 *  TOUT CE QUI N'EST PAS RECONNU EST ÉCARTÉ EN SILENCE : un lieu sans
 *  `forumId`, une famille sans mot. La liste reste utilisable, et un
 *  manque se voit — l'endroit n'est pas proposé — au lieu de poser un
 *  numéro de forum au hasard. */
export function destinationsDepuis(
  carte: unknown,
  forums: unknown,
): readonly Destination[] {
  const mots = (forums as { mots?: Record<string, string> } | null)?.mots ?? {};
  const vues = new Set<number>();
  const liste: Destination[] = [];
  const prendre = (brut: unknown) => {
    const o = brut as { forumId?: unknown; nom?: unknown; type?: unknown };
    if (typeof o.forumId !== "number" || !Number.isInteger(o.forumId)) return;
    if (typeof o.nom !== "string" || o.nom === "") return;
    if (typeof o.type !== "string") return;
    const famille = mots[o.type];
    if (famille === undefined) return;
    if (vues.has(o.forumId)) return;
    vues.add(o.forumId);
    liste.push({ forumId: o.forumId, nom: o.nom, famille });
  };
  for (const l of (carte as { lieux?: unknown[] } | null)?.lieux ?? []) prendre(l);
  for (const f of (forums as { hors_carte?: unknown[] } | null)?.hors_carte ?? []) {
    prendre(f);
  }
  const rang = (d: Destination) => {
    const i = RANG.indexOf(d.famille);
    return i === -1 ? RANG.length : i;
  };
  return liste.sort((a, b) => rang(a) - rang(b) || a.nom.localeCompare(b.nom, "fr"));
}

/** Les familles présentes, dans l'ordre où elles s'affichent. */
export function famillesDe(
  liste: readonly Destination[],
): readonly string[] {
  const vues: string[] = [];
  for (const d of liste) if (!vues.includes(d.famille)) vues.push(d.famille);
  return vues;
}

/** Ce que l'écran dit de la destination choisie.
 *
 *  UNE PHRASE, PAS UN NUMÉRO : « Monts Enneigés » est ce que la
 *  personne a choisi ; `f=103` est ce que Forumactif en fait. Et quand
 *  le forum n'est plus dans la liste — déplacé, supprimé là-bas — on le
 *  dit au lieu de faire comme si. */
export function direLaDestination(
  sujetId: number | null,
  forumId: number | null,
  liste: readonly Destination[],
): string {
  if (sujetId !== null) return `Réponse dans le sujet ${sujetId}`;
  if (forumId === null) return "Nouveau sujet — le forum n'est pas encore choisi";
  const d = liste.find((x) => x.forumId === forumId);
  return d === undefined
    ? `Nouveau sujet dans le forum ${forumId}, que le carnet ne connaît pas`
    : `Nouveau sujet dans ${d.nom}`;
}

// ── LES SESSIONS ───────────────────────────────────────────────────

/** Une session d'écriture, telle qu'elle vit dans le navigateur.
 *
 *  L'HEURE DE FIN, PAS UN COMPTE À REBOURS. Un `setInterval` qui
 *  décrémente s'égare dès que l'onglet passe en arrière-plan — les
 *  navigateurs ralentissent les minuteries des onglets cachés. En
 *  gardant l'instant de fin, l'affichage se recalcule juste, même après
 *  dix minutes dans un autre onglet.
 *
 *  `motsAuDebut` est ce qui rend le bilan honnête : « le bilan compte
 *  les mots écrits pendant la session, pas le total du message ». */
export type Session = {
  /** Quand elle commence. Égal à l'instant du clic pour une session
   *  lancée tout de suite ; plus tard pour une session PROGRAMMÉE. */
  readonly debutLe: number;
  readonly finLe: number;
  /** Les mots au moment du DÉBUT, pas du clic. Une session programmée
   *  dans dix minutes ne doit pas compter ce qu'on écrit en
   *  l'attendant — sinon le bilan de fin est faux, et il l'est dans le
   *  sens flatteur, ce qui est pire. Nul tant qu'elle n'a pas
   *  commencé. */
  readonly motsAuDebut: number | null;
};

/** Où en est une session : avant, pendant, après. */
export type EtatDeSession = "attente" | "en-cours" | "finie";

export function etatDeLaSession(s: Session, maintenant: number): EtatDeSession {
  if (maintenant < s.debutLe) return "attente";
  return maintenant >= s.finLe ? "finie" : "en-cours";
}

/** Les durées proposées, en minutes. Plus une saisie libre, côté page. */
export const DUREES: readonly number[] = [15, 30, 45, 60];

export const DUREE_MIN = 1;
export const DUREE_MAX = 240;

/** Une session qui commence. `null` si la durée n'a pas de sens.
 *
 *  LA BORNE HAUTE N'EST PAS DE LA MÉFIANCE : une saisie libre reçoit un
 *  jour des `99999`, et une session de soixante-neuf jours n'est pas une
 *  session — c'est un minuteur qu'on ne peut plus arrêter autrement
 *  qu'en vidant son navigateur. */
export function commencerUneSession(
  minutes: number,
  mots: number,
  maintenant: number,
): Session | null {
  return programmerUneSession(minutes, 0, mots, maintenant);
}

/** Le délai le plus long qu'on accepte avant un départ : douze heures.
 *
 *  Au-delà, ce n'est plus « je m'y mets à la prochaine heure ronde »,
 *  c'est un réveil pour demain — et un réveil que seule cette page
 *  tient ne sonnerait pas, puisqu'elle sera fermée. */
export const ATTENTE_MAX_MIN = 720;

/** Une session qui commence DANS `dansMinutes`, et dure `minutes`.
 *
 *  « Ce serait bien de pouvoir programmer une session dans X min par
 *  exemple. Ou à la prochaine heure ronde » — 1er décembre, et c'est
 *  ce que fait le bot de sprint de Discord : on annonce, les gens se
 *  préparent, et ça part ensemble.
 *
 *  `motsAuDebut` RESTE NUL TANT QU'ELLE N'A PAS COMMENCÉ : c'est au
 *  départ qu'on relève le compteur, pas à l'annonce. */
export function programmerUneSession(
  minutes: number,
  dansMinutes: number,
  mots: number,
  maintenant: number,
): Session | null {
  if (!Number.isFinite(minutes) || !Number.isFinite(dansMinutes)) return null;
  const m = Math.round(minutes);
  const attente = Math.round(dansMinutes);
  if (m < DUREE_MIN || m > DUREE_MAX) return null;
  if (attente < 0 || attente > ATTENTE_MAX_MIN) return null;
  const debutLe = maintenant + attente * 60_000;
  return {
    debutLe,
    finLe: debutLe + m * 60_000,
    motsAuDebut: attente === 0 ? Math.max(0, mots) : null,
  };
}

/** La session, relevée au moment où elle démarre vraiment.
 *
 *  À appeler une fois, au passage de « attente » à « en cours ». */
export function demarrer(s: Session, mots: number): Session {
  return { ...s, motsAuDebut: Math.max(0, mots) };
}

/** Combien de minutes jusqu'à la prochaine heure ronde.
 *
 *  JAMAIS ZÉRO : pile à l'heure, la prochaine est dans soixante
 *  minutes. Un « départ dans 0 minute » annoncé comme programmé
 *  partirait avant que le joueur ait lâché la souris.
 *
 *  `pas` permet les demi-heures : 30 donne la prochaine demie ou la
 *  prochaine heure, selon la plus proche. */
export function jusquALHeureRonde(maintenant: number, pas = 60): number {
  const d = new Date(maintenant);
  const minutes = d.getMinutes() + d.getSeconds() / 60 + d.getMilliseconds() / 60_000;
  const reste = pas - (minutes % pas);
  return Math.ceil(reste === 0 ? pas : reste);
}

/** Ce qu'il reste, en secondes, jamais négatif. */
export function restantEnSecondes(s: Session, maintenant: number): number {
  return Math.max(0, Math.ceil((s.finLe - maintenant) / 1000));
}

export function sessionFinie(s: Session, maintenant: number): boolean {
  return maintenant >= s.finLe;
}

/** Ce qu'il reste AVANT le départ d'une session programmée. */
export function avantLeDepartEnSecondes(s: Session, maintenant: number): number {
  return Math.max(0, Math.ceil((s.debutLe - maintenant) / 1000));
}

/** `25:00`, et `1:05:00` au-delà de l'heure.
 *
 *  PAS DE `padStart` SUR LES HEURES : `01:05:00` pour une session d'une
 *  heure se lit comme une horloge, et on cherche une durée. */
export function direLeTemps(secondes: number): string {
  const s = Math.max(0, Math.floor(secondes));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const deux = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${deux(m)}:${deux(r)}` : `${m}:${deux(r)}`;
}

/** Les mots écrits PENDANT la session. Jamais négatif : effacer un
 *  paragraphe ne doit pas afficher « −80 mots » à quelqu'un qui vient
 *  de retravailler son texte. */
export function motsDeLaSession(s: Session, motsMaintenant: number): number {
  //  PAS ENCORE COMMENCÉE : zéro, et pas le total du message. Compter
  //  depuis un début qui n'a pas eu lieu afficherait « 340 mots
  //  écrits » à quelqu'un qui attend que sa session démarre.
  if (s.motsAuDebut === null) return 0;
  return Math.max(0, motsMaintenant - s.motsAuDebut);
}

// ── LES OBJECTIFS DE MOTS ───────────────────────────────────────────
//
//  « Ce serait bien d'avoir des objectifs de mots si on veut en
//  rajouter pour ce rp, pour ce jour, pour cette semaine ou ce
//  mois-ci. » — 1er décembre.

/** Les quatre portées, dans l'ordre où elles se lisent. */
export const PORTEES = ["rp", "jour", "semaine", "mois"] as const;
export type Portee = typeof PORTEES[number];

export const PORTEES_ECRITES: Readonly<Record<Portee, string>> = {
  rp: "Ce RP",
  jour: "Aujourd'hui",
  semaine: "Cette semaine",
  mois: "Ce mois-ci",
};

/** Où en est une jauge, de 0 à 1. Bornée en haut : une barre qui
 *  dépasse son cadre ne dit rien de plus que « c'est fait », et le
 *  chiffre, lui, montre le dépassement. */
export function partDeLObjectif(faits: number, cible: number): number {
  if (!Number.isFinite(cible) || cible <= 0) return 0;
  return Math.min(1, Math.max(0, faits / cible));
}

/** La phrase d'une jauge.
 *
 *  SANS OBJECTIF, ON DIT QUAND MÊME CE QUI EST ÉCRIT : c'est la
 *  statistique qu'elle demandait, et elle vaut sans cible.
 *  AVEC, on dit les deux, et on félicite quand c'est atteint — une
 *  barre pleine sans un mot se remarque moins qu'on ne croit. */
export function direLObjectif(
  faits: number,
  cible: number | null,
): string {
  const mots = `${faits} mot${faits > 1 ? "s" : ""}`;
  if (cible === null || cible <= 0) return mots;
  if (faits >= cible) return `${mots} — objectif atteint (${cible})`;
  return `${faits} / ${cible} mots`;
}

/** Un objectif saisi à la main, ou `null` s'il n'a pas de sens.
 *
 *  ZÉRO EFFACE L'OBJECTIF, et c'est voulu : c'est le geste évident
 *  pour « je n'en veux plus », et plus simple qu'une croix de plus. */
export function lireUnObjectif(brut: string): number | null {
  const n = Number(brut.trim().replace(/\s/g, ""));
  if (!Number.isFinite(n)) return null;
  const e = Math.round(n);
  if (e <= 0) return 0;
  return e > 1_000_000 ? null : e;
}

// ── LA PASSATION : DU CARNET À LA RÉPONSE RAPIDE ────────────────────
//
//  « Le mieux, ce serait que quand on clique sur "envoyer", ça
//  copie/colle ce qu'on a dans le bloc d'édition, ça le colle dans le
//  bloc de réponse rapide et on a les options habituelles en dessous. »
//  — 1er décembre.
//
//  C'EST LA MEILLEURE IDÉE DES DEUX, et pas un repli : les options
//  habituelles — faire apparaître, fouiller, combattre — vivent sous la
//  réponse rapide du sujet, avec la relève derrière. Les refaire dans le
//  carnet aurait donné deux barres à tenir d'accord, et la seconde
//  aurait menti le jour où la première change.
//
//  ── POURQUOI PAS L'ADRESSE, ET PAS LE PRESSE-PAPIERS SEUL ───────────
//
//  L'adresse : un message de RP dépasse de loin ce qu'une URL supporte,
//  et il finirait dans les journaux du serveur. Le presse-papiers : il
//  faut coller à la main, et il arrive qu'il refuse sans le dire. On
//  passe donc par `localStorage` — MÊME ORIGINE, le carnet et le sujet
//  sont deux pages du même forum —, et le presse-papiers reste en
//  doublure : si la passation échoue, le texte est quand même quelque
//  part.
//
//  ── ELLE PÉRIME, ET ELLE NE SERT QU'UNE FOIS ────────────────────────
//
//  Un texte qui ressurgirait trois jours plus tard dans un formulaire
//  qu'on vient d'ouvrir serait un défaut, pas un service. Dix minutes,
//  et la clé est effacée dès qu'elle est posée.

export const CLEF_PASSATION = "wm.carnet.passation";
export const PASSATION_VALIDE_MS = 10 * 60_000;

/** Ce que le carnet laisse derrière lui, et que le sujet vient prendre. */
export type Passation = {
  /** Le sujet où ça va, ou nul pour un nouveau sujet. */
  readonly sujet: number | null;
  /** Le forum du nouveau sujet. Nul pour une réponse. */
  readonly forum: number | null;
  readonly titre: string;
  readonly corps: string;
  readonly quand: number;
};

export function ecrirePassation(p: Passation): string {
  return JSON.stringify(p);
}

/** La passation, si elle est lisible, fraîche, et qu'elle porte un
 *  texte.
 *
 *  TOUT CE QUI N'EST PAS RECONNU REND NUL, et la page continue comme si
 *  de rien n'était : c'est du contenu de `localStorage`, qu'une
 *  version plus vieille du script a pu écrire autrement. */
export function lirePassation(
  brut: string | null,
  maintenant: number,
): Passation | null {
  if (brut === null || brut === "") return null;
  let o: unknown;
  try {
    o = JSON.parse(brut);
  } catch {
    return null;
  }
  const p = o as Partial<Passation> | null;
  if (p === null || typeof p !== "object") return null;
  if (typeof p.corps !== "string" || p.corps.trim() === "") return null;
  if (typeof p.quand !== "number" || !Number.isFinite(p.quand)) return null;
  //  PÉRIMÉE, ET AUSSI VENUE DU FUTUR : une horloge remise à l'heure
  //  entre les deux pages donnerait un `quand` plus grand que
  //  maintenant, et une passation immortelle.
  const age = maintenant - p.quand;
  if (age < -60_000 || age > PASSATION_VALIDE_MS) return null;
  const entier = (v: unknown): number | null =>
    typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;
  return {
    sujet: entier(p.sujet),
    forum: entier(p.forum),
    titre: typeof p.titre === "string" ? p.titre : "",
    corps: p.corps,
    quand: p.quand,
  };
}

/** Est-ce que cette passation est pour CETTE page ?
 *
 *  LA QUESTION COMPTE : on ne pose pas le texte d'un RP dans le premier
 *  formulaire qui passe. Une réponse ne se pose que dans son sujet, un
 *  nouveau sujet que dans son forum — et, si le forum n'était pas
 *  choisi, dans n'importe quel formulaire de création, puisque c'est
 *  bien là qu'on voulait aller. */
export function passationPourIci(
  p: Passation,
  ici: { readonly sujet?: number | null; readonly forum?: number | null },
): boolean {
  if (p.sujet !== null) return ici.sujet === p.sujet;
  if (ici.forum === undefined || ici.forum === null) return false;
  return p.forum === null || p.forum === ici.forum;
}

/** Où le bouton « Envoyer » emmène : le SUJET pour une réponse — c'est
 *  là qu'est la réponse rapide et ses options —, le formulaire de
 *  création pour un nouveau sujet, qui n'en a pas d'autre. */
export function adresseDeDepart(
  sujetId: number | null,
  forumId: number | null,
): string | null {
  if (sujetId === null) return adresseDuFormulaire(null, forumId);
  if (!Number.isInteger(sujetId) || sujetId <= 0) return null;
  return `/t${sujetId}-`;
}

// ── LES OPTIONS DU CARNET ──────────────────────────────────────────
//
//  « Ce serait bien aussi de pouvoir "faire apparaître", combattre,
//  fouiller, avoir les mêmes options que dans un sujet. » — 1er
//  décembre, et « tu fais les 2 ».
//
//  ── LES DEUX VOIES NE SE CONTREDISENT PAS, ET C'EST LE POINT ────────
//
//  Le carnet écrit le bloc `[[WM-ACTION:…]]` DANS le texte, et c'est
//  exactement ce que la barre du sujet lit pour s'ouvrir sur l'état du
//  message (« la barre suit donc le texte »). Le texte posé dans la
//  réponse rapide arrive donc avec son option déjà cochée en bas de
//  page : une seule vérité, écrite une fois, lue deux fois.
//
//  ── CE QUI RESTE DANS LE SUJET, ET POURQUOI ─────────────────────────
//
//  LES CINQ OPTIONS DE COMBAT. Elles demandent un combat ouvert — c'est
//  `mon_combat` qui le dit — et laquelle : attaquer AVEC QUOI, lancer
//  QUELLE ball, envoyer QUI. Le carnet ne connaît ni le combat ni le
//  tour, et un bouton qui propose une attaque que le serveur refusera
//  est pire que pas de bouton. Elles s'affichent où elles ont un sens :
//  sous la réponse rapide du sujet, là où le texte arrive.

/** Où va le texte, en famille de forum — « zone sauvage », « ville »…
 *  Nul quand on ne peut pas le savoir : un lien collé vers un sujet que
 *  la relève n'a jamais vu passer n'a pas de forum connu.
 *
 *  NUL N'EST UN RÉSULTAT NORMAL, et l'écran le dit plutôt que de
 *  deviner : les options de zone n'ont de sens que dans une zone, et en
 *  proposer ailleurs ferait écrire un bloc que la relève ne lira jamais
 *  — elle ne parcourt que les zones. */
export function familleOuVaLeTexte(
  sujetId: number | null,
  forumId: number | null,
  rps: readonly { readonly sujetId: number; readonly forumId: number | null }[],
  destinations: readonly Destination[],
): string | null {
  const ou = sujetId === null
    ? forumId
    : rps.find((x) => x.sujetId === sujetId)?.forumId ?? null;
  if (ou === null) return null;
  return destinations.find((d) => d.forumId === ou)?.famille ?? null;
}

/** Les deux options que le carnet peut proposer sans mentir, plus « ne
 *  rien faire ». Les mots sont ceux de la barre du sujet, au caractère
 *  près : deux écrans qui nomment la même chose autrement font croire à
 *  deux choses différentes. */
export const OPTIONS_DU_CARNET: readonly {
  readonly cle: "rien" | "chercher" | "fouiller";
  readonly libelle: string;
}[] = [
  { cle: "rien", libelle: "Ne rien faire" },
  { cle: "chercher", libelle: "Faire apparaître un Pokémon" },
  { cle: "fouiller", libelle: "Fouiller la zone" },
];
