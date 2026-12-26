// ════════════════════════════════════════════════════════════════════
//  src/contrat/fouille.supabase.test.ts
//
//  La file des réponses de fouille (`0095`), éprouvée contre un vrai
//  PostgreSQL.
//
//  ── POURQUOI CE CONTRAT EXISTE ──────────────────────────────────────
//
//  « La fouille ne fonctionne pas » — 3 décembre. Elle fonctionnait :
//  elle ne disait rien. Quatre choses de cette migration ne se
//  vérifient QUE contre une base, et chacune ment d'une façon qu'on ne
//  verrait pas avant qu'un joueur la lise dans son sujet :
//
//    · LES DEUX CONTRAINTES CROISÉES. Des Pokédollars sans montant, un
//      objet sans objet : la table doit refuser les deux. Un test sans
//      base testerait l'adaptateur, qui n'est pas ce qui garde la
//      donnée.
//
//    · LA JOINTURE DE LA FILE. `fouilles_a_poster` lit le pseudo dans
//      `joueur`, le nom de la zone dans `zone`, celui de l'objet dans
//      `objet` et l'espèce dans `fossile_espece`. Quatre jointures, et
//      c'est ce nom d'objet qui part dans la phrase : une jointure
//      fausse écrirait « Tu trouves : . »
//
//    · LE COMPTEUR D'ESSAIS, qui doit REMONTER. Il rendait `void` dans
//      la première version de la 0095, donc la tâche lisait zéro à
//      chaque échec et ne criait jamais : une fouille bloquée
//      réessayait en silence pour l'éternité.
//
//    · LES DROITS. La table ne sert qu'à la relève. `anon` et
//      `authenticated` ne doivent rien pouvoir en lire : un joueur qui
//      lirait cette file saurait ce qu'il a trouvé avant que le Maître
//      du Jeu le dise.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { fouilleDepuis } from "../adaptateurs/supabase/fouille.ts";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const MOI = "ffff9595-0000-0000-0000-000000000001";
const AUTH = "ffff9595-0000-0000-0000-0000000000a1";
const COMPTE = 99501;
//  UNE ZONE À NOUS, pour ne pas dépendre de ce que les semis ont posé.
const ZONE = 99536;
const OBJET_MORCEAU = 991108;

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

/** Le même appel, mais dont on ATTEND l'échec. Rend le message de
 *  PostgreSQL, pour qu'on puisse vérifier QUELLE contrainte a parlé. */
async function refus(url: string, sql: string): Promise<string> {
  try {
    await psql(url, sql);
    return "";
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Le décor : un joueur, une zone, et rien dans la file. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from fouille where joueur_id = '${MOI}';
     delete from joueur
       where id = '${MOI}' or forum_user_id = ${COMPTE};
     delete from zone where id = ${ZONE};

     insert into joueur (id, forum_user_id, pseudo, groupe, auth_id)
       values ('${MOI}', ${COMPTE}, 'Jake Dalziel', 'hardi', '${AUTH}');
     insert into zone (id, nom, palier, niveau_min, niveau_max, ordre)
       values (${ZONE}, 'Steppes Arides', 1, 5, 12, 99);`,
  );
}

function inscrire(url: string, p: Record<string, unknown>): Promise<string> {
  return psql(url, `select fouille_inscrire('${JSON.stringify(p)}'::jsonb)`);
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `fouille · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`fouille · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

// ── 0 · L'ŒUF ET LA CT (0169) ───────────────────────────────────────

essai("UN ŒUF ET UNE CT S'INSCRIVENT ET SE DISENT", async (url) => {
  const quoi = { sujetId: 1020, joueurId: MOI, zoneId: ZONE, montant: null };
  await inscrire(url, { ...quoi, messageId: 16901, issue: "oeuf", objetId: null });
  await inscrire(url, { ...quoi, messageId: 16902, issue: "objet", objetId: 992005 });
  const file = JSON.parse(await psql(url, `select fouilles_a_poster('{"combien":50}'::jsonb)`));
  const lues = (file as unknown[]).map(fouilleDepuis);
  assertEquals(lues.find((f) => f?.messageId === 16901)?.issue, "oeuf");
  assertEquals(lues.find((f) => f?.messageId === 16902)?.objet, "CT05 — Poing Éclair");
});

// ── 1 · LA BREDOUILLE EST UNE LIGNE, PAS UN TROU ────────────────────

essai("UNE BREDOUILLE S'INSCRIT ET SORT DE LA FILE AVEC SON NOM DE ZONE", async (url) => {
  await inscrire(url, {
    messageId: 15756,
    sujetId: 1020,
    joueurId: MOI,
    zoneId: ZONE,
    issue: "bredouille",
    montant: null,
    objetId: null,
  });

  const brut = await psql(url, `select fouilles_a_poster('{"combien":10}'::jsonb)::text`);
  const lignes = JSON.parse(brut) as unknown[];
  assertEquals(lignes.length, 1);

  //  ON RELIT AVEC L'ADAPTATEUR : c'est le seul contrôle qui dise que
  //  la forme rendue par la base et celle attendue par le code se
  //  rejoignent. Deux formes qui divergent se découvrent sinon dans un
  //  sujet, sous les yeux d'un joueur.
  const f = fouilleDepuis(lignes[0]);
  assertEquals(f.messageId, 15756);
  assertEquals(f.sujetId, 1020);
  assertEquals(f.mentionne, "Jake Dalziel");
  assertEquals(f.zone, "Steppes Arides");
  assertEquals(f.issue, "bredouille");
  assertEquals(f.montant, null);
  assertEquals(f.objet, null);
  assertEquals(f.essais, 0);
});

// ── 2 · LES DEUX CONTRAINTES CROISÉES ───────────────────────────────

essai("DES POKÉDOLLARS SANS MONTANT SONT REFUSÉS", async (url) => {
  const quoi = await refus(
    url,
    `select fouille_inscrire('{"messageId":1,"sujetId":1020,"joueurId":"${MOI}",` +
      `"zoneId":${ZONE},"issue":"pokedollars"}'::jsonb)`,
  );
  assertStringIncludes(quoi, "fouille_montant_si_pokedollars");
});

essai("UNE BREDOUILLE AVEC UN MONTANT EST REFUSÉE AUSSI", async (url) => {
  //  L'AUTRE SENS DE LA MÊME CONTRAINTE. Elle est écrite comme une
  //  égalité — `(issue = 'pokedollars') = (montant is not null)` — donc
  //  elle refuse les deux incohérences, pas seulement la première.
  const quoi = await refus(
    url,
    `select fouille_inscrire('{"messageId":2,"sujetId":1020,"joueurId":"${MOI}",` +
      `"zoneId":${ZONE},"issue":"bredouille","montant":60}'::jsonb)`,
  );
  assertStringIncludes(quoi, "fouille_montant_si_pokedollars");
});

essai("UN OBJET SANS OBJET EST REFUSÉ, ET UN MONTANT SUR UN OBJET AUSSI", async (url) => {
  const sansObjet = await refus(
    url,
    `select fouille_inscrire('{"messageId":3,"sujetId":1020,"joueurId":"${MOI}",` +
      `"zoneId":${ZONE},"issue":"objet"}'::jsonb)`,
  );
  assertStringIncludes(sansObjet, "fouille_objet_si_objet");

  const lesDeux = await refus(
    url,
    `select fouille_inscrire('{"messageId":4,"sujetId":1020,"joueurId":"${MOI}",` +
      `"zoneId":${ZONE},"issue":"objet","objetId":${OBJET_MORCEAU},"montant":60}'::jsonb)`,
  );
  assertStringIncludes(lesDeux, "fouille_montant_si_pokedollars");
});

essai("UNE ISSUE QUE LE CODE NE SAIT PAS ÉCRIRE EST REFUSÉE", async (url) => {
  //  La base connaît les cinq issues parce qu'elle doit refuser les
  //  autres : une sixième arriverait jusqu'au rédacteur, qui rendrait
  //  un encadré vide — posté, lu, et marqué comme fait.
  const quoi = await refus(
    url,
    `select fouille_inscrire('{"messageId":5,"sujetId":1020,"joueurId":"${MOI}",` +
      `"zoneId":${ZONE},"issue":"tresor"}'::jsonb)`,
  );
  assertStringIncludes(quoi, "fouille_issue_check");
});

// ── 3 · LE NOM DE L'OBJET VIENT DE LA JOINTURE ──────────────────────

essai("UN MORCEAU SORT DE LA FILE AVEC LE NOM DE SON OBJET", async (url) => {
  //  C'est ce nom qui part dans la phrase. Une jointure fausse
  //  écrirait « Tu trouves : . » dans un sujet.
  const nom = await psql(url, `select nom from objet where id = ${OBJET_MORCEAU}`);
  assert(nom !== "", `l'objet ${OBJET_MORCEAU} manque — les semis ne sont pas à jour`);

  await inscrire(url, {
    messageId: 15757,
    sujetId: 1020,
    joueurId: MOI,
    zoneId: ZONE,
    issue: "morceau",
    objetId: OBJET_MORCEAU,
  });

  const lignes = JSON.parse(
    await psql(url, `select fouilles_a_poster('{"combien":10}'::jsonb)::text`),
  ) as unknown[];
  const f = fouilleDepuis(lignes[0]);
  assertEquals(f.issue, "morceau");
  assertEquals(f.objet, nom);
});

// ── 4 · CE QUI EST POSTÉ SORT DE LA FILE ────────────────────────────

essai("UNE FOUILLE POSTÉE NE REVIENT PLUS", async (url) => {
  await inscrire(url, {
    messageId: 15758,
    sujetId: 1020,
    joueurId: MOI,
    zoneId: ZONE,
    issue: "bredouille",
  });

  await psql(
    url,
    `select fouille_postee('{"fouilleMessageId":15758,"messageId":15800}'::jsonb)`,
  );

  assertEquals(
    await psql(url, `select fouilles_a_poster('{"combien":10}'::jsonb)::text`),
    "[]",
  );
  assertEquals(
    await psql(url, `select poste_message_id from fouille where message_id = 15758`),
    "15800",
  );
});

essai("RELIRE UN MESSAGE DÉJÀ TRAITÉ N'ÉCRASE RIEN", async (url) => {
  //  `on conflict do nothing`. La relève ne repasse pas sur les anciens
  //  messages, mais le jour où elle le fera, une bredouille ne doit pas
  //  effacer les Pokédollars inscrits au premier passage — et surtout,
  //  un message déjà posté ne doit pas repartir.
  await inscrire(url, {
    messageId: 15759,
    sujetId: 1020,
    joueurId: MOI,
    zoneId: ZONE,
    issue: "pokedollars",
    montant: 60,
  });
  await psql(
    url,
    `select fouille_postee('{"fouilleMessageId":15759,"messageId":15801}'::jsonb)`,
  );

  await inscrire(url, {
    messageId: 15759,
    sujetId: 1020,
    joueurId: MOI,
    zoneId: ZONE,
    issue: "bredouille",
  });

  assertEquals(
    await psql(url, `select issue || '|' || montant from fouille where message_id = 15759`),
    "pokedollars|60",
  );
  assertEquals(
    await psql(url, `select fouilles_a_poster('{"combien":10}'::jsonb)::text`),
    "[]",
  );
});

// ── 5 · LE COMPTEUR D'ESSAIS REMONTE ────────────────────────────────

essai("CHAQUE ÉCHEC REMONTE LE COMPTEUR, ET C'EST LUI QUI FAIT CRIER", async (url) => {
  await inscrire(url, {
    messageId: 15760,
    sujetId: 1020,
    joueurId: MOI,
    zoneId: ZONE,
    issue: "bredouille",
  });

  const un = await psql(
    url,
    `select fouille_a_echoue('{"fouilleMessageId":15760,"erreur":"sujet verrouillé"}'::jsonb)`,
  );
  assertEquals(un, "1");
  const deux = await psql(
    url,
    `select fouille_a_echoue('{"fouilleMessageId":15760,"erreur":"encore"}'::jsonb)`,
  );
  assertEquals(deux, "2");

  //  LA FOUILLE RESTE EN FILE, avec son compteur et son motif : c'est
  //  ce qui permet à la tâche de la reprendre au passage suivant.
  const lignes = JSON.parse(
    await psql(url, `select fouilles_a_poster('{"combien":10}'::jsonb)::text`),
  ) as unknown[];
  assertEquals(fouilleDepuis(lignes[0]).essais, 2);
  assertEquals(
    await psql(url, `select derniere_erreur from fouille where message_id = 15760`),
    "encore",
  );
});

essai("UN ÉCHEC SUR UNE FOUILLE DÉJÀ POSTÉE REND ZÉRO", async (url) => {
  //  Ce n'est pas un échec : c'est un envoi en double qui a été refusé,
  //  et le compter ferait crier la tâche sur une fouille qui va bien.
  await inscrire(url, {
    messageId: 15761,
    sujetId: 1020,
    joueurId: MOI,
    zoneId: ZONE,
    issue: "bredouille",
  });
  await psql(
    url,
    `select fouille_postee('{"fouilleMessageId":15761,"messageId":15802}'::jsonb)`,
  );

  assertEquals(
    await psql(
      url,
      `select fouille_a_echoue('{"fouilleMessageId":15761,"erreur":"double"}'::jsonb)`,
    ),
    "0",
  );
});

// ── 6 · LA FILE EST AU SERVEUR, ENTIÈREMENT ─────────────────────────

essai("NI `anon` NI `authenticated` NE LISENT CETTE FILE", async (url) => {
  //  Un joueur qui lirait cette table saurait ce qu'il a trouvé avant
  //  que le Maître du Jeu le dise — et surtout avant la clôture, qui
  //  est le moment où le gain devient réel.
  for (const role of ["anon", "authenticated"]) {
    const quoi = await refus(
      url,
      `begin; set local role ${role}; select count(*) from fouille; commit;`,
    );
    assert(
      quoi.includes("permission denied") || quoi.includes("droit"),
      `${role} lit la table fouille : ${quoi || "aucune erreur"}`,
    );

    const parLaFonction = await refus(
      url,
      `begin; set local role ${role};
       select fouilles_a_poster('{}'::jsonb); commit;`,
    );
    assert(
      parLaFonction.includes("permission denied") || parLaFonction.includes("droit"),
      `${role} appelle fouilles_a_poster : ${parLaFonction || "aucune erreur"}`,
    );
  }
});

// ── 7 · LES CT N'ÉCRASENT PLUS LES FOSSILES (0094) ──────────────────

essai("LES CT ET LES FOSSILES N'OCCUPENT PLUS LES MÊMES NUMÉROS", async (url) => {
  //  LA PREMIÈRE CAUSE DU 3 DÉCEMBRE. La 0090 numérotait les CT
  //  `991000 + numero`, c'est-à-dire par-dessus les onze fossiles
  //  entiers : `991008` était « CT08 — Ultralaser » au lieu de
  //  « Fossile Plaque ». Une fouille qui déterrait un fossile versait
  //  une CT, ou rien du tout.
  const familles = await psql(
    url,
    `select famille || '|' || min(id) || '|' || max(id)
       from objet where famille in ('ct', 'fossile')
      group by famille order by famille`,
  );
  const vu = Object.fromEntries(
    familles.split("\n").filter((l) => l !== "").map((l) => {
      const [famille, min, max] = l.split("|");
      return [famille, [Number(min), Number(max)]];
    }),
  );
  if (vu.ct !== undefined) {
    assert(vu.ct[0] >= 992000, `une CT porte le numéro ${vu.ct[0]}, sous 992000`);
  }
  if (vu.fossile !== undefined) {
    assert(
      vu.fossile[1] < 992000,
      `un fossile porte le numéro ${vu.fossile[1]}, dans la plage des CT`,
    );
  }

  //  ET LA CONTRAINTE LE TIENT POUR LA SUITE : une CT sous 992000 est
  //  refusée par la base, pas seulement absente des semis.
  const quoi = await refus(
    url,
    //  `overriding system value` : `objet.id` est une identité
    //  `generated always`, et les semis des CT et des fossiles posent
    //  leurs numéros de la même façon.
    `insert into objet (id, slug, nom, famille, prix, en_vente)
       overriding system value
       values (991008, 'ct-essai', 'CT essai', 'ct', 40000, true)`,
  );
  assertStringIncludes(quoi, "objet_ct_hors_des_fossiles");
});
