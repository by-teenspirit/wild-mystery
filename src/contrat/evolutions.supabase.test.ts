// ════════════════════════════════════════════════════════════════════
//  src/contrat/evolutions.supabase.test.ts
//
//  LA TABLE `evolution_possible` (0189) SUIT `data/evolutions.json`.
//
//  Le fichier est la vérité : c'est lui que le navigateur lit pour
//  afficher les formes. La table en est la copie que la base consulte
//  quand un joueur appelle `faire_evoluer`. Si l'une change sans
//  l'autre, le carnet annoncerait une évolution que la base refuse — ou
//  l'inverse. Le remède est `python3 outils/evolutions-sql.py`.
//
//  Comme les autres contrats, il ne tourne que si on le lui demande :
//      CONTRAT_CIBLE=postgres CONTRAT_PGURL=postgres://…
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";

const CIBLE = Deno.env.get("CONTRAT_CIBLE");
const PGURL = Deno.env.get("CONTRAT_PGURL");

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

type Ligne = {
  vers: number;
  par: string;
  niveau?: number;
  objetId?: number | null;
  attaque?: string;
  attaqueDeType?: string;
  moment?: string;
  sexe?: string;
  avecEspece?: number;
  avecType?: string;
  forme?: string;
  nature?: string;
};

/** Une clef par chemin, la même des deux côtés. Les doublons du fichier
 *  (deux lignes identiques) n'en font qu'une, comme l'index unique. */
function clef(de: number, l: Ligne): string {
  return [
    de,
    l.vers,
    l.par,
    l.niveau ?? "",
    l.objetId ?? "",
    l.attaque ?? "",
    l.attaqueDeType ?? "",
    l.moment ?? "",
    l.sexe ?? "",
    l.avecEspece ?? "",
    l.avecType ?? "",
    l.forme ?? "",
    l.nature ?? "",
  ].join("|");
}

if (CIBLE !== "postgres" || PGURL === undefined) {
  Deno.test({
    name: "évolutions · la table suit le fichier — IGNORÉ faute de base",
    ignore: true,
    fn: () => {},
  });
} else {
  const url = PGURL;
  Deno.test("évolutions · LA TABLE DE LA BASE SUIT data/evolutions.json (0189)", async () => {
    const fichier = JSON.parse(
      await Deno.readTextFile(new URL("../../data/evolutions.json", import.meta.url)),
    ) as { evolutions: Record<string, Ligne[]> };
    const attendu = new Set<string>();
    for (const [de, lignes] of Object.entries(fichier.evolutions)) {
      for (const l of lignes) attendu.add(clef(Number(de), l));
    }
    const brut = await psql(
      url,
      `select coalesce(jsonb_agg(jsonb_build_object(
          'de', de_espece, 'vers', vers_espece, 'par', par, 'niveau', niveau,
          'objetId', objet_id, 'attaque', attaque, 'attaqueDeType', attaque_de_type,
          'moment', moment, 'sexe', sexe, 'avecEspece', avec_espece,
          'avecType', avec_type, 'forme', forme, 'nature', nature)), '[]')
         from evolution_possible`,
    );
    const lu = new Set<string>();
    for (const r of JSON.parse(brut) as (Ligne & { de: number })[]) {
      lu.add(clef(r.de, {
        vers: r.vers,
        par: r.par,
        ...(r.niveau === null ? {} : { niveau: r.niveau }),
        ...(r.objetId === null ? {} : { objetId: r.objetId }),
        ...(r.attaque === null ? {} : { attaque: r.attaque }),
        ...(r.attaqueDeType === null ? {} : { attaqueDeType: r.attaqueDeType }),
        ...(r.moment === null ? {} : { moment: r.moment }),
        ...(r.sexe === null ? {} : { sexe: r.sexe }),
        ...(r.avecEspece === null ? {} : { avecEspece: r.avecEspece }),
        ...(r.avecType === null ? {} : { avecType: r.avecType }),
        ...(r.forme === null || r.forme === undefined ? {} : { forme: r.forme }),
        ...(r.nature === null || r.nature === undefined ? {} : { nature: r.nature }),
      }));
    }
    const manquent = [...attendu].filter((k) => !lu.has(k));
    const enTrop = [...lu].filter((k) => !attendu.has(k));
    assertEquals(
      { manquent, enTrop },
      { manquent: [], enTrop: [] },
      "relance : python3 outils/evolutions-sql.py",
    );
  });
}
