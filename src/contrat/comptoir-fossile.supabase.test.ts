// ════════════════════════════════════════════════════════════════════
//  src/contrat/comptoir-fossile.supabase.test.ts
//
//  LE COMPTOIR CONTRE UNE VRAIE BASE : ce que `RecevoirLesFossiles`
//  lit dans un sujet finit-il réellement en demandes d'analyse, et le
//  curseur se tient-il ?
//
//  ── POURQUOI CE FICHIER EXISTE ───────────────────────────────────────
//
//  Le comptoir était écrit, testé et commité le 11 décembre, et
//  **appelé par rien** jusqu'au 12. Ses essais unitaires le mesurent
//  contre des doublures ; `fossile.supabase.test.ts` mesure les
//  fonctions SQL en les appelant à la main. Entre les deux, personne ne
//  vérifiait que le comptoir sait s'en servir.
//
//  C'est précisément le genre d'écart qui a laissé le laboratoire muet
//  du 12 octobre au 11 décembre : chaque moitié marchait, et rien ne
//  les joignait.
//
//  ── CE QUI SE MESURE ICI, ET PAS AILLEURS ────────────────────────────
//
//  · LE CURSEUR EST PERSISTANT. `releve_sujet_suivi` et
//    `releve_sujet_avancer` (0117) sont deux fonctions de base ; un
//    comptoir qui les appelle mal relirait les mêmes messages à chaque
//    passage et republierait les analyses, ou sauterait des paniers
//    pour toujours. Une doublure en mémoire ne peut pas le dire.
//  · L'IDEMPOTENCE EST CELLE DE LA CLEF `(message_id, rang)` de la
//    0116, pas celle du code. On repasse le même message et on compte
//    les lignes.
//  · LE CODE EST CELUI DU MESSAGE, partagé par les demandes qu'il
//    porte — c'est ce que le laboratoire annoncera ensemble.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import { RecevoirLesFossiles } from "../application/recevoir-les-fossiles.ts";
import { CurseurSupabase, DemandesSupabase } from "../adaptateurs/supabase/fossile.ts";
import { appelPsql } from "./appel-psql.ts";
import type {
  DemandeDeFossileLue,
  LecteurDeDemandesDeFossile,
  Signataire,
  TableDesFossiles,
} from "../application/ports.ts";
import type { Fossile, ReglesDeFossile } from "../domaine/fossile.ts";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const BEA = "11111111-0000-0000-0000-00000000c001";
const COMPTE = 90701;
const SUJET = 1399;
//  ── LE BLOC D'IDENTIFIANTS EST À NOUS : 9330–9349 ──────────────────
//
//  Hors des plages du jeu, parce que ce qu'on mesure est la mécanique
//  et pas le contenu de `data/fossiles.json`. Et hors des plages des
//  AUTRES fichiers de contrat, ce qui est la vraie contrainte.
//
//  IL ÉTAIT EN 9301–9312, QUI EST À `revente.supabase.test.ts`. Les
//  deux décors écrivaient sur les mêmes lignes de `objet` ; tant que la
//  base était vide ça ne faisait rien, et le jour où les deux fichiers
//  ont tourné à la suite, le `delete from objet` de l'autre est tombé
//  sur « violates foreign key constraint fossile_espece_objet_id_fkey »
//  — l'espèce que CE décor venait d'attacher au 9301. Quatorze essais
//  rouges, dans un fichier que je n'avais pas touché.
//
//  C'est mot pour mot ce que l'en-tête de `revente.supabase.test.ts`
//  raconte : il s'était fait la même chose avec 9201, et c'est
//  justement pour ça qu'il est passé en 9301. Le commentaire était là,
//  et je ne l'ai lu qu'après avoir refait l'erreur.
const NAUTILE = 9331;
const PLAQUE = 9332;
const AMONITA = 9341;
const CARAPAGOS = 9342;

function psql(url: string, sql: string): Promise<string> {
  return new Deno.Command("psql", {
    args: [
      url,
      "--no-psqlrc",
      "--quiet",
      "--no-align",
      "--tuples-only",
      "--set=ON_ERROR_STOP=1",
      "--command",
      sql,
    ],
    stdout: "piped",
    stderr: "piped",
  }).output().then(({ code, stdout, stderr }) => {
    if (code !== 0) throw new Error(new TextDecoder().decode(stderr).trim());
    return new TextDecoder().decode(stdout).trim();
  });
}

/** Le décor : une joueuse, deux fossiles entiers dans son sac, un
 *  curseur remis à zéro. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from analyse_fossile where joueur_id = '${BEA}';
     delete from pokemon where joueur_id = '${BEA}';
     delete from sac where joueur_id = '${BEA}';
     delete from joueur where id = '${BEA}' or forum_user_id = ${COMPTE};
     delete from fossile_espece where objet_id in (${NAUTILE}, ${PLAQUE});
     delete from objet where id in (${NAUTILE}, ${PLAQUE});
     delete from releve_sujet where sujet_id = ${SUJET};

     insert into espece (id, nom_fr, types, stade, pv_base)
       values (${AMONITA},   'Amonita de contrat',   array['roche','eau'], 1, 35),
              (${CARAPAGOS}, 'Carapagos de contrat', array['roche','eau'], 1, 30)
       on conflict (id) do nothing;

     insert into objet (id, slug, nom, famille, prix, en_vente)
       overriding system value values
       (${NAUTILE}, 'nautile-comptoir', 'Fossile Nautile de comptoir', 'fossile', null, false),
       (${PLAQUE},  'plaque-comptoir',  'Fossile Plaque de comptoir',  'fossile', null, false);

     insert into fossile_espece (objet_id, espece_id)
       values (${NAUTILE}, ${AMONITA}), (${PLAQUE}, ${CARAPAGOS});

     insert into joueur (id, forum_user_id, pseudo, pokedollars)
       values ('${BEA}', ${COMPTE}, 'Béa du comptoir', 0);

     --  DEUX DE CHAQUE : de quoi demander deux fois le même fossile et
     --  voir deux rangs, plutôt qu'un refus faute de stock.
     insert into sac (joueur_id, objet_id, quantite) values
       ('${BEA}', ${NAUTILE}, 2), ('${BEA}', ${PLAQUE}, 2);`,
  );
}

/** Un panier posé dans le sujet.
 *
 *  LE MARQUEUR EST ÉCRIT TEL QUEL, avec les CLEFS des fossiles et pas
 *  leurs numéros : c'est ce que le bouton écrit dans le message, et
 *  c'est le domaine qui le lit. Passer des objets déjà analysés
 *  sauterait `lireLeMarqueurDeReveil`, donc la moitié de ce qu'on
 *  prétend mesurer. */
function panier(messageId: number, ...demandes: string[]): DemandeDeFossileLue {
  return {
    messageId,
    auteurId: COMPTE,
    auteurPseudo: "Béa du comptoir",
    marqueur: `[[WM-FOSSILE:${demandes.join("|")}]]`,
  };
}

/** Le sujet, en mémoire : c'est la seule doublure, et elle remplace le
 *  forum, pas la base. */
class SujetEnMemoire implements LecteurDeDemandesDeFossile {
  lectures: { sujetId: number; depuis: number }[] = [];
  constructor(private readonly messages: readonly DemandeDeFossileLue[]) {}
  demandesDuSujet(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly DemandeDeFossileLue[]> {
    this.lectures.push({ sujetId, depuis: depuisMessageId });
    return Promise.resolve(this.messages.filter((m) => m.messageId > depuisMessageId));
  }
}

/** La table des fossiles : deux entiers, aucune paire. */
const TABLE: TableDesFossiles = {
  fossiles: () =>
    Promise.resolve([
      {
        clef: "nautile",
        objet: "Fossile Nautile de comptoir",
        id: NAUTILE,
        morceauId: NAUTILE + 100,
        especeId: AMONITA,
        espece: "Amonita de contrat",
      },
      {
        clef: "plaque",
        objet: "Fossile Plaque de comptoir",
        id: PLAQUE,
        morceauId: PLAQUE + 100,
        especeId: CARAPAGOS,
        espece: "Carapagos de contrat",
      },
    ] as Fossile[]),
  regles: () =>
    Promise.resolve({ maximumParPanier: 15, morceauxParFossile: 3 } as ReglesDeFossile),
};

/** Un signataire qui diffuse : deux empreintes de messages voisins
 *  doivent différer sur leurs PREMIERS octets, sinon `codeDepuisEmpreinte`
 *  rend le même code. Le défaut a été commis trois fois le 11 décembre. */
const SIGNATAIRE: Signataire = {
  empreinte: (quoi: string) => {
    let a = 2166136261;
    for (let i = 0; i < quoi.length; i++) {
      a ^= quoi.charCodeAt(i);
      a = Math.imul(a, 16777619) >>> 0;
    }
    const octets = new Uint8Array(16);
    for (let i = 0; i < 16; i++) {
      a = Math.imul(a ^ (a >>> 15), 2246822519) >>> 0;
      octets[i] = a & 0xff;
    }
    return Promise.resolve(octets);
  },
};

function comptoir(
  messages: readonly DemandeDeFossileLue[],
  url: string,
): { sujet: SujetEnMemoire; quoi: RecevoirLesFossiles } {
  const appeler = appelPsql({ url });
  const sujet = new SujetEnMemoire(messages);
  return {
    sujet,
    quoi: new RecevoirLesFossiles(
      sujet,
      new CurseurSupabase(appeler),
      TABLE,
      new DemandesSupabase(appeler),
      SIGNATAIRE,
    ),
  };
}

/** Les analyses de Béa, dans l'ordre, telles que la base les tient. */
async function analyses(
  url: string,
): Promise<{ message: number; rang: number; code: string; objet: number }[]> {
  const t = await psql(
    url,
    `select coalesce(json_agg(json_build_object(
       'message', message_id, 'rang', rang, 'code', code, 'objet', objet_id
     ) order by message_id, rang), '[]'::json)::text
     from analyse_fossile where joueur_id = '${BEA}'`,
  );
  return JSON.parse(t);
}

function curseur(url: string): Promise<string> {
  return psql(
    url,
    `select coalesce((select dernier_message from releve_sujet
       where sujet_id = ${SUJET}), 0)::text`,
  );
}

function essai(
  nom: string,
  corps: (ctx: { url: string }) => Promise<void>,
): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    //  À VOIX HAUTE. Un test qui se saute en silence est pire que pas de
    //  test : on croit avoir une couverture qu'on n'a pas.
    Deno.test({
      name: `comptoir réel · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`comptoir réel · ${nom}`, async () => {
    await decor(url);
    await corps({ url });
  });
}

// ── LE TEST QUI PORTE LE FICHIER ────────────────────────────────────

essai("un panier posé dans le sujet devient des demandes en base", async ({ url }) => {
  const { quoi, sujet } = comptoir(
    [panier(15900, "nautile:entier", "plaque:entier")],
    url,
  );

  const bilan = await quoi.passer(SUJET);

  assertEquals(bilan.erreurs, [], "le comptoir a buté");
  assertEquals(bilan.messages, 1);
  assertEquals(bilan.demandes, 2);

  const lignes = await analyses(url);
  assertEquals(lignes.length, 2, "les deux demandes sont en base");
  assertEquals(lignes.map((l) => l.objet), [NAUTILE, PLAQUE]);
  //  UN RANG PAR DEMANDE : c'est la moitié de la clef de la 0116.
  assertEquals(lignes.map((l) => l.rang), [1, 2]);
  //  UN SEUL CODE POUR LE MESSAGE : le laboratoire répondra en un seul
  //  message qui les annonce ensemble, et deux codes dans une réponse
  //  qui n'en vérifie qu'une n'aurait pas de sens.
  assertEquals(lignes[0].code, lignes[1].code);
  //  ET LE CURSEUR A AVANCÉ jusqu'au message traité.
  assertEquals(await curseur(url), "15900");
  //  LA PREMIÈRE LECTURE PART DE ZÉRO : rien n'a encore été vu.
  assertEquals(sujet.lectures, [{ sujetId: SUJET, depuis: 0 }]);
});

essai("DEUX MESSAGES ONT DEUX CODES DIFFÉRENTS", async ({ url }) => {
  //  Le code est celui du message. Deux paniers du même joueur dans le
  //  même sujet se vérifient séparément — et `codeDepuisEmpreinte` ne
  //  lit que les premiers octets de l'empreinte, d'où un signataire qui
  //  diffuse.
  const { quoi } = comptoir(
    [panier(15900, "nautile:entier"), panier(15901, "plaque:entier")],
    url,
  );

  await quoi.passer(SUJET);

  const lignes = await analyses(url);
  assertEquals(lignes.length, 2);
  assert(
    lignes[0].code !== lignes[1].code,
    `deux messages, un seul code : ${lignes[0].code}`,
  );
  assertEquals(await curseur(url), "15901");
});

essai("LE MÊME MESSAGE RELU NE CRÉE RIEN DE PLUS", async ({ url }) => {
  //  L'IDEMPOTENCE EST CELLE DE LA BASE, clef `(message_id, rang)` de
  //  la 0116 — pas celle du code. On le prouve en forçant la relecture :
  //  curseur remis à zéro, même message, et on recompte.
  const messages = [panier(15900, "nautile:entier", "plaque:entier")];
  await comptoir(messages, url).quoi.passer(SUJET);
  assertEquals((await analyses(url)).length, 2);

  await psql(url, `delete from releve_sujet where sujet_id = ${SUJET}`);
  const bilan = await comptoir(messages, url).quoi.passer(SUJET);

  assertEquals(bilan.erreurs, [], "la relecture a buté");
  assertEquals((await analyses(url)).length, 2, "la relecture a créé un doublon");
  assertEquals(await curseur(url), "15900", "le curseur n'est pas revenu");
});

essai("LE CURSEUR PERSISTE D'UN PASSAGE AU SUIVANT", async ({ url }) => {
  //  C'est ce qu'une doublure en mémoire ne peut pas dire : deux
  //  instances différentes, la même base, et la seconde ne doit relire
  //  que ce qui est arrivé depuis.
  const premier = comptoir([panier(15900, "nautile:entier")], url);
  await premier.quoi.passer(SUJET);

  const second = comptoir(
    [panier(15900, "nautile:entier"), panier(15901, "plaque:entier")],
    url,
  );
  const bilan = await second.quoi.passer(SUJET);

  //  LA LECTURE REPART DU CURSEUR, pas de zéro.
  assertEquals(second.sujet.lectures, [{ sujetId: SUJET, depuis: 15900 }]);
  assertEquals(bilan.messages, 1, "le premier message a été relu");
  assertEquals(bilan.demandes, 1);
  assertEquals((await analyses(url)).length, 2);
  assertEquals(await curseur(url), "15901");
});

essai("UN SUJET SANS PANIER NE TOUCHE À RIEN", async ({ url }) => {
  //  Le cas de presque tous les passages : t99 est lu toutes les cinq
  //  minutes et ne porte un panier que de temps en temps. Un comptoir
  //  qui avancerait le curseur ou écrirait une ligne pour rien se
  //  verrait dans le journal à chaque tour.
  const { quoi } = comptoir([], url);
  const bilan = await quoi.passer(SUJET);
  assertEquals(bilan, { messages: 0, demandes: 0, ecartees: [], erreurs: [] });
  assertEquals((await analyses(url)).length, 0);
  assertEquals(await curseur(url), "0");
});

essai("UNE CLEF QUE LA TABLE NE CONNAÎT PAS EST ÉCARTÉE, PAS TUE", async ({ url }) => {
  //  Un joueur qui bricole son panier à la main, ou un fossile retiré
  //  du jeu entre le clic et le passage. Le domaine l'écarte ; ce qui
  //  compte est que la raison REMONTE, et que le reste du panier
  //  passe — un panier de cinq fossiles dont un faux ne doit pas coûter
  //  les quatre autres.
  const { quoi } = comptoir(
    [panier(15900, "nautile:entier", "poisson-du-nil:entier")],
    url,
  );

  const bilan = await quoi.passer(SUJET);

  assertEquals(bilan.demandes, 1, "le fossile valable est passé");
  assert(bilan.ecartees.length >= 1, "l'écart n'a pas été rapporté");
  const lignes = await analyses(url);
  assertEquals(lignes.length, 1);
  assertEquals(lignes[0].objet, NAUTILE);
});
