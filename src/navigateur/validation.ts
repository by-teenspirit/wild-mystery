// ════════════════════════════════════════════════════════════════════
//  src/navigateur/validation.ts
//
//  Le message que le staff poste pour valider un personnage.
//
//  « Y'a pas vraiment de bouton valider. On va dans la fiche, on poste
//  un message de validation. On déplace sa fiche dans les "validées",
//  on lui ajoute la couleur de son groupe — et il manque l'étape
//  d'après : recenser toutes ses infos. » — 30 novembre.
//
//  CE FICHIER EST L'ÉTAPE D'APRÈS. Le geste du staff ne change pas : il
//  poste toujours un message. Ce message devient le recensement.
//
//  ── CE QUE LE MESSAGE NE PORTE PAS, ET POURQUOI ─────────────────────
//
//  Il ne porte PAS les données de la fiche, alors que c'était la
//  première idée. Mesuré le 30 novembre sur t1017 : un message posté
//  conserve les balises propres de la fiche —
//
//      <wmf-metier>, <wmf-origine>, <wmf-statut>, <wmf-naissance>,
//      <wmf-s-espece>, <wmf-s-surnom>, <wmf-s-talent>, <wmf-s-id>,
//      <wmf-j-groupe>, <wmf-avatar>, <wmf-j-tcard>…
//
//  Forumactif ne les mange pas. **La fiche postée est donc déjà lisible
//  champ par champ**, et la relève ira la lire dans le premier message
//  du sujet plutôt que dans une copie. Recopier les quinze valeurs dans
//  le message de validation aurait créé une seconde vérité qui dérive à
//  la première correction de fiche — c'est le défaut du sommaire des
//  annexes, qu'on a déjà payé une fois.
//
//  ── ET SURTOUT : PAS DE COURRIEL ────────────────────────────────────
//
//  Le sujet de présentation est PUBLIC. L'adresse d'une joueuse n'a
//  rien à y faire, et aucune commodité ne vaut ça. Elle reste où elle
//  est aujourd'hui — saisie par le staff, dans la zone staff.
//
//  Ce n'est pas un trou dans l'automatisation, c'est la nature de la
//  donnée : « c'est toi qui la certifies, il n'y a aucune preuve côté
//  forum » (doc 96). Une décision humaine ne s'automatise pas, elle se
//  place au bon endroit.
//
//  ── CE QU'IL PORTE DONC ─────────────────────────────────────────────
//
//  Trois choses, et c'est tout :
//
//  · le verbe, pour que la relève sache qu'il s'agit d'une validation ;
//  · le LIEU DE VIE, parce que la fiche ne le demande nulle part — et
//    c'est celui du personnage, pas de la joueuse : public sans gêne ;
//  · ce que le staff veut dire, en toutes lettres.
// ════════════════════════════════════════════════════════════════════

import type { Fiche } from "./fiche.ts";

/** Le verbe de la validation, dans la grammaire des actions.
 *
 *  `[[WM-ACTION:<verbe>]]` est déjà le chemin par lequel un bouton
 *  demande quelque chose à la relève — c'est celui de la clôture et des
 *  cinq verbes du combat. On s'y range plutôt que d'inventer un second
 *  marqueur : un format de plus est un format de plus à tenir.
 *
 *  SANS ARGUMENT, et c'est ce qui permet de s'y ranger : la grammaire
 *  n'accepte que `[a-z0-9-]` après le verbe, ce qui exclut un métier,
 *  une adresse ou un lieu accentué. Tout ce qui a une forme libre est
 *  donc ailleurs — dans la fiche, que la relève sait lire. */
export const VERBE = "valider";

/** Le bloc, tel qu'il est écrit dans le message. */
export function blocDeValidation(): string {
  return `[[WM-ACTION:${VERBE}]]`;
}

/** Ce que le staff ajoute de sa main, parce que la fiche ne le dit pas. */
export type ComplementDuStaff = {
  /** Où vit le personnage. La fiche demande la ville d'ORIGINE, jamais
   *  où il habite aujourd'hui — et le répertoire a une colonne pour
   *  ça. C'est la seule donnée du recensement qui n'a aucune source. */
  readonly lieuDeVie: string;
};

/** Une ligne du message : son étiquette, et ce qu'elle contient. */
export type LigneDeValidation = {
  readonly etiquette: string;
  readonly valeur: string;
  /** Vrai quand la valeur manque et que le staff doit la poser. */
  readonly aRemplir?: true;
};

/** L'invite posée quand la fiche ne dit rien. ELLE NE RESSEMBLE PAS À
 *  UNE VALEUR : un « — » se relit comme une réponse, et finirait dans
 *  le répertoire. */
const A_REMPLIR = "à compléter";

/** Ce que la fiche dit du personnage, en clair, pour que le staff le
 *  relise avant d'envoyer.
 *
 *  ── POURQUOI LE MONTRER PUISQUE LA RELÈVE LIT LA FICHE ──────────────
 *
 *  Parce que le staff valide en regardant quelque chose, et que ce
 *  quelque chose doit être ce que la machine retiendra. Un récapitulatif
 *  qui n'est pas la source serait un mensonge confortable ; celui-ci est
 *  la source, relue et affichée. Si une ligne est vide ici, elle sera
 *  vide dans le répertoire, et ça se voit AVANT d'envoyer.
 *
 *  C'est le même raisonnement que le signalement : on montre pour faire
 *  relire, pas pour faire joli. */
export function lignesDeValidation(
  f: Fiche,
  c: ComplementDuStaff,
): LigneDeValidation[] {
  const dit = (v: string | undefined): string => {
    const t = (v ?? "").trim();
    return t === "" ? A_REMPLIR : t;
  };
  const ligne = (etiquette: string, v: string | undefined): LigneDeValidation => {
    const valeur = dit(v);
    return valeur === A_REMPLIR ? { etiquette, valeur, aRemplir: true } : { etiquette, valeur };
  };

  return [
    ligne("NOM", f.nom),
    ligne("GROUPE", f.joueur["j-groupe"]),
    ligne("ÂGE", f.identite.naissance),
    ligne("ORIGINE", f.identite.origine),
    ligne("LIEU DE VIE", c.lieuDeVie),
    ligne("STATUT", f.identite.statut),
    ligne("MÉTIER", f.identite.metier),
    ligne("AVATAR", f.avatar),
    //  LE STARTER EST UNE SEULE LIGNE, et c'est volontaire : espèce,
    //  surnom et talent ne se décident pas séparément. Trois lignes
    //  dont deux vides pour un personnage sans starter diraient trois
    //  oublis au lieu d'un seul choix.
    ligne("PREMIER POKÉMON", starterEnClair(f)),
  ];
}

/** « Malosse, surnommé Suie, talent Flamme ». Vide s'il n'y a pas de
 *  starter — un personnage peut arriver sans. */
export function starterEnClair(f: Fiche): string {
  const s = f.starter;
  if (s === null) return "";
  const espece = s.espece.trim();
  if (espece === "") return "";
  const morceaux = [espece];
  if (s.surnom.trim() !== "") morceaux.push(`surnommé ${s.surnom.trim()}`);
  if (s.talent.trim() !== "") morceaux.push(`talent ${s.talent.trim()}`);
  return morceaux.join(", ");
}

/** Reste-t-il quelque chose à compléter ? Le bouton d'envoi s'en sert
 *  pour le dire avant, plutôt que de laisser partir un recensement
 *  troué. */
export function ceQuiManque(lignes: readonly LigneDeValidation[]): string[] {
  return lignes.filter((l) => l.aRemplir === true).map((l) => l.etiquette);
}

/** Le titre et le sous-titre du message, repris de ce que le staff
 *  écrit déjà à la main. */
export const TITRE = "Présentation validée";

/** Le message, habillé du code des fiches.
 *
 *  ── LES MÊMES BRIQUES QUE LE SIGNALEMENT ────────────────────────────
 *
 *  `.wmf`, `.wmf__tete`, `.wmf__champ` et `<y>`. Elles sont dans la
 *  feuille, vues sur chaque présentation, et le signalement les emploie
 *  déjà pour la même raison : un message du staff qui s'habille
 *  autrement aurait l'air de venir d'ailleurs.
 *
 *  ── LE BLOC EST EN DERNIER, ET EN TEXTE ─────────────────────────────
 *
 *  Pas caché, pas dans un attribut : en toutes lettres, à la fin. C'est
 *  ce qui le rend relisable dans dix ans, et c'est la règle qu'on tient
 *  depuis `[cloture]` — « Forumactif ne connaît pas cette balise, donc
 *  elle traverse l'éditeur sans être transformée ».
 *
 *  ── CE QUI MANQUE EST ÉCRIT COMME MANQUANT ──────────────────────────
 *
 *  Une ligne « à compléter » part dans le message si le staff l'envoie
 *  sans la remplir. C'est voulu : un trou qu'on voit se répare, un trou
 *  qu'on masque se découvre dans le répertoire trois semaines plus
 *  tard. Le bouton le dit avant d'envoyer, et le message le dit après.
 */
export function messageDeValidation(
  lignes: readonly LigneDeValidation[],
  mot = "",
): string {
  const tete = `<div class="wmf__tete"><div class="wmf__titre">${echapper(TITRE)}</div></div>`;
  const champs = lignes.map((l) =>
    `<div class="wmf__champ"><y>${echapper(l.etiquette)} :</y><span>${
      echapper(l.valeur)
    }</span></div>`
  ).join("");
  const phrase = mot.trim() === "" ? "" : `<p class="wmf__mot">${echapper(mot.trim())}</p>`;
  return `<div class="wmf wmf--validation">${tete}${phrase}${champs}<p class="wmf__bloc">${blocDeValidation()}</p></div>`;
}

function echapper(t: string): string {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
