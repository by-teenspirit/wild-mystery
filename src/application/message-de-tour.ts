// ════════════════════════════════════════════════════════════════════
//  src/application/message-de-tour.ts
//
//  Le texte que le Maître du Jeu poste après chaque tour.
//
//  « À chaque tour — le résultat du tour et l'état des deux Pokémon »
//  (planche 99 §2).
//
//  ── CE QUE LE MESSAGE DOIT DIRE, ET DANS CET ORDRE ──────────────────
//
//  1. CE QUE LE JOUEUR A FAIT. Il le sait, mais le sujet est lu par
//     d'autres — et par lui-même trois semaines plus tard.
//  2. CE QUI S'EST PASSÉ, frappe par frappe. Touché ou raté, combien,
//     et l'efficacité EN MOTS : « c'est super efficace » se lit, « ×2 »
//     se calcule.
//  3. L'ÉTAT DES DEUX. En « 12/18 », parce que le chiffre seul ne dit
//     pas si c'est grave.
//  4. LA FIN, s'il y en a une.
//  5. RIEN D'AUTRE. Le code ne s'affiche plus — 18 novembre,
//     « n'affiche pas le code, le joueur ne doit pas le voir ».
//
//  ── LE DÉ EST ÉCRIT, ET C'EST VOULU ────────────────────────────────
//
//  Un combat se joue en public. Un joueur qui perd d'un point doit
//  pouvoir lire le tirage plutôt que de soupçonner le serveur — et le
//  récit en base porte le même chiffre, donc les deux se vérifient
//  l'un l'autre.
//
//  On n'écrit PAS le dé quand la frappe rate : il n'a servi à rien, et
//  l'afficher ferait croire qu'il a décidé du raté.
// ════════════════════════════════════════════════════════════════════

import { nomDuCombattant } from "./carte-de-rencontre.ts";
import { duel, echapper, enveloppe, fiche, joindre } from "./fiche-de-combat.ts";
import { annoncer } from "./annonce.ts";
import type { PlaceAffichee, RecitDouble, TourEnAttente } from "./ports.ts";

/** L'efficacité en mots, comme les jeux la disent.
 *
 *  LES MOTS PLUTÔT QUE LE CHIFFRE : « c'est super efficace » se lit du
 *  premier coup, « ×2 » demande de savoir contre quoi. Les deux sont
 *  dans le récit en base pour qui veut vérifier. */
export function efficaciteEnMots(facteur: number): string | null {
  if (facteur === 0) return "Ça n'a aucun effet.";
  if (facteur >= 2) return "C'est super efficace !";
  if (facteur > 1) return "C'est efficace.";
  if (facteur < 1) return "Ce n'est pas très efficace…";
  return null;
}

/** Ce que le joueur a demandé, en une phrase.
 *
 *  Le sujet du verbe est le POKÉMON quand c'est lui qui agit, et le
 *  joueur quand c'est lui : « Salamèche attaque » mais « Tu lances une
 *  Poké Ball ». C'est ce qui rend la lecture naturelle sans jamais
 *  écrire « le joueur ». */
/** Un duel se raconte à la troisième personne.
 *
 *  ── « TU » NE DÉSIGNE PERSONNE DANS UN MESSAGE LU PAR DEUX ─────────
 *
 *  Les messages d'un combat sauvage parlent au joueur : « tu attaques »,
 *  « ton Pokémon est K.O. ». C'est juste — ils n'ont qu'un lecteur, et
 *  c'est plus chaleureux qu'un nom répété.
 *
 *  Un tour de duel est lu par les DEUX dresseurs. « Tu attaques » y
 *  serait vrai pour l'un et faux pour l'autre, dans le même message, et
 *  celui qui vient de prendre le coup lirait qu'il l'a donné. */
function estUnDuel(t: TourEnAttente): boolean {
  return t.genre === "duel";
}

/** Le nom du Pokémon d'en face. Son surnom quand il en a un — dans un
 *  duel, son dresseur l'a nommé. */
function nomDEnFace(t: TourEnAttente): string {
  return nomDuCombattant(t.sauvage.nom, t.sauvage.surnom ?? null);
}

/** Le nom du Pokémon de ce côté-ci. */
function nomDeCeCote(t: TourEnAttente, majuscule = false): string {
  if (t.combattant !== null) {
    return nomDuCombattant(t.combattant.nom, t.combattant.surnom);
  }
  return majuscule ? "Ton Pokémon" : "ton Pokémon";
}

export function phraseDeLaDemande(t: TourEnAttente): string {
  const soi = t.combattant === null
    ? "Ton Pokémon"
    : nomDuCombattant(t.combattant.nom, t.combattant.surnom);
  //  ── LA SEULE DEMANDE D'UN DUEL QUI S'ANNONCE ──────────────────────
  //
  //  `renoncer` n'existe que là : on ne fuit pas un dresseur. Et il se
  //  dit À LA TROISIÈME PERSONNE, avec le nom de celui qui abandonne —
  //  « tu déclares forfait » serait faux pour l'un des deux lecteurs.
  //
  //  LA FIN DIT QUI : `defaite` est le défieur qui renonce, `victoire`
  //  l'autre. C'est le repère de `joueur_id`, le même partout.
  //
  //  `attaquer` n'est pas annoncé — la frappe le dit déjà (voir
  //  `phrasesDuTour`) — et la ball ne peut pas arriver : on n'attrape
  //  pas le Pokémon d'un dresseur.
  if (estUnDuel(t) && t.demande === "renoncer") {
    const renonce = (t.fin === "defaite" ? t.defieur : t.adverse) ?? "Le dresseur";
    return `${renonce} déclare forfait.`;
  }
  const d = t.detail ?? {};

  //  ── SOIGNER ET REMPLACER, DITS À LA TROISIÈME PERSONNE ────────────
  //
  //  « Les objets sont autorisés en combat. Changer de pokémon, ça
  //  permet à l'autre d'attaquer, ça utilise un de tes tours. » —
  //  23 novembre.
  //
  //  DEUX PHRASES DE PLUS, ET LA MÊME RAISON QUE POUR LA FRAPPE : « tu
  //  utilises une Potion » dans un message lu par DEUX dresseurs est
  //  vrai pour l'un et faux pour l'autre. Qui a agi est nommé.
  //
  //  `parDefieur` VIENT DU DÉTAIL, et c'est la seule façon de le
  //  savoir : `combat_tour` ne porte pas de colonne de joueur, et
  //  `a_qui` a déjà basculé quand ce message s'écrit. L'application
  //  l'écrit au moment où elle sait de quel côté est celui qui joue.
  if (estUnDuel(t) && (t.demande === "objet" || t.demande === "changer")) {
    const qui = (d.parDefieur === true ? t.defieur : t.adverse) ?? "Le dresseur";
    const autre = (d.parDefieur === true ? t.adverse : t.defieur) ?? "l'autre dresseur";
    //  ET LA PHRASE DIT QUE LA MAIN PASSE. C'est toute la règle que
    //  Callista vient de donner : le tour est dépensé. Sans ce bout de
    //  phrase, un joueur qui soigne attend une frappe qui ne viendra
    //  pas, puis reposte.
    const suite = t.fin === null ? ` À ${autre} de frapper.` : "";
    if (t.demande === "objet") {
      //  LES PV RENDUS, pas le montant de l'objet — même règle que
      //  pour un combat sauvage.
      return `${qui} utilise une ${d.nom ?? "objet"} : ${d.qui ?? "son Pokémon"} ` +
        `reprend ${d.rendus ?? 0} PV.${suite}`;
    }
    return `${qui} envoie ${d.nom ?? "un autre Pokémon"} au combat.${suite}`;
  }
  switch (t.demande) {
    case "attaquer":
      return `${soi} attaque avec ${d.nom ?? "sa capacité"}.`;
    case "ball":
      return `Tu lances une ${d.nom ?? "Poké Ball"}.`;
    case "objet":
      //  LES PV RENDUS, PAS LE MONTANT DE L'OBJET. Une Potion de 20
      //  sur un Pokémon à 14/18 rend 4, et dire 20 ferait croire au
      //  joueur qu'on lui en a volé seize.
      return `Tu utilises une ${d.nom ?? "objet"} : ${soi} reprend ` +
        `${d.rendus ?? 0} PV.`;
    case "changer":
      return `Tu envoies ${d.nom ?? "un autre Pokémon"} au combat.`;
    case "fuir":
      return "Tu prends la fuite.";
    default:
      return "Tu agis.";
  }
}

/** Les phrases d'une frappe. */
function phrasesDeLaFrappe(
  f: TourEnAttente["recit"]["frappes"][number],
  t: TourEnAttente,
): string[] {
  //  ── DANS UN DUEL, LES DEUX CÔTÉS ONT UN NOM ─────────────────────
  //
  //  « Ton Pokémon utilise Flammèche » dans un message lu par deux
  //  dresseurs laisse chacun se demander lequel des deux est « ton ».
  //  Les deux Pokémon sont nommés, et leur surnom est celui que leur
  //  dresseur leur a donné.
  const attaquant = estUnDuel(t)
    ? (f.qui === "joueur" ? nomDeCeCote(t, true) : nomDEnFace(t))
    : (f.qui === "joueur" ? nomDeCeCote(t, true) : t.sauvage.nom);
  const cible = estUnDuel(t)
    ? (f.qui === "joueur" ? nomDEnFace(t) : nomDeCeCote(t))
    : (f.qui === "joueur" ? t.sauvage.nom : nomDeCeCote(t));

  if (!f.touche || f.degats === null) {
    return [`${attaquant} lance ${f.capacite.nom}… et manque sa cible.`];
  }
  const lignes: string[] = [];
  //  « AUCUN EFFET » SE DIT SANS PARLER DE DÉGÂTS. « 0 dégât » ferait
  //  croire à un bogue ; « ça n'a aucun effet » est l'information dont
  //  le joueur a besoin pour changer de Pokémon.
  if (f.degats.efficacite === 0) {
    lignes.push(`${attaquant} utilise ${f.capacite.nom} sur ${cible}.`);
    lignes.push("Ça n'a aucun effet.");
    return lignes;
  }
  //  ── DANS UN DUEL, LA CIBLE SE NOMME AUSSI ───────────────────────
  //
  //  « Salamèche utilise Flammèche : 12 dégâts » suffit contre un
  //  sauvage — il n'y a qu'une autre chose sur la carte. Entre deux
  //  dresseurs, la phrase ne dit plus QUI a pris le coup : il faut
  //  descendre lire les deux jauges pour le savoir.
  //
  //  Le test l'a réclamé, et il avait raison : la cible n'était nommée
  //  que sur un coup RATÉ ou SANS EFFET — les deux cas où il n'y a pas
  //  de chiffre à annoncer.
  //  ── « DÉ » ÉTAIT LE MAUVAIS MOT ─────────────────────────────────
  //
  //  « et ça correspond à quoi ça : (dé 98) » — 3 décembre, et la
  //  question est la preuve du défaut. Sur ce forum, un DÉ décide : le
  //  dé Attaque d'une pension donne un niveau, deux, ou rien. Celui-ci
  //  ne décide rien — c'est le facteur aléatoire des jeux, de 0,85 à
  //  1,00, qui empêche deux échanges identiques de donner deux fois le
  //  même chiffre. Écrit « dé 98 », il se lit comme un jet réussi de
  //  justesse sur cent.
  //
  //  « ALÉA 98 % » LE DIT POUR CE QU'IL EST, garde le nombre — il est
  //  là pour qu'une contestation se tranche sans relancer le calcul —
  //  et ne vole pas le mot « dé » aux dés qui décident vraiment.
  const alea = `aléa ${f.degats.de} %`;
  lignes.push(
    estUnDuel(t)
      ? `${attaquant} utilise ${f.capacite.nom} sur ${cible} : ` +
        `${f.degats.points} dégâts (${alea}).`
      : `${attaquant} utilise ${f.capacite.nom} : ${f.degats.points} dégâts ` +
        `(${alea}).`,
  );
  const mots = efficaciteEnMots(f.degats.efficacite);
  if (mots !== null) lignes.push(mots);
  return lignes;
}

/** ── LE K.O. QUI N'EST PAS LA FIN (0159) ──────────────────────────
 *
 *  Dans un duel à plusieurs Pokémon, celui qui tombe est remplacé tout
 *  de suite par le suivant de son équipe, et c'est à son dresseur de
 *  frapper. La phrase dit les trois : qui est tombé, qui entre, à qui
 *  la main. Sans elle, le message finirait sur une frappe à zéro PV et
 *  personne ne saurait que le duel continue. */
export function phraseDeLEntree(t: TourEnAttente): string | null {
  const e = t.recit.entree;
  if (!estUnDuel(t) || e === undefined || e === null) return null;
  const tombe = e.cote === "joueur" ? nomDeCeCote(t, true) : nomDEnFace(t);
  const dresseur = (e.cote === "joueur" ? t.defieur : t.adverse) ?? "Son dresseur";
  return `${tombe} est K.O. ${dresseur} envoie ${nomDuCombattant(e.nom, e.surnom)} ` +
    `au combat. À ${dresseur} de frapper.`;
}

/** « Une défaite ne coûte pas cher : tu perds 5 % de ton argent,
 *  plafonné à 200 ₽ » — le règlement. La base le prélève à la fin du
 *  combat (0190) ; le message le dit, pour que le solde ne surprenne
 *  personne. Le montant exact se lit dans le carnet. */
export const PRIX_DE_LA_DEFAITE = "Le perdant laisse 5 % de ses pokédollars, 200 ₽ au plus.";

/** La fin, dite du point de vue du joueur. */
export function phraseDeLaFin(t: TourEnAttente): string | null {
  //  ── LA FIN D'UN DUEL NOMME LE VAINQUEUR ─────────────────────────
  //
  //  « Le combat est terminé » tout court laisserait deux joueurs
  //  compter les PV pour savoir qui a gagné. Et `nul` n'existe que
  //  dans un duel : trente tours sans que personne ne tombe.
  if (estUnDuel(t)) {
    const moi = t.defieur ?? "le défieur";
    const lui = t.adverse ?? "son adversaire";
    switch (t.fin) {
      case "victoire":
        return `${nomDEnFace(t)} est K.O. ${moi} remporte le duel. ${PRIX_DE_LA_DEFAITE}`;
      case "defaite":
        return `${
          nomDeCeCote(t, true)
        } est K.O. ${lui} remporte le duel. ${PRIX_DE_LA_DEFAITE}`;
      case "nul":
        return "Trente tours, et personne à terre : le duel s'arrête sans vainqueur.";
      default:
        return null;
    }
  }
  switch (t.fin) {
    case "victoire":
      return `${t.sauvage.nom} est K.O. Le combat est terminé.`;
    case "defaite":
      return (t.combattant === null
        ? "Ton Pokémon est K.O. Le combat est terminé."
        : `${nomDuCombattant(t.combattant.nom, t.combattant.surnom)} est K.O. ` +
          "Le combat est terminé.") + ` ${PRIX_DE_LA_DEFAITE}`;
    case "capture":
      //  LE POKÉDEX ET LA BOÎTE À LA CLÔTURE, et on le dit : sinon le
      //  joueur cherche son Pokémon dans son équipe et ne le trouve
      //  pas.
      return `${t.sauvage.nom} est attrapé ! Il rejoindra ta boîte à la ` +
        "clôture du sujet.";
    case "fuite":
      return t.demande === "fuir"
        ? "Tu t'éloignes. Le combat est terminé."
        : `${t.sauvage.nom} s'enfuit. Le combat est terminé.`;
    default:
      return null;
  }
}

/** La chance qu'il y avait, pour une ball.
 *
 *  « Un joueur qui rate trois fois doit pouvoir lire qu'il avait 12 % »
 *  — sinon il croit que le serveur triche. Les deux nombres sont dans
 *  le détail du tour, donc le message et la base se vérifient l'un
 *  l'autre.
 *
 *  EN POURCENTAGE ENTIER : « 66 % » se lit, « 0,664 » se traduit. */
export function phraseDeLaChance(t: TourEnAttente): string | null {
  if (t.demande !== "ball") return null;
  const d = t.detail;
  if (d === null || typeof d.chance !== "number" || typeof d.de !== "number") {
    return null;
  }
  return `Chance de prise : ${Math.round(d.chance * 100)} % ` +
    `(tirage ${Math.round(d.de * 100)} %).`;
}

/** Ce que rapporte le Pokémon battu ou capturé. LA SOMME SE DIT AU
 *  FUTUR : comme tout le reste, elle se verse à la clôture. */
export function phraseDesGains(t: TourEnAttente): string | null {
  const prime = t.recit.prime;
  if (prime === undefined || prime === null) return null;
  if (!estUnDuel(t)) {
    return `Toute ton équipe gagne de l'expérience, et toi ${prime} ₽ : ` +
      "ce sera versé à la clôture du sujet.";
  }
  //  Dans un duel, celui qui gagne est celui qui a frappé.
  const qui = (t.recit.frappes[0]?.qui === "joueur" ? t.defieur : t.adverse) ?? "Le vainqueur";
  return `${qui} gagne ${prime} ₽ et toute son équipe de l'expérience, ` +
    "à la clôture du sujet.";
}

/** Le récit du tour, en phrases.
 *
 *  SÉPARÉ DU MESSAGE depuis le 18 novembre, parce que la fiche
 *  l'enveloppe maintenant : le récit se lit en prose, l'état des deux
 *  combattants se lit en images. Mélanger les deux dans une seule
 *  fonction avait donné une ligne « Salamèche : 11/18 PV » juste
 *  au-dessus d'une fiche qui disait la même chose.
 *
 *  Exportée pour être testée seule, et parce que le récit est la partie
 *  qu'on relit : un combat se vérifie sur ses phrases, pas sur sa mise
 *  en page. */
export function phrasesDuTour(t: TourEnAttente): readonly string[] {
  //  ── « ATTAQUER » NE S'ANNONCE PAS DEUX FOIS ─────────────────────
  //
  //  VU AU RENDU, 18 novembre : « Biscotte (Salamèche) attaque avec
  //  Flammèche. Biscotte (Salamèche) utilise Flammèche : 12 dégâts
  //  (dé 93). » La même chose, deux fois, à la suite.
  //
  //  Ça ne se voyait pas tant que chaque phrase avait sa ligne : en
  //  paragraphe, la répétition saute aux yeux. La frappe dit déjà qui
  //  attaque et avec quoi, donc l'annonce ne sert plus — mais SEULEMENT
  //  pour « attaquer ». « Tu lances une Poké Ball » ou « tu prends la
  //  fuite » ne sont dites nulle part ailleurs.
  const frappeDuJoueur = t.recit.frappes.some((f) => f.qui === "joueur");
  const texte: string[] = t.demande === "attaquer" && frappeDuJoueur
    ? []
    : [phraseDeLaDemande(t)];

  const chance = phraseDeLaChance(t);
  if (chance !== null) texte.push(chance);

  for (const f of t.recit.frappes) texte.push(...phrasesDeLaFrappe(f, t));

  const entree = phraseDeLEntree(t);
  if (entree !== null) texte.push(entree);

  const fin = phraseDeLaFin(t);
  if (fin !== null) texte.push(fin);

  const gains = phraseDesGains(t);
  if (gains !== null) texte.push(gains);

  return texte;
}

/** Le message d'un tour de 2v2 : une phrase par geste, puis les quatre
 *  places, deux par deux — les adversaires à gauche, comme en 1v1. */
function redigerLeDouble(t: TourEnAttente, d: RecitDouble, racine: string): string {
  const camp = (p: PlaceAffichee | null | undefined, cote: "adverse" | "mien") =>
    p === null || p === undefined ? null : fiche(p, cote, racine);
  const rangees = [0, 1].flatMap((i) => {
    const [gauche, droite] = [camp(d.adverse[i], "adverse"), camp(d.joueur[i], "mien")];
    if (gauche === null) return droite === null ? [] : [duel(droite, null)];
    return [duel(gauche, droite)];
  });
  return joindre([
    ...annoncer("double", teteDeDuel(t)),
    enveloppe("tour", [
      `<p class="wm-combat__surtitre">Tour ${t.numero}</p>`,
      ...d.phrases.map((p) => `<p class="wm-combat__recit">${echapper(p)}</p>`),
      ...rangees,
    ]),
  ]);
}

/** Le message d'un tour : le numéro, le récit, puis l'état des deux.
 *
 *  `racine` est celle du dépôt, pour l'adresse des sprites — comme
 *  pour la carte de rencontre, et pour la même raison : ce fichier ne
 *  sait pas où le dépôt est servi.
 *
 *  LE CODE N'Y EST PLUS. « N'affiche pas le code, le joueur ne doit pas
 *  le voir » — il reste dans le marqueur que l'adaptateur pose, donc
 *  dans la source de la page pour qui vérifie. */
export function redigerLeTour(t: TourEnAttente, racine: string): string {
  if (t.recit.double !== undefined) return redigerLeDouble(t, t.recit.double, racine);
  const dedans: string[] = [
    `<p class="wm-combat__surtitre">Tour ${t.numero}</p>`,
    `<p class="wm-combat__recit">${phrasesDuTour(t).map(echapper).join(" ")}</p>`,
  ];

  //  L'ÉTAT DES DEUX, TOUJOURS, même quand personne n'a frappé : c'est
  //  ce qu'on relit pour décider du tour suivant.
  //
  //  LE SAUVAGE SUR SON MAXIMUM ICI, contrairement à la carte de
  //  rencontre : en combat il a pris des coups, et « 18/30 PV » est
  //  précisément l'information du tour.
  const sauvage = fiche(
    {
      especeId: t.sauvage.especeId,
      nom: t.sauvage.nom,
      pv: t.sauvage.pv,
      pvMax: t.sauvage.pvMax,
    },
    "sauvage",
    racine,
  );
  dedans.push(duel(
    sauvage,
    t.combattant === null ? null : fiche(
      {
        especeId: t.combattant.especeId,
        nom: t.combattant.nom,
        surnom: t.combattant.surnom,
        pv: t.combattant.pv,
        pvMax: t.combattant.pvMax,
      },
      "mien",
      racine,
    ),
  ));

  return joindre([...teteDuTour(t), enveloppe("tour", dedans)]);
}

/*  ── LA TÊTE DU TOUR ───────────────────────────────────────────────

    Elle a donné quatre des phrases de ce tableau : « ton pokémon a
    été mis KO », « félicitations pour cette nouvelle capture ! »,
    « tu as bien utilisé l'objet de ton sac » et « le combat est
    terminé » lu en creux. Les autres sont écrites sur le même patron,
    avec sa permission : « si tu as d'autres cas, tu peux faire les
    phrases ».

    LA FIN PASSE AVANT LA DEMANDE. Un joueur qui lance une ball et
    attrape doit lire la capture, pas le lancer ; celui qui attaque et
    met l'adversaire à terre doit lire la victoire. Ce qui compte dans
    une phrase d'annonce, c'est ce qui a CHANGÉ, et une fin de combat
    change plus qu'un tour de plus.

    LE DUEL A SES PROPRES PHRASES : « ton pokémon » ne veut rien dire
    dans un message que deux dresseurs lisent, et c'est le défaut
    qu'on a déjà corrigé dans le récit des frappes. */
/** ── LA TÊTE D'UN TOUR DE DUEL (24 décembre) ──────────────────────
 *
 *  ELLE S'ADRESSE À CELUI QUI EST MENTIONNÉ, et depuis la 0159 c'est
 *  celui qui N'A PAS joué ce tour — celui dont c'est le tour, ou qui
 *  vient de perdre son dernier Pokémon, ou dont l'adversaire vient de
 *  renoncer. Avant, le défieur était mentionné à chaque tour, et
 *  « ton tour a été joué » lui arrivait aussi quand c'était Erin qui
 *  avait joué.
 *
 *  Une frappe qui finit le duel est toujours portée par le gagnant :
 *  le mentionné est donc le perdant. Un forfait est l'inverse — celui
 *  qui renonce a joué, le mentionné a gagné. */
function teteDeDuel(t: TourEnAttente): string {
  if (t.fin === null) return "à toi de jouer.";
  if (t.fin === "nul") return "le duel s'arrête sans vainqueur.";
  if (t.demande === "renoncer") {
    return "ton adversaire a déclaré forfait : tu remportes le duel !";
  }
  return "ton dernier pokémon a été mis KO : le duel est perdu.";
}

function teteDuTour(t: TourEnAttente): readonly string[] {
  const duelLa = estUnDuel(t);
  if (duelLa) return annoncer("duel", teteDeDuel(t));
  const titre = "combat";

  switch (t.fin) {
    case "capture":
      return annoncer(titre, "félicitations pour cette nouvelle capture !");
    case "victoire":
      return annoncer(
        titre,
        "le pokémon sauvage a été mis KO.",
      );
    case "defaite":
      return annoncer(
        titre,
        "ton pokémon a été mis KO.",
      );
    case "fuite":
      return annoncer(
        titre,
        t.demande === "fuir"
          ? "tu as pris la fuite : le combat est terminé."
          : "le pokémon sauvage s'est enfui.",
      );
  }

  switch (t.demande) {
    case "objet":
      return annoncer(titre, "tu as bien utilisé l'objet de ton sac.");
    case "ball":
      return annoncer(titre, "la Poké Ball n'a pas tenu : le combat continue.");
    case "changer":
      return annoncer(titre, "tu as changé de pokémon.");
    case "attaquer":
      return annoncer(titre, "ton tour a été joué.");
    default:
      return annoncer(titre, "ton tour a été joué.");
  }
}
