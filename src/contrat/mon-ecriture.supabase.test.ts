// ════════════════════════════════════════════════════════════════════
//  src/contrat/mon-ecriture.supabase.test.ts
//
//  Le journal d'écriture et les objectifs de mots (`0092`), éprouvés
//  contre un vrai PostgreSQL.
//
//  ── POURQUOI CE CONTRAT EXISTE ──────────────────────────────────────
//
//  Trois choses de cette migration ne se vérifient QUE contre une vraie
//  base, et chacune ment d'une façon qu'on ne verrait pas à l'écran :
//
//    · LES PÉRIODES. « Aujourd'hui », « cette semaine », « ce mois-ci »
//      sont calculés en heure de PARIS, et les bornes se jouent à une
//      heure près : un message posté à 00 h 30 compterait pour la veille
//      en UTC. Un test sans base testerait l'arithmétique de qui l'a
//      écrit, pas celle de PostgreSQL.
//
//    · LES RP SONT DES SUJETS DISTINCTS. Écrire trois fois dans le même
//      fil dans la journée, c'est UN RP, pas trois. C'est un
//      `count(distinct)` dans la fonction, et rien d'autre ne le dit.
//
//    · LES DROITS ÉTROITS. Le navigateur peut écrire `mots` et
//      `sujet_id`, pas `le` : sinon un objectif de la semaine se
//      gagnerait en antidatant ses mots. Une permission de colonne ne
//      se mesure pas autrement qu'en essayant.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertStringIncludes } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const MOI = "eeee9292-0000-0000-0000-000000000001";
const AUTH = "eeee9292-0000-0000-0000-0000000000a1";
const AUTRE = "eeee9292-0000-0000-0000-000000000002";
const AUTRE_AUTH = "eeee9292-0000-0000-0000-0000000000a2";
const COMPTE = 99201;
const COMPTE_AUTRE = 99202;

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

/** Le décor : deux joueurs, et des écritures posées à des instants
 *  CHOISIS par rapport à maintenant.
 *
 *  LES DATES SONT RELATIVES, et c'est la seule façon de ne pas écrire un
 *  test qui passe en décembre et tombe en janvier. `date_trunc` fait le
 *  reste, en heure de Paris.
 *
 *  ── LES QUATRE LIGNES, ET CE QUE CHACUNE PROUVE ─────────────────────
 *
 *    · 300 mots ce matin, sujet 1001 — dans le jour, la semaine, le mois ;
 *    · 450 mots ce matin, MÊME sujet 1001 — un second message ne fait
 *      pas un second RP ;
 *    · 600 mots ce matin, sujet 1002 — celui-là, oui ;
 *    · 900 mots il y a 45 jours, sujet 1003 — hors de tout, et c'est ce
 *      qui prouve que les bornes bornent. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from ecriture where joueur_id in ('${MOI}', '${AUTRE}');
     delete from objectif_de_mots where joueur_id in ('${MOI}', '${AUTRE}');
     delete from joueur
       where id in ('${MOI}', '${AUTRE}')
          or forum_user_id in (${COMPTE}, ${COMPTE_AUTRE});

     insert into joueur (id, forum_user_id, pseudo, groupe, auth_id)
       values ('${MOI}', ${COMPTE}, 'Jake Dalziel', 'hardi', '${AUTH}'),
              ('${AUTRE}', ${COMPTE_AUTRE}, 'Erin Kavanagh', 'hardi', '${AUTRE_AUTH}');

     insert into ecriture (joueur_id, le, mots, sujet_id) values
       ('${MOI}', date_trunc('day', now() at time zone 'Europe/Paris')
                    at time zone 'Europe/Paris' + interval '9 hours', 300, 1001),
       ('${MOI}', date_trunc('day', now() at time zone 'Europe/Paris')
                    at time zone 'Europe/Paris' + interval '10 hours', 450, 1001),
       ('${MOI}', date_trunc('day', now() at time zone 'Europe/Paris')
                    at time zone 'Europe/Paris' + interval '11 hours', 600, 1002),
       ('${MOI}', now() - interval '45 days', 900, 1003),
       ('${AUTRE}', now(), 5000, 1500);

     insert into objectif_de_mots (joueur_id, portee, mots) values
       ('${MOI}', 'rp', 600), ('${MOI}', 'jour', 1000),
       ('${AUTRE}', 'jour', 99);`,
  );
}

/** Appelle la fonction du point de vue d'un compte. */
function mien(url: string, sub: string): Promise<string> {
  return psql(
    url,
    `begin;
     set local request.jwt.claims = '{"sub":"${sub}"}';
     select mon_ecriture()::text;
     commit;`,
  ).then((x) => x.trim());
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `écriture · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`écriture · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

// ── les chiffres ────────────────────────────────────────────────────

essai("LES MOTS DU JOUR, DE LA SEMAINE ET DU MOIS", async (url) => {
  const vu = JSON.parse(await mien(url, AUTH));
  //  1 350 aujourd'hui : 300 + 450 + 600. Les 900 d'il y a 45 jours
  //  sont dehors — c'est ce qui prouve que les bornes bornent.
  assertEquals(vu.mots.jour, 1350);
  //  LA SEMAINE ET LE MOIS CONTIENNENT AU MOINS LE JOUR, et jamais les
  //  900 : 45 jours sont plus qu'un mois, quel que soit le jour où ce
  //  test tourne. Écrire « 1350 » pour les trois serait faux un 1er du
  //  mois, où la semaine déborde sur le mois d'avant.
  assertEquals(vu.mots.semaine >= 1350, true);
  assertEquals(vu.mots.mois >= 1350, true);
  assertEquals(vu.mots.mois <= 1350 + 900, true);
  assertEquals(vu.mots.semaine <= vu.mots.mois + 900, true);
});

essai("UN RP EST UN SUJET, PAS UN MESSAGE", async (url) => {
  const vu = JSON.parse(await mien(url, AUTH));
  //  Trois messages aujourd'hui, DEUX sujets : écrire trois fois dans
  //  le même fil dans la journée, c'est un RP, pas trois.
  assertEquals(vu.rp.jour, 2);
});

essai("LES OBJECTIFS REVIENNENT AVEC, ET SEULS LES SIENS", async (url) => {
  const vu = JSON.parse(await mien(url, AUTH));
  assertEquals(vu.objectifs, { rp: 600, jour: 1000 });
  //  L'AUTRE JOUEUR A LE SIEN, et aucun des deux ne voit celui de
  //  l'autre : `mes_joueurs()` filtre, et c'est la même règle que
  //  partout ailleurs.
  const elle = JSON.parse(await mien(url, AUTRE_AUTH));
  assertEquals(elle.objectifs, { jour: 99 });
  assertEquals(elle.mots.jour, 5000);
  assertEquals(elle.rp.jour, 1);
});

essai("UN COMPTE SANS JOUEUR N'A NI CHIFFRES NI OBJECTIFS", async (url) => {
  //  PAS UNE ERREUR, UN VIDE : c'est le cas d'un compte Supabase créé
  //  mais pas encore lié, et l'écran doit pouvoir s'afficher.
  const vu = JSON.parse(
    await mien(url, "eeee9292-0000-0000-0000-00000000ffff"),
  );
  assertEquals(vu, { mots: {}, rp: {}, objectifs: {} });
});

// ── les droits ──────────────────────────────────────────────────────

essai("LE NAVIGATEUR NE PEUT PAS ANTIDATER SES MOTS", async (url) => {
  //  `le` A SON DÉFAUT, et le rôle `authenticated` n'a pas le droit de
  //  l'écrire : sinon un objectif de la semaine se gagnerait en
  //  changeant une heure.
  assertEquals(
    await psql(
      url,
      `select has_column_privilege('authenticated', 'ecriture', 'le', 'insert')::text;`,
    ),
    "false",
  );
  for (const colonne of ["joueur_id", "mots", "sujet_id"]) {
    assertEquals(
      await psql(
        url,
        `select has_column_privilege('authenticated', 'ecriture', '${colonne}', 'insert')::text;`,
      ),
      "true",
    );
  }
  //  ET RIEN NE SE MODIFIE NI NE S'EFFACE : un journal qu'on réécrit
  //  n'est plus un journal.
  for (const quoi of ["update", "delete"]) {
    assertEquals(
      await psql(
        url,
        `select has_table_privilege('authenticated', 'ecriture', '${quoi}')::text;`,
      ),
      "false",
    );
  }
});

essai("PERSONNE N'ÉCRIT DANS LE JOURNAL DE QUELQU'UN D'AUTRE", async (url) => {
  const refus = await psql(
    url,
    `begin;
     set local role authenticated;
     set local request.jwt.claims = '{"sub":"${AUTH}"}';
     insert into ecriture (joueur_id, mots, sujet_id)
       values ('${AUTRE}', 400, 1500);
     commit;`,
  ).catch((e: Error) => `ERREUR ${e.message.replace(/\s+/g, " ")}`);
  assertStringIncludes(refus, "ERREUR");
  assertStringIncludes(refus, "row-level security");
  //  ET LE SIEN PASSE, dans la même configuration : sans ça, le refus
  //  ci-dessus pourrait venir d'autre chose que de la politique.
  const sien = await psql(
    url,
    `begin;
     set local role authenticated;
     set local request.jwt.claims = '{"sub":"${AUTH}"}';
     insert into ecriture (joueur_id, mots, sujet_id)
       values ('${MOI}', 400, 1004);
     commit;
     select mots::text from ecriture
       where joueur_id = '${MOI}' and sujet_id = 1004;`,
  );
  assertEquals(sien.trim(), "400");
});

essai("UN OBJECTIF ABSURDE EST REFUSÉ PAR LA BASE", async (url) => {
  //  LA BORNE EST DANS LA TABLE, pas seulement dans le navigateur : un
  //  objectif à zéro ou à dix millions n'a pas de sens, et la règle
  //  doit tenir même si l'écran change.
  for (const mots of ["0", "-10", "2000000"]) {
    const refus = await psql(
      url,
      `insert into objectif_de_mots (joueur_id, portee, mots)
         values ('${MOI}', 'semaine', ${mots});`,
    ).catch((e: Error) => `ERREUR ${e.message.replace(/\s+/g, " ")}`);
    assertStringIncludes(refus, "ERREUR");
  }
  //  ET UNE PORTÉE INVENTÉE AUSSI : quatre, celles qu'elle a nommées.
  const portee = await psql(
    url,
    `insert into objectif_de_mots (joueur_id, portee, mots)
       values ('${MOI}', 'trimestre', 500);`,
  ).catch((e: Error) => `ERREUR ${e.message.replace(/\s+/g, " ")}`);
  assertStringIncludes(portee, "ERREUR");
  //  UN SEUL OBJECTIF PAR PORTÉE : la clé primaire le tient, donc
  //  l'upsert du navigateur réécrit au lieu d'empiler.
  await psql(
    url,
    `insert into objectif_de_mots (joueur_id, portee, mots)
       values ('${MOI}', 'jour', 2500)
       on conflict (joueur_id, portee) do update set mots = excluded.mots;`,
  );
  assertEquals(
    await psql(
      url,
      `select count(*)::text from objectif_de_mots
        where joueur_id = '${MOI}' and portee = 'jour';`,
    ),
    "1",
  );
  assertEquals(JSON.parse(await mien(url, AUTH)).objectifs.jour, 2500);
});

// ── le forum du brouillon (0093) ────────────────────────────────────

essai("UN BROUILLON GARDE SON FORUM, ET LA COLONNE EST ÉCRIVABLE", async (url) => {
  //  La 0093 ajoute `forum_id` à `brouillon`. Les droits de la 0032
  //  étaient donnés sur la TABLE, donc la colonne y entre avec — et
  //  c'est exactement ce qu'il faut vérifier, parce qu'un `grant`
  //  colonne par colonne aurait laissé la nouvelle dehors.
  for (const quoi of ["insert", "update"]) {
    assertEquals(
      await psql(
        url,
        `select has_column_privilege('authenticated', 'brouillon', 'forum_id', '${quoi}')::text;`,
      ),
      "true",
    );
  }
  const garde = await psql(
    url,
    `begin;
     set local role authenticated;
     set local request.jwt.claims = '{"sub":"${AUTH}"}';
     insert into brouillon (joueur_id, place, sujet_id, forum_id, titre, corps, mots)
       values ('${MOI}', 1, null, 34, 'La neige tombe tard', 'Elle monte.', 2)
       on conflict (joueur_id, place) do update
         set forum_id = excluded.forum_id, titre = excluded.titre;
     commit;
     select forum_id || ' ' || titre from brouillon
       where joueur_id = '${MOI}' and place = 1;`,
  );
  assertEquals(garde.trim(), "34 La neige tombe tard");
});
