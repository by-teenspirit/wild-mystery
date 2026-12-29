// ════════════════════════════════════════════════════════════════════
//  src/navigateur/repertoire-des-pre-liens.ts
//
//  Ce que le répertoire de t28 montre : les pré-liens des membres, puis
//  ceux du staff.
//
//  CEUX DES MEMBRES SE LISENT DANS LEUR SUJET, par `lirePreLien` — le
//  lecteur du formulaire. Rien n'est gardé ailleurs : un pré-lien
//  corrigé, supprimé ou déplacé dans « Pré-liens pris » se met à jour
//  tout seul.
//
//  CEUX DU STAFF VIENNENT DE `data/`, comme leurs sujets et leurs pages.
//
//  PUR : ni DOM, ni réseau.
// ════════════════════════════════════════════════════════════════════

import { lirePreLien, ressembleAUnPreLien } from "./pre-lien.ts";
import { cleDeRole, type EtatDuRole, etatDuRole, parCle, type Role } from "./roles.ts";

export type Personnage = {
  readonly nom: string;
  readonly image: string | null;
  readonly info: string;
  readonly texte: string;
  /** Pour un personnage jouable du staff : l'état de sa place (0201). */
  readonly etat?: EtatDuRole;
  readonly tenuPar?: string;
};

export type PreLienLu = {
  readonly adresse: string;
  readonly titre: string;
  readonly histoire: string;
  /** Ceux d'un groupe. Un pré-lien classique n'en a pas. */
  readonly groupe: readonly Personnage[] | null;
  readonly image: string | null;
  readonly age: string;
};

/** Le début d'un texte, sans mise en forme, coupé entre deux mots. */
export function debutDe(texte: string, longueur: number): string {
  const net = texte.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (net.length <= longueur) return net;
  const coupe = net.slice(0, longueur + 1);
  const espace = coupe.lastIndexOf(" ");
  return `${coupe.slice(0, espace > 0 ? espace : longueur).replace(/[\s,;:.]+$/, "")}…`;
}

/** SEULE UNE ADRESSE WEB EST UNE IMAGE : le champ est libre. */
function image(adresse: string): string | null {
  const nette = adresse.trim();
  return /^https?:\/\/\S+$/i.test(nette) ? nette : null;
}

/** Le pré-lien d'un sujet, ou `null` si son message n'en est pas un
 *  (une annonce, un guide, un sujet écrit sans le formulaire). */
export function preLienDuSujet(
  html: string,
  sujet: { readonly adresse: string; readonly titre: string },
): PreLienLu | null {
  if (!ressembleAUnPreLien(html)) return null;
  const p = lirePreLien(html);
  //  EN CHRONOLOGIE, LA PREMIÈRE DATE RACONTÉE tient lieu de début.
  const moment = p.histoire.mode === "chronologie"
    ? p.histoire.moments.find((m) => m.texte.trim() !== "")
    : undefined;
  const histoire = p.histoire.mode === "pave"
    ? p.histoire.texte
    : moment === undefined
    ? ""
    : [moment.date.trim(), moment.texte].filter((x) => x !== "").join(" : ");
  const titre = debutDe(p.titre, 80);
  return {
    adresse: sujet.adresse,
    titre: titre === "" ? sujet.titre : titre,
    histoire: debutDe(histoire, 320),
    image: image(p.avatar),
    age: p.modele === "groupe" ? "" : debutDe(p.identite["i-age"] ?? "", 40),
    groupe: p.modele !== "groupe" ? null : p.personnes
      .map((x) => ({
        nom: debutDe(x.nom, 60),
        image: image(x.image),
        info: debutDe(x.intitule, 60),
        texte: debutDe(x.description, 180),
      }))
      //  UN BLOC RESTÉ VIDE dans le formulaire n'est pas un personnage.
      .filter((x) => x.nom !== "" || x.info !== "" || x.texte !== "" || x.image !== null),
  };
}

// ── le staff ────────────────────────────────────────────────────────

export type Champion = {
  readonly slug: string;
  readonly nom: string;
  readonly type: string;
  readonly age: string;
  readonly traits: string;
  /** Qui l'a réservé, ou `null` quand le poste est libre. */
  readonly reservePar: string | null;
  readonly libre: boolean;
  /** Qui le joue, depuis le bottin des rôles (0201). */
  readonly jouePar?: string | null;
};

export type PreLiensDuStaff = {
  readonly champions: readonly Champion[];
  readonly jouables: readonly Personnage[];
  readonly intrigues: readonly {
    readonly titre: string;
    readonly histoire: string;
    readonly roles: readonly {
      readonly nom: string;
      readonly age: string;
      readonly texte: string;
      /** Ceux qui l'ont pris, depuis le bottin des rôles (0201). */
      readonly pris?: readonly string[];
    }[];
  }[];
};

type Objet = Record<string, unknown>;
const objet = (x: unknown): Objet => typeof x === "object" && x !== null ? x as Objet : {};
const liste = (x: unknown): readonly unknown[] => Array.isArray(x) ? x : [];
const mot = (x: unknown): string => typeof x === "string" ? x.trim() : "";

/** « F/M - ENTRE 25 ET 60 ANS » se crie : les données gardent la casse
 *  du sujet, le répertoire l'écrit normalement. */
function enPhrase(texte: string): string {
  const bas = texte.toLowerCase().replace(/\s+-\s+/g, ", ").replace(/^f\/m/, "F/M");
  return bas.charAt(0).toUpperCase() + bas.slice(1);
}

export function preLiensDuStaff(
  brut: {
    readonly champions: unknown;
    readonly arenes: unknown;
    readonly personnages: unknown;
    readonly preLiens: unknown;
  },
): PreLiensDuStaff {
  const arenes = new Map(
    liste(objet(brut.arenes).arenes).map((a) => [mot(objet(a).slug), objet(a)]),
  );
  const champions = Object.entries(objet(objet(brut.champions).champions))
    .map(([slug, c]) => ({ slug, c: objet(c), a: arenes.get(slug) ?? {} }))
    .sort((x, y) => Number(x.a.niveau ?? 0) - Number(y.a.niveau ?? 0))
    .map(({ slug, c, a }) => ({
      slug,
      nom: mot(c.nomDuPoste),
      type: mot(a.type),
      age: mot(c.age).replace(/\.$/, ""),
      traits: mot(c.traits).replace(/\.?$/, "."),
      reservePar: mot(c.reservePar) === "" ? null : mot(c.reservePar),
      libre: mot(c.statut) === "libre",
    }));
  const jouables = liste(objet(objet(brut.personnages).celebrites).fiches)
    .map(objet)
    .filter((f) => f.statut === "jouable")
    .map((f) => ({
      nom: mot(f.nom),
      image: image(mot(f.avatar)),
      info: mot(f.role),
      texte: debutDe(mot(f.texte), 240),
    }));
  const intrigues = liste(objet(brut.preLiens).intrigues).map(objet).map((i) => ({
    titre: mot(i.titre),
    histoire: debutDe(mot(liste(i.histoire)[0]), 260),
    roles: liste(i.roles).map(liste).map((r) => ({
      nom: mot(r[0]),
      age: enPhrase(mot(r[1])),
      texte: debutDe(mot(r[2]), 200),
    })),
  }));
  return { champions, jouables, intrigues };
}

export const combienDuStaff = (s: PreLiensDuStaff): number =>
  s.champions.length + s.jouables.length +
  s.intrigues.reduce((n, i) => n + i.roles.length, 0);

// ── les rôles posés par le staff (0201) ─────────────────────────────
//
//  « Ici, faut que les rôles soient actualisés aussi » — t28, 29
//  décembre. Les données des annexes disent ce qui existe ; le bottin des
//  rôles dit qui tient quoi, et c'est lui qui gagne quand il répond.
//  Sans lui (`roles` vide), on garde ce que disent les données.

export function avecLesRoles(s: PreLiensDuStaff, roles: readonly Role[]): PreLiensDuStaff {
  if (roles.length === 0) return s;
  const places = parCle(roles);
  const champions = s.champions.map((c) => {
    const r = places.get(`champion:${c.slug}`);
    if (r === undefined) return c;
    const t = r.tenus[0];
    const etat = etatDuRole(r);
    return {
      ...c,
      libre: etat === "libre",
      reservePar: etat === "reserve" && t !== undefined && t.qui !== "" ? t.qui : null,
      jouePar: etat === "joue" && t !== undefined ? t.qui : null,
    };
  });
  const jouables = s.jouables.map((p) => {
    const r = places.get(`jouable:${cleDeRole(p.nom)}`);
    if (r === undefined) return p;
    return { ...p, etat: etatDuRole(r), tenuPar: r.tenus[0]?.qui ?? "" };
  });
  const intrigues = s.intrigues.map((i) => ({
    ...i,
    roles: i.roles.map((x) => {
      const r = places.get(`pre-lien:${cleDeRole(i.titre)}:${cleDeRole(x.nom)}`);
      return r === undefined
        ? x
        : { ...x, pris: r.tenus.map((t) => t.qui).filter((q) => q !== "") };
    }),
  }));
  return { champions, jouables, intrigues };
}
