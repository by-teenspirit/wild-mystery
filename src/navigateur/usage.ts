// ════════════════════════════════════════════════════════════════════
//  src/navigateur/usage.ts
//
//  Compter l'usage du carnet (0166) : quoi compter, sous quel nom, et
//  combien de temps. Pur — ni DOM, ni réseau, ni horloge implicite.
//
//  « il va me falloir des stats sur l'utilisation du carnet de bord […]
//  pour que je puisse corriger tout ce qui va pas à l'usage »
//  — 25 décembre 2026.
//
//  ── CE QUI NE SORT JAMAIS D'ICI ─────────────────────────────────────
//
//  Un geste porte le nom de son BOUTON DANS LE CODE (`wm-sac__objet`),
//  jamais ce qui est écrit dessus : « Retirer Mon RP avec Xaden » est un
//  texte de joueur. Les valeurs des attributs non plus : ce sont des
//  identifiants. Et rien n'est dit de qui a cliqué.
// ════════════════════════════════════════════════════════════════════

export type Mesure =
  /** Le carnet chargé, et sur quoi il a débouché ; `somme` en ms. */
  | "visite"
  /** Un onglet ouvert, un onglet quitté aussitôt, le temps passé (s). */
  | "ouvert"
  | "bref"
  | "temps"
  /** Un bouton ou un lien utilisé ; sans que rien ne bouge ; grisé. */
  | "geste"
  | "sans-effet"
  | "grise"
  /** La base qui refuse, qui tarde (ms), et le script qui casse. */
  | "refus"
  | "lent"
  | "erreur";

export type Entree = {
  readonly onglet: string;
  readonly quoi: Mesure;
  readonly cle: string;
  readonly n: number;
  readonly somme: number;
};

export type Appareil = "telephone" | "tablette" | "ordinateur";

/** La largeur suffit : c'est elle qui change la mise en page. */
export const appareilDe = (largeur: number): Appareil =>
  largeur < 761 ? "telephone" : largeur < 1100 ? "tablette" : "ordinateur";

/** L'écran d'avant le carnet : connexion, liaison, panne. */
export const PORTE = "porte";

/** En dessous, on n'a pas lu l'onglet : on s'est trompé, ou on n'y a pas
 *  trouvé ce qu'on cherchait. */
export const BREF = 5;
/** Au-delà, une attente se remarque. */
export const LENT = 3000;
/** La base en accepte cent par envoi. */
export const PAR_ENVOI = 100;

/** Un nom que la base accepte : ni espace, ni accent, 80 signes. */
export const clePropre = (brut: string): string =>
  brut.replace(/[^A-Za-z0-9_.:@-]+/g, "-").slice(0, 80) || "inconnu";

//  Des attributs qui disent un ÉTAT ou une valeur, pas un bouton.
const PAS_UN_NOM = /^data-wm-(branche|teinte|etat|contre|ouvert|pose|sprite|taille|usage)/;

/** Le nom d'un bouton : son attribut `data-wm-…`, sinon sa première
 *  classe `wm-…`. JAMAIS SON TEXTE, ni la valeur de l'attribut. */
export function nomDuGeste(
  attributs: readonly string[],
  classes: readonly string[],
  balise: string,
): string {
  const attribut = attributs.find((a) => a.startsWith("data-wm-") && !PAS_UN_NOM.test(a));
  if (attribut !== undefined) return clePropre(attribut.replace(/^data-/, ""));
  //  La plus précise : `wm-boites__case` plutôt que `wm-bouton`, et sans
  //  son état (`--choisi`), qui couperait le même bouton en deux.
  const siennes = classes.filter((c) => c.startsWith("wm-") && !c.includes("--"));
  return clePropre(siennes.find((c) => c.includes("__")) ?? siennes[0] ?? balise.toLowerCase());
}

/** La fonction ou la table appelée, lue dans l'adresse ; `null` si ce
 *  n'est pas la base du jeu. Les filtres (`?id=eq.…`) n'y sont jamais. */
export function nomDeLAppel(adresse: string, methode: string): string | null {
  const m = adresse.match(/\/(rest|auth)\/v1\/(rpc\/)?([a-z0-9_]+)/i);
  if (m === null) return null;
  if (m[1] === "auth") return `auth.${m[3]}`;
  return m[2] !== undefined ? m[3] : `${m[3]}.${methode.toLowerCase()}`;
}

/** Le code d'un refus : `SAC_VIDE` si la base l'a dit, sinon le statut.
 *  LA PHRASE EST JETÉE : elle peut citer une valeur. */
export function codeDuRefus(corps: unknown, statut: number): string {
  const dit = (corps as { message?: unknown } | null)?.message;
  const mot = typeof dit === "string" ? dit.match(/^[A-Z][A-Z0-9_]{3,40}(?=$|\W)/) : null;
  return mot === null ? `HTTP_${statut}` : mot[0];
}

/** Où le script a cassé : « TypeError@carnet.js:1204 », ou `null` quand
 *  ça vient d'une extension du navigateur. */
export function nomDeLErreur(nom: string, fichier: string, ligne: number): string | null {
  if (fichier === "") return "erreur@masquee";
  const notre = fichier.match(/\/wild-mystery\/js\/([a-z-]+\.js)/);
  return notre === null ? null : clePropre(`${nom || "Error"}@${notre[1]}:${ligne}`);
}

/** Les compteurs d'une page, et le temps passé onglet par onglet. */
export class Usage {
  readonly #compte = new Map<string, Entree>();
  #onglet = "";
  /** Quand l'onglet a été vu pour la dernière fois ; `null` en pause. */
  #depuis: number | null = null;
  /** Ce que l'onglet ouvert a déjà cumulé, en ms. */
  #vu = 0;
  /** Ce qui n'est pas encore parti dans `temps`. */
  #reste = 0;

  get onglet(): string {
    return this.#onglet;
  }

  get vide(): boolean {
    return this.#compte.size === 0;
  }

  ajouter(quoi: Mesure, cle: string, somme = 0, onglet = this.#onglet): void {
    if (onglet === "") return;
    const propre = clePropre(cle);
    const clef = `${onglet} ${quoi} ${propre}`;
    const deja = this.#compte.get(clef);
    this.#compte.set(clef, {
      onglet,
      quoi,
      cle: propre,
      n: (deja?.n ?? 0) + 1,
      somme: (deja?.somme ?? 0) + Math.max(0, Math.round(somme)),
    });
  }

  /** On arrive sur un onglet. Le même deux fois ne compte qu'une. */
  entrer(onglet: string, maintenant: number): void {
    if (onglet === this.#onglet) return;
    this.#quitter(maintenant);
    this.#onglet = onglet;
    this.#depuis = maintenant;
    this.#vu = 0;
    this.#reste = 0;
    this.ajouter("ouvert", "onglet");
  }

  #relever(maintenant: number): void {
    if (this.#depuis === null) return;
    const passe = Math.max(0, maintenant - this.#depuis);
    this.#vu += passe;
    this.#reste += passe;
    this.#depuis = maintenant;
  }

  #poserLeTemps(): void {
    const secondes = Math.floor(this.#reste / 1000);
    if (secondes < 1) return;
    this.#reste -= secondes * 1000;
    this.ajouter("temps", "actif", secondes);
  }

  #quitter(maintenant: number): void {
    if (this.#onglet === "") return;
    this.#relever(maintenant);
    //  LA PORTE SE FRANCHIT VITE, et c'est tant mieux.
    if (this.#onglet !== PORTE && this.#vu < BREF * 1000) this.ajouter("bref", "onglet");
    this.#poserLeTemps();
  }

  /** La page passe derrière : le temps s'arrête. */
  suspendre(maintenant: number): void {
    this.#relever(maintenant);
    this.#depuis = null;
  }

  reprendre(maintenant: number): void {
    if (this.#onglet !== "" && this.#depuis === null) this.#depuis = maintenant;
  }

  /** Tout ce qui attend, par paquets que la base accepte, et on repart
   *  de zéro. */
  vider(maintenant: number): readonly (readonly Entree[])[] {
    this.#relever(maintenant);
    this.#poserLeTemps();
    const tout = [...this.#compte.values()];
    this.#compte.clear();
    const paquets: Entree[][] = [];
    for (let i = 0; i < tout.length; i += PAR_ENVOI) paquets.push(tout.slice(i, i + PAR_ENVOI));
    return paquets;
  }
}

/** Compter ou pas : le choix de la personne d'abord, le réglage de son
 *  navigateur ensuite. */
export const compteOn = (choix: string | null, refusGlobal: boolean): boolean =>
  choix === "oui" ? true : choix === "non" ? false : !refusGlobal;
