/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-infobulle.ts
//
//  COUVERT PAR : outils/petites-pieces.mjs — l'appel part une fois,
//  la bulle se remplit à l'ouverture, et une base muette la laisse
//  lisible.
//
//  L'INFOBULLE DE PROFIL, côté page. Maquette `346:297`.
//
//  ── CE QUE CE MODULE NE FAIT PAS ───────────────────────────────────
//
//  Il n'ouvre pas la bulle, ne la positionne pas, ne décide pas quand
//  elle se ferme. Forumactif le fait déjà : `tooltipster.js` est posé
//  sur chaque lien de profil (classe `tooltipstered`, relevée sur
//  `/t1020` le 3 décembre) et il insère le gabarit `mentions_tooltip`
//  dans le corps de la page à chaque ouverture.
//
//  Ce module ajoute LA SEULE CHOSE que le gabarit ne peut pas savoir :
//  le palier et les badges, qui vivent dans Supabase.
//
//  ── UNE REQUÊTE AU CHARGEMENT, JAMAIS UNE PAR SURVOL ───────────────
//
//  C'est la contrainte écrite dans la note de code, et elle est la
//  raison de toute la forme qui suit. Les numéros de profil sont
//  relevés une fois, demandés en un appel, et gardés. Survoler dix
//  fois le même pseudo ne touche plus le réseau.
//
//  ── ON GUETTE L'INSERTION, PAS LE SURVOL ───────────────────────────
//
//  Tooltipster n'expose aucun événement qu'on puisse écouter sans
//  dépendre de sa version. Ce qu'on peut observer sans rien supposer,
//  c'est le DOM : la bulle est un nœud qui apparaît dans `<body>`. Un
//  `MutationObserver` suffit, et il survit à une mise à jour de
//  Forumactif.
//
//  ── ET SI LA BULLE S'OUVRE AVANT LA RÉPONSE ────────────────────────
//
//  Elle s'affiche avec ce qu'on a — le nombre de messages — et le
//  module repasse sur les bulles ouvertes quand la réponse arrive. Une
//  bulle qui attend un réseau est pire qu'une bulle courte.
// ════════════════════════════════════════════════════════════════════

import {
  comptesDeLaPage,
  type FaitDeJeu,
  faitsDepuis,
  ligneDuJeu,
  messagesDepuis,
} from "../../navigateur/infobulle.ts";

export type ReglagesDInfobulle = {
  readonly doc: Document;
  /** L'appel à `infobulles(p)`. Injecté : le harnais lui passe une
   *  réponse figée, et le module ne connaît pas Supabase. */
  readonly demander: (comptes: readonly number[]) => Promise<unknown>;
};

/** La classe que notre gabarit `mentions_tooltip` pose sur la bulle. */
const BULLE = "wm-bulle";
/** Le nœud où va la ligne de chiffres. Le gabarit l'écrit vide. */
const CHIFFRES = "wm-bulle__chiffres";
/** Ce que le gabarit a mis dedans : « Messages : 12 ». On le relit
 *  plutôt que de redemander au forum ce qu'il vient de dire. */
const MESSAGES = "wm-bulle__messages";

/** Le numéro de compte d'une bulle, lu dans son lien « Voir le profil ».
 *
 *  LE GABARIT NE PORTE PAS LE NUMÉRO EN CLAIR : `mentions_tooltip` n'a
 *  pas de variable pour ça. Mais `switch_button_tooltip_PROFILE.URL`
 *  vaut `/uN`, et c'est le lien qu'on écrit. On le relit donc, plutôt
 *  que d'ajouter au gabarit un attribut que Forumactif ne remplirait
 *  pas. */
function compteDeLaBulle(bulle: Element): number | null {
  for (const a of bulle.querySelectorAll("a[href]")) {
    const href = a.getAttribute("href") ?? "";
    const [n] = comptesDeLaPage([href]);
    if (n !== undefined) return n;
  }
  return null;
}

/** Écrit la ligne de chiffres dans une bulle. Rend `true` si elle a
 *  reçu quelque chose. */
function remplir(bulle: Element, faits: ReadonlyMap<number, FaitDeJeu>): boolean {
  const ou = bulle.querySelector(`.${CHIFFRES}`);
  if (ou === null) return false;

  const compte = compteDeLaBulle(bulle);
  const fait = compte === null ? undefined : faits.get(compte);
  const nb = messagesDepuis(bulle.querySelector(`.${MESSAGES}`)?.textContent ?? null);
  const ligne = ligneDuJeu(fait, nb);

  //  RIEN À DIRE, DONC RIEN D'ÉCRIT : une ligne vide prendrait sa
  //  place dans la mise en page, et la bulle aurait l'air cassée.
  ou.textContent = ligne;
  (ou as HTMLElement).hidden = ligne === "";
  return ligne !== "";
}

/** Les bulles ouvertes à cet instant. */
function bullesOuvertes(doc: Document): readonly Element[] {
  return [...doc.querySelectorAll(`.${BULLE}`)];
}

/** Pose l'infobulle enrichie sur la page.
 *
 *  Rend une fonction qui arrête l'observation — le harnais s'en sert,
 *  la page jamais. */
export function poserLInfobulle(r: ReglagesDInfobulle): () => void {
  const { doc } = r;

  //  LES FAITS ARRIVENT PLUS TARD, et la table est partagée par
  //  fermeture : les bulles ouvertes d'ici là se remplissent avec ce
  //  qu'elles ont, puis sont reprises.
  let faits: ReadonlyMap<number, FaitDeJeu> = new Map();

  const observateur = new MutationObserver((lots) => {
    for (const lot of lots) {
      for (const nœud of lot.addedNodes) {
        if (!(nœud instanceof Element)) continue;
        //  La bulle peut être le nœud lui-même ou vivre dedans : c'est
        //  l'enveloppe de tooltipster qui est insérée, pas la nôtre.
        if (nœud.classList.contains(BULLE)) remplir(nœud, faits);
        for (const b of nœud.querySelectorAll(`.${BULLE}`)) remplir(b, faits);
      }
    }
  });
  observateur.observe(doc.body, { childList: true, subtree: true });

  const comptes = comptesDeLaPage(
    [...doc.querySelectorAll("a[href]")].map((a) => a.getAttribute("href") ?? ""),
  );

  //  AUCUN PROFIL SUR LA PAGE, DONC AUCUN APPEL. C'est le cas de la
  //  plupart des pages d'annexes, et une requête pour rien s'y verrait
  //  dans les journaux de Supabase avant de se voir à l'écran.
  if (comptes.length === 0) return () => observateur.disconnect();

  r.demander(comptes)
    .then((brut) => {
      faits = faitsDepuis(brut);
      //  Les bulles déjà ouvertes sont reprises : sur un survol
      //  immédiat, la ligne se complète sous l'œil plutôt que de
      //  rester courte jusqu'au survol suivant.
      for (const b of bullesOuvertes(doc)) remplir(b, faits);
    })
    //  UNE BASE MUETTE N'EST PAS UNE PANNE DE PAGE. La bulle garde ce
    //  que le forum en dit — nom, avatar, rang, messages — et c'est
    //  très exactement ce qu'elle montrait avant qu'on s'en mêle.
    .catch(() => {});

  return () => observateur.disconnect();
}
