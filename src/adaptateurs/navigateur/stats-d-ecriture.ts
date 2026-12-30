/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/stats-d-ecriture.ts
//
//  COUVERT PAR : outils/carnet.mjs — le volet, les objectifs, le
//  tableau, le sprint noté.
//
//  LE VOLET « OBJECTIFS ET STATS » DE L'ONGLET ÉCRIRE.
//
//  Aujourd'hui, la semaine, la série ; les mots jour par jour (ou mois
//  par mois) ; les objectifs ; ce qui s'est écrit depuis l'arrivée.
//  Lu à chaque fois que le volet se montre, jamais au chargement du
//  carnet. Ce qui se calcule est dans `src/navigateur/stats-d-ecriture.ts`.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import {
  barres,
  direCeQuiReste,
  jourLong,
  lireLesStats,
  lundiDe,
  nombre,
  part,
  septJours,
  type StatsDEcriture,
} from "../../navigateur/stats-d-ecriture.ts";

export type ReglagesDesStats = {
  readonly doc: Document;
  readonly hote: HTMLElement;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
};

type Objectifs = Readonly<Record<string, number>>;
type Mots = Readonly<Record<string, number>>;

const tete = (r: { acces: ConfigSupabase; jeton: string }) => ({
  apikey: r.acces.clePubliable,
  Authorization: `Bearer ${r.jeton}`,
  ...enTeteDuMembre(),
  "Content-Type": "application/json",
  Accept: "application/json",
});

/** Note un sprint mené jusqu'au bout (0187). Silencieux s'il échoue : un
 *  sprint est un confort, sa trace aussi. */
export async function noterUnSprint(
  acces: ConfigSupabase,
  jeton: string,
  joueurId: string,
  minutes: number,
  mots: number,
): Promise<boolean> {
  if (!(minutes >= 1 && minutes <= 240)) return false;
  const r = await fetch(`${acces.url}/rest/v1/sprint_fait`, {
    method: "POST",
    credentials: "omit",
    headers: { ...tete({ acces, jeton }), Prefer: "return=minimal" },
    body: JSON.stringify({
      joueur_id: joueurId,
      minutes: Math.round(minutes),
      mots: Math.max(0, Math.min(100000, Math.round(mots))),
    }),
  }).catch(() => null);
  return r !== null && r.ok;
}

async function rpc(r: ReglagesDesStats, nom: string, corps: unknown): Promise<unknown> {
  const rep = await fetch(`${r.acces.url}/rest/v1/rpc/${nom}`, {
    method: "POST",
    credentials: "omit",
    headers: tete(r),
    body: JSON.stringify(corps),
  }).catch(() => null);
  if (rep === null || !rep.ok) return null;
  return await rep.json().catch(() => null);
}

export function poserLesStats(r: ReglagesDesStats): { relire(): Promise<void> } {
  const doc = r.doc;
  const el = <K extends keyof HTMLElementTagNameMap>(
    nom: K,
    classe = "",
    texte = "",
  ): HTMLElementTagNameMap[K] => {
    const e = doc.createElement(nom);
    if (classe !== "") e.className = classe;
    if (texte !== "") e.textContent = texte;
    return e;
  };

  let stats: StatsDEcriture | null = null;
  let objectifs: Objectifs = {};
  let mots: Mots = {};
  let vue: "jours" | "mois" = "jours";
  let enTableau = false;

  r.hote.textContent = "";
  r.hote.classList.add("wm-stats");

  // ── les trois cartes du haut ─────────────────────────────────────

  const cartes = el("div", "wm-stats__cartes");
  const carte = (titre: string, cle: string) => {
    const c = el("section", "wm-stats__carte");
    c.dataset.wmStatsCarte = cle;
    c.append(el("h2", "wm-stats__surtitre", titre));
    const chiffre = el("p", "wm-stats__chiffre");
    const jauge = el("div", "wm-stats__jauge");
    jauge.setAttribute("role", "img");
    const plein = el("span", "wm-stats__jauge-plein");
    jauge.append(plein);
    const dit = el("p", "wm-stats__dit");
    c.append(chiffre, jauge, dit);
    cartes.append(c);
    return { chiffre, jauge, plein, dit };
  };
  const jour = carte("Aujourd'hui", "jour");
  const semaine = carte("Cette semaine", "semaine");
  const serie = el("section", "wm-stats__carte");
  serie.dataset.wmStatsCarte = "serie";
  serie.append(el("h2", "wm-stats__surtitre", "Ma série"));
  const serieChiffre = el("p", "wm-stats__chiffre");
  const serieJours = el("div", "wm-stats__sept");
  serieJours.setAttribute("role", "list");
  serieJours.setAttribute("aria-label", "Les sept derniers jours");
  serie.append(serieChiffre, serieJours);
  cartes.append(serie);

  // ── les barres ───────────────────────────────────────────────────

  const bas = el("div", "wm-stats__bas");
  const graphe = el("section", "wm-stats__graphe wm-stats__carte");
  const grapheTete = el("div", "wm-stats__graphe-tete");
  const grapheTitre = el("h2", "wm-stats__titre", "Mes mots, jour par jour");
  const bascules = el("span", "wm-stats__vues");
  bascules.setAttribute("role", "group");
  bascules.setAttribute("aria-label", "La période");
  const vueBouton = (v: "jours" | "mois", mot: string) => {
    const b = el("button", "wm-ecrire__duree", mot);
    b.type = "button";
    b.dataset.wmStatsVue = v;
    b.addEventListener("click", () => {
      vue = v;
      peindre();
    });
    bascules.append(b);
    return b;
  };
  const vueJours = vueBouton("jours", "30 jours");
  const vueMois = vueBouton("mois", "12 mois");
  const tableauBouton = el("button", "wm-ecrire__duree", "En tableau");
  tableauBouton.type = "button";
  tableauBouton.dataset.wmStatsTableau = "";
  tableauBouton.addEventListener("click", () => {
    enTableau = !enTableau;
    peindre();
  });
  bascules.append(tableauBouton);
  grapheTete.append(grapheTitre, bascules);
  const zone = el("div", "wm-stats__zone");
  const echelle = el("span", "wm-stats__echelle");
  const lesBarres = el("div", "wm-stats__barres");
  lesBarres.dataset.wmStatsBarres = "";
  const axe = el("div", "wm-stats__axe");
  zone.append(echelle, lesBarres);
  //  PAS DE `<table>` DANS LE CARNET (« je veux pas de tableau, que du
  //  flexbox ») : la vue en liste est une liste, ligne par ligne.
  const tableau = el("ul", "wm-stats__tableau");
  tableau.dataset.wmStatsTableauVu = "";
  const legende = el(
    "p",
    "wm-stats__dit",
    "En foncé : la semaine en cours. Compté quand tu envoies depuis le carnet.",
  );
  graphe.append(grapheTete, zone, axe, tableau, legende);

  // ── les objectifs et le total ────────────────────────────────────

  const cote = el("section", "wm-stats__carte wm-stats__cote");
  cote.append(el("h2", "wm-stats__titre", "Mes objectifs"));
  const champObjectif = (mot: string, portee: string, unite: string) => {
    const lab = el("label", "wm-stats__objectif");
    lab.append(el("span", "wm-stats__objectif-mot", mot));
    const bloc = el("span", "wm-stats__objectif-champ");
    const champ = el("input");
    champ.type = "number";
    champ.min = "0";
    champ.max = portee === "reponses_semaine" ? "100" : "1000000";
    champ.inputMode = "numeric";
    champ.placeholder = "—";
    champ.dataset.wmStatsObjectif = portee;
    bloc.append(champ, el("span", "", unite));
    lab.append(bloc);
    champ.addEventListener("change", () => void poser(portee, champ));
    cote.append(lab);
    return champ;
  };
  const objJour = champObjectif("Par jour", "jour", "mots");
  const objSemaine = champObjectif("Par semaine", "semaine", "mots");
  const objReponses = champObjectif("Réponses par semaine", "reponses_semaine", "RP");
  const objDit = el("p", "wm-stats__dit");
  objDit.setAttribute("role", "status");
  cote.append(
    objDit,
    el("hr", "wm-stats__trait"),
    el("h3", "wm-stats__surtitre", "Depuis ton arrivée"),
  );
  const total = el("dl", "wm-stats__total");
  total.dataset.wmStatsTotal = "";
  cote.append(total);
  bas.append(graphe, cote);

  const vide = el("p", "wm-stats__vide");
  r.hote.append(vide, cartes, bas);

  // ── le réseau ────────────────────────────────────────────────────

  const poser = async (portee: string, champ: HTMLInputElement): Promise<void> => {
    const n = Math.round(Number(champ.value));
    const valeur = Number.isFinite(n) && n > 0 ? n : 0;
    const url = valeur > 0
      ? `${r.acces.url}/rest/v1/objectif_de_mots`
      : `${r.acces.url}/rest/v1/objectif_de_mots?portee=eq.${portee}`;
    const rep = await fetch(url, {
      method: valeur > 0 ? "POST" : "DELETE",
      credentials: "omit",
      headers: { ...tete(r), Prefer: "resolution=merge-duplicates,return=minimal" },
      body: valeur > 0
        ? JSON.stringify({ joueur_id: r.joueurId, portee, mots: valeur })
        : undefined,
    }).catch(() => null);
    if (rep === null || !rep.ok) {
      objDit.textContent = portee === "reponses_semaine" && rep?.status === 400
        ? "Pas gardé : la base n'a pas encore cet objectif (0187)."
        : "Pas gardé — réessaie dans un moment.";
      return;
    }
    objDit.textContent = valeur > 0 ? "Objectif gardé." : "Objectif retiré.";
    objectifs = { ...objectifs, [portee]: valeur };
    if (valeur === 0) {
      const { [portee]: _, ...reste } = objectifs;
      objectifs = reste;
    }
    peindre();
  };

  const relire = async (): Promise<void> => {
    const [s, e] = await Promise.all([
      rpc(r, "mes_stats_d_ecriture", { p: {} }),
      rpc(r, "mon_ecriture", {}),
    ]);
    stats = lireLesStats(s);
    const ecr = (e ?? {}) as { mots?: Mots; objectifs?: Objectifs };
    mots = ecr.mots ?? {};
    objectifs = ecr.objectifs ?? {};
    peindre();
  };

  // ── peindre ──────────────────────────────────────────────────────

  const peindreUneCarte = (
    c: ReturnType<typeof carte>,
    fait: number,
    vise: number | undefined,
    dit: string,
  ): void => {
    c.chiffre.textContent = "";
    c.chiffre.append(nombre(fait));
    const suite = el(
      "span",
      "wm-stats__chiffre-suite",
      vise !== undefined ? ` / ${nombre(vise)} mots` : " mots",
    );
    c.chiffre.append(suite);
    const p = part(fait, vise);
    c.jauge.hidden = vise === undefined;
    c.plein.style.width = `${p}%`;
    c.jauge.setAttribute("aria-label", `${p} % de l'objectif`);
    c.dit.textContent = dit;
  };

  function peindre(): void {
    const s = stats;
    vide.hidden = s !== null;
    cartes.hidden = s === null;
    bas.hidden = s === null;
    if (s === null) {
      vide.textContent =
        "Les stats n'ont pas pu être lues. Si la base n'a pas encore la 0187, elles viendront avec elle.";
      return;
    }
    const lundi = s.aujourdhui !== "" ? lundiDe(s.aujourdhui) : "";
    const motsJour = mots.jour ?? s.jours.find((j) => j.jour === s.aujourdhui)?.mots ?? 0;
    const motsSemaine = mots.semaine ??
      s.jours.filter((j) => j.jour >= lundi).reduce((a, j) => a + j.mots, 0);
    const reponses = s.jours.filter((j) => j.jour >= lundi).reduce((a, j) => a + j.envois, 0);
    peindreUneCarte(
      jour,
      motsJour,
      objectifs.jour,
      direCeQuiReste(motsJour, objectifs.jour, "mot"),
    );
    const reponsesVisees = objectifs.reponses_semaine;
    peindreUneCarte(
      semaine,
      motsSemaine,
      objectifs.semaine,
      `${nombre(reponses)} réponse${reponses > 1 ? "s" : ""}` +
        (reponsesVisees !== undefined
          ? ` sur ${reponsesVisees} prévue${reponsesVisees > 1 ? "s" : ""}`
          : "") +
        " cette semaine.",
    );

    serieChiffre.textContent = "";
    serieChiffre.append(String(s.serie));
    serieChiffre.append(
      el(
        "span",
        "wm-stats__chiffre-suite",
        s.serie > 1 ? " jours d'affilée" : " jour d'affilée",
      ),
    );
    serieJours.textContent = "";
    for (const j of septJours(s)) {
      const case_ = el("span", "wm-stats__case");
      case_.setAttribute("role", "listitem");
      if (j.ecrit) case_.dataset.wmEcrit = "";
      case_.title = `${jourLong(j.jour)} : ${j.ecrit ? "écrit" : "rien d'envoyé"}`;
      case_.setAttribute("aria-label", case_.title);
      serieJours.append(case_);
    }

    // les barres
    vueJours.setAttribute("aria-pressed", String(vue === "jours"));
    vueMois.setAttribute("aria-pressed", String(vue === "mois"));
    tableauBouton.setAttribute("aria-pressed", String(enTableau));
    grapheTitre.textContent = vue === "jours"
      ? "Mes mots, jour par jour"
      : "Mes mots, mois par mois";
    const b = barres(s, vue);
    const max = Math.max(0, ...b.map((x) => x.mots));
    echelle.textContent = max > 0 ? nombre(max) : "";
    lesBarres.textContent = "";
    lesBarres.dataset.wmStatsVue = vue;
    for (const x of b) {
      const barre = el("button", "wm-stats__barre");
      barre.type = "button";
      barre.dataset.wmStatsBarre = x.cle;
      if (x.enCours) barre.dataset.wmEnCours = "";
      barre.setAttribute("aria-label", x.bulle);
      const plein = el("span", "wm-stats__barre-plein");
      plein.style.height = `${x.mots > 0 ? Math.max(2, x.part) : 0}%`;
      const bulle = el("span", "wm-stats__bulle", x.bulle);
      bulle.setAttribute("aria-hidden", "true");
      barre.append(plein, bulle);
      lesBarres.append(barre);
    }
    axe.textContent = "";
    const reperes = vue === "jours" ? [0, 14, b.length - 1] : [0, 6, b.length - 1];
    for (const i of reperes) {
      if (b[i] === undefined) continue;
      axe.append(el("span", "", b[i].axe));
    }
    zone.hidden = enTableau;
    axe.hidden = enTableau;
    tableau.hidden = !enTableau;
    tableau.textContent = "";
    for (const x of [...b].reverse()) {
      const li = el("li", "wm-stats__ligne");
      li.append(
        el("span", "", x.bulle.split(" : ")[0]),
        el("span", "wm-stats__ligne-mots", nombre(x.mots)),
      );
      tableau.append(li);
    }

    // objectifs
    for (
      const [champ, portee] of [[objJour, "jour"], [objSemaine, "semaine"], [
        objReponses,
        "reponses_semaine",
      ]] as const
    ) {
      if (doc.activeElement !== champ) {
        champ.value = objectifs[portee] !== undefined ? String(objectifs[portee]) : "";
      }
    }

    // le total
    total.textContent = "";
    const ligne = (mot: string, valeur: string, suite = "") => {
      const d = el("div", "wm-stats__total-ligne");
      const v = el("dd", "", valeur);
      if (suite !== "") v.append(el("span", "wm-stats__chiffre-suite", suite));
      d.append(el("dt", "", mot), v);
      total.append(d);
    };
    ligne("Mots écrits", nombre(s.total.mots));
    ligne("Sprints finis", nombre(s.total.sprints));
    ligne(
      "Moyenne par envoi",
      s.total.envois > 0 ? nombre(Math.round(s.total.mots / s.total.envois)) : "—",
      s.total.envois > 0 ? " mots" : "",
    );
    ligne(
      "Meilleur sprint",
      s.total.meilleur !== null ? nombre(s.total.meilleur.mots) : "—",
      s.total.meilleur !== null ? ` en ${s.total.meilleur.minutes} min` : "",
    );
  }

  //  LU À CHAQUE FOIS QUE LE VOLET SE MONTRE : on vient d'envoyer, le
  //  chiffre doit avoir bougé. Jamais au chargement du carnet.
  const volet = r.hote.closest<HTMLElement>("[data-wm-ecrire-volet]");
  if (volet !== null) {
    new MutationObserver(() => {
      if (!volet.hidden) void relire();
    }).observe(volet, { attributes: true, attributeFilter: ["hidden"] });
  }
  vide.textContent = "Un instant…";
  cartes.hidden = true;
  bas.hidden = true;

  return { relire };
}
