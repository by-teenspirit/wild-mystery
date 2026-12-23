// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/refuge.ts — le refuge de Rhode (0155)
//
//  La relève lit le mois, le garnit, note l'annonce, et fait adopter.
//  Tout ce qui revient de la base est relu : une forme inattendue LÈVE,
//  elle ne devient pas un refus inventé.
// ════════════════════════════════════════════════════════════════════

import type {
  AdoptionDemandee,
  CarteDuMarche,
  CarteDuRefuge,
  EtatDuRefuge,
  OffreAGarnir,
  OffreDuRefuge,
  Refuge,
  VerdictDuRefuge,
} from "../../application/ports.ts";
import { CompteNonLie } from "../../application/servir-une-commande.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

function objet(nom: string, v: unknown, quoi: string): Record<string, unknown> {
  if (v === null || typeof v !== "object" || Array.isArray(v)) {
    throw new AppelEchoue(nom, `${quoi} : objet attendu, reçu ${JSON.stringify(v)}`);
  }
  return v as Record<string, unknown>;
}

function entier(nom: string, v: unknown, quoi: string): number {
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new AppelEchoue(nom, `${quoi} : entier attendu, reçu ${JSON.stringify(v)}`);
  }
  return v;
}

function texte(nom: string, v: unknown, quoi: string): string {
  if (typeof v !== "string" || v === "") {
    throw new AppelEchoue(nom, `${quoi} : texte attendu, reçu ${JSON.stringify(v)}`);
  }
  return v;
}

const ou = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) ? v : null;

export function etatDuRefugeDepuis(recu: unknown): EtatDuRefuge {
  const nom = "refuge_etat";
  const o = objet(nom, recu, "état");
  if (!Array.isArray(o.offres)) throw new AppelEchoue(nom, "« offres » doit être une liste");
  return {
    mois: texte(nom, o.mois, "mois"),
    garni: o.garni === true,
    annonce: o.annonce === true,
    offres: o.offres.map((l, i): OffreDuRefuge => {
      const x = objet(nom, l, `offres[${i}]`);
      const palier = entier(nom, x.palier, `offres[${i}].palier`);
      if (palier < 1 || palier > 3) {
        throw new AppelEchoue(nom, `offres[${i}].palier : ${palier}`);
      }
      return {
        id: texte(nom, x.id, `offres[${i}].id`),
        palier: palier as 1 | 2 | 3,
        rang: entier(nom, x.rang, `offres[${i}].rang`),
        especeId: entier(nom, x.especeId, `offres[${i}].especeId`),
        espece: texte(nom, x.espece, `offres[${i}].espece`),
        niveau: entier(nom, x.niveau, `offres[${i}].niveau`),
        prix: entier(nom, x.prix, `offres[${i}].prix`),
      };
    }),
  };
}

const ADOPTER = "refuge_adopter";

function carteDuRefuge(v: unknown): CarteDuRefuge | null {
  if (v === undefined || v === null) return null;
  const o = objet(ADOPTER, v, "carte");
  return {
    especeId: entier(ADOPTER, o.especeId, "carte.especeId"),
    espece: texte(ADOPTER, o.espece, "carte.espece"),
    niveau: entier(ADOPTER, o.niveau, "carte.niveau"),
    prix: entier(ADOPTER, o.prix, "carte.prix"),
    palier: entier(ADOPTER, o.palier, "carte.palier"),
  };
}

function recue(v: unknown): CarteDuMarche & { readonly chromatique: boolean } {
  const o = objet(ADOPTER, v, "recu");
  return {
    especeId: entier(ADOPTER, o.especeId, "recu.especeId"),
    espece: texte(ADOPTER, o.espece, "recu.espece"),
    surnom: typeof o.surnom === "string" && o.surnom !== "" ? o.surnom : null,
    niveau: entier(ADOPTER, o.niveau, "recu.niveau"),
    chromatique: o.chromatique === true,
  };
}

export function verdictDuRefugeDepuis(recu: unknown): VerdictDuRefuge {
  const o = objet(ADOPTER, recu, "verdict");
  switch (o.etat) {
    case "adoption": {
      const place = objet(ADOPTER, o.ou, "ou");
      return {
        etat: "adoption",
        recu: recue(o.recu),
        prix: entier(ADOPTER, o.prix, "prix"),
        solde: entier(ADOPTER, o.solde, "solde"),
        ou: { equipe: place.equipe === true, boite: entier(ADOPTER, place.boite, "ou.boite") },
      };
    }
    case "refus":
      return {
        etat: "refus",
        motif: texte(ADOPTER, o.motif, "motif"),
        carte: carteDuRefuge(o.carte),
        par: typeof o.par === "string" && o.par !== "" ? o.par : null,
        palier: ou(o.palier),
        solde: ou(o.solde),
      };
    default:
      throw new AppelEchoue(ADOPTER, `état inattendu : ${JSON.stringify(o.etat)}`);
  }
}

export class RefugeSupabase implements Refuge {
  constructor(private readonly appeler: AppelSql) {}

  async etat(): Promise<EtatDuRefuge> {
    return etatDuRefugeDepuis(await this.appeler("refuge_etat", {}));
  }

  async garnir(mois: string, offres: readonly OffreAGarnir[]): Promise<boolean> {
    const recu = await this.appeler("refuge_garnir", { mois, offres });
    return objet("refuge_garnir", recu, "réponse").garni === true;
  }

  async annonce(mois: string): Promise<void> {
    await this.appeler("refuge_annonce", { mois });
  }

  async adopter(d: AdoptionDemandee): Promise<VerdictDuRefuge> {
    try {
      return verdictDuRefugeDepuis(await this.appeler(ADOPTER, { ...d }));
    } catch (e) {
      if (e instanceof AppelEchoue && /COMPTE_NON_LIE/.test(e.message)) {
        throw new CompteNonLie(d.forumUserId);
      }
      throw e;
    }
  }
}
