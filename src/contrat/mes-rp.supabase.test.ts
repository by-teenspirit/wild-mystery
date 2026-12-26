// ════════════════════════════════════════════════════════════════════
//  src/contrat/mes-rp.supabase.test.ts
//
//  0173 · Mes RP par ce qui m'attend : le lieu d'un RP prévu, les RP
//  dont le sujet n'existe pas encore, et les visages.
//
//  Contre une vraie base seulement : CONTRAT_CIBLE=postgres et
//  CONTRAT_PGURL. Sans elles, les essais se déclarent ignorés.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertRejects } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const MOI = "eeee0173-0000-0000-0000-000000000001";
const AUTH = "eeee0173-0000-0000-0000-0000000000a1";
const AUTRE = "eeee0173-0000-0000-0000-000000000002";
const AUTH_AUTRE = "eeee0173-0000-0000-0000-0000000000a2";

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

/** Une requête faite avec la session d'un carnet, comme PostgREST. */
const comme = (url: string, auth: string, sql: string): Promise<string> =>
  psql(
    url,
    `begin;
       set local role authenticated;
       set local request.jwt.claims = '{"sub": "${auth}", "role": "authenticated"}';
       ${sql}
     commit;`,
  );

async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from rp_projet where joueur_id in ('${MOI}', '${AUTRE}');
     delete from rp where joueur_id in ('${MOI}', '${AUTRE}');
     delete from joueur where id in ('${MOI}', '${AUTRE}')
        or forum_user_id in (99173, 99174);
     insert into joueur (id, forum_user_id, pseudo, groupe, avatar, auth_id) values
       ('${MOI}', 99173, 'Jake du contrat 0173', 'hardi', '', '${AUTH}'),
       ('${AUTRE}', 99174, 'Erin du contrat 0173', 'doux',
        'https://img.test/erin.png', '${AUTH_AUTRE}');`,
  );
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({ name: `mes rp · ${nom} — IGNORÉ faute de base`, ignore: true, fn: () => {} });
    return;
  }
  const url = PGURL;
  Deno.test(`mes rp · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

essai("un RP prévu reçoit le lieu choisi, et le forum reste à la relève", async (url) => {
  await comme(
    url,
    AUTH,
    `insert into rp (joueur_id, sujet_id, titre, etat, description, lieu_choisi)
       values ('${MOI}', 917301, 'Sous la glace', 'prevu', 'Après la tempête.', 103);`,
  );
  assertEquals(
    await psql(
      url,
      `select lieu_choisi || '|' || description from rp
                      where joueur_id = '${MOI}' and sujet_id = 917301`,
    ),
    "103|Après la tempête.",
  );
  await comme(url, AUTH, `update rp set lieu_choisi = 5 where sujet_id = 917301;`);
  assertEquals(await psql(url, `select lieu_choisi from rp where sujet_id = 917301`), "5");
  await assertRejects(
    () => comme(url, AUTH, `update rp set forum_id = 5 where sujet_id = 917301;`),
    Error,
    "permission denied",
  );
});

essai("un RP sans sujet s'écrit, se lit et s'efface par son auteur seul", async (url) => {
  const id = await comme(
    url,
    AUTH,
    `insert into rp_projet (joueur_id, titre, lieu, note, avec)
       values ('${MOI}', 'Un café, deux silences', 5, 'Pas de combat.',
               array['Erin Kavanagh']) returning id;`,
  );
  assert(/^[0-9a-f-]{36}$/.test(id), id);
  assertEquals(
    await comme(url, AUTH, `select titre from rp_projet where id = '${id}';`),
    "Un café, deux silences",
  );
  //  L'AUTRE NE LE VOIT PAS, ET NE PEUT PAS L'EFFACER.
  assertEquals(
    await comme(url, AUTH_AUTRE, `select count(*) from rp_projet where id = '${id}';`),
    "0",
  );
  await comme(url, AUTH_AUTRE, `delete from rp_projet where id = '${id}';`);
  assertEquals(await psql(url, `select count(*) from rp_projet where id = '${id}';`), "1");
  //  NI ÉCRIRE AU NOM D'UN AUTRE.
  await assertRejects(
    () =>
      comme(
        url,
        AUTH_AUTRE,
        `insert into rp_projet (joueur_id, titre) values ('${MOI}', 'Usurpé');`,
      ),
    Error,
  );
  await comme(url, AUTH, `delete from rp_projet where id = '${id}';`);
  assertEquals(await psql(url, `select count(*) from rp_projet where id = '${id}';`), "0");
});

essai("un titre vide ou trop de partenaires sont refusés", async (url) => {
  await assertRejects(
    () => comme(url, AUTH, `insert into rp_projet (joueur_id, titre) values ('${MOI}', '  ');`),
    Error,
  );
  await assertRejects(
    () =>
      comme(
        url,
        AUTH,
        `insert into rp_projet (joueur_id, titre, avec) values ('${MOI}', 'Neuf',
         array['a','b','c','d','e','f','g','h','i']);`,
      ),
    Error,
  );
});

essai("les visages : un avatar par pseudo connu, rien sans session", async (url) => {
  const vu = JSON.parse(
    await comme(
      url,
      AUTH,
      `select visages('{"pseudos": ["erin du contrat 0173", "Jake du contrat 0173", "Personne"]}');`,
    ),
  );
  //  JAKE N'A PAS D'AVATAR : il n'est pas rendu, plutôt qu'une image vide.
  assertEquals(vu, [{ pseudo: "Erin du contrat 0173", avatar: "https://img.test/erin.png" }]);
  assertEquals(
    await psql(url, `select visages('{"pseudos": ["Erin du contrat 0173"]}');`),
    "[]",
  );
});
