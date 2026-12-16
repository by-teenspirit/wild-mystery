// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/fossile.ts
//
//  La file des analyses de fossiles, et le verdict de `rendre_fossile`
//  (migrations `0016` puis `0017`).
//
//  ── TOUT LE TRAVAIL DE CE FICHIER EST DE SE MÉFIER ──────────────────
//
//  Même raison qu'ailleurs, avec une conséquence plus lourde : un
//  verdict mal relu ferait annoncer « Amonistar, niveau 15 » à un joueur
//  dont le fossile vient d'être consommé pour autre chose, ou écrirait
//  « undefined » dans un message qui ne peut plus être retiré. Chaque
//  champ est donc vérifié, et on lève un `AppelEchoue` nommé plutôt que
//  de laisser passer.
//
//  ── `deja` ABSENT VAUT FAUX ─────────────────────────────────────────
//
//  Comme pour la boutique, et le défaut va dans le même sens : le croire
//  vrai à tort ferait disparaître une réanimation des comptes du
//  journal, le croire faux à tort n'en gonfle qu'un chiffre.
//
//  ── UNE ANALYSE SANS `sujetId` N'ARRIVE PAS JUSQU'ICI ───────────────
//
//  `analyses_a_annoncer` les écarte en SQL : il n'y a nulle part où
//  poster leur réponse, et la rendre ferait échouer la tâche à chaque
//  passage sans espoir. On vérifie quand même le champ, parce qu'une
//  colonne qui devient nulle est exactement le genre de changement qu'on
//  découvre par un message vide.
// ════════════════════════════════════════════════════════════════════

import type {
  AnalyseAAnnoncer,
  CurseurDeSujet,
  DemandesDeFossile,
  Fossiles,
  VerdictDeFossile,
} from "../../application/ports.ts";
import type { Reveil } from "../../domaine/fossile.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

const FILE = "analyses_a_annoncer";
const RENDRE = "rendre_fossile";

function objet(valeur: unknown, nom: string, quoi: string): Record<string, unknown> {
  if (valeur === null || typeof valeur !== "object" || Array.isArray(valeur)) {
    throw new AppelEchoue(nom, `${quoi} : objet attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur as Record<string, unknown>;
}

function entier(valeur: unknown, nom: string, quoi: string): number {
  if (typeof valeur !== "number" || !Number.isInteger(valeur)) {
    throw new AppelEchoue(nom, `${quoi} : entier attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur;
}

function texte(valeur: unknown, nom: string, quoi: string): string {
  if (typeof valeur !== "string" || valeur === "") {
    throw new AppelEchoue(nom, `${quoi} : texte attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur;
}

/** Le verdict, relu champ par champ. Exportée pour être testée sans
 *  base : c'est la seule partie de ce fichier qui contient une
 *  décision. */
export function verdictDepuis(recu: unknown): VerdictDeFossile {
  const o = objet(recu, RENDRE, "verdict");
  const etat = o.etat;
  const analyseId = texte(o.analyseId, RENDRE, "analyseId");
  const deja = o.deja === true;

  if (etat === "rendue") {
    return {
      etat,
      analyseId,
      especeId: entier(o.especeId, RENDRE, "especeId"),
      //  LE NOM DE L'ESPÈCE VA DANS LE MESSAGE. Sans lui, le joueur lit
      //  « → , niveau 5 » et vient demander ce qu'il a obtenu.
      espece: texte(o.espece, RENDRE, "espece"),
      //  LE NIVEAU VIENT DE LA BASE, et plus d'une constante de notre
      //  côté : le 4 décembre les deux disaient 15 et 5. On exige
      //  l'entier plutôt que de retomber sur une valeur par défaut —
      //  un message qui annonce le mauvais niveau ne se retire pas.
      niveau: entier(o.niveau, RENDRE, "niveau"),
      sexe: o.sexe === "m" || o.sexe === "f" ? o.sexe : "inconnu",
      chromatique: o.chromatique === true,
      //  `boite` EST LE REPLI, parce que c'est le cas le moins
      //  surprenant : un joueur qui cherche dans sa boîte et le trouve
      //  dans son équipe le voit tout de suite ; l'inverse l'envoie
      //  croire qu'il n'a rien reçu.
      ou: o.ou === "equipe" ? "equipe" : "boite",
      //  LA BOÎTE, QUAND LA 0124 L'A MISE DANS LE VERDICT. Les
      //  verdicts d'avant n'ont pas ce champ, et une annonce rejouée
      //  les relit tels quels : `undefined` plutôt qu'un 1 inventé,
      //  et la carte se tait alors sur le numéro.
      boite: Number.isSafeInteger(o.boite) && (o.boite as number) > 0
        ? o.boite as number
        : undefined,
      deja,
    };
  }
  if (etat === "refusee") {
    return {
      etat,
      analyseId,
      motif: texte(o.motif, RENDRE, "motif"),
      detail: texte(o.detail, RENDRE, "detail"),
      deja,
    };
  }
  if (etat === "impossible") {
    return {
      etat,
      analyseId,
      motif: texte(o.motif, RENDRE, "motif"),
      detail: texte(o.detail, RENDRE, "detail"),
    };
  }
  //  `en_attente` en fait partie : la fonction ne doit JAMAIS rendre une
  //  analyse qu'elle laisse sans verdict. Si ça arrive, c'est une
  //  version d'avant `0013` qui est revenue, et celle-là annulait ses
  //  refus.
  throw new AppelEchoue(RENDRE, `état inattendu : ${JSON.stringify(etat)}`);
}

/** Une ligne de la file, relue. Exportée pour la même raison. */
export function analyseDepuis(brut: unknown): AnalyseAAnnoncer {
  const o = objet(brut, FILE, "analyse");
  return {
    analyseId: texte(o.analyseId, FILE, "analyseId"),
    sujetId: entier(o.sujetId, FILE, "sujetId"),
    messageId: entier(o.messageId, FILE, "messageId"),
    //  LE RANG, DEPUIS LA 0116. Un par défaut pour les analyses
    //  d'avant le panier, qui n'en portaient pas : elles sont seules
    //  dans leur message, donc leur rang ne peut être que le premier.
    rang: o.rang === null || o.rang === undefined ? 1 : entier(o.rang, FILE, "rang"),
    pseudo: texte(o.pseudo, FILE, "pseudo"),
    fossile: texte(o.fossile, FILE, "fossile"),
    //  NULL EST UNE RÉPONSE VALABLE : aucune espèce rattachée, donc
    //  rien à tirer et un verdict `impossible` qui vient. On n'exige
    //  donc pas l'entier — mais on refuse tout ce qui n'est ni l'un
    //  ni l'autre, parce qu'une espèce mal relue ferait tirer le sexe
    //  sur le taux de genre d'un autre pokémon.
    especeId: o.especeId === null || o.especeId === undefined
      ? null
      : entier(o.especeId, FILE, "especeId"),
    //  LE CODE EST OBLIGATOIRE : c'est lui qui pose le marqueur, donc
    //  lui qui permet de reconnaître un message déjà posté. Une analyse
    //  sans code ferait publier un doublon à chaque coupure.
    code: texte(o.code, FILE, "code"),
    essais: typeof o.essais === "number" ? o.essais : 0,
  };
}

export class FossilesSupabase implements Fossiles {
  constructor(private readonly appeler: AppelSql) {}

  async aAnnoncer(limite: number): Promise<readonly AnalyseAAnnoncer[]> {
    const recu = await this.appeler(FILE, { combien: limite });
    if (!Array.isArray(recu)) {
      throw new AppelEchoue(FILE, `tableau attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu.map(analyseDepuis);
  }

  async rendre(analyseId: string, reveil?: Reveil): Promise<VerdictDeFossile> {
    //  LE RÉVEIL EST FACULTATIF et c'est voulu : une analyse dont on ne
    //  connaît pas l'espèce (`FOSSILE_SANS_ESPECE`) n'a rien à tirer, et
    //  l'appel doit quand même partir pour que la base dise `impossible`.
    //  Sans réveil, la `0105` retombe sur « inconnu, pas chromatique,
    //  pas de talent » — ce qui n'arrive jamais sur un fossile rendu.
    return verdictDepuis(
      await this.appeler(
        RENDRE,
        reveil === undefined ? { analyseId } : {
          analyseId,
          sexe: reveil.sexe,
          chromatique: reveil.chromatique,
          talentId: reveil.talentId,
        },
      ),
    );
  }

  async annoncee(analyseId: string, messageId: number): Promise<void> {
    await this.appeler("analyse_annoncee", { analyseId, messageId });
  }

  async echouee(analyseId: string, erreur: string): Promise<number> {
    const recu = await this.appeler("analyse_annonce_echouee", { analyseId, erreur });
    return typeof recu === "number" ? recu : 0;
  }
}

// ── le comptoir ─────────────────────────────────────────────────────

/** La mise en file d'une analyse, par `demander_une_analyse`.
 *
 *  ELLE NE REND RIEN, et c'est voulu. La fonction SQL rend bien quelque
 *  chose — l'identifiant de l'analyse, et un `deja` quand le même rang
 *  du même message a déjà été demandé — mais le comptoir n'en fait rien
 *  et ne doit pas commencer. Ce qu'il a à savoir, c'est si l'appel est
 *  passé ; ce qui reste à faire appartient à `RendreLesFossiles`.
 *
 *  Un appel qui échoue LÈVE, et c'est ce qui fait piétiner le curseur
 *  du sujet : le passage suivant relira le message. */
export class DemandesSupabase implements DemandesDeFossile {
  constructor(private readonly appeler: AppelSql) {}

  async demander(d: {
    readonly objetId: number;
    readonly objetId2: number | null;
    readonly messageId: number;
    readonly sujetId: number;
    readonly forumUserId: number;
    readonly code: string;
    readonly rang: number;
  }): Promise<void> {
    await this.appeler("demander_une_analyse", {
      objetId: d.objetId,
      //  `null` ET NON L'ABSENCE : la fonction lit `nullif(p->>'objetId2',
      //  '')`, donc une clef manquante et une clef nulle se valent pour
      //  elle. On passe la nulle, qui dit explicitement « pas de
      //  seconde moitié » plutôt que de laisser deviner.
      objetId2: d.objetId2,
      messageId: d.messageId,
      sujetId: d.sujetId,
      //  SANS LUI, `demander_une_analyse` lève `COMPTE_NON_LIE null` :
      //  c'est par le compte du forum qu'elle retrouve le joueur. Il
      //  manquait jusqu'au 12 décembre, et aucune demande n'aurait
      //  abouti.
      forumUserId: d.forumUserId,
      code: d.code,
      rang: d.rang,
    });
  }
}

/** Jusqu'où la relève a lu un sujet.
 *
 *  Calque de `SuiviSupabase`, sur `releve_sujet` plutôt que `releve` :
 *  un numéro de forum et un numéro de sujet peuvent être le même nombre
 *  sans désigner la même chose. */
export class CurseurSupabase implements CurseurDeSujet {
  constructor(private readonly appeler: AppelSql) {}

  async ou(sujetId: number): Promise<number> {
    const nom = "releve_sujet_suivi";
    const recu = await this.appeler(nom, { sujetId });
    if (typeof recu !== "object" || recu === null) {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const dernier = (recu as Record<string, unknown>).dernierMessage;
    if (typeof dernier !== "number" || !Number.isInteger(dernier) || dernier < 0) {
      throw new AppelEchoue(nom, `dernierMessage illisible : ${JSON.stringify(dernier)}`);
    }
    return dernier;
  }

  async avance(sujetId: number, dernierMessageId: number): Promise<void> {
    await this.appeler("releve_sujet_avancer", { sujetId, dernierMessage: dernierMessageId });
  }
}
