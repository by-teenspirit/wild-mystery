// ════════════════════════════════════════════════════════════════════
//  src/contrat/fiche-de-liens.supabase.test.ts
//
//  La fiche de liens en blocs (`0110`, `0111`), éprouvée contre un vrai
//  PostgreSQL.
//
//  ── CE QU'IL Y A À PERDRE ───────────────────────────────────────────
//
//  CE QUI SORT EST PUBLIC. Une fiche se poste dans un sujet que tout le
//  forum lit, et ce qu'elle emporte par erreur ne se reprend pas : le
//  message est déjà lu quand on s'en aperçoit. C'est la raison d'être
//  du filtre `affiche` depuis la 0034 — « un défaut d'une ligne
//  publierait une orientation sexuelle que quelqu'un avait éteinte » —
//  et les blocs ajoutent un SECOND interrupteur, donc une seconde
//  occasion de se tromper.
//
//  Trois fautes coûteraient cher, et elles sont ici :
//
//    · PUBLIER UN CHAMP ÉTEINT, ou une date éteinte, ou le contenu d'un
//      bloc éteint.
//    · LAISSER PASSER DU HTML DU JOUEUR. Le texte entre dans un modèle
//      HTML : un `<script>` dans une description, et la fiche devient
//      l'affaire de quelqu'un d'autre.
//    · ÉCRIRE DES RETOURS À LA LIGNE DANS LE MODÈLE. L'éditeur de
//      Forumactif les change en `<br>`, et la fiche s'étire sur trois
//      écrans de vide.
//
//  ── POURQUOI UN CONTRAT, ET PAS UN TEST DE FONCTION PURE ────────────
//
//  Parce que tout est en SQL : l'ordre des blocs, le filtre, les
//  jointures sur `lien`, `fiche_moment` et `rp`. Un faux en mémoire
//  testerait un second moteur que je viens d'écrire, et c'est celui de
//  PostgreSQL qui tourne chez Callista.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertRejects, assertStringIncludes } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const MOI = "eeee0110-0000-0000-0000-000000000001";
const AUTH = "eeee0110-0000-0000-0000-0000000000a1";
const COMPTE = 99110;
const AUTRE = 99111;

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

/** Le décor : un personnage, deux champs dont un éteint, deux dates
 *  dont une éteinte, deux liens, deux RP dans deux états. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from fiche_bloc where joueur_id = '${MOI}';
     delete from fiche_moment where joueur_id = '${MOI}';
     delete from fiche_champ where joueur_id = '${MOI}';
     delete from fiche_trait where joueur_id = '${MOI}';
     delete from fiche_description where joueur_id = '${MOI}';
     delete from lien where joueur_id = '${MOI}';
     delete from rp_participant where sujet_id in (91028, 91099);
     delete from rp where joueur_id = '${MOI}';
     delete from joueur where id = '${MOI}' or forum_user_id = ${COMPTE};

     insert into joueur (id, forum_user_id, pseudo, groupe, avatar, auth_id)
       values ('${MOI}', ${COMPTE}, 'Jake Dalziel', 'hardi',
               'https://img.test/jake.png', '${AUTH}');

     insert into fiche_champ (joueur_id, champ, valeur, affiche, ordre) values
       ('${MOI}', 'Âge', '24 ans', true, 0),
       ('${MOI}', 'Orientation', 'ce que personne ne doit lire', false, 1);

     insert into fiche_trait (joueur_id, mot, ordre)
       values ('${MOI}', 'têtu', 0);

     insert into fiche_description (joueur_id, texte, affiche)
       values ('${MOI}', E'Deux lignes\\nici <script>alert(1)</script>', true);

     insert into fiche_moment (joueur_id, quand, titre, texte, affiche) values
       ('${MOI}', '2019-03-12', 'Le départ', 'Il part.', true),
       ('${MOI}', '2020-01-01', 'Ce qui ne se dit pas', 'Rien.', false);

     insert into lien (joueur_id, cible_forum_id, cible_pseudo, court, long,
                       image, credit, ordre) values
       ('${MOI}', 5, 'Erin Kavanagh', 'la sœur',
        E'Première ligne\\nSeconde ligne',
        'https://img.test/e.png', 'par Oshiruko', 0);

     insert into rp (joueur_id, sujet_id, titre, forum_id, etat, description, ordre)
     values
       ('${MOI}', 91028, 'La brume ne lève pas', 12, 'en-cours',
        'On cherche le phare.', 0),
       ('${MOI}', 91099, 'Celui qui est fini', 12, 'cloture', '', 1);

     insert into rp_participant (sujet_id, forum_user_id, pseudo) values
       (91028, ${AUTRE}, 'Erin Kavanagh'),
       (91028, ${COMPTE}, 'Jake Dalziel');`,
  );
}

const fiche = (url: string): Promise<string> => psql(url, `select fiche_en_bbcode('${MOI}');`);

if (CIBLE === "postgres" && PGURL !== undefined) {
  Deno.test("LE MAÎTRE DU JEU ET ARCEUS NE SONT PAS DES PARTENAIRES DE RP (0182)", async () => {
    //  « comment je peux avoir 3 rps clôturés à plusieurs alors que
    //  j'étais tout seul dans mes rps » — 27 décembre.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into rp (joueur_id, sujet_id, titre, forum_id, etat, description, ordre)
         values ('${MOI}', 91200, 'Seul en zone', 12, 'cloture', '', 2);
       insert into rp_participant (sujet_id, forum_user_id, pseudo) values
         (91200, ${COMPTE}, 'Jake Dalziel'), (91200, 3, 'Maître du Jeu'), (91200, 2, 'Arceus'),
         (91099, ${COMPTE}, 'Jake Dalziel'), (91099, 3, 'Maître du Jeu');
       insert into cloture (sujet_id, clos_par, resultat, code) values
         (91200, '${MOI}', '{}', 'x'), (91099, '${MOI}', '{}', 'y');`,
    );
    try {
      const stats = await psql(PGURL, `select stats_du_joueur('${MOI}');`);
      assertStringIncludes(stats, '"rpClotures": 2');
      assertStringIncludes(stats, '"rpAPlusieurs": 0');
      //  Seule Erin, qui a vraiment écrit dans 91028.
      assertStringIncludes(stats, '"partenaires": 1');
      const mesures = await psql(
        PGURL,
        `select mesures_du_joueur('${MOI}') ->> 'partenaires';`,
      );
      assertEquals(mesures.trim(), "1");
      const html = await fiche(PGURL);
      assert(!html.includes("Maître du Jeu"), "la fiche écrit « avec Maître du Jeu »");
    } finally {
      //  Une clôture tient le joueur : sans ce ménage, le décor suivant
      //  ne pourrait plus le retirer.
      await psql(PGURL, `delete from cloture where sujet_id in (91200, 91099);`);
    }
  });

  Deno.test("LA BASE ET data/arbre.json DISENT LES MÊMES OBJECTIFS (0185)", async () => {
    //  Les seuils sont écrits deux fois : l'annexe lit le fichier, la
    //  relève lit la table. S'ils divergent, on promet à quelqu'un un
    //  palier que la base lui refuse.
    const arbre = JSON.parse(
      await Deno.readTextFile(new URL("../../data/arbre.json", import.meta.url)),
    );
    type O = { clef: string; titre: string; genre: string; mesure: string; seuil: number };
    const duFichier: string[] = [];
    for (const palier of ["2", "3"]) {
      const listes: [string, O[]][] = [
        ["", arbre.communs[palier]],
        ...arbre.branches.map((
          b: { clef: string; paliers: Record<string, O[]> },
        ) => [b.clef, b.paliers[palier]] as [string, O[]]),
      ];
      for (const [groupe, objectifs] of listes) {
        for (const o of objectifs.filter((x) => x.genre !== "mission")) {
          duFichier.push([o.clef, palier, groupe, o.titre, o.mesure, o.seuil].join("|"));
        }
      }
    }
    const enBase = (await psql(
      PGURL,
      `select concat_ws('|', clef, palier, coalesce(groupe, ''), titre, mesure, seuil)
         from objectif_de_palier;`,
    )).trim().split("\n");
    assertEquals(enBase.sort(), duFichier.sort());

    await decor(PGURL);
    const m = JSON.parse(await psql(PGURL, `select mesures_de_palier('${MOI}');`));
    for (const l of duFichier) {
      const mesure = l.split("|")[4];
      assertEquals(typeof m[mesure], "number", `la base ne compte pas « ${mesure} »`);
    }
    //  LES DÉLAIS AUSSI SONT ÉCRITS DEUX FOIS.
    const corps = await psql(
      PGURL,
      `select prosrc from pg_proc where proname = 'palier_du_joueur';`,
    );
    for (const p of ["2", "3"]) {
      assertStringIncludes(corps, `interval '${arbre.delais[p].mois} months'`);
      assertStringIncludes(corps, `interval '${arbre.delais[p].coupDePouce} months'`);
    }
    assertStringIncludes(corps, `v_faits >= ${arbre.delais.objectifsDuCoupDePouce})`);
  });

  Deno.test("LES JOURS DE CLÔTURE SE COMPTENT À L'HEURE DE PARIS (0184)", async () => {
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into rp (joueur_id, sujet_id, titre, forum_id, etat, description, ordre) values
         ('${MOI}', 91301, 'Un', 12, 'cloture', '', 3),
         ('${MOI}', 91302, 'Deux', 12, 'cloture', '', 4),
         ('${MOI}', 91303, 'Trois', 12, 'cloture', '', 5);
       insert into cloture (sujet_id, clos_par, resultat, code, clos_le) values
         (91301, '${MOI}', '{}', 'a', '2026-12-20 10:00+01'),
         (91302, '${MOI}', '{}', 'b', '2026-12-20 22:00+01'),
         (91303, '${MOI}', '{}', 'c', '2026-12-21 09:00+01');`,
    );
    try {
      const m = JSON.parse(await psql(PGURL, `select mesures_du_joueur('${MOI}');`));
      //  Trois clôtures sur deux jours de Paris.
      assertEquals(m.jours_de_rp, 2);
      assertEquals(typeof m.niveau_max, "number");
      assertEquals(typeof m.zones_visitees, "number");
    } finally {
      //  Une clôture tient le joueur : sans ce ménage, le décor suivant
      //  ne pourrait plus le retirer.
      await psql(PGURL, `delete from cloture where sujet_id in (91301, 91302, 91303);`);
    }
  });

  Deno.test("SANS AUCUN BLOC, LA FICHE SE PUBLIE QUAND MÊME", async () => {
    //  Tous ceux qui ont rempli leur fiche avant la 0110 sont dans ce
    //  cas. Leur demander d'aller cliquer quelque part avant de
    //  pouvoir republier, ce serait leur faire payer une migration.
    await decor(PGURL);
    const html = await fiche(PGURL);
    assertStringIncludes(html, 'class="wm-fdl ');
    assertStringIncludes(html, "Jake Dalziel");
    assertStringIncludes(html, "Mon histoire");
    assertStringIncludes(html, "Mes liens");
  });

  Deno.test("CE QUI EST ÉTEINT NE SORT PAS, NI CHAMP NI DATE", async () => {
    await decor(PGURL);
    const html = await fiche(PGURL);
    assertStringIncludes(html, "Âge");
    assert(
      !html.includes("ce que personne ne doit lire"),
      "un champ éteint est sorti de la base",
    );
    assertStringIncludes(html, "Le départ");
    assert(!html.includes("Ce qui ne se dit pas"), "une date éteinte est sortie");
  });

  Deno.test("UN BLOC ÉTEINT EMPORTE TOUT SON CONTENU", async () => {
    //  LE SECOND INTERRUPTEUR. « on peut afficher le bloc ou non » :
    //  éteindre sa chronologie ne doit pas demander d'éteindre ses
    //  douze dates une par une, et ça doit marcher du premier coup.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values
         ('${MOI}', 'identite', 0, true),
         ('${MOI}', 'chronologie', 1, false),
         ('${MOI}', 'liens', 2, true);`,
    );
    const html = await fiche(PGURL);
    assertStringIncludes(html, "Erin Kavanagh");
    assert(!html.includes("Le départ"), "un bloc éteint a publié sa date");
    assert(!html.includes("Quelques dates"), "un bloc éteint a publié son titre");
  });

  Deno.test("L'ORDRE EST CELUI DE LA FICHE, PAS CELUI DES BLOCS", async () => {
    //  « "ordre des blocs" c'est pas compréhensible » (25 décembre,
    //  0167). Un ordre rangé à l'envers avant la 0167 ne change plus
    //  rien : identité, puis liens, puis RP.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values
         ('${MOI}', 'rp', 0, true),
         ('${MOI}', 'liens', 1, true),
         ('${MOI}', 'identite', 2, true);
       insert into fiche_forme (joueur_id, mise_en_page) values ('${MOI}', 'suite');`,
    );
    const html = await fiche(PGURL);
    const rp = html.indexOf("Mes RP");
    const liens = html.indexOf("Mes liens");
    const nom = html.indexOf("wm-fdl__bloc--identite");
    assert(rp >= 0 && liens >= 0 && nom >= 0, html.slice(0, 200));
    assert(nom < liens && liens < rp, "identité, liens, RP");
  });

  Deno.test("EN HAUT, LE NOM ET LA CITATION ; LES TITRES NE SE RÉÉCRIVENT PLUS", async () => {
    //  « Tout en haut, tu as le nom du perso et la citation, c'est
    //  tout. » · « pourquoi on peut changer le titre » (0167).
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, titre, ordre, affiche)
         values ('${MOI}', 'liens', 'Ceux qui comptent', 0, true);`,
    );
    const html = await fiche(PGURL);
    assert(!html.includes("wm-fdl__sous"), "le bandeau a gardé ses traits");
    assert(!html.includes("Ceux qui comptent"), "un titre réécrit est sorti");
    assertStringIncludes(html, "Mes liens");
  });

  Deno.test("LES DEUX PORTES S'ÉTEIGNENT", async () => {
    await decor(PGURL);
    await psql(PGURL, `update joueur set carte_sujet_id = 4242 where id = '${MOI}';`);
    const avec = await apercu(PGURL, "{}");
    const sans = await apercu(PGURL, '{"porte_carte": false, "porte_presentation": false}');
    assertStringIncludes(avec, "wm-fdl__porte--carte");
    assert(!sans.includes("wm-fdl__porte--carte"), "la carte dresseur éteinte est sortie");
    assert(!sans.includes("wm-fdl__porte--presentation"), "la présentation éteinte est sortie");
  });

  Deno.test("LES RP SORTENT DANS LES ÉTATS CHOISIS, ET PAS LES AUTRES", async () => {
    //  « on peut afficher ceux prévus, en cours, terminés, abandonnés
    //  etc. » — le réglage est une liste, et ce qui n'y est pas ne
    //  sort pas.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche, reglages)
         values ('${MOI}', 'rp', 0, true, '{"etats": ["en-cours"]}');`,
    );
    const avant = await fiche(PGURL);
    assertStringIncludes(avant, "La brume ne lève pas");
    assert(!avant.includes("Celui qui est fini"), "un RP clôturé est sorti");

    await psql(
      PGURL,
      `update fiche_bloc set reglages = '{"etats": ["cloture"]}'
        where joueur_id = '${MOI}' and genre = 'rp';`,
    );
    const apres = await fiche(PGURL);
    assertStringIncludes(apres, "Celui qui est fini");
    assert(!apres.includes("La brume ne lève pas"), "un RP en cours est sorti");
  });

  Deno.test("UN RP DIT QUI Y PARTICIPE, SANS SE COMPTER LUI-MÊME", async () => {
    //  « qui participe ». Et pas soi : une fiche qui annonce « avec
    //  Jake Dalziel » sur la fiche de Jake Dalziel se lit deux fois
    //  avant d'être comprise.
    await decor(PGURL);
    const html = await fiche(PGURL);
    assertStringIncludes(html, "avec Erin Kavanagh");
    assert(
      !html.includes("avec Jake Dalziel"),
      "la fiche s'est comptée dans ses propres participants",
    );
  });

  Deno.test("LES COLONNES DES LIENS SONT UNE, DEUX OU TROIS", async () => {
    await decor(PGURL);
    for (const [demande, attendu] of [[1, 1], [3, 3], [40, 3], [0, 1]] as const) {
      await psql(
        PGURL,
        `delete from fiche_bloc where joueur_id = '${MOI}';
         insert into fiche_bloc (joueur_id, genre, ordre, affiche, reglages)
           values ('${MOI}', 'liens', 0, true, '{"colonnes": ${demande}}');`,
      );
      const html = await fiche(PGURL);
      assertStringIncludes(html, `wm-fdl__liens--${attendu}`);
    }
  });

  Deno.test("LE HTML DU JOUEUR N'EST PAS DU HTML", async () => {
    //  LA FAUTE QUI NE SE RATTRAPE PAS. Le texte entre dans un modèle
    //  HTML posté dans un sujet que tout le forum lit.
    await decor(PGURL);
    const html = await fiche(PGURL);
    assert(!html.includes("<script>"), "une balise du joueur est passée");
    assertStringIncludes(html, "&lt;script&gt;");
  });

  Deno.test("LES LIGNES DU JOUEUR PASSENT, CELLES DU MODÈLE N'EXISTENT PAS", async () => {
    //  « des descriptions en plusieurs lignes » d'un côté, et de
    //  l'autre l'éditeur de Forumactif qui change chaque retour du
    //  code en `<br>`. Les deux à la fois : des `<br>` explicites, et
    //  pas un seul retour dans la chaîne.
    await decor(PGURL);
    const html = await fiche(PGURL);
    assertStringIncludes(html, "Première ligne<br>Seconde ligne");
    assertEquals(html.includes("\n"), false, "le modèle porte un retour à la ligne");
  });

  Deno.test("UNE IMAGE QUI N'EST PAS UNE ADRESSE NE DEVIENT PAS UNE BALISE", async () => {
    //  `lien.image` a son `check` depuis la 0034, mais
    //  `fiche_description.image_lien` n'en a pas, et une fiche est lue
    //  par tout le forum.
    await decor(PGURL);
    await psql(
      PGURL,
      `update fiche_description
          set image_mode = 'lien', image_lien = 'https://x.test/a.png" onerror="alert(1)'
        where joueur_id = '${MOI}';`,
    );
    const html = await fiche(PGURL);
    assert(!html.includes("onerror"), "une adresse tordue est passée en attribut");
  });

  Deno.test("UN BLOC SANS CONTENU NE LAISSE PAS SON TITRE TOUT SEUL", async () => {
    //  « Mes RP » suivi de rien apprend au lecteur qu'il manque
    //  quelque chose, ce qui est faux.
    await decor(PGURL);
    await psql(
      PGURL,
      `delete from rp where joueur_id = '${MOI}';
       insert into fiche_bloc (joueur_id, genre, ordre, affiche)
         values ('${MOI}', 'rp', 0, true), ('${MOI}', 'liens', 1, true);`,
    );
    const html = await fiche(PGURL);
    assert(!html.includes("Mes RP"), "un bloc vide a écrit son titre");
    assertStringIncludes(html, "Mes liens");
  });

  Deno.test("UN BLOC DE TEXTE ET UNE SECONDE CHRONOLOGIE SE POSENT", async () => {
    //  « on peut ajouter des blocs de textes ou des blocs de
    //  chronologie si on veut » : ces deux-là sont les seuls qui se
    //  répètent, et leurs dates leur appartiennent.
    await decor(PGURL);
    //  LA PREMIÈRE CHRONOLOGIE EST CELLE QUI ADOPTE les dates
    //  écrites avant la 0110 — elles ont toutes `bloc_id` nul, et
    //  sans ce rattrapage un joueur qui range sa fiche verrait sa
    //  chronologie disparaître sans rien avoir effacé.
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, titre, texte, ordre, affiche)
         values ('${MOI}', 'texte', 'Ce qu''il faut savoir',
                 'Deux mots.', 0, true);
       insert into fiche_bloc (joueur_id, genre, ordre, affiche)
         values ('${MOI}', 'chronologie', 1, true);`,
    );
    const bloc = (await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, titre, ordre, affiche)
         values ('${MOI}', 'chronologie', 'Avant Rhode', 2, true)
       returning id;`,
    )).trim();
    await psql(
      PGURL,
      `insert into fiche_moment (joueur_id, bloc_id, quand, titre, texte, affiche)
         values ('${MOI}', '${bloc}', '2015-06-01', 'La ferme', 'Avant tout.', true);`,
    );
    const html = await fiche(PGURL);
    assertStringIncludes(html, "Ce qu'il faut savoir");
    assertStringIncludes(html, "Deux mots.");
    assertStringIncludes(html, "Avant Rhode");
    assertStringIncludes(html, "La ferme");
    //  CHACUNE SA DATE : celle du bloc nommé n'est pas dans la
    //  chronologie principale, et réciproquement.
    const principale = html.indexOf("Quelques dates");
    const avant = html.indexOf("Avant Rhode");
    assert(principale >= 0 && avant > principale, html);
    assert(
      html.indexOf("Le départ") > principale && html.indexOf("Le départ") < avant,
      "la date d'avant la 0110 n'est pas dans la première chronologie",
    );
    assert(
      html.indexOf("La ferme") > avant,
      "la date du bloc nommé a glissé dans la chronologie principale",
    );
  });

  Deno.test("DEUX BLOCS « LIENS » SONT REFUSÉS PAR LA BASE", async () => {
    //  Un second publierait deux fois la même liste. L'écran pourrait
    //  l'empêcher ; la base le refuse, ce qui tient même quand
    //  l'écran se trompe.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre) values ('${MOI}', 'liens', 0);`,
    );
    let refuse = false;
    try {
      await psql(
        PGURL,
        `insert into fiche_bloc (joueur_id, genre, ordre) values ('${MOI}', 'liens', 1);`,
      );
    } catch {
      refuse = true;
    }
    assertEquals(refuse, true, "la base a accepté deux blocs de liens");
  });

  Deno.test("LES BLOCS PAR DÉFAUT SE POSENT UNE FOIS, PAS DEUX", async () => {
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre) values ('${MOI}', 'liens', 9);`,
    );
    //  `set local request.jwt.claims` : la fonction passe par
    //  `mes_joueurs()`, qui lit `auth.uid()`. Sans session, elle
    //  refuse — et c'est exactement ce qu'on veut qu'elle fasse.
    const poser = () =>
      psql(
        PGURL,
        `begin; set local request.jwt.claims = '{"sub":"${AUTH}"}';
         select fiche_blocs_par_defaut(
           jsonb_build_object('forumUserId', ${COMPTE}))->>'poses';
         commit;`,
      ).then((x) => x.trim());
    const un = await poser();
    //  QUATRE ET PAS CINQ : celui des liens était déjà là, et son
    //  ordre à lui ne doit pas être écrasé.
    assertEquals(un, "4");
    const deux = await poser();
    assertEquals(deux, "0");
    const ordre = await psql(
      PGURL,
      `select ordre from fiche_bloc where joueur_id = '${MOI}' and genre = 'liens';`,
    );
    assertEquals(ordre.trim(), "9", "l'ordre d'un bloc existant a été écrasé");
  });

  // ── 0158 · la forme de la fiche ─────────────────────────────────

  const apercu = (url: string, essai: string): Promise<string> =>
    psql(
      url,
      `begin;
         set local role authenticated;
         set local request.jwt.claims = '{"sub": "${AUTH}", "role": "authenticated"}';
         select fiche_apercu(jsonb_build_object('forumUserId', ${COMPTE}, 'essai', '${essai}'::jsonb));
       commit;`,
    );

  Deno.test("EN ONGLETS, CHAQUE BLOC VA DANS SA PARTIE, ET LA BARRE EST LÀ", async () => {
    //  L'identité, puis deux onglets : la défaut. Les liens ne doivent
    //  jamais tomber dans la partie fixe, même rangés avant l'identité.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values
         ('${MOI}', 'liens', 0, true), ('${MOI}', 'rp', 1, true),
         ('${MOI}', 'identite', 2, true);`,
    );
    const html = await fiche(PGURL);
    assertStringIncludes(html, "wm-fdl--identite-onglets");
    const fixe = html.indexOf('class="wm-fdl__fixe"');
    const barre = html.indexOf('class="wm-fdl__onglets"');
    const liens = html.indexOf('data-wm-panneau="liens"');
    assert(fixe >= 0 && barre > fixe && liens > barre, html.slice(0, 400));
    assert(
      html.slice(fixe, barre).indexOf("Erin Kavanagh") < 0,
      "un lien est tombé dans la partie fixe",
    );
    assertStringIncludes(html, 'data-wm-vers="rp"');
    //  L'IDENTITÉ N'EST PAS UN ONGLET dans cette mise en page.
    assert(!html.includes('data-wm-vers="identite"'), "un onglet Identité de trop");
  });

  Deno.test("LES LIENS SE RANGENT PAR CATÉGORIE, LES SANS-GROUPE À LA FIN", async () => {
    await decor(PGURL);
    await psql(
      PGURL,
      `update lien set categorie = 'La famille' where joueur_id = '${MOI}';
       insert into lien (joueur_id, cible_forum_id, cible_pseudo, ordre)
         values ('${MOI}', 6, 'Mira Okonkwo', -1);`,
    );
    const html = await fiche(PGURL);
    const famille = html.indexOf("La famille");
    const autres = html.indexOf("Les autres");
    assert(famille >= 0 && autres > famille, "les sans-groupe devaient venir après");
    //  UN SEUL BLOC : plus de titres de groupe.
    const enBloc = await apercu(PGURL, '{"liens_rangement": "bloc"}');
    assert(!enBloc.includes("La famille"), "un titre de groupe en un seul bloc");
    assertStringIncludes(enBloc, "Mira Okonkwo");
  });

  Deno.test("UN MOMENT PORTE PLUSIEURS RP, MAIS SEULEMENT LES SIENS", async () => {
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_moment_rp (moment_id, sujet_id)
         select id, s from fiche_moment, unnest(array[91028, 91099, 77777]) s
          where joueur_id = '${MOI}' and titre = 'Le départ';`,
    );
    const html = await fiche(PGURL);
    assertStringIncludes(html, "wm-fdl__puce-rp--en-cours");
    assertStringIncludes(html, "wm-fdl__puce-rp--cloture");
    //  77777 N'EST PAS À LUI : rien ne sort.
    assert(!html.includes("/t77777-"), "un sujet étranger a été rattaché");
    //  UN RP EN COURS ALLUME LE MOMENT.
    assertStringIncludes(html, "wm-fdl__moment--vif");
  });

  Deno.test("L'ESSAI NE S'ENREGISTRE PAS, ET UNE VALEUR INCONNUE NE PASSE PAS", async () => {
    await decor(PGURL);
    const essai = await apercu(PGURL, '{"mise_en_page": "onglets", "teinte": "rouge-vif"}');
    assertStringIncludes(essai, "wm-fdl--onglets");
    //  « rouge-vif » n'est pas une teinte : la défaut reste.
    assertStringIncludes(essai, "wm-fdl--lac");
    assert(!essai.includes("rouge-vif"), "une teinte inconnue est passée");
    const publie = await fiche(PGURL);
    assertStringIncludes(publie, "wm-fdl--identite-onglets");
    const lignes = await psql(
      PGURL,
      `select count(*) from fiche_forme where joueur_id = '${MOI}';`,
    );
    assertEquals(lignes.trim(), "0", "l'essai a écrit une forme");
  });

  Deno.test("L'APERÇU NE MONTRE PAS LE PERSONNAGE D'UN AUTRE", async () => {
    await decor(PGURL);
    const autre = await psql(
      PGURL,
      `begin;
         set local role authenticated;
         set local request.jwt.claims = '{"sub": "eeee0110-0000-0000-0000-0000000000ff", "role": "authenticated"}';
         select coalesce(fiche_apercu(jsonb_build_object('forumUserId', ${COMPTE})), 'RIEN');
       commit;`,
    );
    assertEquals(autre.trim(), "RIEN");
  });

  Deno.test("LE SUJET RETOMBE SUR CE QUI EXISTE, L'APERÇU MONTRE LE CHOIX", async () => {
    //  « quand je veux mettre 2 gifs, le visuel reste sur l'avatar »
    //  (25 décembre). Dans l'APERÇU, deux gifs demandés se montrent, avec
    //  une case vide pour celui qui manque. Dans le SUJET, un gif qui
    //  manque fait retomber sur l'avatar.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_forme (joueur_id, bandeau, gif_un)
         values ('${MOI}', 'gifs', 'https://img.test/a.gif');`,
    );
    const publie = await fiche(PGURL);
    assertStringIncludes(publie, "wm-fdl__bandeau--avatar");
    assert(!publie.includes("wm-fdl__gif--vide"), "une case vide dans le sujet");
    const vu = await apercu(PGURL, "{}");
    assertStringIncludes(vu, "wm-fdl__bandeau--gifs");
    assertStringIncludes(vu, 'src="https://img.test/a.gif"');
    assertStringIncludes(vu, "wm-fdl__gif--vide");
    //  LE NAVIGATEUR NE DÉCIDE PAS QU'IL EST UN APERÇU : `fiche_en_bbcode`
    //  ne lit pas `apercu`, et l'aperçu le pose lui-même.
    const deux = await apercu(
      PGURL,
      '{"gif_deux": "https://img.test/b.gif"}',
    );
    assert(!deux.includes("wm-fdl__gif--vide"), "une case vide avec deux gifs");
  });

  Deno.test("L'ICÔNE SANS ADRESSE PREND L'AVATAR, EN ROND", async () => {
    //  « pareil pour l'avatar rond ». Une adresse tordue ne passe
    //  jamais : c'est l'avatar qui vient.
    await decor(PGURL);
    const rond = await apercu(PGURL, '{"bandeau": "icone"}');
    assertStringIncludes(rond, "wm-fdl__bandeau--icone");
    assertStringIncludes(rond, '<img class="wm-fdl__icone" src="https://');
    const tordu = await apercu(
      PGURL,
      '{"bandeau": "icone", "icone": "javascript:alert(1)"}',
    );
    assert(!tordu.includes("javascript:"), "une adresse tordue est passée");
    assertStringIncludes(tordu, "wm-fdl__bandeau--icone");
  });

  Deno.test("UN GIF SEUL, À GAUCHE OU À DROITE", async () => {
    //  « juste un gif soit à droite soit à gauche (avec l'alignement qui
    //  suit) » (25 décembre). Sans adresse : une case dans l'aperçu,
    //  l'avatar dans le sujet.
    await decor(PGURL);
    const vide = await apercu(PGURL, '{"bandeau": "gif"}');
    assertStringIncludes(vide, "wm-fdl__bandeau--gif wm-fdl__bandeau--gauche");
    assertStringIncludes(vide, ">ton gif</span>");
    await psql(
      PGURL,
      `insert into fiche_forme (joueur_id, bandeau, gif_cote) values ('${MOI}', 'gif', 'droite');`,
    );
    assertStringIncludes(await fiche(PGURL), "wm-fdl__bandeau--avatar");
    const droite = await apercu(PGURL, '{"gif_un": "https://img.test/a.gif"}');
    assertStringIncludes(droite, "wm-fdl__bandeau--gif wm-fdl__bandeau--droite");
    assertStringIncludes(droite, '<img class="wm-fdl__gif" src="https://img.test/a.gif"');
    assert(!droite.includes("wm-fdl__portrait"), "le portrait est resté avec un gif");
  });

  Deno.test("LE FOND : L'IMAGE DU BANDEAU OU UNE AUTRE, FLOUE OU NETTE, OU LA TEINTE", async () => {
    //  « pour chaque type de proposer de changer le fond et de le rendre
    //  flou ou non » (25 décembre).
    await decor(PGURL);
    const flou = await apercu(
      PGURL,
      '{"bandeau": "gifs", "gif_un": "https://img.test/a.gif", "gif_deux": "https://img.test/b.gif"}',
    );
    assertStringIncludes(flou, '<img class="wm-fdl__flou" src="https://img.test/a.gif"');
    assertStringIncludes(flou, "wm-fdl__bandeau--sur-image");
    const net = await apercu(
      PGURL,
      '{"fond_flou": false, "fond_image": "https://img.test/fond.png"}',
    );
    assertStringIncludes(
      net,
      '<img class="wm-fdl__flou wm-fdl__flou--net" src="https://img.test/fond.png"',
    );
    const uni = await apercu(PGURL, '{"fond": "teinte"}');
    assert(!uni.includes("wm-fdl__flou"), "une image de fond avec la teinte unie");
    assert(!uni.includes("wm-fdl__bandeau--sur-image"), "un voile sans image");
    const tordu = await apercu(PGURL, '{"fond_image": "javascript:alert(1)"}');
    assert(!tordu.includes("javascript:"), "une adresse tordue est passée");
    await assertRejects(() =>
      psql(
        PGURL,
        `insert into fiche_forme (joueur_id, fond_image) values ('${MOI}', 'http://img.test/x.png');`,
      )
    );
  });

  Deno.test("L'AVATAR DU BANDEAU : LE SIEN, OU UN AUTRE", async () => {
    //  « on doit pouvoir choisir l'avatar qu'on veut mettre aussi (soit
    //  le nôtre, soit un autre) » (25 décembre).
    await decor(PGURL);
    const sien = await apercu(PGURL, '{"bandeau": "avatar"}');
    assert(!sien.includes("img.test/autre.png"), "un autre avatar sans qu'on l'ait collé");
    await psql(
      PGURL,
      `insert into fiche_forme (joueur_id, portrait) values ('${MOI}', 'https://img.test/autre.png');`,
    );
    const publie = await fiche(PGURL);
    assertStringIncludes(
      publie,
      '<img class="wm-fdl__portrait" src="https://img.test/autre.png"',
    );
    assertStringIncludes(publie, '<img class="wm-fdl__flou" src="https://img.test/autre.png"');
    const tordu = await apercu(PGURL, '{"portrait": "javascript:alert(1)"}');
    assert(!tordu.includes("javascript:"), "une adresse tordue est passée");
  });

  // ── 0168 · la fiche se remplit comme la présentation ───────────

  const commeMoi = (url: string, sql: string): Promise<string> =>
    psql(
      url,
      `begin;
         set local role authenticated;
         set local request.jwt.claims = '{"sub": "${AUTH}", "role": "authenticated"}';
         ${sql}
       commit;`,
    );
  const NOOR = "eeee0110-0000-0000-0000-000000000002";
  const avecNoor = (url: string) =>
    psql(
      url,
      `delete from joueur where id = '${NOOR}' or forum_user_id = 6;
       insert into joueur (id, forum_user_id, pseudo, groupe, avatar, auth_id)
         values ('${NOOR}', 6, 'Noor Halim', 'hardi', 'https://img.test/noor.png',
                 'eeee0110-0000-0000-0000-0000000000a2');`,
    );
  const sansNoor = (url: string) => psql(url, `delete from joueur where id = '${NOOR}';`);

  Deno.test("LE TITRE REMPLACE LE PSEUDO ; LE FACECLAIM ET LES TW S'AFFICHENT OU NON", async () => {
    //  « le nom doit pouvoir être modifiable · nomme plutôt ça "titre" » ·
    //  « il faudrait aussi afficher le faceclaim et les trigger warning ».
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values ('${MOI}', 'identite', 0, true);
       insert into fiche_forme (joueur_id, titre, tw, faceclaim)
         values ('${MOI}', 'Jake <b>le pêcheur</b>', 'noyade, deuil', 'Paul Mescal');`,
    );
    const html = await fiche(PGURL);
    assertStringIncludes(html, "Jake &lt;b&gt;le pêcheur&lt;/b&gt;");
    assertStringIncludes(html, "wm-fdl__tw");
    assertStringIncludes(html, "noyade, deuil");
    assertStringIncludes(html, ">Paul Mescal<");
    await psql(
      PGURL,
      `update fiche_forme set tw_affiche = false, faceclaim_affiche = false, titre = ''
        where joueur_id = '${MOI}';`,
    );
    const sans = await fiche(PGURL);
    assert(!sans.includes("noyade"), "des TW éteints sont sortis");
    assert(!sans.includes("Paul Mescal"), "un faceclaim éteint est sorti");
    assertStringIncludes(sans, ">Jake Dalziel<");
  });

  Deno.test("L'HISTOIRE A SON IMAGE ; LES MOMENTS, LEUR ÉPOQUE EN MOTS ET LEUR ORDRE", async () => {
    //  « on a souvent pas la date exacte donc le champ date doit partir »
    //  · « ajouter une image à l'histoire. ou à la chronologie ».
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values
         ('${MOI}', 'histoire', 0, true), ('${MOI}', 'chronologie', 1, true);
       insert into fiche_forme (joueur_id, histoire_image, chronologie_image)
         values ('${MOI}', 'https://img.test/h.png', 'https://img.test/c.png');
       update fiche_moment set epoque = 'Printemps 2019', ordre = 2
        where joueur_id = '${MOI}' and titre = 'Le départ';
       insert into fiche_moment (joueur_id, quand, titre, epoque, image, ordre, affiche)
         values ('${MOI}', '2024-01-01', 'Avant tout', 'Enfance', 'https://img.test/m.png', 1, true);`,
    );
    const html = await fiche(PGURL);
    //  L'IMAGE DE L'HISTOIRE D'AVANT (0168) devient la première, en
    //  bandeau (0175).
    assertStringIncludes(
      html,
      'wm-fdl__chrono-images--bandeau"><img class="wm-fdl__chrono-image" src="https://img.test/h.png"',
    );
    //  L'IMAGE DE LA CHRONOLOGIE D'AVANT LA 0172 reste, en bandeau.
    assertStringIncludes(
      html,
      '<div class="wm-fdl__chrono-images wm-fdl__chrono-images--bandeau">' +
        '<img class="wm-fdl__chrono-image" src="https://img.test/c.png" alt=""></div>',
    );
    //  ET L'IMAGE DU MOMENT FLOTTE, à droite par défaut (0172).
    assertStringIncludes(
      html,
      'class="wm-fdl__moment-image wm-fdl__moment-image--droite" src="https://img.test/m.png"',
    );
    assertStringIncludes(html, ">Printemps 2019<");
    assert(!html.includes("12/03/2019"), "la date d'un moment du joueur est sortie");
    assert(
      html.indexOf("Avant tout") < html.indexOf("Le départ"),
      "l'ordre choisi n'est pas suivi",
    );
  });

  Deno.test("AU-DESSUS DE LA CHRONOLOGIE : UN BANDEAU, DEUX GIFS OU TROIS VIGNETTES (0172)", async () => {
    //  « 1 image bandeau, 1 ou deux gifs centrés, 1, 2 ou 3 images rondes
    //  / carrées » et « l'image […] du moment : en float, soit à gauche,
    //  soit à droite » — 26 décembre.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values
         ('${MOI}', 'chronologie', 0, true);
       insert into fiche_forme (joueur_id, chronologie_disposition, chronologie_image,
                                chronologie_image_deux, chronologie_image_trois)
         values ('${MOI}', 'gifs', 'https://img.test/1.gif', 'https://img.test/2.gif',
                 'https://img.test/3.gif');
       update fiche_moment set image = 'https://img.test/m.png', image_cote = 'gauche'
        where joueur_id = '${MOI}' and titre = 'Le départ';`,
    );
    const gifs = await fiche(PGURL);
    assertStringIncludes(
      gifs,
      'wm-fdl__chrono-images--gifs"><img class="wm-fdl__chrono-image" src="https://img.test/1.gif"',
    );
    assertStringIncludes(gifs, 'src="https://img.test/2.gif"');
    assert(!gifs.includes("3.gif"), "deux gifs au plus");
    assertStringIncludes(gifs, "wm-fdl__moment-image--gauche");

    await psql(
      PGURL,
      `update fiche_forme set chronologie_disposition = 'rond', chronologie_image_deux = ''
        where joueur_id = '${MOI}';`,
    );
    const ronds = await fiche(PGURL);
    //  UNE CASE VIDE SAUTE : deux images sur trois cases, deux vignettes.
    assert(
      (ronds.match(/wm-fdl__chrono-image"/g) ?? []).length === 2 &&
        ronds.includes("wm-fdl__chrono-images--rond"),
      "deux ronds attendus",
    );
    //  L'APERÇU SUIT L'ESSAI, sans rien enregistrer.
    const essai = await psql(
      PGURL,
      `select fiche_rendue('${MOI}', '{"chronologie_disposition": "bandeau"}'::jsonb);`,
    );
    assert(
      (essai.match(/wm-fdl__chrono-image"/g) ?? []).length === 1 &&
        essai.includes("wm-fdl__chrono-images--bandeau"),
      "l'essai du bandeau n'en montre qu'une",
    );
  });

  Deno.test("LE JOURNAL : LA PAGE LA PLUS RÉCENTE D'ABORD, LES MASQUÉES JAMAIS", async () => {
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values ('${MOI}', 'journal', 0, true);
       insert into fiche_journal (joueur_id, ecrit_le, jour, titre, texte, affiche) values
         ('${MOI}', now() - interval '2 days', 'Jour 1', 'Première page', 'Il pleut.', true),
         ('${MOI}', now(), '', 'Seconde page', 'Encore.', true),
         ('${MOI}', now(), '', 'Cachée', 'Rien.', false);`,
    );
    const html = await fiche(PGURL);
    assertStringIncludes(html, "Mon journal");
    assertStringIncludes(html, ">Jour 1<");
    assert(
      html.indexOf("Seconde page") < html.indexOf("Première page"),
      "la plus récente d'abord",
    );
    assert(!html.includes("Cachée"), "une page masquée est sortie");
  });

  Deno.test("LE JOURNAL A SON ONGLET ET SON STYLE, RELIÉ OU LIGNÉ (0172)", async () => {
    //  « Propose la A et la D aux joueurs. Et fait un onglet spécial pour
    //  le journal. » — 26 décembre.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values
         ('${MOI}', 'identite', 0, true), ('${MOI}', 'journal', 1, true);
       insert into fiche_journal (joueur_id, ecrit_le, jour, titre, texte, affiche) values
         ('${MOI}', now() - interval '1 day', 'Jour 1', 'Une', 'a', true),
         ('${MOI}', now(), 'Jour 2', 'Deux', 'b', true);`,
    );
    const html = await fiche(PGURL);
    //  RELIÉ PAR DÉFAUT.
    assertStringIncludes(html, 'class="wm-fdl__journal wm-fdl__journal--relie"');
    //  SEUL, LE JOURNAL N'A PAS DE BARRE : « Si y'a qu'un onglet, ça
    //  sert à rien d'en faire un onglet visuellement ».
    assert(!html.includes("wm-fdl__onglets"), "une barre pour un seul onglet");
    assertStringIncludes(html, 'data-wm-panneau="journal"');
    //  AVEC UN LIEN, il s'ajoute aux autres onglets, après Liens.
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values ('${MOI}', 'liens', 2, true);`,
    );
    const deux = await fiche(PGURL);
    assert(
      deux.indexOf('data-wm-vers="liens"') > 0 &&
        deux.indexOf('data-wm-vers="journal"') > deux.indexOf('data-wm-vers="liens"'),
      "le journal ne s'ajoute pas après les liens",
    );
    assert(
      /data-wm-vers="journal">.*?<span>Journal<\/span>.*?>2</.test(deux),
      "l'onglet ne compte pas ses pages",
    );
    const panneau = html.indexOf('data-wm-panneau="journal"');
    assert(
      panneau > 0 && html.indexOf("Deux") > panneau,
      "le journal n'est pas dans son onglet",
    );
    assert(html.indexOf("Deux") > html.indexOf("wm-fdl__fixe"), "ordre");
    assert(
      !html.slice(html.indexOf("wm-fdl__fixe"), panneau).includes("wm-fdl__journal"),
      "le journal est resté dans l'identité",
    );

    await psql(
      PGURL,
      `insert into fiche_forme (joueur_id, journal_style, mise_en_page)
         values ('${MOI}', 'lignee', 'suite');`,
    );
    const suite = await fiche(PGURL);
    assertStringIncludes(suite, "wm-fdl__journal--lignee");
    assert(!suite.includes('data-wm-vers="journal"'), "tout à la suite n'a pas d'onglets");
    assertStringIncludes(suite, ">Deux<");
  });

  Deno.test("UN LIEN PREND L'AVATAR DE LA PERSONNE, DANS LA FORME COMMUNE (0174)", async () => {
    //  « on doit pouvoir utiliser l'avatar de la personne, mettre un
    //  avatar […] » ; et « les images : ce sont les mêmes pour tous les
    //  liens pour un souci de cohérence » — 26 décembre.
    await decor(PGURL);
    await avecNoor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values ('${MOI}', 'liens', 0, true);
       insert into lien (joueur_id, cible_forum_id, cible_pseudo, image_forme, ordre)
         values ('${MOI}', 6, 'Noor Halim', 'rond', 1);`,
    );
    //  SANS FORME À LUI, la plus portée par ses liens : un portrait, un
    //  rond — à égalité, l'ordre alphabétique tranche (portrait).
    const avant = await fiche(PGURL);
    assertStringIncludes(
      avant,
      'wm-fdl__lien-cadre--portrait"><img src="https://img.test/noor.png"',
    );
    await psql(
      PGURL,
      `insert into fiche_forme (joueur_id, liens_image_forme) values ('${MOI}', 'rond');`,
    );
    const html = await fiche(PGURL);
    await sansNoor(PGURL);
    assertStringIncludes(
      html,
      'wm-fdl__lien-cadre--rond"><img src="https://img.test/noor.png"',
    );
    assertStringIncludes(html, 'wm-fdl__lien-cadre--rond"><img src="https://img.test/e.png"');
    assert(!html.includes("wm-fdl__lien-cadre--portrait"), "une forme par lien est restée");
  });

  Deno.test("MES ONGLETS : RENOMMÉS, RANGÉS, EN ONGLET OU TOUJOURS VISIBLES (0174)", async () => {
    await decor(PGURL);
    await avecNoor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values
         ('${MOI}', 'identite', 0, true), ('${MOI}', 'liens', 1, true),
         ('${MOI}', 'rp', 2, true), ('${MOI}', 'journal', 3, true);
       insert into fiche_journal (joueur_id, jour, titre, texte, affiche)
         values ('${MOI}', 'Jour 1', 'Une', 'a', true);
       insert into fiche_forme (joueur_id, onglet, onglets) values ('${MOI}', 'journal',
         '[{"partie":"journal","nom":"Carnet <de> route","place":"onglet"},
           {"partie":"identite","nom":"","place":"visible"},
           {"partie":"liens","nom":"Ses liens","place":"onglet"},
           {"partie":"rp","nom":"","place":"visible"}]');`,
    );
    const html = await fiche(PGURL);
    await sansNoor(PGURL);
    //  LES VISIBLES EN HAUT, dans l'ordre choisi : l'identité, puis les RP.
    const fixe = html.slice(html.indexOf("wm-fdl__fixe"), html.indexOf("wm-fdl__onglets"));
    assert(fixe.includes("wm-fdl__bloc--identite") && fixe.includes("wm-fdl__bloc--rp"), fixe);
    assert(fixe.indexOf("wm-fdl__bloc--identite") < fixe.indexOf("wm-fdl__bloc--rp"), "ordre");
    //  LES ONGLETS DANS L'ORDRE, sous leur nom, échappé.
    assert(
      html.indexOf('data-wm-vers="journal"') < html.indexOf('data-wm-vers="liens"'),
      "le journal vient avant les liens",
    );
    assertStringIncludes(html, "<span>Carnet &lt;de&gt; route</span>");
    assertStringIncludes(html, "<span>Ses liens</span>");
    assertStringIncludes(html, 'data-wm-onglet="journal"');
    assertStringIncludes(html, "wm-fdl--identite-onglets");

    //  TOUT VISIBLE SAUF UN : pas de barre.
    await psql(
      PGURL,
      `update fiche_forme set onglets =
         '[{"partie":"identite","place":"visible"},{"partie":"liens","place":"onglet"},
           {"partie":"rp","place":"visible"},{"partie":"journal","place":"visible"}]'
        where joueur_id = '${MOI}';`,
    );
    const seul = await fiche(PGURL);
    assert(!seul.includes("wm-fdl__onglets"), "une barre pour un seul onglet");
    assertStringIncludes(seul, "wm-fdl--suite");

    //  UNE LISTE BANCALE EST REFUSÉE par la base.
    await assertRejects(() =>
      psql(
        PGURL,
        `update fiche_forme set onglets = '[{"partie":"liens","place":"onglet"}]'
          where joueur_id = '${MOI}';`,
      )
    );
    //  ET L'APERÇU SUIT UN ESSAI D'ONGLETS sans rien enregistrer.
    const essai = await psql(
      PGURL,
      `select fiche_rendue('${MOI}', '{"onglets":[{"partie":"identite","place":"onglet"},
         {"partie":"liens","place":"onglet"},{"partie":"rp","place":"onglet"},
         {"partie":"journal","place":"onglet"}]}'::jsonb);`,
    );
    assertStringIncludes(essai, 'data-wm-vers="identite"');
    assertStringIncludes(essai, "wm-fdl--onglets");
  });

  Deno.test("L'HISTOIRE ET LE JOURNAL ONT LEURS IMAGES, ET UNE PAGE SON CÔTÉ (0175)", async () => {
    //  « mon histoire : pareil, un bandeau, 1 ou 2 gifs, rondes ou
    //  carrées. pareil pour le journal, soit des images au dessus, soit
    //  une image à droite ou à gauche du texte. » — 26 décembre.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche, texte) values
         ('${MOI}', 'histoire', 0, true, 'Il était une fois.'),
         ('${MOI}', 'journal', 1, true, '');
       insert into fiche_forme (joueur_id, histoire_disposition, histoire_image,
                                histoire_image_deux, journal_disposition, journal_image,
                                journal_image_deux, journal_image_trois)
         values ('${MOI}', 'gifs', 'https://img.test/h1.gif', 'https://img.test/h2.gif',
                 'rond', 'https://img.test/j1.png', 'https://img.test/j2.png',
                 'https://img.test/j3.png');
       insert into fiche_journal (joueur_id, jour, titre, texte, image, image_cote, affiche, ecrit_le)
         values ('${MOI}', 'Jour 1', 'Une', 'a', 'https://img.test/p1.png', 'gauche', true,
                 now() - interval '1 day'),
                ('${MOI}', 'Jour 2', 'Deux', 'b', 'https://img.test/p2.png', 'dessus', true, now());`,
    );
    const html = await fiche(PGURL);
    assertStringIncludes(
      html,
      'wm-fdl__chrono-images--gifs"><img class="wm-fdl__chrono-image" src="https://img.test/h1.gif"',
    );
    assertStringIncludes(html, 'src="https://img.test/h2.gif"');
    assert(
      html.indexOf("h1.gif") < html.indexOf("Il était une fois."),
      "les images de l'histoire au-dessus de son texte",
    );
    assertStringIncludes(
      html,
      'wm-fdl__chrono-images--rond"><img class="wm-fdl__chrono-image" src="https://img.test/j1.png"',
    );
    assert(html.indexOf("j3.png") < html.indexOf("wm-fdl__journal--"), "au-dessus du journal");
    assertStringIncludes(
      html,
      'class="wm-fdl__moment-image wm-fdl__moment-image--gauche" src="https://img.test/p1.png"',
    );
    assertStringIncludes(html, 'class="wm-fdl__moment-image" src="https://img.test/p2.png"');
    await assertRejects(() =>
      psql(PGURL, `update fiche_journal set image_cote = 'haut' where joueur_id = '${MOI}';`)
    );
  });

  Deno.test("LE CARNET LIT L'AVATAR DE CHAQUE LIEN, ET LES SIENS SEULEMENT (0177)", async () => {
    //  « j'ai rajouté Erin mais je vois pas son avatar s'afficher ».
    await decor(PGURL);
    await avecNoor(PGURL);
    await psql(
      PGURL,
      `insert into lien (joueur_id, cible_forum_id, cible_pseudo, ordre) values
         ('${MOI}', 6, 'Noor Halim', 0), ('${MOI}', ${AUTRE}, 'Personne', 1);`,
    );
    const lus = await commeMoi(
      PGURL,
      `select avatars_de_mes_liens('{"joueurId": "${MOI}"}');`,
    );
    assertStringIncludes(lus, '"avatar": "https://img.test/noor.png"');
    assertStringIncludes(lus, `"forum_user_id": ${AUTRE}`);
    const autrui = await commeMoi(
      PGURL,
      `select avatars_de_mes_liens('{"joueurId": "${NOOR}"}');`,
    );
    assertStringIncludes(autrui, "[]");
    await sansNoor(PGURL);
  });

  Deno.test("LE JOURNAL PEUT SUIVRE L'IDENTITÉ AU LIEU D'AVOIR SON ONGLET (0177)", async () => {
    //  « on peut choisir de mettre le journal dans identité ou de faire
    //  un onglet à part » — 26 décembre.
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche, texte) values
         ('${MOI}', 'identite', 0, true, ''), ('${MOI}', 'histoire', 1, true, 'Il était une fois.'),
         ('${MOI}', 'liens', 2, true, ''), ('${MOI}', 'rp', 3, true, ''),
         ('${MOI}', 'journal', 4, true, '');
       insert into fiche_journal (joueur_id, jour, titre, texte, affiche)
         values ('${MOI}', 'Jour 1', 'Une page', 'a', true);
       insert into fiche_forme (joueur_id, onglets) values ('${MOI}',
         '[{"partie":"identite","place":"onglet"},{"partie":"liens","place":"onglet"},
           {"partie":"rp","place":"onglet"},{"partie":"journal","place":"identite"}]');`,
    );
    const html = await fiche(PGURL);
    assert(!html.includes('data-wm-vers="journal"'), "le journal a gardé son onglet");
    const identite = html.slice(
      html.indexOf('data-wm-panneau="identite"'),
      html.indexOf('data-wm-panneau="liens"'),
    );
    assert(
      identite.indexOf("Il était une fois.") < identite.indexOf("Une page") &&
        identite.includes("wm-fdl__journal"),
      "le journal suit l'histoire dans l'identité",
    );
    //  SEUL LE JOURNAL PEUT SE METTRE « AVEC L'IDENTITÉ ».
    await assertRejects(() =>
      psql(
        PGURL,
        `update fiche_forme set onglets =
           '[{"partie":"identite","place":"onglet"},{"partie":"liens","place":"identite"},
             {"partie":"rp","place":"onglet"},{"partie":"journal","place":"onglet"}]'
          where joueur_id = '${MOI}';`,
      )
    );
  });

  Deno.test("LES CATÉGORIES SE RANGENT DANS L'ORDRE DU JOUEUR (0174)", async () => {
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, ordre, affiche) values ('${MOI}', 'liens', 0, true);
       update lien set categorie = 'La famille' where joueur_id = '${MOI}';
       insert into lien (joueur_id, cible_forum_id, cible_pseudo, categorie, ordre)
         values ('${MOI}', 6, 'Noor Halim', 'Les rivaux', 5),
                ('${MOI}', 7, 'Xaden', '', 6);`,
    );
    const avant = await fiche(PGURL);
    assert(avant.indexOf("La famille") < avant.indexOf("Les rivaux"), "à leur premier lien");
    await psql(
      PGURL,
      `insert into fiche_forme (joueur_id, liens_categories)
         values ('${MOI}', '{"Les rivaux","La famille"}');`,
    );
    const apres = await fiche(PGURL);
    assert(apres.indexOf("Les rivaux") < apres.indexOf("La famille"), "l'ordre du joueur");
    assert(apres.indexOf("La famille") < apres.indexOf("Les autres"), "les autres à la fin");
    await assertRejects(() =>
      psql(
        PGURL,
        `update fiche_forme set liens_categories = '{""}' where joueur_id = '${MOI}';`,
      )
    );
  });

  Deno.test("CHERCHER QUELQU'UN À LIER : PAR SON PSEUDO, JAMAIS SOI-MÊME", async () => {
    //  « Propose plutôt une recherche intuitive. »
    await decor(PGURL);
    await avecNoor(PGURL);
    const trouve = await commeMoi(
      PGURL,
      `select membres_a_lier('{"texte": "noo", "forumUserId": ${COMPTE}}'::jsonb);`,
    );
    const soi = await commeMoi(
      PGURL,
      `select membres_a_lier('{"texte": "Jake", "forumUserId": ${COMPTE}}'::jsonb);`,
    );
    const court = await commeMoi(
      PGURL,
      `select membres_a_lier('{"texte": "n", "forumUserId": ${COMPTE}}'::jsonb);`,
    );
    await sansNoor(PGURL);
    assertStringIncludes(trouve, '"pseudo": "Noor Halim"');
    assertStringIncludes(trouve, '"forum_user_id": 6');
    assert(!soi.includes(`"forum_user_id": ${COMPTE}`), "on se trouve soi-même");
    assertEquals(court.trim(), "[]");
  });

  Deno.test("LA DESCRIPTION DES RP, ET LES COLONNES SOLO ET ABANDONNÉ SORTENT", async () => {
    //  « on peut ajouter une description de nos rps si on le souhaite » ·
    //  « on doit afficher les mêmes colonnes que dans le forum ».
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_bloc (joueur_id, genre, texte, ordre, affiche, reglages)
         values ('${MOI}', 'rp', 'Ce que Jake écrit en ce moment.', 0, true,
                 '{"etats": ["en-cours", "solo"]}');
       insert into rp (joueur_id, sujet_id, titre, forum_id, etat, ordre)
         values ('${MOI}', 91097, 'Seul au phare', 12, 'solo', 1);`,
    );
    const html = await fiche(PGURL);
    assertStringIncludes(html, "Ce que Jake écrit en ce moment.");
    assertStringIncludes(html, "Seul au phare");
    assertStringIncludes(html, ">Solo<");
  });

  Deno.test("MA PRÉSENTATION : SON SUJET ET SON FACECLAIM, POUR MES PERSONNAGES SEULEMENT", async () => {
    await decor(PGURL);
    await psql(
      PGURL,
      `delete from presentation_suivie where sujet_id = 9777;
       insert into presentation_suivie (sujet_id, forum_user_id, personnage, faceclaim, retenu_le)
         values (9777, ${COMPTE}, 'Jake', 'Paul Mescal', now());`,
    );
    const mienne = await commeMoi(
      PGURL,
      `select ma_presentation('{"forumUserId": ${COMPTE}}'::jsonb);`,
    );
    const autre = await commeMoi(PGURL, `select ma_presentation('{"forumUserId": 6}'::jsonb);`);
    await psql(PGURL, `delete from presentation_suivie where sujet_id = 9777;`);
    assertStringIncludes(mienne, '"sujet_id": 9777');
    assertStringIncludes(mienne, '"faceclaim": "Paul Mescal"');
    assertEquals(autre.trim(), "{}");
  });

  Deno.test("LA CITATION DU JOUEUR EST ÉCHAPPÉE, ET S'ÉTEINT", async () => {
    await decor(PGURL);
    await psql(
      PGURL,
      `insert into fiche_forme (joueur_id, citation) values ('${MOI}', '<b>[i]Le lac[/i]</b>');`,
    );
    const html = await fiche(PGURL);
    assertStringIncludes(html, "&lt;b&gt;&#91;i&#93;Le lac");
    const sans = await apercu(PGURL, '{"citation_affiche": false}');
    assert(!sans.includes("wm-fdl__citation"), "une citation éteinte est sortie");
  });
}
