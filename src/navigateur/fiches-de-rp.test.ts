import { assert, assertEquals, assertFalse, assertStringIncludes } from "@std/assert";
import {
  FORMES_DE_FICHE,
  habiller,
  lireUneMiseEnPage,
  MISE_EN_PAGE_DE_DEPART,
  type MiseEnPage,
} from "./mise-en-page.ts";

const SCENE: MiseEnPage = {
  ...MISE_EN_PAGE_DE_DEPART,
  tete: {
    titre: "Ce que la marée a laissé",
    lieu: "Port-Amarée",
    quand: "le 12 mars",
    heure: "à l'aube",
    tw: "blessure",
    image: "https://i.servimg.com/u/f1/lieu.jpg",
    surtitre: "Chapitre un",
    citation: "« Le lac rend toujours ce qu'on lui confie. »",
  },
  voix: [
    {
      cle: "moi",
      nom: "Jake",
      image: "https://i.servimg.com/u/f1/jake.gif",
      couleur: "#8b4725",
      forme: "gras",
    },
    { cle: "autre", nom: "Murphy", image: "", couleur: "#275e7a", forme: "barre" },
  ],
};
const TEXTE =
  'Il marche. <span data-wm-voix="moi">« Oui. »</span> <span data-wm-pensee>Enfin.</span>';
const avec = (forme: string, en?: Partial<MiseEnPage>) =>
  habiller(TEXTE, { ...SCENE, ...en, forme: forme as MiseEnPage["forme"] }, {
    titre: "Le sujet",
  });

Deno.test("fiches de RP — huit formes, chacune sa classe wm-rpf et sa teinte", () => {
  assertEquals(FORMES_DE_FICHE.length, 8);
  for (const f of FORMES_DE_FICHE) {
    const h = avec(f, { teinte: "brique" });
    assert(h.startsWith(`<div class="wm-rpf wm-rpf--${f.slice(6)} wm-rpf--brique"`), f);
    assertFalse(h.includes("wm-rpm wm-rpm--"), `${f} n'est pas une mise en page wm-rpm`);
    assertStringIncludes(h, "Ce que la marée a laissé");
    assertStringIncludes(h, "wm-rpm__voix--gras", `${f} : les répliques gardent leur forme`);
    assertStringIncludes(h, '<span class="wm-rpm__pensee">Enfin.</span>');
  }
});

Deno.test("fiches de RP — le petit mot, la phrase et les trigger warnings sont repris", () => {
  const b = avec("fiche-bandeau");
  assertStringIncludes(b, '<span class="wm-rpf__surtitre">Chapitre un</span>');
  assertStringIncludes(b, "wm-rpf__citation");
  assertStringIncludes(b, "<b>Contient</b>blessure");
  assertStringIncludes(b, "<b>Avec</b>Murphy");
  assertStringIncludes(b, 'class="wm-rpf__fond" src="https://i.servimg.com/u/f1/lieu.jpg"');
  assertStringIncludes(b, 'class="wm-rpf__portrait" src="https://i.servimg.com/u/f1/jake.gif"');
});

Deno.test("fiches de RP — une image absente devient les initiales, pas un trou", () => {
  const f = avec("fiche-face");
  assertStringIncludes(
    f,
    'class="wm-rpf__rond wm-rpf__initiales" style="background:#275e7a">M</span>',
  );
  const sans = avec("fiche-bandeau", {
    voix: [{ cle: "moi", nom: "Jake Dalziel", image: "", couleur: "#8b4725", forme: "gras" }],
    tete: { ...SCENE.tete, image: "" },
  });
  assertFalse(sans.includes("wm-rpf__fond"));
  assertStringIncludes(sans, ">JD</span>");
});

Deno.test("fiches de RP — un champ vide disparaît avec son étiquette", () => {
  const h = avec("fiche-affiche", { tete: { ...SCENE.tete, tw: "", lieu: "" } });
  assertFalse(h.includes("<b>Contient</b>"));
  assertFalse(h.includes("<b>Lieu</b>"));
  assertStringIncludes(h, "<b>Moment</b>le 12 mars, à l'aube");
  const masque = avec("fiche-bandeau", { montre: { ...SCENE.montre, citation: false } });
  assertFalse(masque.includes("wm-rpf__citation"));
});

Deno.test("fiches de RP — le carnet de route nomme celui qui parle", () => {
  const h = avec("fiche-route");
  assertStringIncludes(h, '<span class="wm-rpf__qui-nom">Jake</span>« Oui. »');
  assertFalse(avec("fiche-bandeau").includes("wm-rpf__qui-nom"));
});

Deno.test("fiches de RP — la lettre signe, le journal date", () => {
  assertStringIncludes(avec("fiche-lettre"), '<p class="wm-rpf__signe">— Jake</p>');
  assertStringIncludes(
    avec("fiche-journal"),
    "<strong>le 12 mars · à l'aube</strong><span>Port-Amarée</span>",
  );
});

Deno.test("fiches de RP — rien de ce qu'on tape ne sort en HTML", () => {
  const h = avec("fiche-carte", {
    tete: { ...SCENE.tete, titre: "<script>x</script>", surtitre: '"><img src=x>' },
  });
  assertFalse(h.includes("<script>"));
  assertFalse(h.includes('"><img src=x>'));
});

Deno.test("fiches de RP — la forme et les deux champs nouveaux se relisent", () => {
  const lue = lireUneMiseEnPage({
    forme: "fiche-lettre",
    tete: { surtitre: "Une lettre", citation: "x".repeat(400) },
  });
  assertEquals(lue?.forme, "fiche-lettre");
  assertEquals(lue?.tete.surtitre, "Une lettre");
  assertEquals(lue?.tete.citation.length, 200);
  assertEquals(lireUneMiseEnPage({ forme: "fiche-inconnue" })?.forme, "bandeau");
});

Deno.test("fiches de RP — chaque modèle du forum se relit tel quel", async () => {
  const d = JSON.parse(
    await Deno.readTextFile(
      new URL("../../data/modeles-de-mise-en-page.json", import.meta.url),
    ),
  );
  const fiches = d.modeles.filter((m: { id: string }) => m.id.startsWith("fiche-"));
  assertEquals(
    fiches.map((m: { reglages: { forme: string } }) => m.reglages.forme).sort(),
    [...FORMES_DE_FICHE].sort(),
  );
  for (const m of fiches) assertEquals(lireUneMiseEnPage(m.reglages)?.forme, m.reglages.forme);
});

Deno.test("fiches de RP — le sujet t1030 porte le code que produit le carnet", async () => {
  const { lesFichesDuSujet } = await import("./fiches-de-rp.ts");
  const ecrit = JSON.parse(
    await Deno.readTextFile(new URL("../../data/fiches-de-rp.json", import.meta.url)),
  );
  assertEquals(
    ecrit,
    JSON.parse(JSON.stringify(lesFichesDuSujet())),
    "data/fiches-de-rp.json est en retard : deno run -A outils/fiches-de-rp.ts && python3 outils/balises.py",
  );
});
