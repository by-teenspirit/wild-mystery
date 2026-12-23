// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/forumactif/presentations.ts
//
//  Lire les présentations : celles qui attendent, avec leur contenu, et
//  le numéro de celles qui sont validées.
//
//  ── IL FAUT UNE SESSION, COMME POUR LE GROUPE DES ADMINS ────────────
//
//  Relevé le 23 décembre 2026 en visiteur : `/f7-`, `/f49-` et `/t50-`
//  renvoient tous à `/login`. Le lecteur invité de la relève ne verrait
//  donc rien. On passe par `lireConnectee`, avec le compte du Maître du
//  Jeu.
//
//  ── LA PAGE DOIT PROUVER QU'ELLE EST LA BONNE ───────────────────────
//
//  Une section vide est une réponse normale — personne n'attend. Mais
//  « Vous n'êtes pas autorisé à lire ce forum » est AUSSI une page sans
//  sujet, et la confondre avec une section vide libérerait tous les
//  visages. On exige donc `data-wm-forum="7"`, que notre gabarit
//  `viewforum_body` écrit et qu'aucune page de refus ne porte.
//
//  LA FICHE SE RELIT AVEC `lireUneFiche`, la fonction qui la relit déjà
//  dans l'éditeur. Un second lecteur finirait par ne plus être d'accord.
// ════════════════════════════════════════════════════════════════════

import type {
  LecteurDesPresentations,
  PresentationLue,
  PresentationsDuForum,
} from "../../application/ports.ts";
import { lireUneFiche, ressembleAUneFiche } from "../../navigateur/fiche.ts";
import { cheminDuSujet, decoder, lireLesMessages } from "./lecture.ts";

/** Là où on poste sa fiche. */
export const SECTION_EN_ATTENTE = 7;
/** Là où le staff la déplace une fois validée. */
export const SECTION_VALIDEE = 49;

/** Au-delà, ce n'est plus une section qu'on parcourt toutes les cinq
 *  minutes. On lève plutôt que de tronquer : une liste tronquée ferait
 *  passer les absentes pour supprimées. */
const PAGES_AU_PLUS = 20;

const TITRE_DE_SUJET =
  /<a[^>]*\bclass="[^"]*\btopictitle\b[^"]*"[^>]*\bhref="\/t(\d+)(?:p\d+)?-/gi;

/** Les sujets d'une page de section, ou une erreur qui dit pourquoi. */
export function sujetsDeLaSection(html: string, section: number): readonly number[] {
  if (!new RegExp(`data-wm-forum="${section}"`).test(html)) {
    const titre = /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? "sans titre";
    throw new Error(
      `/f${section}- ne s'ouvre pas pour le compte de la relève (page « ${titre} »). ` +
        `Vérifier que ce compte a le droit de lire cette section.`,
    );
  }
  return [...new Set([...html.matchAll(TITRE_DE_SUJET)].map((m) => Number(m[1])))];
}

/** Les décalages des autres pages : `/f49p50-…`. */
export function pagesDeLaSection(html: string, section: number): readonly number[] {
  const vus = new Set<number>();
  for (const m of html.matchAll(new RegExp(`href="/f${section}p(\\d+)-`, "g"))) {
    if (Number(m[1]) > 0) vus.add(Number(m[1]));
  }
  return [...vus].sort((a, b) => a - b);
}

/** Du texte simple : une valeur de fiche peut porter les balises du
 *  joueur, et la page rend ses accents en entités. */
export function enClair(valeur: string): string {
  return decoder(valeur.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function numeroDe(valeur: string): number | null {
  const n = Number(/\d+/.exec(enClair(valeur))?.[0] ?? "");
  return Number.isInteger(n) && n >= 1 && n <= 9999 ? n : null;
}

/** La présentation que porte ce sujet, ou `null` si ce n'en est pas une.
 *
 *  LE PREMIER MESSAGE, ET LUI SEUL : une réponse qui cite la fiche
 *  réserverait le visage au nom de la personne qui répond. */
export function presentationDuSujet(html: string, sujetId: number): PresentationLue | null {
  const premier = lireLesMessages(html, sujetId)[0];
  //  UN NOM ENCORE VIDE PORTE UN ATTRIBUT, `<wmf-nom data-vide="…">`, et
  //  `ressembleAUneFiche` ne le reconnaît pas. Sa fiche passerait pour
  //  supprimée alors qu'elle a peut-être déjà choisi son visage.
  const corps = premier.corps.replace(/<wmf-nom\s[^>]*>/i, "<wmf-nom>");
  if (!ressembleAUneFiche(corps)) return null;
  const f = lireUneFiche(corps);
  return {
    sujetId,
    forumUserId: premier.auteurId,
    personnage: enClair(f.nom),
    faceclaim: enClair(f.joueur["j-avatar"] ?? ""),
    ville: enClair(f.identite["h-ville"] ?? ""),
    typeDeLogement: enClair(f.identite["h-type"] ?? ""),
    numeroDeLogement: numeroDe(f.identite["h-numero"] ?? ""),
  };
}

export class PresentationsForumactif implements LecteurDesPresentations {
  constructor(private readonly lireConnectee: (chemin: string) => Promise<string>) {}

  private async tousLesSujets(section: number): Promise<readonly number[]> {
    const sujets = new Set<number>();
    const lues = new Set<number>();
    const aLire = [0];
    while (aLire.length > 0) {
      const decalage = aLire.shift() as number;
      if (lues.has(decalage)) continue;
      if (lues.size >= PAGES_AU_PLUS) {
        throw new Error(`/f${section}- dépasse ${PAGES_AU_PLUS} pages`);
      }
      lues.add(decalage);
      const html = await this.lireConnectee(
        decalage === 0 ? `/f${section}-` : `/f${section}p${decalage}-`,
      );
      for (const s of sujetsDeLaSection(html, section)) sujets.add(s);
      aLire.push(...pagesDeLaSection(html, section).filter((d) => !lues.has(d)));
    }
    return [...sujets].sort((a, b) => a - b);
  }

  async presentationsDuForum(): Promise<PresentationsDuForum> {
    //  L'ATTENTE D'ABORD, LES VALIDÉES ENSUITE. Dans l'autre ordre, une
    //  fiche déplacée entre les deux lectures n'est dans aucune, et
    //  passerait pour supprimée.
    const attente = await this.tousLesSujets(SECTION_EN_ATTENTE);
    const validees = await this.tousLesSujets(SECTION_VALIDEE);

    const enCours: PresentationLue[] = [];
    const illisibles: number[] = [];
    for (const sujet of attente) {
      //  DANS LES DEUX : elle vient d'être déplacée. Elle est validée.
      if (validees.includes(sujet)) continue;
      try {
        const lue = presentationDuSujet(
          await this.lireConnectee(cheminDuSujet(sujet, 0)),
          sujet,
        );
        if (lue !== null) enCours.push(lue);
      } catch {
        illisibles.push(sujet);
      }
    }
    return { enCours, validees, illisibles };
  }
}
