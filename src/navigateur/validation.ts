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
//  ── ET PAS DE RÉCAPITULATIF NON PLUS ────────────────────────────────
//
//  « On ne recap pas les informations du joueur normalement quand on
//  valide sa fiche. Est-ce que, si on fait ça, ça permet de remplir le
//  répertoire, la trainer card, son carnet ? » — 30 novembre.
//
//  NON, ET C'ÉTAIT LA BONNE QUESTION. Vérifié fonction par fonction :
//  `carte_dresseur()` ne lit rien de la fiche — pseudo, groupe, palier,
//  pokédollars, badges et équipe viennent tous de la base. Le pokédex
//  et l'équipe sont déjà branchés par le `starter` de la 0043. Le
//  carnet dépend du courriel, que personne d'autre qu'elle ne peut
//  certifier. Seul le répertoire a besoin des champs de la fiche — et
//  la relève ira les lire dans la fiche, pas dans une copie.
//
//  Le récapitulatif ne servait donc qu'à faire relire un humain, et ce
//  n'est pas l'habitude du staff. Il est retiré du message. CE QU'IL
//  APPORTAIT DE VRAIMENT UTILE RESTE : le panneau dit ce que la fiche
//  ne dit pas, AVANT d'écrire, là où ça se répare.
//
//  ── ET LE LIEU DE VIE RESTE DANS LE SIGNALEMENT ─────────────────────
//
//  Il y est déjà : le formulaire de t50 le demande au joueur, qui est
//  le mieux placé pour le savoir. Le demander une seconde fois au staff
//  serait lui faire recopier une réponse qu'il a sous les yeux.
//
//  ── CE QU'IL PORTE DONC ─────────────────────────────────────────────
//
//  Deux choses, et c'est tout : le verbe, pour que la relève sache
//  qu'il y a quelqu'un à recenser, et ce que le staff veut dire.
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
export function lignesDeValidation(f: Fiche): LigneDeValidation[] {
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

/*  `echapper` EST PARTI AVEC LE RÉCAPITULATIF, et c'est la bonne
    nouvelle : « on ne recap pas les informations du joueur quand on
    valide sa fiche » a retiré le seul endroit qui écrivait du HTML
    ici. Le message ne pose plus que du texte et un bloc. Il n'y a
    donc plus rien à échapper, et une fonction qui ne sert plus est
    une porte ouverte sur le prochain qui croira qu'elle protège. */

/** Le message, tel que le bouton l'écrit.
 *
 *  ── CE QU'IL N'Y A PAS DEDANS ───────────────────────────────────────
 *
 *  Pas de récapitulatif : il ne servait à aucune machine (voir
 *  l'en-tête), et le staff ne recape pas. Pas de lieu de vie : il est
 *  déjà dans le signalement du joueur. Pas de courriel : le sujet est
 *  public.
 *
 *  Reste le mot du staff, s'il en a un, et le bloc. C'est peu, et
 *  c'est exactement ce qui sert.
 *
 *  ── LE BLOC EST EN TEXTE, EN DERNIER ────────────────────────────────
 *
 *  Pas caché, pas dans un attribut. C'est la règle tenue depuis
 *  `[cloture]` : « Forumactif ne connaît pas cette balise, donc elle
 *  traverse l'éditeur sans être transformée », et elle reste lisible
 *  dans l'archive dix ans plus tard. */
export function messageDeValidation(mot = ""): string {
  const phrase = mot.trim();
  return phrase === "" ? blocDeValidation() : `${phrase}\n\n${blocDeValidation()}`;
}
