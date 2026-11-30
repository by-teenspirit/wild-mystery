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
  const l = lignesDeValidation(f);
  const par = Object.fromEntries(l.map((x) => [x.etiquette, x.valeur]));
  assertEquals(par["NOM"], "Jake Dalziel");
  assertEquals(par["GROUPE"], "doux");
  assertEquals(par["ÂGE"], "12 mars 2004 (22 ans)");
  assertEquals(par["ORIGINE"], "Port-Amarée, Rhode");
  assertEquals(par["STATUT"], "Célibataire");
  assertEquals(par["MÉTIER"], "Pêcheur");
  assertEquals(par["AVATAR"], "Cillian Murphy");
  //  PAS DE LIEU DE VIE ICI : le 30 novembre, il est resté dans le
  //  signalement, où le JOUEUR le remplit. Le demander deux fois
  //  ferait recopier au staff une réponse qu'il a sous les yeux.
  assertEquals(par["LIEU DE VIE"], undefined);
});

Deno.test("un champ vide se signale, il ne s'invente pas", () => {
  //  UN TIRET SE RELIT COMME UNE RÉPONSE, et finirait dans le
  //  répertoire. L'invite dit ce qu'elle est.
  const l = lignesDeValidation(ficheVide());
  const manque = ceQuiManque(l);
  assertEquals(manque.includes("MÉTIER"), true, manque.join());
  assertEquals(l.every((x) => x.valeur !== "—"), true);
  assertEquals(l.find((x) => x.etiquette === "MÉTIER")?.valeur, "à compléter");
});

Deno.test("ce qui est rempli ne compte pas comme manquant", () => {
  const f = AVEC({ nom: "Erin", identite: { metier: "Infirmière" } });
  const manque = ceQuiManque(lignesDeValidation(f));
  assertEquals(manque.includes("NOM"), false, manque.join());
  assertEquals(manque.includes("MÉTIER"), false, manque.join());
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
  const l = lignesDeValidation(ficheVide());
  assertEquals(l.find((x) => x.etiquette === "PREMIER POKÉMON")?.aRemplir, true);
});

Deno.test("les blancs ne passent pas pour des réponses", () => {
  //  Un champ rempli d'espaces est un champ vide. Sans ça, «
  //  » arriverait dans le répertoire comme un métier.
  const f = AVEC({ identite: { metier: "   ", origine: "\n\t " } });
  const manque = ceQuiManque(lignesDeValidation(f));
  assertEquals(manque.includes("MÉTIER"), true, manque.join());
  assertEquals(manque.includes("ORIGINE"), true, manque.join());
});

Deno.test("le message ne porte que le mot et le bloc", () => {
  //  LE RÉCAPITULATIF A ÉTÉ RETIRÉ LE 30 NOVEMBRE : il ne servait à
  //  aucune machine, et le staff ne recape pas. Ce test garde le
  //  message COURT — c'est ce qui se perd le plus vite.
  assertEquals(messageDeValidation(), "[[WM-ACTION:valider]]");
  assertEquals(messageDeValidation().includes("NOM"), false);
});

Deno.test("le mot du staff passe avant le bloc, et seulement s'il y en a un", () => {
  const avec = messageDeValidation("Bienvenue parmi nous !");
  assertEquals(avec.startsWith("Bienvenue parmi nous !"), true, avec);
  assertEquals(avec.endsWith("[[WM-ACTION:valider]]"), true, avec);
  //  UN MOT QUI N'EST QUE DES BLANCS N'EN EST PAS UN.
  assertEquals(messageDeValidation("   "), "[[WM-ACTION:valider]]");
});
