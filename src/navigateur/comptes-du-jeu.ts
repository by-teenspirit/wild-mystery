// ════════════════════════════════════════════════════════════════════
//  src/navigateur/comptes-du-jeu.ts — les deux comptes qui ne sont
//  pas des joueurs
//
//  /u1 Arceus et /u3 Maître du Jeu. Le staff poste avec eux, la relève
//  écrit en u3, et aucun des deux n'a de personnage derrière lui.
//
//  « Je voulais relier mon carnet mais forcément, ça fonctionne pas »,
//  28 décembre : connectée sur le Maître du Jeu, la page proposait la
//  liaison comme à n'importe qui, et rien ne pouvait aboutir. Le
//  carnet le dit maintenant avant de proposer quoi que ce soit.
// ════════════════════════════════════════════════════════════════════

/** Les comptes du jeu, relevés sur la liste des membres. */
export const COMPTES_DU_JEU: readonly number[] = [1, 3];

export const estUnCompteDuJeu = (id: number | null): boolean =>
  id !== null && COMPTES_DU_JEU.includes(id);

/** La phrase que le carnet montre sur un compte du jeu. Le pseudo
 *  vient du forum : il dit sur QUEL compte on se trouve, ce qui est
 *  justement ce qu'on n'avait pas remarqué. */
export const motDuCompteDuJeu = (pseudo: string): string =>
  `Tu es connectée sur « ${pseudo.trim() || "un compte du jeu"} ». C'est un ` +
  `compte du jeu, pas un compte de joueur : il n'a pas de carnet, et la ` +
  `liaison ne peut pas aboutir. Déconnecte-toi du forum, reconnecte-toi ` +
  `avec ton compte à toi, puis reviens ici.`;
