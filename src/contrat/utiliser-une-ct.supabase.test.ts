// ════════════════════════════════════════════════════════════════════
//  src/contrat/utiliser-une-ct.supabase.test.ts
//
//  Les cent CT (`0090`), éprouvées contre un vrai PostgreSQL.
//
//  ── CE QU'IL Y A À PERDRE ───────────────────────────────────────────
//
//  Une CT COÛTE DE L'ARGENT — de mille à cent mille pokédollars —, et
//  elle se consomme. Les deux fautes qui coûtent cher ne sont donc pas
//  des fautes d'affichage :
//
//    · PRENDRE SANS DONNER. Une CT retirée du sac alors que le pokémon
//      était inapte, ou qu'il connaissait déjà la capacité, est de
//      l'argent perdu que personne ne peut rendre. D'où l'ordre des
//      refus, qui est testé ici : aptitude, puis déjà-connue, PUIS le
//      sac. Le sac n'est touché qu'en dernier.
//
//    · DONNER SANS PRENDRE. Deux clics rapides sur le même bouton ne
//      doivent pas enseigner deux fois pour une seule CT.
//
//  Et la règle de `0087` tient toujours : avec quatre cases prises, la
//  fonction NE REMPLACE RIEN. Elle rend « A_CHOISIR » et la liste des
//  quatre, et la capacité attend dans `capacite_a_apprendre`.
//
//  ── POURQUOI UNE ESPÈCE RÉELLE, ET PAS UNE DE PAILLE ────────────────
//
//  Parce que l'aptitude est de la DONNÉE, semée par `outils/ct.py`, et
//  qu'une espèce inventée n'en aurait aucune : on testerait la
//  fonction sans jamais tester la table qui la nourrit. Pikachu
//  apprend la CT02, Métamorph n'apprend rien — ce sont deux faits du
//  seed, et le jour où le seed change, ce fichier le dit.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertStringIncludes } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const MOI = "eeee9090-0000-0000-0000-000000000001";
const AUTH = "eeee9090-0000-0000-0000-0000000000a1";
const AUTRE_AUTH = "eeee9090-0000-0000-0000-0000000000a2";
const COMPTE = 99001;

const PIKACHU = 25;
/** Métamorph : l'une des huit espèces qui n'apprennent AUCUNE CT. */
const METAMORPH = 132;

const SIEN = "eeee9090-0000-0000-0000-0000000000f1";
const PLEIN = "eeee9090-0000-0000-0000-0000000000f2";
const INAPTE = "eeee9090-0000-0000-0000-0000000000f3";

/** CT02, Jackpot : mille pokédollars, la moins chère, et Pikachu
 *  l'apprend.
 *
 *  SON OBJET EST 992000 + LE NUMÉRO, ET PLUS 991000 + LE NUMÉRO.
 *  La 0090 avait numéroté les CT dans la plage des fossiles entiers :
 *  991008 était « CT08 — Ultralaser » à la place de « Fossile
 *  Plaque ». La 0094 les a déplacées ce matin dans 992000–992099, et
 *  ce décor est resté sur l'ancienne plage — donc il prenait un
 *  fossile pour une CT et les cinq essais du bas tombaient.
 *
 *  Il n'était pas tombé plus tôt parce que la suite de contrats ne
 *  tourne pas dans la barrière ordinaire. Elle devrait. */
const CT = 2;
const OBJET = 992002;
const JACKPOT = 6;

/** Quatre capacités réelles pour remplir les quatre cases de PLEIN. */
const QUATRE = [33, 84, 98, 21];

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

async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from capacite_a_apprendre
       where pokemon_id in ('${SIEN}', '${PLEIN}', '${INAPTE}');
     delete from pokemon_capacite
       where pokemon_id in ('${SIEN}', '${PLEIN}', '${INAPTE}');
     delete from sac where joueur_id = '${MOI}';
     delete from pokemon where joueur_id = '${MOI}';
     delete from joueur where id = '${MOI}' or forum_user_id = ${COMPTE};

     insert into joueur (id, forum_user_id, pseudo, groupe, auth_id)
       values ('${MOI}', ${COMPTE}, 'Jake Dalziel', 'hardi', '${AUTH}');

     insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position)
       values ('${SIEN}',   '${MOI}', ${PIKACHU},  20, 'equipe', 1),
              ('${PLEIN}',  '${MOI}', ${PIKACHU},  30, 'equipe', 2),
              ('${INAPTE}', '${MOI}', ${METAMORPH}, 20, 'equipe', 3);

     insert into pokemon_capacite (pokemon_id, position, capacite_id)
       values ${QUATRE.map((c, i) => `('${PLEIN}', ${i + 1}, ${c})`).join(", ")};

     insert into sac (joueur_id, objet_id, quantite)
       values ('${MOI}', ${OBJET}, 2);`,
  );
}

/** Appelle la fonction du point de vue d'un compte.
 *
 *  `set local` DANS UNE TRANSACTION : sans `local`, le réglage fuirait
 *  sur la session suivante. */
function utiliser(url: string, sub: string, pokemon: string, numero = CT): Promise<string> {
  return psql(
    url,
    `begin;
     set local request.jwt.claims = '{"sub":"${sub}"}';
     select utiliser_une_ct('{"pokemonId":"${pokemon}","numero":${numero}}'::jsonb)::text;
     commit;`,
  ).then((x) => x.trim()).catch((e: Error) => `ERREUR ${e.message.replace(/\s+/g, " ")}`);
}

function reste(url: string): Promise<string> {
  return psql(
    url,
    `select coalesce(max(quantite)::text, 'aucune') from sac
      where joueur_id = '${MOI}' and objet_id = ${OBJET};`,
  );
}

function cases(url: string, pokemon: string): Promise<string> {
  return psql(
    url,
    `select coalesce(string_agg(position || '=' || capacite_id, ' ' order by position), 'aucune')
       from pokemon_capacite where pokemon_id = '${pokemon}';`,
  );
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `CT réelles · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`CT réelles · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

// ── le catalogue, avant tout le reste ───────────────────────────────

essai("CENT CT, CENT OBJETS, ET L'APTITUDE QUI VA AVEC", async (url) => {
  //  Le seed est de la donnée, pas du code, et rien d'autre ne le
  //  regarde. S'il n'a pas été joué, tous les cas d'en dessous
  //  échoueraient en disant « CT_INCONNUE », ce qui ne désignerait pas
  //  la bonne cause.
  assertEquals(await psql(url, `select count(*)::text from ct;`), "100");
  assertEquals(
    await psql(url, `select count(*)::text from objet where famille = 'ct';`),
    "100",
  );
  //  986 espèces, formes régionales comprises (947 avant elles) : les
  //  absentes n'apprennent aucune CT dans aucun jeu. Voir l'en-tête de outils/ct.py.
  assertEquals(
    await psql(url, `select count(distinct espece_id)::text from ct_espece;`),
    "986",
  );
  //  CHAQUE CT ENSEIGNE UNE CAPACITÉ QUI EXISTE. Une clé étrangère le
  //  garantit, mais la clé ne dit pas que le seed des capacités a été
  //  joué AVANT celui des CT — et dans ce sens-là, c'est l'ordre de
  //  `semer.sh` qui décide.
  assertEquals(
    await psql(
      url,
      `select count(*)::text from ct left join capacite c on c.id = ct.capacite_id
        where c.id is null;`,
    ),
    "0",
  );
});

essai("LES TRENTE ET UNE SANS PUISSANCE SONT ENTRÉES, À ZÉRO", async (url) => {
  //  « CT : fait a et b » — « b » est l'entrée des capacités de statut.
  //  Elles ne pouvaient pas entrer avant 0090 : `capacite` exigeait
  //  une puissance strictement positive.
  //
  //  ZÉRO VEUT DIRE UNE SEULE CHOSE : le combat ne sait pas la
  //  résoudre. Vingt-neuf capacités de statut, plus Baston et
  //  Dégommage, dont la puissance dépend d'une chose qu'on ne
  //  modélise pas.
  assertEquals(
    await psql(
      url,
      `select count(*)::text from ct join capacite c on c.id = ct.capacite_id
        where c.puissance = 0;`,
    ),
    "31",
  );
  assertEquals(
    await psql(
      url,
      `select count(*)::text from ct join capacite c on c.id = ct.capacite_id
        where c.categorie = 'statut';`,
    ),
    "29",
  );
});

// ── ce qui NE doit PAS prendre la CT ────────────────────────────────

essai("UNE ESPÈCE INAPTE NE COÛTE RIEN", async (url) => {
  //  Métamorph n'apprend aucune CT. Le refus doit arriver AVANT le
  //  sac : sinon un joueur qui se trompe de pokémon perd mille
  //  pokédollars pour un clic.
  const vu = await utiliser(url, AUTH, INAPTE);
  assertStringIncludes(vu, "PAS_APTE");
  assertEquals(await reste(url), "2");
  assertEquals(await cases(url, INAPTE), "aucune");
});

essai("UNE CAPACITÉ DÉJÀ CONNUE NE COÛTE RIEN", async (url) => {
  await psql(
    url,
    `insert into pokemon_capacite (pokemon_id, position, capacite_id)
       values ('${SIEN}', 1, ${JACKPOT});`,
  );
  const vu = await utiliser(url, AUTH, SIEN);
  assertStringIncludes(vu, "DEJA_CONNUE");
  assertEquals(await reste(url), "2");
});

essai("SANS LA CT DANS LE SAC, RIEN NE S'APPREND", async (url) => {
  await psql(url, `delete from sac where joueur_id = '${MOI}';`);
  const vu = await utiliser(url, AUTH, SIEN);
  assertStringIncludes(vu, "PAS_DANS_LE_SAC");
  assertEquals(await cases(url, SIEN), "aucune");
});

essai("LE POKÉMON D'UN AUTRE EST REFUSÉ, ET LE SAC NE BOUGE PAS", async (url) => {
  const vu = await utiliser(url, AUTRE_AUTH, SIEN);
  assertStringIncludes(vu, "POKEMON_PAS_A_MOI");
  assertEquals(await reste(url), "2");
});

// ── ce qui marche ───────────────────────────────────────────────────

essai("UNE CASE LIBRE : ELLE S'APPREND, ET LA CT PART", async (url) => {
  const vu = JSON.parse(await utiliser(url, AUTH, SIEN));
  assertEquals(vu.apprise, true);
  assertEquals(vu.position, 1);
  assertEquals(vu.oubliee, null);
  assertEquals(vu.capacite, "Jackpot");
  assertEquals(await cases(url, SIEN), `1=${JACKPOT}`);
  assertEquals(await reste(url), "1");
  //  RIEN N'ATTEND : elle est posée, pas en attente.
  assertEquals(
    await psql(
      url,
      `select count(*)::text from capacite_a_apprendre where pokemon_id = '${SIEN}';`,
    ),
    "0",
  );
});

essai("DEUX FOIS LA MÊME CT NE COÛTE QU'UNE CT", async (url) => {
  //  Le second appel voit la capacité déjà connue et refuse AVANT le
  //  sac. Un bouton cliqué deux fois ne dépense donc qu'une machine.
  assertEquals(JSON.parse(await utiliser(url, AUTH, SIEN)).apprise, true);
  assertStringIncludes(await utiliser(url, AUTH, SIEN), "DEJA_CONNUE");
  assertEquals(await reste(url), "1");
});

essai("QUATRE CASES PRISES : ELLE ATTEND, ELLE NE REMPLACE RIEN", async (url) => {
  const vu = JSON.parse(await utiliser(url, AUTH, PLEIN));
  assertEquals(vu.apprise, false);
  assertEquals(vu.raison, "A_CHOISIR");
  assertEquals(vu.capaciteId, JACKPOT);
  //  LES QUATRE SONT RENDUES AVEC LEUR NOM : le joueur choisit sur des
  //  mots, pas sur des numéros.
  assertEquals(vu.cases.map((c: { position: number }) => c.position), [1, 2, 3, 4]);
  assertEquals(vu.cases.map((c: { capaciteId: number }) => c.capaciteId), QUATRE);
  assertEquals(typeof vu.cases[0].nom, "string");

  //  LES QUATRE CASES SONT INTACTES.
  assertEquals(
    await cases(url, PLEIN),
    QUATRE.map((c, i) => `${i + 1}=${c}`).join(" "),
  );
  //  LA CT EST CONSOMMÉE, et la capacité attend. C'est le choix de
  //  0090 : on paie au moment où on s'en sert, et rien n'est perdu si
  //  le joueur ferme la page — la capacité reste en attente.
  assertEquals(await reste(url), "1");
  assertEquals(
    await psql(
      url,
      `select capacite_id::text from capacite_a_apprendre where pokemon_id = '${PLEIN}';`,
    ),
    String(JACKPOT),
  );
});

essai("LE JOUEUR CHOISIT LA CASE, ET ON LUI DIT CE QU'IL A PERDU", async (url) => {
  await utiliser(url, AUTH, PLEIN);
  const vu = JSON.parse(
    await psql(
      url,
      `begin;
       set local request.jwt.claims = '{"sub":"${AUTH}"}';
       select apprendre_une_capacite(
         '{"pokemonId":"${PLEIN}","capaciteId":${JACKPOT},"position":3}'::jsonb)::text;
       commit;`,
    ).then((x) => x.trim()),
  );
  assertEquals(vu.appris, true);
  assertEquals(vu.oubliee, QUATRE[2]);
  assertEquals(
    await cases(url, PLEIN),
    `1=${QUATRE[0]} 2=${QUATRE[1]} 3=${JACKPOT} 4=${QUATRE[3]}`,
  );
  assertEquals(
    await psql(
      url,
      `select count(*)::text from capacite_a_apprendre where pokemon_id = '${PLEIN}';`,
    ),
    "0",
  );
});

essai("UNE CAPACITÉ DE CT S'APPREND SANS CONDITION DE NIVEAU", async (url) => {
  //  `apprendre_une_capacite` exigeait `espece_capacite.niveau <=
  //  pokemon.niveau`. Une CT n'a jamais demandé de niveau minimum,
  //  dans aucun jeu : 0090 ajoute la seconde aptitude plutôt que de
  //  faire semblant d'en avoir une.
  //
  //  Le Pikachu d'ici est au niveau 1, et Jackpot n'est dans AUCUNE de
  //  ses lignes de montée de niveau.
  await psql(url, `update pokemon set niveau = 1 where id = '${SIEN}';`);
  assertEquals(
    await psql(
      url,
      `select count(*)::text from espece_capacite
        where espece_id = ${PIKACHU} and capacite_id = ${JACKPOT};`,
    ),
    "0",
  );
  assertEquals(JSON.parse(await utiliser(url, AUTH, SIEN)).apprise, true);
  assertEquals(await cases(url, SIEN), `1=${JACKPOT}`);
});
