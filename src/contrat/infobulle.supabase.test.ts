// ════════════════════════════════════════════════════════════════════
//  src/contrat/infobulle.supabase.test.ts
//
//  `infobulles(p)` (migration `0096`), éprouvée contre un vrai
//  PostgreSQL.
//
//  ── POURQUOI CE CONTRAT EXISTE ──────────────────────────────────────
//
//  Parce que cette fonction est OUVERTE À `anon`, et que son argument
//  vient du navigateur. Trois choses ne se vérifient qu'ici :
//
//    · CE QU'ELLE ACCEPTE. La liste est une liste de nombres venue de
//      n'importe qui. Une chaîne, un objet, un tableau de tableaux :
//      tout cela arrive un jour, et la fonction doit rendre une
//      réponse plutôt que lever — une exception ici, c'est l'infobulle
//      vide pour toute la page.
//
//    · CE QU'ELLE REND, AU CHAMP PRÈS. Elle est publique : un champ de
//      trop est une fuite, et c'est la seule discipline qui tienne
//      cette famille de fonctions (0020, 0083).
//
//    · QUI PEUT L'APPELER. `anon` doit pouvoir, sinon l'infobulle ne
//      marche pas pour un visiteur ; et rien d'autre de la base ne
//      doit s'ouvrir avec elle.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import { faitsDepuis } from "../navigateur/infobulle.ts";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

const VALIDE = "aaaa9696-0000-0000-0000-000000000001";
const SANS_FICHE = "aaaa9696-0000-0000-0000-000000000002";
const COMPTE_VALIDE = 96001;
const COMPTE_SANS_FICHE = 96002;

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

/** Le décor : un joueur validé avec deux badges, et un compte lié mais
 *  sans fiche validée — celui dont l'infobulle doit se taire. */
async function decor(url: string): Promise<void> {
  await psql(
    url,
    `delete from badge where joueur_id in ('${VALIDE}', '${SANS_FICHE}');
     delete from joueur
       where id in ('${VALIDE}', '${SANS_FICHE}')
          or forum_user_id in (${COMPTE_VALIDE}, ${COMPTE_SANS_FICHE});

     insert into joueur (id, forum_user_id, pseudo, groupe, palier)
       values ('${VALIDE}', ${COMPTE_VALIDE}, 'Calliste Vanne', 'hardi', 2);
     --  GROUPE NUL : une fiche pas encore validée. Le compte existe,
     --  il poste, et son palier ne veut encore rien dire.
     insert into joueur (id, forum_user_id, pseudo, groupe, palier)
       values ('${SANS_FICHE}', ${COMPTE_SANS_FICHE}, 'Un nouveau', null, 1);

     insert into badge (joueur_id, arene) values
       ('${VALIDE}', 'braise'), ('${VALIDE}', 'maree');`,
  );
}

function appeler(url: string, p: string): Promise<string> {
  return psql(url, `select infobulles('${p}'::jsonb)::text`);
}

function essai(nom: string, corps: (url: string) => Promise<void>): void {
  if (CIBLE !== "postgres" || PGURL === undefined) {
    Deno.test({
      name: `infobulle · ${nom} — IGNORÉ faute de base`,
      ignore: true,
      fn: () => {},
    });
    return;
  }
  const url = PGURL;
  Deno.test(`infobulle · ${nom}`, async () => {
    await decor(url);
    await corps(url);
  });
}

// ── 1 · CE QU'ELLE REND ─────────────────────────────────────────────

essai("LE PALIER ET LE NOMBRE DE BADGES, ET RIEN D'AUTRE", async (url) => {
  const brut = JSON.parse(await appeler(url, `{"comptes":[${COMPTE_VALIDE}]}`));
  assertEquals(brut.length, 1);
  //  AU CHAMP PRÈS : la fonction est publique, et un champ de trop est
  //  une fuite. Ni courriel, ni clé de carnet, ni pokédollars.
  assertEquals(Object.keys(brut[0]).sort(), ["badges", "forumUserId", "palier"]);
  assertEquals(brut[0].forumUserId, COMPTE_VALIDE);
  assertEquals(brut[0].palier, 2);
  assertEquals(brut[0].badges, 2);

  //  ET LE LECTEUR DU NAVIGATEUR LA RELIT : c'est le seul contrôle qui
  //  dise que la forme rendue et la forme attendue se rejoignent.
  const faits = faitsDepuis(brut);
  assertEquals(faits.get(COMPTE_VALIDE)?.palier, 2);
});

essai("UN COMPTE SANS FICHE VALIDÉE NE SORT PAS", async (url) => {
  //  Son palier ne veut encore rien dire. L'infobulle garde alors ce
  //  que le forum en dit, ce qui est le bon repli.
  const brut = JSON.parse(
    await appeler(url, `{"comptes":[${COMPTE_VALIDE},${COMPTE_SANS_FICHE}]}`),
  );
  assertEquals(brut.map((x: { forumUserId: number }) => x.forumUserId), [COMPTE_VALIDE]);
});

essai("UN COMPTE INCONNU N'EST PAS UNE ERREUR", async (url) => {
  assertEquals(await appeler(url, `{"comptes":[99999999]}`), "[]");
});

// ── 2 · CE QU'ELLE ACCEPTE ──────────────────────────────────────────

essai("CE QUI N'EST PAS UN NOMBRE EST ÉCARTÉ, PAS LEVÉ", async (url) => {
  //  Une exception ici, c'est l'infobulle vide pour TOUTE la page.
  const brut = JSON.parse(
    await appeler(
      url,
      `{"comptes":["${COMPTE_VALIDE}","4; drop table joueur","","-3","3.5",null]}`,
    ),
  );
  assertEquals(brut.length, 1);
  assertEquals(brut[0].forumUserId, COMPTE_VALIDE);
});

essai("UN ARGUMENT QUI N'EST PAS UNE LISTE REND UNE LISTE VIDE", async (url) => {
  for (
    const p of [
      "{}",
      '{"comptes":null}',
      '{"comptes":"42"}',
      '{"comptes":{"a":1}}',
      '{"comptes":[]}',
    ]
  ) {
    assertEquals(await appeler(url, p), "[]", `pour ${p}`);
  }
});

essai("UNE LISTE TROP LONGUE EST TRONQUÉE, PAS REFUSÉE", async (url) => {
  //  La page doit rester affichable. Cent vingt couvre très largement
  //  une page de sujet ; au-delà, on tronque.
  const beaucoup = [COMPTE_VALIDE, ...Array.from({ length: 300 }, (_, i) => 90000 + i)];
  const brut = JSON.parse(await appeler(url, JSON.stringify({ comptes: beaucoup })));
  //  Le premier est dans les cent vingt premiers, donc il sort.
  assertEquals(brut.length, 1);
  assertEquals(brut[0].forumUserId, COMPTE_VALIDE);
});

// ── 3 · QUI PEUT L'APPELER ──────────────────────────────────────────

essai("`anon` PEUT L'APPELER, SINON ELLE NE SERT À RIEN", async (url) => {
  //  Un visiteur non connecté survole un pseudo comme les autres.
  const brut = await psql(
    url,
    `begin; set local role anon;
     select infobulles('{"comptes":[${COMPTE_VALIDE}]}'::jsonb)::text; commit;`,
  );
  assertEquals(JSON.parse(brut)[0].palier, 2);
});

essai("MAIS ELLE N'OUVRE PAS LA TABLE DERRIÈRE", async (url) => {
  //  `security definer` contourne les politiques À L'INTÉRIEUR de la
  //  fonction, et seulement là.
  let refus = "";
  try {
    await psql(url, `begin; set local role anon; select count(*) from joueur; commit;`);
  } catch (e) {
    refus = e instanceof Error ? e.message : String(e);
  }
  assert(
    refus.includes("permission denied") || refus.includes("droit"),
    `anon lit la table joueur : ${refus || "aucune erreur"}`,
  );
});
