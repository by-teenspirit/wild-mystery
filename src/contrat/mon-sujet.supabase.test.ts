// ════════════════════════════════════════════════════════════════════
//  src/contrat/mon-sujet.supabase.test.ts
//
//  Ce que `mon_sujet` rend au récapitulatif (`0100`), contre un vrai
//  PostgreSQL.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  Parce que « Expérience : ton pokémon +129xp » a tenu deux semaines
//  sans que rien ne le dise. Le registre compte l'expérience PAR
//  IDENTIFIANT ; `mon_sujet` rendait l'équipe SANS identifiants ; le
//  récapitulatif ne pouvait apparier personne et écrivait « ton
//  Pokémon », au singulier, même à trois Pokémon. Aucun essai ne
//  pouvait le dire : des deux côtés, pris séparément, tout était juste.
//
//  CE QU'IL TIENT : que chaque membre d'équipe porte son identifiant,
//  son expérience et les DEUX bornes de sa jauge ; que la borne du
//  haut soit nulle au niveau 100 et pas égale à celle du bas ; que les
//  bornes viennent bien de `seuil()` et pas d'une formule recopiée ; et
//  que chaque ligne du sac porte son slug.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
//  Sans ça il s'annonce ignoré, à voix haute.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const JAKE = "bbbb0100-0000-0000-0000-000000000001";
/** Le compte d'authentification derrière Jake. `joueur_courant()`
 *  passe par `joueur.auth_id = auth_courant()` depuis la 0029 : un
 *  `joueur_id` posé directement dans le jeton ne serait pas lu, et
 *  la fonction rendrait `null` sans rien dire. */
const AU_FRONT = "bbbb0100-0000-0000-0000-0000000000a1";
const COMPTE = 99201;
const SUJET = 992010;
const PIKACHU = 25;
const GOUPIX = 37;
/** Poké Ball : le slug est `poke-ball`, et c'est lui qui nomme
 *  l'image. */
const POKE_BALL = 990001;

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
    `delete from combat where sujet_id = ${SUJET};
     delete from sac where joueur_id = '${JAKE}';
     delete from pokemon where joueur_id = '${JAKE}';
     delete from joueur where id = '${JAKE}' or forum_user_id = ${COMPTE};

     insert into espece (id, nom_fr, types, stade, pv_base, att_base, def_base, capture_base)
       values (${PIKACHU}, 'Pikachu', array['electrik'], 2, 35, 55, 40, 190)
       on conflict (id) do nothing;
     insert into espece (id, nom_fr, types, stade, pv_base, att_base, def_base, capture_base)
       values (${GOUPIX}, 'Goupix', array['feu'], 1, 38, 41, 40, 190)
       on conflict (id) do nothing;

     insert into joueur (id, auth_id, forum_user_id, pseudo, groupe, palier, pokedollars)
       values ('${JAKE}', '${AU_FRONT}', ${COMPTE}, 'Jake Dalziel', 'hardi', 1, 0);

     --  NIVEAU 10 AVEC 550 D'AVANCE DANS SON PALIER : seuil(10) = 5500,
     --  seuil(11) = 6600. La jauge doit donc être à la moitié, et
     --  c'est le seul décor qui permet de le vérifier.
     insert into pokemon (joueur_id, espece_id, niveau, xp, emplacement, position, surnom)
       values ('${JAKE}', ${PIKACHU}, 10, 6050, 'equipe', 1, 'Pika'),
              ('${JAKE}', ${GOUPIX}, 100, seuil(100::smallint), 'equipe', 2, null);

     insert into sac (joueur_id, objet_id, quantite)
       values ('${JAKE}', ${POKE_BALL}, 3);`,
  );
}

/** `mon_sujet`, du point de vue de Jake.
 *
 *  `set local` DANS UNE TRANSACTION : sans `local`, le réglage
 *  fuirait sur la session suivante. */
function monSujet(url: string): Promise<string> {
  return psql(
    url,
    `begin;
     set local request.jwt.claims = '{"sub":"${AU_FRONT}"}';
     select mon_sujet(jsonb_build_object('sujetId', ${SUJET}))::text;
     commit;`,
  ).then((x) => x.trim());
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `mon sujet réel · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`mon sujet réel · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

type Membre = {
  pokemonId?: string;
  nom: string;
  surnom: string | null;
  niveau: number;
  xp?: number;
  xpNiveau?: number;
  xpSuivant?: number | null;
};

essai("CHAQUE MEMBRE PORTE SON IDENTIFIANT ET SON EXPÉRIENCE", async (url) => {
  const lu = JSON.parse(await monSujet(url));
  const equipe: Membre[] = lu.equipe;
  assertEquals(equipe.length, 2);

  const pika = equipe.find((m) => m.surnom === "Pika");
  assert(pika !== undefined, JSON.stringify(equipe));
  //  L'IDENTIFIANT EST CE QUI MANQUAIT : sans lui, le registre — qui
  //  compte par identifiant — ne s'apparie à personne.
  assert(typeof pika.pokemonId === "string" && pika.pokemonId.length === 36, pika.pokemonId);
  assertEquals(pika.xp, 6050);
  //  LES DEUX BORNES VIENNENT DE `seuil()`, pas d'une formule
  //  recopiée : 100 × n × (n+1) / 2.
  assertEquals(pika.xpNiveau, 5500);
  assertEquals(pika.xpSuivant, 6600);
});

essai("   et au niveau 100, la borne du haut est NULLE", async (url) => {
  const lu = JSON.parse(await monSujet(url));
  const vieux: Membre | undefined = lu.equipe.find((m: Membre) => m.niveau === 100);
  assert(vieux !== undefined, JSON.stringify(lu.equipe));
  //  NULLE, ET PAS ÉGALE À CELLE DU BAS : « il n'y a plus de palier
  //  au-dessus » et « le palier fait zéro de large » ne se dessinent
  //  pas pareil, et la seconde ferait une division par zéro.
  assertEquals(vieux.xpSuivant, null);
  assertEquals(vieux.xpNiveau, 505000);
});

essai("LES BORNES SUIVENT LA COURBE DE LA BASE", async (url) => {
  //  ON LES COMPARE À `seuil()` LUI-MÊME. Les écrire en dur ici
  //  ferait une troisième copie de la courbe — la base, le
  //  navigateur, le test — et c'est ainsi qu'une jauge se met à
  //  mentir sans que rien ne tombe.
  const attendu = await psql(
    url,
    `select seuil(10::smallint)::text || '/' || seuil(11::smallint)::text;`,
  );
  const lu = JSON.parse(await monSujet(url));
  const pika: Membre = lu.equipe.find((m: Membre) => m.surnom === "Pika");
  assertEquals(`${pika.xpNiveau}/${pika.xpSuivant}`, attendu);
});

essai("CHAQUE LIGNE DU SAC PORTE SON SLUG", async (url) => {
  const lu = JSON.parse(await monSujet(url));
  assertEquals(lu.sac.length, 1);
  //  L'IMAGE D'UN OBJET SE NOMME PAR SON SLUG ANGLAIS, et sans lui le
  //  navigateur devrait aller chercher le catalogue sur une page de
  //  sujet, pour trois lignes.
  assertEquals(lu.sac[0].slug, "poke-ball");
  assertEquals(lu.sac[0].nom, "Poké Ball");
  assertEquals(lu.sac[0].quantite, 3);
});

essai("ET SANS LAISSEZ-PASSER, RIEN", async (url) => {
  //  Un visiteur déconnecté n'a pas d'équipe, et le récapitulatif ne
  //  se pose pas pour lui.
  assertEquals(
    await psql(
      url,
      `select coalesce(mon_sujet(jsonb_build_object('sujetId', ${SUJET}))::text, 'rien');`,
    ),
    "rien",
  );
});
