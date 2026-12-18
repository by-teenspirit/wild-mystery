// ════════════════════════════════════════════════════════════════════
//  src/application/lire-la-pension.test.ts
//
//  **Cette tâche existe parce que le dépôt n'a jamais marché.** Ce que
//  ses essais gardent, c'est moins ce qu'elle fait que ce qu'elle ne
//  doit JAMAIS faire : avancer son curseur par-dessus un message
//  qu'elle n'a pas su traiter, et se taire quand elle ne sait pas où
//  lire.
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertStringIncludes } from "@std/assert";
import {
  type LectureDUnSujet,
  LireLaPension,
  type SujetsDePension,
} from "./lire-la-pension.ts";
import type { BilanDeLecture } from "./lire-les-nouveaux-messages.ts";
import type { CurseurDeSujet, ZoneSauvage } from "./ports.ts";

class SujetsFixes implements SujetsDePension {
  constructor(private readonly liste: readonly number[] | Error) {}
  sujets(): Promise<readonly number[]> {
    return this.liste instanceof Error
      ? Promise.reject(this.liste)
      : Promise.resolve(this.liste);
  }
}

class CurseurEspion implements CurseurDeSujet {
  readonly avances: { sujetId: number; jusqua: number }[] = [];
  constructor(private readonly depuis = 0) {}
  ou(): Promise<number> {
    return Promise.resolve(this.depuis);
  }
  avance(sujetId: number, dernierMessageId: number): Promise<void> {
    this.avances.push({ sujetId, jusqua: dernierMessageId });
    return Promise.resolve();
  }
}

type Vu = { zone: ZoneSauvage | null; sujetId: number; depuis: number };

/** Une lecture qui rend ce qu'on lui a dit, et note ce qu'on lui demande.
 *
 *  ELLE IMPLÉMENTE VRAIMENT LE PORT, sans transtypage de complaisance :
 *  c'est tout l'intérêt d'avoir réduit la dépendance à une méthode. Un
 *  essai qui ment sur ses types ne mesure pas le code qu'il prétend
 *  mesurer — et le garde-fou le refuse, à juste titre. */
class LectureQuiRend implements LectureDUnSujet {
  readonly vus: Vu[] = [];
  #i = 0;

  constructor(private readonly bilans: readonly (BilanDeLecture | Error)[]) {}

  executerSur(
    zone: ZoneSauvage | null,
    sujetId: number,
    depuis: number,
  ): Promise<BilanDeLecture> {
    this.vus.push({ zone, sujetId, depuis });
    const quoi = this.bilans[Math.min(this.#i++, this.bilans.length - 1)];
    return quoi instanceof Error ? Promise.reject(quoi) : Promise.resolve(quoi);
  }
}

function bilan(p: Partial<BilanDeLecture> = {}): BilanDeLecture {
  return { traitees: 0, erreurs: [], lignes: [], dernierLu: 0, ...p };
}

Deno.test("LE SUJET EST RELU SANS ZONE, DEPUIS SON CURSEUR", () => {
  //  ── LA ZONE EST `null`, ET C'EST TOUT LE POINT ───────────────────
  //
  //  t1028 vit dans /f14-samaragd, que la relève ne parcourt pas. En
  //  lui passant une zone, on prétendrait le contraire — et le jour où
  //  quelqu'un écrirait `fouiller` dans la pension, on le résoudrait
  //  contre une zone inventée.
  const tache = new LectureQuiRend([bilan({ traitees: 2, dernierLu: 15851 })]);
  const curseur = new CurseurEspion(15840);
  return new LireLaPension(new SujetsFixes([1028]), tache, curseur)
    .passer()
    .then((b) => {
      assertEquals(tache.vus, [{ zone: null, sujetId: 1028, depuis: 15840 }]);
      assertEquals(b, { sujets: 1, traitees: 2, erreurs: [] });
      assertEquals(curseur.avances, [{ sujetId: 1028, jusqua: 15851 }]);
    });
});

Deno.test("LE CURSEUR N'AVANCE PAS PAR-DESSUS UNE ERREUR", () => {
  //  Avancer malgré un incident sauterait DÉFINITIVEMENT le message
  //  qui a échoué : un dépôt perdu ne se repose pas, contrairement à
  //  une fouille qu'on peut relancer. C'est la règle que
  //  `ParcourirLesZones` s'est donnée le 19 novembre.
  const tache = new LectureQuiRend([
    bilan({ traitees: 1, dernierLu: 15851, erreurs: ["message 15851 : refusé"] }),
  ]);
  const curseur = new CurseurEspion(15840);
  return new LireLaPension(new SujetsFixes([1028]), tache, curseur)
    .passer()
    .then((b) => {
      assertEquals(curseur.avances, []);
      assertEquals(b.erreurs, ["message 15851 : refusé"]);
      //  LE SUJET COMPTE QUAND MÊME COMME RELU : il l'a été, et c'est
      //  l'erreur qui dit ce qui s'y est mal passé.
      assertEquals(b.sujets, 1);
    });
});

Deno.test("UN SUJET CALME NE FAIT PAS RECULER SON CURSEUR", () => {
  //  `dernierLu` vaut le curseur d'entrée quand rien n'a été lu. Sans
  //  la comparaison, on réécrirait le même nombre à chaque passage —
  //  inoffensif, mais une écriture pour rien toutes les cinq minutes.
  const tache = new LectureQuiRend([bilan({ dernierLu: 15840 })]);
  const curseur = new CurseurEspion(15840);
  return new LireLaPension(new SujetsFixes([1028]), tache, curseur)
    .passer()
    .then(() => assertEquals(curseur.avances, []));
});

Deno.test("NE PAS SAVOIR OÙ LIRE N'EST PAS LIRE ZÉRO MESSAGE", () => {
  //  ── LA LEÇON DU 17 DÉCEMBRE ──────────────────────────────────────
  //
  //  Un sujet sauté ressemblait à un sujet sans rien de neuf, et la
  //  relève s'est tue cinq heures. Ici, une liste de sujets illisible
  //  doit crier : sinon la pension s'éteint en silence, exactement
  //  comme elle l'a fait pendant des semaines.
  const tache = new LectureQuiRend([bilan()]);
  return new LireLaPension(
    new SujetsFixes(new Error("pensions_a_relire : 42P01")),
    tache,
    new CurseurEspion(),
  )
    .passer()
    .then((b) => {
      assertEquals(tache.vus, [], "on ne lit nulle part quand on ne sait pas où");
      assertEquals(b.sujets, 0);
      assertEquals(b.erreurs.length, 1);
      assertStringIncludes(b.erreurs[0], "liste des sujets illisible");
      assertStringIncludes(b.erreurs[0], "42P01");
    });
});

Deno.test("UN SUJET QUI TOMBE N'EMPORTE PAS LES AUTRES", () => {
  //  Il n'y en a qu'un aujourd'hui — la pension publique —, et c'est
  //  justement pour ça qu'on l'écrit maintenant : le jour où les
  //  gérances s'ouvriront, la première qui casse ne doit pas fermer
  //  la pension d'Aulne.
  const tache = new LectureQuiRend([
    new Error("le forum a répondu 503"),
    bilan({ traitees: 3, dernierLu: 900 }),
  ]);
  const curseur = new CurseurEspion(800);
  return new LireLaPension(new SujetsFixes([1028, 1099]), tache, curseur)
    .passer()
    .then((b) => {
      assertEquals(b.sujets, 1, "le second est passé");
      assertEquals(b.traitees, 3);
      assertEquals(curseur.avances, [{ sujetId: 1099, jusqua: 900 }]);
      assertEquals(b.erreurs.length, 1);
      assertStringIncludes(b.erreurs[0], "pension t1028");
      assertStringIncludes(b.erreurs[0], "503");
    });
});

Deno.test("AUCUN SUJET DE PENSION : RIEN À FAIRE, ET RIEN À DIRE", () => {
  //  Une pension fermée est un état normal, pas une panne. Crier ici
  //  remplirait le journal toutes les cinq minutes — et un journal
  //  qu'on n'ouvre plus ne sert à rien, ce qui est exactement comment
  //  `staff : LISTE_VIDE` a tenu des jours.
  const tache = new LectureQuiRend([bilan()]);
  return new LireLaPension(new SujetsFixes([]), tache, new CurseurEspion())
    .passer()
    .then((b) => {
      assertEquals(tache.vus, []);
      assertEquals(b, { sujets: 0, traitees: 0, erreurs: [] });
    });
});
