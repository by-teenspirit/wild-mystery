/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/blocs.ts
//
//  COUVERT PAR : outils/carnet.mjs — les interrupteurs des parties, le
//  mode de l'histoire, les colonnes des liens, les états des RP.
//
//  « "ordre des blocs" c'est pas compréhensible » · « pourquoi on peut
//  changer le titre de la première partie ? On doit juste avoir le bloc
//  d'informations et pouvoir l'afficher ou non » — 25 décembre 2026.
//
//  ── CE MODULE NE RANGE PLUS RIEN (0167) ─────────────────────────────
//
//  Jusqu'au 25 décembre, il montrait une liste de blocs à monter, à
//  renommer, à ajouter. La fiche suit maintenant son propre ordre, et
//  l'onglet aussi : cinq parties. Les blocs restent la vérité en base —
//  un interrupteur, des réglages —, et ce module ne fait plus que
//  poser ces interrupteurs là où chaque partie les montre.
//
//  LES BLOCS DE TEXTE D'AVANT ne se créent plus, mais ceux qui existent
//  se lisent, s'écrivent, s'éteignent et se retirent, dans l'histoire :
//  un texte qu'on ne voit plus dans le carnet ne doit pas rester dans
//  la fiche sans qu'on puisse y toucher.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import {
  type Bloc,
  blocDepuis,
  colonnesDuBloc,
  etatsDuBloc,
  type Genre,
  GENRES_ETEINTS_A_LA_NAISSANCE,
  genresManquants,
  interrupteursDuMode,
  modeDeLHistoire,
  MODES_DE_L_HISTOIRE,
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
      ...enTeteDuMembre(),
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
  if (doc.querySelector('[data-wm-partie="identite"]') === null) {
    console.error("wm/blocs : la page n'a pas ses parties");
    return false;
  }

  let blocs: Bloc[] = [];
  let charge = false;

  const dire = (mot: string): void => {
    const e = doc.querySelector("[data-wm-blocs-dit]");
    if (e !== null) e.textContent = mot;
  };

  const duGenre = (g: Genre): Bloc | undefined => blocs.find((b) => b.genre === g);

  // ── peindre ───────────────────────────────────────────────────────

  const peindre = (): void => {
    for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-partie-bascule]")) {
      const bloc = duGenre(b.dataset.wmPartieBascule as Genre);
      b.setAttribute("aria-checked", String(bloc?.affiche ?? false));
      b.toggleAttribute("disabled", bloc === undefined);
    }
    //  LE MODE DE L'HISTOIRE, lu sur les interrupteurs. Les deux moitiés
    //  restent visibles dans le carnet même éteintes : on prépare sa
    //  chronologie avant de la montrer. Elles pâlissent, c'est tout.
    const mode = modeDeLHistoire(blocs);
    for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-histoire-montre]")) {
      b.setAttribute("aria-pressed", String(b.dataset.wmHistoireMontre === mode));
    }
    for (const m of doc.querySelectorAll<HTMLElement>("[data-wm-histoire-morceau]")) {
      const allume = m.dataset.wmHistoireMorceau === "texte"
        ? mode === "texte" || mode === "deux"
        : mode === "chronologie" || mode === "deux";
      m.dataset.wmEteint = allume ? "non" : "oui";
    }
    const liens = duGenre("liens");
    const colonnes = liens === undefined ? 2 : colonnesDuBloc(liens);
    for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-liens-colonnes]")) {
      b.setAttribute("aria-pressed", String(Number(b.dataset.wmLiensColonnes) === colonnes));
    }
    const rp = duGenre("rp");
    const etats = new Set(rp === undefined ? [] : etatsDuBloc(rp));
    for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-rp-etat]")) {
      b.setAttribute("aria-pressed", String(etats.has(b.dataset.wmRpEtat ?? "")));
    }
    //  LA DESCRIPTION DES RP (0168) : le texte du bloc des RP.
    const motDesRp = doc.querySelector<HTMLTextAreaElement>("[data-wm-rp-texte]");
    if (motDesRp !== null && doc.activeElement !== motDesRp) motDesRp.value = rp?.texte ?? "";
    peindreLesTextes();
  };

  /** Les blocs de texte d'avant la 0167 : leur texte, leur
   *  interrupteur, leur corbeille. */
  const peindreLesTextes = (): void => {
    const zone = doc.querySelector<HTMLElement>("[data-wm-blocs-textes-zone]");
    const liste = doc.querySelector<HTMLElement>("[data-wm-blocs-textes]");
    if (zone === null || liste === null) return;
    const textes = blocs.filter((b) => b.genre === "texte");
    zone.hidden = textes.length === 0;
    if (liste.contains(doc.activeElement)) return;
    liste.replaceChildren(...textes.map((b) => {
      const li = el(doc, "li", "wm-partie__texte");
      if (!b.affiche) li.dataset.wmEteint = "oui";
      const tete = el(doc, "div", "wm-partie__etiquette-rangee");
      tete.append(el(doc, "span", "wm-partie__etiquette", b.titre || "Un texte"));
      const outils = el(doc, "span", "wm-partie__outils");
      const bascule = el(doc, "button", "wm-forme__bascule");
      bascule.type = "button";
      bascule.setAttribute("role", "switch");
      bascule.setAttribute("aria-checked", String(b.affiche));
      bascule.append(
        el(doc, "span", "wm-forme__bascule-mot", `Afficher « ${b.titre || "ce texte"} »`),
      );
      bascule.addEventListener("click", () => void ecrire(b.id, { affiche: !b.affiche }));
      const oter = el(doc, "button", "wm-carnet__bouton", "Retirer");
      oter.type = "button";
      oter.addEventListener("click", () => void oterLeTexte(b.id));
      outils.append(bascule, oter);
      tete.append(outils);
      const zoneTexte = el(doc, "textarea", "wm-histoire__texte");
      zoneTexte.value = b.texte;
      zoneTexte.rows = 4;
      zoneTexte.maxLength = 6000;
      zoneTexte.setAttribute("aria-label", `Le texte « ${b.titre || "sans titre"} »`);
      zoneTexte.addEventListener("change", () => void ecrire(b.id, { texte: zoneTexte.value }));
      li.append(tete, zoneTexte);
      return li;
    }));
  };

  // ── écrire ────────────────────────────────────────────────────────

  /** Une écriture, et la page qui suit. */
  const ecrire = async (id: string, valeurs: Record<string, unknown>): Promise<boolean> => {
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
      return false;
    }
    r.surChangement?.();
    return true;
  };

  const oterLeTexte = async (id: string): Promise<void> => {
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
      dire("Ce texte n'a pas pu être retiré. Recharge la page.");
      return;
    }
    r.surChangement?.();
  };

  // ── les gestes ────────────────────────────────────────────────────

  for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-partie-bascule]")) {
    b.addEventListener("click", () => {
      const bloc = duGenre(b.dataset.wmPartieBascule as Genre);
      if (bloc !== undefined) void ecrire(bloc.id, { affiche: !bloc.affiche });
    });
  }

  //  « nous ne pouvons pas décider de ne pas afficher l'histoire » (31
  //  décembre). Le bouton se pose ici si la page collée ne l'a pas encore.
  const lesDeux = doc.querySelector<HTMLElement>('[data-wm-histoire-montre="deux"]');
  if (lesDeux !== null && doc.querySelector('[data-wm-histoire-montre="rien"]') === null) {
    const rien = el(doc, "button", "wm-forme__seg", "Rien");
    rien.type = "button";
    rien.dataset.wmHistoireMontre = "rien";
    rien.setAttribute("aria-pressed", "false");
    lesDeux.after(rien);
  }

  //  « on peut afficher une histoire en bloc, une chronologie ou les
  //  deux » : un clic écrit l'histoire et TOUTES les chronologies.
  for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-histoire-montre]")) {
    b.addEventListener("click", () => {
      const mode = b.dataset.wmHistoireMontre as typeof MODES_DE_L_HISTOIRE[number];
      if (!(MODES_DE_L_HISTOIRE as readonly string[]).includes(mode)) return;
      const voulu = interrupteursDuMode(mode);
      void (async () => {
        for (const bloc of blocs) {
          const cible = bloc.genre === "histoire"
            ? voulu.histoire
            : bloc.genre === "chronologie"
            ? voulu.chronologie
            : null;
          if (cible !== null && bloc.affiche !== cible) {
            if (!(await ecrire(bloc.id, { affiche: cible }))) return;
          }
        }
      })();
    });
  }

  for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-liens-colonnes]")) {
    b.addEventListener("click", () => {
      const liens = duGenre("liens");
      const n = Number(b.dataset.wmLiensColonnes);
      if (liens === undefined || colonnesDuBloc(liens) === n) return;
      void ecrire(liens.id, { reglages: { ...liens.reglages, colonnes: n } });
    });
  }

  for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-rp-etat]")) {
    b.addEventListener("click", () => {
      const rp = duGenre("rp");
      const clef = b.dataset.wmRpEtat ?? "";
      if (rp === undefined || clef === "") return;
      const apres = new Set(etatsDuBloc(rp));
      if (apres.has(clef)) apres.delete(clef);
      else apres.add(clef);
      const ordre = ["prevu", "en-cours", "solo", "en-pause", "abandonne", "cloture"];
      void ecrire(rp.id, {
        reglages: { ...rp.reglages, etats: ordre.filter((c) => apres.has(c)) },
      });
    });
  }

  //  « on peut ajouter une description de nos rps si on le souhaite »
  //  (0168) : elle s'écrit après une pause de frappe, comme le reste.
  const motDesRp = doc.querySelector<HTMLTextAreaElement>("[data-wm-rp-texte]");
  let minuteurDesRp: ReturnType<typeof setTimeout> | undefined;
  motDesRp?.addEventListener("input", () => {
    if (minuteurDesRp !== undefined) clearTimeout(minuteurDesRp);
    minuteurDesRp = setTimeout(() => {
      const rp = duGenre("rp");
      if (rp !== undefined && motDesRp.value !== rp.texte) {
        void ecrire(rp.id, { texte: motDesRp.value.slice(0, 6000) });
      }
    }, 2000);
  });

  // ── la première lecture ───────────────────────────────────────────
  //
  //  UNE FICHE JAMAIS RANGÉE reçoit ses blocs d'origine
  //  (`fiche_blocs_par_defaut`), et UN GENRE QUI MANQUE — une seconde
  //  chronologie retirée avant la 0167, par exemple — se pose : chaque
  //  partie doit avoir son interrupteur.
  const lire = async (): Promise<Bloc[]> => {
    const lu = await demander(r, "fiche_bloc?select=*&order=ordre,genre");
    return Array.isArray(lu.corps)
      ? lu.corps.map(blocDepuis).filter((b): b is Bloc => b !== null)
      : [];
  };

  const charger = (): void => {
    if (charge) return;
    charge = true;
    void (async () => {
      let lus = await lire();
      if (lus.length === 0) {
        await demander(r, "rpc/fiche_blocs_par_defaut", {
          method: "POST",
          body: JSON.stringify({ p: { forumUserId: r.forumUserId } }),
        });
        lus = await lire();
      }
      const manquants = genresManquants(lus);
      if (manquants.length > 0) {
        await Promise.all(manquants.map((genre) =>
          demander(r, "fiche_bloc", {
            method: "POST",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify({
              joueur_id: r.joueurId,
              genre,
              affiche: !GENRES_ETEINTS_A_LA_NAISSANCE.includes(genre),
            }),
          })
        ));
        lus = await lire();
      }
      blocs = lus;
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
