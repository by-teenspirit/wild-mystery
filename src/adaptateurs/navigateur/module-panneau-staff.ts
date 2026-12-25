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

import {
  depuisEnClair,
  type EtatDeLaReleve,
  jugerLaReleve,
} from "../../domaine/etat-de-la-releve.ts";
import { type ConfigSupabase } from "./registre.ts";
import { appelerAvecLeJeton } from "./auth-supabase.ts";
import { laissezUtilisable } from "./laissez-utilisable.ts";
import {
  ancreDuMessage,
  autresPages,
  dateAcceptable,
  dateCourte,
  dateDuJour,
  enClair,
  etatDuSujetClos,
  type JoueurVu,
  lireLesSujetsARanger,
  lirEtatDeLaReleve,
  type MedailleACocher,
  nomDuSujetClos,
  numeroDeMembre,
  numeroDeProfil,
  parCategorie,
  type SujetARanger,
  SUJETS_SUIVIS,
  type SujetSuivi,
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

/** Où, dans un sujet, telle personne a écrit — et le lien vers son
 *  message.
 *
 *  ── POURQUOI ON LIT LE SUJET ET PAS LA RECHERCHE ───────────────────
 *
 *  La recherche de Forumactif par auteur répondrait en un appel, mais
 *  elle est limitée dans le temps (« vous ne pouvez pas faire une
 *  nouvelle recherche si tôt ») : deux membres cherchés d'affilée et
 *  le panneau ne répond plus, sans qu'on comprenne pourquoi. Les
 *  trois sujets suivis sont courts, et les lire ne coûte rien.
 *
 *  ── LE BLOC DE PROFIL, PAS LE MESSAGE ──────────────────────────────
 *
 *  L'auteur se lit dans `.postprofile-name`, jamais dans le corps :
 *  un message qui cite quelqu'un porte son lien de profil, et on
 *  attribuerait le message à la personne citée. */
async function ouAEcrit(
  sujet: SujetSuivi,
  qui: number,
): Promise<{ sujet: SujetSuivi; vu: boolean; lien: string | null }> {
  const pages = [sujet.chemin];
  for (let i = 0; i < pages.length; i += 1) {
    const reponse = await fetch(pages[i], { credentials: "same-origin" });
    if (!reponse.ok) throw new Error(`HTTP_${reponse.status}`);
    const doc = new DOMParser().parseFromString(await reponse.text(), "text/html");

    for (const bloc of doc.querySelectorAll(".post")) {
      const lien = bloc.querySelector('.postprofile-name a[href*="/u"]');
      if (lien === null) continue;
      if (numeroDeProfil(lien.getAttribute("href") ?? "") !== qui) continue;
      const ancre = ancreDuMessage(bloc.id);
      return {
        sujet,
        vu: true,
        lien: ancre === null ? sujet.chemin : `${sujet.chemin}#${ancre}`,
      };
    }

    if (i === 0) {
      pages.push(...autresPages(
        [...doc.querySelectorAll(".pagination a")]
          .map((a) => a.getAttribute("href") ?? ""),
        sujet.chemin,
      ));
    }
  }
  return { sujet, vu: false, lien: null };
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
    panneau.append(surLeForum(vu.forumUserId));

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

  /** Les trois sujets du staff, et si la personne y a écrit.
   *
   *  LA SECTION SE DESSINE AVANT DE SAVOIR, avec trois lignes « on
   *  regarde… » qui se remplacent une à une. Attendre les trois
   *  lectures avant d'afficher quoi que ce soit ferait un panneau qui
   *  semble figé juste après une recherche réussie.
   *
   *  UNE LECTURE QUI ÉCHOUE LE DIT, et ne touche pas au reste : le
   *  forum répond parfois 503, et « on ne sait pas » n'est pas « non
   *  » — surtout pour « a signalé sa présentation », qui décide de
   *  valider quelqu'un ou de le laisser attendre. */
  function surLeForum(qui: number): HTMLElement {
    const bloc = elem("section", "wm-staff__rayon");
    bloc.append(elem("h4", "wm-staff__rayon-titre", "Sur le forum"));
    const liste = elem("ul", "wm-staff__liste");
    for (const sujet of SUJETS_SUIVIS) {
      const li = elem("li", "wm-staff__passage");
      li.append(elem("span", "wm-staff__nom", sujet.nom));
      const dit = elem("span", "wm-staff__dit", "on regarde…");
      li.append(dit);
      liste.append(li);
      ouAEcrit(sujet, qui)
        .then(({ vu, lien }) => {
          li.dataset.wmVu = vu ? "oui" : "non";
          dit.textContent = vu ? "oui" : "non";
          if (vu && lien !== null) {
            const a = document.createElement("a");
            a.className = "wm-staff__vers";
            a.href = lien;
            a.textContent = "voir le message";
            li.append(a);
          }
        })
        .catch(() => {
          li.dataset.wmVu = "inconnu";
          dit.textContent = "lecture impossible";
        });
    }
    bloc.append(liste);
    return bloc;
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

  //  ── OÙ EN EST LA RELÈVE (0157) ──────────────────────────────────
  //
  //  « si le MJ est bien passé » — 24 décembre. Les 23 et 24, trois
  //  pannes se sont suivies et se sont toutes rapportées de la même
  //  façon : « il est pas passé ». Chaque fois la réponse était dans
  //  `releve_journal`, et chaque fois il a fallu plusieurs requêtes SQL
  //  pour l'en sortir, pendant que l'œuf restait muet quatre jours.
  //
  //  CE BLOC EST EN PREMIER, et il se charge seul comme les sujets
  //  clos : c'est la question qu'on vient poser en ouvrant le panneau.
  const releve = elem("section", "wm-staff__rayon wm-staff__releve");

  function dessinerLaReleve(etat: EtatDeLaReleve): void {
    const titre = elem("h4", "wm-staff__rayon-titre", "La relève");
    titre.append(
      //  SA PROPRE CLASSE : `wm-staff__compte` est le numéro du membre
      //  cherché, et le lire ici donnait « jamais » à sa place.
      elem(
        "span",
        "wm-staff__depuis",
        ` ${depuisEnClair(etat.depuisEnSecondes)}`,
      ),
    );
    releve.replaceChildren(titre);

    if (etat.taches.length === 0) {
      releve.append(
        elem("p", "wm-staff__mot", "Aucun passage depuis deux jours."),
      );
      return;
    }

    /*  LE MOT QUI DÉSIGNE, avant le tableau. Une liste de vingt-trois
        lignes ne dit rien à qui l'ouvre dans l'urgence ; une phrase qui
        nomme la tâche, si. */
    if (etat.enErreur.length > 0) {
      releve.append(elem(
        "p",
        "wm-staff__mot wm-staff__mot--refus",
        `${etat.enErreur.join(", ")} : lis l'erreur plus bas.`,
      ));
    } else if (etat.sArreteDevant !== null) {
      releve.append(elem(
        "p",
        "wm-staff__mot wm-staff__mot--refus",
        `Le passage s'arrête devant « ${etat.sArreteDevant} » : ` +
          "tout ce qui vient après n'a pas tourné.",
      ));
    }

    const liste = elem("ul", "wm-staff__taches");
    for (const t of etat.taches) {
      const li = elem("li", `wm-staff__tache wm-staff__tache--${t.verdict}`);
      li.append(
        elem("span", "wm-staff__tache-nom", t.tache),
        elem(
          "span",
          "wm-staff__tache-quand",
          t.retardEnSecondes > 0
            ? `${depuisEnClair(t.retardEnSecondes)} que les autres`
            : "au dernier passage",
        ),
      );
      if (t.traites > 0) {
        li.append(elem("span", "wm-staff__tache-compte", `${t.traites}`));
      }
      for (const e of t.erreurs) {
        li.append(elem("p", "wm-staff__tache-erreur", e));
      }
      liste.append(li);
    }
    releve.append(liste);
  }

  async function chargerLaReleve(): Promise<void> {
    const titre = elem("h4", "wm-staff__rayon-titre", "La relève");
    const laissez = await laissezUtilisable({}, acces);
    if (laissez === null) {
      releve.replaceChildren(
        titre,
        elem("p", "wm-staff__mot", "Ouvre ton carnet pour voir la relève."),
      );
      return;
    }
    try {
      const lu = lirEtatDeLaReleve(
        await appel(acces, laissez.jeton, "releve_etat", {}),
      );
      if (lu === null) {
        releve.replaceChildren(
          titre,
          elem(
            "p",
            "wm-staff__mot wm-staff__mot--refus",
            "La base a répondu quelque chose d'illisible.",
          ),
        );
        return;
      }
      dessinerLaReleve(jugerLaReleve(lu, new Date()));
    } catch (e) {
      releve.replaceChildren(
        titre,
        elem(
          "p",
          "wm-staff__mot wm-staff__mot--refus",
          e instanceof Error ? e.message : String(e),
        ),
      );
    }
  }

  //  ── LES SUJETS CLÔTURÉS À RANGER (0143) ─────────────────────────
  //
  //  « Ajouter un tag pour qu'on le déplace nous-mêmes, et afficher ça
  //  dans le panneau staff » — 23 décembre. La relève pose
  //  « [Clôturé] » et le verrou ; le staff déplace le sujet, puis
  //  clique « Rangé », et la ligne s'en va.
  //
  //  LA LISTE SE CHARGE SEULE, au montage, sans attendre de recherche :
  //  c'est ce qu'on vient voir en ouvrant le panneau. Sans session,
  //  elle le dit chez elle, et ne remplace pas le reste du panneau.
  const clos = elem("section", "wm-staff__rayon wm-staff__clos");

  function dessinerLesClos(sujets: readonly SujetARanger[]): void {
    const titre = elem("h4", "wm-staff__rayon-titre", "Sujets clôturés à ranger");
    if (sujets.length > 0) titre.append(elem("span", "wm-staff__compte", ` ${sujets.length}`));
    clos.replaceChildren(titre);
    if (sujets.length === 0) {
      clos.append(elem("p", "wm-staff__mot", "Rien à ranger."));
      return;
    }
    const liste = elem("ul", "wm-staff__liste");
    for (const s of sujets) {
      const etat = etatDuSujetClos(s);
      const li = elem("li", "wm-staff__ligne wm-staff__clos-ligne");
      li.dataset.wmEtat = etat.cle;
      li.dataset.wmSujet = String(s.sujetId);
      const lien = document.createElement("a");
      lien.className = "wm-staff__nom wm-staff__clos-titre";
      lien.href = `/t${s.sujetId}-`;
      lien.textContent = nomDuSujetClos(s);
      const ranger = elem("button", "wm-staff__donner wm-staff__ranger", "Rangé");
      (ranger as HTMLButtonElement).type = "button";
      ranger.setAttribute("aria-label", `Marquer « ${nomDuSujetClos(s)} » comme rangé`);
      ranger.addEventListener("click", async () => {
        (ranger as HTMLButtonElement).disabled = true;
        try {
          const laissez = await laissezUtilisable({}, acces);
          if (laissez === null) throw new Error("Ouvre ton carnet d'abord.");
          await appel(acces, laissez.jeton, "ranger_un_sujet", { sujetId: s.sujetId });
          //  ON RELIT, comme pour les médailles : un autre membre du
          //  staff a pu ranger un sujet entre-temps.
          await chargerLesClos();
        } catch (e) {
          (ranger as HTMLButtonElement).disabled = false;
          montrerLeRefus(e instanceof Error ? e.message : String(e));
        }
      });
      li.append(
        lien,
        elem("span", "wm-staff__date", dateCourte(s.closLe)),
        elem("span", "wm-staff__exigence wm-staff__clos-etat", etat.texte),
        ranger,
      );
      liste.append(li);
    }
    clos.append(liste);
  }

  async function chargerLesClos(): Promise<void> {
    const titre = elem("h4", "wm-staff__rayon-titre", "Sujets clôturés à ranger");
    const laissez = await laissezUtilisable({}, acces);
    if (laissez === null) {
      clos.replaceChildren(
        titre,
        elem("p", "wm-staff__mot", "Ouvre ton carnet pour voir les sujets à ranger."),
      );
      return;
    }
    try {
      const sujets = lireLesSujetsARanger(
        await appel(acces, laissez.jeton, "sujets_clos_a_ranger", {}),
      );
      if (sujets === null) {
        clos.replaceChildren(
          titre,
          elem(
            "p",
            "wm-staff__mot wm-staff__mot--refus",
            "La base a répondu quelque chose d'illisible.",
          ),
        );
        return;
      }
      dessinerLesClos(sujets);
    } catch (e) {
      clos.replaceChildren(
        titre,
        elem(
          "p",
          "wm-staff__mot wm-staff__mot--refus",
          e instanceof Error ? e.message : String(e),
        ),
      );
    }
  }

  clos.append(
    elem("h4", "wm-staff__rayon-titre", "Sujets clôturés à ranger"),
    elem("p", "wm-staff__mot", "on regarde…"),
  );
  corps.append(releve, clos, barre, motDErreur, panneau);
  hote.replaceChildren(corps);
  void chargerLaReleve();
  void chargerLesClos();
}
