import { assertEquals } from "@std/assert";
import {
  appelDeValidation,
  aVenir,
  ceQuiAEteDonne,
  ceQuiManqueAValider,
  cheminDuSujet,
  codeDeMission,
  comptesNommes,
  datesEnClair,
  evenementsDepuis,
  grilleDuMois,
  groupeDe,
  insererAuCurseur,
  metierEtLieu,
  type Mission,
  missionsDepuis,
  refusDeValidation,
  SMILEYS,
  starterEcrit,
  titreDeMission,
  tourDeLaMission,
  valeursDuSignalement,
  VALIDATION_VIDE,
  validationDepuis,
} from "./coin-du-staff.ts";
import { ficheVide } from "./fiche.ts";

const VILLES = ["Port-Amarée", "Samaragd", "Pyrite"];

Deno.test("le signalement se relit par ses clés, et une invite n'est pas une réponse", () => {
  const corps = `<div class="postbody">
    LIEN DE LA PRÉSENTATION : <wmf-v-presentation><a href="https://x.forumactif.com/t1017-erin-kavanagh">lien</a></wmf-v-presentation><br>
    PRÉNOM : <wmf-v-prenom>Erin</wmf-v-prenom><br>
    NOM DE FAMILLE : <wmf-v-famille>Kavanagh</wmf-v-famille><br>
    RÉGION D'ORIGINE : <wmf-v-origine>réponse ici.</wmf-v-origine><br>
    MÉTIER : <wmf-v-metier>Chercheuse &amp; guide</wmf-v-metier><br>
    AUTRES COMPTES SUR LE FORUM : <wmf-v-comptes>Ozias, Zed</wmf-v-comptes></div>`;
  assertEquals(valeursDuSignalement(corps), {
    presentation: "/t1017-erin-kavanagh",
    prenom: "Erin",
    famille: "Kavanagh",
    metier: "Chercheuse & guide",
    comptes: "Ozias, Zed",
  });
});

Deno.test("les autres comptes se coupent, et « aucun » n'en est pas un", () => {
  assertEquals(comptesNommes("Ozias, Zed et Erin"), ["Ozias", "Zed", "Erin"]);
  assertEquals(comptesNommes("@Ozias / Zed"), ["Ozias", "Zed"]);
  assertEquals(comptesNommes("Aucun"), []);
  assertEquals(comptesNommes(""), []);
});

Deno.test("le groupe se reconnaît sous toutes ses formes", () => {
  assertEquals(groupeDe("Sérieux"), "serieux");
  assertEquals(groupeDe("les doux !"), "doux");
  assertEquals(groupeDe("je ne sais pas"), "");
});

Deno.test("le lieu du métier se coupe sur la ville", () => {
  assertEquals(metierEtLieu("Port-Amarée, la Brasserie", VILLES), {
    ville: "Port-Amarée",
    lieu: "la Brasserie",
  });
  assertEquals(metierEtLieu("port-amarée : le phare", VILLES), {
    ville: "Port-Amarée",
    lieu: "le phare",
  });
  assertEquals(metierEtLieu("Ailleurs, chez moi", VILLES), {
    ville: "Ailleurs",
    lieu: "chez moi",
  });
  assertEquals(metierEtLieu("le phare", VILLES), { ville: "", lieu: "le phare" });
});

Deno.test("LE SIGNALEMENT GAGNE QUAND IL RÉPOND, la fiche comble le reste", () => {
  const f = {
    ...ficheVide(),
    nom: "Erin Kavanagh",
    avatar: "https://exemple.fr/erin.png",
    identite: {
      ...ficheVide().identite,
      origine: "Née à Malié, elle a grandi…",
      "h-ville": "Port-Amarée",
      "h-type": "Appartement",
      "h-numero": "1007",
      "h-appart": "7",
    },
    joueur: { ...ficheVide().joueur, "j-avatar": "Lily Collins", "j-groupe": "doux" },
  };
  const v = validationDepuis(
    42,
    { origine: "Alola", outravaille: "Samaragd, le centre", comptes: "Ozias" },
    f,
    VILLES,
  );
  assertEquals(v.pseudo, "Erin Kavanagh");
  assertEquals(v.origine, "Alola");
  assertEquals(v.groupe, "doux");
  assertEquals([v.lieuDeVie, v.typeDeLogement, v.numeroDeLogement, v.appartement], [
    "Port-Amarée",
    "Appartement",
    "1007",
    "7",
  ]);
  assertEquals([v.villeDuMetier, v.lieuDuMetier], ["Samaragd", "le centre"]);
  assertEquals(v.faceclaim, "Lily Collins");
  assertEquals(v.comptes, ["Ozias"]);
});

Deno.test("on ne valide pas sans compte, pseudo ni groupe", () => {
  assertEquals(ceQuiManqueAValider(VALIDATION_VIDE), [
    "le numéro du compte",
    "le pseudo",
    "le groupe",
  ]);
  assertEquals(
    ceQuiManqueAValider({
      ...VALIDATION_VIDE,
      forumUserId: 4,
      pseudo: "Jake",
      groupe: "brave",
      starter: 25,
      niveau: "0",
    }),
    ["un niveau entre 1 et 100"],
  );
});

Deno.test("UN CHAMP VIDE N'EST PAS ENVOYÉ, et les choix du staff le sont", () => {
  const p = appelDeValidation(
    { ...VALIDATION_VIDE, forumUserId: 4, pseudo: " Jake ", groupe: "brave", starter: 25 },
    { courriel: "", autresComptes: [7], viventEnsemble: true, direLaJoueuse: false },
  );
  assertEquals(p, {
    forumUserId: 4,
    pseudo: "Jake",
    groupe: "brave",
    starter: 25,
    niveau: 5,
    autresComptes: [7],
    viventEnsemble: true,
    direLaJoueuse: false,
  });
  assertEquals(refusDeValidation("INCONNU_ICI"), "INCONNU_ICI");
});

const MISSION: Mission = {
  id: 14,
  pour: 7,
  pseudo: "Erin Kavanagh",
  pnj: "syrus",
  titre: "Le phare",
  texte: "Le phare ne s'allume plus.",
  zone: "Port-Amarée",
  objectif: "Trouver pourquoi",
  recompense: "500 ₽",
  sujet: "/t1234-mission-le-phare",
  etat: "postee",
};

Deno.test("le code de mission prend le gabarit des PNJ, sans la récompense", () => {
  const code = codeDeMission(MISSION, 14);
  assertEquals(code.startsWith('<div data-wm-pnj="syrus">'), true);
  assertEquals(code.includes('data-wm-mission="014"'), true);
  assertEquals(code.includes('data-wm-pour="Erin Kavanagh"'), true);
  assertEquals(code.includes("Objectif : Trouver pourquoi"), true);
  assertEquals(code.includes("500"), false);
  assertEquals(titreDeMission(MISSION), "[Mission] Le phare");
  assertEquals(
    codeDeMission({ ...MISSION, pnj: "", pseudo: 'A"B' }, 2).includes(
      'data-wm-pour="A&quot;B"',
    ),
    true,
  );
});

Deno.test("LE DERNIER MESSAGE DIT À QUI C'EST LE TOUR", () => {
  assertEquals(tourDeLaMission(MISSION, 7), "a-nous");
  assertEquals(tourDeLaMission(MISSION, 1), "a-elle");
  assertEquals(tourDeLaMission({ ...MISSION, etat: "finie" }, 7), "inconnu");
  assertEquals(tourDeLaMission(MISSION, null), "inconnu");
});

Deno.test("les missions de la base se relisent sans planter", () => {
  assertEquals(missionsDepuis(null), []);
  assertEquals(
    missionsDepuis({
      missions: [{ id: 1, pour: 7, titre: "x", etat: "bizarre", sujet: "x/t9-y" }],
    })
      .map((m) => [m.etat, m.sujet]),
    [["brouillon", "/t9-y"]],
  );
  assertEquals(cheminDuSujet("https://a.b/t12-truc?view=newest"), "/t12-truc");
});

Deno.test("le mois se range en semaines du lundi, avec ses évents", () => {
  const e = evenementsDepuis([
    { id: 1, titre: "Concours", du: "2027-01-12", au: "2027-01-14", sorte: "concours" },
    { id: 2, titre: "", du: "2027-01-20" },
    { id: 3, titre: "Mise à jour", du: "2027-01-20", sorte: "maj", visible: false },
  ]);
  assertEquals(e.map((x) => [x.id, x.au, x.visible]), [[1, "2027-01-14", true], [
    3,
    "2027-01-20",
    false,
  ]]);
  const g = grilleDuMois(2027, 0, e);
  //  LE 1ER JANVIER 2027 EST UN VENDREDI : la grille commence le lundi 28.
  assertEquals(g[0][0].iso, "2026-12-28");
  assertEquals(g[0][4].iso, "2027-01-01");
  assertEquals(g.length, 5);
  assertEquals(g.flat().filter((c) => c.evenements.some((x) => x.id === 1)).length, 3);
  assertEquals(datesEnClair(e[0]), "du 12 au 14 janvier");
  assertEquals(
    datesEnClair({ du: "2027-01-30", au: "2027-02-02" }),
    "du 30 janvier au 2 février",
  );
  assertEquals(datesEnClair(e[1]), "le 20 janvier");
  assertEquals(aVenir(e, "2027-01-15").map((x) => x.id), [3]);
});

Deno.test("LES HUIT RÉPONSES DU 28 DÉCEMBRE remplissent le formulaire", () => {
  const v = validationDepuis(
    42,
    {
      logement: "Loft",
      numero: "n° 1007",
      porte: "7",
      faceclaim: "Lily Collins",
      starter: "Évoli",
      surnom: "Pépite",
      joueuse: "Mysterylight",
      dire: "Non merci",
    },
    null,
    VILLES,
  );
  assertEquals(
    [v.typeDeLogement, v.numeroDeLogement, v.appartement, v.faceclaim],
    ["Loft", "1007", "7", "Lily Collins"],
  );
  assertEquals([v.especeDuStarter, v.surnom, v.pseudoDeLaJoueuse], [
    "Évoli",
    "Pépite",
    "Mysterylight",
  ]);
  assertEquals(v.direLaJoueuse, false);
  //  UNE INVITE N'EST PAS UNE RÉPONSE : « oui ou non » laissé tel quel
  //  ne coche rien contre la joueuse.
  const corps = "<wmf-v-dire>oui ou non</wmf-v-dire><wmf-v-porte>" +
    "si tu habites un immeuble ou un hôtel, sinon rien.</wmf-v-porte>";
  assertEquals(valeursDuSignalement(corps), {});
  assertEquals(
    validationDepuis(1, valeursDuSignalement(corps), null, VILLES).direLaJoueuse,
    true,
  );
});

Deno.test("UN STARTER ÉCRIT SANS NUMÉRO est lu dans la fiche, et ne se valide pas tel quel", () => {
  const corps = "<wmf-nom>Freddie</wmf-nom><wmf-s-espece>Goinfrex</wmf-s-espece>" +
    "<wmf-s-surnom>Miette</wmf-s-surnom><wmf-s-talent>Isograisse</wmf-s-talent>";
  const v = validationDepuis(
    9,
    { groupe: "doux", prenom: "Freddie" },
    null,
    VILLES,
    starterEcrit(corps),
  );
  assertEquals([v.starter, v.especeDuStarter, v.surnom, v.talentEcrit], [
    0,
    "Goinfrex",
    "Miette",
    "Isograisse",
  ]);
  assertEquals(ceQuiManqueAValider(v), ["un Pokémon de départ reconnu"]);
  assertEquals(ceQuiManqueAValider({ ...v, starter: 446, niveau: "5" }), []);
  //  SANS RIEN D'ÉCRIT, on peut valider : la personne arrive sans.
  assertEquals(ceQuiManqueAValider({ ...v, especeDuStarter: "" }), []);
});

Deno.test("on dit ce que la validation a vraiment donné", () => {
  assertEquals(ceQuiAEteDonne({ dote: true }).recu, true);
  assertEquals(ceQuiAEteDonne({ dote: false, dejaDote: true }).recu, true);
  const rien = ceQuiAEteDonne({ dote: false, dejaDote: false });
  assertEquals(rien.recu, false);
  assertEquals(rien.dit.includes("valide encore"), true);
});

Deno.test("UN SMILEY SE POSE AU CURSEUR, et remplace la sélection", () => {
  assertEquals(insererAuCurseur("Bienvenue !", 10, 10, "😊 "), {
    texte: "Bienvenue 😊 !",
    curseur: 13,
  });
  assertEquals(insererAuCurseur("Bienvenue XX", 10, 12, "🎉"), {
    texte: "Bienvenue 🎉",
    curseur: 12,
  });
  assertEquals(insererAuCurseur("", 5, 9, "✨"), { texte: "✨", curseur: 1 });
  assertEquals(SMILEYS.length, new Set(SMILEYS).size);
});
