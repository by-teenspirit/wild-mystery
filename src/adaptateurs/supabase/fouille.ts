// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/fouille.ts
//
//  La file des réponses de fouille, et l'inscription de ce qu'une
//  fouille a donné (migration `0095`).
//
//  ── POURQUOI CE FICHIER SE MÉFIE AUTANT QUE SES VOISINS ─────────────
//
//  Parce que ce qu'il relit PART DANS UN SUJET. Un nom de zone manquant
//  écrirait « Tu fouilles  et ne trouves rien », une issue inconnue
//  produirait un encadré vide — et ce serait posté, lu, et marqué comme
//  fait. Mieux vaut lever et laisser la ligne en file : la tâche la
//  reprendra au passage suivant, une fois la cause corrigée.
//
//  ── CE QU'ON NE VÉRIFIE PAS, ET POURQUOI ────────────────────────────
//
//  `montant`, `objet` et `espece` sont FACULTATIFS, chacun pour son
//  issue : des Pokédollars n'ont pas d'objet, un objet n'a pas de
//  montant, et un fossile dont l'espèce est inconnue se dit quand même.
//  La contrainte qui les accorde est dans la base (0095) ; ici on les
//  lit tels quels, et le rédacteur sait se taire quand il n'a rien.
// ════════════════════════════════════════════════════════════════════

import { estUneRegion } from "../../domaine/breche.ts";
import { ISSUES } from "../../application/message-de-fouille.ts";
import type {
  FouilleEnAttente,
  FouilleResolue,
  FouillesDuJeu,
  FouillesEnAttente,
} from "../../application/ports.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

const FILE = "fouilles_a_poster";
const INSCRIRE = "fouille_inscrire";

function objet(valeur: unknown, quoi: string): Record<string, unknown> {
  if (valeur === null || typeof valeur !== "object" || Array.isArray(valeur)) {
    throw new AppelEchoue(FILE, `${quoi} : objet attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur as Record<string, unknown>;
}

function entier(valeur: unknown, quoi: string): number {
  if (typeof valeur !== "number" || !Number.isInteger(valeur)) {
    throw new AppelEchoue(FILE, `${quoi} : entier attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur;
}

function texte(valeur: unknown, quoi: string): string {
  if (typeof valeur !== "string" || valeur === "") {
    throw new AppelEchoue(FILE, `${quoi} : texte attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur;
}

/** Ce qui est facultatif : on rend `null` plutôt que `undefined`, pour
 *  que le rédacteur n'ait qu'un cas à tester. */
function texteOuRien(valeur: unknown): string | null {
  return typeof valeur === "string" && valeur !== "" ? valeur : null;
}

/** Une ligne de la file, relue. Exportée pour être éprouvée sans
 *  base — c'est la seule partie de ce fichier qui décide. */
export function fouilleDepuis(brut: unknown): FouilleEnAttente {
  const o = objet(brut, "fouille");
  const issue = o.issue;
  //  LA LISTE EST CELLE DU MESSAGE, elle n'est plus recopiée ici : la
  //  copie n'avait pas l'œuf, et la file entière aurait été refusée.
  if (typeof issue !== "string" || !(ISSUES as readonly string[]).includes(issue)) {
    throw new AppelEchoue(FILE, `issue inattendue : ${JSON.stringify(issue)}`);
  }
  const lue: FouilleEnAttente = {
    messageId: entier(o.messageId, "messageId"),
    sujetId: entier(o.sujetId, "sujetId"),
    mentionne: texte(o.mentionne, "mentionne"),
    essais: typeof o.essais === "number" ? o.essais : 0,
    //  LE NOM DE LA ZONE EST OBLIGATOIRE : c'est lui qui rattache la
    //  réponse au geste, dans un sujet qui contient dix messages.
    zone: texte(o.zone, "zone"),
    issue: issue as FouilleEnAttente["issue"],
    montant: typeof o.montant === "number" ? o.montant : null,
    objet: texteOuRien(o.objet),
    espece: texteOuRien(o.espece),
    ...(estUneRegion(o.region) ? { region: o.region } : {}),
  };
  //  CE QUE LA BASE GARANTIT DÉJÀ, ET QU'ON REVÉRIFIE QUAND MÊME : une
  //  issue qui donne quelque chose doit porter ce quelque chose. Un
  //  « Tu trouves : un objet. » posté dans un sujet ne se retire plus.
  if (lue.issue === "pokedollars" && !(typeof lue.montant === "number" && lue.montant > 0)) {
    throw new AppelEchoue(FILE, `pokedollars sans montant : ${JSON.stringify(brut)}`);
  }
  if (
    (lue.issue === "objet" || lue.issue === "morceau" || lue.issue === "fossile") &&
    lue.objet === null
  ) {
    throw new AppelEchoue(FILE, `${lue.issue} sans objet : ${JSON.stringify(brut)}`);
  }
  return lue;
}

export class FouillesSupabase implements FouillesEnAttente, FouillesDuJeu {
  constructor(private readonly appeler: AppelSql) {}

  async aPoster(combien: number): Promise<readonly FouilleEnAttente[]> {
    const recu = await this.appeler(FILE, { combien });
    if (!Array.isArray(recu)) {
      throw new AppelEchoue(FILE, `tableau attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu.map(fouilleDepuis);
  }

  async postee(messageId: number, posteMessageId: number): Promise<void> {
    await this.appeler("fouille_postee", {
      fouilleMessageId: messageId,
      messageId: posteMessageId,
    });
  }

  async echouee(messageId: number, erreur: string): Promise<number> {
    const recu = await this.appeler("fouille_a_echoue", {
      fouilleMessageId: messageId,
      erreur,
    });
    return typeof recu === "number" ? recu : 0;
  }

  async inscrire(f: FouilleResolue): Promise<void> {
    await this.appeler(INSCRIRE, {
      messageId: f.messageId,
      sujetId: f.sujetId,
      joueurId: f.joueurId,
      zoneId: f.zoneId,
      issue: f.issue,
      //  `null` EXPLICITE PLUTÔT QU'ABSENT : `p->>'montant'` rend nul
      //  dans les deux cas, mais une clé absente se lit comme un oubli
      //  quand on regarde la requête dans les journaux.
      montant: f.montant ?? null,
      objetId: f.objetId ?? null,
    });
  }
}
