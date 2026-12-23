// ════════════════════════════════════════════════════════════════════
//  src/contrat/sexe-et-talent.supabase.test.ts
//
//  Le chemin complet du sexe et du talent d'un sauvage (`0086`),
//  éprouvé contre un vrai PostgreSQL.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  Parce que c'est un chemin à cinq relais, et que CHAQUE relais a déjà
//  laissé tomber quelque chose :
//
//    1. `ouvrir_un_combat` écrit les deux colonnes ;
//    2. `combat_pour_jouer` les rend à la relève ;
//    3. `combat_du_sujet` les rend à la page ;
//    4. la relève les met dans la ligne `capture` du registre ;
//    5. `appliquer_cloture` les recopie dans `pokemon`.
//
//  Le relais 4 est celui qui a mangé l'éclat des chromatiques pendant
//  huit jours, du 23 novembre au 1er décembre : `versColonnes`
//  n'écrivait pas `chromatique`, `depuisColonnes` ne le lisait pas, et
//  la clôture calcule ses effets sur ce que ce fichier rend. Personne
//  ne s'en est aperçu parce qu'un chromatique ordinaire reste un
//  Pokémon — il arrive juste sans son éclat. C'est le défaut qu'un test
//  d'aller-retour aurait vu, et il y en a un maintenant, côté TypeScript.
//
//  CELUI-CI GARDE L'AUTRE MOITIÉ : que la base, elle, transporte bien
//  les deux valeurs d'un bout à l'autre. Et surtout ce qui compte le
//  plus — qu'une capture ORDINAIRE n'en invente aucune :
//
//    · une espèce sans sexe reste « inconnu », elle n'en reçoit pas ;
//    · un talent qu'on ne connaît pas reste nul, pas 0 ;
//    · un combat ouvert sans ces clés ne lève pas — la relève et la
//      base ne se déploient pas à la même seconde.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
//  Sans ça il s'annonce ignoré, à voix haute.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const JAKE = "eeee8686-0000-0000-0000-000000000001";
const COMPTE = 98601;
const SUJET = 986001;
/** Absol : deux talents dans les jeux, et moitié-moitié côté sexe. */
const ABSOL = 359;
/** Pikachu, pour le Pokémon de l'équipe — il faut quelqu'un en face. */
const PIKACHU = 25;
/** « Pression », identifiant PokéAPI 46. Un vrai, pour que le jour où
 *  une table des talents existerait, la ligne reste valide. */
const PRESSION = 46;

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

/** Un joueur, un Pokémon dans son équipe, et la table nette.
 *
 *  LE POKÉMON D'ÉQUIPE N'EST PAS DÉCORATIF : sans lui,
 *  `combat_pour_jouer` lève sur `v_pok` non assigné — un chemin
 *  antérieur à la 0086, et qu'on n'essaie pas de réparer ici. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from combat where sujet_id = ${SUJET};
     delete from registre where sujet_id = ${SUJET};
     delete from cloture where sujet_id = ${SUJET};
     delete from pokemon where joueur_id = '${JAKE}';
     delete from joueur where id = '${JAKE}' or forum_user_id = ${COMPTE};

     insert into espece (id, nom_fr, types, stade, pv_base, att_base, def_base, capture_base)
       values (${ABSOL}, 'Absol', array['tenebres'], 1, 65, 130, 60, 30)
       on conflict (id) do nothing;
     insert into espece (id, nom_fr, types, stade, pv_base, att_base, def_base, capture_base)
       values (${PIKACHU}, 'Pikachu', array['electrik'], 2, 35, 55, 40, 190)
       on conflict (id) do nothing;

     insert into joueur (id, forum_user_id, pseudo, groupe, palier, pokedollars)
       values ('${JAKE}', ${COMPTE}, 'Jake Dalziel', 'hardi', 1, 1800);
     insert into pokemon (joueur_id, espece_id, niveau, emplacement, position)
       values ('${JAKE}', ${PIKACHU}, 20, 'equipe', 1);`,
  );
}

function ouvrir(url: string, message: number, clefs: string): Promise<string> {
  return psql(
    url,
    `select ouvrir_un_combat(jsonb_build_object(
       'sujetId', ${SUJET}, 'messageId', ${message},
       'joueurId', '${JAKE}', 'especeId', ${ABSOL}, 'niveau', 11
       ${clefs}
     ))->>'ouvert';`,
  );
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `sexe et talent réels · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`sexe et talent réels · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

essai("les deux valeurs traversent les cinq relais", async (url) => {
  assertEquals(await ouvrir(url, 986101, `, 'sexe', 'f', 'talentId', ${PRESSION}`), "true");

  //  1 · la ligne du combat les porte.
  assertEquals(
    await psql(
      url,
      `select sexe_sauvage || '/' || talent_sauvage from combat
                      where message_id = 986101;`,
    ),
    `f/${PRESSION}`,
  );

  //  2 et 3 · les deux lectures les rendent, et sous les mêmes noms —
  //  la relève lit l'une, la page lit l'autre, et un nom qui diffère
  //  entre les deux est exactement le genre de faute qui ne se voit pas.
  assertEquals(
    await psql(
      url,
      `select (combat_pour_jouer(jsonb_build_object('sujetId', ${SUJET}))
                            ->'sauvage'->>'sexe') || '/' ||
                            (combat_pour_jouer(jsonb_build_object('sujetId', ${SUJET}))
                            ->'sauvage'->>'talentId');`,
    ),
    `f/${PRESSION}`,
  );
  assertEquals(
    await psql(
      url,
      `select (combat_du_sujet(jsonb_build_object('sujetId', ${SUJET}))->>'sexe')
                            || '/' ||
                            (combat_du_sujet(jsonb_build_object('sujetId', ${SUJET}))
                            ->>'talentId');`,
    ),
    `f/${PRESSION}`,
  );

  //  5 · la clôture les recopie dans `pokemon`. C'est le relais qui
  //  compte : un individu ne se retire pas au sort dans sa boîte.
  await psql(
    url,
    `select appliquer_cloture(jsonb_build_object(
       'sujetId', ${SUJET}, 'code', 'WM-CONTRAT-0086',
       'versements', jsonb_build_array(jsonb_build_object(
         'joueurId', '${JAKE}',
         'effets', jsonb_build_object(
           'captures', jsonb_build_array(
             jsonb_build_object('especeId', ${ABSOL}, 'niveau', 11,
                                'chromatique', true, 'sexe', 'f',
                                'talentId', ${PRESSION}),
             jsonb_build_object('especeId', ${PIKACHU}, 'niveau', 5)
           ),
           'especesCroisees', jsonb_build_array(),
           'xpParPokemon', jsonb_build_array(),
           'objetsConsommes', jsonb_build_array(),
           'objetsAjoutes', jsonb_build_array(),
           'pokedollars', 0
         )))));`,
  );
  const captures = await psql(
    url,
    `select espece_id || ':' || sexe || ':' || coalesce(talent_id::text, 'nul')
            || ':' || chromatique
       from pokemon where capture_dans = ${SUJET} order by espece_id;`,
  );
  //  ── CE QUE CETTE LIGNE DIT, ET C'EST LE CŒUR DU FICHIER ──────────
  //
  //  Le premier capturé garde TOUT : son sexe, son talent, son éclat.
  //  Le second, capturé sans aucune des trois, n'en invente AUCUNE —
  //  « inconnu », talent nul, pas d'éclat. Un défaut qui mettrait
  //  « m » par commodité passerait le premier cas et tomberait ici.
  assertEquals(captures.split("\n"), [
    `${PIKACHU}:inconnu:nul:false`,
    `${ABSOL}:f:${PRESSION}:true`,
  ]);

  //  ILS ARRIVENT AVEC LEURS ATTAQUES (0151). Jusque-là, un capturé
  //  entrait en boîte sans une seule.
  assertEquals(
    await psql(
      url,
      `select count(*) from pokemon k where k.capture_dans = ${SUJET}
          and (select coalesce(array_agg(c.capacite_id order by c.position), '{}')
                 from pokemon_capacite c where c.pokemon_id = k.id)
              = capacites_de_depart(k.espece_id, k.niveau)
          and exists (select 1 from pokemon_capacite c where c.pokemon_id = k.id);`,
    ),
    "2",
  );
});

essai("un combat ouvert sans les deux clés ne lève pas", async (url) => {
  //  LA RELÈVE ET LA BASE NE SE DÉPLOIENT PAS À LA MÊME SECONDE. C'est
  //  le mot de la 0070 sur `chromatique`, et il vaut ici : entre le
  //  `db push` et le déploiement de la fonction, l'une appelle l'autre
  //  avec l'ancienne forme. Un sexe « inconnu » de trop est une
  //  rencontre ordinaire ; une exception, c'est la chasse arrêtée pour
  //  tout le monde.
  assertEquals(await ouvrir(url, 986201, ""), "true");
  assertEquals(
    await psql(
      url,
      `select sexe_sauvage || '/' || coalesce(talent_sauvage::text, 'nul')
                       from combat where message_id = 986201;`,
    ),
    "inconnu/nul",
  );
});

essai("un sexe qu'on ne reconnaît pas devient « inconnu », pas une erreur", async (url) => {
  //  La colonne a une contrainte. Un appel mal formé ne doit pas faire
  //  perdre la rencontre : on retombe sur « inconnu », qui est vrai.
  assertEquals(await ouvrir(url, 986301, `, 'sexe', 'oui', 'talentId', 0`), "true");
  assertEquals(
    await psql(
      url,
      `select sexe_sauvage || '/' || coalesce(talent_sauvage::text, 'nul')
                       from combat where message_id = 986301;`,
    ),
    "inconnu/nul",
  );
});

essai("la contrainte refuse un sexe écrit à la main hors des trois", async (url) => {
  //  Le garde de dernier recours : si quelqu'un écrit la colonne
  //  directement, la base refuse. Sans cette contrainte, `pokemon.sexe`
  //  recevrait un jour une valeur que personne ne sait afficher.
  //  IL FAUT UNE LIGNE À MODIFIER, SINON LE `update` NE TOUCHE RIEN et
  //  passe sans bruit — c'est ce qu'a fait la première version de ce
  //  test, qui s'exécutait sur une table que `decor` venait de vider.
  //  Un garde qui ne garde rien est pire qu'un garde absent.
  assertEquals(await ouvrir(url, 986401, ""), "true");
  const erreur = await psql(
    url,
    `update combat set sexe_sauvage = 'peut-être' where message_id = 986401;`,
  ).then(() => "").catch((e: Error) => e.message);
  assert(
    /combat_sexe_sauvage_connu|violates check constraint/.test(erreur),
    `la contrainte n'a pas joué : ${erreur}`,
  );
});
