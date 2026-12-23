// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/pension.test.ts
//
//  **Ce qui part dans un sujet se vérifie avant de partir.** C'est la
//  règle des quatre files : un accusé incomplet serait posté, lu, et
//  marqué comme fait. Mieux vaut lever et laisser la ligne en file.
//
//  **Mais presque tout est facultatif, et c'est voulu.** Les quatre
//  gestes ne disent pas les mêmes choses : un dépôt n'a ni niveaux
//  gagnés ni somme payée, une pension qu'on ouvre n'a pas de Pokémon.
//  Ce qui est obligatoire ici, c'est ce sans quoi le message n'a plus
//  de sens : le numéro du message, le sujet, la mention, le geste.
//
//  **Les noms de la base ne sont pas ceux du port.**
//  `prendre_en_pension` rend `prend`, pas `pris` ; le port parle de
//  l'ÉTAT atteint. La traduction est dans l'adaptateur, et c'est
//  précisément ce qu'un test d'adaptateur doit tenir.
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { AppelEchoue } from "./appel.ts";
import { GESTES, pensionDepuis, PensionsSupabase } from "./pension.ts";

const COMPLET = {
  messageId: 15900,
  sujetId: 1028,
  mentionne: "Jake Dalziel",
  essais: 0,
  quoi: "confie",
  charge: {
    pokemon: "Pikuchu",
    espece: "Pikachu",
    niveau: 12,
    tarif: 500,
    joursParNiveau: 10,
    plafond: 10,
    publique: true,
    gerant: null,
    niveaux: null,
    paye: null,
    jours: 0,
  },
};

Deno.test("une ligne complète se relit telle quelle", () => {
  const lue = pensionDepuis(COMPLET);
  assertEquals(lue.messageId, 15900);
  assertEquals(lue.quoi, "confie");
  assertEquals(lue.charge.pokemon, "Pikuchu");
  assertEquals(lue.charge.joursParNiveau, 10);
  assertEquals(lue.charge.publique, true);
  //  `null` ET PAS `undefined` pour ce qui manque : le rédacteur n'a
  //  qu'un cas à tester.
  assertEquals(lue.charge.niveaux, null);
  assertEquals(lue.charge.gerant, null);
});

Deno.test("UN GESTE INCONNU LÈVE, ET LA LIGNE RESTE EN FILE", () => {
  //  Le cas d'une base en avance sur la fonction Edge. Un encadré vide
  //  posté dans un sujet ne se retire plus.
  assertThrows(() => pensionDepuis({ ...COMPLET, quoi: "transmute" }), AppelEchoue);
});

Deno.test("CE SANS QUOI L'ACCUSÉ N'A PLUS DE SENS EST OBLIGATOIRE", () => {
  for (
    const [champ, valeur] of [
      ["messageId", null],
      ["sujetId", "1028"],
      //  LA MENTION SURTOUT : un accusé qui ne mentionne personne se
      //  perd dans un sujet de trente messages.
      ["mentionne", ""],
      ["quoi", null],
    ] as const
  ) {
    let leve = false;
    try {
      pensionDepuis({ ...COMPLET, [champ]: valeur });
    } catch (e) {
      leve = e instanceof AppelEchoue;
    }
    assertEquals(leve, true, `${champ} = ${JSON.stringify(valeur)} devait lever`);
  }
});

Deno.test("UNE CHARGE VIDE PASSE, ET NE DEVIENT PAS DES ZÉROS", () => {
  //  `pension_dire` l'écrit à `{}` quand la ligne de pension a disparu
  //  entre le geste et l'accusé. Mettre zéro partout ferait écrire
  //  « Tarif : 0 ₽ » — un chiffre faux est pire qu'un chiffre absent.
  const lue = pensionDepuis({ ...COMPLET, charge: {} });
  assertEquals(lue.charge.tarif, null);
  assertEquals(lue.charge.niveau, null);
  assertEquals(lue.charge.pokemon, null);
  assertEquals(lue.charge.publique, null);

  //  ET UNE CHARGE ABSENTE AUSSI : `jsonb_build_object` peut rendre
  //  nul si une des sources manque.
  const sans = pensionDepuis({ ...COMPLET, charge: null });
  assertEquals(sans.charge.tarif, null);
});

Deno.test("LA CHARGE GARDE OÙ IL EST REVENU, ET CE QU'UNE ÉCLOSION DIT", () => {
  const lue = pensionDepuis({
    ...COMPLET,
    charge: {
      ...COMPLET.charge,
      ou: "boite",
      place: 7,
      boite: 4,
      especeId: 25,
      sexe: "f",
      chromatique: true,
      nature: "Hardi",
    },
  });
  assertEquals(lue.charge.ou, "boite");
  assertEquals(lue.charge.place, 7);
  assertEquals(lue.charge.boite, 4);
  assertEquals(lue.charge.especeId, 25);
  assertEquals(lue.charge.sexe, "f");
  assertEquals(lue.charge.chromatique, true);
  assertEquals(lue.charge.nature, "Hardi");
});

Deno.test("UN « OÙ » INCONNU NE PASSE PAS", () => {
  const lue = pensionDepuis({ ...COMPLET, charge: { ...COMPLET.charge, ou: "pension" } });
  assertEquals(lue.charge.ou, null);
});

Deno.test("ZÉRO N'EST PAS « RIEN »", () => {
  //  LE PIÈGE DE LA REPRISE. « Zéro niveau, zéro pokédollar » est la
  //  règle de la 0065, et il faut que le message puisse l'écrire :
  //  « Rien à payer : aucun niveau gagné. » Un `|| null` sur ces deux
  //  champs aurait effacé la phrase.
  const lue = pensionDepuis({
    ...COMPLET,
    quoi: "rendu",
    charge: { ...COMPLET.charge, niveaux: 0, paye: 0, jours: 3 },
  });
  assertEquals(lue.charge.niveaux, 0);
  assertEquals(lue.charge.paye, 0);
  assertEquals(lue.charge.jours, 3);
});

// ── les quatre gestes, et la traduction des drapeaux ────────────────

function faux(reponses: Record<string, unknown>): {
  appels: { nom: string; charge: unknown }[];
  pensions: PensionsSupabase;
} {
  const appels: { nom: string; charge: unknown }[] = [];
  const appeler = (nom: string, charge: unknown): Promise<unknown> => {
    appels.push({ nom, charge });
    return Promise.resolve(reponses[nom] ?? {});
  };
  return { appels, pensions: new PensionsSupabase(appeler) };
}

Deno.test("CONFIER PASSE LA POSITION, PAS UN IDENTIFIANT", async () => {
  //  Le bloc d'action porte la case que le joueur a cliquée, et la base
  //  la résout (0108). Envoyer un `pokemonId` depuis ici demanderait de
  //  lire son équipe d'abord.
  const { appels, pensions } = faux({
    confier_un_pokemon: { confie: true, pensionId: "p-1", accepte: true },
  });

  const r = await pensions.confier({
    sujetId: 1028,
    messageId: 15900,
    joueurId: "j-1",
    position: 3,
  });

  assertEquals(appels[0].nom, "confier_un_pokemon");
  assertEquals((appels[0].charge as { position: number }).position, 3);
  assertEquals(r.confie, true);
  assertEquals(r.pensionId, "p-1");
  assertEquals(r.accepte, true);
});

Deno.test("PRENDRE LIT `prend`, LE NOM QUE LA BASE A ÉCRIT", async () => {
  //  LE PIÈGE EXACT. `prendre_en_pension` rend `prend` et pas `pris` ;
  //  lire la mauvaise clé donnerait un `false` silencieux à chaque
  //  prise, donc un refus inventé sur un geste réussi.
  const { pensions } = faux({
    prendre_en_pension: { prend: true, pensionId: "p-2" },
  });

  const r = await pensions.prendre({ sujetId: 1099, messageId: 15901, joueurId: "j-1" });

  assertEquals(r.pris, true);
  assertEquals(r.pensionId, "p-2");
});

Deno.test("REPRENDRE NE NOMME RIEN, ET RAPPORTE LES DEUX CHIFFRES D'UN REFUS", async () => {
  const { appels, pensions } = faux({
    rendre_pension: {
      rendu: false,
      raison: "ARGENT_INSUFFISANT",
      tarif: 500,
      solde: 120,
    },
  });

  const r = await pensions.reprendre({
    sujetId: 1028,
    messageId: 15902,
    joueurId: "j-1",
  });

  //  AUCUN `pensionId` DANS L'APPEL : la base résout le plus ancien
  //  séjour en cours de ce joueur dans ce sujet.
  assertEquals("pensionId" in (appels[0].charge as object), false);
  assertEquals(r.rendu, false);
  assertEquals(r.raison, "ARGENT_INSUFFISANT");
  assertEquals(r.tarif, 500);
  assertEquals(r.solde, 120);
});

Deno.test("OUVRIR PASSE PAR L'ENVELOPPE QUI CONNAÎT LE MESSAGE", async () => {
  //  `ouvrir_une_pension` sert aussi à déclarer la pension d'Aulne, qui
  //  est une ligne de configuration sans message. L'enveloppe de la
  //  0108 est celle qui sait qu'un joueur vient de poster — et c'est
  //  elle qui demande l'accusé.
  const { appels, pensions } = faux({
    ouvrir_une_pension_par_message: { ouverte: true, geranceId: "g-1" },
  });

  const r = await pensions.ouvrir({
    sujetId: 1099,
    messageId: 15903,
    joueurId: "j-1",
    tarif: 300,
  });

  assertEquals(appels[0].nom, "ouvrir_une_pension_par_message");
  assertEquals(r.ouverte, true);
  assertEquals(r.geranceId, "g-1");
});

Deno.test("DIRE ENVOIE UN `pensionId` EXPLICITEMENT NUL", async () => {
  //  `p->>'pensionId'` rend nul dans les deux cas, mais une clé absente
  //  se lit comme un oubli quand on regarde la requête dans les
  //  journaux.
  const { appels, pensions } = faux({ pension_dire: { dit: true } });

  await pensions.dire({
    sujetId: 1099,
    messageId: 15903,
    joueurId: "j-1",
    quoi: "ouverte",
  });

  assertEquals((appels[0].charge as { pensionId: unknown }).pensionId, null);
});

Deno.test("UN VERDICT QUI N'EST PAS UN OBJET LÈVE", async () => {
  const { pensions } = faux({ rendre_pension: "non" });
  await assertRejects(
    () => pensions.reprendre({ sujetId: 1, messageId: 2, joueurId: "j" }),
    AppelEchoue,
  );
});

Deno.test("LA FILE REFUSE AUTRE CHOSE QU'UN TABLEAU", async () => {
  const { pensions } = faux({ pensions_a_annoncer: { pas: "un tableau" } });
  await assertRejects(() => pensions.aPoster(10), AppelEchoue);
});

Deno.test("L'ÉCHEC REND LE COMPTEUR, SINON LA TÂCHE NE CRIE JAMAIS", async () => {
  const { appels, pensions } = faux({ pension_annonce_a_echoue: 7 });
  assertEquals(await pensions.echouee(15900, "sujet verrouillé"), 7);
  assertEquals(
    (appels[0].charge as { pensionMessageId: number }).pensionMessageId,
    15900,
  );
  //  `erreur` ET PAS `raison` : le nom que `fouille_a_echoue` emploie,
  //  et les deux files se lisent côte à côte dans le journal.
  assertEquals((appels[0].charge as { erreur: string }).erreur, "sujet verrouillé");
});

Deno.test("UNE ÉCLOSION SE LIT DANS LA FILE, au lieu d'en bloquer la lecture", () => {
  const lue = pensionDepuis({ ...COMPLET, quoi: "eclosion" });
  assertEquals(lue.quoi, "eclosion");
});

Deno.test("LA FILE ACCEPTE EXACTEMENT LES GESTES DE L'APPLICATION ET DE LA BASE", async () => {
  //  Trois couches nomment les gestes : le type de l'application, la
  //  contrainte de la base, et cette liste. Le 22 décembre, la troisième
  //  en avait oublié un. On les relit dans leurs fichiers.
  const ports = await Deno.readTextFile(new URL("../../application/ports.ts", import.meta.url));
  const type = /readonly quoi: ((?:"[a-z]+"(?: \| )?)+);/.exec(
    ports.slice(ports.indexOf("PensionEnAttente")),
  );
  const duType = [...(type?.[1] ?? "").matchAll(/"([a-z]+)"/g)].map((m) => m[1]).sort();
  const dossier = new URL("../../../supabase/migrations/", import.meta.url);
  let contrainte = "";
  for (const f of [...Deno.readDirSync(dossier)].map((e) => e.name).sort()) {
    const sql = Deno.readTextFileSync(new URL(f, dossier));
    const m = /pension_annonce_quoi_check\s+check \(quoi in \(([^)]*)\)\)/.exec(sql);
    if (m) contrainte = m[1];
  }
  const deLaBase = [...contrainte.matchAll(/'([a-z]+)'/g)].map((m) => m[1]).sort();
  assertEquals(duType.length > 0 && deLaBase.length > 0, true);
  assertEquals([...GESTES].sort(), duType);
  assertEquals([...GESTES].sort(), deLaBase);
});
