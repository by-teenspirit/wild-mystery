/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-coin-du-staff.ts
//
//  COUVERT PAR : outils/panneau-staff.mjs — les quatre outils montés
//  dans le panneau, avec une base simulée, et ce que les boutons font.
//
//  Les quatre outils que le coin du staff ajoute au panneau :
//  · VALIDER ET LIER, sans SQL (planche 8) ;
//  · LES MISSIONS : préparer, copier le code, suivre, compter (planche 5) ;
//  · LE CALENDRIER DES ÉVENTS, éditable (planche 6) ;
//  · LE SALON : ses salons et les annonces (planche 4).
//  Et la page des évents pour les membres (planche 7).
//
//  Ce fichier dessine ; `src/navigateur/coin-du-staff.ts` décide.
//
//  ── L'ADRESSE E-MAIL NE S'AFFICHE JAMAIS ────────────────────────────
//
//  La base dit si un autre compte en a une, jamais laquelle
//  (`staff_avant_validation`). La case n'apparaît que quand il faut la
//  taper, et ce qu'on y tape part à la base sans être répété nulle part.
// ════════════════════════════════════════════════════════════════════

import {
  appelDeValidation,
  aVenir,
  ceQuiAEteDonne,
  ceQuiManqueAValider,
  cheminDuSujet,
  codeDeMission,
  datesEnClair,
  type Evenement,
  evenementsDepuis,
  grilleDuMois,
  GROUPES,
  insererAuCurseur,
  isoDuJour,
  type Mission,
  missionsDepuis,
  MOIS,
  NOMS_DES_SORTES,
  refusDeValidation,
  SMILEYS,
  type Sorte,
  starterEcrit,
  titreDeMission,
  tourDeLaMission,
  valeursDuSignalement,
  type Validation,
  VALIDATION_VIDE,
  validationDepuis,
} from "../../navigateur/coin-du-staff.ts";
import {
  immeubleDe,
  type Logements,
  logementsDepuis,
  type NomGarde,
  nomsGardesDepuis,
  typesDeLaVille,
  verdictDuNom,
  villesDepuis,
  villesHabitables,
} from "../../navigateur/bottins.ts";
import { lireUneFiche, ressembleAUneFiche } from "../../navigateur/fiche.ts";
import { especeEcrite, especeTapee, talentsDe } from "../../navigateur/donner-un-pokemon.ts";
import { especesDepuis } from "./catalogue.ts";
import { messageDeValidation } from "../../navigateur/validation.ts";
import { messageAPoster, messageDeBienvenue } from "../../navigateur/message-de-bienvenue.ts";
import { SUJET_SIGNALEMENT } from "../../navigateur/signalement-bouton.ts";
import { lireLesMessages } from "../forumactif/lecture.ts";
import { type PersonnageDuRepertoire, personnagesDepuis } from "../../navigateur/repertoire.ts";
import {
  avecLesInscrits,
  chercherUnMembre,
  finEnClair,
  refusDesRoles,
  type Role,
  rolesDepuis,
  type VisageReserve,
  visagesReservesDepuis,
} from "../../navigateur/roles.ts";

export type OutilsDuCoin = {
  readonly doc: Document;
  /** Une fonction de la base, au nom du staff. Lève avec un code. */
  readonly appeler: (fonction: string, p: Record<string, unknown>) => Promise<unknown>;
  readonly direLeRefus: (e: unknown) => string;
  /** Une page du forum, en HTML. */
  readonly lirePage: (chemin: string) => Promise<string>;
  /** Qui a posté le dernier message de ce sujet. */
  readonly dernierAuteur: (chemin: string) => Promise<number | null>;
  /** Un fichier de `data/`, ou `null`. */
  readonly fichier: (nom: string) => Promise<unknown>;
  /** Tous les inscrits du forum, validés ou non. */
  readonly membres: () => Promise<
    readonly {
      readonly forumUserId: number;
      readonly pseudo: string;
      readonly avatar?: string | null;
    }[]
  >;
  /** Le compte qui agit (`_userdata.user_id`). */
  readonly forumUserId: number;
};

// ── les petites briques ─────────────────────────────────────────────

function elt<K extends keyof HTMLElementTagNameMap>(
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

function bouton(doc: Document, classe: string, texte: string): HTMLButtonElement {
  const b = elt(doc, "button", classe, texte);
  b.type = "button";
  return b;
}

let numero = 0;
/** Un champ avec son étiquette au-dessus. */
function champ(
  doc: Document,
  etiquette: string,
  entree: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  aide = "",
): HTMLLabelElement {
  const l = elt(doc, "label", "wm-cds__champ");
  numero += 1;
  entree.id = entree.id || `wm-cds-${numero}`;
  const tete = elt(doc, "span", "wm-cds__etiquette", etiquette);
  if (aide !== "") tete.append(elt(doc, "span", "wm-cds__aide", ` · ${aide}`));
  l.append(tete, entree);
  return l;
}

function entree(doc: Document, valeur = "", type = "text"): HTMLInputElement {
  const i = elt(doc, "input", "inputbox wm-cds__entree");
  i.type = type;
  i.value = valeur;
  return i;
}

function menu(
  doc: Document,
  options: readonly (readonly [string, string])[],
  choisi: string,
): HTMLSelectElement {
  const m = elt(doc, "select", "inputbox wm-cds__entree");
  for (const [v, mot] of options) {
    const o = elt(doc, "option", "", mot);
    o.value = v;
    o.selected = v === choisi;
    m.append(o);
  }
  //  UNE VALEUR HORS LISTE RESTE CHOISIE : on ne déménage personne.
  if (choisi !== "" && !options.some(([v]) => v === choisi)) {
    const o = elt(doc, "option", "", choisi);
    o.value = choisi;
    o.selected = true;
    m.prepend(o);
  }
  return m;
}

function mot(doc: Document, texte: string, refus = false): HTMLParagraphElement {
  return elt(doc, "p", refus ? "wm-cds__mot wm-cds__mot--refus" : "wm-cds__mot", texte);
}

/** Copie, et le dit sur le bouton pendant deux secondes. */
async function copier(b: HTMLButtonElement, texte: string): Promise<void> {
  const avant = b.textContent ?? "";
  try {
    await navigator.clipboard.writeText(texte);
    b.textContent = "Copié";
  } catch {
    b.textContent = "Copie refusée : sélectionne le texte";
  }
  setTimeout(() => (b.textContent = avant), 2000);
}

function lien(
  doc: Document,
  texte: string,
  href: string,
  classe = "wm-cds__lien",
): HTMLAnchorElement {
  const a = elt(doc, "a", classe, texte);
  a.href = href;
  return a;
}

// ── 1 · VALIDER ET LIER ─────────────────────────────────────────────

type Signale = {
  readonly forumUserId: number;
  readonly nom: string;
  readonly valeurs: Readonly<Record<string, string>>;
};

type CompteTrouve = {
  readonly forumUserId: number;
  readonly pseudo: string;
  readonly avatar: string;
  readonly aUneAdresse: boolean;
};

function comptesDepuis(brut: unknown): CompteTrouve[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((c): CompteTrouve[] => {
    if (typeof c !== "object" || c === null) return [];
    const o = c as Record<string, unknown>;
    const id = Number(o.forumUserId);
    if (!(id > 0) || typeof o.pseudo !== "string") return [];
    return [{
      forumUserId: id,
      pseudo: o.pseudo,
      avatar: typeof o.avatar === "string" && /^https:\/\//.test(o.avatar) ? o.avatar : "",
      aUneAdresse: o.aUneAdresse === true,
    }];
  });
}

/** Les signalements de t50 dont l'auteur n'est pas encore validé, les
 *  plus récents d'abord. On lit la dernière page et celle d'avant. */
async function lesSignalements(
  o: OutilsDuCoin,
  valides: ReadonlySet<number>,
): Promise<Signale[]> {
  const premiere = await o.lirePage(`/t${SUJET_SIGNALEMENT}-`);
  const pages = [...premiere.matchAll(new RegExp(`/t${SUJET_SIGNALEMENT}p(\\d+)-`, "g"))]
    .map((m) => Number(m[1]));
  const fin = pages.length === 0 ? 0 : Math.max(...pages);
  const pas = pages.filter((p) => p > 0).sort((a, b) => a - b)[0] ?? 0;
  const aLire = fin === 0 ? [premiere] : await Promise.all(
    [...new Set([Math.max(0, fin - pas), fin])].map((d) =>
      d === 0 ? Promise.resolve(premiere) : o.lirePage(`/t${SUJET_SIGNALEMENT}p${d}-`)
    ),
  );
  const parCompte = new Map<number, Signale>();
  for (const html of aLire) {
    for (const m of lireLesMessages(html, SUJET_SIGNALEMENT)) {
      const valeurs = valeursDuSignalement(m.corps);
      if (valeurs.presentation === undefined && valeurs.prenom === undefined) continue;
      if (valides.has(m.auteurId)) continue;
      const nom = [valeurs.prenom ?? "", valeurs.famille ?? ""].join(" ").trim() ||
        m.auteurPseudo;
      parCompte.set(m.auteurId, { forumUserId: m.auteurId, nom, valeurs });
    }
  }
  return [...parCompte.values()].reverse();
}

/** La fiche et son auteur, lus dans le premier message du sujet. */
async function laPresentation(
  o: OutilsDuCoin,
  chemin: string,
): Promise<{ forumUserId: number; corps: string } | null> {
  const id = Number(/\/t(\d+)/.exec(chemin)?.[1] ?? "");
  if (!(id > 0)) return null;
  const premier = lireLesMessages(await o.lirePage(chemin), id)[0];
  return premier === undefined ? null : { forumUserId: premier.auteurId, corps: premier.corps };
}

export function poserValiderEtLier(hote: HTMLElement, o: OutilsDuCoin): () => void {
  const { doc } = o;
  let pose = false;
  let logements: Logements = { types: [], demandes: "" };
  let villes: readonly string[] = [];

  const liste = elt(doc, "section", "wm-cds-valider__liste");
  liste.setAttribute("aria-label", "Les présentations signalées");
  const fiche = elt(doc, "section", "wm-cds-valider__fiche");
  fiche.setAttribute("aria-label", "La fiche à valider");

  function ouvrirLeFormulaire(depart: Validation): void {
    const v: { -readonly [K in keyof Validation]: Validation[K] } = { ...depart };
    let trouves: CompteTrouve[] = [];
    let introuvables: string[] = [];
    let adresses = 0;
    let occupants: string[] = [];
    let viventEnsemble = false;
    let direLaJoueuse = v.direLaJoueuse && v.pseudoDeLaJoueuse !== "";
    const courriel = entree(doc, "", "email");
    courriel.autocomplete = "off";
    courriel.placeholder = "celle du panneau d'administration du forum";

    fiche.replaceChildren();
    const tete = elt(doc, "div", "wm-cds-valider__tete");
    const titre = elt(doc, "div", "wm-cds-valider__titre");
    titre.append(
      elt(doc, "h3", "wm-cds__titre", `${v.pseudo || "[Pseudo]"} · u${v.forumUserId || "?"}`),
      elt(
        doc,
        "p",
        "wm-cds__note",
        "Rempli depuis son signalement et sa fiche. Corrige ce qui ne va pas.",
      ),
    );
    tete.append(titre);
    if (v.presentation !== "") tete.append(lien(doc, "Ouvrir la présentation", v.presentation));
    fiche.append(tete);

    // ── les champs ─────────────────────────────────────────────────
    const grille = elt(doc, "div", "wm-cds__grille");
    const texte = (k: keyof Validation, etiquette: string, aide = "", type = "text") => {
      const i = entree(doc, String(v[k] ?? ""), type);
      i.addEventListener("input", () => {
        (v as Record<string, unknown>)[k] = k === "forumUserId" ? Number(i.value) : i.value;
        juger();
      });
      grille.append(champ(doc, etiquette, i, aide));
      return i;
    };
    texte("forumUserId", "Numéro du compte", "le u de /u12", "number");
    //  UN NOM GARDÉ PAR LE STAFF SE DIT ICI AUSSI (0204), sans bloquer :
    //  la personne attendue s'est peut-être présentée sous un autre pseudo.
    const nomGarde = elt(doc, "div", "wm-cds__alerte");
    nomGarde.setAttribute("data-wm-nom-garde", "");
    nomGarde.setAttribute("role", "status");
    nomGarde.hidden = true;
    let gardes: readonly NomGarde[] = [];
    const direLeNom = (): void => {
      const dit = verdictDuNom(v.pseudo, [v.pseudoDeLaJoueuse], gardes);
      nomGarde.hidden = dit === null;
      nomGarde.textContent = dit === null
        ? ""
        : `${
          dit.mot.replace(" Si c'est toi, tu peux continuer.", "")
        } Vérifie que c'est bien elle ou lui.`;
    };
    texte("pseudo", "Pseudo").addEventListener("input", direLeNom);
    void o.appeler("noms_reserves_du_staff", {}).then((x) => {
      gardes = nomsGardesDepuis(x);
      direLeNom();
    }, () => {});
    const groupe = menu(
      doc,
      [
        ["", "— à choisir —"],
        ...GROUPES.map((g) => [g, g[0].toUpperCase() + g.slice(1)] as const),
      ],
      v.groupe,
    );
    groupe.addEventListener("change", () => {
      v.groupe = groupe.value as Validation["groupe"];
      juger();
    });
    grille.append(champ(doc, "Groupe", groupe));
    texte("naissance", "Âge");
    const espece = entree(doc, v.especeDuStarter || (v.starter > 0 ? `n° ${v.starter}` : ""));
    espece.placeholder = "Un nom ou un numéro : Pikachu, 25";
    espece.autocomplete = "off";
    const noms = elt(doc, "datalist");
    numero += 1;
    noms.id = `wm-cds-especes-${numero}`;
    espece.setAttribute("list", noms.id);
    const leStarter = champ(doc, "Pokémon de départ", espece);
    leStarter.classList.add("wm-cds__starter");
    const donne = elt(doc, "span", "wm-cds__note");
    donne.setAttribute("aria-live", "polite");
    leStarter.append(donne, noms);
    const talent = elt(doc, "select", "inputbox wm-cds__entree");
    talent.addEventListener("change", () => (v.talentId = Number(talent.value)));
    const leTalent = champ(doc, "Son talent", talent);
    grille.append(leStarter, leTalent);
    let catalogue: ReadonlyMap<number, string> | null = null;
    let talents: unknown = null;
    const direLeStarter = () => {
      const nom = catalogue?.get(v.starter) ?? v.especeDuStarter;
      donne.className = "wm-cds__note";
      if (v.starter > 0) {
        donne.textContent = `✓ ${nom} (n° ${v.starter}) sera donné.`;
      } else if (espece.value.trim() === "") {
        donne.textContent = "Vide : aucun Pokémon ne sera donné.";
      } else if (catalogue === null) {
        donne.textContent = "On cherche dans le catalogue…";
      } else {
        donne.className = "wm-cds__note wm-cds__note--mal";
        donne.textContent = "Nom pas reconnu : choisis-le dans la liste.";
      }
    };
    const peindreLeTalent = () => {
      const l = v.starter > 0 ? talentsDe(talents, v.starter) : [];
      leTalent.hidden = l.length === 0;
      if (l.length === 0) return;
      const ecrit = v.talentEcrit.trim().toLowerCase();
      const choisi = l.find((t) => t.id === v.talentId) ??
        l.find((t) => t.nom.toLowerCase() === ecrit) ?? l[0];
      v.talentId = choisi.id;
      talent.replaceChildren(...l.map((t) => {
        const x = elt(doc, "option", "", t.cache ? `${t.nom} (caché)` : t.nom);
        x.value = String(t.id);
        x.selected = t.id === choisi.id;
        return x;
      }));
    };
    const changerDeStarter = (id: number) => {
      //  LE TALENT EST CELUI D'UNE ESPÈCE : il part avec elle.
      if (id !== v.starter) v.talentId = 0;
      v.starter = id;
      v.especeDuStarter = id > 0 ? catalogue?.get(id) ?? espece.value : espece.value;
      peindreLeTalent();
      direLeStarter();
      juger();
    };
    espece.addEventListener("input", () => {
      changerDeStarter(catalogue === null ? 0 : especeTapee(espece.value, catalogue) ?? 0);
    });
    peindreLeTalent();
    direLeStarter();
    void Promise.all([o.fichier("especes.json"), o.fichier("talents.json")]).then(([e, t]) => {
      catalogue = especesDepuis(e);
      talents = t;
      noms.replaceChildren(
        ...[...catalogue.values()].sort((a, b) => a.localeCompare(b, "fr")).map((n) => {
          const x = elt(doc, "option");
          x.value = n;
          return x;
        }),
      );
      //  TAPÉ À LA MAIN par la personne : on le reconnaît et on l'écrit
      //  comme le catalogue. Choisi dans le menu, son numéro suffit.
      const id = v.starter > 0 ? v.starter : especeEcrite(espece.value, catalogue) ?? 0;
      if (id > 0) espece.value = catalogue.get(id) ?? espece.value;
      changerDeStarter(id);
    });
    texte("niveau", "Son niveau", "selon l'âge et le passé", "number");
    texte("faceclaim", "Faceclaim");
    texte("metier", "Métier");
    texte("lieuDuMetier", "Où il l'exerce");
    texte("villeDuMetier", "Ville du métier");
    texte("origine", "Région d'origine");
    texte("statut", "Statut marital");
    texte("surnom", "Surnom du Pokémon");
    fiche.append(nomGarde, grille);

    // ── le logement ─────────────────────────────────────────────────
    const logement = elt(doc, "div", "wm-cds__bloc");
    fiche.append(logement);
    let attente: ReturnType<typeof setTimeout> | null = null;
    const relireLaPorte = () => {
      if (attente !== null) clearTimeout(attente);
      attente = setTimeout(async () => {
        if (v.lieuDeVie === "" || !(Number(v.numeroDeLogement) > 0)) {
          occupants = [];
          peindreLeLogement();
          return;
        }
        try {
          const r = await o.appeler("staff_avant_validation", {
            forumUserId: v.forumUserId,
            ville: v.lieuDeVie,
            numero: Number(v.numeroDeLogement),
            ...(immeubleDe(logements, v.typeDeLogement) !== null && Number(v.appartement) > 0
              ? { appartement: Number(v.appartement) }
              : {}),
          }) as { occupants?: unknown };
          occupants = Array.isArray(r?.occupants) ? r.occupants.map(String) : [];
        } catch {
          occupants = [];
        }
        peindreLeLogement();
      }, 350);
    };
    function peindreLeLogement(): void {
      logement.replaceChildren(elt(doc, "p", "wm-cds__sous-titre", "Son logement"));
      const ligne = elt(doc, "div", "wm-cds__rang");
      const ville = menu(
        doc,
        [["", "— à choisir —"], ...villes.map((x) => [x, x] as const)],
        v.lieuDeVie,
      );
      ville.addEventListener("change", () => {
        v.lieuDeVie = ville.value;
        peindreLeLogement();
        relireLaPorte();
      });
      const permis = typesDeLaVille(logements, v.lieuDeVie);
      const type = menu(doc, [
        ["", "— à choisir —"],
        ...permis.map((t) => [t.nom, t.nom] as const),
      ], v.typeDeLogement);
      type.addEventListener("change", () => {
        v.typeDeLogement = type.value;
        if (immeubleDe(logements, v.typeDeLogement) === null) v.appartement = "";
        peindreLeLogement();
        relireLaPorte();
      });
      const im = immeubleDe(logements, v.typeDeLogement);
      const num = entree(doc, v.numeroDeLogement, "number");
      num.min = "1";
      num.max = "9999";
      num.addEventListener("input", () => {
        v.numeroDeLogement = num.value;
        relireLaPorte();
      });
      ligne.append(
        champ(doc, "Ville", ville),
        champ(doc, "Type", type),
        champ(doc, im === null ? "Numéro" : "N° de l'immeuble", num),
      );
      if (im !== null) {
        const porte = entree(doc, v.appartement, "number");
        porte.min = "1";
        porte.max = "9999";
        porte.addEventListener("input", () => {
          v.appartement = porte.value;
          relireLaPorte();
        });
        ligne.append(champ(doc, `${im.porte ?? "Appartement"} n°`, porte));
      }
      logement.append(ligne);
      if (occupants.length > 0) {
        const pris = elt(doc, "div", "wm-cds__alerte");
        pris.append(elt(
          doc,
          "span",
          "",
          `Déjà pris par ${occupants.join(", ")}.`,
        ));
        const c = elt(doc, "input");
        c.type = "checkbox";
        c.checked = viventEnsemble;
        c.addEventListener("change", () => {
          viventEnsemble = c.checked;
          juger();
        });
        const l = elt(doc, "label", "wm-cds__case");
        l.append(c, doc.createTextNode(" Ils vivent ensemble"));
        pris.append(l);
        logement.append(pris);
      }
      juger();
    }

    // ── les autres comptes ─────────────────────────────────────────
    const comptes = elt(doc, "div", "wm-cds__bloc wm-cds__bloc--bleu");
    fiche.append(comptes);
    const relireLesComptes = async () => {
      try {
        const r = await o.appeler("staff_avant_validation", {
          forumUserId: v.forumUserId,
          comptes: [...v.comptes],
        }) as { comptes?: unknown; adresses?: unknown };
        trouves = comptesDepuis(r?.comptes);
        adresses = Number(r?.adresses) || 0;
        const vus = new Set(
          trouves.flatMap((t) => [t.pseudo.toLowerCase(), String(t.forumUserId)]),
        );
        introuvables = v.comptes.filter((n) => !vus.has(n.toLowerCase()));
      } catch (e) {
        comptes.append(mot(doc, o.direLeRefus(e), true));
      }
      peindreLesComptes();
    };
    function peindreLesComptes(): void {
      comptes.replaceChildren(elt(doc, "p", "wm-cds__sous-titre", "Ses autres comptes"));
      const bulles = elt(doc, "div", "wm-cds__bulles");
      for (const t of trouves) {
        const b = elt(doc, "span", "wm-cds__bulle");
        if (t.avatar !== "") {
          const img = elt(doc, "img", "wm-cds__bulle-image");
          img.src = t.avatar;
          img.alt = "";
          img.loading = "lazy";
          b.append(img);
        }
        b.append(doc.createTextNode(`${t.pseudo} · u${t.forumUserId}`));
        const x = bouton(doc, "wm-cds__retirer", "×");
        x.setAttribute("aria-label", `Retirer ${t.pseudo}`);
        x.addEventListener("click", () => {
          v.comptes = v.comptes.filter((n) =>
            n.toLowerCase() !== t.pseudo.toLowerCase() && n !== String(t.forumUserId)
          );
          void relireLesComptes();
        });
        b.append(x);
        bulles.append(b);
      }
      for (const n of introuvables) {
        bulles.append(
          elt(doc, "span", "wm-cds__bulle wm-cds__bulle--absente", `${n} · introuvable`),
        );
      }
      const cherche = entree(doc, "", "search");
      cherche.placeholder = "+ Chercher un membre validé…";
      cherche.setAttribute("aria-label", "Ajouter un autre compte");
      const propositions = elt(doc, "div", "wm-cds__propositions");
      cherche.addEventListener("input", async () => {
        const q = cherche.value.trim();
        propositions.replaceChildren();
        if (q.length < 2) return;
        try {
          const r = comptesDepuis(await o.appeler("staff_membres_valides", { cherche: q }));
          if (cherche.value.trim() !== q) return;
          for (const t of r.filter((x) => x.forumUserId !== v.forumUserId)) {
            const b = bouton(doc, "wm-cds__proposition", `${t.pseudo} · u${t.forumUserId}`);
            b.addEventListener("click", () => {
              v.comptes = [...v.comptes, String(t.forumUserId)];
              void relireLesComptes();
            });
            propositions.append(b);
          }
        } catch { /* la recherche se tait */ }
      });
      bulles.append(cherche);
      comptes.append(bulles, propositions);
      comptes.append(mot(
        doc,
        "Lus dans « autres comptes » du signalement. Le nouveau compte rejoint le même carnet : " +
          "la joueuse retrouve tous ses personnages sans rien faire.",
      ));
      const dire = elt(doc, "div", "wm-cds__rang");
      const c = elt(doc, "input");
      c.type = "checkbox";
      c.checked = direLaJoueuse;
      c.addEventListener("change", () => (direLaJoueuse = c.checked));
      const l = elt(doc, "label", "wm-cds__case");
      l.append(c, doc.createTextNode(" Le dire sur sa fiche"));
      const joue = entree(doc, v.pseudoDeLaJoueuse);
      joue.addEventListener("input", () => (v.pseudoDeLaJoueuse = joue.value));
      dire.append(l, champ(doc, "Joué par", joue));
      comptes.append(dire);
      peindreLAdresse();
    }

    // ── l'adresse e-mail ───────────────────────────────────────────
    const adresse = elt(doc, "div", "wm-cds__bloc wm-cds__bloc--terre");
    fiche.append(adresse);
    function peindreLAdresse(): void {
      adresse.replaceChildren();
      const avec = trouves.filter((t) => t.aUneAdresse).length;
      if (adresses > 1) {
        adresse.append(
          elt(doc, "p", "wm-cds__sous-titre", "Son adresse e-mail"),
          mot(doc, refusDeValidation("ADRESSES_DIFFERENTES"), true),
        );
      } else if (avec > 0) {
        const r = elt(doc, "div", "wm-cds__rang");
        r.append(
          elt(
            doc,
            "p",
            "wm-cds__sous-titre",
            "Son adresse e-mail : reprise de ses autres comptes",
          ),
          elt(doc, "span", "wm-cds__pastille wm-cds__pastille--bon", "✓ reprise"),
        );
        adresse.append(r, mot(doc, "Rien à taper. Elle ne s'affiche jamais."));
      } else {
        adresse.append(champ(doc, "Son adresse e-mail, pour ouvrir le carnet", courriel));
        adresse.append(mot(
          doc,
          "Le forum ne la donne qu'aux administrateurs : c'est la seule case à remplir soi-même. " +
            "Elle ne s'affiche nulle part ensuite.",
        ));
      }
      juger();
    }

    // ── son rôle (0201) ────────────────────────────────────────────
    //
    //  « Dans valider et lier aussi tu permets le fait de donner un
    //  rôle ? » — 29 décembre. Facultatif : un champion, une célébrité,
    //  un pré-lien, une place du Groupe Ombre. Il est posé « joué »,
    //  au nom du personnage, une fois la validation passée.
    const blocDuRole = elt(doc, "div", "wm-cds__bloc");
    fiche.append(blocDuRole);
    const role = menu(doc, [["", "Aucun rôle"]], "");
    blocDuRole.append(
      champ(doc, "Son rôle", role, "facultatif"),
      mot(doc, "Il apparaît « Joué » dans le bottin des rôles dès la validation."),
    );
    void (async () => {
      try {
        const places = rolesDepuis(await o.appeler("les_roles", {})).filter((r) => !r.pnj);
        for (const r of places) {
          const opt = elt(
            doc,
            "option",
            "",
            [r.groupe, r.titre].filter((x) => x !== "").join(" · "),
          );
          opt.value = r.cle;
          if (!r.plusieurs && r.tenus.some((t) => t.etat === "joue")) {
            opt.textContent += " (déjà jouée)";
          }
          role.append(opt);
        }
      } catch { /* sans les rôles, on valide quand même */ }
    })();

    // ── valider ────────────────────────────────────────────────────
    const pied = elt(doc, "div", "wm-cds__pied");
    const manque = elt(doc, "p", "wm-cds__note");
    const valider = bouton(doc, "button1 wm-cds__principal", "Valider");
    pied.append(manque, valider);
    const resultat = elt(doc, "div", "wm-cds__resultat");
    resultat.hidden = true;
    fiche.append(pied, resultat);

    function juger(): void {
      const m = [...ceQuiManqueAValider(v)];
      if (occupants.length > 0 && !viventEnsemble) m.push("une adresse libre");
      if (adresses > 1) m.push("des comptes à la même adresse");
      valider.disabled = m.length > 0;
      manque.textContent = m.length > 0
        ? `Il manque ${m.join(", ")}.`
        : v.starter > 0
        ? "La validation donne le Pokémon de départ, 10 Poké Balls, 10 Potions et 1 000 ₽, et réserve le faceclaim."
        : "Sans Pokémon de départ, la validation ne donne RIEN : ni Poké Balls, ni Potions, ni argent.";
    }

    valider.addEventListener("click", async () => {
      valider.disabled = true;
      resultat.hidden = true;
      try {
        const r = await o.appeler(
          "valider_depuis_le_staff",
          appelDeValidation(v, {
            courriel: courriel.value,
            autresComptes: trouves.map((t) => t.forumUserId),
            viventEnsemble,
            direLaJoueuse,
          }),
        ) as Record<string, unknown>;
        peindreLeResultat(r);
        if (role.value !== "") {
          try {
            await o.appeler("role_tenir", {
              cle: role.value,
              etat: "joue",
              qui: v.pseudo,
              compte: v.forumUserId,
            });
            resultat.prepend(
              mot(doc, `Son rôle est posé : ${role.selectedOptions[0]?.textContent ?? ""}.`),
            );
          } catch (e) {
            resultat.prepend(
              mot(
                doc,
                `Validé, mais le rôle n'est pas posé : ${refusDesRoles(o.direLeRefus(e))}`,
                true,
              ),
            );
          }
        }
        //  On peut revalider : « Choisis son Pokémon et valide encore. »
        juger();
        void chargerLaListe();
      } catch (e) {
        const code = o.direLeRefus(e);
        resultat.replaceChildren(mot(doc, refusDeValidation(code), true));
        resultat.hidden = false;
        juger();
      }
    });

    function peindreLeResultat(r: Record<string, unknown>): void {
      resultat.replaceChildren(
        elt(
          doc,
          "p",
          "wm-cds__sous-titre",
          "Validé·e. Il reste deux gestes, à faire toi-même :",
        ),
      );
      const donne = ceQuiAEteDonne(r);
      resultat.append(mot(doc, donne.dit, !donne.recu));
      const cle = typeof r.cle === "string" ? r.cle : "";
      const un = elt(doc, "div", "wm-cds__rang");
      un.append(
        elt(
          doc,
          "span",
          "wm-cds__geste",
          "1. La clé de liaison, dans le champ « clé de liaison » de son profil",
        ),
      );
      if (cle !== "") {
        un.append(elt(doc, "code", "wm-cds__cle", `${cle.slice(0, 4)}…${cle.slice(-4)}`));
        const b = bouton(doc, "button2", "Copier la clé");
        b.addEventListener("click", () => void copier(b, cle));
        un.append(b);
      }
      un.append(lien(doc, "Ouvrir son profil", `/u${v.forumUserId}`));
      const deux = elt(doc, "div", "wm-cds__rang");
      deux.append(
        elt(doc, "span", "wm-cds__geste", "2. Le message de validation, dans sa présentation"),
      );
      const b2 = bouton(doc, "button2", "Copier le message");
      //  LA CARTE DE BIENVENUE, À LA COULEUR DE SON GROUPE, et le mot du
      //  staff dedans. Le HTML vient de `messageDeBienvenue`, qui échappe
      //  le nom et le mot : c'est lui, et rien d'autre, qu'on affiche.
      const mots = doc.createElement("textarea");
      mots.className = "wm-cds__entree wm-cds__texte";
      mots.setAttribute("data-wm-mot-du-staff", "");
      mots.setAttribute("aria-label", "Un mot du staff, dans son encart");
      mots.placeholder =
        "Un mot rien que pour lui ou elle. Laisse vide pour ne pas mettre l'encart.";
      const accueil = () => ({
        groupe: v.groupe,
        nom: v.pseudo,
        mot: mots.value,
        avecPokemon: donne.recu,
      });
      const apercu = elt(doc, "div", "wm-cds__apercu");
      apercu.setAttribute("data-wm-apercu-du-message", "");
      const montrer = () => {
        const a = accueil();
        apercu.innerHTML = a.groupe === ""
          ? ""
          : messageDeBienvenue({ ...a, groupe: a.groupe });
      };
      mots.addEventListener("input", montrer);
      montrer();
      //  LES SMILEYS (29 décembre) : un clic les pose là où est le
      //  curseur, et l'aperçu suit comme s'ils avaient été tapés.
      const smileys = elt(doc, "div", "wm-cds__smileys");
      smileys.setAttribute("role", "toolbar");
      smileys.setAttribute("aria-label", "Ajouter un smiley au mot du staff");
      for (const s of SMILEYS) {
        const b = bouton(doc, "wm-cds__smiley", s);
        b.setAttribute("aria-label", `Ajouter ${s}`);
        //  LE CURSEUR NE PART PAS : sans ça, le clic vide la sélection
        //  de la zone de texte avant qu'on la lise.
        b.addEventListener("mousedown", (ev) => ev.preventDefault());
        b.addEventListener("click", () => {
          const r = insererAuCurseur(
            mots.value,
            mots.selectionStart ?? mots.value.length,
            mots.selectionEnd ?? mots.value.length,
            s,
          );
          mots.value = r.texte;
          mots.focus();
          mots.setSelectionRange(r.curseur, r.curseur);
          mots.dispatchEvent(new Event("input", { bubbles: true }));
        });
        smileys.append(b);
      }
      b2.addEventListener("click", () => {
        const a = accueil();
        void copier(
          b2,
          a.groupe === ""
            ? messageDeValidation(a.mot)
            : messageAPoster({ ...a, groupe: a.groupe }),
        );
      });
      deux.append(b2);
      const t = /\/t(\d+)/.exec(v.presentation)?.[1];
      if (t !== undefined) deux.append(lien(doc, "Ouvrir le sujet", `/post?t=${t}&mode=reply`));
      resultat.append(un, deux, mots, smileys, apercu);
      if (r.peutSeLier === false) {
        resultat.append(
          mot(
            doc,
            "Pas d'adresse e-mail : son carnet ne s'ouvrira qu'une fois l'adresse posée.",
            true,
          ),
        );
      }
      resultat.hidden = false;
    }

    peindreLeLogement();
    peindreLesComptes();
    relireLaPorte();
    void relireLesComptes();
  }

  async function remplirDepuis(s: Signale | null, chemin: string): Promise<void> {
    fiche.replaceChildren(mot(doc, "on lit la présentation…"));
    try {
      const p = chemin === "" ? null : await laPresentation(o, chemin);
      const f = p !== null && ressembleAUneFiche(p.corps) ? lireUneFiche(p.corps) : null;
      const id = s?.forumUserId ?? p?.forumUserId ?? 0;
      ouvrirLeFormulaire(
        validationDepuis(
          id,
          { ...(s?.valeurs ?? {}), presentation: chemin },
          f,
          villes,
          starterEcrit(p?.corps ?? ""),
        ),
      );
    } catch (e) {
      fiche.replaceChildren(
        mot(doc, `La présentation n'a pas pu être lue : ${o.direLeRefus(e)}`, true),
      );
    }
  }

  async function chargerLaListe(): Promise<void> {
    liste.replaceChildren(
      elt(doc, "h3", "wm-cds__titre", "Présentations signalées"),
      mot(
        doc,
        "Les messages de « Signaler ma présentation comme terminée » des comptes pas encore validés.",
      ),
    );
    const zone = elt(doc, "div", "wm-cds-valider__signales");
    zone.append(mot(doc, "on regarde…"));
    liste.append(zone);
    const coller = elt(doc, "div", "wm-cds__bloc");
    const adresse = entree(doc, "", "url");
    adresse.placeholder = "/t123-…";
    const lire = bouton(doc, "button2", "Lire");
    lire.addEventListener("click", () => {
      const c = cheminDuSujet(adresse.value);
      if (c !== null) void remplirDepuis(null, c);
    });
    const r = elt(doc, "div", "wm-cds__rang");
    r.append(champ(doc, "Ou colle l'adresse d'une présentation", adresse), lire);
    const vide = bouton(doc, "wm-cds__creux", "Ou remplis tout à la main");
    vide.addEventListener("click", () => ouvrirLeFormulaire(VALIDATION_VIDE));
    coller.append(r, vide);
    liste.append(coller);
    try {
      const rep = await o.appeler("repertoire", {});
      const valides = new Set(
        (Array.isArray(rep) ? rep : []).map((x) =>
          Number((x as { forumUserId?: unknown }).forumUserId)
        ),
      );
      const signales = await lesSignalements(o, valides);
      zone.replaceChildren();
      if (signales.length === 0) zone.append(mot(doc, "Aucune présentation n'attend."));
      for (const s of signales) {
        const b = bouton(doc, "wm-cds__signale", "");
        b.append(
          elt(doc, "strong", "", s.nom),
          elt(doc, "span", "wm-cds__note", `u${s.forumUserId}`),
        );
        b.addEventListener("click", () => {
          for (const x of zone.querySelectorAll("[aria-pressed]")) {
            x.setAttribute("aria-pressed", "false");
          }
          b.setAttribute("aria-pressed", "true");
          void remplirDepuis(s, s.valeurs.presentation ?? "");
        });
        zone.append(b);
      }
    } catch (e) {
      zone.replaceChildren(mot(doc, o.direLeRefus(e), true));
    }
  }

  return () => {
    if (pose) return;
    pose = true;
    const corps = elt(doc, "div", "wm-cds-valider");
    corps.append(liste, fiche);
    hote.replaceChildren(corps);
    fiche.append(mot(doc, "Choisis une présentation, ou colle son adresse."));
    void (async () => {
      const [l, lieux] = await Promise.all([
        o.fichier("logements.json"),
        o.fichier("lieux.json"),
      ]);
      logements = logementsDepuis(l);
      villes = villesHabitables(villesDepuis(lieux), logements);
      await chargerLaListe();
    })();
  };
}

// ── 2 · LES MISSIONS ────────────────────────────────────────────────

type Compte = {
  readonly forumUserId: number;
  readonly pseudo: string;
  readonly finies: number;
  readonly enCours: number;
};

function lesComptes(brut: unknown): Compte[] {
  const l = typeof brut === "object" && brut !== null
    ? (brut as { comptes?: unknown }).comptes
    : null;
  if (!Array.isArray(l)) return [];
  return l.flatMap((c): Compte[] => {
    if (typeof c !== "object" || c === null) return [];
    const x = c as Record<string, unknown>;
    const id = Number(x.forumUserId);
    return id > 0 && typeof x.pseudo === "string"
      ? [{
        forumUserId: id,
        pseudo: x.pseudo,
        finies: Number(x.finies) || 0,
        enCours: Number(x.enCours) || 0,
      }]
      : [];
  });
}

export function poserLesMissions(hote: HTMLElement, o: OutilsDuCoin): () => void {
  const { doc } = o;
  let missions: Mission[] = [];
  let comptes: Compte[] = [];
  let pnj: readonly (readonly [string, string])[] = [];
  const tours = new Map<number, number | null>();
  let enEdition: Mission | null = null;

  const chiffres = elt(doc, "div", "wm-cds__chiffres");
  const suivi = elt(doc, "section", "wm-cds__bloc");
  const preparer = elt(doc, "section", "wm-cds__bloc wm-cds__bloc--terre");
  const combien = elt(doc, "section", "wm-cds__bloc");

  function chiffre(n: number, dit: string, souci = false): HTMLElement {
    const c = elt(
      doc,
      "div",
      souci && n > 0 ? "wm-cds__chiffre wm-cds__chiffre--souci" : "wm-cds__chiffre",
    );
    c.append(
      elt(doc, "span", "wm-cds__chiffre-dit", dit),
      elt(doc, "strong", "wm-cds__chiffre-n", String(n)),
    );
    return c;
  }

  function peindre(): void {
    const postees = missions.filter((m) => m.etat === "postee");
    const aNous = postees.filter((m) =>
      tourDeLaMission(m, tours.get(m.id) ?? null) === "a-nous"
    );
    const mois = new Date().toISOString().slice(0, 7);
    chiffres.replaceChildren(
      chiffre(postees.length, "En mission"),
      chiffre(aNous.length, "À nous de répondre", true),
      chiffre(missions.filter((m) => m.etat === "brouillon").length, "En brouillon"),
      chiffre(
        missions.filter((m) => m.etat === "finie" && (m.finieLe ?? "").startsWith(mois)).length,
        "Finies ce mois-ci",
      ),
    );

    suivi.replaceChildren(
      elt(doc, "h3", "wm-cds__titre", "Le suivi, ce qui attend le staff en premier"),
      mot(doc, "Les sujets ont [Mission] dans leur titre, dans toutes les zones de RP."),
    );
    const ordre = (m: Mission) => {
      const t = tourDeLaMission(m, tours.get(m.id) ?? null);
      return m.etat === "finie" ? 4 : t === "a-nous" ? 0 : m.etat === "brouillon" ? 2 : 1;
    };
    const visibles = [...missions].filter((m) => m.etat !== "finie").sort((a, b) =>
      ordre(a) - ordre(b)
    );
    if (visibles.length === 0) suivi.append(mot(doc, "Aucune mission en cours."));
    for (const m of visibles) {
      const tour = tourDeLaMission(m, tours.get(m.id) ?? null);
      const ligne = elt(
        doc,
        "div",
        `wm-cds__ligne${tour === "a-nous" ? " wm-cds__ligne--souci" : ""}`,
      );
      const quoi = elt(doc, "div", "wm-cds__ligne-quoi");
      quoi.append(
        elt(doc, "strong", "", `${m.titre} · ${m.pseudo || `u${m.pour}`}`),
        elt(
          doc,
          "span",
          "wm-cds__note",
          [m.pnj === "" ? "" : `PNJ : ${m.pnj}`, m.zone].filter((x) => x !== "").join(" · "),
        ),
      );
      ligne.append(quoi);
      const etat = m.etat === "brouillon"
        ? ["Brouillon", ""]
        : tour === "a-nous"
        ? ["À nous", "souci"]
        : tour === "a-elle"
        ? [`À ${m.pseudo.split(" ")[0] || "elle"}`, "bleu"]
        : ["Postée", ""];
      ligne.append(
        elt(
          doc,
          "span",
          `wm-cds__pastille${etat[1] === "" ? "" : ` wm-cds__pastille--${etat[1]}`}`,
          etat[0],
        ),
      );
      if (m.sujet !== "") ligne.append(lien(doc, "Ouvrir le sujet", m.sujet));
      const modifier = bouton(doc, "wm-cds__creux", "Modifier");
      modifier.addEventListener("click", () => {
        enEdition = m;
        peindreLeFormulaire();
        preparer.scrollIntoView({ block: "start", behavior: "smooth" });
      });
      ligne.append(modifier);
      if (m.etat === "postee") {
        const finie = bouton(doc, "button2", "Confirmer finie");
        finie.addEventListener("click", async () => {
          finie.disabled = true;
          try {
            await o.appeler("mission_finie", { id: m.id, finie: true });
            await charger();
          } catch (e) {
            finie.disabled = false;
            ligne.append(mot(doc, o.direLeRefus(e), true));
          }
        });
        ligne.append(finie);
      }
      suivi.append(ligne);
    }

    combien.replaceChildren(elt(doc, "h3", "wm-cds__titre", "Qui en a fait combien"));
    const rangs = [...comptes].sort((a, b) =>
      b.finies - a.finies || a.pseudo.localeCompare(b.pseudo)
    );
    for (const c of rangs) {
      const r = elt(doc, "div", "wm-cds__compte");
      r.append(
        elt(doc, "span", "", c.pseudo),
        elt(doc, "span", "wm-cds__note", c.enCours > 0 ? `${c.enCours} en cours` : ""),
        elt(doc, "strong", "", c.finies > 1 ? `${c.finies} finies` : `${c.finies} finie`),
      );
      combien.append(r);
    }
    combien.append(mot(doc, "Une mission confirmée finie compte ici."));
  }

  function peindreLeFormulaire(): void {
    const m = enEdition;
    preparer.replaceChildren(
      elt(
        doc,
        "h3",
        "wm-cds__titre",
        m === null ? "Préparer une mission" : `Modifier : ${m.titre}`,
      ),
    );
    const pour = menu(doc, [
      ["", "— le joueur —"],
      ...comptes.map((c) => [String(c.forumUserId), c.pseudo] as const),
    ], m === null ? "" : String(m.pour));
    const qui = menu(doc, [["", "Aucun PNJ"], ...pnj], m?.pnj ?? "");
    const titre = entree(doc, m?.titre ?? "");
    titre.placeholder = "Le titre du sujet, sans [Mission]";
    const texte = elt(doc, "textarea", "inputbox wm-cds__entree wm-cds__texte");
    texte.value = m?.texte ?? "";
    texte.placeholder = "Ce que le PNJ dit pour lancer la mission";
    const zone = entree(doc, m?.zone ?? "");
    const objectif = entree(doc, m?.objectif ?? "");
    objectif.placeholder = "Un combat, un Pokémon…";
    const recompense = entree(doc, m?.recompense ?? "");
    const sujet = entree(doc, m?.sujet ?? "", "url");
    sujet.placeholder = "/t1234-mission-…";
    const r1 = elt(doc, "div", "wm-cds__rang");
    r1.append(champ(doc, "Pour", pour), champ(doc, "PNJ qui la poste", qui));
    const r2 = elt(doc, "div", "wm-cds__rang");
    r2.append(
      champ(doc, "Zone", zone),
      champ(doc, "Objectif", objectif),
      champ(doc, "Récompense", recompense, "vue du staff"),
    );
    preparer.append(r1, champ(doc, "Titre", titre), champ(doc, "Le texte du PNJ", texte), r2);

    const dit = elt(doc, "div", "wm-cds__dit");
    const lire = (): Record<string, unknown> => ({
      ...(m === null ? {} : { id: m.id }),
      pour: Number(pour.value) || null,
      pnj: qui.value,
      titre: titre.value,
      texte: texte.value,
      zone: zone.value,
      objectif: objectif.value,
      recompense: recompense.value,
      sujet: sujet.value,
    });
    const enregistrer = async (): Promise<number | null> => {
      dit.replaceChildren();
      if (!(Number(pour.value) > 0) || titre.value.trim() === "") {
        dit.append(mot(doc, "Il faut le joueur et le titre.", true));
        return null;
      }
      try {
        const r = await o.appeler("mission_enregistrer", lire()) as { id?: unknown };
        return Number(r?.id) || null;
      } catch (e) {
        dit.append(mot(doc, o.direLeRefus(e), true));
        return null;
      }
    };
    const garder = bouton(doc, "button2", m === null ? "Garder en brouillon" : "Enregistrer");
    garder.addEventListener("click", async () => {
      if (await enregistrer() !== null) {
        enEdition = null;
        await charger();
      }
    });
    const code = bouton(doc, "button1", "Copier le code à poster");
    code.addEventListener("click", async () => {
      const id = await enregistrer();
      if (id === null) return;
      const c = comptes.find((x) => x.forumUserId === Number(pour.value));
      const brouillon: Mission = {
        id,
        pour: Number(pour.value),
        pseudo: c?.pseudo ?? "",
        pnj: qui.value,
        titre: titre.value,
        texte: texte.value,
        zone: zone.value,
        objectif: objectif.value,
        recompense: recompense.value,
        sujet: "",
        etat: "brouillon",
      };
      await copier(code, codeDeMission(brouillon, id));
      dit.replaceChildren(
        mot(
          doc,
          `Titre du sujet : « ${
            titreDeMission(brouillon)
          } ». Poste-le dans la zone choisie, puis colle son adresse ci-dessous.`,
        ),
      );
      enEdition = { ...brouillon };
      await charger(false);
    });
    const boutons = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
    boutons.append(garder, code);
    if (m !== null) {
      const annuler = bouton(doc, "wm-cds__creux", "Annuler");
      annuler.addEventListener("click", () => {
        enEdition = null;
        peindreLeFormulaire();
      });
      boutons.prepend(annuler);
      if (m.etat === "brouillon") {
        const suppr = bouton(doc, "wm-cds__creux", "Supprimer le brouillon");
        suppr.addEventListener("click", async () => {
          try {
            await o.appeler("mission_supprimer", { id: m.id });
            enEdition = null;
            await charger();
          } catch (e) {
            dit.replaceChildren(mot(doc, o.direLeRefus(e), true));
          }
        });
        boutons.prepend(suppr);
      }
    }
    preparer.append(boutons, champ(doc, "L'adresse du sujet, une fois posté", sujet), dit);
    sujet.addEventListener("change", async () => {
      if (cheminDuSujet(sujet.value) === null) return;
      if (await enregistrer() !== null) {
        enEdition = null;
        await charger();
      }
    });
    preparer.append(
      mot(
        doc,
        "Le code se poste depuis le compte du maître du jeu, avec [Mission] dans le titre.",
      ),
    );
  }

  async function charger(formulaire = true): Promise<void> {
    try {
      const r = await o.appeler("missions_du_staff", {});
      missions = missionsDepuis(r);
      comptes = lesComptes(r);
    } catch (e) {
      suivi.replaceChildren(mot(doc, o.direLeRefus(e), true));
      return;
    }
    peindre();
    if (formulaire) peindreLeFormulaire();
    //  À QUI LE TOUR : le dernier message de chaque sujet, lu à part —
    //  le suivi s'affiche d'abord, et se range quand les pages arrivent.
    await Promise.all(
      missions.filter((m) => m.etat === "postee" && m.sujet !== "").map(async (m) => {
        try {
          tours.set(m.id, await o.dernierAuteur(m.sujet));
        } catch {
          tours.set(m.id, null);
        }
      }),
    );
    peindre();
  }

  let pose = false;
  return () => {
    if (pose) return;
    pose = true;
    const bas = elt(doc, "div", "wm-cds__deux");
    bas.append(preparer, combien);
    hote.replaceChildren(chiffres, suivi, bas);
    suivi.append(mot(doc, "on regarde…"));
    void (async () => {
      const brut = await o.fichier("pnj.json");
      const l = typeof brut === "object" && brut !== null
        ? (brut as { pnj?: unknown }).pnj
        : null;
      pnj = Array.isArray(l)
        ? l.flatMap((p) => {
          const x = p as { cle?: unknown; nom?: unknown };
          return typeof x.cle === "string" && typeof x.nom === "string"
            ? [[x.cle, x.nom] as const]
            : [];
        })
        : [];
      await charger();
    })();
  };
}

// ── 2 bis · LES RÔLES ET LES VISAGES RÉSERVÉS (0201) ────────────────
//
//  « Est-ce que à partir du coin du staff on peut faire une réservation
//  d'avatar ? » et le bottin des rôles — 29 décembre. Deux blocs : qui
//  tient chaque place, et les visages gardés pour quelqu'un, un membre
//  ou un pseudo, sept jours par défaut.

export function poserLesRoles(hote: HTMLElement, o: OutilsDuCoin): () => void {
  const { doc } = o;
  let roles: Role[] = [];
  let reserves: VisageReserve[] = [];
  let noms: NomGarde[] = [];
  let nomsPrets = false;
  let gens: PersonnageDuRepertoire[] = [];
  let inscrits: Awaited<ReturnType<OutilsDuCoin["membres"]>> = [];

  /*  ── « UNE RECHERCHE INTUITIVE » (29 décembre) ─────────────────────

      Sous le champ, les membres du forum, validés ou non, qui répondent
      à ce qu'on tape, sans accents ni majuscules, mot par mot. La liste
      s'ouvre dès qu'on entre dans le champ. Un clic, ou Entrée
      sur la proposition, pose le nom ET le compte : le bottin fera le
      lien vers le profil. On peut toujours écrire un pseudo à la main,
      pour quelqu'un qui n'a pas encore de compte. Flèche vers le bas
      pour descendre dans les propositions, Échap pour les fermer.  */
  function chercheurDeMembre(champ_: HTMLInputElement): {
    readonly propositions: HTMLElement;
    readonly compte: () => number | null;
  } {
    let choisi: { nom: string; compte: number } | null = null;
    const propositions = elt(doc, "div", "wm-cds__propositions wm-cds__propositions--liste");
    propositions.setAttribute("role", "listbox");
    propositions.setAttribute("aria-label", "Membres trouvés");
    //  LE CLIC GARDE LE CHAMP ACTIF : sinon la liste se fermerait avant
    //  que le clic n'arrive.
    propositions.addEventListener("mousedown", (ev) => ev.preventDefault());
    champ_.setAttribute("autocomplete", "off");
    const fermer = (): void => propositions.replaceChildren();
    const montrer = (): void => {
      fermer();
      for (const m of chercherUnMembre(champ_.value, avecLesInscrits(gens, inscrits))) {
        const b = bouton(doc, "wm-cds__proposition", "");
        const image = elt(doc, "span", "wm-cds__proposition-image");
        image.setAttribute("aria-hidden", "true");
        if (m.avatar !== "") {
          const img = elt(doc, "img");
          img.src = m.avatar;
          img.alt = "";
          img.addEventListener("error", () => img.remove());
          image.append(img);
        }
        b.append(image, elt(doc, "span", "wm-cds__proposition-nom", m.nom));
        if (m.aussi !== "") b.append(elt(doc, "span", "wm-cds__note", m.aussi));
        b.setAttribute("role", "option");
        b.addEventListener("click", () => {
          champ_.value = m.nom;
          choisi = { nom: m.nom, compte: m.forumUserId };
          champ_.focus();
          fermer();
        });
        b.addEventListener("keydown", (ev) => {
          const voisins = [...propositions.querySelectorAll<HTMLButtonElement>("button")];
          const i = voisins.indexOf(b);
          if (ev.key === "ArrowDown" || ev.key === "ArrowRight") {
            ev.preventDefault();
            voisins[Math.min(i + 1, voisins.length - 1)]?.focus();
          } else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") {
            ev.preventDefault();
            (i === 0 ? champ_ : voisins[i - 1]).focus();
          } else if (ev.key === "Escape") {
            champ_.focus();
            fermer();
          }
        });
        propositions.append(b);
      }
    };
    champ_.addEventListener("input", () => {
      choisi = null;
      montrer();
    });
    champ_.addEventListener("focus", () => {
      if (choisi === null) montrer();
    });
    const partir = (ev: FocusEvent): void => {
      const vers = ev.relatedTarget as Node | null;
      if (vers !== champ_ && !propositions.contains(vers)) fermer();
    };
    champ_.addEventListener("blur", partir);
    propositions.addEventListener("focusout", partir);
    champ_.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        propositions.querySelector<HTMLButtonElement>("button")?.focus();
      } else if (ev.key === "Escape") fermer();
    });
    //  LA LISTE FLOTTE sur un support sans hauteur : dans le flux, elle
    //  décalait « Réserver » en se fermant, et le clic tombait à côté.
    const support = elt(doc, "div", "wm-cds__support");
    support.append(propositions);
    return {
      propositions: support,
      //  LE COMPTE NE VAUT QUE POUR LE NOM CHOISI : un nom retouché
      //  après le clic redevient un pseudo écrit à la main.
      compte: () => choisi !== null && choisi.nom === champ_.value ? choisi.compte : null,
    };
  }
  const blocRoles = elt(doc, "section", "wm-cds__bloc");
  const blocVisages = elt(doc, "section", "wm-cds__bloc wm-cds__bloc--terre");
  const blocNoms = elt(doc, "section", "wm-cds__bloc wm-cds__bloc--bleu");
  const refus = (e: unknown): string => refusDesRoles(o.direLeRefus(e));

  /** Retirer en deux clics, sans boîte de dialogue qui figerait la page. */
  function retirer(texte: string, faire: () => Promise<void>): HTMLButtonElement {
    const b = bouton(doc, "wm-cds__creux", texte);
    let arme = false;
    b.addEventListener("click", async () => {
      if (!arme) {
        arme = true;
        b.textContent = "Confirmer";
        return;
      }
      b.disabled = true;
      await faire();
    });
    return b;
  }

  function peindreLesRoles(): void {
    blocRoles.replaceChildren(
      elt(doc, "h3", "wm-cds__titre", "Les rôles"),
      mot(
        doc,
        "Le bottin des rôles du répertoire les affiche tout de suite. Une place seule " +
          "garde une personne ; un pré-lien ou les sbires en prennent autant qu'il en vient.",
      ),
    );
    const donnables = roles.filter((r) => !r.pnj);
    const place = menu(
      doc,
      donnables.map((r) => [r.cle, [r.groupe, r.titre].filter((x) => x !== "").join(" · ")]),
      "",
    );
    const etat = menu(doc, [["joue", "Joué"], ["reserve", "Réservé"]], "joue");
    const qui = entree(doc);
    qui.placeholder = "Tape un nom, ou écris un pseudo";
    const cherche = chercheurDeMembre(qui);
    const dit = elt(doc, "div", "wm-cds__dit");
    const poser = bouton(doc, "button1", "Enregistrer");
    poser.addEventListener("click", async () => {
      dit.replaceChildren();
      if (qui.value.trim() === "") {
        dit.append(mot(doc, refusDesRoles("QUI"), true));
        return;
      }
      try {
        await o.appeler("role_tenir", {
          cle: place.value,
          etat: etat.value,
          qui: qui.value,
          ...(cherche.compte() === null ? {} : { compte: cherche.compte() }),
        });
        await charger();
      } catch (e) {
        dit.append(mot(doc, refus(e), true));
      }
    });
    const rang = elt(doc, "div", "wm-cds__rang");
    rang.append(champ(doc, "Place", place), champ(doc, "État", etat), champ(doc, "Qui", qui));
    const fin = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
    fin.append(poser);
    blocRoles.append(rang, cherche.propositions, fin, dit);

    const tenues = roles.flatMap((r) => r.tenus.map((t) => ({ r, t })));
    if (tenues.length === 0) {
      blocRoles.append(mot(doc, "Personne sur une place pour l'instant."));
    }
    for (const { r, t } of tenues) {
      const ligne = elt(doc, "div", "wm-cds__ligne");
      const quoi = elt(doc, "div", "wm-cds__ligne-quoi");
      quoi.append(
        elt(doc, "strong", "", [r.groupe, r.titre].filter((x) => x !== "").join(" · ")),
        elt(
          doc,
          "span",
          "wm-cds__note",
          `${t.etat === "joue" ? "Joué" : "Réservé"}${t.qui === "" ? "" : ` · ${t.qui}`}`,
        ),
      );
      ligne.append(
        quoi,
        retirer(r.plusieurs ? "Retirer" : "Libérer", async () => {
          try {
            await o.appeler("role_lacher", { id: t.id });
            await charger();
          } catch (e) {
            dit.replaceChildren(mot(doc, refus(e), true));
          }
        }),
      );
      blocRoles.append(ligne);
    }
  }

  function peindreLesVisages(): void {
    blocVisages.replaceChildren(
      elt(doc, "h3", "wm-cds__titre", "Réserver un avatar"),
      mot(
        doc,
        "Le visage passe « Réservé » dans le bottin, et la relève ne le laisse retenir " +
          "par aucune autre présentation tant que la réservation court.",
      ),
    );
    const visage = entree(doc);
    visage.placeholder = "Florence Pugh";
    const pour = entree(doc);
    pour.placeholder = "Tape un nom, ou écris un pseudo";
    const cherchePour = chercheurDeMembre(pour);
    const jours = entree(doc, "7", "number");
    jours.min = "1";
    jours.max = "365";
    const motif = entree(doc);
    motif.placeholder = "facultatif";
    const dit = elt(doc, "div", "wm-cds__dit");
    const reserver = bouton(doc, "button1", "Réserver");
    reserver.addEventListener("click", async () => {
      dit.replaceChildren();
      if (visage.value.trim() === "" || pour.value.trim() === "") {
        dit.append(
          mot(doc, refusDesRoles(visage.value.trim() === "" ? "VISAGE" : "POUR_QUI"), true),
        );
        return;
      }
      try {
        await o.appeler("visage_reserver", {
          faceclaim: visage.value,
          pour: pour.value,
          ...(cherchePour.compte() === null ? {} : { compte: cherchePour.compte() }),
          jours: Number(jours.value) || 7,
          motif: motif.value,
        });
        await charger();
      } catch (e) {
        dit.append(mot(doc, refus(e), true));
      }
    });
    const r1 = elt(doc, "div", "wm-cds__rang");
    r1.append(champ(doc, "Visage", visage), champ(doc, "Pour", pour));
    const r2 = elt(doc, "div", "wm-cds__rang");
    r2.append(champ(doc, "Jours", jours), champ(doc, "Motif", motif, "vu du staff"));
    const fin = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
    fin.append(reserver);
    blocVisages.append(r1, cherchePour.propositions, r2, fin, dit);

    if (reserves.length === 0) blocVisages.append(mot(doc, "Aucun visage réservé."));
    for (const v of reserves) {
      const ligne = elt(doc, "div", "wm-cds__ligne");
      const quoi = elt(doc, "div", "wm-cds__ligne-quoi");
      quoi.append(
        elt(doc, "strong", "", v.faceclaim),
        elt(
          doc,
          "span",
          "wm-cds__note",
          [`pour ${v.pour}`, finEnClair(v.jusquAu), v.motif].filter((x) => x !== "").join(
            " · ",
          ),
        ),
      );
      ligne.append(
        quoi,
        retirer("Lever", async () => {
          try {
            await o.appeler("visage_lever", { id: v.id });
            await charger();
          } catch (e) {
            dit.replaceChildren(mot(doc, refus(e), true));
          }
        }),
      );
      blocVisages.append(ligne);
    }
  }

  /*  « Permets-moi aussi de réserver un prénom ou un nom de famille »
      (30 décembre). Les deux champs partent ensemble : garder « Lune
      Dalziel » ne demande qu'un clic, et l'un des deux suffit.  */
  function peindreLesNoms(): void {
    blocNoms.replaceChildren(
      elt(doc, "h3", "wm-cds__titre", "Réserver un prénom ou un nom"),
      mot(
        doc,
        "Remplis l'un, l'autre, ou les deux. Le nom passe « Réservé » dans les bottins, " +
          "et la fiche de présentation prévient quelqu'un d'autre qui l'écrit.",
      ),
    );
    const prenom = entree(doc);
    prenom.placeholder = "Lune";
    const famille = entree(doc);
    famille.placeholder = "Dalziel";
    const pour = entree(doc);
    pour.placeholder = "Tape un nom, ou écris un pseudo";
    const cherche = chercheurDeMembre(pour);
    const jours = entree(doc, "7", "number");
    jours.min = "1";
    jours.max = "365";
    const motif = entree(doc);
    motif.placeholder = "facultatif";
    const dit = elt(doc, "div", "wm-cds__dit");
    const reserver = bouton(doc, "button1", "Réserver");
    reserver.addEventListener("click", async () => {
      dit.replaceChildren();
      const vide = prenom.value.trim() === "" && famille.value.trim() === "";
      if (vide || pour.value.trim() === "") {
        dit.append(mot(doc, refusDesRoles(vide ? "NOM_VIDE" : "POUR_QUI"), true));
        return;
      }
      reserver.disabled = true;
      try {
        await o.appeler("nom_reserver", {
          prenom: prenom.value,
          famille: famille.value,
          pour: pour.value,
          ...(cherche.compte() === null ? {} : { compte: cherche.compte() }),
          jours: Number(jours.value) || 7,
          motif: motif.value,
        });
        await charger();
      } catch (e) {
        reserver.disabled = false;
        dit.append(mot(doc, refus(e), true));
      }
    });
    const r1 = elt(doc, "div", "wm-cds__rang");
    r1.append(champ(doc, "Prénom", prenom), champ(doc, "Nom de famille", famille));
    const r2 = elt(doc, "div", "wm-cds__rang");
    r2.append(champ(doc, "Pour", pour));
    const r3 = elt(doc, "div", "wm-cds__rang");
    r3.append(champ(doc, "Jours", jours), champ(doc, "Motif", motif, "vu du staff"));
    const fin = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
    fin.append(reserver);
    blocNoms.append(r1, r2, cherche.propositions, r3, fin, dit);

    if (noms.length === 0) blocNoms.append(mot(doc, "Aucun nom réservé."));
    for (const n of noms) {
      const ligne = elt(doc, "div", "wm-cds__ligne");
      const quoi = elt(doc, "div", "wm-cds__ligne-quoi");
      quoi.append(
        //  LA SORTE DEVANT LE NOM : « Jade », puis « prénom · pour
        //  Xaden » en dessous, se lisait comme un prénom oublié.
        elt(
          doc,
          "strong",
          "",
          `${n.sorte === "prenom" ? "Prénom" : "Nom de famille"} : ${n.nom}`,
        ),
        elt(
          doc,
          "span",
          "wm-cds__note",
          [
            `réservé pour ${n.pour}`,
            finEnClair(n.jusquAu),
            n.motif,
          ].filter((x) => x !== "").join(" · "),
        ),
      );
      ligne.append(
        quoi,
        retirer("Lever", async () => {
          try {
            await o.appeler("nom_lever", { id: n.id });
            await charger();
          } catch (e) {
            dit.replaceChildren(mot(doc, refus(e), true));
          }
        }),
      );
      blocNoms.append(ligne);
    }
  }

  async function charger(): Promise<void> {
    try {
      const [r, v, g, n] = await Promise.all([
        o.appeler("les_roles", {}),
        o.appeler("visages_reserves_du_staff", {}),
        //  LES PERSONNAGES VALIDÉS, pour la recherche : sans eux, on
        //  écrit le nom à la main, comme avant.
        o.appeler("repertoire", {}).catch(() => []),
        //  TANT QUE LA 0204 N'EST PAS PASSÉE, `null` : le bloc le dit, et
        //  les rôles et les visages marchent comme avant.
        o.appeler("noms_reserves_du_staff", {}).catch(() => null),
      ]);
      nomsPrets = n !== null;
      noms = nomsGardesDepuis(n);
      roles = rolesDepuis(r);
      reserves = visagesReservesDepuis(v);
      gens = personnagesDepuis(g);
    } catch (e) {
      blocRoles.replaceChildren(mot(doc, refus(e), true));
      return;
    }
    peindreLesRoles();
    peindreLesVisages();
    if (nomsPrets) peindreLesNoms();
    else {
      blocNoms.replaceChildren(
        elt(doc, "h3", "wm-cds__titre", "Réserver un prénom ou un nom"),
        mot(doc, "Pas encore en place : la migration 0204 reste à passer.", true),
      );
    }
  }

  let pose = false;
  return () => {
    if (pose) return;
    pose = true;
    //  À PART : la liste des membres se lit page par page, et le reste de
    //  l'onglet n'a pas à l'attendre.
    o.membres().then((m) => {
      inscrits = m;
    }).catch(() => {/* on cherche parmi les validés */});
    const deux = elt(doc, "div", "wm-cds__deux");
    const reservations = elt(doc, "div", "wm-cds__pile");
    reservations.append(blocVisages, blocNoms);
    deux.append(blocRoles, reservations);
    hote.replaceChildren(deux);
    blocRoles.append(mot(doc, "on regarde…"));
    void charger();
  };
}

// ── 3 · LE CALENDRIER ───────────────────────────────────────────────

type Mois = { annee: number; mois: number };

function moisCourant(): Mois {
  const d = new Date();
  return { annee: d.getFullYear(), mois: d.getMonth() };
}

function decaler(m: Mois, n: number): Mois {
  const d = new Date(Date.UTC(m.annee, m.mois + n, 1));
  return { annee: d.getUTCFullYear(), mois: d.getUTCMonth() };
}

/** La grille d'un mois, commune au staff et aux membres. */
function grille(
  doc: Document,
  m: Mois,
  evenements: readonly Evenement[],
  surJour: ((iso: string) => void) | null,
  surEvent: (e: Evenement, a: HTMLElement) => void,
  aujourdhui: string,
): HTMLElement {
  const g = elt(doc, "div", "wm-calendrier");
  const tete = elt(doc, "div", "wm-calendrier__semaine wm-calendrier__noms");
  for (const j of ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]) {
    tete.append(elt(doc, "span", "wm-calendrier__nom", j));
  }
  g.append(tete);
  for (const semaine of grilleDuMois(m.annee, m.mois, evenements)) {
    const s = elt(doc, "div", "wm-calendrier__semaine");
    for (const c of semaine) {
      const jour = elt(
        doc,
        "div",
        `wm-calendrier__jour${c.duMois ? "" : " wm-calendrier__jour--autre"}${
          c.iso === aujourdhui ? " wm-calendrier__jour--auj" : ""
        }`,
      );
      const n = surJour === null
        ? elt(doc, "span", "wm-calendrier__date", String(c.jour))
        : bouton(doc, "wm-calendrier__date", String(c.jour));
      if (surJour !== null) {
        n.setAttribute("aria-label", `Ajouter un évent le ${c.jour}`);
        n.addEventListener("click", () => surJour(c.iso));
      }
      jour.append(n);
      for (const e of c.evenements) {
        const premier = e.du === c.iso || c.iso.endsWith("-01") && c.duMois ||
          semaine[0].iso === c.iso;
        const puce = surJour === null && e.sujet !== ""
          ? lien(doc, premier ? e.titre : "suite", e.sujet, "")
          : bouton(doc, "", premier ? e.titre : "suite");
        puce.className = `wm-calendrier__puce wm-calendrier__puce--${e.sorte}${
          e.visible ? "" : " wm-calendrier__puce--brouillon"
        }${premier ? "" : " wm-calendrier__puce--suite"}`;
        puce.title = `${NOMS_DES_SORTES[e.sorte]} · ${e.titre}, ${datesEnClair(e)}`;
        surEvent(e, puce);
        jour.append(puce);
      }
      s.append(jour);
    }
    g.append(s);
  }
  return g;
}

function legende(doc: Document, staff: boolean): HTMLElement {
  const l = elt(doc, "div", "wm-calendrier__legende");
  for (const s of ["event", "concours", "maj"] as const) {
    const x = elt(doc, "span", "wm-calendrier__cle");
    x.append(
      elt(doc, "span", `wm-calendrier__carre wm-calendrier__puce--${s}`),
      doc.createTextNode(NOMS_DES_SORTES[s]),
    );
    l.append(x);
  }
  if (staff) {
    const x = elt(doc, "span", "wm-calendrier__cle");
    x.append(
      elt(doc, "span", "wm-calendrier__carre wm-calendrier__puce--brouillon"),
      doc.createTextNode("Brouillon, visible du staff seul"),
    );
    l.append(x);
  }
  return l;
}

function bornes(m: Mois): { de: string; a: string } {
  const g = grilleDuMois(m.annee, m.mois, []);
  return { de: g[0][0].iso, a: g[g.length - 1][6].iso };
}

export function poserLeCalendrierDuStaff(hote: HTMLElement, o: OutilsDuCoin): () => void {
  const { doc } = o;
  let m = moisCourant();
  let evenements: Evenement[] = [];
  const barre = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
  const corps = elt(doc, "div", "wm-cds__deux wm-cds__deux--large");
  const gauche = elt(doc, "div", "wm-cds__bloc");
  const droite = elt(doc, "div", "wm-cds__bloc");
  corps.append(gauche, droite);

  function editer(e: Partial<Evenement>): void {
    droite.replaceChildren(
      elt(
        doc,
        "h3",
        "wm-cds__titre",
        e.id
          ? `${e.titre} · ${datesEnClair({ du: e.du ?? "", au: e.au ?? e.du ?? "" })}`
          : "Un nouvel évent",
      ),
    );
    const titre = entree(doc, e.titre ?? "");
    const du = entree(doc, e.du ?? "", "date");
    const au = entree(doc, e.au ?? e.du ?? "", "date");
    const sorte = menu(
      doc,
      (["event", "concours", "maj"] as const).map((s) => [s, NOMS_DES_SORTES[s]] as const),
      e.sorte ?? "event",
    );
    const description = elt(doc, "textarea", "inputbox wm-cds__entree wm-cds__texte");
    description.value = e.description ?? "";
    description.placeholder = "Ce qu'il faut savoir";
    const sujet = entree(doc, e.sujet ?? "", "url");
    sujet.placeholder = "/t1234-…";
    const visible = elt(doc, "input");
    visible.type = "checkbox";
    visible.checked = e.visible ?? true;
    const vis = elt(doc, "label", "wm-cds__case");
    vis.append(visible, doc.createTextNode(" Visible des joueurs"));
    const dates = elt(doc, "div", "wm-cds__rang");
    dates.append(champ(doc, "Du", du), champ(doc, "Au", au));
    droite.append(
      champ(doc, "Titre", titre),
      dates,
      champ(doc, "Sorte", sorte),
      champ(doc, "Description", description),
      champ(
        doc,
        "Le sujet de l'évent",
        sujet,
        "s'ouvre au clic dans le calendrier des membres",
      ),
      vis,
      mot(
        doc,
        "Le jour venu, l'évent s'annonce tout seul dans le fil du salon, avec le lien de son sujet.",
      ),
    );
    const dit = elt(doc, "div", "wm-cds__dit");
    const boutons = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
    if (e.id) {
      const suppr = bouton(doc, "wm-cds__creux", "Supprimer");
      suppr.addEventListener("click", async () => {
        try {
          await o.appeler("evenement_supprimer", { id: e.id });
          droite.replaceChildren(mot(doc, "Supprimé, et son annonce avec."));
          await charger();
        } catch (x) {
          dit.replaceChildren(mot(doc, o.direLeRefus(x), true));
        }
      });
      boutons.append(suppr);
    }
    const garder = bouton(doc, "button1", "Enregistrer");
    garder.addEventListener("click", async () => {
      dit.replaceChildren();
      if (titre.value.trim() === "" || du.value === "") {
        dit.append(mot(doc, "Il faut un titre et une date.", true));
        return;
      }
      try {
        await o.appeler("evenement_enregistrer", {
          ...(e.id ? { id: e.id } : {}),
          titre: titre.value,
          du: du.value,
          au: au.value || du.value,
          sorte: sorte.value as Sorte,
          description: description.value,
          sujet: sujet.value,
          visible: visible.checked,
        });
        dit.append(mot(doc, "C'est enregistré."));
        await charger();
      } catch (x) {
        dit.append(mot(doc, o.direLeRefus(x), true));
      }
    });
    boutons.append(garder);
    droite.append(boutons, dit);
  }

  function peindre(): void {
    barre.replaceChildren();
    const avant = bouton(doc, "wm-cds__creux", "‹");
    avant.setAttribute("aria-label", "Mois précédent");
    avant.addEventListener("click", () => {
      m = decaler(m, -1);
      void charger();
    });
    const apres = bouton(doc, "wm-cds__creux", "›");
    apres.setAttribute("aria-label", "Mois suivant");
    apres.addEventListener("click", () => {
      m = decaler(m, 1);
      void charger();
    });
    const ajouter = bouton(doc, "button1", "+ Ajouter un évent");
    ajouter.addEventListener("click", () => editer({ du: isoDuJour(m.annee, m.mois, 1) }));
    barre.append(
      lien(doc, "La page des membres", "/h20-les-evenements-de-rhode"),
      avant,
      elt(doc, "span", "wm-cds__mois", `${MOIS[m.mois]} ${m.annee}`),
      apres,
      ajouter,
    );
    const auj = new Date().toISOString().slice(0, 10);
    gauche.replaceChildren(
      grille(
        doc,
        m,
        evenements,
        (iso) => editer({ du: iso, au: iso }),
        (e, a) =>
          a.addEventListener("click", (ev) => {
            ev.preventDefault();
            editer(e);
          }),
        auj,
      ),
      legende(doc, true),
    );
  }

  async function charger(): Promise<void> {
    try {
      evenements = evenementsDepuis(await o.appeler("les_evenements", bornes(m)));
    } catch (e) {
      gauche.replaceChildren(mot(doc, o.direLeRefus(e), true));
      return;
    }
    peindre();
  }

  let pose = false;
  return () => {
    if (pose) return;
    pose = true;
    hote.replaceChildren(barre, corps);
    droite.append(mot(doc, "Choisis un jour ou un évent."));
    void charger();
  };
}

/** La page des évents, pour tout le monde (planche 7). */
export function poserLesEvenementsDeRhode(
  hote: HTMLElement,
  lire: (p: Record<string, unknown>) => Promise<unknown>,
): void {
  const doc = hote.ownerDocument;
  let m = moisCourant();
  const auj = new Date().toISOString().slice(0, 10);
  const venir = elt(doc, "section", "wm-evenements__venir");
  const droite = elt(doc, "section", "wm-evenements__mois");
  const corps = elt(doc, "div", "wm-evenements");
  corps.append(venir, droite);
  hote.replaceChildren(corps);

  async function charger(): Promise<void> {
    let evenements: Evenement[] = [];
    let prochains: Evenement[] = [];
    try {
      const b = bornes(m);
      const fin = isoDuJour(Number(auj.slice(0, 4)), Number(auj.slice(5, 7)) + 1, 0);
      const [ici, apres] = await Promise.all([
        lire(b),
        lire({ de: auj, a: fin }),
      ]);
      evenements = evenementsDepuis(ici).filter((e) => e.visible);
      prochains = aVenir(evenementsDepuis(apres).filter((e) => e.visible), auj).slice(0, 4);
    } catch {
      droite.replaceChildren(
        mot(doc, "Le calendrier n'a pas pu être lu. Réessaie dans un moment.", true),
      );
      return;
    }
    venir.replaceChildren(elt(doc, "h2", "wm-evenements__titre", "À venir"));
    if (prochains.length === 0) venir.append(mot(doc, "Rien d'annoncé pour l'instant."));
    for (const e of prochains) {
      const c = elt(doc, "article", "wm-evenements__carte");
      const t = elt(doc, "p", "wm-evenements__quand");
      t.append(
        elt(
          doc,
          "span",
          `wm-calendrier__puce wm-calendrier__puce--${e.sorte}`,
          NOMS_DES_SORTES[e.sorte],
        ),
        doc.createTextNode(` ${datesEnClair(e)}`),
      );
      c.append(t, elt(doc, "h3", "wm-evenements__nom", e.titre));
      if (e.description !== "") c.append(elt(doc, "p", "wm-evenements__texte", e.description));
      if (e.sujet !== "") {
        c.append(lien(doc, "Le sujet de l'évent", e.sujet, "button1 wm-evenements__lien"));
      }
      venir.append(c);
    }
    venir.append(mot(doc, "Le jour venu, l'évent s'annonce aussi dans le fil du salon."));

    const barre = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
    const avant = bouton(doc, "wm-cds__creux", "‹");
    avant.setAttribute("aria-label", "Mois précédent");
    avant.addEventListener("click", () => {
      m = decaler(m, -1);
      void charger();
    });
    const apres = bouton(doc, "wm-cds__creux", "›");
    apres.setAttribute("aria-label", "Mois suivant");
    apres.addEventListener("click", () => {
      m = decaler(m, 1);
      void charger();
    });
    barre.append(avant, elt(doc, "span", "wm-cds__mois", `${MOIS[m.mois]} ${m.annee}`), apres);
    droite.replaceChildren(
      barre,
      grille(doc, m, evenements, null, () => {}, auj),
      legende(doc, false),
      mot(doc, "Un clic sur un évent ouvre son sujet, pour lire toutes les infos."),
    );
  }
  droite.append(mot(doc, "on regarde…"));
  void charger();
}

// ── 4 · LE SALON ────────────────────────────────────────────────────

type SalonVu = {
  id: number;
  nom: string;
  description: string;
  staffSeul: boolean;
  archive: boolean;
};

function salonsDepuis(brut: unknown): SalonVu[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((s): SalonVu[] => {
    const x = s as Record<string, unknown>;
    return typeof x?.nom === "string" && Number(x.id) > 0
      ? [{
        id: Number(x.id),
        nom: x.nom,
        description: typeof x.description === "string" ? x.description : "",
        staffSeul: x.staffSeul === true,
        archive: x.archive === true,
      }]
      : [];
  });
}

export function poserLeSalonDuStaff(hote: HTMLElement, o: OutilsDuCoin): () => void {
  const { doc } = o;
  let salons: SalonVu[] = [];
  const gauche = elt(doc, "section", "wm-cds__bloc");
  const droite = elt(doc, "section", "wm-cds__bloc");
  const annonce = elt(doc, "section", "wm-cds__bloc wm-cds__bloc--terre");

  function editer(s: SalonVu | null): void {
    droite.replaceChildren(
      elt(doc, "h3", "wm-cds__titre", s === null ? "Un nouveau salon" : s.nom),
    );
    const nom = entree(doc, s?.nom ?? "");
    nom.maxLength = 30;
    const description = entree(doc, s?.description ?? "");
    description.maxLength = 120;
    const qui = menu(doc, [["tous", "Tous les joueurs validés"], [
      "staff",
      "Seulement le staff · les autres lisent et réagissent",
    ]], s?.staffSeul ? "staff" : "tous");
    droite.append(
      champ(doc, "Nom", nom),
      champ(doc, "Description", description, "en haut du salon"),
      champ(doc, "Qui peut écrire", qui),
      mot(
        doc,
        "Les messages s'effacent au bout de 30 jours, comme partout dans le salon. Un nouveau salon est coché d'office dans les notifications de chacun.",
      ),
    );
    const dit = elt(doc, "div", "wm-cds__dit");
    const boutons = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
    const envoyer = async (archive?: boolean) => {
      dit.replaceChildren();
      try {
        await o.appeler("salon_enregistrer", {
          ...(s === null ? {} : { id: s.id }),
          nom: nom.value,
          description: description.value,
          staffSeul: qui.value === "staff",
          ...(archive === undefined ? {} : { archive }),
        });
        await charger();
        dit.append(mot(doc, "C'est enregistré."));
      } catch (e) {
        dit.append(mot(doc, o.direLeRefus(e), true));
      }
    };
    if (s !== null) {
      const arch = bouton(
        doc,
        "wm-cds__creux",
        s.archive ? "Sortir des archives" : "Archiver le salon",
      );
      arch.addEventListener("click", () => void envoyer(!s.archive));
      boutons.append(arch);
    }
    const garder = bouton(doc, "button1", "Enregistrer");
    garder.addEventListener("click", () => void envoyer());
    boutons.append(garder);
    droite.append(boutons, dit);
  }

  function peindre(): void {
    gauche.replaceChildren();
    const tete = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
    const creer = bouton(doc, "button1", "+ Créer un salon");
    creer.addEventListener("click", () => editer(null));
    tete.append(elt(doc, "h3", "wm-cds__titre", "Les salons, dans l'ordre du volet"), creer);
    gauche.append(tete);
    const actifs = salons.filter((s) => !s.archive);
    actifs.forEach((s, i) => {
      const l = elt(doc, "div", "wm-cds__ligne");
      const quoi = elt(doc, "div", "wm-cds__ligne-quoi");
      quoi.append(
        elt(doc, "strong", "", s.nom),
        elt(
          doc,
          "span",
          "wm-cds__note",
          [s.description, s.staffSeul ? "le staff écrit" : "tout le monde écrit"].filter((x) =>
            x !== ""
          ).join(" · "),
        ),
      );
      const haut = bouton(doc, "wm-cds__creux", "↑");
      haut.setAttribute("aria-label", `Monter ${s.nom}`);
      haut.disabled = i === 0;
      const bas = bouton(doc, "wm-cds__creux", "↓");
      bas.setAttribute("aria-label", `Descendre ${s.nom}`);
      bas.disabled = i === actifs.length - 1;
      for (const [b, sens] of [[haut, -1], [bas, 1]] as const) {
        b.addEventListener("click", async () => {
          try {
            await o.appeler("salon_deplacer", { id: s.id, sens });
            await charger();
          } catch (e) {
            gauche.append(mot(doc, o.direLeRefus(e), true));
          }
        });
      }
      const modif = bouton(doc, "button2", "Modifier");
      modif.addEventListener("click", () => editer(s));
      l.append(quoi, haut, bas, modif);
      gauche.append(l);
    });
    const archives = salons.filter((s) => s.archive);
    if (archives.length > 0) {
      const d = elt(doc, "details", "wm-cds__archives");
      d.append(elt(doc, "summary", "", `Archivés · ${archives.length}`));
      for (const s of archives) {
        const b = bouton(doc, "wm-cds__creux", s.nom);
        b.addEventListener("click", () => editer(s));
        d.append(b);
      }
      gauche.append(d);
    }
  }

  function peindreLAnnonce(): void {
    annonce.replaceChildren(
      elt(doc, "h3", "wm-cds__titre", "Une annonce dans le fil"),
      mot(
        doc,
        "Épinglée en haut du fil, signée de ton pseudo. Les membres peuvent y réagir, pas y répondre.",
      ),
    );
    const texte = elt(doc, "textarea", "inputbox wm-cds__entree wm-cds__texte");
    texte.maxLength = 1000;
    texte.setAttribute("aria-label", "Ta petite annonce");
    const dit = elt(doc, "div", "wm-cds__dit");
    const pub = bouton(doc, "button1", "Publier l'annonce");
    pub.addEventListener("click", async () => {
      dit.replaceChildren();
      if (texte.value.trim() === "") return;
      try {
        await o.appeler("salon_annoncer", { forumUserId: o.forumUserId, texte: texte.value });
        texte.value = "";
        dit.append(mot(doc, "L'annonce est dans le fil."));
      } catch (e) {
        dit.append(mot(doc, o.direLeRefus(e), true));
      }
    });
    const r = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
    r.append(pub);
    annonce.append(texte, r, dit);
  }

  async function charger(): Promise<void> {
    try {
      salons = salonsDepuis(await o.appeler("salons_pour_le_staff", {}));
    } catch (e) {
      gauche.replaceChildren(mot(doc, o.direLeRefus(e), true));
      return;
    }
    peindre();
  }

  let pose = false;
  return () => {
    if (pose) return;
    pose = true;
    const haut = elt(doc, "div", "wm-cds__deux");
    haut.append(gauche, droite);
    hote.replaceChildren(haut, annonce);
    droite.append(mot(doc, "Choisis un salon à modifier, ou crée-en un."));
    peindreLAnnonce();
    void charger();
  };
}

// ── 5 · LE GUIDE : les numéros et les PNJ ───────────────────────────

/** Le rôle de chaque PNJ, dans les mots du 28 décembre : « c'est le
 *  Professeur Syrus qui va donner les missions (sauf pour les missions
 *  du Groupe Ombre) ». Les gardiens et le Conseil 4 se disent par
 *  leur sorte. */
const ROLES_DES_PNJ: Readonly<Record<string, string>> = {
  boss: "les missions du Groupe Ombre, les apparitions d'Obscurs",
  michael: "les annonces officielles, la Ligue",
  syrus: "les missions, les fossiles, la purification",
  aulne: "la pension et les œufs",
  refuge: "les adoptions et les abandons",
};

function roleDuPnj(cle: string): string {
  if (cle.startsWith("gardien-")) return "prend le défi quand le champion n'est pas joué";
  if (cle.startsWith("conseil-")) return "les combats de la Ligue";
  return ROLES_DES_PNJ[cle] ?? "";
}

/** Les quatre codes de « Parler en PNJ » (templates/parler-en-pnj). */
const CODES_DES_PNJ: readonly (readonly [string, string])[] = [
  ["Le PNJ qui parle", '<div data-wm-pnj="syrus">Votre texte.</div>'],
  [
    "L'annonce officielle",
    '<div data-wm-pnj="michael"><div data-wm-annonce data-wm-titre="Le titre" ' +
    'data-wm-image="phenacit">Le texte d\'intro.<div data-wm-parole>Ce que dit le PNJ.</div>' +
    "</div></div>",
  ],
  [
    "Un Pokémon Obscur apparaît",
    '<div data-wm-pnj="boss"><div data-wm-obscur="359" data-wm-niveau="32" ' +
    'data-wm-etoiles="4" data-wm-lieu="Île Ténèbra">Votre texte.</div></div>',
  ],
  [
    "Une mission",
    '<div data-wm-pnj="syrus"><div data-wm-mission="014" data-wm-pour="Le personnage" ' +
    'data-wm-ou="Le lieu" data-wm-avant="La date" data-wm-gain="Ce que ça rapporte">' +
    "Votre texte.</div></div>",
  ],
];

function blocDeCode(doc: Document, titre: string, code: string): HTMLElement {
  const b = elt(doc, "div", "wm-cds__bloc-code");
  const tete = elt(doc, "div", "wm-cds__rang wm-cds__rang--fin");
  const copie = bouton(doc, "button2", "Copier le code");
  copie.addEventListener("click", () => void copier(copie, code));
  tete.append(elt(doc, "strong", "wm-cds__bloc-titre", titre), copie);
  b.append(tete, elt(doc, "pre", "wm-cds__code", code));
  return b;
}

/** Les numéros d'espèces et de talents, à chercher par le nom : ce que
 *  le SQL de secours attend (`starter`, `talentId`). */
function poserLesNumeros(hote: HTMLElement, especes: unknown, talents: unknown): void {
  const doc = hote.ownerDocument;
  const liste: { nom: string; dit: string }[] = [];
  const e = (especes as { especes?: Record<string, unknown> } | null)?.especes ?? {};
  for (const [id, nom] of Object.entries(e)) {
    if (typeof nom === "string") liste.push({ nom, dit: `espèce ${id}` });
  }
  const vus = new Map<number, string>();
  const t = (talents as { talents?: Record<string, unknown> } | null)?.talents ?? {};
  for (const l of Object.values(t)) {
    for (const x of Array.isArray(l) ? l : []) {
      const o = x as { id?: unknown; nom?: unknown };
      if (typeof o.nom === "string" && Number(o.id) > 0) vus.set(Number(o.id), o.nom);
    }
  }
  for (const [id, nom] of vus) liste.push({ nom, dit: `talent ${id}` });
  const sans = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = entree(doc, "", "search");
  q.placeholder = "Évoli, Zorua de Hisui, Engrais…";
  const sortie = elt(doc, "div", "wm-cds__trouves");
  q.addEventListener("input", () => {
    sortie.replaceChildren();
    const m = sans(q.value.trim());
    if (m.length < 2) return;
    const r = liste.filter((x) => sans(x.nom).includes(m))
      .sort((a, b) =>
        Number(!sans(a.nom).startsWith(m)) - Number(!sans(b.nom).startsWith(m)) ||
        a.nom.localeCompare(b.nom)
      )
      .slice(0, 12);
    if (r.length === 0) sortie.append(mot(doc, "Rien de ce nom."));
    for (const x of r) {
      const l = elt(doc, "span", "wm-cds__bulle");
      l.append(doc.createTextNode(`${x.nom} · `), elt(doc, "strong", "", x.dit));
      sortie.append(l);
    }
  });
  hote.replaceChildren(
    champ(
      doc,
      "Chercher une espèce ou un talent",
      q,
      `${e ? Object.keys(e).length : 0} espèces, ${vus.size} talents`,
    ),
    sortie,
  );
}

/** Le guide du coin : les numéros, et le casting des PNJ avec leurs
 *  codes. Rien ne se pose si la page n'a pas ces zones. */
export async function poserLeGuideDuCoin(
  doc: Document,
  fichier: (nom: string) => Promise<unknown>,
  lesPnjDe: (pnj: unknown, arenes: unknown, equipes: unknown) => readonly {
    cle: string;
    nom: string;
    titre: string;
    lieu: string;
  }[],
): Promise<void> {
  //  UN LIEN DU SOMMAIRE OUVRE SA CARTE : les cartes du guide sont
  //  repliées, et un lien vers une carte fermée ne montrerait rien.
  const ouvrirLaCarte = (id: string) => {
    const d = doc.getElementById(id);
    if (d instanceof HTMLDetailsElement) d.open = true;
  };
  doc.addEventListener("click", (ev) => {
    const a = (ev.target as Element | null)?.closest?.('a[href^="#guide-"]');
    const id = a?.getAttribute("href")?.slice(1) ?? "";
    if (id !== "") ouvrirLaCarte(id);
  });
  if (doc.location.hash.startsWith("#guide-")) ouvrirLaCarte(doc.location.hash.slice(1));

  const numeros = doc.querySelector<HTMLElement>("[data-wm-cds-numeros]");
  if (numeros !== null) {
    const [especes, talents] = await Promise.all([
      fichier("especes.json"),
      fichier("talents.json"),
    ]);
    poserLesNumeros(numeros, especes, talents);
  }
  const hote = doc.querySelector<HTMLElement>("[data-wm-cds-pnj]");
  if (hote !== null) {
    const [p, a, e] = await Promise.all([
      fichier("pnj.json"),
      fichier("arenes.json"),
      fichier("equipes-de-champions.json"),
    ]);
    const pnj = lesPnjDe(p, a, e);
    const codes = elt(doc, "div", "wm-cds__codes");
    for (const [titre, code] of CODES_DES_PNJ) codes.append(blocDeCode(doc, titre, code));
    const casting = elt(doc, "div", "wm-cds__casting");
    for (const x of pnj) {
      const c = elt(doc, "div", "wm-cds__pnj");
      const quoi = elt(doc, "div", "wm-cds__ligne-quoi");
      quoi.append(
        elt(doc, "strong", "", x.nom),
        elt(doc, "span", "wm-cds__note", [x.titre, x.lieu].filter((y) => y !== "").join(" · ")),
      );
      const role = roleDuPnj(x.cle);
      if (role !== "") quoi.append(elt(doc, "span", "wm-cds__note", role));
      const code = `<div data-wm-pnj="${x.cle}">Votre texte.</div>`;
      const copie = bouton(doc, "button2", "Copier");
      copie.setAttribute("aria-label", `Copier le code de ${x.nom}`);
      copie.addEventListener("click", () => void copier(copie, code));
      c.append(quoi, elt(doc, "code", "wm-cds__cle", x.cle), copie);
      casting.append(c);
    }
    hote.replaceChildren(
      elt(doc, "p", "wm-cds__sous-titre", "Les quatre codes"),
      codes,
      elt(doc, "p", "wm-cds__sous-titre", `Les PNJ · ${pnj.length}`),
      mot(doc, "Remplacez la clé du code par celle du PNJ qui parle."),
      casting,
    );
  }
}
