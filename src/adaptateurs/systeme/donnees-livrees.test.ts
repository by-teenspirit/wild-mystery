// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/systeme/donnees-livrees.test.ts
//
//  Les essais qui éprouvent les règles du domaine SUR LES FICHIERS DU
//  DÉPÔT : le catalogue des médailles tel qu'il est livré, et les 955
//  espèces de Rhode telles que `genres.json` et `talents.json` les
//  décrivent.
//
//  POURQUOI ILS NE SONT PLUS DANS `src/domaine/`
//  ─────────────────────────────────────────────
//  Le CI lance le domaine avec `deno test src/domaine/` — AUCUNE
//  permission, et c'est le point : une règle de domaine ne touche ni
//  le disque, ni l'horloge, ni le réseau, et la commande nue le
//  prouve. Posés là, ces cinq essais tombaient avec « NotCapable:
//  Requires read access », et ils emportaient tout le travail avec
//  eux. Le même défaut existait dans `src/application/` ; les trois
//  essais concernés sont à côté, dans `fichiers-derives.test.ts`.
//
//  Les règles restent dans le domaine, les fichiers restent dans le
//  dépôt, et c'est ici — dans la couche qui a le droit de lire — que
//  les deux se rencontrent. Aucune assertion n'a changé.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import { type Catalogue, plaintes, seCompte } from "../../domaine/medailles.ts";
import { tirerUneRencontre } from "../../domaine/rencontre.ts";

const RACINE = new URL("../../../", import.meta.url);

async function lire(nom: string): Promise<unknown> {
  return JSON.parse(await Deno.readTextFile(new URL(`data/${nom}`, RACINE)));
}

// ── LE CATALOGUE DES MÉDAILLES, TEL QU'IL EST LIVRÉ ──────────────────

async function livre(): Promise<Catalogue> {
  return await lire("medailles.json") as Catalogue;
}

async function slugsDesObjets(): Promise<Set<string>> {
  const d = await lire("objets.json") as {
    objets: { slug: string }[];
    horsBoutique?: { slug: string }[];
  };
  return new Set([...d.objets, ...(d.horsBoutique ?? [])].map((o) => o.slug));
}

Deno.test("le catalogue livré ne porte aucune plainte", async () => {
  assertEquals(plaintes(await livre(), await slugsDesObjets()), []);
});

Deno.test("le catalogue livré compte ses cent dix médailles", async () => {
  //  Soixante-quatre relevées sur t1012 le 26 novembre, les autres
  //  paliers décidés le 27 décembre 2026.
  const c = await livre();
  assertEquals(c.medailles.length, 110);
  const n = (k: string) => c.medailles.filter((m) => m.categorie === k).length;
  assertEquals(
    [n("capture"), n("progression"), n("rp"), n("forum"), n("entraide"), n("speciale")],
    [41, 28, 12, 10, 15, 4],
  );
});

Deno.test("six médailles restent au staff, et pas une de plus", async () => {
  //  Ce nombre est le coût du formulaire. L'écrire ici le rend
  //  visible : chaque médaille que la relève apprend à compter le fait
  //  descendre, et personne ne l'apprend par hasard.
  const c = await livre();
  assertEquals(c.medailles.filter((m) => !seCompte(m)).length, 6);
});

Deno.test("LES PALIERS D'UNE SÉRIE MONTENT, sans trou ni doublon", async () => {
  //  Un seuil plus bas que le précédent ferait tomber le grand palier
  //  avant le petit, et l'onglet du carnet afficherait une jauge à
  //  l'envers.
  const c = await livre();
  for (const s of c.series ?? []) {
    const siennes = c.medailles
      .filter((m) => m.serie === s.clef)
      .sort((a, b) => a.rangDansLaSerie! - b.rangDansLaSerie!);
    assertEquals(siennes.length, s.combien, s.clef);
    assertEquals(siennes.map((m) => m.rangDansLaSerie), siennes.map((_, i) => i + 1), s.clef);
    if (s.forme !== "echelle") continue;
    //  L'entraînement met son palier dans le NOM de la mesure (« trois
    //  Pokémon au niveau 40 »), les autres dans le seuil. On ne compare
    //  que des marches qui comptent la même chose : « Parcourir Rhode »
    //  change de zones à chaque pas.
    const parMesure = Map.groupBy(
      siennes.filter(seCompte),
      (m) => m.mesure!.replace(/_\d+$/, (n) => n === "_1" || n === "_2" || n === "_3" ? n : ""),
    );
    for (const memes of parMesure.values()) {
      const marches = memes.map((m) => Number(/niveau_(\d+)$/.exec(m.mesure!)?.[1] ?? m.seuil));
      assertEquals(marches, [...new Set(marches)].sort((a, b) => a - b), s.clef);
    }
  }
});

Deno.test("chaque médaille livrée verse quelque chose", async () => {
  const c = await livre();
  assert(c.medailles.every((m) => m.pokedollars > 0 || m.objets.length > 0));
});

// ── LES 955 ESPÈCES DE RHODE ─────────────────────────────────────────

Deno.test("LES VRAIES DONNÉES DE RHODE DONNENT UN SEXE ET UN TALENT À CHACUN", async () => {
  //  LES FICHIERS, PAS UN FAUX. Les essais de `src/domaine/rencontre.test.ts`
  //  prouvent la règle ; celui-ci prouve qu'elle s'applique aux 955
  //  espèces du forum — et c'est exactement ce qui manquait au sexe
  //  depuis la 0001, où la colonne existait sans que rien ne l'écrive.
  const genres = (await lire("genres.json") as { genres: Record<string, number> }).genres;
  const talents = (await lire("talents.json") as {
    talents: Record<string, { id: number; cache?: boolean }[]>;
  })
    .talents;

  const ids = Object.keys(genres).map(Number);
  //  Les espèces ET les formes du Pokédex (994 depuis le 29 décembre).
  assertEquals(ids.length, 994);

  let sansSexe = 0;
  for (const espece of ids) {
    const visibles = (talents[String(espece)] ?? []).filter((t) => t.cache !== true)
      .map((t) => t.id);
    //  AUCUNE ESPÈCE N'A QUE DES TALENTS CACHÉS — mesuré, pas supposé :
    //  c'est ce qui rend l'écart des cachés sans conséquence.
    assert(visibles.length > 0, `espèce ${espece} sans talent visible`);
    const tires = new Set<string>();
    for (let i = 0; i < 8; i++) {
      const r = tirerUneRencontre(
        [{ especeId: espece, pourcentage: 100, niveauMin: 5, niveauMax: 5, rarete: "commun" }],
        `m${espece}:${i}`,
        () => ({ tauxDeGenre: genres[String(espece)], talents: visibles }),
      );
      assert(
        visibles.includes(r.talentId),
        `espèce ${espece} : talent ${r.talentId} hors liste`,
      );
      tires.add(r.sexe);
    }
    //  UNE ESPÈCE SANS SEXE N'EN REÇOIT JAMAIS UN.
    if (genres[String(espece)] === -1) {
      assertEquals([...tires], ["inconnu"], `espèce ${espece}`);
      sansSexe++;
    } else {
      assert(!tires.has("inconnu"), `espèce ${espece} a tiré « inconnu »`);
    }
  }
  //  LES SOIXANTE ET UNE SANS SEXE DE `genres.json` (Motisma et ses cinq
  //  appareils, Météno et ses sept noyaux, Famignol à trois depuis le
  //  29 décembre),
  //  retrouvées par le tirage et pas recopiées du fichier.
  assertEquals(sansSexe, 61);
});
