/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/blocs.ts
//
//  COUVERT PAR : outils/carnet.mjs — l'ordre, les interrupteurs, les
//  réglages, et ce qu'on peut ajouter.
//
//  « on peut réorganiser les blocs dans l'ordre que l'on souhaite » ·
//  « on peut ajouter des blocs de textes ou des blocs de chronologie si
//  on veut » — 3 décembre 2026.
//
//  ── CE MODULE NE DESSINE PAS LA FICHE ───────────────────────────────
//
//  Il range des blocs. Ce qu'un bloc CONTIENT est ailleurs — les liens
//  dans `liens.ts`, l'identité et les dates dans `histoire.ts` — et ce
//  qu'il DONNE est dans la base (`fiche_en_bbcode`, migration 0111).
//  Ici on décide de l'ordre, de l'interrupteur, du titre et des deux
//  réglages.
//
//  ── LES RÈGLES SONT CELLES DE `fiche-de-liens.ts` ───────────────────
//
//  Quels genres existent, lesquels sont uniques, comment on borne les
//  colonnes : tout vient du module pur, qui se mesure sans navigateur.
//  Ici il n'y a que des éléments posés et des requêtes.
//
//  ── ON ÉCRIT TOUT DE SUITE, ET ON REPEINT APRÈS ─────────────────────
//
//  Monter un bloc renumérote toute la liste et l'envoie d'un coup : un
//  seul PATCH par bloc déplacé, pas un par clic. La page se repeint
//  avec ce qu'elle vient d'envoyer, et relit au prochain chargement —
//  comme le tableau des RP depuis le 23 novembre.
// ════════════════════════════════════════════════════════════════════

import type { ConfigSupabase } from "./registre.ts";
import { motDeLInterrupteur } from "./histoire.ts";
import {
  A_QUOI,
  type Bloc,
  blocDepuis,
  blocsRanges,
  COLONNES_POSSIBLES,
  colonnesDuBloc,
  deplacer,
  ETATS_DE_RP,
  etatsDuBloc,
  type Genre,
  GENRES_UNIQUES,
  genresAAjouter,
  TITRE_PAR_DEFAUT,
} from "../../navigateur/fiche-de-liens.ts";
import { signalerLaFicheEcrite } from "./fiche-ecrite.ts";

export type ReglagesDesBlocs = {
  readonly doc: Document;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
  /** Le compte du forum : `fiche_blocs_par_defaut` s'en sert pour
   *  savoir DE QUEL personnage il s'agit — une connexion peut en
   *  porter plusieurs (migration 0029). */
  readonly forumUserId: number;
  /** Appelé après toute écriture : la fiche publiée a changé, et le
   *  bandeau de `liens.ts` doit le redire. */
  readonly surChangement?: () => void;
};

type Reponse = { ok: boolean; corps: unknown };

async function demander(
  r: ReglagesDesBlocs,
  chemin: string,
  options: RequestInit = {},
): Promise<Reponse> {
  const reponse = await fetch(`${r.acces.url}/rest/v1/${chemin}`, {
    credentials: "omit",
    ...options,
    headers: {
      apikey: r.acces.clePubliable,
      Authorization: `Bearer ${r.jeton}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(options.headers ?? {}),
    },
  }).catch(() => null);
  if (reponse === null || !reponse.ok) {
    console.error("wm/blocs :", chemin, "→", reponse?.status);
    return { ok: false, corps: null };
  }
  const corps = reponse.status === 204 ? null : await reponse.json().catch(() => null);
  //  L'APERÇU DE LA FICHE SE REPEINT après chaque écriture réussie.
  signalerLaFicheEcrite(options.method);
  return { ok: true, corps };
}

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  nom: K,
  classe = "",
  texte = "",
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(nom);
  if (classe !== "") e.className = classe;
  if (texte !== "") e.textContent = texte;
  return e;
}

export function poserLesBlocs(r: ReglagesDesBlocs): boolean {
  const doc = r.doc;
  const liste = doc.querySelector("[data-wm-blocs]");
  const choix = doc.querySelector("[data-wm-blocs-ajout-genre]");
  const ajouter = doc.querySelector("[data-wm-blocs-ajouter]");
  if (
    liste === null || !(choix instanceof HTMLSelectElement) ||
    !(ajouter instanceof HTMLElement)
  ) {
    console.error("wm/blocs : la page n'a pas toutes ses pièces");
    return false;
  }

  let blocs: Bloc[] = [];
  let charge = false;

  const dire = (mot: string): void => {
    const e = doc.querySelector("[data-wm-blocs-dit]");
    if (e !== null) e.textContent = mot;
  };

  /** Une ligne de la liste. */
  const ligneDuBloc = (b: Bloc, rang: number, combien: number): HTMLElement => {
    const li = el(doc, "li", "wm-blocs__bloc");
    li.dataset.wmGenre = b.genre;
    if (!b.affiche) li.dataset.wmEteint = "oui";

    // ── monter, descendre ────────────────────────────────────────
    const fleches = el(doc, "div", "wm-blocs__fleches");
    for (
      const [sens, signe, mot] of [["haut", "↑", "Monter"], ["bas", "↓", "Descendre"]] as const
    ) {
      const f = el(doc, "button", "wm-blocs__fleche", signe);
      f.type = "button";
      f.setAttribute("aria-label", `${mot} « ${TITRE_PAR_DEFAUT[b.genre]} »`);
      f.disabled = sens === "haut" ? rang === 0 : rang === combien - 1;
      f.addEventListener("click", () => void bouger(b.id, sens));
      fleches.append(f);
    }
    li.append(fleches);

    // ── le titre, et ce que le bloc contient ─────────────────────
    const corps = el(doc, "div", "wm-blocs__corps");
    const champ = el(doc, "input", "wm-blocs__titre");
    champ.type = "text";
    champ.value = b.titre;
    champ.placeholder = TITRE_PAR_DEFAUT[b.genre];
    champ.maxLength = 80;
    champ.setAttribute("aria-label", `Le titre du bloc « ${TITRE_PAR_DEFAUT[b.genre]} »`);
    //  `change` ET PAS `input` : une requête par lettre tapée ferait
    //  quarante écritures pour un titre de quarante signes.
    champ.addEventListener("change", () => void ecrire(b.id, { titre: champ.value.trim() }));
    corps.append(champ, el(doc, "p", "wm-blocs__dit", A_QUOI[b.genre]));

    //  ── LE TEXTE D'UN BLOC LIBRE ──────────────────────────────────
    //
    //  Il vit dans le bloc lui-même, et nulle part ailleurs : c'est le
    //  seul genre dont le contenu n'a pas de table à lui.
    if (b.genre === "texte" || b.genre === "histoire") {
      const zone = el(doc, "textarea", "wm-blocs__texte");
      zone.value = b.texte;
      zone.rows = 4;
      zone.maxLength = 6000;
      zone.placeholder = b.genre === "histoire"
        ? "Laisse vide pour reprendre le texte de ton histoire."
        : "Ce que tu veux dire.";
      zone.setAttribute("aria-label", `Le texte du bloc « ${TITRE_PAR_DEFAUT[b.genre]} »`);
      zone.addEventListener("change", () => void ecrire(b.id, { texte: zone.value }));
      corps.append(zone);
    }

    //  ── LES COLONNES DES LIENS ────────────────────────────────────
    //
    //  « proposer un affichage des lignes en 1 par colonne, 2 par
    //  colonne, 3 par colonnes ».
    if (b.genre === "liens") {
      const rangee = el(doc, "div", "wm-blocs__reglage");
      rangee.append(el(doc, "span", "wm-blocs__reglage-mot", "Par ligne"));
      const combienDeColonnes = colonnesDuBloc(b);
      for (const n of COLONNES_POSSIBLES) {
        const bouton = el(doc, "button", "wm-blocs__choix-bouton", String(n));
        bouton.type = "button";
        bouton.setAttribute("aria-pressed", n === combienDeColonnes ? "true" : "false");
        bouton.setAttribute("aria-label", `${n} lien${n > 1 ? "s" : ""} par ligne`);
        bouton.addEventListener(
          "click",
          () => void ecrire(b.id, { reglages: { ...b.reglages, colonnes: n } }),
        );
        rangee.append(bouton);
      }
      corps.append(rangee);
    }

    //  ── LES ÉTATS DE RP ───────────────────────────────────────────
    //
    //  « on peut afficher ceux prévus, en cours, terminés, abandonnés
    //  etc. » : une case par état, et ce qui n'est pas coché ne sort
    //  pas.
    if (b.genre === "rp") {
      const rangee = el(doc, "div", "wm-blocs__reglage");
      rangee.append(el(doc, "span", "wm-blocs__reglage-mot", "Montrer"));
      const montres = new Set(etatsDuBloc(b));
      for (const e of ETATS_DE_RP) {
        const bouton = el(doc, "button", "wm-blocs__choix-bouton", e.mot);
        bouton.type = "button";
        bouton.setAttribute("aria-pressed", montres.has(e.clef) ? "true" : "false");
        bouton.addEventListener("click", () => {
          const apres = new Set(montres);
          if (apres.has(e.clef)) apres.delete(e.clef);
          else apres.add(e.clef);
          void ecrire(b.id, {
            reglages: {
              ...b.reglages,
              etats: ETATS_DE_RP.map((x) => x.clef).filter((c) => apres.has(c)),
            },
          });
        });
        rangee.append(bouton);
      }
      corps.append(rangee);
    }

    li.append(corps);

    // ── affiché ou masqué, et la corbeille ───────────────────────
    //
    //  C'EST L'INTERRUPTEUR DE « MON HISTOIRE », pas un second.
    //  J'en avais dessiné un autre — une pastille pleine en
    //  majuscules —, et les deux se retrouvaient sur le même écran
    //  depuis que les onglets ont fusionné : des pastilles « AFFICHÉ »
    //  en haut, des interrupteurs « masqué » plus bas, pour la même
    //  question. Deux contrôles pour une idée, c'est une idée à
    //  apprendre deux fois.
    //
    //  `motDeLInterrupteur` vient du même endroit, pour la même
    //  raison : un mot écrit à deux endroits finit par ne plus être
    //  le même.
    const cote = el(doc, "div", "wm-blocs__cote");
    const bascule = el(
      doc,
      "button",
      "wm-histoire__bascule",
      motDeLInterrupteur(b.affiche),
    );
    bascule.type = "button";
    bascule.setAttribute("aria-pressed", b.affiche ? "true" : "false");
    bascule.addEventListener("click", () => void ecrire(b.id, { affiche: !b.affiche }));
    cote.append(bascule);

    //  ON NE SUPPRIME QUE CE QU'ON PEUT RECRÉER. Retirer le bloc des
    //  liens n'effacerait pas les liens, mais il faudrait savoir qu'on
    //  peut le remettre ; l'éteindre fait la même chose et se défait.
    if (!GENRES_UNIQUES.includes(b.genre)) {
      const corbeille = el(doc, "button", "wm-blocs__oter", "×");
      corbeille.type = "button";
      corbeille.setAttribute(
        "aria-label",
        `Retirer le bloc « ${b.titre || TITRE_PAR_DEFAUT[b.genre]} »`,
      );
      corbeille.addEventListener("click", () => void oter(b.id));
      cote.append(corbeille);
    }
    li.append(cote);
    return li;
  };

  const peindre = (): void => {
    const ranges = blocsRanges(blocs);
    liste.replaceChildren(
      ...ranges.map((b, i) => ligneDuBloc(b, i, ranges.length)),
    );

    //  CE QU'ON PEUT ENCORE AJOUTER, et rien d'autre : la base refuse
    //  un second bloc unique, et un choix qui mène à un refus
    //  n'explique rien.
    const possibles = genresAAjouter(blocs);
    choix.replaceChildren(...possibles.map((g) => {
      const o = doc.createElement("option");
      o.value = g;
      o.textContent = TITRE_PAR_DEFAUT[g];
      return o;
    }));
    choix.disabled = possibles.length === 0;
    if (ajouter instanceof HTMLButtonElement) ajouter.disabled = possibles.length === 0;

    if (!charge) return;
    dire(
      ranges.length === 0
        ? "Ta fiche n'a pas encore de blocs. « Ajouter » en pose un, ou publie-la telle quelle."
        : `${ranges.length} bloc${ranges.length > 1 ? "s" : ""}, dont ${
          ranges.filter((b) => b.affiche).length
        } affiché${
          ranges.filter((b) => b.affiche).length > 1 ? "s" : ""
        }. Un bloc éteint ne part pas dans le sujet.`,
    );
  };

  /** Une écriture, et la page qui suit. */
  const ecrire = async (id: string, valeurs: Record<string, unknown>): Promise<void> => {
    const avant = blocs;
    blocs = blocs.map((b) => (b.id === id ? { ...b, ...valeurs } as Bloc : b));
    peindre();
    const fait = await demander(r, `fiche_bloc?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(valeurs),
    });
    if (!fait.ok) {
      //  ON REMET CE QU'ON AVAIT, plutôt que de laisser l'écran dire
      //  une chose que la base ne dit pas.
      blocs = avant;
      peindre();
      dire("Ce changement n'a pas pu être enregistré. Recharge la page.");
      return;
    }
    r.surChangement?.();
  };

  /** Monter ou descendre : on renumérote tout, et on n'envoie que ce
   *  qui a bougé. */
  const bouger = async (id: string, sens: "haut" | "bas"): Promise<void> => {
    const avant = new Map(blocs.map((b) => [b.id, b.ordre]));
    blocs = deplacer(blocs, id, sens);
    peindre();
    const aEcrire = blocs.filter((b) => avant.get(b.id) !== b.ordre);
    if (aEcrire.length === 0) return;
    const faits = await Promise.all(
      aEcrire.map((b) =>
        demander(r, `fiche_bloc?id=eq.${encodeURIComponent(b.id)}`, {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ ordre: b.ordre }),
        })
      ),
    );
    if (faits.some((f) => !f.ok)) {
      dire("L'ordre n'a pas pu être enregistré. Recharge la page.");
      return;
    }
    r.surChangement?.();
  };

  const oter = async (id: string): Promise<void> => {
    const avant = blocs;
    blocs = blocs.filter((b) => b.id !== id);
    peindre();
    const fait = await demander(r, `fiche_bloc?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
    if (!fait.ok) {
      blocs = avant;
      peindre();
      dire("Ce bloc n'a pas pu être retiré. Recharge la page.");
      return;
    }
    r.surChangement?.();
  };

  const poser = async (genre: Genre): Promise<void> => {
    const fait = await demander(r, "fiche_bloc?select=*", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        joueur_id: r.joueurId,
        genre,
        //  AU BOUT DE LA LISTE : un bloc qu'on ajoute s'ajoute, il ne
        //  s'insère pas en tête de ce qu'on avait rangé.
        ordre: blocs.reduce((n, b) => Math.max(n, b.ordre), -1) + 1,
      }),
    });
    const neuf = Array.isArray(fait.corps) ? blocDepuis(fait.corps[0]) : null;
    if (!fait.ok || neuf === null) {
      dire("Ce bloc n'a pas pu être ajouté. Recharge la page.");
      return;
    }
    blocs = [...blocs, neuf];
    peindre();
    r.surChangement?.();
  };

  ajouter.addEventListener("click", () => {
    const genre = choix.value;
    if (genre !== "") void poser(genre as Genre);
  });

  /** La première lecture.
   *
   *  ── ON POSE LES BLOCS D'ORIGINE AU PREMIER PASSAGE ───────────────
   *
   *  Une fiche sans bloc se publie très bien — la fabrique lui rend
   *  l'ordre de la 0034 —, mais on ne peut rien y ranger tant qu'il
   *  n'y a rien à ranger. `fiche_blocs_par_defaut` ne touche pas à
   *  ceux qui existent, donc l'appeler deux fois ne coûte rien. */
  const charger = (): void => {
    if (charge) return;
    charge = true;
    void (async () => {
      const lu = await demander(r, "fiche_bloc?select=*&order=ordre,genre");
      const lus = Array.isArray(lu.corps)
        ? lu.corps.map(blocDepuis).filter((b): b is Bloc => b !== null)
        : [];
      if (lu.ok && lus.length === 0) {
        await demander(r, "rpc/fiche_blocs_par_defaut", {
          method: "POST",
          body: JSON.stringify({ p: { forumUserId: r.forumUserId } }),
        });
        const encore = await demander(r, "fiche_bloc?select=*&order=ordre,genre");
        blocs = Array.isArray(encore.corps)
          ? encore.corps.map(blocDepuis).filter((b): b is Bloc => b !== null)
          : [];
      } else {
        blocs = lus;
      }
      peindre();
    })();
  };

  peindre();
  for (const l of doc.querySelectorAll('[data-wm-carnet-onglet="mes-liens"]')) {
    l.addEventListener("click", charger);
  }
  const ou = globalThis.location?.hash;
  if (ou === "#mes-liens" || ou === "#mon-histoire") charger();

  return true;
}
