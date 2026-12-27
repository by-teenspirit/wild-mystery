// ════════════════════════════════════════════════════════════════════
//  src/contrat/medailles.supabase.test.ts
//
//  `decerner`, `mesures_du_joueur` et `balayer_les_medailles` contre
//  une VRAIE base (migrations 0072 et 0073).
//
//  ── CE QUE CE FICHIER PROTÈGE ───────────────────────────────────────
//
//  **Qu'une médaille ne tombe qu'une fois.** L'idempotence est dans la
//  clef primaire, pas dans un `if`, et c'est précisément le genre de
//  garantie qu'un test en TypeScript ne peut pas montrer : il faut
//  deux appels contre un vrai PostgreSQL pour voir que le solde ne
//  bouge pas la seconde fois.
//
//  **Qu'un objet inconnu annule TOUT.** Si la récompense nomme un
//  objet absent du catalogue, la médaille ne doit pas être posée et
//  l'argent ne doit pas être versé. La moitié du geste serait pire que
//  rien : un joueur décoré sans son dû, et personne pour s'en
//  apercevoir.
//
//  **Que la relève ne décerne pas ce que la base ne voit pas.** Une
//  mesure absente vaut ABSENTE, pas zéro.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
//  Sans ça il s'annonce ignoré, à voix haute.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const NOE = "eeee1111-0000-0000-0000-00000000b001";
const COMPTE = 97701;
/** Une espèce de type Vol, inventée pour ce fichier. */
const OISEAU = 97702;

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

/** Rejoue un fichier de seed.
 *
 *  LA CI NE SÈME PAS. Elle monte les migrations et lance les contrats,
 *  et c'est tout — la table `medaille` y serait vide, et neuf de ces
 *  dix essais passeraient au vert en ne vérifiant rien. Les deux seeds
 *  sont idempotents (`on conflict do update`), donc on les rejoue. */
function semer(url: string, nom: string): Promise<string> {
  return new Deno.Command("psql", {
    args: [
      url,
      "--no-psqlrc",
      "--quiet",
      "--set=ON_ERROR_STOP=1",
      "--file",
      new URL(`../../supabase/seeds/${nom}.sql`, import.meta.url).pathname,
    ],
    stdout: "piped",
    stderr: "piped",
  }).output().then(({ code, stdout, stderr }) => {
    if (code !== 0) throw new Error(new TextDecoder().decode(stderr).trim());
    return new TextDecoder().decode(stdout).trim();
  });
}

/** Le décor : un dresseur validé, sans rien, et le catalogue des
 *  médailles tel que le seed le pose. */
async function decor(url: string): Promise<void> {
  await semer(url, "objets");
  await semer(url, "medailles");
  await psql(
    url,
    `delete from journal;
     delete from medaille_obtenue where joueur_id = '${NOE}';
     delete from pokemon where joueur_id = '${NOE}';
     delete from sac where joueur_id = '${NOE}';
     delete from joueur where id = '${NOE}' or forum_user_id = ${COMPTE};

     insert into joueur (id, forum_user_id, pseudo, groupe, pokedollars)
       values ('${NOE}', ${COMPTE}, 'Noé du contrat', 'hardi', 1000);

     --  UNE ESPÈCE À NOUS, et pas une du Pokédex : la CI ne sème pas
     --  les espèces non plus, et douze pokémon d'une seule espèce
     --  inventée suffisent à faire tomber les médailles qui comptent
     --  des INDIVIDUS.
     insert into espece (id, nom_fr, types, stade)
       values (${OISEAU}, 'Oiseau du contrat', array['vol'], 1)
       on conflict (id) do nothing;`,
  );
}

function solde(url: string): Promise<string> {
  return psql(url, `select pokedollars from joueur where id = '${NOE}'`);
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `médailles · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`médailles · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

// ── décerner verse tout, d'un coup ──────────────────────────────────

essai("la ligne, les pokédollars, le sac et le journal, ensemble", async (url) => {
  //  « Collectionneur en herbe » : 200 Pokédollars + 2 Poké Balls.
  const verdict = await psql(
    url,
    `select decerner('{"forumUserId": ${COMPTE},
       "medaille": "collectionneur-en-herbe"}'::jsonb)::text`,
  );
  assert(verdict.includes('"decernee": true'), verdict);

  assertEquals(await solde(url), "1200");
  assertEquals(
    await psql(
      url,
      `select o.slug || ' x' || s.quantite from sac s
         join objet o on o.id = s.objet_id where s.joueur_id = '${NOE}'`,
    ),
    "poke-ball x2",
  );
  assertEquals(
    await psql(url, `select type || ' | ' || pseudo from journal`),
    "medaille | Noé du contrat",
  );
});

essai("une médaille ne tombe qu'une fois, et la seconde ne verse rien", async (url) => {
  //  L'IDEMPOTENCE EST DANS LA CLEF PRIMAIRE. Deux balayages la même
  //  nuit, ou un staff qui clique deux fois, ne doivent pas doubler la
  //  récompense.
  const p = `'{"forumUserId": ${COMPTE}, "medaille": "premiers-mots"}'::jsonb`;
  await psql(url, `select decerner(${p})`);
  const deux = await psql(url, `select decerner(${p})->>'raison'`);

  assertEquals(deux, "DEJA_OBTENUE");
  assertEquals(await solde(url), "1200");
  assertEquals(
    await psql(
      url,
      `select count(*) from medaille_obtenue
        where joueur_id = '${NOE}' and medaille = 'premiers-mots'`,
    ),
    "1",
  );
});

essai("le staff pose la date qu'il veut", async (url) => {
  await psql(
    url,
    `select decerner('{"forumUserId": ${COMPTE}, "medaille": "premiers-mots",
       "le": "2026-11-20T18:00:00Z", "par": "staff:Callista"}'::jsonb)`,
  );
  assertEquals(
    await psql(
      url,
      `select to_char(obtenue_le at time zone 'UTC', 'YYYY-MM-DD') || ' ' ||
              decernee_par from medaille_obtenue where joueur_id = '${NOE}'`,
    ),
    "2026-11-20 staff:Callista",
  );
});

// ── et ce qu'elle refuse ────────────────────────────────────────────

essai("un objet inconnu annule TOUT", async (url) => {
  //  La moitié du geste serait pire que rien : un joueur décoré sans
  //  son dû, et personne pour s'en apercevoir.
  await psql(
    url,
    `update medaille set objets = '[{"slug":"objet-fantome","quantite":1}]'::jsonb
      where slug = 'pipelette'`,
  );
  let leve = "";
  try {
    await psql(
      url,
      `select decerner('{"forumUserId": ${COMPTE}, "medaille": "pipelette"}'::jsonb)`,
    );
  } catch (e) {
    leve = (e as Error).message;
  } finally {
    await psql(
      url,
      `update medaille set objets = '[]'::jsonb where slug = 'pipelette'`,
    );
  }

  assert(leve.includes("OBJET_INCONNU"), leve);
  assertEquals(
    await psql(
      url,
      `select count(*) from medaille_obtenue
        where joueur_id = '${NOE}' and medaille = 'pipelette'`,
    ),
    "0",
  );
  assertEquals(await solde(url), "1000");
});

essai("une médaille inconnue lève plutôt que de ne rien faire", async (url) => {
  let leve = "";
  try {
    await psql(
      url,
      `select decerner('{"forumUserId": ${COMPTE}, "medaille": "inventee"}'::jsonb)`,
    );
  } catch (e) {
    leve = (e as Error).message;
  }
  assert(leve.includes("MEDAILLE_INCONNUE"), leve);
});

// ── le balayage ─────────────────────────────────────────────────────

essai("le balayage décerne ce que la base voit, et rien d'autre", async (url) => {
  //  Douze pokémon de type Vol au niveau 20 : « Ornithologue », « Premiers
  //  pas » et « Ça va chauffer » tombent. « Petit collectionneur » non :
  //  depuis la 0179 on compte des ESPÈCES, et ils sont douze de la même. « Pipelette » non — la relève n'a pas
  //  encore lu son nombre de messages.
  await psql(
    url,
    `insert into pokemon (joueur_id, espece_id, niveau, emplacement)
       select '${NOE}', ${OISEAU}, 20, 'boite' from generate_series(1, 12)`,
  );
  const passage = await psql(
    url,
    `select balayer_les_medailles(jsonb_build_object('joueurId','${NOE}'))->>'decernees'`,
  );
  assertEquals(passage, "3");

  const tombees = await psql(
    url,
    `select string_agg(medaille, ',' order by medaille)
       from medaille_obtenue where joueur_id = '${NOE}'`,
  );
  assertEquals(
    tombees,
    "ca-va-chauffer,ornithologue,premiers-pas",
  );
});

essai("une mesure absente vaut ABSENTE, pas zéro", async (url) => {
  //  Tant que la relève n'a pas lu la liste des membres, le nombre de
  //  messages n'est pas posé (`joueur.messages_forum` est nul, 0179), et « Pipelette » ne doit donc
  //  pas tomber — ni être tenue pour ratée à zéro message.
  await psql(url, `select balayer_les_medailles('{}'::jsonb)`);
  assertEquals(
    await psql(
      url,
      `select count(*) from medaille_obtenue
        where joueur_id = '${NOE}' and medaille = 'pipelette'`,
    ),
    "0",
  );
  //  Fournie par la relève, elle tombe.
  await psql(
    url,
    `select balayer_les_medailles(jsonb_build_object(
       'joueurId','${NOE}', 'messagesForum', 320))`,
  );
  assertEquals(
    await psql(
      url,
      `select count(*) from medaille_obtenue
        where joueur_id = '${NOE}' and medaille = 'pipelette'`,
    ),
    "1",
  );
});

essai("un joueur sans groupe ne gagne rien", async (url) => {
  //  Lui décerner « Petit collectionneur » le jour de sa dotation
  //  serait une médaille offerte par le starter.
  await psql(url, `update joueur set groupe = null where id = '${NOE}'`);
  await psql(
    url,
    `insert into pokemon (joueur_id, espece_id, niveau, emplacement)
       select '${NOE}', ${OISEAU}, 20, 'boite' from generate_series(1, 12)`,
  );
  await psql(url, `select balayer_les_medailles('{}'::jsonb)`);
  assertEquals(
    await psql(
      url,
      `select count(*) from medaille_obtenue where joueur_id = '${NOE}'`,
    ),
    "0",
  );
});

// ── le contrôle qui évite le silence ────────────────────────────────

essai("toute mesure du catalogue est calculée quelque part", async (url) => {
  //  LA PANNE QUI NE FAIT PAS DE BRUIT. Une médaille dont la mesure
  //  n'existe nulle part ne tombe jamais, et le balayage n'en dit
  //  rien. C'est le seul contrôle qui l'attrape.
  assertEquals(await psql(url, `select medailles_sans_compteur()::text`), "{}");
});

essai("le contrôle voit une mesure orpheline", async (url) => {
  await psql(
    url,
    //  Une mesure que la base ne compte pas. Ce n'est plus
    //  `zones_visitees`, qu'elle compte depuis la 0184.
    `update medaille set mesure = 'zones_inventees', seuil = 4
      where slug = 'voyageur-en-herbe'`,
  );
  const vu = await psql(url, `select medailles_sans_compteur()::text`);
  await psql(
    url,
    `update medaille set mesure = null, seuil = null
      where slug = 'voyageur-en-herbe'`,
  );
  assertEquals(vu, "{zones_inventees}");
});

// ── la porte du staff ───────────────────────────────────────────────
//
//  Une administratrice se connecte avec le MÊME compte que tout le
//  monde : son carnet. C'est donc sa session qui autorise, et
//  `est_staff()` lit la table — pas le jeton. On simule la session en
//  posant `request.jwt.claims`, exactement ce que PostgREST écrit.

/** Le compte d'authentification d'une administratrice, et celui d'une
 *  joueuse ordinaire. */
const AUTH_ADMIN = "11111111-0000-0000-0000-00000000c001";
const AUTH_SIMPLE = "22222222-0000-0000-0000-00000000c002";
/** `/u4` est au seed du staff ; ce numéro-ci n'y est pas. */
const COMPTE_ADMIN = 4;
const COMPTE_SIMPLE = 97703;

/** Ce que PostgREST pose avant chaque requête. */
function commeSession(auth: string | null): string {
  return auth === null
    ? `reset request.jwt.claims;`
    : `set request.jwt.claims = '{"sub":"${auth}"}';`;
}

async function decorDuStaff(url: string): Promise<void> {
  //  PLUS DE SEED DE STAFF : depuis la 0075 la table est remplie par la
  //  relève, depuis le groupe Administrateurs du forum. Le décor pose
  //  donc sa propre ligne, comme il pose ses joueurs.
  await psql(
    url,
    `insert into staff (forum_user_id, pseudo) values (${COMPTE_ADMIN}, 'teenspirit')
       on conflict (forum_user_id) do update set pseudo = excluded.pseudo;`,
  );
  await psql(
    url,
    `delete from medaille_obtenue
       where joueur_id in (select id from joueur
         where forum_user_id in (${COMPTE_ADMIN}, ${COMPTE_SIMPLE}));
     --  PAR LE COMPTE D'AUTHENTIFICATION AUSSI, et pas seulement par
     --  le numéro de membre : joueur_courant() cherche le joueur par
     --  son auth_id, et deux personnages qui le partagent lui en
     --  font rendre un au hasard. Un essai laissé en plan ailleurs
     --  ferait alors échouer celui-ci, et on chercherait la panne dans
     --  le mauvais fichier.
     delete from joueur
       where forum_user_id in (${COMPTE_ADMIN}, ${COMPTE_SIMPLE})
          or auth_id in ('${AUTH_ADMIN}', '${AUTH_SIMPLE}');

     insert into joueur (forum_user_id, pseudo, groupe, auth_id, pokedollars)
       values (${COMPTE_ADMIN}, 'Jake du contrat', 'hardi', '${AUTH_ADMIN}', 0),
              (${COMPTE_SIMPLE}, 'Simple du contrat', 'doux', '${AUTH_SIMPLE}', 500);`,
  );
}

function essaiStaff(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `staff · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`staff · ${nom}`, async () => {
    await decor(url);
    await decorDuStaff(url);
    await corps(url);
  });
}

essaiStaff("sans session, personne n'est staff", async (url) => {
  assertEquals(
    await psql(url, `${commeSession(null)} select est_staff()`),
    "f",
  );
});

essaiStaff("la session d'une administratrice la reconnaît", async (url) => {
  assertEquals(
    await psql(url, `${commeSession(AUTH_ADMIN)} select est_staff()`),
    "t",
  );
  assertEquals(
    await psql(url, `${commeSession(AUTH_SIMPLE)} select est_staff()`),
    "f",
  );
});

essaiStaff(
  "« À répondre » compte les comptes de service du groupe comme staff (0170)",
  async (url) => {
    //  « je dois répondre alors que Arceus est un membre du staff » —
    //  26 décembre. Arceus est dans la table sans être un joueur.
    const ARCEUS = 97701;
    await psql(
      url,
      `delete from joueur where forum_user_id = ${ARCEUS};
     insert into staff (forum_user_id, pseudo) values (${ARCEUS}, 'Arceus du contrat')
       on conflict (forum_user_id) do update set pseudo = excluded.pseudo;`,
    );
    try {
      const rendu = JSON.parse(
        await psql(
          url,
          `${commeSession(AUTH_ADMIN)} select membres_pour_le_staff('{}'::jsonb)`,
        ),
      );
      assertEquals(rendu.staff.includes(ARCEUS), true);
      assertEquals(rendu.staff.includes(COMPTE_ADMIN), true);
      assertEquals(rendu.staff.includes(COMPTE_SIMPLE), false);
      //  La liste des membres, elle, ne change pas : un compte de service
      //  n'est pas quelqu'un à qui offrir.
      assertEquals(
        rendu.membres.some((m: { forumUserId: number }) => m.forumUserId === ARCEUS),
        false,
      );
    } finally {
      await psql(url, `delete from staff where forum_user_id = ${ARCEUS};`);
    }
  },
);

essaiStaff("la signature vient de la session, pas de la page", async (url) => {
  //  Laisser `par` passer par l'appel permettrait de signer au nom
  //  d'une autre, et l'historique ne servirait plus à rien.
  await psql(
    url,
    `${commeSession(AUTH_ADMIN)}
     select decerner_depuis_le_staff('{"forumUserId": ${COMPTE_SIMPLE},
       "medaille": "la-legende-de-rhode", "par": "staff:QuelquUnDAutre"}'::jsonb)`,
  );
  assertEquals(
    await psql(
      url,
      `select o.decernee_par from medaille_obtenue o
         join joueur j on j.id = o.joueur_id
        where o.medaille = 'la-legende-de-rhode'
          and j.forum_user_id = ${COMPTE_SIMPLE}`,
    ),
    "staff:teenspirit",
  );
});

essaiStaff("une joueuse ordinaire est refusée, et ça lève", async (url) => {
  //  Rendre un objet d'échec se confondrait avec « déjà obtenue », et
  //  on passerait la soirée à chercher pourquoi le bouton ne fait rien.
  let leve = "";
  try {
    await psql(
      url,
      `${commeSession(AUTH_SIMPLE)}
       select decerner_depuis_le_staff('{"forumUserId": ${COMPTE_SIMPLE},
         "medaille": "la-legende-de-rhode"}'::jsonb)`,
    );
  } catch (e) {
    leve = (e as Error).message;
  }
  assert(leve.includes("PAS_STAFF"), leve);
});

essaiStaff("le staff ne décerne pas ce que la relève sait compter", async (url) => {
  //  Sinon la date devient celle du clic plutôt que celle où la
  //  condition a été remplie, et la relève et le staff se disputent la
  //  même médaille.
  let leve = "";
  try {
    await psql(
      url,
      `${commeSession(AUTH_ADMIN)}
       select decerner_depuis_le_staff('{"forumUserId": ${COMPTE_SIMPLE},
         "medaille": "petit-collectionneur"}'::jsonb)`,
    );
  } catch (e) {
    leve = (e as Error).message;
  }
  assert(leve.includes("MEDAILLE_AUTOMATIQUE"), leve);
});

essaiStaff("le formulaire ne propose que les manuelles pas encore obtenues", async (url) => {
  const avant = await psql(
    url,
    `${commeSession(AUTH_ADMIN)}
     select jsonb_array_length(
       medailles_a_decerner('{"forumUserId": ${COMPTE_SIMPLE}}'::jsonb) -> 'aDecerner')`,
  );
  assertEquals(avant, "6");

  await psql(
    url,
    `${commeSession(AUTH_ADMIN)}
     select decerner_depuis_le_staff('{"forumUserId": ${COMPTE_SIMPLE},
       "medaille": "la-legende-de-rhode"}'::jsonb)`,
  );
  const apres = await psql(
    url,
    `${commeSession(AUTH_ADMIN)}
     select jsonb_array_length(
       medailles_a_decerner('{"forumUserId": ${COMPTE_SIMPLE}}'::jsonb) -> 'aDecerner')`,
  );
  assertEquals(apres, "5");
});

//  ── LE PANNEAU DEMANDE UN SEUL APPEL (0077) ───────────────────────
//
//  Le panneau affiche le pseudo, le compte et les deux listes. S'il
//  lui fallait trois appels, il pourrait en voir arriver deux et
//  afficher un nom sans son compte. Ce contrôle dit que la réponse
//  porte les cinq champs — et qu'ils disent la vérité, pas qu'ils
//  existent.
essaiStaff("la réponse porte tout ce que le panneau affiche", async (url) => {
  const vu = JSON.parse(
    await psql(
      url,
      `${commeSession(AUTH_ADMIN)}
       select medailles_a_decerner('{"forumUserId": ${COMPTE_SIMPLE}}'::jsonb)`,
    ),
  );
  assertEquals(vu.forumUserId, COMPTE_SIMPLE);
  //  LE PSEUDO VIENT DE LA BASE. Un numéro mal tapé doit donner un
  //  autre nom sous les yeux, pas un écran plausible.
  assertEquals(typeof vu.pseudo, "string");
  assert(vu.pseudo.length > 0, vu.pseudo);
  const total = await psql(url, "select count(*) from medaille");
  assertEquals(String(vu.total), total);
  const obtenues = await psql(
    url,
    `select count(*) from medaille_obtenue o
      join joueur j on j.id = o.joueur_id
     where j.forum_user_id = ${COMPTE_SIMPLE}`,
  );
  assertEquals(String(vu.obtenues), obtenues);
  //  AUCUNE AUTOMATIQUE DANS LA LISTE À COCHER : la relève les pose,
  //  et à la date où la condition a été remplie.
  assertEquals(vu.aDecerner.every((m: { slug: string }) => m.slug !== undefined), true);
  const auto = await psql(
    url,
    `select count(*) from medaille where mesure is not null
      and slug = any(array[${
      vu.aDecerner.map((m: { slug: string }) => `'${m.slug}'`).join(",") || "''"
    }])`,
  );
  assertEquals(auto, "0");
  assertEquals(Array.isArray(vu.obtenuesListe), true);
});

essaiStaff("ce qui vient d'être décerné passe dans les obtenues", async (url) => {
  //  LE PANNEAU RELIT APRÈS CHAQUE DÉCERNEMENT plutôt que de masquer
  //  la ligne. Ce contrôle dit que la relecture lui donne de quoi :
  //  la médaille a changé de liste, le compte a bougé, et la date et
  //  l'auteur sont là.
  const avant = JSON.parse(
    await psql(
      url,
      `${commeSession(AUTH_ADMIN)}
       select medailles_a_decerner('{"forumUserId": ${COMPTE_SIMPLE}}'::jsonb)`,
    ),
  );
  const cible = avant.aDecerner[0].slug;
  await psql(
    url,
    `${commeSession(AUTH_ADMIN)}
     select decerner_depuis_le_staff('{"forumUserId": ${COMPTE_SIMPLE},
       "medaille": "${cible}", "le": "2026-11-20"}'::jsonb)`,
  );
  const apres = JSON.parse(
    await psql(
      url,
      `${commeSession(AUTH_ADMIN)}
       select medailles_a_decerner('{"forumUserId": ${COMPTE_SIMPLE}}'::jsonb)`,
    ),
  );
  assertEquals(apres.obtenues, avant.obtenues + 1);
  assertEquals(apres.aDecerner.some((m: { slug: string }) => m.slug === cible), false);
  const posee = apres.obtenuesListe.find((m: { slug: string }) => m.slug === cible);
  assert(posee !== undefined, JSON.stringify(apres.obtenuesListe));
  assert(String(posee.obtenueLe).startsWith("2026-11-20"), posee.obtenueLe);
  assert(String(posee.par).length > 0, posee.par);
});

essaiStaff("la liste n'est pas lisible hors du staff", async (url) => {
  let leve = "";
  try {
    await psql(
      url,
      `${commeSession(AUTH_SIMPLE)}
       select medailles_a_decerner('{"forumUserId": ${COMPTE_SIMPLE}}'::jsonb)`,
    );
  } catch (e) {
    leve = (e as Error).message;
  }
  assert(leve.includes("PAS_STAFF"), leve);
});

// ── le staff vient du groupe du forum ───────────────────────────────

function essaiSynchro(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `staff · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`staff · ${nom}`, async () => {
    await psql(
      url,
      `delete from staff;
       insert into staff (forum_user_id, pseudo)
         values (4, 'teenspirit'), (5, 'Plumyts');`,
    );
    await corps(url);
  });
}

essaiSynchro("la liste du forum remplace la table, et dit ce qui bouge", async (url) => {
  const vu = await psql(
    url,
    `select synchroniser_le_staff('{"membres": [
       {"forumUserId": 4, "pseudo": "teenspirit"},
       {"forumUserId": 9, "pseudo": "Ozias"}]}'::jsonb)::text`,
  );
  assert(vu.includes('"entres": ["Ozias"]'), vu);
  assert(vu.includes('"sortis": ["Plumyts"]'), vu);
  assert(vu.includes('"total": 2'), vu);
  assertEquals(
    await psql(
      url,
      `select string_agg(pseudo, ',' order by forum_user_id) from staff`,
    ),
    "teenspirit,Ozias",
  );
});

essaiSynchro("un pseudo changé se met à jour sans compter comme une entrée", async (url) => {
  const vu = await psql(
    url,
    `select synchroniser_le_staff('{"membres": [
       {"forumUserId": 4, "pseudo": "TWOSTARS"},
       {"forumUserId": 5, "pseudo": "Plumyts"}]}'::jsonb)::text`,
  );
  assert(vu.includes('"entres": []'), vu);
  assert(vu.includes('"sortis": []'), vu);
  assertEquals(
    await psql(url, `select pseudo from staff where forum_user_id = 4`),
    "TWOSTARS",
  );
});

essaiSynchro("une liste vide est REFUSÉE, et personne ne perd ses droits", async (url) => {
  //  Le forum tombe, le gabarit change, la page répond 200 avec un
  //  corps vide : sans cette garde, plus personne ne pourrait rien
  //  valider le lendemain matin.
  let leve = "";
  try {
    await psql(url, `select synchroniser_le_staff('{"membres": []}'::jsonb)`);
  } catch (e) {
    leve = (e as Error).message;
  }
  assert(leve.includes("LISTE_VIDE"), leve);
  assertEquals(await psql(url, `select count(*) from staff`), "2");
});

essaiSynchro("une liste illisible est refusée aussi", async (url) => {
  //  Des entrées présentes mais toutes inexploitables : même danger,
  //  et `jsonb_array_length` ne l'aurait pas vu.
  let leve = "";
  try {
    await psql(
      url,
      `select synchroniser_le_staff('{"membres": [
         {"forumUserId": 0, "pseudo": ""}, {"pseudo": "sans numéro"}]}'::jsonb)`,
    );
  } catch (e) {
    leve = (e as Error).message;
  }
  assert(leve.includes("LISTE_ILLISIBLE"), leve);
  assertEquals(await psql(url, `select count(*) from staff`), "2");
});

/** Une session à ce seul essai : `joueur_courant()` cherche le joueur
 *  PAR son `auth_id`, et deux personnages partageant le même compte
 *  d'authentification lui en feraient rendre un au hasard. */
const AUTH_PARTANTE = "33333333-0000-0000-0000-00000000c003";

essaiSynchro("retirer quelqu'un du groupe lui retire ses droits", async (url) => {
  //  C'est tout l'intérêt de la 0075 : on ajoute au groupe sur le
  //  forum, on retire du groupe sur le forum, rien à redéployer.
  await psql(
    url,
    `delete from joueur where forum_user_id = 5 or auth_id = '${AUTH_PARTANTE}';
     insert into joueur (forum_user_id, pseudo, groupe, auth_id)
       values (5, 'Plumyts', 'doux', '${AUTH_PARTANTE}');`,
  );
  assertEquals(
    await psql(url, `${commeSession(AUTH_PARTANTE)} select est_staff()`),
    "t",
  );

  await psql(
    url,
    `select synchroniser_le_staff('{"membres": [
       {"forumUserId": 4, "pseudo": "teenspirit"}]}'::jsonb)`,
  );
  assertEquals(
    await psql(url, `${commeSession(AUTH_PARTANTE)} select est_staff()`),
    "f",
  );
});

// ── les comptes de service ──────────────────────────────────────────

/** Deux personnages sur la même session, un seul au staff. */
const AUTH_DEUX = "44444444-0000-0000-0000-00000000c004";

essaiSynchro("les droits sont à la personne, pas au personnage", async (url) => {
  //  Depuis la 0029 une connexion porte plusieurs personnages, et
  //  `joueur_courant()` en rend UN — lequel ne se décide pas. Les
  //  droits d'une administratrice ne peuvent pas dépendre d'un tirage.
  await psql(
    url,
    `delete from joueur
       where auth_id = '${AUTH_DEUX}' or forum_user_id in (4, 92);
     insert into joueur (forum_user_id, pseudo, groupe, auth_id) values
       (4,  'Jake Dalziel', 'hardi', '${AUTH_DEUX}'),
       (92, 'Second perso', 'doux',  '${AUTH_DEUX}');`,
  );
  assertEquals(
    await psql(url, `${commeSession(AUTH_DEUX)} select est_staff()`),
    "t",
  );
});

essaiSynchro("un compte de service n'a pas de maison, et en ouvre quand même", async (url) => {
  await psql(url, `delete from joueur where forum_user_id = 3;`);
  const vu = await psql(
    url,
    `select inscrire_un_compte_de_service('{"forumUserId": 3,
       "pseudo": "Maître du Jeu", "courriel": "staff@example.org"}'::jsonb)::text`,
  );
  assert(vu.includes('"nouveau": true'), vu);

  //  PAS DE MAISON : sinon il entrerait dans le répertoire des
  //  personnages et dans le balayage des médailles.
  assertEquals(
    await psql(url, `select groupe is null from joueur where forum_user_id = 3`),
    "t",
  );

  //  Réclamé par sa boîte, il ouvre les droits.
  await psql(
    url,
    `update joueur set auth_id = '55555555-0000-0000-0000-00000000c005'
      where forum_user_id = 3;
     insert into staff (forum_user_id, pseudo) values (3, 'Maître du Jeu')
       on conflict (forum_user_id) do nothing;`,
  );
  assertEquals(
    await psql(
      url,
      `${commeSession("55555555-0000-0000-0000-00000000c005")} select est_staff()`,
    ),
    "t",
  );
});

essaiSynchro("un compte de service sans adresse est refusé", async (url) => {
  //  `lier_mon_personnage()` rassemble les personnages par boîte mail :
  //  sans adresse, la ligne serait inatteignable.
  let leve = "";
  try {
    await psql(
      url,
      `select inscrire_un_compte_de_service('{"forumUserId": 3,
         "pseudo": "Maître du Jeu"}'::jsonb)`,
    );
  } catch (e) {
    leve = (e as Error).message;
  }
  assert(leve.includes("COURRIEL_MANQUANT"), leve);
});
