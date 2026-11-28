/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-panneau-staff.ts
//
//  COUVERT PAR : outils/panneau-staff.mjs — le panneau monté dans un
//  navigateur, avec une base simulée, et ce que les boutons font.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit
//   dire quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  Le panneau du staff, posé sur un sujet de la zone de gestion.
//
//  ── LA SECTION CACHÉE N'EST PAS LA SÉCURITÉ ─────────────────────────
//
//  `/f106-gestion` ne montre rien aux invités, et c'est bien : le
//  panneau ne traîne pas sous les yeux de tout le monde. Mais ce qui
//  protège est `est_staff()`, côté base, qui refuse l'appel quelle que
//  soit la page d'où il part. On pourrait coller ce panneau en pleine
//  page d'accueil sans qu'un joueur puisse décerner quoi que ce soit.
//
//  ── IL FAUT LE LAISSEZ-PASSER DU CARNET ─────────────────────────────
//
//  `decerner_depuis_le_staff` est ouverte à `authenticated` et lit
//  `auth_courant()`. La clé publiable ne suffit donc pas : il faut le
//  jeton de la session, celui que le carnet garde déjà. Sans lui, le
//  panneau dit de se connecter plutôt que d'échouer en silence.
//
//  ── ON RECONNAÎT LE PANNEAU À SON BALISAGE ──────────────────────────
//
//  `[data-wm-staff]` dans la page, jamais un numéro de sujet. Callista
//  peut déplacer le sujet, le renommer, en ouvrir un second, sans
//  qu'on touche au code.
// ════════════════════════════════════════════════════════════════════

import { type ConfigSupabase } from "./registre.ts";
import { appelerAvecLeJeton } from "./auth-supabase.ts";
import { laissezUtilisable } from "./laissez-utilisable.ts";
import {
  dateAcceptable,
  dateDuJour,
  enClair,
  type JoueurVu,
  type MedailleACocher,
  numeroDeMembre,
  parCategorie,
} from "../../navigateur/panneau-staff.ts";

const CATEGORIES: Record<string, string> = {
  capture: "Capture",
  progression: "Progression",
  rp: "Écriture",
  speciale: "Spéciales",
};

/** Le refus de la base, en clair.
 *
 *  `avecLeLaissez` avale les erreurs et rend `undefined` : c'est le bon
 *  choix pour un bonus sur une page publique, et le mauvais ici. Un
 *  panneau qui dit « rien ne s'est passé » quand la base a dit
 *  « PAS_STAFF » envoie le staff chercher la panne ailleurs. */
async function appel(
  acces: ConfigSupabase,
  jeton: string,
  fonction: string,
  p: Record<string, unknown>,
): Promise<unknown> {
  const reponse = await appelerAvecLeJeton(acces, jeton, fonction, p);
  const corps = await reponse.json().catch(() => null);
  if (reponse.ok) return corps;
  const dit = typeof corps === "object" && corps !== null
    ? String((corps as { message?: unknown }).message ?? "")
    : "";
  const code = dit.match(/[A-Z_]{4,}/);
  throw new Error(enClair(code === null ? `HTTP_${reponse.status}` : code[0]));
}

function elem(nom: string, classe: string, texte = ""): HTMLElement {
  const e = document.createElement(nom);
  e.className = classe;
  if (texte !== "") e.textContent = texte;
  return e;
}

function lireLeJoueur(brut: unknown): JoueurVu | null {
  if (typeof brut !== "object" || brut === null) return null;
  const d = brut as Record<string, unknown>;
  if (typeof d.pseudo !== "string" || !Array.isArray(d.aDecerner)) return null;
  return {
    forumUserId: Number(d.forumUserId),
    pseudo: d.pseudo,
    obtenues: Number(d.obtenues ?? 0),
    total: Number(d.total ?? 0),
    aDecerner: d.aDecerner as MedailleACocher[],
    obtenuesListe: Array.isArray(d.obtenuesListe)
      ? d.obtenuesListe as JoueurVu["obtenuesListe"]
      : [],
  };
}

export function poserLePanneauDuStaff(acces: ConfigSupabase): void {
  const hote = document.querySelector<HTMLElement>("[data-wm-staff]");
  if (hote === null) return;

  const dire = (classe: string, texte: string) => {
    hote.replaceChildren(elem("p", `wm-staff__mot ${classe}`, texte));
  };

  const corps = elem("div", "wm-staff__corps");
  const barre = elem("form", "wm-staff__barre");
  const champ = document.createElement("input");
  champ.className = "wm-staff__champ";
  champ.type = "text";
  champ.placeholder = "numéro de membre, ou /u4";
  champ.setAttribute("aria-label", "Numéro de membre");
  const bouton = elem("button", "wm-staff__chercher", "Chercher");
  (bouton as HTMLButtonElement).type = "submit";
  barre.append(champ, bouton);

  const panneau = elem("div", "wm-staff__vue");
  const motDErreur = elem("p", "wm-staff__mot wm-staff__mot--refus");
  motDErreur.hidden = true;

  async function avecLeJeton<T>(
    quoi: (jeton: string) => Promise<T>,
  ): Promise<T | null> {
    const laissez = await laissezUtilisable({}, acces);
    if (laissez === null) {
      dire(
        "wm-staff__mot--refus",
        "Ouvre ton carnet d'abord : le panneau a besoin de ta session.",
      );
      return null;
    }
    return await quoi(laissez.jeton);
  }

  function afficher(vu: JoueurVu): void {
    panneau.replaceChildren();
    const tete = elem("div", "wm-staff__tete");
    tete.append(
      elem("span", "wm-staff__pseudo", vu.pseudo),
      elem("span", "wm-staff__compte", `/u${vu.forumUserId}`),
      elem("span", "wm-staff__score", `${vu.obtenues} / ${vu.total} médailles`),
    );
    panneau.append(tete);

    if (vu.aDecerner.length === 0) {
      panneau.append(
        elem(
          "p",
          "wm-staff__mot",
          "Rien à décerner à la main : la relève s'occupe de tout le reste.",
        ),
      );
    }

    for (const rang of parCategorie(vu.aDecerner)) {
      const bloc = elem("section", "wm-staff__rayon");
      bloc.append(
        elem(
          "h4",
          "wm-staff__rayon-titre",
          CATEGORIES[rang.categorie] ?? rang.categorie,
        ),
      );
      const liste = elem("ul", "wm-staff__liste");
      for (const med of rang.medailles) {
        liste.append(ligne(vu, med));
      }
      bloc.append(liste);
      panneau.append(bloc);
    }

    if (vu.obtenuesListe.length > 0) {
      const deja = elem("section", "wm-staff__rayon");
      deja.append(elem("h4", "wm-staff__rayon-titre", "Déjà obtenues"));
      const liste = elem("ul", "wm-staff__liste");
      for (const o of vu.obtenuesListe) {
        const li = elem("li", "wm-staff__deja");
        li.append(
          elem("span", "wm-staff__nom", o.nom),
          elem("span", "wm-staff__date", o.obtenueLe.slice(0, 10)),
          elem("span", "wm-staff__par", o.par),
        );
        liste.append(li);
      }
      deja.append(liste);
      panneau.append(deja);
    }
  }

  function ligne(vu: JoueurVu, med: MedailleACocher): HTMLElement {
    const li = elem("li", "wm-staff__ligne");
    const date = document.createElement("input");
    date.className = "wm-staff__date-champ";
    date.type = "date";
    date.value = dateDuJour(new Date());
    //  LE NAVIGATEUR BORNE AUSSI, mais on revérifie avant d'envoyer :
    //  `max` ne tient pas si le champ est tapé à la main.
    date.max = dateDuJour(new Date());
    date.setAttribute("aria-label", `Date pour ${med.nom}`);

    const donner = elem("button", "wm-staff__donner", "Décerner");
    (donner as HTMLButtonElement).type = "button";
    donner.addEventListener("click", async () => {
      if (!dateAcceptable(date.value, new Date())) {
        montrerLeRefus("Cette date n'est pas une date passée.");
        return;
      }
      (donner as HTMLButtonElement).disabled = true;
      try {
        await avecLeJeton(async (jeton) => {
          await appel(acces, jeton, "decerner_depuis_le_staff", {
            forumUserId: vu.forumUserId,
            medaille: med.slug,
            le: date.value,
          });
          //  ON RELIT PLUTÔT QUE DE RETIRER LA LIGNE : la récompense
          //  vient d'être versée, le compte a bougé, et la liste des
          //  obtenues aussi. Une page qui se contenterait de masquer
          //  la ligne afficherait un compte faux jusqu'au prochain
          //  rechargement.
          await chercher(vu.forumUserId);
        });
      } catch (e) {
        (donner as HTMLButtonElement).disabled = false;
        montrerLeRefus(e instanceof Error ? e.message : String(e));
      }
    });

    li.append(
      elem("span", "wm-staff__nom", med.nom),
      elem("span", "wm-staff__exigence", med.exigence),
      elem("span", "wm-staff__gain", med.recompense),
      date,
      donner,
    );
    return li;
  }

  function montrerLeRefus(texte: string): void {
    motDErreur.textContent = texte;
    motDErreur.hidden = false;
  }

  async function chercher(numero: number): Promise<void> {
    motDErreur.hidden = true;
    panneau.replaceChildren(elem("p", "wm-staff__mot", "Un instant…"));
    try {
      await avecLeJeton(async (jeton) => {
        const vu = lireLeJoueur(
          await appel(acces, jeton, "medailles_a_decerner", {
            forumUserId: numero,
          }),
        );
        if (vu === null) {
          panneau.replaceChildren();
          montrerLeRefus("La base a répondu quelque chose d'illisible.");
          return;
        }
        afficher(vu);
      });
    } catch (e) {
      panneau.replaceChildren();
      montrerLeRefus(e instanceof Error ? e.message : String(e));
    }
  }

  barre.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const numero = numeroDeMembre(champ.value);
    if (numero === null) {
      montrerLeRefus("Donne un numéro de membre, par exemple 4 ou /u4.");
      return;
    }
    void chercher(numero);
  });

  corps.append(barre, motDErreur, panneau);
  hote.replaceChildren(corps);
}
