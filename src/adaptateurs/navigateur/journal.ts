/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/journal.ts
//
//  COUVERT PAR : outils/carnet.mjs — « le journal » ; le contrat
//  fiche-de-liens.supabase.test.ts — la page la plus récente d'abord.
//
//  « j'aimerai bien proposer un nouveau format, celui de pouvoir tenir
//  un journal » — 26 décembre 2026.
//
//  ── DES PAGES, LA PLUS RÉCENTE EN HAUT ──────────────────────────────
//
//  Un journal s'écrit au fil des jours : la page neuve se pose en haut,
//  là où est le bouton. Chaque page a un jour en mots (« Jour 12 », « le
//  soir de la crue ») — vide, la fiche écrit la date où elle a été
//  écrite —, un titre, un texte aussi long qu'on veut, une image.
//
//  L'INTERRUPTEUR DU JOURNAL EST CELUI DE SON BLOC (`blocs.ts`) ; ce
//  module ne tient que les pages.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import { signalerLaFicheEcrite } from "./fiche-ecrite.ts";

export type ReglagesDuJournal = {
  readonly doc: Document;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
};

type Page = {
  id: string;
  ecrit_le: string;
  jour: string;
  titre: string;
  texte: string;
  image: string;
  /** « soit des images au dessus, soit une image à droite ou à gauche
   *  du texte » (0175). */
  image_cote?: "dessus" | "gauche" | "droite";
  affiche: boolean;
};

const ATTENTE_MS = 2000;

async function demander(
  r: ReglagesDuJournal,
  chemin: string,
  options: RequestInit = {},
): Promise<{ ok: boolean; corps: unknown }> {
  try {
    const rep = await fetch(`${r.acces.url}/rest/v1/${chemin}`, {
      ...options,
      headers: {
        apikey: r.acces.clePubliable,
        Authorization: `Bearer ${r.jeton}`,
        ...enTeteDuMembre(),
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
    });
    const texte = await rep.text();
    if (rep.ok) signalerLaFicheEcrite(options.method);
    return { ok: rep.ok, corps: texte === "" ? null : JSON.parse(texte) };
  } catch {
    return { ok: false, corps: null };
  }
}

/** La date d'une page, quand elle n'a pas de jour en mots. */
export function dateDeLaPage(ecritLe: string): string {
  const d = new Date(ecritLe);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

export function poserLeJournal(r: ReglagesDuJournal): boolean {
  const doc = r.doc;
  const liste = doc.querySelector<HTMLElement>("[data-wm-journal-pages]");
  const ajouter = doc.querySelector<HTMLButtonElement>("[data-wm-journal-ajouter]");
  if (liste === null || ajouter === null) {
    console.error("wm/journal : la page n'a pas de journal");
    return false;
  }

  let pages: Page[] = [];
  let charge = false;

  const ecrire = (p: Page, valeurs: Partial<Page>) =>
    demander(r, `fiche_journal?id=eq.${encodeURIComponent(p.id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(valeurs),
    });

  const grandir = (zone: HTMLTextAreaElement) => {
    zone.style.height = "auto";
    zone.style.height = `${Math.max(zone.scrollHeight, 120)}px`;
  };

  const champ = (
    type: "text" | "url",
    valeur: string,
    max: number,
    indice: string,
    nom: string,
  ): HTMLInputElement => {
    const c = doc.createElement("input");
    c.type = type;
    c.maxLength = max;
    c.value = valeur;
    c.placeholder = indice;
    c.className = "wm-partie__champ";
    c.setAttribute("aria-label", nom);
    return c;
  };

  const peindre = () => {
    if (liste.contains(doc.activeElement)) return;
    liste.replaceChildren(...pages.map((p) => {
      const li = doc.createElement("li");
      li.className = "wm-partie__page";
      li.dataset.wmPage = p.id;
      if (!p.affiche) li.dataset.wmEteint = "oui";

      const tete = doc.createElement("div");
      tete.className = "wm-partie__page-tete";
      const jour = champ("text", p.jour, 60, dateDeLaPage(p.ecrit_le), "Le jour de la page");
      jour.addEventListener("change", () => {
        p.jour = jour.value.trim().slice(0, 60);
        void ecrire(p, { jour: p.jour });
      });
      const titre = champ("text", p.titre, 80, "Un titre, si tu veux", "Le titre de la page");
      titre.setAttribute("data-wm-journal-titre", p.id);
      titre.addEventListener("change", () => {
        p.titre = titre.value.trim().slice(0, 80);
        void ecrire(p, { titre: p.titre });
      });
      tete.append(jour, titre);

      const zone = doc.createElement("textarea");
      zone.className = "wm-histoire__moment-zone";
      zone.maxLength = 8000;
      zone.rows = 5;
      zone.value = p.texte;
      zone.placeholder = "Ce qu'il écrit ce jour-là.";
      zone.setAttribute("aria-label", "Le texte de la page");
      zone.setAttribute("data-wm-journal-texte", p.id);
      let minuteur: ReturnType<typeof setTimeout> | undefined;
      zone.addEventListener("input", () => {
        grandir(zone);
        if (minuteur !== undefined) clearTimeout(minuteur);
        minuteur = setTimeout(() => {
          p.texte = zone.value;
          void ecrire(p, { texte: p.texte });
        }, ATTENTE_MS);
      });
      queueMicrotask(() => grandir(zone));

      const image = champ(
        "url",
        p.image,
        400,
        "Une image, facultative : https://…",
        "L'image de la page",
      );
      image.addEventListener("change", () => {
        const v = image.value.trim();
        if (v !== "" && !/^https:\/\//.test(v)) {
          image.setCustomValidity("Une adresse d'image commence par https://");
          image.reportValidity();
          return;
        }
        image.setCustomValidity("");
        p.image = v;
        peindreLeCote();
        void ecrire(p, { image: v });
      });

      //  LA PLACE DE L'IMAGE (0175) : au-dessus du texte, ou à gauche, ou
      //  à droite — le texte l'entoure. Le choix n'apparaît qu'avec une
      //  image.
      const cote = doc.createElement("span");
      cote.className = "wm-forme__segs wm-histoire__moment-cote";
      cote.setAttribute("role", "group");
      cote.setAttribute(
        "aria-label",
        `La place de l'image de la page « ${p.titre || p.jour || "sans titre"} »`,
      );
      const peindreLeCote = () => {
        cote.hidden = p.image === "";
        for (const b of cote.querySelectorAll<HTMLElement>("[data-wm-page-cote]")) {
          b.setAttribute(
            "aria-pressed",
            String(b.dataset.wmPageCote === (p.image_cote ?? "dessus")),
          );
        }
      };
      for (
        const [valeur, motCote] of [
          ["dessus", "Au-dessus"],
          ["gauche", "À gauche"],
          ["droite", "À droite"],
        ] as const
      ) {
        const b = doc.createElement("button");
        b.type = "button";
        b.className = "wm-forme__seg";
        b.dataset.wmPageCote = valeur;
        b.textContent = motCote;
        b.addEventListener("click", () => {
          if ((p.image_cote ?? "dessus") === valeur) return;
          p.image_cote = valeur;
          peindreLeCote();
          void ecrire(p, { image_cote: valeur });
        });
        cote.append(b);
      }
      peindreLeCote();
      const ligneImage = doc.createElement("div");
      ligneImage.className = "wm-histoire__moment-ligne-image";
      ligneImage.append(image, cote);

      const pied = doc.createElement("div");
      pied.className = "wm-histoire__moment-pied";
      const montrer = doc.createElement("button");
      montrer.type = "button";
      montrer.className = "wm-forme__bascule";
      montrer.setAttribute("role", "switch");
      montrer.setAttribute("aria-checked", String(p.affiche));
      const mot = doc.createElement("span");
      mot.className = "wm-forme__bascule-mot";
      mot.textContent = "Afficher cette page";
      montrer.append(mot);
      montrer.addEventListener("click", () => {
        p.affiche = !p.affiche;
        peindre();
        void ecrire(p, { affiche: p.affiche });
      });
      const oter = doc.createElement("button");
      oter.type = "button";
      oter.className = "wm-histoire__moment-oter";
      oter.textContent = "Retirer";
      oter.setAttribute(
        "aria-label",
        `Retirer la page « ${p.titre || p.jour || "sans titre"} »`,
      );
      oter.addEventListener("click", () => {
        void (async () => {
          const fait = await demander(r, `fiche_journal?id=eq.${encodeURIComponent(p.id)}`, {
            method: "DELETE",
            headers: { Prefer: "return=minimal" },
          });
          if (!fait.ok) return;
          pages = pages.filter((x) => x.id !== p.id);
          peindre();
        })();
      });
      const montrerBoite = doc.createElement("span");
      montrerBoite.className = "wm-partie__outils";
      montrerBoite.append(
        montrer,
        Object.assign(doc.createElement("span"), {
          textContent: p.affiche ? "affichée" : "masquée",
          className: "wm-partie__etat-mot",
        }),
      );
      pied.append(montrerBoite, oter);
      li.append(tete, zone, ligneImage, pied);
      return li;
    }));
  };

  const lire = async () => {
    const lu = await demander(r, "fiche_journal?select=*&order=ecrit_le.desc,id");
    pages = Array.isArray(lu.corps) ? lu.corps as Page[] : [];
  };

  ajouter.addEventListener("click", () => {
    void (async () => {
      const fait = await demander(r, "fiche_journal", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ joueur_id: r.joueurId }),
      });
      const neuve = Array.isArray(fait.corps) ? fait.corps[0] as Page : null;
      if (!fait.ok || neuve === null) return;
      pages = [neuve, ...pages];
      peindre();
      liste.querySelector<HTMLTextAreaElement>(`[data-wm-journal-texte="${neuve.id}"]`)
        ?.focus();
    })();
  });

  const charger = () => {
    if (charge) return;
    charge = true;
    void lire().then(peindre);
  };
  for (const l of doc.querySelectorAll('[data-wm-carnet-onglet="mes-liens"]')) {
    l.addEventListener("click", charger);
  }
  const ou = globalThis.location?.hash;
  if (ou === "#mes-liens" || ou === "#mon-histoire") charger();
  return true;
}
