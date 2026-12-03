// ════════════════════════════════════════════════════════════════════
//  src/contrat/combat-a-deux.supabase.test.ts
//
//  Deux joueurs, un sujet de zone sauvage, et chacun son combat
//  (`0098`). Contre un vrai PostgreSQL.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  « Sur des rps en zone sauvage à 2, le personnage 1 va faire
//  apparaître un pokémon, puis le personnage 2 va répondre et faire
//  apparaître un pokémon. Ensuite, le personnage 1 va agir sur le
//  pokémon que lui, il a rencontré. De même pour le personnage 2. Ils
//  ne doivent pas pouvoir se lancer un défi l'un à l'autre avant ça.
//  Mais ils peuvent ensuite se défier s'ils veulent. » — 3 décembre.
//
//  CE N'EST PAS UNE RÈGLE D'ÉCRAN, C'EST UNE RÈGLE DE TABLE. Elle
//  tient à un index unique, à un déclencheur, et à cinq fonctions qui
//  demandaient « le combat ouvert de ce sujet » sans dire pour qui.
//  Chacune des cinq peut redevenir fausse à la prochaine réémission —
//  `create or replace` recopie un corps entier, et c'est exactement
//  comme ça qu'un `and joueur_id = …` disparaît sans bruit.
//
//  CE QUI SE PASSAIT AVANT, ET QUI A ÉTÉ VU EN VRAI : la barre
//  d'actions proposait à un compte les boutons du combat d'un autre.
//  « Je me suis trompée de compte, j'ai répondu avec Arceus. »
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
//  Sans ça il s'annonce ignoré, à voix haute.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const JAKE = "dddd9898-0000-0000-0000-000000000001";
const ERIN = "dddd9898-0000-0000-0000-000000000002";
const COMPTE_JAKE = 99804;
const COMPTE_ERIN = 99805;
/** Un compte qui n'a rien à faire ici : il sert à vérifier qu'on ne
 *  lui rend PAS le combat des autres. */
const COMPTE_TIERS = 99806;
const SUJET = 998010;

/** Absol pour les sauvages, Pikachu et Goupix pour les deux équipes.
 *  Trois espèces distinctes, pour que rien ne se confonde dans les
 *  lectures. */
const ABSOL = 359;
const PIKACHU = 25;
const GOUPIX = 37;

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

/** Le même, mais on attend l'échec : c'est le message qui compte. */
async function rate(url: string, sql: string): Promise<string> {
  try {
    await psql(url, sql);
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  throw new Error("cette requête devait échouer, et elle est passée");
}

/*  LE DÉCOR EST REFAIT AVANT CHAQUE ESSAI, et dans l'ordre des clés
    étrangères : les combats et les défis d'abord, les Pokémon
    ensuite, les joueurs en dernier. Un décor qui laisse une ligne
    derrière lui fait passer le premier essai et rate le second —
    c'est le défaut qu'a payé `menage_oublier_les_abandons` le
    3 décembre. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from combat where sujet_id = ${SUJET};
     delete from defi where sujet_id = ${SUJET};
     delete from registre where sujet_id = ${SUJET};
     delete from cloture where sujet_id = ${SUJET};
     delete from pokemon where joueur_id in ('${JAKE}', '${ERIN}');
     delete from joueur
       where id in ('${JAKE}', '${ERIN}')
          or forum_user_id in (${COMPTE_JAKE}, ${COMPTE_ERIN}, ${COMPTE_TIERS});

     insert into espece (id, nom_fr, types, stade, pv_base, att_base, def_base, capture_base)
       values (${ABSOL}, 'Absol', array['tenebres'], 1, 65, 130, 60, 30)
       on conflict (id) do nothing;
     insert into espece (id, nom_fr, types, stade, pv_base, att_base, def_base, capture_base)
       values (${PIKACHU}, 'Pikachu', array['electrik'], 2, 35, 55, 40, 190)
       on conflict (id) do nothing;
     insert into espece (id, nom_fr, types, stade, pv_base, att_base, def_base, capture_base)
       values (${GOUPIX}, 'Goupix', array['feu'], 1, 38, 41, 40, 190)
       on conflict (id) do nothing;

     insert into joueur (id, forum_user_id, pseudo, groupe, palier, pokedollars)
       values ('${JAKE}', ${COMPTE_JAKE}, 'Jake Dalziel', 'hardi', 1, 0),
              ('${ERIN}', ${COMPTE_ERIN}, 'Erin Kavanagh', 'doux', 1, 0);
     insert into pokemon (joueur_id, espece_id, niveau, emplacement, position)
       values ('${JAKE}', ${PIKACHU}, 20, 'equipe', 1),
              ('${ERIN}', ${GOUPIX}, 18, 'equipe', 1);`,
  );
}

function ouvrir(url: string, qui: string, message: number): Promise<string> {
  return psql(
    url,
    `select ouvrir_un_combat(jsonb_build_object(
       'sujetId', ${SUJET}, 'messageId', ${message},
       'joueurId', '${qui}', 'especeId', ${ABSOL}, 'niveau', 11
     ))::text;`,
  );
}

function fermer(url: string, combatId: string): Promise<string> {
  return psql(
    url,
    `select fermer_un_combat(jsonb_build_object(
       'combatId', '${combatId}', 'etat', 'fuite'
     ))::text;`,
  );
}

function defier(url: string, qui: string, message: number): Promise<string> {
  return psql(
    url,
    `select ouvrir_un_defi(jsonb_build_object(
       'sujetId', ${SUJET}, 'messageId', ${message}, 'joueurId', '${qui}'
     ))::text;`,
  );
}

function accepter(url: string, qui: string, message: number): Promise<string> {
  return psql(
    url,
    `select accepter_un_defi(jsonb_build_object(
       'sujetId', ${SUJET}, 'messageId', ${message}, 'joueurId', '${qui}'
     ))::text;`,
  );
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `combat à deux · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`combat à deux · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

// ── 1 · CHACUN SON COMBAT ───────────────────────────────────────────

essai("DEUX JOUEURS OUVRENT CHACUN LE LEUR DANS LE MÊME SUJET", async (url) => {
  const a = JSON.parse(await ouvrir(url, JAKE, 1001));
  const b = JSON.parse(await ouvrir(url, ERIN, 1002));
  assertEquals(a.ouvert, true);
  assertEquals(b.ouvert, true, JSON.stringify(b));
  assert(a.combatId !== b.combatId);
  assertEquals(
    await psql(
      url,
      `select count(*)::text from combat
                      where sujet_id = ${SUJET} and etat = 'ouvert';`,
    ),
    "2",
  );
});

essai("MAIS UN JOUEUR N'EN OUVRE PAS DEUX", async (url) => {
  const a = JSON.parse(await ouvrir(url, JAKE, 1001));
  const encore = JSON.parse(await ouvrir(url, JAKE, 1003));
  assertEquals(encore.ouvert, false);
  assertEquals(encore.raison, "COMBAT_EN_COURS");
  //  ET C'EST LE SIEN QU'ON LUI REND, pas un autre : il va servir à
  //  rappeler sa carte, et rappeler celle d'un autre joueur posterait
  //  le combat de quelqu'un d'autre sous son message.
  assertEquals(encore.combatId, a.combatId);
});

essai("ET LE SIEN FERMÉ, IL EN ROUVRE UN", async (url) => {
  const a = JSON.parse(await ouvrir(url, JAKE, 1001));
  await fermer(url, a.combatId);
  assertEquals(JSON.parse(await ouvrir(url, JAKE, 1003)).ouvert, true);
});

// ── 2 · CHACUN JOUE LE SIEN ─────────────────────────────────────────

essai("`combat_pour_jouer` REND LE COMBAT DE CELUI QUI AGIT", async (url) => {
  const a = JSON.parse(await ouvrir(url, JAKE, 1001));
  const b = JSON.parse(await ouvrir(url, ERIN, 1002));
  const pourJake = await psql(
    url,
    `select combat_pour_jouer(jsonb_build_object(
       'sujetId', ${SUJET}, 'joueurId', '${JAKE}'))->>'combatId';`,
  );
  const pourErin = await psql(
    url,
    `select combat_pour_jouer(jsonb_build_object(
       'sujetId', ${SUJET}, 'joueurId', '${ERIN}'))->>'combatId';`,
  );
  assertEquals(pourJake, a.combatId);
  assertEquals(pourErin, b.combatId);
});

essai("ET IL NE REND RIEN À QUI N'EN A PAS", async (url) => {
  await ouvrir(url, JAKE, 1001);
  //  UN JOUEUR QUI N'A PAS OUVERT DE COMBAT N'EN A PAS, même si le
  //  sujet en porte un. C'est tout le défaut du 3 décembre : la
  //  relève jouait le tour d'Arceus sur le combat de Jake.
  assertEquals(
    await psql(
      url,
      `select coalesce(combat_pour_jouer(jsonb_build_object(
         'sujetId', ${SUJET}, 'joueurId', '${ERIN}'))::text, 'rien');`,
    ),
    "rien",
  );
});

// ── 3 · LA LECTURE PUBLIQUE SAIT DE QUEL COMPTE ON PARLE ────────────

essai("`combat_du_sujet` REND LE COMBAT DU COMPTE QU'ON NOMME", async (url) => {
  const a = JSON.parse(await ouvrir(url, JAKE, 1001));
  const b = JSON.parse(await ouvrir(url, ERIN, 1002));
  const pour = (compte: number) =>
    psql(
      url,
      `select coalesce(combat_du_sujet(jsonb_build_object(
         'sujetId', ${SUJET}, 'forumUserId', ${compte}))->>'combatId', 'rien');`,
    );
  assertEquals(await pour(COMPTE_JAKE), a.combatId);
  assertEquals(await pour(COMPTE_ERIN), b.combatId);
  //  ET RIEN À QUI PASSE. C'est la correction qui compte : la barre
  //  d'actions ne doit pas proposer à un compte les boutons du combat
  //  d'un autre.
  assertEquals(await pour(COMPTE_TIERS), "rien");
});

essai("   et il rend le compte des deux côtés", async (url) => {
  await ouvrir(url, JAKE, 1001);
  const lu = JSON.parse(
    await psql(
      url,
      `select combat_du_sujet(jsonb_build_object(
         'sujetId', ${SUJET}, 'forumUserId', ${COMPTE_JAKE}))::text;`,
    ),
  );
  assertEquals(lu.forumUserId, COMPTE_JAKE);
  //  PAS D'ADVERSE DANS UNE RENCONTRE SAUVAGE : la clé existe et vaut
  //  nul, elle ne manque pas. Un navigateur qui compare une clé
  //  absente à un numéro ne saurait pas distinguer « personne » de
  //  « pas encore chargé ».
  assertEquals(lu.adverseForumUserId, null);
});

// ── 4 · LE DÉFI ATTEND SA PLACE ─────────────────────────────────────

essai("TANT QUE SON COMBAT TOURNE, IL NE DÉFIE PERSONNE", async (url) => {
  await ouvrir(url, JAKE, 1001);
  const refus = JSON.parse(await defier(url, JAKE, 1004));
  assertEquals(refus.ouvert, false);
  assertEquals(refus.raison, "COMBAT_EN_COURS");
});

essai("   mais le combat de l'autre ne l'en empêche plus", async (url) => {
  //  « Ils peuvent ensuite se défier s'ils veulent. » Erin se bat,
  //  Jake n'a rien en cours : son défi part.
  await ouvrir(url, ERIN, 1002);
  assertEquals(JSON.parse(await defier(url, JAKE, 1004)).ouvert, true);
});

essai("   et une fois le sien clos, il défie", async (url) => {
  const a = JSON.parse(await ouvrir(url, JAKE, 1001));
  await fermer(url, a.combatId);
  assertEquals(JSON.parse(await defier(url, JAKE, 1004)).ouvert, true);
});

// ── 5 · ACCEPTER DEMANDE DEUX PLACES ────────────────────────────────

essai("ON N'ACCEPTE PAS UN DÉFI PENDANT SA PROPRE RENCONTRE", async (url) => {
  assertEquals(JSON.parse(await defier(url, JAKE, 1004)).ouvert, true);
  await ouvrir(url, ERIN, 1002);
  const refus = JSON.parse(await accepter(url, ERIN, 1005));
  assertEquals(refus.ouvert, false);
  assertEquals(refus.raison, "COMBAT_EN_COURS");
});

essai("   ni si le défieur en a ouvert une depuis", async (url) => {
  assertEquals(JSON.parse(await defier(url, JAKE, 1004)).ouvert, true);
  //  Jake a lancé son défi, puis a fait apparaître un sauvage. Erin
  //  est libre, mais lui ne l'est plus : le duel demande DEUX places.
  await ouvrir(url, JAKE, 1001);
  const refus = JSON.parse(await accepter(url, ERIN, 1005));
  assertEquals(refus.ouvert, false);
  assertEquals(refus.raison, "COMBAT_EN_COURS");
});

essai("   et les deux libres, le duel s'ouvre", async (url) => {
  assertEquals(JSON.parse(await defier(url, JAKE, 1004)).ouvert, true);
  const duel = JSON.parse(await accepter(url, ERIN, 1005));
  assertEquals(duel.ouvert, true, JSON.stringify(duel));
  assertEquals(duel.defieur, JAKE);
  assertEquals(duel.adverse, ERIN);
});

// ── 6 · UN DUEL OCCUPE SES DEUX JOUEURS ─────────────────────────────

essai("LE DUEL PREND LA PLACE DE SES DEUX JOUEURS", async (url) => {
  await defier(url, JAKE, 1004);
  assertEquals(JSON.parse(await accepter(url, ERIN, 1005)).ouvert, true);
  //  NI L'UN NI L'AUTRE n'ouvre de rencontre à côté de son duel. Le
  //  défieur est `joueur_id` et l'index le tient ; celui qui a
  //  accepté est `adverse_joueur_id`, et c'est le déclencheur.
  assertEquals(JSON.parse(await ouvrir(url, JAKE, 1001)).raison, "COMBAT_EN_COURS");
  assertEquals(JSON.parse(await ouvrir(url, ERIN, 1002)).raison, "COMBAT_EN_COURS");
});

essai("   et les deux le voient dans la lecture publique", async (url) => {
  await defier(url, JAKE, 1004);
  const duel = JSON.parse(await accepter(url, ERIN, 1005));
  const pour = (compte: number) =>
    psql(
      url,
      `select coalesce(combat_du_sujet(jsonb_build_object(
         'sujetId', ${SUJET}, 'forumUserId', ${compte}))->>'combatId', 'rien');`,
    );
  assertEquals(await pour(COMPTE_JAKE), duel.combatId);
  assertEquals(await pour(COMPTE_ERIN), duel.combatId);
  assertEquals(await pour(COMPTE_TIERS), "rien");
});

// ── 7 · LA RÈGLE TIENT SOUS LA MAIN, PAS SEULEMENT DANS LES FONCTIONS ─

essai("LA BASE REFUSE UN SECOND COMBAT DU MÊME JOUEUR", async (url) => {
  await ouvrir(url, JAKE, 1001);
  //  ÉCRIT À LA MAIN, en contournant `ouvrir_un_combat` : une règle
  //  qui ne vit que dans une fonction tombe le jour où quelqu'un
  //  écrit une ligne autrement.
  const dit = await rate(
    url,
    `insert into combat (sujet_id, message_id, joueur_id, espece_id,
       niveau_sauvage, pv_sauvage, pv_sauvage_max)
     values (${SUJET}, 99991, '${JAKE}', ${ABSOL}, 11, 30, 30);`,
  );
  //  C'EST LE DÉCLENCHEUR QUI PARLE, et pas l'index : il s'exécute
  //  AVANT l'insertion, donc il arrive le premier. L'index est
  //  derrière lui, et il sert à autre chose — voir l'essai suivant.
  assertStringIncludes(dit, "COMBAT_DEJA_OUVERT");
});

essai("   ET L'INDEX EST LÀ DERRIÈRE, pour ce que le déclencheur ne tient pas", async (url) => {
  //  UN DÉCLENCHEUR LIT PUIS ÉCRIT. Deux transactions qui ouvrent un
  //  combat au même instant le passent toutes les deux : chacune lit
  //  une table où l'autre n'a pas encore écrit. Seul un index unique
  //  est tenu par le moteur dans ce cas-là, et c'est pour ça qu'il y
  //  a les deux.
  //
  //  ON VÉRIFIE QU'IL EXISTE, ET SUR QUOI IL PORTE : un index qu'on
  //  croit avoir est pire que pas d'index.
  const dit = await psql(
    url,
    `select indexdef from pg_indexes
      where tablename = 'combat' and indexname = 'combat_un_ouvert_par_joueur';`,
  );
  assertStringIncludes(dit, "UNIQUE");
  assertStringIncludes(dit, "(sujet_id, joueur_id)");
  assertStringIncludes(dit, "WHERE (etat = 'ouvert'");
  //  ET L'ANCIEN A DISPARU : tant qu'il est là, un seul combat par
  //  sujet, et tout le reste de ce fichier est décoratif.
  assertEquals(
    await psql(
      url,
      `select count(*)::text from pg_indexes
        where tablename = 'combat'
          and indexname = 'combat_un_seul_ouvert_par_sujet';`,
    ),
    "0",
  );
});

essai("ET LE DÉCLENCHEUR TIENT LE CÔTÉ ADVERSE", async (url) => {
  await defier(url, JAKE, 1004);
  assertEquals(JSON.parse(await accepter(url, ERIN, 1005)).ouvert, true);
  //  Erin est `adverse_joueur_id` du duel : aucun index ne la
  //  protège, et c'est le déclencheur qui refuse.
  const dit = await rate(
    url,
    `insert into combat (sujet_id, message_id, joueur_id, espece_id,
       niveau_sauvage, pv_sauvage, pv_sauvage_max)
     values (${SUJET}, 99992, '${ERIN}', ${ABSOL}, 11, 30, 30);`,
  );
  assertStringIncludes(dit, "COMBAT_DEJA_OUVERT");
});

essai("   et un combat CLOS ne prend plus la place", async (url) => {
  const a = JSON.parse(await ouvrir(url, JAKE, 1001));
  await fermer(url, a.combatId);
  //  L'index est partiel et le déclencheur ne regarde que les
  //  ouverts : un sujet peut porter dix combats finis.
  await psql(
    url,
    `insert into combat (sujet_id, message_id, joueur_id, espece_id,
       niveau_sauvage, pv_sauvage, pv_sauvage_max)
     values (${SUJET}, 99993, '${JAKE}', ${ABSOL}, 11, 30, 30);`,
  );
  assertEquals(
    await psql(url, `select count(*)::text from combat where sujet_id = ${SUJET};`),
    "2",
  );
});
