// ════════════════════════════════════════════════════════════════════
//  src/contrat/duel.supabase.test.ts
//
//  UN DUEL ENTIER, DU DÉFI AU K.O., CONTRE UN VRAI POSTGRESQL.
//
//  « je peux pas tester les combats entre dresseurs, est-ce que tu peux
//  vérifier ? » — 24 décembre. Il faut deux comptes pour jouer un duel,
//  et Callista n'en a qu'un sous la main.
//
//  Ce fichier joue les deux dresseurs avec LES VRAIS CAS D'USAGE de la
//  relève (`JouerUnTour`, `PosterLesRencontres`, `PosterLesTours`) et
//  LES VRAIS ADAPTATEURS de la base. Seul le forum est remplacé : les
//  messages postés sont gardés en mémoire, pour qu'on les relise.
//
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { DuelsSupabase } from "../adaptateurs/supabase/duels.ts";
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import {
  CartesDeRencontreSupabase,
  CombatsSupabase,
  DefisSupabase,
  ToursSupabase,
} from "../adaptateurs/supabase/combat.ts";
import { TableDesTypesEnFichier } from "../adaptateurs/faune/types.ts";
import { JouerUnTour } from "../application/jouer-un-tour.ts";
import { PosterLesRencontres } from "../application/poster-les-rencontres.ts";
import { PosterLesTours } from "../application/poster-les-tours.ts";
import type { Action } from "../domaine/action.ts";
import type { JournalDeReleve, PosteurSurForum, Signataire } from "../application/ports.ts";
import { appelPsql } from "./appel-psql.ts";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const SUJET = 915900;
const JAKE = "dddd1590-0000-0000-0000-000000000001";
const ERIN = "dddd1590-0000-0000-0000-000000000002";
const COMPTE = { [JAKE]: 915901, [ERIN]: 915902 } as Record<string, number>;
const PSEUDO = { [JAKE]: "Jake", [ERIN]: "Erin" } as Record<string, string>;

async function psql(url: string, sql: string): Promise<string> {
  const { code, stdout, stderr } = await new Deno.Command("psql", {
    args: [url, "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
    stdout: "piped",
    stderr: "piped",
  }).output();
  if (code !== 0) throw new Error(new TextDecoder().decode(stderr));
  return new TextDecoder().decode(stdout).trim();
}

const MENAGE = `
  delete from combat where sujet_id = ${SUJET};
  delete from defi where sujet_id = ${SUJET};
  delete from pokemon where joueur_id in ('${JAKE}', '${ERIN}');
  delete from joueur where id in ('${JAKE}', '${ERIN}');`;

async function semer(url: string): Promise<void> {
  await psql(url, MENAGE);
  await psql(
    url,
    `insert into joueur (id, forum_user_id, pseudo, palier, pokedollars) values
       ('${JAKE}', 915901, 'Jake', 1, 500), ('${ERIN}', 915902, 'Erin', 1, 500);
     insert into pokemon (joueur_id, espece_id, niveau, emplacement, position, boite_no, origine) values
       ('${JAKE}', 4, 12, 'equipe', 1, 1, 'starter'),
       ('${JAKE}', 25, 9, 'equipe', 2, 1, 'capture'),
       ('${ERIN}', 7, 11, 'equipe', 1, 1, 'starter'),
       ('${ERIN}', 16, 8, 'equipe', 2, 1, 'capture');
     select poser_les_capacites(id) from pokemon where joueur_id in ('${JAKE}', '${ERIN}');`,
  );
}

type Poste = { sujet: number; qui: string; texte: string };

type Banc = {
  readonly postes: Poste[];
  readonly combats: CombatsSupabase;
  readonly defis: DefisSupabase;
  readonly duels: DuelsSupabase;
  readonly jouer: JouerUnTour;
  readonly cartes: PosterLesRencontres;
  readonly tours: PosterLesTours;
};

function monter(url: string): Banc {
  const appeler = appelPsql({ url });
  const postes: Poste[] = [];
  const forum: PosteurSurForum = {
    repondre: (sujet: number, qui: string, texte: string) => {
      //  SEULS LES MESSAGES DE CE SUJET : la base des essais en a d'autres.
      if (sujet === SUJET) postes.push({ sujet, qui, texte });
      return Promise.resolve(900000 + postes.length);
    },
  };
  const signataire: Signataire = {
    empreinte: async (t: string) =>
      new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))),
  };
  const journal: JournalDeReleve = {
    dernierPassage: () => Promise.resolve(null),
    noter: () => Promise.resolve(),
  };
  const combats = new CombatsSupabase(appeler);
  const duels = new DuelsSupabase(appeler);
  return {
    postes,
    combats,
    duels,
    defis: new DefisSupabase(appeler),
    jouer: new JouerUnTour(
      combats,
      new TableDesTypesEnFichier((p) => Deno.readTextFile(p)),
      { heureLocaleDe: () => Promise.resolve(12) },
      duels,
    ),
    cartes: new PosterLesRencontres(
      new CartesDeRencontreSupabase(appeler),
      forum,
      signataire,
      journal,
      "/racine/",
      10,
      null,
      duels,
    ),
    tours: new PosterLesTours(
      new ToursSupabase(appeler),
      forum,
      signataire,
      journal,
      "/racine/",
    ),
  };
}

Deno.test({
  name: "duel réel · défi, acceptation, coups alternés jusqu'au K.O., par la vraie relève",
  ignore: CIBLE !== "postgres" || PGURL === undefined,
  async fn(): Promise<void> {
    const url = PGURL as string;
    await semer(url);
    try {
      const m = monter(url);
      const journal: string[] = [];

      //  ── 1 · LE DÉFI ET L'ACCEPTATION ─────────────────────────────
      const defi = await m.defis.lancer({ sujetId: SUJET, messageId: 1, joueurId: JAKE });
      assertEquals(defi.ouvert, true, JSON.stringify(defi));
      const soi = await m.defis.accepter({ sujetId: SUJET, messageId: 2, joueurId: JAKE });
      assertEquals([soi.ouvert, soi.raison], [false, "C_EST_LE_TIEN"]);
      const duel = await m.defis.accepter({ sujetId: SUJET, messageId: 3, joueurId: ERIN });
      assertEquals(
        [duel.ouvert, duel.defieur, duel.adverse],
        [true, JAKE, ERIN],
        JSON.stringify(duel),
      );

      //  ── 2 · LA CARTE DU DUEL ─────────────────────────────────────
      const cartes = await m.cartes.executer();
      assertEquals(cartes.erreurs, [], JSON.stringify(cartes.erreurs));
      assertEquals(m.postes.length, 1, "une carte de duel");
      journal.push(`carte → @${m.postes[0].qui}`);
      assertStringIncludes(m.postes[0].texte, "Salamèche");
      assertStringIncludes(m.postes[0].texte, "Carapuce");

      //  ── 3 · LES COUPS, CHACUN SON TOUR ───────────────────────────
      let message = 10;
      let refusHorsTour = 0;
      //  DEUX CONTRE DEUX (0159) : le premier K.O. n'est plus la fin, et
      //  le duel dépasse la borne des cinq tours d'un sauvage.
      for (let i = 0; i < 200; i++) {
        const etat = await m.combats.pourJouer(SUJET, JAKE);
        if (etat === null) break;
        const qui = etat.aQui as string;
        const autre = qui === JAKE ? ERIN : JAKE;

        //  L'AUTRE ESSAIE D'ABORD DE JOUER À SA PLACE : refusé, rien ne bouge.
        const avant = etat.tour;
        //  `combattant` est TOUJOURS le camp du défieur, `sauvage` celui d'en face.
        const camp = (
          e: typeof etat,
          j: string,
        ) => (e.joueurId === j ? e.combattant : e.sauvage);
        const capAutre = camp(etat, autre)?.capacites[0]?.id;
        if (i < 3 && capAutre !== undefined) {
          const err: string[] = [];
          await m.jouer.executer(
            {
              sujetId: SUJET,
              messageId: message++,
              auteurId: COMPTE[autre],
              auteurPseudo: PSEUDO[autre],
              action: { type: "attaquer", capacite: capAutre },
            },
            { type: "attaquer", capacite: capAutre },
            autre,
            err,
          );
          assert(err.some((e) => e.includes("pas ton tour")), JSON.stringify(err));
          assertEquals((await m.combats.pourJouer(SUJET, JAKE))?.tour, avant);
          refusHorsTour += 1;
        }

        const capacites = camp(etat, qui)?.capacites ?? [];
        assert(capacites.length > 0, `pas de capacité pour ${PSEUDO[qui]}`);
        const action: Action = { type: "attaquer", capacite: capacites[0].id };
        const err: string[] = [];
        const r = await m.jouer.executer(
          {
            sujetId: SUJET,
            messageId: message++,
            auteurId: COMPTE[qui],
            auteurPseudo: PSEUDO[qui],
            action,
          },
          action,
          qui,
          err,
        );
        assertEquals(err, [], `tour ${avant + 1} de ${PSEUDO[qui]} : ${JSON.stringify(err)}`);
        const apres = await m.combats.pourJouer(SUJET, qui);
        journal.push(
          `tour ${avant + 1} · ${PSEUDO[qui]} · ${
            r.evenements.map((e) => e.type).join(",")
          } · ` +
            (apres === null
              ? "FIN"
              : `PV ${apres.combattant?.pv}/${apres.sauvage.pv} → à ${
                PSEUDO[apres.aQui as string]
              }`),
        );
        if (apres !== null) assertEquals(apres.aQui, autre, "LA MAIN PASSE À L'AUTRE");
      }
      assert(refusHorsTour > 0);

      //  ── 4 · LA FIN, EN BASE ──────────────────────────────────────
      const fin = JSON.parse(
        await psql(
          url,
          `select row_to_json(c) from (select etat, tour, pv_pokemon, pv_sauvage, joueur_id, adverse_joueur_id
           from combat where sujet_id = ${SUJET}) c`,
        ),
      );
      journal.push(`fin : ${JSON.stringify(fin)}`);
      assert(["victoire", "defaite"].includes(fin.etat), JSON.stringify(fin));
      //  TOUTE L'ÉQUIPE : au moment de la fin, les DEUX engagés du côté
      //  perdant sont à terre dans le sujet, pas seulement le dernier.
      const perdant = fin.etat === "victoire" ? ERIN : JAKE;
      const aTerre = await psql(
        url,
        `select count(*) from pv_du_sujet s join pokemon p on p.id = s.pokemon_id
          where s.sujet_id = ${SUJET} and p.joueur_id = '${perdant}' and s.pv = 0`,
      );
      assertEquals(aTerre, "2", "les deux Pokémon du perdant sont à terre");
      const entrees = await psql(
        url,
        `select count(*) from combat_tour t join combat c on c.id = t.combat_id
          where c.sujet_id = ${SUJET} and t.recit ? 'entree'`,
      );
      assert(Number(entrees) >= 1, "au moins un Pokémon est entré après un K.O.");

      //  ── 5 · LES MESSAGES DU MAÎTRE DU JEU ────────────────────────
      //  LA RELÈVE POSTE DIX TOURS PAR PASSAGE : on passe jusqu'à ce
      //  que la file soit vide, comme le feraient ses passages successifs.
      for (let passe = 0; passe < 30; passe++) {
        const tours = await m.tours.executer();
        assertEquals(tours.erreurs, [], JSON.stringify(tours.erreurs));
        if (tours.publies.length === 0) break;
      }
      journal.push(`${m.postes.length - 1} tours postés`);
      //  CHAQUE MESSAGE MENTIONNE CELUI DONT C'EST LE TOUR : Erin après
      //  un coup de Jake, Jake après un coup d'Erin. Ils alternent.
      const mentions = m.postes.slice(1).map((p) => p.qui);
      mentions.forEach((qui, i) =>
        assertEquals(qui, i % 2 === 0 ? PSEUDO[ERIN] : PSEUDO[JAKE], `message ${i + 1}`)
      );
      //  ET PLUS UN SEUL MESSAGE ÉCRIT COMME UN COMBAT SAUVAGE.
      assert(
        !m.postes.some((p) => /pokémon sauvage|Combat avec un/i.test(p.texte)),
        "un duel n'a pas de sauvage",
      );
      //  LE MAÎTRE DU JEU ANNONCE CHAQUE ENTRÉE, et le dernier message
      //  nomme le vainqueur.
      const textes = m.postes.map((p) => p.texte);
      console.log(
        "DBG",
        textes.filter((t) => t.includes("K.O.")).map((t) =>
          t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 400)
        ),
      );
      assertEquals(
        textes.filter((t) => t.includes(" au combat. À ")).length,
        Number(entrees),
        "une annonce par entrée",
      );
      assertStringIncludes(textes.at(-1) ?? "", "remporte le duel");
      console.log(journal.join("\n"));
    } finally {
      await psql(url, MENAGE);
    }
  },
});

Deno.test({
  name: "duel réel · chacun change de Pokémon, et en face c'est bien le nouveau ; puis forfait",
  ignore: CIBLE !== "postgres" || PGURL === undefined,
  async fn(): Promise<void> {
    const url = PGURL as string;
    await semer(url);
    try {
      const m = monter(url);
      await m.defis.lancer({ sujetId: SUJET, messageId: 1, joueurId: JAKE });
      await m.defis.accepter({ sujetId: SUJET, messageId: 2, joueurId: ERIN });
      const jouer = async (message: number, qui: string, action: Action) => {
        const err: string[] = [];
        await m.jouer.executer(
          {
            sujetId: SUJET,
            messageId: message,
            auteurId: COMPTE[qui],
            auteurPseudo: PSEUDO[qui],
            action,
          },
          action,
          qui,
          err,
        );
        assertEquals(err, [], `${PSEUDO[qui]} : ${JSON.stringify(err)}`);
        return (await m.combats.pourJouer(SUJET, JAKE))!;
      };

      //  JAKE, LE DÉFIEUR, envoie Pikachu : son camp est `combattant`.
      let e = await jouer(10, JAKE, { type: "changer", position: 2 });
      assertEquals([e.combattant?.nom, e.sauvage.nom, e.aQui], ["Pikachu", "Carapuce", ERIN]);

      //  ERIN, CELLE QUI A ACCEPTÉ, envoie Roucool : son camp est `sauvage`.
      //  Avant la 0156, la base disait encore « Carapuce ».
      e = await jouer(11, ERIN, { type: "changer", position: 2 });
      assertEquals([e.combattant?.nom, e.sauvage.nom, e.sauvage.niveau], [
        "Pikachu",
        "Roucool",
        8,
      ]);
      assertEquals(e.sauvage.types, ["normal", "vol"]);

      //  ET LA FRAPPE SUIVANTE VISE ROUCOOL : le récit le nomme.
      const cap = e.combattant!.capacites[0].id;
      await jouer(12, JAKE, { type: "attaquer", capacite: cap });
      const tours = await m.tours.executer();
      assertEquals(tours.erreurs, [], JSON.stringify(tours.erreurs));
      assert(
        m.postes.some((p) => p.texte.includes("Roucool")),
        "le Maître du Jeu nomme Roucool",
      );

      //  ERIN DÉCLARE FORFAIT : Jake gagne, dans le repère du défieur.
      await jouer(13, ERIN, { type: "fuir" });
      assertEquals(
        await psql(url, `select etat from combat where sujet_id = ${SUJET}`),
        "victoire",
      );
    } finally {
      await psql(url, MENAGE);
    }
  },
});

Deno.test({
  name: "duel réel · autant de chaque côté : le troisième de Erin n'entre pas",
  ignore: CIBLE !== "postgres" || PGURL === undefined,
  async fn(): Promise<void> {
    const url = PGURL as string;
    await semer(url);
    await psql(
      url,
      `insert into pokemon (joueur_id, espece_id, niveau, emplacement, position, boite_no, origine)
         values ('${ERIN}', 1, 7, 'equipe', 3, 1, 'capture');
       select poser_les_capacites(id) from pokemon where joueur_id = '${ERIN}' and position = 3;`,
    );
    try {
      const m = monter(url);
      await m.defis.lancer({ sujetId: SUJET, messageId: 1, joueurId: JAKE });
      await m.defis.accepter({ sujetId: SUJET, messageId: 2, joueurId: ERIN });
      assertEquals(
        await psql(url, `select par_camp from combat where sujet_id = ${SUJET}`),
        "2",
        "Jake en a deux, Erin trois : deux chacun",
      );
      //  JAKE FRAPPE, puis ERIN TENTE SON TROISIÈME : refusé, en mots.
      const e = (await m.combats.pourJouer(SUJET, JAKE))!;
      const cap = e.combattant!.capacites[0].id;
      await m.jouer.executer(
        {
          sujetId: SUJET,
          messageId: 10,
          auteurId: COMPTE[JAKE],
          auteurPseudo: "Jake",
          action: { type: "attaquer", capacite: cap },
        },
        { type: "attaquer", capacite: cap },
        JAKE,
        [],
      );
      const err: string[] = [];
      await m.jouer.executer(
        {
          sujetId: SUJET,
          messageId: 11,
          auteurId: COMPTE[ERIN],
          auteurPseudo: "Erin",
          action: { type: "changer", position: 3 },
        },
        { type: "changer", position: 3 },
        ERIN,
        err,
      );
      assertEquals(err.length, 1);
      assertStringIncludes(err[0], "n'est pas engagé dans ce duel");
      assertEquals(await psql(url, `select tour from combat where sujet_id = ${SUJET}`), "1");
      //  SON DEUXIÈME, LUI, ENTRE.
      const ok: string[] = [];
      await m.jouer.executer(
        {
          sujetId: SUJET,
          messageId: 12,
          auteurId: COMPTE[ERIN],
          auteurPseudo: "Erin",
          action: { type: "changer", position: 2 },
        },
        { type: "changer", position: 2 },
        ERIN,
        ok,
      );
      assertEquals(ok, []);
    } finally {
      await psql(url, MENAGE);
    }
  },
});

Deno.test({
  name: "duel réel · un combat en 2v2 entier, deux gestes par tour, jusqu'au dernier Pokémon",
  ignore: CIBLE !== "postgres" || PGURL === undefined,
  async fn(): Promise<void> {
    const url = PGURL as string;
    await semer(url);
    try {
      const m = monter(url);
      const defi = await m.defis.lancer({
        sujetId: SUJET,
        messageId: 1,
        joueurId: JAKE,
        contre: COMPTE[ERIN],
        format: 2,
      });
      assertEquals([defi.ouvert, defi.contre], [true, ERIN], JSON.stringify(defi));
      const duel = await m.defis.accepter({ sujetId: SUJET, messageId: 2, joueurId: ERIN });
      assertEquals(duel.ouvert, true, JSON.stringify(duel));

      assertEquals((await m.cartes.executer()).erreurs, []);
      for (const nom of ["Salamèche", "Pikachu", "Carapuce", "Roucool"]) {
        assertStringIncludes(m.postes[0].texte, nom);
      }

      let message = 10;
      const gagne: Record<string, Set<string>> = { [JAKE]: new Set(), [ERIN]: new Set() };
      let fini = false;
      for (let i = 0; i < 100 && !fini; i++) {
        const d = await m.duels.double(duel.combatId!, JAKE);
        assert(d !== null);
        const cote = d.aQui === JAKE ? "joueur" as const : "adverse" as const;
        const geste = (place: 0 | 1) => {
          const e = d.camps[cote].find((x) => x.pokemonId === d.places[cote][place]);
          return e === undefined || e.pv === 0 ? null : {
            quoi: "attaque" as const,
            capacite: e.capacites[0].id,
            cible: (place + 1) as 1 | 2,
          };
        };
        const jouer = async (action: Action) => {
          const err: string[] = [];
          const r = await m.jouer.executer(
            {
              sujetId: SUJET,
              messageId: message++,
              auteurId: COMPTE[d.aQui],
              auteurPseudo: PSEUDO[d.aQui],
              action,
            },
            action,
            d.aQui,
            err,
          );
          return { r, err };
        };
        if (i === 0) {
          //  UN SEUL GESTE NE SUFFIT PAS : l'attaque d'un 1v1 est refusée.
          const { err } = await jouer({ type: "attaquer", capacite: 1 });
          assert(err[0].includes("2v2"), JSON.stringify(err));
        }
        const { r, err } = await jouer({ type: "double", un: geste(0), deux: geste(1) });
        assertEquals(err, []);
        for (const e of r.evenements) if (e.type === "xp") gagne[d.aQui].add(e.pokemonId);
        const etat = await psql(url, `select etat from combat where id = '${duel.combatId}'`);
        fini = etat !== "ouvert";
      }
      assert(fini, "le combat se termine");
      assertEquals([gagne[JAKE].size, gagne[ERIN].size], [2, 2], "toute l'équipe gagne");

      for (let passe = 0; passe < 30; passe++) {
        const tours = await m.tours.executer();
        assertEquals(tours.erreurs, []);
        if (tours.publies.length === 0) break;
      }
      const dernier = m.postes.at(-1)!.texte;
      assertStringIncludes(dernier, "remporte le combat");
      assertStringIncludes(dernier, "à la clôture du sujet");
      assertEquals(m.postes[1].qui, "Erin", "le premier tour s'adresse à l'autre");
    } finally {
      await psql(url, MENAGE);
    }
  },
});
