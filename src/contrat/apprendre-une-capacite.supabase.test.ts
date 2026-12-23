// ════════════════════════════════════════════════════════════════════
//  src/contrat/apprendre-une-capacite.supabase.test.ts
//
//  L'apprentissage des capacités en montant de niveau (`0087`), éprouvé
//  contre un vrai PostgreSQL.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  Parce que la règle de cette migration est une ABSENCE, et qu'une
//  absence ne se voit pas : ON N'OUBLIE JAMAIS UNE CAPACITÉ À LA PLACE
//  DU JOUEUR.
//
//  Un défaut qui remplacerait la première case par commodité passerait
//  tous les contrôles d'aspect — le Pokémon aurait bien quatre
//  capacités, dont la nouvelle — et personne ne verrait que celle qu'il
//  avait choisie a disparu. C'est le genre de perte qu'on ne répare
//  pas, parce qu'on ne sait plus ce qu'il y avait avant.
//
//  Les cas d'ici testent donc surtout ce qui NE doit PAS se produire :
//
//    · quatre cases prises → la capacité ATTEND, elle ne remplace rien ;
//    · sans case libre et sans position → la fonction REFUSE ;
//    · une capacité pas en attente → refusée, sinon la fonction devient
//      « pose n'importe quoi » et le niveau requis ne veut plus rien
//      dire ;
//    · le Pokémon d'un autre → refusé ;
//    · deux montées qui se recouvrent → rien en double.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
//  Sans ça il s'annonce ignoré, à voix haute.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const MOI = "eeee8787-0000-0000-0000-000000000001";
const AUTH = "eeee8787-0000-0000-0000-0000000000a1";
const COMPTE = 98701;
/** UNE ESPÈCE À NOUS, numérotée au-delà de 90 000, pour la même raison
 *  que les capacités juste en dessous.
 *
 *  Elle a d'abord été le vrai Absol (359). Ça tenait tant que le CI
 *  montait les migrations sans semer le catalogue : la table
 *  `espece_capacite` était vide, et l'Absol d'ici n'apprenait QUE les
 *  cinq capacités d'essai. Depuis que le CI sème (1er décembre, pour
 *  l'aptitude aux CT), le vrai Absol en apprend quarante de plus, et
 *  `apprendre_en_montant` les posait dans les cases avant d'arriver
 *  aux nôtres — case 4 occupée par Danse-Lames.
 *
 *  Un décor qui dépend de ce qu'une VRAIE espèce apprend n'éprouve
 *  plus la règle qu'il vise. Celle-ci n'apprend que ce qu'on lui
 *  donne. */
const ABSOL = 98700;
/** L'Absol de l'essai, identifiant fixe pour que le décor se nettoie. */
const SIEN = "eeee8787-0000-0000-0000-0000000000f1";
/** Cinq capacités à cinq niveaux : 1, 5, 9, 13 et 24. La cinquième est
 *  celle qui arrive quand les quatre cases sont prises. */
const CAPS = [98701, 98702, 98703, 98704, 98705];
const NIVEAUX = [1, 5, 9, 13, 24];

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

/** Un Absol niveau 1 qui ne connaît que sa première capacité.
 *
 *  LES CAPACITÉS SONT À NOUS, numérotées au-delà de 90 000 : celles de
 *  PokéAPI vont jusqu'à quelques centaines, et écraser une vraie
 *  capacité dans la base d'essai fausserait tous les autres contrats. */
async function decor(url: string): Promise<void> {
  const caps = CAPS.map((id, i) =>
    `insert into capacite (id, nom, type, puissance, pp, "precision", categorie)
       values (${id}, 'Essai ${i + 1}', 'normal', 40, 20, 100, 'physique')
       on conflict (id) do nothing;
     insert into espece_capacite (espece_id, capacite_id, niveau)
       values (${ABSOL}, ${id}, ${NIVEAUX[i]}) on conflict do nothing;`
  ).join("\n");

  await psql(
    url,
    `delete from capacite_a_apprendre where pokemon_id = '${SIEN}';
     delete from pokemon_capacite where pokemon_id = '${SIEN}';
     delete from pokemon where joueur_id = '${MOI}';
     delete from joueur where id = '${MOI}' or forum_user_id = ${COMPTE};
     delete from espece_capacite where capacite_id in (${CAPS.join(",")});

     insert into espece (id, nom_fr, types, stade, pv_base, att_base, def_base, capture_base)
       values (${ABSOL}, 'Absol d''essai', array['tenebres'], 1, 65, 130, 60, 30)
       on conflict (id) do nothing;
     ${caps}

     insert into joueur (id, forum_user_id, pseudo, groupe, auth_id)
       values ('${MOI}', ${COMPTE}, 'Jake Dalziel', 'hardi', '${AUTH}');
     insert into pokemon (id, joueur_id, espece_id, niveau, xp, emplacement, position)
       values ('${SIEN}', '${MOI}', ${ABSOL}, 1, 0, 'equipe', 1);
     insert into pokemon_capacite (pokemon_id, position, capacite_id)
       values ('${SIEN}', 1, ${CAPS[0]});`,
  );
}

/** Les quatre cases, lisibles d'un coup : « 1=98701 2=98702 … ». */
function cases(url: string): Promise<string> {
  return psql(
    url,
    `select coalesce(string_agg(position || '=' || capacite_id, ' ' order by position), 'aucune')
       from pokemon_capacite where pokemon_id = '${SIEN}';`,
  );
}

/** Ce qui attend, et à quel niveau. */
function enAttente(url: string): Promise<string> {
  return psql(
    url,
    `select coalesce(string_agg(capacite_id || '@' || niveau, ' ' order by capacite_id), 'rien')
       from capacite_a_apprendre where pokemon_id = '${SIEN}';`,
  );
}

/** Appelle la fonction DU POINT DE VUE D'UN COMPTE, et rend son erreur
 *  ou sa réponse.
 *
 *  `set local` DANS UNE TRANSACTION : sans `local`, le réglage fuirait
 *  sur la session suivante et un essai se jouerait avec l'identité du
 *  précédent. */
function apprendre(url: string, sub: string, corps: string): Promise<string> {
  return psql(
    url,
    `begin;
     set local request.jwt.claims = '{"sub":"${sub}"}';
     select apprendre_une_capacite('${corps}'::jsonb)::text;
     commit;`,
  ).then((x) => x.trim()).catch((e: Error) => `ERREUR ${e.message.replace(/\s+/g, " ")}`);
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `capacités réelles · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`capacités réelles · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

essai("les cases libres se remplissent, la cinquième attend", async (url) => {
  //  DU NIVEAU 1 AU 13 : trois capacités traversées, trois cases libres.
  assertEquals(
    await psql(url, `select apprendre_en_montant('${SIEN}', 1::smallint, 13::smallint);`),
    "3",
  );
  assertEquals(await cases(url), `1=${CAPS[0]} 2=${CAPS[1]} 3=${CAPS[2]} 4=${CAPS[3]}`);
  assertEquals(await enAttente(url), "rien");

  //  DU 13 AU 24 : les quatre cases sont prises. ELLE ATTEND, ET RIEN
  //  N'EST REMPLACÉ — c'est toute la règle de la 0087.
  assertEquals(
    await psql(url, `select apprendre_en_montant('${SIEN}', 13::smallint, 24::smallint);`),
    "0",
  );
  assertEquals(await cases(url), `1=${CAPS[0]} 2=${CAPS[1]} 3=${CAPS[2]} 4=${CAPS[3]}`);
  assertEquals(await enAttente(url), `${CAPS[4]}@24`);
});

essai("deux montées qui se recouvrent ne doublent rien", async (url) => {
  await psql(url, `select apprendre_en_montant('${SIEN}', 1::smallint, 24::smallint);`);
  const avant = await cases(url);
  const attenteAvant = await enAttente(url);
  //  LA MÊME MONTÉE, REJOUÉE. Deux clôtures peuvent faire monter le
  //  même Pokémon du même niveau — un reposté après incident, par
  //  exemple.
  await psql(url, `select apprendre_en_montant('${SIEN}', 1::smallint, 24::smallint);`);
  assertEquals(await cases(url), avant);
  assertEquals(await enAttente(url), attenteAvant);
  assertEquals(
    await psql(url, `select count(*) from pokemon_capacite where pokemon_id = '${SIEN}';`),
    "4",
  );
});

essai("le joueur remplace, et on lui dit ce qui est oublié", async (url) => {
  await psql(url, `select apprendre_en_montant('${SIEN}', 1::smallint, 24::smallint);`);
  //  LE NIVEAU DOIT SUIVRE : `apprendre_une_capacite` revérifie
  //  l'aptitude AU NIVEAU QU'IL A, et pas seulement la ligne d'attente.
  await psql(url, `update pokemon set niveau = 24 where id = '${SIEN}';`);

  const rendu = await apprendre(
    url,
    AUTH,
    `{"pokemonId":"${SIEN}","capaciteId":${CAPS[4]},"position":1}`,
  );
  assert(/"appris": true/.test(rendu), rendu);
  //  CE QUI A ÉTÉ OUBLIÉ EST RENDU, pour que la page puisse l'écrire :
  //  un remplacement muet laisse le joueur douter de ce qu'il a fait.
  assert(new RegExp(`"oubliee": ${CAPS[0]}`).test(rendu), rendu);
  assertEquals(await cases(url), `1=${CAPS[4]} 2=${CAPS[1]} 3=${CAPS[2]} 4=${CAPS[3]}`);
  //  ET LA PROPOSITION DISPARAÎT : elle est consommée.
  assertEquals(await enAttente(url), "rien");
});

essai("sans case libre et sans position, la fonction refuse", async (url) => {
  //  LE CAS QUI COMPTE LE PLUS. Choisir à la place du joueur
  //  passerait tous les contrôles d'aspect et perdrait sa capacité.
  await psql(url, `select apprendre_en_montant('${SIEN}', 1::smallint, 24::smallint);`);
  await psql(url, `update pokemon set niveau = 24 where id = '${SIEN}';`);
  const rendu = await apprendre(
    url,
    AUTH,
    `{"pokemonId":"${SIEN}","capaciteId":${CAPS[4]}}`,
  );
  assert(/QUATRE_CASES_PRISES/.test(rendu), rendu);
  //  ET RIEN N'A BOUGÉ.
  assertEquals(await cases(url), `1=${CAPS[0]} 2=${CAPS[1]} 3=${CAPS[2]} 4=${CAPS[3]}`);
  assertEquals(await enAttente(url), `${CAPS[4]}@24`);
});

essai("une capacité que son niveau permet s'apprend sans attendre", async (url) => {
  //  0151 : le carnet la dit « apprenable », la base tient parole.
  await psql(url, `update pokemon set niveau = 24 where id = '${SIEN}';`);
  const rendu = await apprendre(
    url,
    AUTH,
    `{"pokemonId":"${SIEN}","capaciteId":${CAPS[2]},"position":2}`,
  );
  assert(/"appris": true/.test(rendu), rendu);
  assertEquals(await cases(url), `1=${CAPS[0]} 2=${CAPS[2]}`);
});

essai("une CT qui n'a pas été payée est refusée", async (url) => {
  //  Sans quoi la fonction devient « pose n'importe quelle CT », et la
  //  boutique ne vend plus rien.
  await psql(
    url,
    `insert into ct_espece (numero, espece_id)
       select numero, (select espece_id from pokemon where id = '${SIEN}')
         from ct order by numero limit 1 on conflict do nothing;`,
  );
  const ct = (await psql(url, "select capacite_id from ct order by numero limit 1;")).trim();
  const rendu = await apprendre(
    url,
    AUTH,
    `{"pokemonId":"${SIEN}","capaciteId":${ct},"position":2}`,
  );
  await psql(
    url,
    `delete from ct_espece
      where espece_id = (select espece_id from pokemon where id = '${SIEN}');`,
  );
  assert(/CAPACITE_PAS_EN_ATTENTE/.test(rendu), rendu);
  assertEquals(await cases(url), `1=${CAPS[0]}`);
});

essai("une capacité au-dessus de son niveau est refusée", async (url) => {
  //  La ligne d'attente ne suffit pas : un Pokémon peut avoir été
  //  échangé, ou l'attente venir d'avant une évolution.
  await psql(
    url,
    `insert into capacite_a_apprendre (pokemon_id, capacite_id, niveau)
       values ('${SIEN}', ${CAPS[4]}, 24) on conflict do nothing;`,
  );
  const rendu = await apprendre(
    url,
    AUTH,
    `{"pokemonId":"${SIEN}","capaciteId":${CAPS[4]},"position":2}`,
  );
  assert(/PAS_APTE/.test(rendu), rendu);
  assertEquals(await cases(url), `1=${CAPS[0]}`);
});

essai("le Pokémon d'un autre est refusé", async (url) => {
  await psql(
    url,
    `insert into capacite_a_apprendre (pokemon_id, capacite_id, niveau)
       values ('${SIEN}', ${CAPS[1]}, 5) on conflict do nothing;
     update pokemon set niveau = 24 where id = '${SIEN}';`,
  );
  const rendu = await apprendre(
    url,
    "eeee8787-0000-0000-0000-00000000bbbb",
    `{"pokemonId":"${SIEN}","capaciteId":${CAPS[1]},"position":2}`,
  );
  assert(/POKEMON_PAS_A_MOI/.test(rendu), rendu);
  assertEquals(await cases(url), `1=${CAPS[0]}`);
});

essai("monter de niveau pour de vrai apprend, bout en bout", async (url) => {
  //  PAS `apprendre_en_montant` À LA MAIN, MAIS `monter_niveaux` — la
  //  fonction que la clôture appelle. C'est le seul essai qui prouve
  //  que le fil est branché : la 0002 ne touchait jamais aux capacités,
  //  et c'est exactement ce défaut qu'on répare.
  await psql(
    url,
    `update pokemon set xp = (select seuil(9::smallint)) where id = '${SIEN}';
     select monter_niveaux('${SIEN}');`,
  );
  const niveau = await psql(url, `select niveau from pokemon where id = '${SIEN}';`);
  assert(Number(niveau) >= 9, `niveau atteint : ${niveau}`);
  //  Les capacités des niveaux 5 et 9 sont arrivées dans les cases
  //  libres.
  assertEquals(await cases(url), `1=${CAPS[0]} 2=${CAPS[1]} 3=${CAPS[2]}`);
});
