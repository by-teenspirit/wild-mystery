// ════════════════════════════════════════════════════════════════════
//  src/contrat/services.supabase.test.ts
//
//  Les fonctions SQL de `0001` et `0002` qui n'avaient JAMAIS été
//  exécutées par un test.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  Parce que trois fonctions de cette génération se sont révélées
//  cassées en trois jours, et toujours de la même façon : une réécriture
//  qui corrige un détail et perd le reste.
//
//    · `servir_commande` (0002) n'a jamais servi une commande — une
//      ambiguïté SQL à sa dernière ligne (réparée en `0011`) ;
//    · `ranger_pokedex` (0002 puis 0004) rangeait des sujets non clos et
//      n'enregistrait aucune capture (réparée en `0012`) ;
//    · `rendre_fossile` (0002) écrivait son refus puis levait, ce qui
//      annulait le refus (réparée en `0013`) ;
//    · `pensions_a_rendre` (0002 puis 0004) cherche une clé que personne
//      n'écrit — **pas réparée**, voir l'en-tête de `0013`.
//
//  Quatre sur quatre. Les cinq autres de la même génération n'avaient
//  aucun test, et personne ne savait si elles marchaient. Ce fichier le
//  dit, et les empêche de se casser en silence à la prochaine
//  réécriture.
//
//  ── ELLES SONT APPELÉES EN DIRECT, PAS PAR UN ADAPTATEUR ────────────
//
//  Ces fonctions sont antérieures à la convention `(p jsonb) returns
//  jsonb` posée en `0003` : elles prennent des arguments positionnels,
//  et aucun adaptateur du dépôt ne les appelle encore. Ce qu'on éprouve
//  ici est donc **le SQL lui-même**, par `psql`, et c'est exactement ce
//  qui manquait.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
//  Sans ça il s'annonce ignoré, à voix haute.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertRejects } from "@std/assert";
import { MenageSupabase, PaliersSupabase } from "../adaptateurs/supabase/services.ts";
import { appelPsql } from "./appel-psql.ts";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const ANNA = "bbbb1111-0000-0000-0000-0000000000s1".replace("s", "a");
const BORIS = "bbbb1111-0000-0000-0000-0000000000b1";
const POKEMON = "cccc1111-0000-0000-0000-0000000000a1";
const PENSION = "dddd1111-0000-0000-0000-0000000000a1";
const COMPTE_ANNA = 95101;
const COMPTE_BORIS = 95102;
/** Amonita, parce que les fossiles en donnent. */
const AMONITA = 138;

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

/** Le décor : deux joueuses, un pokémon de niveau 1, rien d'autre.
 *
 *  `niveau_au_depot` et `tarif` sont NOT NULL sur `pension` — relevé en
 *  les oubliant, ce qui a fait échouer le premier jet de ce fichier. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `--  LES ACCUSÉS AVANT LES PENSIONS (0108) : pension_id casse en
     --  cascade, mais message_id est unique, et un essai qui réemploie
     --  un numéro de message échouerait sur la ligne d'avant.
     delete from pension_annonce where joueur_id in ('${ANNA}', '${BORIS}');
     delete from pension_gerance where gerant_id in ('${ANNA}', '${BORIS}')
        or sujet_id in (1028, 1099);
     delete from pension where joueur_id in ('${ANNA}', '${BORIS}');
     delete from badge where joueur_id in ('${ANNA}', '${BORIS}');
     delete from registre where joueur_id in ('${ANNA}', '${BORIS}');
     delete from pokedex where joueur_id in ('${ANNA}', '${BORIS}');
     delete from pokemon where joueur_id in ('${ANNA}', '${BORIS}');
     delete from sac where joueur_id in ('${ANNA}', '${BORIS}');
     delete from analyse_fossile where joueur_id in ('${ANNA}', '${BORIS}');
     --  cloture.clos_par n'a PAS de cascade, et c'est voulu : une
     --  clôture ne doit pas disparaître avec le joueur qui l'a demandée.
     --  Donc il faut l'effacer explicitement, sinon la suppression de la
     --  joueuse est refusée — ce qui a fait tomber trois tests de ce
     --  fichier au premier jet.
     delete from cloture where clos_par in ('${ANNA}', '${BORIS}');
     delete from joueur where id in ('${ANNA}', '${BORIS}')
        or forum_user_id in (${COMPTE_ANNA}, ${COMPTE_BORIS}, 95199);

     insert into espece (id, nom_fr, types, stade, pv_base)
       values (${AMONITA}, 'Amonita', array['roche','eau'], 1, 35)
       on conflict (id) do nothing;

     insert into joueur (id, forum_user_id, pseudo, pokedollars, jeton) values
       ('${ANNA}', ${COMPTE_ANNA}, 'Anna des services', 5000, 'JETON-DE-CONTRAT'),
       ('${BORIS}', ${COMPTE_BORIS}, 'Boris des services', 0, null);

     insert into pokemon (id, joueur_id, espece_id, niveau, xp, emplacement, position)
       values ('${POKEMON}', '${ANNA}', ${AMONITA}, 1, 0, 'equipe', 1);`,
  );
}

function essai(
  nom: string,
  corps: (url: string) => Promise<void>,
): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `services réels · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`services réels · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

// ── le barème d'expérience ──────────────────────────────────────────

essai("`seuil` suit la formule de la planche", async (url) => {
  //  `100 * n * (n+1) / 2`. On vérifie les bornes autant que le milieu :
  //  c'est un entier 32 bits, et un barème qui déborde au niveau 100
  //  ne se verrait qu'au niveau 100.
  const r = await psql(
    url,
    `select seuil(1::smallint) || ' ' || seuil(5::smallint) || ' ' ||
            seuil(50::smallint) || ' ' || seuil(100::smallint)`,
  );
  assertEquals(r, "100 1500 127500 505000");
});

essai("`monter_niveaux` monte de plusieurs crans d'un coup", async (url) => {
  //  Un RP peut rapporter beaucoup d'un coup : la fonction doit vider
  //  l'XP accumulée jusqu'au bon palier, pas monter d'un seul niveau.
  await psql(url, `update pokemon set xp = 1500 where id = '${POKEMON}'`);
  assertEquals(await psql(url, `select monter_niveaux('${POKEMON}')`), "4");
  assertEquals(await psql(url, `select niveau from pokemon where id = '${POKEMON}'`), "5");

  //  Et elle ne remonte pas si rien n'a changé.
  assertEquals(await psql(url, `select monter_niveaux('${POKEMON}')`), "0");
});

essai("`monter_niveaux` s'arrête à 100", async (url) => {
  await psql(url, `update pokemon set niveau = 99, xp = 99999999 where id = '${POKEMON}'`);
  await psql(url, `select monter_niveaux('${POKEMON}')`);
  assertEquals(await psql(url, `select niveau from pokemon where id = '${POKEMON}'`), "100");
});

// ── la pension ──────────────────────────────────────────────────────

essai("`rendre_pension` : le rythme de la pension, dix niveaux au plafond", async (url) => {
  //  ── CE TEST A CHANGÉ DE RÈGLE LE 23 NOVEMBRE ──────────────────────
  //
  //  Il portait un avertissement : « la planche 50 §2 a déclaré cette
  //  règle FAUSSE ». Callista l'a tranchée — « y'a la pension publique
  //  et n'importe quel joueur peut ouvrir la sienne » — et la 0065
  //  l'écrit : dix jours par niveau chez Aulne, sept chez un joueur,
  //  dix niveaux au plafond, l'horloge partant de l'ACCEPTATION.
  //
  //  Ce qui ne change pas, et que ce test garde : l'arithmétique, le
  //  retour en boîte, la libération de la case, et le refus du rejeu.
  await psql(
    url,
    `insert into pension (id, joueur_id, pokemon_id, depose_le, accepte_le,
                          niveau_au_depot, tarif)
     values ('${PENSION}', '${ANNA}', '${POKEMON}',
             now() - interval '35 days', now() - interval '35 days', 1, 100)`,
  );
  //  `gerant_id` EST NUL : c'est la pension publique, donc dix jours
  //  par niveau. 35 jours en donnent trois.
  const rendu = await psql(
    url,
    `select rendre_pension(jsonb_build_object('pensionId','${PENSION}'))->>'niveaux'`,
  );
  assertEquals(rendu, "3");

  const apres = await psql(
    url,
    `select niveau || ' ' || xp || ' ' || emplacement || ' ' ||
            coalesce(position::text, 'nulle')
       from pokemon where id = '${POKEMON}'`,
  );
  //  Niveau 4, et l'XP remontée au seuil du niveau atteint : sinon un
  //  pokémon sorti de pension redescendrait au premier gain d'XP.
  //  ET IL A UNE CASE (0138) : la première libre, puisque ce séjour ne
  //  dit pas d'où il venait. « En boîte sans case », c'était un Pokémon
  //  que l'onglet comptait et que la grille ne montrait pas.
  assertEquals(apres, "4 1000 boite 1");

  //  Le pokémon QUITTE l'équipe. Une place se libère, et il ne peut pas
  //  être en pension et au combat.
  assert(apres.includes("boite"));
});

essai("`rendre_pension` refuse un second retrait, en le disant", async (url) => {
  //  CE N'EST PLUS UNE LEVÉE MAIS UN REFUS : la forme de
  //  `boutique_servir` (0011). Un `raise` annulerait la transaction et
  //  donc la trace du refus, et la relève a besoin de savoir pourquoi
  //  elle n'a rien rendu.
  await psql(
    url,
    `insert into pension (id, joueur_id, pokemon_id, depose_le, accepte_le,
                          niveau_au_depot, tarif)
     values ('${PENSION}', '${ANNA}', '${POKEMON}', now() - interval '12 days',
             now() - interval '12 days', 1, 100)`,
  );
  await psql(url, `select rendre_pension(jsonb_build_object('pensionId','${PENSION}'))`);
  assertEquals(
    await psql(
      url,
      `select rendre_pension(jsonb_build_object('pensionId','${PENSION}'))->>'raison'`,
    ),
    "DEJA_RENDU",
  );
});

essai(
  "`rendre_pension` ne donne rien en dessous du pas, et ne fait rien payer",
  async (url) => {
    //  ZÉRO NIVEAU, ZÉRO POKÉDOLLAR. Faire payer un séjour qui n'a rien
    //  donné serait faire payer l'attente — et l'annexe V1 dit l'inverse :
    //  « régler ainsi la somme demandée » vient APRÈS « lorsque les
    //  niveaux sont atteints ».
    await psql(
      url,
      `insert into pension (id, joueur_id, pokemon_id, depose_le, accepte_le,
                          niveau_au_depot, tarif)
     values ('${PENSION}', '${ANNA}', '${POKEMON}', now() - interval '9 days',
             now() - interval '9 days', 1, 100)`,
    );
    const avant = await psql(url, `select pokedollars from joueur where id = '${ANNA}'`);
    assertEquals(
      await psql(
        url,
        `select rendre_pension(jsonb_build_object('pensionId','${PENSION}'))->>'niveaux'`,
      ),
      "0",
    );
    assertEquals(await psql(url, `select pokedollars from joueur where id = '${ANNA}'`), avant);
    assertEquals(await psql(url, `select paye from pension where id = '${PENSION}'`), "0");
  },
);

essai("un Pokémon qui attend à la porte ne se reprend pas", async (url) => {
  //  « Le dépôt n'est effectif qu'une fois que le gérant l'a accepté. »
  //  L'horloge part de `accepte_le` : sans acceptation, il n'y a pas de
  //  séjour à compter, et le dire vaut mieux que rendre zéro niveau
  //  sans explication.
  await psql(
    url,
    `insert into pension (id, joueur_id, pokemon_id, depose_le, niveau_au_depot, tarif)
     values ('${PENSION}', '${ANNA}', '${POKEMON}', now() - interval '30 days', 1, 100)`,
  );
  assertEquals(
    await psql(
      url,
      `select rendre_pension(jsonb_build_object('pensionId','${PENSION}'))->>'raison'`,
    ),
    "PAS_ENCORE_PRIS",
  );
});

// ── le palier ───────────────────────────────────────────────────────

essai("`paliers_a_revoir` compte les badges, pas les RP", async (url) => {
  //  Rien à revoir au départ : tout le monde est au palier 1 sans badge.
  const avant = await psql(
    url,
    `select count(*) from paliers_a_revoir() where id = '${ANNA}'`,
  );
  assertEquals(avant, "0");

  //  Trois badges → palier 2 (planche 18 : « palier 2 à trois badges,
  //  palier 3 à sept »).
  await psql(
    url,
    `insert into badge (joueur_id, arene) values
       ('${ANNA}', 'Arène Roche'), ('${ANNA}', 'Arène Vol'), ('${ANNA}', 'Arène Feu')`,
  );
  assertEquals(
    await psql(url, `select palier_attendu from paliers_a_revoir() where id = '${ANNA}'`),
    "2",
  );

  //  Sept → palier 3.
  await psql(
    url,
    `insert into badge (joueur_id, arene) values
       ('${ANNA}', 'Arène Acier'), ('${ANNA}', 'Arène Eau'),
       ('${ANNA}', 'Arène Ténèbres'), ('${ANNA}', 'Arène Plante')`,
  );
  assertEquals(
    await psql(url, `select palier_attendu from paliers_a_revoir() where id = '${ANNA}'`),
    "3",
  );

  //  Et quand le palier du joueur est à jour, elle ne le liste plus :
  //  c'est ce qui en fait une file de travail et pas un rapport.
  await psql(url, `update joueur set palier = 3 where id = '${ANNA}'`);
  assertEquals(
    await psql(url, `select count(*) from paliers_a_revoir() where id = '${ANNA}'`),
    "0",
  );
});

// ── la liaison des comptes ──────────────────────────────────────────

essai("`lier_compte` lie une fois, et une seule", async (url) => {
  //  C'est la porte d'entrée de tout le jeu : sans liaison, un compte
  //  Forumactif n'a pas de fiche, et la boutique le refuse.
  const lie = await psql(url, `select lier_compte('JETON-DE-CONTRAT', 95199, 'Anna liée')`);
  assertEquals(lie, ANNA);

  const etat = await psql(
    url,
    `select forum_user_id || ' ' || pseudo || ' ' ||
            (jeton is null) || ' ' || (lie_le is not null)
       from joueur where id = '${ANNA}'`,
  );
  //  Le jeton est CONSOMMÉ, et la date de liaison posée : les deux
  //  ensemble sont ce qui empêche de rejouer.
  assertEquals(etat, "95199 Anna liée true true");

  await assertRejects(
    () => psql(url, `select lier_compte('JETON-DE-CONTRAT', 95199, 'Anna liée')`),
    Error,
    "JETON_INVALIDE",
  );
});

essai("`lier_compte` refuse un jeton inconnu", async (url) => {
  await assertRejects(
    () => psql(url, `select lier_compte('PAS-UN-JETON', 95199, 'Personne')`),
    Error,
    "JETON_INVALIDE",
  );
});

// ── le ménage ───────────────────────────────────────────────────────

essai("`oublier_les_abandons` n'efface que les vieux sujets NON CLOS", async (url) => {
  //  Trois sujets : un vieux abandonné, un vieux clôturé, un récent.
  //  Seul le premier doit partir — effacer le registre d'un sujet clos
  //  détruirait la trace de ce qui a été versé.
  await psql(
    url,
    `insert into registre (sujet_id, joueur_id, message_id, type, charge, code) values
       (9601, '${ANNA}', 96001, 'croise', '{"especeId":${AMONITA}}'::jsonb, 'V'),
       (9602, '${ANNA}', 96002, 'croise', '{"especeId":${AMONITA}}'::jsonb, 'C'),
       (9603, '${ANNA}', 96003, 'croise', '{"especeId":${AMONITA}}'::jsonb, 'R');
     update registre set cree_le = now() - interval '90 days'
      where sujet_id in (9601, 9602);
     insert into cloture (sujet_id, clos_par, resultat, code, bilan, mentionne)
       values (9602, '${ANNA}', '[]'::jsonb, 'C', 'bilan', 'Anna')
       on conflict (sujet_id) do nothing;`,
  );

  assertEquals(await psql(url, `select oublier_les_abandons(60)`), "1");

  const restants = await psql(
    url,
    `select string_agg(distinct sujet_id::text, ',' order by sujet_id::text)
       from registre where sujet_id between 9601 and 9603`,
  );
  assertEquals(restants, "9602,9603", "le clôturé et le récent doivent rester");
});

essai("`oublier_les_abandons` ne touche à rien quand tout est récent", async (url) => {
  await psql(
    url,
    `insert into registre (sujet_id, joueur_id, message_id, type, charge, code)
     values (9604, '${ANNA}', 96004, 'croise', '{"especeId":${AMONITA}}'::jsonb, 'N')`,
  );
  assertEquals(await psql(url, `select oublier_les_abandons(60)`), "0");
});

// ── le fossile : la fonction marche, la DONNÉE manque ───────────────

essai("`rendre_fossile` : un fossile sans espèce n'est PAS la faute du joueur", async (url) => {
  //  `fossile_espece` est VIDE, relevé le 6 octobre. C'est la table que
  //  Callista doit écrire : quel fossile donne quelle espèce.
  //
  //  Ce test ne demande donc pas que la réanimation marche — elle ne
  //  peut pas. Il demande qu'elle **échoue en le disant**, parce qu'une
  //  table vide est exactement l'état où on se trouve, et qu'un message
  //  obscur à ce moment-là coûterait une soirée.
  await psql(
    url,
    `insert into objet (id, slug, nom, famille, prix, en_vente)
       overriding system value
       values (9510, 'fossile-de-services', 'Fossile de services', 'fossile', null, false)
       on conflict (id) do nothing;
     insert into sac (joueur_id, objet_id, quantite) values ('${ANNA}', 9510, 1)
       on conflict (joueur_id, objet_id) do update set quantite = 1;
     delete from analyse_fossile where message_id = 96100;
     insert into analyse_fossile (joueur_id, objet_id, message_id, code)
       values ('${ANNA}', 9510, 96100, 'WM-F');`,
  );
  const id = await psql(
    url,
    `select id from analyse_fossile where message_id = 96100`,
  );
  const verdict = await psql(
    url,
    `select rendre_fossile(jsonb_build_object('analyseId', '${id}')) ->> 'motif'`,
  );
  assertEquals(verdict, "FOSSILE_SANS_ESPECE");

  //  L'analyse RESTE EN ATTENTE, et c'est voulu : la donnée manque de
  //  NOTRE côté, pas du sien. Le jour où `fossile_espece` sera écrite,
  //  sa demande repartira toute seule.
  assertEquals(
    await psql(url, `select etat from analyse_fossile where id = '${id}'`),
    "en_attente",
  );
  //  Et le fossile reste dans le sac : on n'a rien consommé.
  assertEquals(
    await psql(url, `select quantite from sac where joueur_id = '${ANNA}' and objet_id = 9510`),
    "1",
  );
});

essai("`rendre_fossile` refuse si le joueur n'a pas le fossile", async (url) => {
  //  Et il MARQUE l'analyse refusée au lieu de la laisser en attente —
  //  sinon la relève la repasserait indéfiniment, comme la boutique le
  //  faisait avant `0011`.
  await psql(
    url,
    `insert into objet (id, slug, nom, famille, prix, en_vente)
       overriding system value
       values (9511, 'fossile-absent', 'Fossile absent', 'fossile', null, false)
       on conflict (id) do nothing;
     delete from analyse_fossile where message_id = 96101;
     insert into analyse_fossile (joueur_id, objet_id, message_id, code)
       values ('${ANNA}', 9511, 96101, 'WM-G');`,
  );
  const id = await psql(url, `select id from analyse_fossile where message_id = 96101`);
  const verdict = await psql(
    url,
    `select rendre_fossile(jsonb_build_object('analyseId', '${id}')) ->> 'motif'`,
  );
  assertEquals(verdict, "FOSSILE_ABSENT");

  //  LE TEST QUI A TROUVÉ LE DÉFAUT. Avant `0013`, la fonction écrivait
  //  `refusee` puis levait — et le `raise` annulait l'écriture. L'analyse
  //  restait `en_attente`, donc la relève l'aurait repassée toutes les
  //  cinq minutes, pour toujours.
  assertEquals(
    await psql(url, `select etat from analyse_fossile where id = '${id}'`),
    "refusee",
    "un refus doit SURVIVRE : voir l'en-tête de la migration 0013",
  );
});

// ── 0018 · le palier appliqué, à travers l'adaptateur ───────────────
//
//  Les deux `essai` qui suivent passent par `PaliersSupabase` et
//  `MenageSupabase`, pas par `psql` directement. C'est le point : ce sont
//  les SEULS tests du dépôt où l'adaptateur et le SQL s'exécutent
//  ensemble. Un test qui appelle la fonction SQL à la main valide le SQL ;
//  un test qui double l'appel valide l'adaptateur ; aucun des deux ne
//  valide leur rencontre — et c'est là qu'une fonction qui change de
//  forme fait des dégâts silencieux.

essai("`paliers_appliquer` ÉCRIT le palier, et dit qui a bougé", async (url) => {
  const paliers = new PaliersSupabase(appelPsql({ url }));

  //  ── ON PART D'UNE BASE EN RÈGLE, PAS D'UNE BASE VIDE ───────────
  //
  //  `paliers_appliquer` est GLOBALE : elle regarde tous les joueurs,
  //  pas seulement les deux de ce fichier. Un dresseur laissé par un
  //  autre contrat — celui de la carte dresseur en pose un au palier 2
  //  avec un seul badge — la fait donc répondre « un joueur a bougé »
  //  alors que ce fichier n'a rien fait.
  //
  //  Ce passage à vide remet tout le monde d'accord. Ce qu'on mesure
  //  ensuite est l'ÉCART que ce test crée, et c'est la seule chose
  //  qu'il peut honnêtement mesurer sur une fonction globale.
  //
  //  Le défaut était là avant aujourd'hui : la suite de contrats ne
  //  tourne pas dans la barrière ordinaire, donc personne ne la voyait
  //  tomber.
  await paliers.appliquer();
  assertEquals(await paliers.appliquer(), []);

  //  Trois badges pour Anna.
  await psql(
    url,
    `insert into badge (joueur_id, arene) values
       ('${ANNA}', 'Arène Roche'), ('${ANNA}', 'Arène Vol'), ('${ANNA}', 'Arène Feu')`,
  );

  const monte = await paliers.appliquer();
  assertEquals(monte.length, 1);
  assertEquals(monte[0].pseudo, "Anna des services");
  assertEquals([monte[0].avant, monte[0].apres], [1, 2]);
  //  ET LE PALIER EST ÉCRIT EN BASE, pas seulement annoncé. C'est toute
  //  la différence avec `paliers_a_revoir`, qui ne faisait que lister.
  assertEquals(await psql(url, `select palier from joueur where id = '${ANNA}'`), "2");

  //  IDEMPOTENTE : un second passage ne trouve plus rien. Sans ça, la
  //  relève annoncerait la même montée toutes les cinq minutes.
  assertEquals(await paliers.appliquer(), []);

  //  ET ELLE REDESCEND. Un badge retiré — une erreur de staff corrigée —
  //  ramène le palier, et la tâche le dit dans le même sens.
  await psql(url, `delete from badge where joueur_id = '${ANNA}' and arene = 'Arène Feu'`);
  const redescend = await paliers.appliquer();
  assertEquals(redescend.length, 1);
  assertEquals([redescend[0].avant, redescend[0].apres], [2, 1]);
  assertEquals(await psql(url, `select palier from joueur where id = '${ANNA}'`), "1");
});

essai("`paliers_appliquer` passe au palier 3 à sept badges", async (url) => {
  const paliers = new PaliersSupabase(appelPsql({ url }));
  await psql(
    url,
    `insert into badge (joueur_id, arene)
       select '${ANNA}', 'Arène ' || g from generate_series(1, 7) g`,
  );
  const monte = await paliers.appliquer();
  assertEquals(monte.length, 1);
  assertEquals(monte[0].apres, 3);
  //  LE BARÈME N'EST PLUS ÉCRIT QU'UNE FOIS : `palier_pour`. Il l'était
  //  trois fois dans `paliers_a_revoir` — même expression recopiée au
  //  `select` et au `having`. On vérifie que les deux fonctions
  //  s'accordent, puisque l'ancienne reste pour la lecture à la main.
  assertEquals(await psql(url, `select count(*) from paliers_a_revoir()`), "0");
});

// ── 0018 · le ménage, à travers l'adaptateur ────────────────────────

essai("`menage_oublier_les_abandons` oublie l'abandon et garde le reste", async (url) => {
  const menage = new MenageSupabase(appelPsql({ url }));

  //  `resultat` EST UN TABLEAU, et la clôture écrite ici doit lui
  //  ressembler. Cette garniture portait `'{}'` depuis `0018`, quand
  //  `resultat` était encore l'objet compté par `jsonb_object_agg`
  //  (`0001`). Depuis `0086`, `appliquer_cloture` y met
  //  `p->'versements'` — un tableau —, et le déclencheur `etoiler_a_la
  //  _cloture` (`0063`) le parcourt avec `jsonb_array_elements`, qui
  //  refuse un objet. Le cas tombait donc sur « cannot extract elements
  //  from an object », pour une garniture fausse et pas pour le ménage.
  //
  //  Trois sujets : un vieux jamais clos, un vieux CLOS, un récent.
  //  Le registre d'un sujet clos est FIGÉ par un déclencheur, donc on
  //  écrit d'abord et on clôt ensuite — l'ordre inverse est refusé, et
  //  c'est une garde qui a déjà attrapé un test avant moi.
  //  ET ON EFFACE LA CLÔTURE D'ABORD. Elle n'a pas de `clos_par`,
  //  donc le ménage du décor — qui efface par joueur — ne la voyait
  //  pas : elle survivait d'un passage à l'autre, et le SECOND
  //  lancement tombait sur « le sujet 9102 est clôturé, son registre
  //  est figé ». Un contrat qui ne passe qu'une fois ne garde rien.
  await psql(
    url,
    `delete from cloture where sujet_id in (9101, 9102, 9103);
     insert into registre (joueur_id, sujet_id, message_id, type, charge, code, cree_le) values
       ('${ANNA}', 9101, 91011, 'croise', '{"especeId":25}', 'm1', now() - interval '90 days'),
       ('${ANNA}', 9101, 91012, 'croise', '{"especeId":26}', 'm2', now() - interval '89 days'),
       ('${ANNA}', 9102, 91021, 'croise', '{"especeId":27}', 'm3', now() - interval '95 days'),
       ('${ANNA}', 9103, 91031, 'croise', '{"especeId":28}', 'm4', now() - interval '2 days');
     insert into cloture (sujet_id, clos_le, resultat, code)
       values (9102, now() - interval '94 days', '[]'::jsonb, 'k-menage');`,
  );

  const fait = await menage.oublierLesAbandons();
  //  UN sujet, DEUX lignes : c'est le sujet 9101. Le compte des sujets
  //  est le chiffre qui se lit ; celui des lignes dit l'ampleur.
  assertEquals(fait, { sujets: 1, lignes: 2, jours: 60 });

  //  CE QUI RESTE : le sujet CLOS, parce que son registre est la pièce
  //  justificative de ce qui a été versé, et le RÉCENT, qui n'est pas
  //  abandonné — il est en cours.
  assertEquals(
    await psql(
      url,
      `select string_agg(distinct sujet_id::text, ',' order by sujet_id::text)
                       from registre where sujet_id in (9101, 9102, 9103)`,
    ),
    "9102,9103",
  );

  //  IDEMPOTENT : il ne reste rien à oublier.
  assertEquals(await menage.oublierLesAbandons(), { sujets: 0, lignes: 0, jours: 60 });
});

essai("`menage_oublier_les_abandons` respecte la fenêtre qu'on lui donne", async (url) => {
  const menage = new MenageSupabase(appelPsql({ url }));
  await psql(
    url,
    `insert into registre (joueur_id, sujet_id, message_id, type, charge, code, cree_le) values
       ('${ANNA}', 9201, 92011, 'croise', '{"especeId":25}', 'n1', now() - interval '10 days')`,
  );

  //  À soixante jours, dix jours ne sont pas un abandon.
  assertEquals((await menage.oublierLesAbandons(60)).sujets, 0);
  //  À cinq, si — et la base rend la fenêtre qu'elle a appliquée, ce qui
  //  est ce qu'on journalise.
  assertEquals(await menage.oublierLesAbandons(5), { sujets: 1, lignes: 1, jours: 5 });
});

essai("`menage_oublier_les_abandons` refuse une fenêtre absurde", async (url) => {
  //  Zéro jour effacerait TOUT le registre non clos, y compris les
  //  sujets en cours d'écriture. La fonction lève plutôt que d'obéir, et
  //  l'adaptateur laisse remonter : ce n'est pas un refus métier dont il
  //  faut se souvenir, c'est un appel qui n'aurait pas dû être écrit.
  const menage = new MenageSupabase(appelPsql({ url }));
  await assertRejects(() => menage.oublierLesAbandons(0));
});

// ── LA LECTURE DU SUJET, 0106 ───────────────────────────────────────

essai("`pensionnaires_du_sujet` dit la MÊME chose que `rendre_pension`", async (url) => {
  //  ── POURQUOI CET ESSAI EST LE SEUL QUI COMPTE ─────────────────────
  //
  //  « ça actualise le sujet pour montrer […] combien de niveaux
  //  gagnés. » Le tableau du sujet et le retrait font le MÊME calcul,
  //  écrit à deux endroits : `rendre_pension` (0065) et
  //  `pensionnaires_du_sujet` (0106). Le jour où ils divergent, le
  //  sujet annonce trois niveaux et le retrait en donne deux — et on
  //  vient réclamer le troisième. Cet essai les tient côte à côte.
  const SUJET = 10280;
  await psql(
    url,
    `insert into pension_gerance (sujet_id, gerant_id, tarif)
     values (${SUJET}, null, 500)
     on conflict do nothing;
     insert into pension (id, joueur_id, pokemon_id, depose_le, accepte_le,
                          niveau_au_depot, tarif, sujet_id)
     values ('${PENSION}', '${ANNA}', '${POKEMON}',
             now() - interval '35 days', now() - interval '35 days', 1, 100, ${SUJET})`,
  );

  const lu = await psql(
    url,
    `select pensionnaires_du_sujet(jsonb_build_object('sujetId', ${SUJET}))`,
  );
  const liste = JSON.parse(lu);
  assertEquals(liste.length, 1, lu);
  assertEquals(liste[0].pseudo !== "", true, lu);
  assertEquals(liste[0].jours, 35);
  //  TRENTE-CINQ JOURS, DIX PAR NIVEAU : trois. Le même chiffre que
  //  l'essai du retrait juste au-dessus, et c'est voulu.
  assertEquals(liste[0].niveauxGagnes, 3);
  assertEquals(liste[0].niveauAuDepot, 1);
  //  LE TARIF EST UN PRIX PAR JOUR depuis la 0130 : c'est celui de la
  //  ligne de pension, pas la somme que la reprise prélèvera.
  assertEquals(liste[0].tarif, 100);

  //  ET MAINTENANT ON REND, et le chiffre doit être le même.
  const rendu = await psql(
    url,
    `select rendre_pension(jsonb_build_object('pensionId','${PENSION}'))->>'niveaux'`,
  );
  assertEquals(rendu, String(liste[0].niveauxGagnes));

  //  RENDU, IL QUITTE LA LISTE. Un tableau qui garderait les
  //  pensionnaires partis grossirait sans fin.
  assertEquals(
    JSON.parse(
      await psql(url, `select pensionnaires_du_sujet(jsonb_build_object('sujetId', ${SUJET}))`),
    ).length,
    0,
  );
  await psql(url, `delete from pension_gerance where sujet_id = ${SUJET}`);
});

essai("un dépôt qui attend d'être pris gagne ZÉRO niveau, et le dit", async (url) => {
  //  Le séjour commence à l'ACCEPTATION, pas au dépôt. Un pokémon
  //  déposé il y a trente jours chez un gérant qui ne l'a pas encore
  //  pris n'a rien gagné — et `rendre_pension` refuse même de le
  //  rendre (`PAS_ENCORE_PRIS`). Le tableau doit dire la même chose,
  //  sinon le joueur croit avoir trois niveaux qui l'attendent.
  const SUJET = 10281;
  await psql(
    url,
    `insert into pension_gerance (sujet_id, gerant_id, tarif)
     values (${SUJET}, null, 500) on conflict do nothing;
     insert into pension (id, joueur_id, pokemon_id, depose_le,
                          niveau_au_depot, tarif, sujet_id)
     values ('${PENSION}', '${ANNA}', '${POKEMON}',
             now() - interval '30 days', 1, 500, ${SUJET})`,
  );
  const liste = JSON.parse(
    await psql(url, `select pensionnaires_du_sujet(jsonb_build_object('sujetId', ${SUJET}))`),
  );
  assertEquals(liste.length, 1);
  assertEquals(liste[0].jours, 0);
  assertEquals(liste[0].niveauxGagnes, 0);
  assertEquals(liste[0].acceptePar, null);
  await psql(url, `delete from pension_gerance where sujet_id = ${SUJET}`);
});

essai("un sujet sans pension ouverte rend une liste vide, pas une erreur", async (url) => {
  //  `[]` ET PAS `null` : le navigateur affiche « personne pour
  //  l'instant » dans les deux cas, et un `null` l'obligerait à
  //  distinguer deux riens.
  assertEquals(
    await psql(url, `select pensionnaires_du_sujet(jsonb_build_object('sujetId', 999999))`),
    "[]",
  );
  assertEquals(
    await psql(url, `select pensionnaires_du_sujet('{}'::jsonb)`),
    "[]",
  );
});

// ── L'ACCUSÉ DE RÉCEPTION DE LA PENSION, 7 DÉCEMBRE 2026 ────────────
//
//  « Le Maître du Jeu doit passer dans la Pension d'Aulne juste après
//  le message d'un joueur simplement pour l'informer que sa demande a
//  bien été prise en compte. Mais la pension l'accepte toute seule. »
//
//  Ce qui se mesure ici et nulle part ailleurs : que les deux
//  commodités d'appel de la 0108 — la case d'équipe et la reprise sans
//  argument — donnent le MÊME résultat que les appels de la 0065, et
//  que l'accusé ne se dise qu'une fois.

essai("`confier_un_pokemon` accepte une case d'équipe (0108)", async (url) => {
  //  LE BLOC D'ACTION PORTE UNE POSITION, de 1 à 6 : « c'est la case
  //  que le joueur a cliquée ». Avant la 0108, la fonction voulait un
  //  identifiant, et rien dans le dépôt ne faisait la conversion — ce
  //  qui est une des raisons pour lesquelles AUCUNE ligne de TypeScript
  //  n'appelait cette fonction.
  await psql(
    url,
    `insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
     values (null, 1028, 95001, 500)`,
  );

  const r = await psql(
    url,
    `select confier_un_pokemon(jsonb_build_object(
       'sujetId', 1028, 'messageId', 95002, 'position', 1,
       'joueurId', '${ANNA}'))::text`,
  );
  const depot = JSON.parse(r) as Record<string, unknown>;
  assertEquals(depot.confie, true);
  //  CHEZ AULNE, ACCEPTÉ TOUT DE SUITE : « on dépose, on repart,
  //  personne à attendre ».
  assertEquals(depot.accepte, true);
  assertEquals(depot.joursParNiveau, 10);

  //  ET LE POKÉMON A QUITTÉ L'ÉQUIPE, sa case libérée.
  assertEquals(
    await psql(
      url,
      `select emplacement || ' ' || coalesce(position::text, 'nulle')
         from pokemon where id = '${POKEMON}'`,
    ),
    "pension nulle",
  );
});

essai("DEUX DÉPÔTS DANS UN SEUL MESSAGE FONT DEUX LIGNES (0129)", async (url) => {
  /*  ── L'ESSAI QUI MANQUAIT ─────────────────────────────────────────

      18 décembre, message 15851 : deux Pokémon demandés, UN SEUL en
      pension, aucune erreur, aucun refus, curseur avancé. Le second
      avait disparu en silence.

      `confier_un_pokemon` cherchait `where message_id = v_message` : le
      second appel trouvait la ligne du PREMIER et répondait `DEJA_LU`,
      que la relève lit comme « ce message est déjà traité ».

      J'avais construit « Max 2 par message » — la planche à choix
      multiple, le domaine, le message à deux lignes, l'encart à deux
      cartes — sans jamais poser deux dépôts dans un message ici.  */
  const DEUXIEME = "cccc1111-0000-0000-0000-0000000000a9";
  await psql(
    url,
    `insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
       values (null, 1028, 95001, 500);
     insert into pokemon (id, joueur_id, espece_id, niveau, xp, emplacement, position)
       values ('${DEUXIEME}', '${ANNA}', ${AMONITA}, 3, 0, 'equipe', 2);`,
  );

  const un = JSON.parse(
    await psql(
      url,
      `select confier_un_pokemon(jsonb_build_object(
         'sujetId', 1028, 'messageId', 95010, 'pokemonId', '${POKEMON}',
         'joueurId', '${ANNA}'))::text`,
    ),
  ) as Record<string, unknown>;
  const deux = JSON.parse(
    await psql(
      url,
      `select confier_un_pokemon(jsonb_build_object(
         'sujetId', 1028, 'messageId', 95010, 'pokemonId', '${DEUXIEME}',
         'joueurId', '${ANNA}'))::text`,
    ),
  ) as Record<string, unknown>;

  assertEquals(un.confie, true, "le premier dépôt");
  assertEquals(deux.confie, true, "LE SECOND AUSSI, dans le même message");
  //  DEUX LIGNES, ET DEUX PENSIONS DISTINCTES : un seul identifiant
  //  rendu deux fois voudrait dire qu'on a relu la même ligne.
  assertEquals(un.pensionId === deux.pensionId, false);
  assertEquals(
    await psql(
      url,
      `select count(*) from pension
        where joueur_id = '${ANNA}' and message_id = 95010`,
    ),
    "2",
  );
});

essai("LE MÊME MESSAGE RELU NE DÉPOSE RIEN DE PLUS (0129)", async (url) => {
  /*  LA PROTECTION CONTRE LE REJEU N'EST PAS LEVÉE, elle est précisée :
      la clé passe du message au couple (message, Pokémon). C'est ce que
      le commentaire de la 0065 voulait dire — « sans ça le Pokémon
      partirait deux fois » — et il le disait trop large.  */
  await psql(
    url,
    `insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
     values (null, 1028, 95001, 500)`,
  );
  const appel = `select confier_un_pokemon(jsonb_build_object(
     'sujetId', 1028, 'messageId', 95011, 'pokemonId', '${POKEMON}',
     'joueurId', '${ANNA}'))::text`;

  assertEquals(
    (JSON.parse(await psql(url, appel)) as Record<string, unknown>).confie,
    true,
  );
  const rejeu = JSON.parse(await psql(url, appel)) as Record<string, unknown>;
  assertEquals(rejeu.confie, false);
  assertEquals(rejeu.raison, "DEJA_LU");
  assertEquals(
    await psql(url, `select count(*) from pension where message_id = 95011`),
    "1",
  );
});

essai("LE PLAFOND DE DEUX TIENT DANS UN MÊME MESSAGE (0129)", async (url) => {
  /*  Le danger du couple (message, Pokémon) : trois dépôts d'un coup
      passeraient si le plafond n'était compté qu'une fois. Il est
      recompté à chaque appel, donc le troisième voit les deux lignes
      que les précédents viennent d'écrire.

      LA PLANCHE EN REFUSE DÉJÀ TROIS, mais la planche est du JavaScript
      chez le joueur : c'est la base qui tient la règle.  */
  const B = "cccc1111-0000-0000-0000-0000000000b2";
  const C = "cccc1111-0000-0000-0000-0000000000b3";
  await psql(
    url,
    `insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
       values (null, 1028, 95001, 500);
     insert into pokemon (id, joueur_id, espece_id, niveau, xp, emplacement, position)
       values ('${B}', '${ANNA}', ${AMONITA}, 3, 0, 'equipe', 2),
              ('${C}', '${ANNA}', ${AMONITA}, 4, 0, 'equipe', 3);`,
  );
  const confier = (qui: string) =>
    psql(
      url,
      `select confier_un_pokemon(jsonb_build_object(
         'sujetId', 1028, 'messageId', 95012, 'pokemonId', '${qui}',
         'joueurId', '${ANNA}'))->>'raison'`,
    );
  await confier(POKEMON);
  await confier(B);
  assertEquals(await confier(C), "PENSION_PLEINE");
  assertEquals(
    await psql(url, `select count(*) from pension where message_id = 95012`),
    "2",
  );
});

essai("une case vide se refuse, et le dit", async (url) => {
  await psql(
    url,
    `insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
     values (null, 1028, 95001, 500)`,
  );
  const r = await psql(
    url,
    `select confier_un_pokemon(jsonb_build_object(
       'sujetId', 1028, 'messageId', 95003, 'position', 4,
       'joueurId', '${ANNA}'))->>'raison'`,
  );
  assertEquals(r, "CASE_VIDE");
  //  RIEN N'EST INSCRIT : un refus qui créerait une ligne de pension
  //  mettrait un Pokémon en séjour sans qu'on l'ait déposé.
  assertEquals(
    await psql(url, `select count(*) from pension where joueur_id = '${ANNA}'`),
    "0",
  );
});

essai("LE TARIF SE COMPTE PAR JOUR, ET PAS AVANT LE 1er NIVEAU (0130)", async (url) => {
  /*  « La valeur sera 100 par jour » — 18 décembre. Trois règles
      tranchées avec elle, et cet essai les mesure toutes les trois
      contre la vraie fonction, parce que c'est elle qui prélève.  */
  assertEquals(await psql(url, `select pension_jours_factures(null, 3, 0)`), "0");
  assertEquals(await psql(url, `select pension_jours_factures(null, 23, 2)`), "23");
  //  LE PLAFOND EN JOURS SE DÉDUIT : 10 niveaux × 10 jours chez Aulne.
  //  Un séjour oublié six mois ne se facture pas 180 jours.
  assertEquals(await psql(url, `select pension_jours_factures(null, 180, 10)`), "100");
});

essai("LA REPRISE PRÉLÈVE LES JOURS, PAS UN FORFAIT (0130)", async (url) => {
  /*  LE PRIX ANNONCÉ ET LE PRIX PRÉLEVÉ sortent de la même fonction :
      `prixDeLaReprise` côté planche, `pension_jours_factures` ici. Cet
      essai garde le second ; le premier est mesuré dans
      `pension-planche.test.ts`, avec les mêmes nombres.  */
  await psql(
    url,
    `insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
       values (null, 1028, 95001, 100);
     insert into pension (id, joueur_id, pokemon_id, depose_le, accepte_le,
                          niveau_au_depot, tarif, sujet_id, message_id)
       values ('${PENSION}', '${ANNA}', '${POKEMON}',
               now() - interval '23 days', now() - interval '23 days',
               1, 100, 1028, 95020);
     update joueur set pokedollars = 100000 where id = '${ANNA}'`,
  );
  const r = JSON.parse(
    await psql(
      url,
      `select rendre_pension(jsonb_build_object(
         'pensionId', '${PENSION}', 'joueurId', '${ANNA}',
         'sujetId', 1028, 'messageId', 95021))::text`,
    ),
  ) as Record<string, unknown>;

  assertEquals(r.rendu, true);
  assertEquals(r.niveaux, 2, "23 jours chez Aulne : deux niveaux");
  assertEquals(r.joursFactures, 23);
  //  23 JOURS À 100, c'est 2 300 — et pas 100.
  //
  //  LE CHAMP S'APPELLE `paye`, PAS `tarif` : `tarif` est le nom du
  //  montant dans le REFUS (`ARGENT_INSUFFISANT`), `paye` celui du
  //  montant réellement prélevé. Je les avais confondus en écrivant
  //  cet essai, et il a rendu `undefined`.
  assertEquals(r.paye, 2300);
  assertEquals(r.parJour, 100);
  assertEquals(
    await psql(url, `select pokedollars from joueur where id = '${ANNA}'`),
    "97700",
  );
});

essai("UN SÉJOUR SANS NIVEAU NE COÛTE RIEN (0130)", async (url) => {
  //  La règle de l'annexe V1, que la 0065 tenait déjà et que « 100 par
  //  jour » ne renverse pas : on paie ce qu'on a obtenu.
  await psql(
    url,
    `insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
       values (null, 1028, 95001, 100);
     insert into pension (id, joueur_id, pokemon_id, depose_le, accepte_le,
                          niveau_au_depot, tarif, sujet_id, message_id)
       values ('${PENSION}', '${ANNA}', '${POKEMON}',
               now() - interval '3 days', now() - interval '3 days',
               1, 100, 1028, 95022);
     update joueur set pokedollars = 5000 where id = '${ANNA}'`,
  );
  const r = JSON.parse(
    await psql(
      url,
      `select rendre_pension(jsonb_build_object(
         'pensionId', '${PENSION}', 'joueurId', '${ANNA}',
         'sujetId', 1028, 'messageId', 95023))::text`,
    ),
  ) as Record<string, unknown>;
  assertEquals(r.rendu, true);
  assertEquals(r.niveaux, 0);
  assertEquals(r.paye, 0);
  assertEquals(
    await psql(url, `select pokedollars from joueur where id = '${ANNA}'`),
    "5000",
    "pas un pokédollar prélevé",
  );
});

essai("`rendre_pension` se résout depuis le sujet seul (0108)", async (url) => {
  //  LE BLOC `reprendre` N'A AUCUN ARGUMENT, et c'était une décision :
  //  « nommer lequel aurait demandé une liste au joueur, et une liste
  //  qui change entre l'affichage et l'envoi ».
  await psql(
    url,
    `insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
       values (null, 1028, 95001, 500);
     insert into pension (id, joueur_id, pokemon_id, depose_le, accepte_le,
                          niveau_au_depot, tarif, sujet_id, message_id)
       values ('${PENSION}', '${ANNA}', '${POKEMON}',
               now() - interval '25 days', now() - interval '25 days',
               1, 100, 1028, 95004)`,
  );

  const r = await psql(
    url,
    `select rendre_pension(jsonb_build_object(
       'sujetId', 1028, 'messageId', 95005, 'joueurId', '${ANNA}'))::text`,
  );
  const rendu = JSON.parse(r) as Record<string, unknown>;
  assertEquals(rendu.rendu, true);
  //  VINGT-CINQ JOURS À DIX JOURS LE NIVEAU : deux. Le même calcul que
  //  l'essai qui passe par `pensionId`, par l'autre porte.
  assertEquals(rendu.niveaux, 2);
  assertEquals(rendu.pensionId, PENSION);
});

essai("rien en pension sur ce sujet se refuse, et ne lève pas", async (url) => {
  //  UN CAS DU JEU, pas une panne : le joueur a peut-être déjà repris.
  //  Une levée arrêterait la lecture du sujet, et les messages suivants
  //  des autres joueurs ne seraient pas lus — la leçon du 3 décembre.
  const r = await psql(
    url,
    `select rendre_pension(jsonb_build_object(
       'sujetId', 1028, 'messageId', 95006, 'joueurId', '${ANNA}'))->>'raison'`,
  );
  assertEquals(r, "RIEN_EN_PENSION_ICI");
});

essai("`pension_dire` ne dit la même chose qu'une fois", async (url) => {
  //  CE QUI EMPÊCHE DEUX ACCUSÉS SOUS LE MÊME MESSAGE. La relève relit
  //  un sujet chaque fois qu'un incident l'empêche d'avancer son
  //  curseur, et elle redemande alors l'accusé — c'est voulu, parce
  //  qu'elle ne sait pas si le premier est parti.
  await psql(
    url,
    `insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
       values (null, 1028, 95001, 500);
     insert into pension (id, joueur_id, pokemon_id, depose_le, accepte_le,
                          niveau_au_depot, tarif, sujet_id, message_id)
       values ('${PENSION}', '${ANNA}', '${POKEMON}', now(), now(),
               1, 500, 1028, 95007)`,
  );

  const dire = `select pension_dire(jsonb_build_object('messageId', 95007, 'sujetId', 1028,
       'joueurId', '${ANNA}', 'quoi', 'confie', 'pensionId', '${PENSION}'))->>'deja'`;
  assertEquals(await psql(url, dire), "false");
  assertEquals(await psql(url, dire), "true");
  assertEquals(
    await psql(url, `select count(*) from pension_annonce where message_id = 95007`),
    "1",
  );
});

essai("la file d'accusés porte tout ce que le message dira", async (url) => {
  //  LA CHARGE EST COMPOSÉE EN BASE, au moment du geste : le surnom
  //  change, le tarif d'une pension change, et un accusé doit dire ce
  //  qui était vrai quand le joueur a posté.
  await psql(
    url,
    `update pokemon set surnom = 'Nono' where id = '${POKEMON}';
     insert into pension_gerance (gerant_id, sujet_id, message_id, tarif)
       values (null, 1028, 95001, 500);
     insert into pension (id, joueur_id, pokemon_id, depose_le, accepte_le,
                          niveau_au_depot, tarif, sujet_id, message_id)
       values ('${PENSION}', '${ANNA}', '${POKEMON}', now(), now(),
               1, 500, 1028, 95008);
     select pension_dire(jsonb_build_object('messageId', 95008, 'sujetId', 1028,
       'joueurId', '${ANNA}', 'quoi', 'confie', 'pensionId', '${PENSION}'))`,
  );

  const file = JSON.parse(
    await psql(url, `select pensions_a_annoncer('{}'::jsonb)::text`),
  ) as {
    messageId: number;
    quoi: string;
    mentionne: string;
    charge: Record<string, unknown>;
  }[];
  const sien = file.find((x) => x.messageId === 95008);
  assert(sien !== undefined, "l'accusé est dans la file");
  assertEquals(sien.quoi, "confie");
  assertEquals(sien.mentionne, "Anna des services");
  assertEquals(sien.charge.pokemon, "Nono");
  assertEquals(sien.charge.espece, "Amonita");
  assertEquals(sien.charge.tarif, 500);
  assertEquals(sien.charge.joursParNiveau, 10);
  assertEquals(sien.charge.plafond, 10);
  assertEquals(sien.charge.publique, true);

  //  ── POSTÉ, IL QUITTE LA FILE ────────────────────────────────────
  await psql(
    url,
    `select pension_annoncee(jsonb_build_object(
       'pensionMessageId', 95008, 'messageId', 95009))`,
  );
  const apres = JSON.parse(
    await psql(url, `select pensions_a_annoncer('{}'::jsonb)::text`),
  ) as { messageId: number }[];
  assertEquals(apres.some((x) => x.messageId === 95008), false);
});

essai("un accusé déjà posté ne recompte pas ses échecs", async (url) => {
  //  Zéro et pas null : l'accusé était déjà posté, donc cet échec n'en
  //  est pas un — c'est un envoi en double qui a été refusé. La même
  //  règle que `fouille_a_echoue` (0095).
  await psql(
    url,
    `insert into pension_annonce (message_id, sujet_id, joueur_id, quoi, poste_le)
     values (95010, 1028, '${ANNA}', 'ouverte', now())`,
  );
  assertEquals(
    await psql(
      url,
      `select pension_annonce_a_echoue(jsonb_build_object(
         'pensionMessageId', 95010, 'erreur', 'verrouillé'))`,
    ),
    "0",
  );
});
