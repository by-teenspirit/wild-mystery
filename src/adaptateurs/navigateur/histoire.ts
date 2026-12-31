/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/histoire.ts
//
//  COUVERT PAR : outils/carnet.mjs — les interrupteurs, les champs
//  libres, les traits, l'image, et les moments du serveur qu'on masque
//  sans pouvoir les réécrire.
//
//  Note de code `399:1365` : « Chaque champ a son interrupteur, et rien
//  ne fuit par défaut ».
//
//  ── CE QUE CET ÉCRAN MONTRE, ET CE QU'IL NE MONTRE PAS ──────────────
//
//  Il montre TOUT, masqué compris — ce sont les interrupteurs du
//  joueur, il lui faut les voir. C'est la FABRIQUE DE LA FICHE, dans le
//  lot « Mes liens », qui ne lira que `affiche = true`. Confondre les
//  deux lectures donnerait soit un écran où l'on ne peut rien rallumer,
//  soit une fiche qui publie ce qu'on avait éteint.
//
//  ── LES INTERRUPTEURS ÉCRIVENT, ILS NE CACHENT PAS ──────────────────
//
//  Un champ masqué ne part pas de la base : la bascule fait un PATCH
//  sur `affiche`, et le mot « affiché » ou « masqué » est écrit à côté
//  de la pastille. Une couleur seule ne dit rien à qui ne la voit pas,
//  et c'est précisément l'information qui décide si un texte intime
//  sort du carnet.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import { signalerLaFicheEcrite } from "./fiche-ecrite.ts";
import { lireUneFiche, ressembleAUneFiche } from "../../navigateur/fiche.ts";
import {
  champLong,
  CHAMPS_DE_LA_PRESENTATION,
  champsAEcrire,
  repriseDeLaPresentation,
} from "../../navigateur/presentation-vers-fiche.ts";

export type Champ = {
  champ: string;
  valeur: string;
  affiche: boolean;
  ordre: number;
};

export type Description = {
  texte: string;
  affiche: boolean;
  image_mode: "avatar" | "lien";
  image_lien: string;
  carte_affiche: boolean;
};

export type Trait = { mot: string; ordre: number };

export type Moment = {
  id: string;
  quand: string;
  titre: string;
  texte: string;
  auto: boolean;
  affiche: boolean;
  /** L'époque en mots (0168) : « on a souvent pas la date exacte ». */
  epoque?: string;
  image?: string;
  /** Le côté où l'image flotte (0172) : « en float, soit à gauche,
   *  soit à droite ». */
  image_cote?: "gauche" | "droite";
  /** L'ordre choisi (0168) : les flèches le règlent. */
  ordre?: number;
};

export type Fiche = {
  champs: Champ[];
  description: Description | null;
  traits: Trait[];
  moments: Moment[];
};

export const DESCRIPTION_VIDE: Description = {
  texte: "",
  affiche: false,
  image_mode: "avatar",
  image_lien: "",
  carte_affiche: false,
};

// ── le réseau ──────────────────────────────────────────────────────

type Reponse = { ok: boolean; corps: unknown };

async function demander(
  acces: ConfigSupabase,
  jeton: string,
  chemin: string,
  options: RequestInit = {},
): Promise<Reponse> {
  const r = await fetch(`${acces.url}/rest/v1/${chemin}`, {
    credentials: "omit",
    ...options,
    headers: {
      apikey: acces.clePubliable,
      Authorization: `Bearer ${jeton}`,
      ...enTeteDuMembre(),
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(options.headers ?? {}),
    },
  }).catch(() => null);
  if (r === null || !r.ok) {
    console.error("wm/histoire :", chemin, "→", r?.status);
    return { ok: false, corps: null };
  }
  const corps = r.status === 204 ? null : await r.json().catch(() => null);
  //  L'APERÇU DE LA FICHE SE REPEINT après chaque écriture réussie.
  signalerLaFicheEcrite(options.method);
  return { ok: true, corps };
}

/** Les quatre tables, en une fois.
 *
 *  QUATRE REQUÊTES EN PARALLÈLE, PAS QUATRE À LA SUITE : elles ne
 *  dépendent pas les unes des autres, et les enchaîner ajouterait trois
 *  allers-retours pour rien. */
export async function lireLaFiche(
  acces: ConfigSupabase,
  jeton: string,
): Promise<Fiche | null> {
  const [c, d, t, m] = await Promise.all([
    demander(acces, jeton, "fiche_champ?select=*&order=ordre,champ"),
    demander(acces, jeton, "fiche_description?select=*"),
    demander(acces, jeton, "fiche_trait?select=*&order=ordre,mot"),
    demander(acces, jeton, "fiche_moment?select=*&order=ordre,quand"),
  ]);
  if (!c.ok || !d.ok || !t.ok || !m.ok) return null;
  const premiere = Array.isArray(d.corps) ? d.corps[0] : null;
  return {
    champs: Array.isArray(c.corps) ? c.corps as Champ[] : [],
    description: (premiere ?? null) as Description | null,
    traits: Array.isArray(t.corps) ? t.corps as Trait[] : [],
    moments: Array.isArray(m.corps) ? m.corps as Moment[] : [],
  };
}

/** Un PATCH sur une ligne, désignée par ce qui la distingue. */
export function ecrireLaLigne(
  acces: ConfigSupabase,
  jeton: string,
  table: string,
  ou: string,
  valeurs: Record<string, unknown>,
): Promise<Reponse> {
  return demander(acces, jeton, `${table}?${ou}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(valeurs),
  });
}

export function poserLaLigne(
  acces: ConfigSupabase,
  jeton: string,
  table: string,
  valeurs: Record<string, unknown>,
): Promise<Reponse> {
  return demander(acces, jeton, table, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(valeurs),
  });
}

export function oterLaLigne(
  acces: ConfigSupabase,
  jeton: string,
  table: string,
  ou: string,
): Promise<Reponse> {
  return demander(acces, jeton, `${table}?${ou}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
}

// ── des bouts purs, mesurés à part ─────────────────────────────────

/** Le mot de l'interrupteur. Écrit, jamais seulement coloré. */
export function motDeLInterrupteur(affiche: boolean): string {
  return affiche ? "affiché" : "masqué";
}

/** Une date de moment, telle qu'elle se lit dans la chronologie. */
export function direLaDate(iso: string): string {
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00Z" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/** Le titre du bloc : « Depuis le 12 juin », ou rien si on ne sait pas.
 *
 *  LA PREMIÈRE DATE EST CELLE DE L'ARRIVÉE, écrite par le serveur. Sans
 *  moment, on ne devine pas : « Ta chronologie » dit la même chose sans
 *  inventer une date. */
export function depuisQuand(moments: readonly Moment[]): string {
  const premier = [...moments].sort((a, b) => a.quand.localeCompare(b.quand))[0];
  return premier === undefined ? "Ta chronologie" : `Depuis le ${direLaDate(premier.quand)}`;
}

/** L'adresse d'image à afficher, ou `null` s'il n'y en a pas.
 *
 *  `https` SEULEMENT, ET LA VÉRIFICATION EST DOUBLE : la base refuse
 *  déjà autre chose (0033), mais cette valeur descend ici pour entrer
 *  dans un attribut `src`. Une contrainte posée dans une migration
 *  d'octobre ne protège pas une ligne écrite avant elle, et ce n'est
 *  pas à l'attribut de faire confiance. */
export function adresseDeLImage(
  d: Description | null,
  avatar: string | null,
): string | null {
  if (d === null) return avatar;
  if (d.image_mode === "lien") {
    return d.image_lien.startsWith("https://") ? d.image_lien : null;
  }
  return avatar;
}

// ── l'écran ────────────────────────────────────────────────────────

export type ReglagesHistoire = {
  readonly doc: Document;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
  readonly pseudo: string;
  readonly avatar: string | null;
  readonly carte: readonly { readonly chiffre: string; readonly mot: string }[];
  /** Pour relire sa présentation (0168). */
  readonly forumUserId?: number;
};

const ATTENTE_MS = 2000;

/** Monte l'onglet « Mon histoire ». `false` si la page ne s'y prête pas. */
export function poserHistoire(r: ReglagesHistoire): boolean {
  const doc = r.doc;
  const q = <T extends HTMLElement>(s: string) => doc.querySelector<T>(s);
  const nom = q("[data-wm-histoire-nom]");
  const champs = q("[data-wm-histoire-champs]");
  const traits = q("[data-wm-histoire-traits]");
  const moments = q("[data-wm-histoire-moments]");
  const texte = q<HTMLTextAreaElement>("[data-wm-histoire-texte]");
  const image = q<HTMLImageElement>("[data-wm-histoire-image]");
  const imageVide = q("[data-wm-histoire-image-vide]");
  const lien = q<HTMLInputElement>("[data-wm-histoire-lien]");
  const carte = q("[data-wm-histoire-carte]");
  const depuis = q("[data-wm-histoire-depuis]");
  const placeDescription = q("[data-wm-histoire-description-bascule]");
  const placeCarte = q("[data-wm-histoire-carte-bascule]");
  const presentationDit = q("[data-wm-histoire-presentation-dit]");
  //  L'IMAGE, LES TRAITS, LA CARTE ET LA PRÉSENTATION SONT FACULTATIFS
  //  depuis la 0167 : l'image se choisit dans « En haut de la fiche »
  //  (`portrait`), les traits ont quitté le bandeau, et la carte comme la
  //  présentation sont des interrupteurs de l'identité. Le module les
  //  sert encore là où une page les pose.
  if (
    nom === null || champs === null || moments === null || texte === null ||
    depuis === null
  ) {
    console.error("wm/histoire : la page n'a pas toutes ses pièces");
    return false;
  }

  let fiche: Fiche = { champs: [], description: null, traits: [], moments: [] };
  const decrire = (): Description => fiche.description ?? { ...DESCRIPTION_VIDE };

  /** Une bascule : la pastille, et le mot à côté. */
  const bascule = (
    affiche: boolean,
    dessus: (valeur: boolean) => void,
  ): HTMLButtonElement => {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "wm-histoire__bascule";
    b.setAttribute("aria-pressed", affiche ? "true" : "false");
    b.append(doc.createTextNode(motDeLInterrupteur(affiche)));
    b.addEventListener("click", () => {
      const neuf = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", neuf ? "true" : "false");
      b.textContent = motDeLInterrupteur(neuf);
      dessus(neuf);
    });
    return b;
  };

  const ecrireLaDescription = async (valeurs: Record<string, unknown>) => {
    //  LA LIGNE PEUT NE PAS EXISTER ENCORE : un `upsert` plutôt qu'un
    //  PATCH, sinon la première modification d'un personnage neuf ne
    //  touche rien et ne dit rien.
    await poserLaLigne(r.acces, r.jeton, "fiche_description", {
      joueur_id: r.joueurId,
      ...decrire(),
      ...valeurs,
    });
    fiche.description = { ...decrire(), ...valeurs } as Description;
  };

  // ── les champs ───────────────────────────────────────────────────

  /** La ligne de CE personnage. « Sa fiche de lien reprend les infos de
   *  Zed » (31 décembre) : désignée par son seul nom, une ligne se
   *  corrigeait chez tous les personnages de la même joueuse quand la
   *  page n'avait pas dit lequel était connecté. */
  const saLigne = (champ: string) =>
    `joueur_id=eq.${r.joueurId}&champ=eq.${encodeURIComponent(champ)}`;

  const peindreLesChamps = () => {
    champs.textContent = "";
    for (const c of fiche.champs) {
      const li = doc.createElement("li");
      li.className = "wm-histoire__champ";
      const etiquette = doc.createElement("span");
      etiquette.className = "wm-histoire__champ-nom";
      etiquette.textContent = c.champ;
      //  LES TRAITS DE CARACTÈRE S'ÉCRIVENT SUR PLUSIEURS LIGNES (0168) :
      //  une case d'une ligne coupait une valeur de présentation.
      const valeur = champLong(c.champ, c.valeur)
        ? Object.assign(doc.createElement("textarea"), { rows: 3 })
        : doc.createElement("input");
      valeur.className = "wm-histoire__champ-valeur";
      valeur.maxLength = 1500;
      valeur.value = c.valeur;
      valeur.setAttribute("aria-label", c.champ);
      let minuteur: ReturnType<typeof setTimeout> | undefined;
      valeur.addEventListener("input", () => {
        if (minuteur !== undefined) clearTimeout(minuteur);
        minuteur = setTimeout(() => {
          c.valeur = valeur.value;
          void ecrireLaLigne(
            r.acces,
            r.jeton,
            "fiche_champ",
            saLigne(c.champ),
            { valeur: valeur.value },
          );
        }, ATTENTE_MS);
      });
      li.append(
        etiquette,
        valeur,
        bascule(c.affiche, (v) => {
          c.affiche = v;
          void ecrireLaLigne(
            r.acces,
            r.jeton,
            "fiche_champ",
            saLigne(c.champ),
            { affiche: v },
          );
        }),
      );
      //  UN CHAMP SE RETIRE (0168) — « on doit pouvoir aussi en
      //  supprimer ».
      const oter = doc.createElement("button");
      oter.type = "button";
      oter.className = "wm-histoire__champ-oter";
      oter.textContent = "Retirer";
      oter.setAttribute("aria-label", `Retirer le champ « ${c.champ} »`);
      oter.addEventListener("click", () => {
        void (async () => {
          const fait = await oterLaLigne(
            r.acces,
            r.jeton,
            "fiche_champ",
            saLigne(c.champ),
          );
          if (!fait.ok) return;
          fiche.champs = fiche.champs.filter((x) => x.champ !== c.champ);
          peindreLesChamps();
        })();
      });
      li.append(oter);
      champs.append(li);
    }
  };

  //  UN CHAMP S'AJOUTE EN LIGNE (0167), son nom et sa valeur côte à côte
  //  — planche T. Sans ces deux cases, on demande l'intitulé comme avant.
  const neufNom = q<HTMLInputElement>("[data-wm-histoire-champ-neuf-nom]");
  const neufValeur = q<HTMLInputElement>("[data-wm-histoire-champ-neuf-valeur]");
  q("[data-wm-histoire-ajouter-champ]")?.addEventListener("click", () => {
    const intitule = neufNom !== null
      ? neufNom.value
      : globalThis.prompt("L'intitulé du champ ?");
    if (intitule === null) return;
    const propre = intitule.trim().slice(0, 40).replace(/[<>]/g, "");
    if (propre === "") {
      neufNom?.focus();
      return;
    }
    if (fiche.champs.some((c) => c.champ === propre)) {
      neufNom?.setCustomValidity("Ce champ existe déjà.");
      neufNom?.reportValidity();
      return;
    }
    neufNom?.setCustomValidity("");
    const valeurNeuve = (neufValeur?.value ?? "").trim().slice(0, 200);
    //  IL NAÎT AFFICHÉ (26 décembre) : « quand on ajoute un champ, il est
    //  automatiquement en affiché, pas en masqué ». Le défaut de la base
    //  reste « masqué » (0033) — les champs posés par la présentation en
    //  dépendent —, donc on le DIT ici, sur la ligne.
    void (async () => {
      const fait = await poserLaLigne(r.acces, r.jeton, "fiche_champ", {
        joueur_id: r.joueurId,
        champ: propre,
        affiche: true,
        ordre: fiche.champs.length,
        ...(valeurNeuve !== "" ? { valeur: valeurNeuve } : {}),
      });
      if (!fait.ok) return;
      if (neufNom !== null) neufNom.value = "";
      if (neufValeur !== null) neufValeur.value = "";
      fiche.champs = [...fiche.champs, {
        champ: propre,
        valeur: valeurNeuve,
        affiche: true,
        ordre: fiche.champs.length,
      }];
      peindreLesChamps();
    })();
  });

  // ── les traits ───────────────────────────────────────────────────

  const peindreLesTraits = () => {
    if (traits === null) return;
    traits.textContent = "";
    for (const t of fiche.traits) {
      const li = doc.createElement("li");
      li.className = "wm-histoire__trait";
      li.append(doc.createTextNode(t.mot));
      const oter = doc.createElement("button");
      oter.type = "button";
      oter.textContent = "×";
      oter.setAttribute("aria-label", `Retirer ${t.mot}`);
      oter.addEventListener("click", () => {
        void (async () => {
          await oterLaLigne(
            r.acces,
            r.jeton,
            "fiche_trait",
            `mot=eq.${encodeURIComponent(t.mot)}`,
          );
          fiche.traits = fiche.traits.filter((x) => x.mot !== t.mot);
          peindreLesTraits();
        })();
      });
      li.append(oter);
      traits.append(li);
    }
  };

  q("[data-wm-histoire-ajouter-trait]")?.addEventListener("click", () => {
    const dit = globalThis.prompt("Un mot ?");
    if (dit === null) return;
    const mot = dit.trim().slice(0, 24).replace(/[<>]/g, "");
    if (mot === "" || fiche.traits.some((t) => t.mot === mot)) return;
    void (async () => {
      const fait = await poserLaLigne(r.acces, r.jeton, "fiche_trait", {
        joueur_id: r.joueurId,
        mot,
        ordre: fiche.traits.length,
      });
      if (!fait.ok) return;
      fiche.traits = [...fiche.traits, { mot, ordre: fiche.traits.length }];
      peindreLesTraits();
    })();
  });

  // ── les moments ──────────────────────────────────────────────────

  //  ── LES RP D'UN MOMENT (0158) ─────────────────────────────────────
  //
  //  « on peut associer un rp ou plusieurs à chaque moment de la
  //  chronologie » — 24 décembre. Les liens sont dans `fiche_moment_rp`,
  //  la liste des RP proposés est celle du joueur. On ne propose QUE ses
  //  RP : la fabrique ne publierait de toute façon rien d'autre.
  type RpDuJoueur = { sujet_id: number; titre: string; etat: string };
  let rpsDuJoueur: RpDuJoueur[] = [];
  const lies = new Map<string, number[]>();
  const chargerLesLies = async () => {
    const [l, p] = await Promise.all([
      demander(r.acces, r.jeton, "fiche_moment_rp?select=moment_id,sujet_id"),
      demander(
        r.acces,
        r.jeton,
        "rp?select=sujet_id,titre,etat&order=dernier_le.desc.nullslast",
      ),
    ]);
    lies.clear();
    if (l.ok && Array.isArray(l.corps)) {
      for (const x of l.corps as { moment_id: string; sujet_id: number }[]) {
        lies.set(x.moment_id, [...(lies.get(x.moment_id) ?? []), x.sujet_id]);
      }
    }
    rpsDuJoueur = p.ok && Array.isArray(p.corps) ? p.corps as RpDuJoueur[] : [];
  };
  const nomDuRp = (id: number) => {
    const rp = rpsDuJoueur.find((x) => x.sujet_id === id);
    return rp !== undefined && rp.titre !== "" ? rp.titre : `Sujet ${id}`;
  };
  const peindreLesLies = (m: Moment): HTMLElement => {
    const zone = doc.createElement("div");
    zone.className = "wm-histoire__lies";
    zone.setAttribute("data-wm-histoire-lies", m.id);
    const ids = lies.get(m.id) ?? [];
    for (const id of ids) {
      const puce = doc.createElement("span");
      puce.className = "wm-histoire__lie";
      puce.textContent = nomDuRp(id);
      const oter = doc.createElement("button");
      oter.type = "button";
      oter.className = "wm-histoire__lie-oter";
      oter.textContent = "×";
      oter.setAttribute("aria-label", `Détacher « ${nomDuRp(id)} » de ce moment`);
      oter.addEventListener("click", () => {
        void (async () => {
          const fait = await demander(
            r.acces,
            r.jeton,
            `fiche_moment_rp?moment_id=eq.${m.id}&sujet_id=eq.${id}`,
            { method: "DELETE", headers: { Prefer: "return=minimal" } },
          );
          if (!fait.ok) return;
          lies.set(m.id, (lies.get(m.id) ?? []).filter((x) => x !== id));
          peindreLesMoments();
        })();
      });
      puce.append(oter);
      zone.append(puce);
    }
    const libres = rpsDuJoueur.filter((x) => !ids.includes(x.sujet_id));
    if (libres.length > 0) {
      const choix = doc.createElement("select");
      choix.className = "wm-histoire__lier";
      choix.setAttribute("data-wm-histoire-lier", m.id);
      choix.setAttribute("aria-label", `Relier un RP au moment « ${m.titre} »`);
      const vide = doc.createElement("option");
      vide.value = "";
      vide.textContent = ids.length === 0 ? "Relier un RP…" : "Relier un autre RP…";
      choix.append(vide);
      for (const x of libres) {
        const o = doc.createElement("option");
        o.value = String(x.sujet_id);
        o.textContent = x.titre !== "" ? x.titre : `Sujet ${x.sujet_id}`;
        choix.append(o);
      }
      choix.addEventListener("change", () => {
        const id = Number(choix.value);
        if (!Number.isInteger(id) || id <= 0) return;
        void (async () => {
          const fait = await poserLaLigne(r.acces, r.jeton, "fiche_moment_rp", {
            moment_id: m.id,
            sujet_id: id,
          });
          if (!fait.ok) return;
          lies.set(m.id, [...(lies.get(m.id) ?? []), id]);
          peindreLesMoments();
        })();
      });
      zone.append(choix);
    }
    return zone;
  };

  /** Une zone de texte qui grandit avec ce qu'on écrit : « la
   *  chronologie, on doit pouvoir écrire beaucoup de texte » (0167). */
  const grandir = (zone: HTMLTextAreaElement) => {
    zone.style.height = "auto";
    zone.style.height = `${Math.max(zone.scrollHeight, 96)}px`;
  };

  const ecrireLeMoment = (m: Moment, valeurs: Record<string, unknown>) =>
    ecrireLaLigne(r.acces, r.jeton, "fiche_moment", `id=eq.${m.id}`, valeurs);

  /** Un moment écrit par le joueur : sa date, son titre et son texte
   *  s'écrivent sur place. Ceux du jeu se lisent et se masquent. */
  const momentEcrit = (m: Moment, corps: HTMLElement) => {
    //  L'ÉPOQUE EN MOTS, PLUS DE DATE (0168) — « on a souvent pas la
    //  date exacte donc le champ date doit partir ».
    const tete = doc.createElement("div");
    tete.className = "wm-histoire__moment-tete";
    const epoque = doc.createElement("input");
    epoque.type = "text";
    epoque.maxLength = 60;
    epoque.className = "wm-histoire__moment-date";
    epoque.value = m.epoque ?? "";
    epoque.placeholder = "Quand, en mots";
    epoque.setAttribute("aria-label", `L'époque du moment « ${m.titre} »`);
    epoque.addEventListener("change", () => {
      m.epoque = epoque.value.trim().slice(0, 60);
      void ecrireLeMoment(m, { epoque: m.epoque });
    });
    const titre = doc.createElement("input");
    titre.type = "text";
    titre.maxLength = 80;
    titre.className = "wm-histoire__moment-titre-champ";
    titre.value = m.titre;
    titre.setAttribute("aria-label", "Le titre du moment");
    titre.setAttribute("data-wm-histoire-moment-titre", m.id);
    titre.addEventListener("change", () => {
      const propre = titre.value.trim().slice(0, 80).replace(/[<>]/g, "");
      if (propre === "") {
        titre.value = m.titre;
        return;
      }
      m.titre = propre;
      void ecrireLeMoment(m, { titre: propre });
    });
    tete.append(epoque, titre);

    const zone = doc.createElement("textarea");
    zone.className = "wm-histoire__moment-zone";
    zone.value = m.texte;
    zone.maxLength = 8000;
    zone.rows = 4;
    zone.placeholder = "Ce qui s'est passé, aussi long que tu veux.";
    zone.setAttribute("aria-label", `Le texte du moment « ${m.titre} »`);
    zone.setAttribute("data-wm-histoire-moment-texte", m.id);
    const compte = doc.createElement("span");
    compte.className = "wm-histoire__moment-compte";
    const dire = () => {
      compte.textContent = `${zone.value.length} / 8000 signes`;
    };
    dire();
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    zone.addEventListener("input", () => {
      grandir(zone);
      dire();
      if (minuteur !== undefined) clearTimeout(minuteur);
      minuteur = setTimeout(() => {
        m.texte = zone.value;
        void ecrireLeMoment(m, { texte: zone.value });
      }, ATTENTE_MS);
    });
    //  LA HAUTEUR SE CALCULE UNE FOIS LA ZONE DANS LA PAGE : avant, elle
    //  ne mesure rien.
    queueMicrotask(() => grandir(zone));

    const oter = doc.createElement("button");
    oter.type = "button";
    oter.className = "wm-histoire__moment-oter";
    oter.textContent = "Retirer";
    oter.setAttribute("aria-label", `Retirer le moment « ${m.titre} »`);
    oter.addEventListener("click", () => {
      void (async () => {
        await oterLaLigne(r.acces, r.jeton, "fiche_moment", `id=eq.${m.id}`);
        fiche.moments = fiche.moments.filter((x) => x.id !== m.id);
        peindreLesMoments();
      })();
    });
    //  UNE IMAGE PAR MOMENT (0168), comme dans la présentation.
    const image = doc.createElement("input");
    image.type = "url";
    image.inputMode = "url";
    image.className = "wm-histoire__moment-image";
    image.value = m.image ?? "";
    image.placeholder = "Une image, facultative : https://…";
    image.setAttribute("aria-label", `L'image du moment « ${m.titre} »`);
    image.addEventListener("change", () => {
      const v = image.value.trim();
      if (v !== "" && !/^https:\/\//.test(v)) {
        image.setCustomValidity("Une adresse d'image commence par https://");
        image.reportValidity();
        return;
      }
      image.setCustomValidity("");
      m.image = v.slice(0, 400);
      void ecrireLeMoment(m, { image: m.image });
    });
    //  LE CÔTÉ DE L'IMAGE (0172) : elle flotte, le texte l'entoure.
    const cote = doc.createElement("span");
    cote.className = "wm-forme__segs wm-histoire__moment-cote";
    cote.setAttribute("role", "group");
    cote.setAttribute("aria-label", `Le côté de l'image du moment « ${m.titre} »`);
    const peindreLeCote = () => {
      cote.hidden = (m.image ?? "") === "";
      for (const b of cote.querySelectorAll<HTMLElement>("[data-wm-moment-cote]")) {
        b.setAttribute(
          "aria-pressed",
          String(b.dataset.wmMomentCote === (m.image_cote ?? "droite")),
        );
      }
    };
    for (const [valeur, mot] of [["gauche", "À gauche"], ["droite", "À droite"]] as const) {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = "wm-forme__seg";
      b.dataset.wmMomentCote = valeur;
      b.textContent = mot;
      b.addEventListener("click", () => {
        if ((m.image_cote ?? "droite") === valeur) return;
        m.image_cote = valeur;
        peindreLeCote();
        void ecrireLeMoment(m, { image_cote: valeur });
      });
      cote.append(b);
    }
    image.addEventListener("change", peindreLeCote);
    peindreLeCote();
    const ligneImage = doc.createElement("div");
    ligneImage.className = "wm-histoire__moment-ligne-image";
    ligneImage.append(image, cote);
    const pied = doc.createElement("div");
    pied.className = "wm-histoire__moment-pied";
    pied.append(compte, oter);
    corps.append(tete, zone, ligneImage, pied);
  };

  /** LES FLÈCHES RANGENT (0168) : sans date, c'est l'ordre choisi qui
   *  fait la chronologie. Un échange de rang avec le voisin, écrit des
   *  deux côtés. */
  const rangDe = (m: Moment, i: number) => m.ordre ?? i;
  const fleches = (m: Moment) => {
    const boite = doc.createElement("span");
    boite.className = "wm-histoire__moment-fleches";
    const i = fiche.moments.indexOf(m);
    const bouger = (sens: -1 | 1) => {
      const j = i + sens;
      const voisin = fiche.moments[j];
      if (voisin === undefined) return;
      const a = rangDe(m, i);
      const b = rangDe(voisin, j);
      //  DEUX RANGS ÉGAUX ne s'échangent pas : on les écarte d'abord.
      const [ra, rb] = a === b ? [b + sens * 0.5, a] : [b, a];
      m.ordre = ra;
      voisin.ordre = rb;
      fiche.moments[i] = voisin;
      fiche.moments[j] = m;
      peindreLesMoments();
      void ecrireLeMoment(m, { ordre: ra });
      void ecrireLeMoment(voisin, { ordre: rb });
    };
    for (const [mot, sens, nom] of [["↑", -1, "Monter"], ["↓", 1, "Descendre"]] as const) {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = "wm-histoire__moment-fleche";
      b.textContent = mot;
      b.setAttribute("aria-label", `${nom} le moment « ${m.titre} »`);
      b.disabled = fiche.moments[i + sens] === undefined;
      b.addEventListener("click", () => bouger(sens));
      boite.append(b);
    }
    return boite;
  };

  const peindreLesMoments = () => {
    moments.textContent = "";
    //  PLUS DE « DEPUIS LE … » (0168) : la chronologie raconte aussi ce
    //  qui s'est passé avant l'arrivée.
    depuis.textContent = "La chronologie";
    for (const m of fiche.moments) {
      const li = doc.createElement("li");
      li.className = "wm-histoire__moment" + (m.auto ? "" : " wm-histoire__moment--mien");
      li.dataset.wmMoment = m.id;
      const point = doc.createElement("span");
      point.className = "wm-histoire__point";
      point.setAttribute("aria-hidden", "true");
      const corps = doc.createElement("div");
      corps.className = "wm-histoire__moment-corps";
      const quand = doc.createElement("p");
      quand.className = "wm-histoire__moment-quand";
      if (m.auto) {
        quand.textContent = direLaDate(m.quand) + " · vient du jeu";
        corps.append(quand);
      }
      if (m.auto) {
        const titre = doc.createElement("p");
        titre.className = "wm-histoire__moment-titre";
        titre.textContent = m.titre;
        const dit = doc.createElement("p");
        dit.className = "wm-histoire__moment-texte";
        dit.textContent = m.texte;
        corps.append(titre, dit);
      } else {
        momentEcrit(m, corps);
      }
      corps.append(
        peindreLesLies(m),
        bascule(m.affiche, (v) => {
          m.affiche = v;
          void ecrireLeMoment(m, { affiche: v });
        }),
        fleches(m),
      );
      li.append(point, corps);
      moments.append(li);
    }
  };

  //  « + UN MOMENT » POSE UN MOMENT DATÉ D'AUJOURD'HUI, ouvert, son titre
  //  prêt à être réécrit (0167). Plus de questions en fenêtre : tout se
  //  règle sur la ligne.
  q("[data-wm-histoire-ajouter-moment]")?.addEventListener("click", () => {
    void (async () => {
      const avant = new Set(fiche.moments.map((m) => m.id));
      //  `auto` RESTE FAUX, et la base le refuserait autrement : la
      //  politique d'insertion exige `not auto` (0033). On ne s'écrit
      //  pas un moment du jeu.
      //  LE MOMENT NEUF VA À LA FIN, là où est le bouton (0168) : « pour
      //  ajouter un nouveau moment, il faut souvent remonter ».
      const dernier = fiche.moments.reduce((n, m, i) => Math.max(n, rangDe(m, i)), 0);
      const fait = await poserLaLigne(r.acces, r.jeton, "fiche_moment", {
        joueur_id: r.joueurId,
        quand: new Date().toISOString().slice(0, 10),
        titre: "Nouveau moment",
        ordre: dernier + 1,
      });
      if (!fait.ok) return;
      const relu = await lireLaFiche(r.acces, r.jeton);
      if (relu !== null) fiche = relu;
      peindreLesMoments();
      const neuf = fiche.moments.find((m) => !avant.has(m.id));
      if (neuf !== undefined) {
        const champ = moments.querySelector<HTMLInputElement>(
          `[data-wm-histoire-moment-titre="${neuf.id}"]`,
        );
        champ?.focus();
        champ?.select();
      }
    })();
  });

  // ── l'image ──────────────────────────────────────────────────────

  const peindreLImage = () => {
    if (image === null || imageVide === null || lien === null) return;
    const d = decrire();
    const adresse = adresseDeLImage(d, r.avatar);
    image.hidden = adresse === null;
    imageVide.hidden = adresse !== null;
    if (adresse !== null) image.src = adresse;
    lien.hidden = d.image_mode !== "lien";
    lien.value = d.image_lien;
    for (const b of doc.querySelectorAll("[data-wm-histoire-mode]")) {
      b.setAttribute(
        "aria-pressed",
        b.getAttribute("data-wm-histoire-mode") === d.image_mode ? "true" : "false",
      );
    }
  };

  for (const b of doc.querySelectorAll("[data-wm-histoire-mode]")) {
    b.addEventListener("click", () => {
      const mode = b.getAttribute("data-wm-histoire-mode") === "lien" ? "lien" : "avatar";
      void ecrireLaDescription({ image_mode: mode }).then(peindreLImage);
    });
  }

  lien?.addEventListener("change", () => {
    if (lien === null) return;
    const valeur = lien.value.trim();
    //  LA BASE REFUSERAIT CE QUI N'EST PAS `https` (0033), mais on le
    //  dit ici plutôt que de laisser partir une requête qui reviendra
    //  en erreur sans un mot pour la personne.
    if (valeur !== "" && !valeur.startsWith("https://")) {
      lien.setCustomValidity("L'adresse doit commencer par https://");
      lien.reportValidity();
      return;
    }
    lien.setCustomValidity("");
    void ecrireLaDescription({ image_lien: valeur }).then(peindreLImage);
  });

  // ── la description, la carte, le reste ───────────────────────────

  let minuteurTexte: ReturnType<typeof setTimeout> | undefined;
  texte.addEventListener("input", () => {
    if (minuteurTexte !== undefined) clearTimeout(minuteurTexte);
    minuteurTexte = setTimeout(
      () => void ecrireLaDescription({ texte: texte.value }),
      ATTENTE_MS,
    );
  });

  const peindreLeReste = () => {
    const d = decrire();
    nom.textContent = r.pseudo;
    if (doc.activeElement !== texte) texte.value = d.texte;
    if (placeDescription !== null) {
      placeDescription.textContent = "";
      placeDescription.append(
        bascule(d.affiche, (v) => void ecrireLaDescription({ affiche: v })),
      );
    }
    if (placeCarte !== null) {
      placeCarte.textContent = "";
      placeCarte.append(
        bascule(d.carte_affiche, (v) => void ecrireLaDescription({ carte_affiche: v })),
      );
    }
    if (carte !== null) carte.textContent = "";
    for (const ligne of carte === null ? [] : r.carte) {
      const li = doc.createElement("li");
      const chiffre = doc.createElement("b");
      chiffre.textContent = ligne.chiffre;
      const mot = doc.createElement("span");
      mot.textContent = ligne.mot;
      li.append(chiffre, mot);
      carte?.append(li);
    }
    //  LA FICHE DE PRÉSENTATION est un lien posé par le staff à la
    //  validation. La colonne qui le porte arrive avec le lot « Mes
    //  liens » ; d'ici là on dit l'attente plutôt que de cacher le bloc,
    //  parce que c'est une vraie étape du parcours.
    if (presentationDit !== null) {
      presentationDit.textContent =
        "Le staff l'enregistre au moment de valider ton personnage.";
    }
  };

  // ── la présentation (0168) ───────────────────────────────────────
  //
  //  « dans identité, où sont les champs de la présentation ? » Une
  //  fiche sans aucun champ reçoit ceux de la présentation, masqués et
  //  vides ; « Reprendre ma présentation » les remplit depuis le sujet.

  const poserLesChampsDeLaPresentation = async () => {
    const lignes = CHAMPS_DE_LA_PRESENTATION.map((c, i) => ({
      joueur_id: r.joueurId,
      champ: c.nom,
      ordre: i,
      affiche: false,
    }));
    const fait = await demander(r.acces, r.jeton, "fiche_champ", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(lignes),
    });
    if (!fait.ok) return;
    fiche.champs = lignes.map((l) => ({
      champ: l.champ,
      valeur: "",
      affiche: false,
      ordre: l.ordre,
    }));
  };

  const direLaReprise = (mot: string) => {
    const e = q("[data-wm-presentation-dit]");
    if (e !== null) e.textContent = mot;
  };

  const reprendre = async () => {
    direLaReprise("Je relis ta présentation…");
    const p = await demander(r.acces, r.jeton, "rpc/ma_presentation", {
      method: "POST",
      body: JSON.stringify({ p: { forumUserId: r.forumUserId } }),
    });
    const sujet = (p.corps as { sujet_id?: unknown } | null)?.sujet_id;
    if (!p.ok || typeof sujet !== "number") {
      direLaReprise(
        "Je ne trouve pas ta présentation. La relève la retient quand elle est postée dans les présentations ; réessaie un peu plus tard.",
      );
      return;
    }
    let html = "";
    try {
      const page = await fetch(`/t${sujet}-`, { credentials: "same-origin" });
      html = page.ok ? await page.text() : "";
    } catch {
      html = "";
    }
    if (!ressembleAUneFiche(html)) {
      direLaReprise(
        "Ta présentation ne s'est pas laissée lire. Ouvre-la pour vérifier qu'elle s'affiche.",
      );
      return;
    }
    const reprise = repriseDeLaPresentation(lireUneFiche(html));
    let fait = 0;

    //  LES CHAMPS : ceux qui manquent s'ajoutent, les vides se
    //  remplissent, les autres ne bougent pas.
    const plan = champsAEcrire(fiche.champs, reprise.champs);
    if (plan.nouveaux.length > 0) {
      const base = fiche.champs.length;
      const ok = await demander(r.acces, r.jeton, "fiche_champ", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify(plan.nouveaux.map((c, i) => ({
          joueur_id: r.joueurId,
          champ: c.champ,
          valeur: c.valeur,
          affiche: c.affiche,
          ordre: base + i,
        }))),
      });
      if (ok.ok) fait += plan.nouveaux.filter((c) => c.valeur !== "").length;
    }
    for (const c of plan.remplis) {
      const ok = await ecrireLaLigne(
        r.acces,
        r.jeton,
        "fiche_champ",
        saLigne(c.champ),
        { valeur: c.valeur, affiche: true },
      );
      if (ok.ok) fait++;
    }

    //  LES TRIGGER WARNINGS ET LE FACECLAIM, s'ils sont vides.
    const forme = await demander(r.acces, r.jeton, "fiche_forme?select=tw,faceclaim");
    const actuelle = (Array.isArray(forme.corps) ? forme.corps[0] : null) as
      | { tw?: string; faceclaim?: string }
      | null;
    const aPoser: Record<string, string> = {};
    if ((actuelle?.tw ?? "") === "" && reprise.tw !== "") aPoser.tw = reprise.tw;
    if ((actuelle?.faceclaim ?? "") === "" && reprise.faceclaim !== "") {
      aPoser.faceclaim = reprise.faceclaim;
    }
    if (Object.keys(aPoser).length > 0) {
      const ok = await poserLaLigne(r.acces, r.jeton, "fiche_forme", {
        joueur_id: r.joueurId,
        ...aPoser,
      });
      if (ok.ok) fait += Object.keys(aPoser).length;
    }

    //  L'HISTOIRE : son texte si la fiche n'en a pas, ses moments si le
    //  joueur n'en a écrit aucun.
    if ((fiche.description?.texte ?? "").trim() === "" && reprise.texte !== "") {
      await ecrireLaDescription({ texte: reprise.texte });
      fait++;
    }
    if (reprise.moments.length > 0 && !fiche.moments.some((m) => !m.auto)) {
      const dernier = fiche.moments.reduce((n, m, i) => Math.max(n, rangDe(m, i)), 0);
      const ok = await demander(r.acces, r.jeton, "fiche_moment", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(reprise.moments.map((m, i) => ({
          joueur_id: r.joueurId,
          quand: new Date().toISOString().slice(0, 10),
          titre: m.titre,
          epoque: m.epoque,
          texte: m.texte,
          image: m.image,
          ordre: dernier + 1 + i,
        }))),
      });
      if (ok.ok) fait += reprise.moments.length;
    }

    const relu = await lireLaFiche(r.acces, r.jeton);
    if (relu !== null) fiche = relu;
    peindreLeReste();
    peindreLesChamps();
    peindreLesMoments();
    doc.dispatchEvent(new CustomEvent("wm:forme-relire"));
    direLaReprise(
      fait === 0
        ? "Rien à reprendre : tout ce que ta présentation remplit l'est déjà ici."
        : `C'est repris : ${fait} élément${fait > 1 ? "s" : ""} rempli${
          fait > 1 ? "s" : ""
        }. Vérifie ce qui est affiché.`,
    );
  };
  q("[data-wm-presentation-reprendre]")?.addEventListener("click", () => void reprendre());

  // ── et on charge, à la première ouverture de l'onglet ────────────

  let charge = false;
  const charger = () => {
    if (charge) return;
    charge = true;
    void (async () => {
      const [lu] = await Promise.all([lireLaFiche(r.acces, r.jeton), chargerLesLies()]);
      if (lu !== null) fiche = lu;
      if (lu !== null && fiche.champs.length === 0) await poserLesChampsDeLaPresentation();
      peindreLeReste();
      peindreLImage();
      peindreLesChamps();
      peindreLesTraits();
      peindreLesMoments();
    })();
  };

  peindreLeReste();
  //  ── L'ONGLET S'APPELLE « MA FICHE DE LIENS » DEPUIS LE 3 DÉCEMBRE
  //
  //  « on peut peut-être fusionner les onglets liens & histoire ». Ce
  //  module n'a pas bougé d'une ligne — il travaille par
  //  `data-wm-histoire-*` et ne sait pas dans quel onglet il vit —,
  //  mais c'est lui qui écoutait le clic sur l'onglet disparu, et il
  //  ne chargeait donc plus jamais.
  //
  //  `#mon-histoire` RESTE UNE ADRESSE VALABLE : le carnet la renvoie
  //  sur « mes-liens » (`ANCIENNES_CLEFS`), et le chargement doit
  //  suivre.
  for (const l of doc.querySelectorAll('[data-wm-carnet-onglet="mes-liens"]')) {
    l.addEventListener("click", charger);
  }
  const ou = globalThis.location?.hash;
  if (ou === "#mes-liens" || ou === "#mon-histoire") charger();

  return true;
}
