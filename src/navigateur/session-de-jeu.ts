// ════════════════════════════════════════════════════════════════════
//  src/navigateur/session-de-jeu.ts
//
//  LE LAISSEZ-PASSER, ET RIEN D'AUTRE.
//
//  « On va mettre en place le process de "lier mon compte" » · « la
//  personne ne doit le faire qu'une seule fois », 3 novembre.
//
//  ── POURQUOI CE FICHIER EST PUR ─────────────────────────────────────
//
//  Trois décisions vivent ici, et toutes les trois sont des pièges :
//
//    1. Supabase rend ses jetons dans le FRAGMENT de l'adresse, pas
//       dans sa requête. Un fragment ne part jamais au serveur — c'est
//       exactement ce qu'on veut d'un jeton — mais il faut le lire à la
//       main, et il faut l'EFFACER tout de suite après, sinon il reste
//       dans l'historique du navigateur et dans le lien qu'on copie.
//    2. Un jeton expire. Décider « est-il encore bon ? » demande une
//       marge : un jeton valable trois secondes est déjà mort le temps
//       que la requête parte.
//    3. Il y a un laissez-passer PAR PERSONNAGE à garder, puisqu'une
//       personne en a plusieurs et que la page doit prendre celui du
//       compte forum courant.
//
//  Aucune des trois ne demande un navigateur pour être essayée. Les
//  mettre dans l'adaptateur aurait voulu dire un harnais pour vérifier
//  une soustraction.
// ════════════════════════════════════════════════════════════════════

export type Laissez = {
  readonly jeton: string;
  readonly rafraichir: string;
  /** Instant d'expiration, en millisecondes depuis 1970. */
  readonly expireLe: number;
};

/** LA MARGE AVANT EXPIRATION. Un jeton encore bon pour dix secondes ne
 *  l'est plus quand la requête arrive : on le remplace avant. Soixante
 *  secondes est le choix de Supabase lui-même pour son client. */
export const MARGE_MS = 60_000;

export function encoreBon(l: Laissez, maintenant: number): boolean {
  return l.expireLe - MARGE_MS > maintenant;
}

/** Le laissez-passer que Supabase vient de poser dans le fragment.
 *
 *  La forme est celle du flot implicite :
 *  `#access_token=…&refresh_token=…&expires_in=3600&token_type=bearer`
 *
 *  `null` si le fragment n'en porte pas — le cas de toutes les visites
 *  ordinaires, qui sont la quasi-totalité.
 *
 *  ON EXIGE LES DEUX JETONS. Sans celui de rafraîchissement, la session
 *  meurt au bout d'une heure et la personne devrait se relier : ce
 *  serait rompre la promesse du « une seule fois ». Mieux vaut traiter
 *  un retour incomplet comme un échec et le dire. */
export function laissezDuFragment(fragment: string, maintenant: number): Laissez | null {
  const champs = new URLSearchParams(fragment.replace(/^#/, ""));
  const jeton = champs.get("access_token") ?? "";
  const rafraichir = champs.get("refresh_token") ?? "";
  if (jeton === "" || rafraichir === "") return null;
  //  `expires_in` est en secondes, et Supabase le donne toujours. S'il
  //  manquait, une heure est sa valeur par défaut depuis toujours — et
  //  de toute façon le rafraîchissement rattrape une marge trop large.
  const duree = Number(champs.get("expires_in") ?? "3600");
  const secondes = Number.isFinite(duree) && duree > 0 ? duree : 3600;
  return { jeton, rafraichir, expireLe: maintenant + secondes * 1000 };
}

/** Le message d'erreur que Supabase met dans le fragment quand le lien
 *  est mort : `#error=access_denied&error_description=…`
 *
 *  LE CAS EST FRÉQUENT et il n'a rien d'anormal : un lien de connexion
 *  expire, et on clique souvent celui du mail d'avant. Le dire vaut
 *  mieux que laisser la page tourner comme si rien n'était arrivé. */
export function refusDuFragment(fragment: string): string | null {
  const champs = new URLSearchParams(fragment.replace(/^#/, ""));
  const code = champs.get("error") ?? champs.get("error_code");
  return code === null || code === "" ? null : code;
}

/** L'adresse débarrassée de son fragment, pour remplacer celle de la
 *  barre sans recharger.
 *
 *  ON GARDE L'ONGLET OUVERT s'il y en avait un : revenir du mail ne
 *  doit pas renvoyer sur « Mon jeu » quelqu'un qui lisait son Pokédex.
 *  Mais on ne garde QUE lui — tout le reste du fragment est du jeton. */
export function adresseSansJeton(adresse: string, fragment: string): string {
  const champs = new URLSearchParams(fragment.replace(/^#/, ""));
  const porteUnJeton = champs.has("access_token") || champs.has("error") ||
    champs.has("error_code");
  if (!porteUnJeton) return adresse;
  const sansFragment = adresse.split("#")[0];
  return sansFragment;
}

/** L'adresse e-mail avec laquelle la session a été ouverte, lue dans le
 *  jeton. `null` s'il ne la porte pas ou s'il ne se lit pas.
 *
 *  POUR L'AFFICHER, JAMAIS POUR DÉCIDER : la signature n'est pas
 *  vérifiée ici. Le 30 décembre, une joueuse s'était reliée avec une
 *  adresse et avait été validée avec une autre ; la page lui disait
 *  « cette adresse » sans dire laquelle, et personne ne pouvait le voir. */
export function adresseDuJeton(jeton: string): string | null {
  const charge = jeton.split(".")[1];
  if (charge === undefined) return null;
  try {
    const octets = Uint8Array.from(
      atob(charge.replace(/-/g, "+").replace(/_/g, "/")),
      (c) => c.charCodeAt(0),
    );
    const lu: unknown = JSON.parse(new TextDecoder().decode(octets));
    const adresse = (lu as { email?: unknown } | null)?.email;
    return typeof adresse === "string" && adresse !== "" ? adresse : null;
  } catch {
    return null;
  }
}

/** Où en est le compte Forumactif, selon `ma_validation` (0206). */
export type Validation = "validee" | "en-attente" | "sans-presentation";

/** La réponse de `ma_validation` lue prudemment : `null` si elle ne se
 *  lit pas, et alors on parle comme avant, d'adresse. */
export function validationDepuis(brut: unknown): Validation | null {
  return brut === "validee" || brut === "en-attente" || brut === "sans-presentation"
    ? brut
    : null;
}

/** Ce qu'on dit à qui est reliée, sans qu'aucun personnage ne réponde.
 *
 *  « Je ne sais pas si c'est parce que je ne suis pas encore validée…
 *  si c'est une question de permissions, peut-être que ça pourrait être
 *  bien de préciser dans le message » — 30 décembre. LE CAS LE PLUS
 *  FRÉQUENT EST CELUI-LÀ : on se relie en arrivant, et le carnet ne
 *  s'ouvre qu'à la validation. Quand `ma_validation` le dit, la phrase
 *  le dit, et ne parle plus d'adresse à corriger. */
export function motSansPersonnage(
  pseudo: string,
  adresse: string | null,
  validation: Validation | null = null,
): string {
  //  L'ADRESSE QU'ELLE A UTILISÉE, pour qu'elle donne la bonne au staff.
  const donner = adresse === null
    ? "pense à lui donner l'adresse avec laquelle tu t'es reliée"
    : `pense à lui donner ${adresse}, celle avec laquelle tu t'es reliée`;
  if (validation === "en-attente") {
    return `Ta présentation n'est pas encore validée : ton carnet s'ouvrira à ce moment-là. ` +
      `Tu n'as rien raté. C'est en te validant que le staff enregistre ton adresse — ` +
      `${donner}, s'il ne l'a pas déjà. Ensuite, tu n'auras qu'à recharger cette page.`;
  }
  if (validation === "sans-presentation") {
    return `Ton carnet s'ouvre une fois ton personnage validé. Commence par poster ta présentation : ` +
      `c'est en te validant que le staff enregistre ton adresse — ${donner}. ` +
      `Ensuite, tu n'auras qu'à recharger cette page.`;
  }
  const qui = pseudo || "ce compte";
  return adresse === null
    ? `Connectée en tant que ${qui}, mais aucun personnage n'est rattaché à l'adresse que tu as utilisée. Si tu en as une ` +
      `autre, écris-la au-dessus et redemande un lien. Sinon, préviens le staff.`
    : `Tu t'es reliée avec ${adresse}, mais ${qui} n'est pas enregistré à cette adresse. ` +
      `Si tu en as donné une autre au staff, écris-la au-dessus et redemande un lien. ` +
      `Sinon, donne celle-ci au staff : il l'enregistre, et tu n'as plus qu'à recharger la page.`;
}
