// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/marche.ts
//
//  `marche_traiter` (migration 0140), et son verdict relu champ par
//  champ : un reçu qui annoncerait « undefined » ne se retire pas.
// ════════════════════════════════════════════════════════════════════

import type {
  CarteDuMarche,
  Marche,
  PlaceDArrivee,
  VerdictDuMarche,
} from "../../application/ports.ts";
import { CompteNonLie } from "../../application/servir-une-commande.ts";
import type { Geste } from "../../domaine/marche.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

const NOM = "marche_traiter";

function objet(v: unknown, quoi: string): Record<string, unknown> {
  if (v === null || typeof v !== "object" || Array.isArray(v)) {
    throw new AppelEchoue(NOM, `${quoi} : objet attendu, reçu ${JSON.stringify(v)}`);
  }
  return v as Record<string, unknown>;
}

function entier(v: unknown, quoi: string): number {
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new AppelEchoue(NOM, `${quoi} : entier attendu, reçu ${JSON.stringify(v)}`);
  }
  return v;
}

function texte(v: unknown, quoi: string): string {
  if (typeof v !== "string" || v === "") {
    throw new AppelEchoue(NOM, `${quoi} : texte attendu, reçu ${JSON.stringify(v)}`);
  }
  return v;
}

function carte(v: unknown, quoi: string): CarteDuMarche {
  const o = objet(v, quoi);
  return {
    especeId: entier(o.especeId, `${quoi}.especeId`),
    espece: texte(o.espece, `${quoi}.espece`),
    surnom: typeof o.surnom === "string" && o.surnom !== "" ? o.surnom : null,
    niveau: entier(o.niveau, `${quoi}.niveau`),
  };
}

function place(v: unknown, quoi: string): PlaceDArrivee {
  const o = objet(v, quoi);
  return { equipe: o.equipe === true, boite: entier(o.boite, `${quoi}.boite`) };
}

export function verdictDuMarcheDepuis(recu: unknown): VerdictDuMarche {
  const o = objet(recu, "verdict");
  switch (o.etat) {
    case "annoncee":
    case "proposee":
    case "refusee":
    case "retiree":
      return { etat: o.etat };
    case "vendu":
    case "donne":
      return {
        etat: o.etat,
        carte: carte(o.carte, "carte"),
        prix: entier(o.prix, "prix"),
        boite: entier(o.boite, "boite"),
        de: texte(o.de, "de"),
        a: texte(o.a, "a"),
      };
    case "echange":
      return {
        etat: o.etat,
        de: texte(o.de, "de"),
        a: texte(o.a, "a"),
        carte: carte(o.carte, "carte"),
        ou: place(o.ou, "ou"),
        carteRecue: carte(o.carteRecue, "carteRecue"),
        ouRecue: place(o.ouRecue, "ouRecue"),
      };
    case "refus":
      return {
        etat: o.etat,
        motif: texte(o.motif, "motif"),
        carte: o.carte === undefined || o.carte === null ? null : carte(o.carte, "carte"),
        prix: typeof o.prix === "number" ? o.prix : null,
        solde: typeof o.solde === "number" ? o.solde : null,
      };
    default:
      throw new AppelEchoue(NOM, `état inattendu : ${JSON.stringify(o.etat)}`);
  }
}

/** Ce que la base a besoin de savoir d'un geste. LA CARTE N'Y EST PAS :
 *  elle est écrite par la page, donc par n'importe qui, et la base lit
 *  le vrai Pokémon elle-même. */
export function argumentsDuGeste(g: Geste): Record<string, unknown> {
  switch (g.quoi) {
    case "annonce":
      return {
        quoi: g.quoi,
        sorte: g.sorte,
        pokemonId: g.pokemonId,
        prix: g.sorte === "vente" ? g.prix : null,
        voeuEspeceId: g.voeu.quoi === "espece" ? g.voeu.especeId : null,
        voeuNiveau: g.voeu.quoi === "espece" ? g.voeu.niveau : null,
        voeuType: g.voeu.quoi === "type" ? g.voeu.type : null,
        mot: g.mot,
      };
    case "propose":
      return { quoi: g.quoi, annonceId: g.annonceId, pokemonId: g.pokemonId };
    case "prend":
    case "retire":
      return { quoi: g.quoi, annonceId: g.annonceId };
    case "repond":
      return {
        quoi: g.quoi,
        propositionId: g.propositionId,
        propositionRang: g.propositionRang,
        reponse: g.reponse,
      };
  }
}

export class MarcheSupabase implements Marche {
  constructor(private readonly appeler: AppelSql) {}

  async traiter(p: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly rang: number;
    readonly forumUserId: number;
    readonly geste: Geste;
  }): Promise<VerdictDuMarche> {
    try {
      return verdictDuMarcheDepuis(
        await this.appeler(NOM, {
          sujetId: p.sujetId,
          messageId: p.messageId,
          rang: p.rang,
          forumUserId: p.forumUserId,
          ...argumentsDuGeste(p.geste),
        }),
      );
    } catch (e) {
      if (e instanceof AppelEchoue && /COMPTE_NON_LIE/.test(e.message)) {
        throw new CompteNonLie(p.forumUserId);
      }
      throw e;
    }
  }
}
