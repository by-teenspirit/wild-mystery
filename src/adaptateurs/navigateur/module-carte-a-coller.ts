/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-carte-a-coller.ts
//
//  COUVERT PAR : outils/carte-bouton.mjs
//
//  LE BOUTON QUI ÉCRIT SA CARTE DE DRESSEUR, sur `/f45`.
//
//  « Au lieu que le staff poste la Trainer Card des joueurs, c'est
//  possible que la personne peut poster elle-même sa trainer card ?
//  avec un bouton ? […] Ce que je veux, c'est poster la Trainer Card
//  ici : /f45 » — 1er décembre.
//
//  ── LE JOUEUR CLIQUE, NOTRE SCRIPT ÉCRIT, LE JOUEUR ENVOIE ──────────
//
//  La règle du projet, et elle ne bouge pas : aucun robot ne poste à la
//  place de quelqu'un. Ce module remplit l'éditeur, met le titre, et
//  s'arrête là. C'est le même geste que « Signaler ma présentation » et
//  que le bouton de validation.
//
//  ── IL N'Y A PAS DE BOUTON « ACTUALISER », ET C'EST LA BONNE NOUVELLE
//
//  Le code collé est un MARQUEUR : `module-tcard` le remplit depuis
//  `carte_dresseur` à CHAQUE affichage de la page. La carte est donc
//  déjà toujours juste — l'équipe, les badges, les pokédollars, le
//  Pokédex.
//
//  Un bouton « actualiser » n'aurait rien à actualiser. Pire : il
//  laisserait croire que la carte peut être périmée, et quelqu'un
//  finirait par le cliquer tous les lundis pour rien. Même raison pour
//  une repasse régulière — il n'y a rien à repasser.
//
//  ── ET LE DÉPART EST DANS LE CARNET, 1er décembre ───────────────────
//
//  « On peut pas plutôt avoir le bouton ici : "Poster ma Trainer Card"
//  [sur /h17-mon-carnet] ».
//
//  Le carnet est une page HTML : il n'y a pas d'éditeur dedans, donc
//  rien à remplir là-bas. Ce qu'il porte est un LIEN vers
//  `/post?f=45&mode=newtopic#wm-carte`.
//
//  `#wm-carte` EST CE QUI GARDE LE SEUL CLIC. Avec lui, ce module
//  n'attend pas qu'on appuie : il écrit le code dès l'arrivée. On part
//  du carnet, on atterrit sur un éditeur déjà rempli, on relit, on
//  envoie.
//
//  SANS LUI, LE BOUTON RESTE UN BOUTON. Quelqu'un qui arrive sur `/f45`
//  par ses propres moyens n'a pas demandé qu'on lui écrive un message :
//  il voit le bouton et décide.
//
//  ── CE QU'IL SAIT TOUT SEUL, ET CE QU'IL NE DEVINE PAS ──────────────
//
//  Le pseudo et le numéro viennent de `_userdata`, que Forumactif pose
//  sur chaque page. L'avatar vient du profil, par la fonction que
//  l'appelant passe — la même que la barre de navigation utilise, avec
//  son cache.
//
//  SANS AVATAR, LE CADRE RESTE VIDE plutôt que de porter une adresse
//  inventée. Le joueur colle la sienne, et c'est une ligne à changer
//  dans un code qu'il a sous les yeux.
// ════════════════════════════════════════════════════════════════════

import {
  type ArenePourLaCarte,
  arenesPourLaCarte,
  codeDeLaCarte,
  degraisser,
  titreDuSujet,
} from "../../navigateur/carte-a-coller.ts";
import { forumDeLAdresse } from "../../navigateur/tableau-des-rp.ts";

/** La section où les cartes se postent. */
export const SECTION = 45;

/** Le fragment que le lien du carnet ajoute à l'adresse.
 *
 *  C'est lui qui garde le SEUL CLIC : venu du carnet, le code s'écrit
 *  à l'arrivée. */
export const DEPUIS_LE_CARNET = "#wm-carte";

/** Le bouton doit-il se montrer ?
 *
 *  ── L'ADRESSE, ET PAS LE FIL D'ARIANE ──────────────────────────────
 *
 *  Sur `/post`, le numéro du forum est DANS l'adresse — c'est même la
 *  seule chose qui dise dans quel forum on s'apprête à écrire, et rien
 *  ne promet que Forumactif y serve un fil d'Ariane. C'est la leçon du
 *  formulaire de la fiche, déjà écrite dans `tableau-des-rp.ts`.
 *
 *  ── ET SEULEMENT POUR UN NOUVEAU SUJET ─────────────────────────────
 *
 *  `mode=newtopic`. En réponse à la carte de quelqu'un d'autre, ou en
 *  édition, un bouton qui écrit SA carte n'a aucun sens — et il
 *  écrirait sa carte dans le message d'un autre. */
export function doitMontrerLeBouton(
  { recherche, connecte, editeur }: {
    recherche: string;
    connecte: boolean;
    editeur: boolean;
  },
): boolean {
  if (!connecte || !editeur) return false;
  return adresseQuiVeutLeBouton(recherche);
}

/** L'adresse, et elle seule : le bon forum, et un NOUVEAU sujet.
 *
 *  SORTIE DE `doitMontrerLeBouton` POUR QUE LE GUETTEUR PUISSE LA
 *  POSER SEULE. Sur toute autre page il n'y a pas seulement rien à
 *  poser, il n'y a rien à guetter — et un observateur qui tourne
 *  quinze secondes sur chaque page du forum pour ne jamais rien
 *  trouver est une fuite. C'est le mot de `guetterLEditeur`, dans
 *  `module-mention.ts`, et la même raison. */
export function adresseQuiVeutLeBouton(recherche: string): boolean {
  if (forumDeLAdresse(recherche) !== SECTION) return false;
  return new URLSearchParams(recherche).get("mode") === "newtopic";
}

/** Qui regarde la page, tel que Forumactif le pose. */
export function quiRegarde(): { pseudo: string; numero: number | null } | null {
  // deno-lint-ignore no-explicit-any
  const u = (globalThis as any)._userdata;
  if (typeof u !== "object" || u === null) return null;
  if (Number(u.session_logged_in) !== 1) return null;
  const pseudo = typeof u.username === "string" ? u.username.trim() : "";
  if (pseudo === "") return null;
  const n = Number(u.user_id);
  return { pseudo, numero: Number.isInteger(n) && n > 0 ? n : null };
}

/** L'instance SCEditor de la page de rédaction, ou `null`.
 *
 *  LE MÊME SÉLECTEUR QUE PARTOUT : `#text_editor_textarea`. Sur
 *  `/post` c'est l'éditeur principal, pas la réponse rapide, mais
 *  Forumactif lui donne le même identifiant. */
// deno-lint-ignore no-explicit-any
export function editeurDeLaPage(doc: Document): any {
  // deno-lint-ignore no-explicit-any
  const jq = (globalThis as any).jQuery;
  if (typeof jq !== "function") return null;
  const ta = doc.querySelector("#text_editor_textarea");
  if (ta === null) return null;
  try {
    const inst = jq(ta).sceditor("instance");
    return inst !== undefined && inst !== null && typeof inst.val === "function" ? inst : null;
  } catch {
    return null;
  }
}

/** Le titre du sujet, posé seulement s'il est vide.
 *
 *  ON N'ÉCRASE PAS CE QUE LE JOUEUR A TAPÉ. Il a peut-être écrit « Ma
 *  carte » avant de cliquer, et le lui remplacer serait une surprise
 *  désagréable pour un confort.
 *
 *  LE TEXTE VIENT DE `titreDuSujet`, pas d'ici : « il faudrait aussi
 *  pré-remplir le titre : Trainer Card de Jake Dalziel » — et ce titre
 *  est aussi ce que le répertoire cherchera un jour pour retrouver la
 *  carte de quelqu'un. Un mot écrit à deux endroits finit par ne plus
 *  être le même. */
export function poserLeTitre(doc: Document, titre: string): boolean {
  const champ = doc.querySelector<HTMLInputElement>('input[name="subject"]');
  if (champ === null) return false;
  if (champ.value.trim() !== "") return false;
  champ.value = titre;
  return true;
}

/** Écrit le code dans l'éditeur, et dit si ça a marché.
 *
 *  ON N'ÉCRASE PAS UN BROUILLON non plus : si le joueur a commencé à
 *  écrire, le code se met à la suite. */
// deno-lint-ignore no-explicit-any
export function ecrire(ed: any, code: string): boolean {
  try {
    const dedans = String(ed.val() ?? "").trim();
    ed.val(dedans === "" ? code : `${dedans}\n\n${code}`);
    ed.focus();
    return true;
  } catch {
    return false;
  }
}

/** Pose le bouton sur la page de rédaction de `/f45`. */
export function poserLeBoutonDeLaCarte(
  { doc = document, arenes, avatar }: {
    doc?: Document;
    /** `data/arenes.json`, déjà lu. */
    arenes: () => Promise<unknown>;
    /** L'adresse de l'image du joueur, ou `null`. */
    avatar: (profil: string) => Promise<string | null>;
  },
): boolean {
  const qui = quiRegarde();
  if (
    !doitMontrerLeBouton({
      recherche: doc.defaultView?.location.search ?? "",
      connecte: qui !== null,
      editeur: editeurDeLaPage(doc) !== null,
    }) || qui === null
  ) {
    return false;
  }
  //  DEUX FOIS NE DONNE PAS DEUX BOUTONS : ce module peut être rappelé
  //  si la page change d'onglet d'édition.
  if (doc.querySelector("[data-wm-carte-ecrire]") !== null) return false;

  const rangee = doc.createElement("div");
  rangee.className = "wm-carte-bouton";

  const dit = doc.createElement("p");
  dit.className = "wm-carte-bouton__dit";
  dit.setAttribute("data-wm-carte-dit", "");
  //  CE QUE LE BOUTON FAIT, ÉCRIT AVANT QU'ON CLIQUE. « Écrire ma
  //  carte » ne dit pas que le code se remplit tout seul ensuite, et
  //  c'est justement la question qu'on se pose en le voyant.
  dit.textContent = "Ta carte se remplit toute seule à chaque affichage : " +
    "équipe, badges, pokédollars, Pokédex. Rien à actualiser ensuite.";
  rangee.append(dit);

  const faire = doc.createElement("button");
  faire.type = "button";
  faire.className = "wm-carnet__bouton wm-carnet__bouton--plein";
  faire.setAttribute("data-wm-carte-ecrire", "");
  faire.textContent = "Écrire ma carte de dresseur";
  rangee.append(faire);

  const resultat = doc.createElement("p");
  resultat.className = "wm-carte-bouton__resultat";
  resultat.setAttribute("data-wm-carte-resultat", "");
  rangee.append(resultat);

  const ecrireLaCarte = (): void => {
    faire.disabled = true;
    void (async () => {
      let liste: ArenePourLaCarte[] = [];
      try {
        liste = arenesPourLaCarte(await arenes());
      } catch {
        liste = [];
      }
      if (liste.length === 0) {
        //  SANS LES ARÈNES, PAS DE CARTE À MOITIÉ. Une carte sans ses
        //  badges se collerait et resterait sans badges pour toujours :
        //  le script les allume, il ne les crée pas.
        resultat.textContent = "La liste des arènes n'a pas pu être lue. " +
          "Réessaie dans un moment, ou copie le code depuis l'annexe de la carte.";
        faire.disabled = false;
        return;
      }

      const ed = editeurDeLaPage(doc);
      if (ed === null) {
        resultat.textContent = "L'éditeur n'a pas répondu. Recharge la page.";
        faire.disabled = false;
        return;
      }

      const sonAvatar = qui.numero === null
        ? null
        : await avatar(`/u${qui.numero}`).catch(() => null);

      //  DÉGRAISSÉ AVANT D'ÊTRE ÉCRIT. « Le code doit être en .min
      //  sinon ça donne trop d'espaces » — 1er décembre, mesuré sur
      //  `/t1021` : 121 rafales d'espaces. `codeDeLaCarte` met en
      //  forme pour que le gabarit se RELISE dans le dépôt ; l'éditeur
      //  de Forumactif, lui, transforme une partie de ces retours à la
      //  ligne en `<br />`. Le gabarit à coller passait déjà par
      //  `outils/minifier-le-code.py` ; le bouton ne passait par rien.
      const code = degraisser(codeDeLaCarte({
        pseudo: qui.pseudo,
        numero: qui.numero,
        avatar: sonAvatar ?? "",
      }, liste));

      if (!ecrire(ed, code)) {
        resultat.textContent = "Le code n'a pas pu être écrit.";
        faire.disabled = false;
        return;
      }
      poserLeTitre(doc, titreDuSujet(qui.pseudo));
      //  ET ON DIT CE QU'IL RESTE À FAIRE. Sans avatar, il y a une
      //  ligne à remplir, et c'est maintenant ou jamais : une fois le
      //  message envoyé, il faudra l'éditer.
      resultat.textContent = sonAvatar === null
        ? "Code écrit. Ton avatar n'a pas été trouvé : remplace " +
          "l'adresse vide de la première image, puis envoie."
        : "Code écrit. Relis-le et envoie.";
    })();
  };
  faire.addEventListener("click", ecrireLaCarte);

  const envoi = doc.querySelector<HTMLElement>('input[type="submit"][name="post"]');
  const forme = envoi?.closest("form") ?? doc.querySelector("form");
  if (forme === null) return false;
  forme.before(rangee);

  //  ── VENU DU CARNET : ON ÉCRIT SANS ATTENDRE ─────────────────────
  //
  //  Le lien du carnet porte `#wm-carte`. Il dit « j'ai déjà cliqué,
  //  là-bas » — demander un second clic ici serait exactement le geste
  //  de trop que ce lien existe pour éviter.
  //
  //  `#wm-carte` ET PAS N'IMPORTE QUEL FRAGMENT : Forumactif en pose
  //  lui-même (`#quick_reply`, `#15739`), et écrire un message parce
  //  que quelqu'un a suivi une ancre serait une surprise désagréable.
  if (doc.defaultView?.location.hash === DEPUIS_LE_CARNET) ecrireLaCarte();
  return true;
}

/** Pose le bouton dès que l'éditeur existe, et pas avant.
 *
 *  ── LE DÉFAUT DU 1er DÉCEMBRE ──────────────────────────────────────
 *
 *  « Le bouton s'affiche dans le carnet. Par contre, quand je clique
 *  dessus, le message qui s'ouvre est vide. »
 *
 *  Mesuré sur `/post` : rien du tout. Pas de bouton, pas de code, et
 *  aucune erreur — `marqueurs: 0`. La cause n'est pas dans le module,
 *  elle est dans le MOMENT où on l'appelle : `js/wild-mystery.ts` le
 *  lance dans `desQueLeCorpsEstLa`, et à cet instant SCEditor n'est
 *  pas monté. `editeurDeLaPage` rend donc `null`, `doitMontrerLeBouton`
 *  dit non, et le module sort proprement — pour toujours, parce que
 *  personne ne repassait.
 *
 *  LA PREUVE, PRISE SUR LA PAGE : cinq secondes après le chargement,
 *  jQuery 1.7.2 est là, `jQuery.fn.sceditor` est une fonction,
 *  `#text_editor_textarea` existe et `sceditor("instance")` rend un
 *  objet dont `val` est une fonction. Tout ce que le module demande
 *  était vrai — juste plus tard que son seul essai.
 *
 *  ON GUETTE AU LIEU DE DEVINER UN DÉLAI. Un `setTimeout(1500)`
 *  marcherait presque toujours et raterait les connexions lentes,
 *  c'est-à-dire exactement celles où le joueur attend déjà. La borne de
 *  quinze secondes est celle de `guetterLEditeur` — passé ce temps,
 *  l'éditeur ne viendra plus, et l'observateur se débranche. */
export function guetterLeBoutonDeLaCarte(
  args: {
    doc?: Document;
    arenes: () => Promise<unknown>;
    avatar: (profil: string) => Promise<string | null>;
    limiteMs?: number;
  },
): void {
  const doc = args.doc ?? document;
  //  LA BARRIÈRE D'ADRESSE AVANT L'OBSERVATEUR, pas dedans.
  if (!adresseQuiVeutLeBouton(doc.defaultView?.location.search ?? "")) return;
  if (poserLeBoutonDeLaCarte(args)) return;
  const racine = doc.documentElement;
  if (racine === null) return;
  const obs = new MutationObserver(() => {
    if (poserLeBoutonDeLaCarte(args)) obs.disconnect();
  });
  obs.observe(racine, { childList: true, subtree: true });
  globalThis.setTimeout(() => obs.disconnect(), args.limiteMs ?? 15000);
}
