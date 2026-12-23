// ════════════════════════════════════════════════════════════════════
//  src/contrat/engagements.supabase.test.ts
//
//  `engagements_de_la_session` (0146), contre un vrai PostgreSQL : ce
//  que les sujets OUVERTS d'un de mes personnages engagent de son sac.
//
//  « comment va-t-on gérer la gestion du sac à travers les divers
//  sujets ouverts par le joueur ? » — 23 décembre. La règle ne change
//  pas (rien n'est réservé, la première clôture consomme) ; ce qui
//  change, c'est que le joueur le VOIT. Ces essais tiennent le calcul
//  qui le lui montre.
//
//  Lancement local :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://… \
//        deno test --allow-env --allow-run src/contrat/engagements.supabase.test.ts
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const SACHA = "eeee1111-0000-0000-0000-0000000144a1";
/** La session de Sacha, et celle de quelqu'un d'autre. */
const AUTH_SACHA = "eeee9999-0000-0000-0000-0000000144a1";
const AUTH_AUTRE = "eeee9999-0000-0000-0000-0000000144b2";
const COMPTE_SACHA = 96144;
const AUTRE = "eeee1111-0000-0000-0000-0000000144b2";
const COMPTE_AUTRE = 96145;
//  Une zone à elle, loin des 18 zones semées : la zone 9 existe dans le
//  catalogue (Forêt Marécageuse) et `on conflict do nothing` gardait son
//  nom. Rouge sur une base semée, vert sur une base vide.
const ZONE = 914490;
/** Trois sujets de Sacha et un de l'autre, dans une plage à eux. */
const MONT = 914401;
const FORET = 914402;
const CLOS = 914403;
const CHEZ_L_AUTRE = 914404;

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

/** Le décor : deux joueurs, une zone, deux objets — une ball et une
 *  potion —, et rien d'autre. Chaque cas pose ses lignes de registre. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from registre where joueur_id in ('${SACHA}', '${AUTRE}');
     delete from cloture where sujet_id in (${MONT}, ${FORET}, ${CLOS}, ${CHEZ_L_AUTRE});
     delete from rp where joueur_id in ('${SACHA}', '${AUTRE}');
     delete from sac where joueur_id in ('${SACHA}', '${AUTRE}');
     delete from joueur where id in ('${SACHA}', '${AUTRE}')
        or forum_user_id in (${COMPTE_SACHA}, ${COMPTE_AUTRE});

     insert into zone (id, nom, palier, niveau_min, niveau_max, ordre)
       values (${ZONE}, 'Zone de contrat', 1, 1, 20, 99)
       on conflict (id) do nothing;
     insert into objet (slug, nom, famille, prix, en_vente)
       values ('ball-de-contrat-0146', 'Ball de contrat', 'ball', 200, true),
              ('potion-de-contrat-0146', 'Potion de contrat', 'soin', 300, true)
       on conflict (slug) do nothing;

     insert into joueur (id, forum_user_id, pseudo, palier, pokedollars, auth_id)
       values ('${SACHA}', ${COMPTE_SACHA}, 'Sacha du sac', 1, 0, '${AUTH_SACHA}'),
              ('${AUTRE}', ${COMPTE_AUTRE}, 'Quelqu''un d''autre', 1, 0, '${AUTH_AUTRE}');`,
  );
}

const BALL = "(select id from objet where slug = 'ball-de-contrat-0146')";
const POTION = "(select id from objet where slug = 'potion-de-contrat-0146')";

/** Une ligne de registre. Le code n'est pas vérifié ici. */
function ligne(
  joueur: string,
  sujet: number,
  message: number,
  type: "objet_utilise" | "objet_trouve",
  objet: string,
  quantite = 1,
): string {
  return `insert into registre (sujet_id, zone_id, joueur_id, message_id, type, charge, code)
          values (${sujet}, ${ZONE}, '${joueur}', ${message}, '${type}',
                  jsonb_build_object('objetId', ${objet}, 'quantite', ${quantite}), 'CONTRAT');`;
}

function dansLeSac(joueur: string, objet: string, quantite: number): string {
  return `insert into sac (joueur_id, objet_id, quantite) values ('${joueur}', ${objet}, ${quantite});`;
}

type Sujet = { sujetId: number; quantite: number; titre: string; zone: string };
type Objet = { objetId: number; enSac: number; engage: number; sujets: Sujet[] };

/** Appelle la fonction DU POINT DE VUE D'UNE SESSION. `set local` dans
 *  une transaction : sans `local`, l'identité fuirait sur l'essai
 *  suivant (même précaution qu'`apprendre-une-capacite`). */
async function engagements(
  url: string,
  compte: number,
  session = AUTH_SACHA,
): Promise<{ objets: Objet[] } | null> {
  const brut = await psql(
    url,
    `begin;
     set local request.jwt.claims = '{"sub":"${session}"}';
     select engagements_de_la_session('{"forumUserId":${compte}}'::jsonb)::text;
     commit;`,
  );
  return brut === "" ? null : JSON.parse(brut);
}

async function idDe(url: string, objet: string): Promise<number> {
  return Number(await psql(url, `select ${objet};`));
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `engagements réels · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`engagements réels · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

essai("UN COMPTE INCONNU rend null, pas une erreur", async (url) => {
  assertEquals(await engagements(url, 96999), null);
});

essai("LE PERSONNAGE D'UN AUTRE rend null : le numéro de compte ne suffit pas", async (url) => {
  //  La porte que la 0027 a refermée : un numéro de compte est public.
  await psql(
    url,
    dansLeSac(AUTRE, BALL, 1) + ligne(AUTRE, CHEZ_L_AUTRE, 5, "objet_utilise", BALL),
  );
  assertEquals(await engagements(url, COMPTE_AUTRE, AUTH_SACHA), null);
  assertEquals((await engagements(url, COMPTE_AUTRE, AUTH_AUTRE))?.objets.length, 1);
});

essai("ANON NE PEUT PAS L'APPELER, authenticated oui", async (url) => {
  assertEquals(
    await psql(
      url,
      `select has_function_privilege('anon', 'engagements_de_la_session(jsonb)', 'execute')::text
           || ' ' ||
              has_function_privilege('authenticated', 'engagements_de_la_session(jsonb)', 'execute')::text;`,
    ),
    "false true",
  );
});

essai("un joueur sans sujet ouvert n'engage rien", async (url) => {
  await psql(url, dansLeSac(SACHA, BALL, 3));
  assertEquals(await engagements(url, COMPTE_SACHA), { objets: [] });
});

essai(
  "LA MÊME BALL DANS DEUX SUJETS OUVERTS : deux engagées, une dans le sac, et les deux sujets nommés",
  async (url) => {
    await psql(
      url,
      dansLeSac(SACHA, BALL, 1) +
        ligne(SACHA, MONT, 10, "objet_utilise", BALL) +
        ligne(SACHA, FORET, 20, "objet_utilise", BALL) +
        `insert into rp (joueur_id, sujet_id, titre) values ('${SACHA}', ${MONT}, 'Au sommet du Mont');`,
    );
    const ball = await idDe(url, BALL);
    assertEquals(await engagements(url, COMPTE_SACHA), {
      objets: [{
        objetId: ball,
        enSac: 1,
        engage: 2,
        sujets: [
          { sujetId: MONT, quantite: 1, titre: "Au sommet du Mont", zone: "Zone de contrat" },
          { sujetId: FORET, quantite: 1, titre: "", zone: "Zone de contrat" },
        ],
      }],
    });
  },
);

essai("UN SUJET CLOS N'ENGAGE PLUS RIEN : il a déjà été débité", async (url) => {
  await psql(
    url,
    dansLeSac(SACHA, BALL, 2) +
      ligne(SACHA, CLOS, 30, "objet_utilise", BALL) +
      ligne(SACHA, MONT, 31, "objet_utilise", BALL) +
      `insert into cloture (sujet_id, clos_par, resultat, code)
         values (${CLOS}, '${SACHA}', '{}'::jsonb, 'CONTRAT');`,
  );
  const r = await engagements(url, COMPTE_SACHA);
  assertEquals(r?.objets.map((o) => [o.engage, o.sujets.map((s) => s.sujetId)]), [[1, [MONT]]]);
});

essai(
  "TROUVÉE PUIS UTILISÉE DANS LE MÊME SUJET : rien n'est demandé au sac",
  async (url) => {
    await psql(
      url,
      ligne(SACHA, MONT, 40, "objet_trouve", POTION) +
        ligne(SACHA, MONT, 41, "objet_utilise", POTION),
    );
    assertEquals(await engagements(url, COMPTE_SACHA), { objets: [] });
  },
);

essai(
  "UTILISÉE PUIS TROUVÉE : le sac doit la fournir d'abord — le plus grand déficit, pas le solde",
  async (url) => {
    //  Deux utilisées, puis trois trouvées : le solde du sujet est
    //  positif, mais il a fallu deux Potions du sac pour y arriver.
    await psql(
      url,
      ligne(SACHA, MONT, 50, "objet_utilise", POTION, 2) +
        ligne(SACHA, MONT, 51, "objet_trouve", POTION, 3) +
        ligne(SACHA, MONT, 52, "objet_utilise", POTION, 1),
    );
    const r = await engagements(url, COMPTE_SACHA);
    assertEquals(r?.objets.map((o) => [o.enSac, o.engage]), [[0, 2]]);
  },
);

essai("UN OBJET TROUVÉ DANS UN AUTRE SUJET OUVERT ne libère rien", async (url) => {
  await psql(
    url,
    ligne(SACHA, FORET, 60, "objet_trouve", BALL, 5) +
      ligne(SACHA, MONT, 61, "objet_utilise", BALL),
  );
  const r = await engagements(url, COMPTE_SACHA);
  assertEquals(r?.objets.map((o) => [o.enSac, o.engage, o.sujets.length]), [[0, 1, 1]]);
});

essai("UNE LIGNE DE PENSION n'est pas un objet du sac", async (url) => {
  await psql(
    url,
    `insert into registre (sujet_id, zone_id, joueur_id, message_id, type, charge, code)
       values (${MONT}, ${ZONE}, '${SACHA}', 70, 'objet_utilise',
               '{"pensionId":"00000000-0000-0000-0000-000000000000"}'::jsonb, 'CONTRAT');`,
  );
  assertEquals(await engagements(url, COMPTE_SACHA), { objets: [] });
});

essai("LES LIGNES D'UN AUTRE JOUEUR ne comptent pas", async (url) => {
  await psql(
    url,
    dansLeSac(SACHA, BALL, 1) +
      ligne(AUTRE, CHEZ_L_AUTRE, 80, "objet_utilise", BALL, 4) +
      ligne(SACHA, MONT, 81, "objet_utilise", BALL),
  );
  const r = await engagements(url, COMPTE_SACHA);
  assertEquals(r?.objets.map((o) => [o.engage, o.sujets.map((s) => s.sujetId)]), [[1, [MONT]]]);
});

essai("LIRE NE RÉSERVE RIEN : le sac est le même après", async (url) => {
  await psql(url, dansLeSac(SACHA, BALL, 1) + ligne(SACHA, MONT, 90, "objet_utilise", BALL));
  await engagements(url, COMPTE_SACHA);
  assertEquals(
    await psql(
      url,
      `select quantite from sac where joueur_id = '${SACHA}' and objet_id = ${BALL};`,
    ),
    "1",
  );
});

essai("LE CARNET LES REND DANS SON APPEL UNIQUE, sous la clé engagements", async (url) => {
  //  Le carnet se charge en UN appel (planche 72). Le premier jet en
  //  faisait un second ; le harnais du carnet l'a vu.
  await psql(url, dansLeSac(SACHA, BALL, 1) + ligne(SACHA, MONT, 95, "objet_utilise", BALL, 2));
  const brut = await psql(
    url,
    `begin;
     set local request.jwt.claims = '{"sub":"${AUTH_SACHA}"}';
     select (carnet_de_la_session('{"forumUserId":${COMPTE_SACHA}}'::jsonb)->'engagements')::text;
     commit;`,
  );
  const lu = JSON.parse(brut) as { objets: Objet[] };
  assertEquals(lu.objets.map((o) => [o.enSac, o.engage]), [[1, 2]]);
});
