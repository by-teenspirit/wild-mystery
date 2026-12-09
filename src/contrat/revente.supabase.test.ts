// ════════════════════════════════════════════════════════════════════
//  src/contrat/revente.supabase.test.ts
//
//  Le comptoir de rachat, contre une VRAIE base :
//
//      bloc du domaine → SQL → joueur.pokedollars + sac vidé d'autant
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  Pour la même raison que `boutique.supabase.test.ts` : parce que
//  `servir_commande` (0002) n'a jamais servi une seule commande, trois
//  jours durant, pour une ambiguïté de nom que seul PostgreSQL pouvait
//  voir. Aucun test du domaine, de l'adaptateur ou de pgTAP ne pouvait
//  l'attraper — il fallait exécuter le vrai SQL.
//
//  `boutique_reprendre` fait les mêmes gestes à l'envers : elle lit un
//  sac, le vide, crédite. Trois écritures dans une transaction, sur des
//  tables que personne d'autre ne touche au même moment. C'est
//  exactement le genre de fonction qui marche en relecture.
//
//  ── CE QU'ON VÉRIFIE, ET POURQUOI CHACUN ────────────────────────────
//
//    · la moitié, arrondie vers le bas — c'est le prix, et il se
//      calcule en SQL, pas dans le bloc du joueur ;
//    · le sac se vide d'autant, et une ligne à zéro SORT ;
//    · un message rejoué ne paie pas deux fois — le reçu peut ne pas
//      partir, et la relève relit alors le même message ;
//    · on ne vend pas ce qu'on n'a pas, même en tapant le bloc à la
//      main ;
//    · ce qui n'a pas de prix d'achat ne se revend pas, et la vente
//      entière est refusée — pas la ligne ;
//    · les doublons s'additionnent AVANT de toucher au sac.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
//  Sans ça il s'annonce ignoré, à voix haute.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const ANNA = "11111111-0000-0000-0000-00000000c001";
const COMPTE = 90601;
//  ── LE BLOC D'IDENTIFIANTS EST À NOUS, ET À PERSONNE D'AUTRE ───────
//
//  Il était en 9201–9204, et `fossile.supabase.test.ts` tient
//  9201–9205 : les deux décors écrivaient sur les mêmes lignes de
//  `objet`. Tant que la base était vide ça ne faisait rien ; le jour
//  où les deux fichiers ont tourné à la suite, le `delete from objet`
//  d'ici est tombé sur « violates foreign key constraint
//  fossile_espece_objet_id_fkey » — l'espèce que l'autre décor avait
//  attachée au 9201.
//
//  Quatorze essais rouges pour un bloc partagé. 9301–9304 n'est
//  réclamé par aucun autre contrat.
const BALL = 9301; //  200 ₽ → 100 ₽
const POTION = 9302; //  301 ₽ → 150 ₽, l'arrondi vers le bas
const FOSSILE = 9303; //  pas de prix : ne se revend pas
const SOU = 9304; //  1 ₽ → 0 : ne se revend pas non plus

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

/** Le décor : une joueuse à 1 000 ₽, trois Poké Ball, deux Potions, un
 *  fossile et un sou. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from revente where joueur_id = '${ANNA}';
     delete from sac where joueur_id = '${ANNA}';
     delete from joueur where id = '${ANNA}' or forum_user_id = ${COMPTE};
     delete from objet where id in (${BALL}, ${POTION}, ${FOSSILE}, ${SOU});

     insert into objet (id, slug, nom, famille, prix, en_vente)
       overriding system value values
       (${BALL}, 'ball-de-contrat-rachat', 'Ball de comptoir', 'ball', 200, true),
       (${POTION}, 'potion-de-contrat-rachat', 'Potion de comptoir', 'soin', 301, true),
       (${FOSSILE}, 'fossile-de-contrat-rachat', 'Fossile de comptoir', 'fossile', null, false),
       (${SOU}, 'sou-de-contrat-rachat', 'Sou de comptoir', 'divers', 1, true);

     insert into joueur (id, forum_user_id, pseudo, groupe, pokedollars)
       values ('${ANNA}', ${COMPTE}, 'Anna de rachat', 'hardi', 1000);

     insert into sac (joueur_id, objet_id, quantite) values
       ('${ANNA}', ${BALL}, 3),
       ('${ANNA}', ${POTION}, 2),
       ('${ANNA}', ${FOSSILE}, 1),
       ('${ANNA}', ${SOU}, 5);`,
  );
}

/** Un appel à `boutique_reprendre`, et sa réponse en JSON. */
async function vendre(
  url: string,
  messageId: number,
  lignes: { objetId: number; quantite: number }[],
): Promise<Record<string, unknown>> {
  const charge = JSON.stringify({
    messageId,
    code: `C${messageId}`,
    forumUserId: COMPTE,
    lignes,
  }).replace(/'/g, "''");
  return JSON.parse(
    await psql(url, `select boutique_reprendre('${charge}'::jsonb)::text`),
  );
}

async function solde(url: string): Promise<number> {
  return Number(await psql(url, `select pokedollars from joueur where id = '${ANNA}'`));
}

async function sac(url: string): Promise<Record<string, number>> {
  const texte = await psql(
    url,
    `select coalesce(jsonb_object_agg(objet_id, quantite)::text, '{}')
       from sac where joueur_id = '${ANNA}'`,
  );
  return JSON.parse(texte);
}

let prochain = 80000;
function message(): number {
  return ++prochain;
}

function essai(
  nom: string,
  corps: (ctx: { url: string }) => Promise<void>,
): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    //  À VOIX HAUTE. Un test qui se saute en silence est pire que pas
    //  de test : on croit avoir une couverture qu'on n'a pas.
    Deno.test({
      name: `${nom} — IGNORÉ (CONTRAT_CIBLE=postgres CONTRAT_PGURL=… pour le lancer)`,
      fn: () => {},
      ignore: true,
    });
    return;
  }
  Deno.test(nom, async () => {
    await decor(PGURL);
    await corps({ url: PGURL });
  });
}

essai("LA MOITIÉ DU PRIX, ARRONDIE VERS LE BAS", async ({ url }) => {
  //  Deux Ball à 200 → 100 chacune, une Potion à 301 → 150. L'arrondi
  //  vers le bas se vérifie sur un prix IMPAIR, sinon il ne se voit
  //  pas : la boutique ne doit jamais payer plus que la moitié.
  const r = await vendre(url, message(), [
    { objetId: BALL, quantite: 2 },
    { objetId: POTION, quantite: 1 },
  ]);
  assertEquals(r.etat, "reprise");
  assertEquals(r.total, 350);
  assertEquals(await solde(url), 1350);
});

essai("LE SAC SE VIDE D'AUTANT", async ({ url }) => {
  await vendre(url, message(), [{ objetId: BALL, quantite: 2 }]);
  assertEquals((await sac(url))[String(BALL)], 1);
});

essai("ET UNE LIGNE À ZÉRO SORT DU SAC", async ({ url }) => {
  //  Une ligne à zéro qui reste est de la place qui ne dit rien, et
  //  surtout un « j'en ai, mais zéro » que la vente suivante verrait.
  await vendre(url, message(), [{ objetId: POTION, quantite: 2 }]);
  const apres = await sac(url);
  assert(!(String(POTION) in apres), JSON.stringify(apres));
});

essai("UN MESSAGE REJOUÉ NE PAIE PAS DEUX FOIS", async ({ url }) => {
  //  LE CURSEUR EST LA FILE : un reçu qui ne part pas laisse le
  //  curseur en arrière, et la relève suivante relit le même message.
  const m = message();
  const premier = await vendre(url, m, [{ objetId: BALL, quantite: 2 }]);
  assertEquals(premier.deja, false);
  const apres = await solde(url);

  const second = await vendre(url, m, [{ objetId: BALL, quantite: 2 }]);
  assertEquals(second.deja, true);
  assertEquals(second.etat, "reprise");
  assertEquals(await solde(url), apres);
  assertEquals((await sac(url))[String(BALL)], 1);
});

essai("ON NE VEND PAS CE QU'ON N'A PAS", async ({ url }) => {
  //  L'écran le dit déjà — le « + » s'arrête à ce que le carnet
  //  annonce — mais l'écran peut dater d'avant une fouille, et un bloc
  //  se tape à la main.
  const r = await vendre(url, message(), [{ objetId: BALL, quantite: 9 }]);
  assertEquals(r.etat, "refusee");
  assertEquals(r.motif, "SAC_INSUFFISANT");
  assertEquals(await solde(url), 1000);
  assertEquals((await sac(url))[String(BALL)], 3);
});

essai("LA VENTE ENTIÈRE EST REFUSÉE, JAMAIS LA MOITIÉ", async ({ url }) => {
  //  Une vente servie à moitié laisse le joueur avec un reçu qu'il
  //  doit recalculer.
  const r = await vendre(url, message(), [
    { objetId: BALL, quantite: 1 }, //  possible
    { objetId: POTION, quantite: 9 }, //  pas possible
  ]);
  assertEquals(r.etat, "refusee");
  assertEquals(await solde(url), 1000);
  assertEquals((await sac(url))[String(BALL)], 3);
});

essai("UN FOSSILE NE SE REVEND PAS", async ({ url }) => {
  //  Pas de prix d'achat, pas de prix de revente. C'est la règle qui
  //  couvre d'un coup les fossiles, les bons et les objets
  //  d'événement — il n'y a pas de liste d'exceptions à tenir.
  const r = await vendre(url, message(), [{ objetId: FOSSILE, quantite: 1 }]);
  assertEquals(r.etat, "refusee");
  assertEquals(r.motif, "HORS_RACHAT");
  assertEquals((await sac(url))[String(FOSSILE)], 1);
});

essai("UN OBJET À UN POKÉDOLLAR NON PLUS", async ({ url }) => {
  //  Sa moitié vaut zéro : « vendu » pour zéro, c'est un objet qu'on
  //  perd en croyant le vendre.
  const r = await vendre(url, message(), [{ objetId: SOU, quantite: 5 }]);
  assertEquals(r.etat, "refusee");
  assertEquals(r.motif, "HORS_RACHAT");
  assertEquals((await sac(url))[String(SOU)], 5);
});

essai("UN OBJET INCONNU EST REFUSÉ", async ({ url }) => {
  const r = await vendre(url, message(), [{ objetId: 999999, quantite: 1 }]);
  assertEquals(r.etat, "refusee");
  assertEquals(r.motif, "OBJET_INCONNU");
});

essai("LES DOUBLONS S'ADDITIONNENT AVANT DE TOUCHER AU SAC", async ({ url }) => {
  //  Un bloc écrit à la main ne passe pas par le domaine, qui les
  //  fusionne déjà. Deux lignes de deux Ball font quatre, et on n'en a
  //  que trois : la vente est refusée, et le sac n'a pas bougé.
  const r = await vendre(url, message(), [
    { objetId: BALL, quantite: 2 },
    { objetId: BALL, quantite: 2 },
  ]);
  assertEquals(r.etat, "refusee");
  assertEquals(r.motif, "SAC_INSUFFISANT");
  assertEquals((await sac(url))[String(BALL)], 3);
});

essai("UNE VENTE VIDE EST REFUSÉE", async ({ url }) => {
  const r = await vendre(url, message(), []);
  assertEquals(r.etat, "refusee");
  assertEquals(r.motif, "VENTE_VIDE");
});

essai("UN COMPTE NON LIÉ N'A PAS DE VENTE À REFUSER", async ({ url }) => {
  //  Lui écrire une ligne de refus remplirait la table de gens qui
  //  n'ont pas de carnet. Même décision que `boutique_servir`.
  const charge = JSON.stringify({
    messageId: message(),
    code: "SANSCOMPTE",
    forumUserId: 99999901,
    lignes: [{ objetId: BALL, quantite: 1 }],
  });
  const r = JSON.parse(
    await psql(url, `select boutique_reprendre('${charge}'::jsonb)::text`),
  );
  assertEquals(r.etat, "sans_joueur");
});

essai("LA VENTE LAISSE SA LIGNE DANS LA VIE DE RHODE", async ({ url }) => {
  //  L'achat en a une depuis la 0014. Une boutique où l'on voit passer
  //  les achats et pas les ventes donnerait d'une économie à sens
  //  unique.
  const avant = Number(
    await psql(url, `select count(*) from journal where type = 'vente'`),
  );
  await vendre(url, message(), [{ objetId: BALL, quantite: 1 }]);
  const apres = Number(
    await psql(url, `select count(*) from journal where type = 'vente'`),
  );
  assertEquals(apres, avant + 1);
  //  ELLE NE DIT QUE LE NOMBRE : ni la liste, ni le prix (voir 0014).
  const detail = await psql(
    url,
    `select detail::text from journal where type = 'vente' order by id desc limit 1`,
  );
  assertEquals(JSON.parse(detail), { articles: 1 });
});
