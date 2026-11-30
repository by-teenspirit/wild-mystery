import { assertEquals } from "@std/assert";
import { ficheVide } from "./fiche.ts";
import {
  blocDeValidation,
  ceQuiManque,
  lignesDeValidation,
  messageDeValidation,
  starterEnClair,
  VERBE,
} from "./validation.ts";

const AVEC = (dessus: Record<string, unknown>) => ({ ...ficheVide(), ...dessus });

Deno.test("le bloc se range dans la grammaire des actions", () => {
  //  `[[WM-ACTION:<verbe>]]` est le chemin par lequel un bouton demande
  //  déjà la clôture et les cinq verbes du combat. Un second format
  //  serait un second format à tenir.
  assertEquals(blocDeValidation(), "[[WM-ACTION:valider]]");
  //  ET SANS ARGUMENT : la grammaire n'accepte que [a-z0-9-] après le
  //  verbe, ce qui exclut un métier, un lieu accentué ou une adresse.
  //  C'est ce qui oblige tout le reste à vivre ailleurs.
  assertEquals(/^\[\[WM-ACTION:[a-z]+\]\]$/.test(blocDeValidation()), true);
  assertEquals(VERBE, "valider");
});

Deno.test("le récapitulatif reprend ce que la fiche dit", () => {
  const f = AVEC({
    nom: "Jake Dalziel",
    avatar: "Cillian Murphy",
    identite: {
      naissance: "12 mars 2004 (22 ans)",
      origine: "Port-Amarée, Rhode",
      statut: "Célibataire",
      metier: "Pêcheur",
    },
    joueur: { "j-groupe": "doux" },
  });
  const l = lignesDeValidation(f, { lieuDeVie: "Pyrite" });
  const par = Object.fromEntries(l.map((x) => [x.etiquette, x.valeur]));
  assertEquals(par["NOM"], "Jake Dalziel");
  assertEquals(par["GROUPE"], "doux");
  assertEquals(par["ÂGE"], "12 mars 2004 (22 ans)");
  assertEquals(par["ORIGINE"], "Port-Amarée, Rhode");
  assertEquals(par["STATUT"], "Célibataire");
  assertEquals(par["MÉTIER"], "Pêcheur");
  assertEquals(par["AVATAR"], "Cillian Murphy");
  //  LE LIEU DE VIE EST LA SEULE DONNÉE SANS SOURCE : la fiche demande
  //  la ville d'ORIGINE, jamais où le personnage habite aujourd'hui.
  assertEquals(par["LIEU DE VIE"], "Pyrite");
});

Deno.test("un champ vide se signale, il ne s'invente pas", () => {
  //  UN TIRET SE RELIT COMME UNE RÉPONSE, et finirait dans le
  //  répertoire. L'invite dit ce qu'elle est.
  const l = lignesDeValidation(ficheVide(), { lieuDeVie: "" });
  const manque = ceQuiManque(l);
  assertEquals(manque.includes("MÉTIER"), true, manque.join());
  assertEquals(manque.includes("LIEU DE VIE"), true, manque.join());
  assertEquals(l.every((x) => x.valeur !== "—"), true);
  assertEquals(l.find((x) => x.etiquette === "MÉTIER")?.valeur, "à compléter");
});

Deno.test("ce qui est rempli ne compte pas comme manquant", () => {
  const f = AVEC({ nom: "Erin", identite: { metier: "Infirmière" } });
  const manque = ceQuiManque(lignesDeValidation(f, { lieuDeVie: "Samaragd" }));
  assertEquals(manque.includes("NOM"), false, manque.join());
  assertEquals(manque.includes("MÉTIER"), false, manque.join());
  assertEquals(manque.includes("LIEU DE VIE"), false, manque.join());
});

Deno.test("le starter tient sur une ligne, avec ce qu'on en sait", () => {
  //  TROIS LIGNES DONT DEUX VIDES DIRAIENT TROIS OUBLIS au lieu d'un
  //  seul choix : espèce, surnom et talent ne se décident pas
  //  séparément.
  const complet = AVEC({
    starter: {
      especeId: 228,
      espece: "Malosse",
      surnom: "Suie",
      talent: "Flamme",
      rencontre: "",
    },
  });
  assertEquals(starterEnClair(complet), "Malosse, surnommé Suie, talent Flamme");

  const sansSurnom = AVEC({
    starter: { especeId: 228, espece: "Malosse", surnom: "", talent: "Flamme", rencontre: "" },
  });
  assertEquals(starterEnClair(sansSurnom), "Malosse, talent Flamme");

  const especeSeule = AVEC({
    starter: { especeId: 228, espece: "Malosse", surnom: "", talent: "", rencontre: "" },
  });
  assertEquals(starterEnClair(especeSeule), "Malosse");
});

Deno.test("un personnage sans starter le dit, et ne bloque pas", () => {
  //  ON PEUT ARRIVER SANS. Le recensement doit le signaler au staff,
  //  pas refuser de s'écrire.
  assertEquals(starterEnClair(ficheVide()), "");
  const l = lignesDeValidation(ficheVide(), { lieuDeVie: "Pyrite" });
  assertEquals(l.find((x) => x.etiquette === "PREMIER POKÉMON")?.aRemplir, true);
});

Deno.test("les blancs ne passent pas pour des réponses", () => {
  //  Un champ rempli d'espaces est un champ vide. Sans ça, «
  //  » arriverait dans le répertoire comme un métier.
  const f = AVEC({ identite: { metier: "   ", origine: "\n\t " } });
  const manque = ceQuiManque(lignesDeValidation(f, { lieuDeVie: "  " }));
  assertEquals(manque.includes("MÉTIER"), true, manque.join());
  assertEquals(manque.includes("ORIGINE"), true, manque.join());
  assertEquals(manque.includes("LIEU DE VIE"), true, manque.join());
});

Deno.test("le message porte le code des fiches et le bloc en clair", () => {
  const f = AVEC({ nom: "Jake Dalziel", joueur: { "j-groupe": "doux" } });
  const html = messageDeValidation(lignesDeValidation(f, { lieuDeVie: "Pyrite" }));
  assertEquals(html.startsWith('<div class="wmf wmf--validation">'), true, html);
  assertEquals(html.includes('<div class="wmf__titre">Présentation validée</div>'), true, html);
  assertEquals(
    html.includes('<div class="wmf__champ"><y>NOM :</y><span>Jake Dalziel</span>'),
    true,
    html,
  );
  //  LE BLOC EST EN TOUTES LETTRES, EN DERNIER : relisible dans dix
  //  ans, et c'est la règle tenue depuis `[cloture]`.
  assertEquals(html.includes("[[WM-ACTION:valider]]"), true, html);
  assertEquals(html.indexOf("[[WM-ACTION") > html.indexOf("NOM :"), true, html);
});

Deno.test("le mot du staff s'écrit avant le recensement, et seulement s'il y en a un", () => {
  const l = lignesDeValidation(AVEC({ nom: "Erin" }), { lieuDeVie: "Samaragd" });
  const sans = messageDeValidation(l);
  assertEquals(sans.includes("wmf__mot"), false, sans);
  const avec = messageDeValidation(l, "Bienvenue parmi nous !");
  assertEquals(avec.includes('<p class="wmf__mot">Bienvenue parmi nous !</p>'), true, avec);
  assertEquals(avec.indexOf("wmf__mot") < avec.indexOf("wmf__champ"), true, avec);
  //  UN MOT QUI N'EST QUE DES BLANCS N'EN EST PAS UN.
  assertEquals(messageDeValidation(l, "   ").includes("wmf__mot"), false);
});

Deno.test("un nom ne peut pas faire sortir du balisage", () => {
  //  Le nom vient de la fiche, donc d'une joueuse, et il part dans un
  //  message signé par le staff.
  const f = AVEC({ nom: '<img src=x onerror=alert(1)> & "ça"' });
  const html = messageDeValidation(lignesDeValidation(f, { lieuDeVie: "x" }));
  assertEquals(html.includes("<img"), false, html);
  assertEquals(
    html.includes("&lt;img src=x onerror=alert(1)&gt; &amp; &quot;ça&quot;"),
    true,
    html,
  );
});
