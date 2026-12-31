// ════════════════════════════════════════════════════════════════════
//  src/contrat/refus.supabase.test.ts
//
//  La file des refus (`0099`), contre un vrai PostgreSQL.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  Parce que cette file-ci répare un SILENCE, et qu'un silence ne se
//  voit pas quand il revient. Les trois autres files postent quelque
//  chose qu'on remarque — une carte, un tour, une trouvaille. Celle-ci
//  poste un message que personne n'attend : si elle cesse de marcher,
//  tout a l'air normal, exactement comme avant qu'elle existe.
//
//  CE QU'IL TIENT, DANS L'ORDRE : qu'un refus inscrit remonte dans la
//  file avec le pseudo de son joueur ; qu'inscrire deux fois le même
//  message ne fasse pas deux messages ; qu'un refus posté sorte de la
//  file ; que l'échec se compte et rende son compteur ; et qu'un sujet
//  clos vide la file au lieu de s'acharner sur un sujet verrouillé.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
//  Sans ça il s'annonce ignoré, à voix haute.
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertStringIncludes } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const JAKE = "cccc9999-0000-0000-0000-000000000099";
const COMPTE = 99901;
const SUJET = 999010;
const MESSAGE = 999101;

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
    `delete from refus where sujet_id = ${SUJET};
     delete from cloture where sujet_id = ${SUJET};
     delete from joueur where id = '${JAKE}' or forum_user_id = ${COMPTE};
     insert into joueur (id, forum_user_id, pseudo, groupe, palier, pokedollars)
       values ('${JAKE}', ${COMPTE}, 'Jake Dalziel', 'hardi', 1, 0);`,
  );
}

/** Une chaîne SQL, apostrophes doublées.
 *
 *  `JSON.stringify` NE CONVIENT PAS, et le premier jet de ce fichier
 *  l'a appris en une ligne : il rend des guillemets DROITS, que
 *  PostgreSQL lit comme un nom de colonne. « column "tu n''as pas cet
 *  objet" does not exist ». */
function litteral(texte: string): string {
  return `'${texte.replace(/'/g, "''")}'`;
}

function inscrire(url: string, message: number, phrase: string): Promise<string> {
  return psql(
    url,
    `select refus_inscrire(jsonb_build_object(
       'messageId', ${message}, 'sujetId', ${SUJET}, 'joueurId', '${JAKE}',
       'motif', 'objet', 'phrase', ${litteral(phrase)}
     ))::text;`,
  );
}

function aPoster(url: string): Promise<string> {
  return psql(url, `select refus_a_poster('{}'::jsonb)::text;`);
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `refus réels · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`refus réels · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

essai("UN REFUS INSCRIT REMONTE DANS LA FILE, AVEC LE PSEUDO", async (url) => {
  await inscrire(url, MESSAGE, "tu n'as pas cet objet dans ton sac");
  const file = JSON.parse(await aPoster(url));
  const mien = file.find((x: { messageId: number }) => x.messageId === MESSAGE);
  assertEquals(mien.sujetId, SUJET);
  //  LE PSEUDO EST OBLIGATOIRE : sans lui la mention ne part pas, et
  //  le joueur ne reçoit pas de notification pour un message qui le
  //  concerne.
  assertEquals(mien.mentionne, "Jake Dalziel");
  assertEquals(mien.motif, "objet");
  assertEquals(mien.phrase, "tu n'as pas cet objet dans ton sac");
  assertEquals(mien.essais, 0);
});

essai("   et l'inscrire deux fois ne fait pas deux messages", async (url) => {
  await inscrire(url, MESSAGE, "tu n'as pas cet objet dans ton sac");
  //  LA RELÈVE RELIT. Un second passage sur le même message ne doit ni
  //  lever, ni réécrire, ni reposter.
  await inscrire(url, MESSAGE, "une autre phrase");
  assertEquals(
    await psql(url, `select count(*)::text from refus where sujet_id = ${SUJET};`),
    "1",
  );
  //  ET C'EST LA PREMIÈRE QUI RESTE : elle décrit ce qui s'est
  //  vraiment passé la première fois.
  assertEquals(
    await psql(url, `select phrase from refus where message_id = ${MESSAGE};`),
    "tu n'as pas cet objet dans ton sac",
  );
});

essai("UN REFUS POSTÉ SORT DE LA FILE", async (url) => {
  await inscrire(url, MESSAGE, "ce combat n'est pas le tien");
  await psql(
    url,
    `select refus_poste(jsonb_build_object(
       'refusMessageId', ${MESSAGE}, 'messageId', 999999));`,
  );
  const file = JSON.parse(await aPoster(url));
  assertEquals(file.filter((x: { messageId: number }) => x.messageId === MESSAGE).length, 0);
  assertEquals(
    await psql(
      url,
      `select poste_message_id::text from refus where message_id = ${MESSAGE};`,
    ),
    "999999",
  );
});

essai("L'ÉCHEC SE COMPTE, ET LA BASE REND LE COMPTEUR", async (url) => {
  await inscrire(url, MESSAGE, "ce n'est pas ton tour");
  const un = await psql(
    url,
    `select refus_a_echoue(jsonb_build_object(
       'refusMessageId', ${MESSAGE}, 'erreur', 'sujet verrouillé'))::text;`,
  );
  const deux = await psql(
    url,
    `select refus_a_echoue(jsonb_build_object(
       'refusMessageId', ${MESSAGE}, 'erreur', 'encore'))::text;`,
  );
  //  SANS CE COMPTEUR, la tâche lit zéro à chaque échec et ne crie
  //  jamais : un refus bloqué réessaierait en silence pour
  //  l'éternité.
  assertEquals([un, deux], ["1", "2"]);
  assertStringIncludes(
    await psql(url, `select derniere_erreur from refus where message_id = ${MESSAGE};`),
    "encore",
  );
});

essai("   et un refus DÉJÀ POSTÉ ne compte plus d'échec", async (url) => {
  await inscrire(url, MESSAGE, "ce n'est pas ton tour");
  await psql(
    url,
    `select refus_poste(jsonb_build_object(
       'refusMessageId', ${MESSAGE}, 'messageId', 999999));`,
  );
  //  Zéro et pas null : ce n'est pas un échec, c'est un envoi en
  //  double qui a été refusé.
  assertEquals(
    await psql(
      url,
      `select refus_a_echoue(jsonb_build_object(
         'refusMessageId', ${MESSAGE}, 'erreur', 'doublon'))::text;`,
    ),
    "0",
  );
});

essai("UN SUJET CLOS VIDE SA FILE AU LIEU DE S'ACHARNER", async (url) => {
  await inscrire(url, MESSAGE, "tu n'as pas de combat ouvert dans ce sujet");
  //  Poster dans un sujet verrouillé échoue dix fois avant qu'on y
  //  renonce, et le message n'a plus de destinataire.
  await psql(
    url,
    `insert into cloture (sujet_id, clos_par, resultat, code)
     values (${SUJET}, '${JAKE}', '[]'::jsonb, 'WM-TEST');`,
  );
  const file = JSON.parse(await aPoster(url));
  assertEquals(file.filter((x: { messageId: number }) => x.messageId === MESSAGE).length, 0);
  //  LA TRACE RESTE : la ligne est marquée postée, sans message, avec
  //  sa raison. Effacer la ligne ferait perdre le fait qu'un refus a
  //  bien eu lieu.
  assertEquals(
    await psql(url, `select derniere_erreur from refus where message_id = ${MESSAGE};`),
    "sujet clos",
  );
});

// ── un message corrigé se relit (0211) ──────────────────────────────

const COURT = "il faut 100 mots pour croiser un Pokémon, et ton message en compte 0";

function refuser(url: string, phrase: string): Promise<string> {
  return psql(
    url,
    `select refus_inscrire(jsonb_build_object(
       'messageId', ${MESSAGE}, 'sujetId', ${SUJET}, 'joueurId', '${JAKE}',
       'motif', 'chercher', 'phrase', ${litteral(phrase)}))::text;`,
  );
}

async function mienARelire(url: string): Promise<boolean> {
  const tous = JSON.parse(await psql(url, "select refus_a_relire('{}'::jsonb)::text;"));
  return tous.some((x: { messageId: number }) => x.messageId === MESSAGE);
}

essai("UN MESSAGE TROP COURT RESTE À RELIRE, UNE FOIS REPRIS NON", async (url) => {
  await refuser(url, COURT);
  assertEquals(await mienARelire(url), true);
  await psql(url, `select refus_relu('{"messageId":${MESSAGE}}'::jsonb)::text;`);
  assertEquals(await mienARelire(url), false);
  //  Et son refus pas encore posté ne part plus : il ne serait plus vrai.
  assertEquals((await aPoster(url)).includes(String(MESSAGE)), false);
});

essai("   au bout de trois jours, on n'y revient plus", async (url) => {
  await refuser(url, COURT);
  await psql(
    url,
    `update refus set refuse_le = now() - interval '4 days' where message_id = ${MESSAGE};`,
  );
  assertEquals(await mienARelire(url), false);
});

essai("   un autre refus ne se relit pas", async (url) => {
  await refuser(url, "un Pokémon sauvage est déjà là");
  assertEquals(await mienARelire(url), false);
});

essai("   et corrigé puis refusé pour autre chose, il le dit", async (url) => {
  await refuser(url, COURT);
  await psql(url, `update refus set poste_le = now() where message_id = ${MESSAGE};`);
  await refuser(url, "un Pokémon sauvage est déjà là");
  await psql(url, `select refus_relu('{"messageId":${MESSAGE}}'::jsonb)::text;`);
  assertStringIncludes(await aPoster(url), "déjà là");
});
