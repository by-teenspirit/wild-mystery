// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fiche-de-liens.test.ts
//
//  **Ranger ses blocs doit marcher au PREMIER clic.** Sur une fiche
//  jamais rangée, les cinq blocs sont au rang zéro : échanger deux
//  zéros ne déplace rien, et l'écran aurait l'air cassé exactement au
//  moment où on l'essaie pour la première fois.
//
//  **Et ce que l'écran propose doit être ce que la base accepte.**
//  L'index unique de la 0110 refuse un second bloc « liens » ; si le
//  bouton le proposait quand même, le refus arriverait après le clic,
//  sans rien expliquer.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  adresseDActualisation,
  type Bloc,
  blocDepuis,
  blocsRanges,
  colonnesDuBloc,
  deplacer,
  envoiRecent,
  estSaFiche,
  estUnAutreSujet,
  etatsDuBloc,
  FORUM_DES_FICHES,
  GENRES,
  GENRES_UNIQUES,
  genresAAjouter,
  genresManquants,
  interrupteursDuMode,
  laListeMontre,
  modeDeLHistoire,
  quoiFaireDeSaFiche,
  remplacerLaFiche,
  TITRE_PAR_DEFAUT,
  veutLActualisation,
} from "./fiche-de-liens.ts";

function bloc(p: Partial<Bloc> & { id: string }): Bloc {
  return {
    genre: "texte",
    titre: "",
    texte: "",
    ordre: 0,
    affiche: true,
    reglages: {},
    ...p,
  };
}

Deno.test("SUR UNE FICHE JAMAIS RANGÉE, LE PREMIER CLIC RANGE", () => {
  //  Les cinq blocs sont au rang zéro — c'est le `default 0` de la
  //  base. Échanger deux zéros ne déplace rien ; renuméroter de zéro
  //  à n, si. Le premier clic range la liste, le suivant déplace.
  const blocs = [
    bloc({ id: "a", genre: "identite" }),
    bloc({ id: "b", genre: "histoire" }),
    bloc({ id: "c", genre: "liens" }),
  ];
  //  AU DÉPART, L'ORDRE EST CELUI DU GENRE — histoire, identite,
  //  liens —, parce que c'est ainsi que la fabrique les lit quand
  //  tous les rangs valent zéro. L'écran montre donc déjà ce que la
  //  fiche publierait.
  assertEquals(blocsRanges(blocs).map((b) => b.id), ["b", "a", "c"]);
  const apres = deplacer(blocs, "c", "haut");
  assertEquals(apres.map((b) => b.id), ["b", "c", "a"]);
  assertEquals(apres.map((b) => b.ordre), [0, 1, 2]);
});

Deno.test("MONTER LE PREMIER, OU DESCENDRE LE DERNIER, NE CASSE RIEN", () => {
  const blocs = [
    bloc({ id: "a", ordre: 0, genre: "identite" }),
    bloc({ id: "b", ordre: 1, genre: "liens" }),
  ];
  assertEquals(deplacer(blocs, "a", "haut").map((b) => b.id), ["a", "b"]);
  assertEquals(deplacer(blocs, "b", "bas").map((b) => b.id), ["a", "b"]);
  //  ET LES RANGS SONT QUAND MÊME REMIS À PLAT : un clic qui ne
  //  déplace rien ne doit pas laisser la liste dans un état où le
  //  suivant ne marchera pas non plus.
  assertEquals(deplacer(blocs, "a", "haut").map((b) => b.ordre), [0, 1]);
});

Deno.test("UN IDENTIFIANT INCONNU RANGE SANS RIEN DÉPLACER", () => {
  const blocs = [bloc({ id: "a", ordre: 7 }), bloc({ id: "b", ordre: 3, genre: "liens" })];
  const apres = deplacer(blocs, "zzz", "haut");
  assertEquals(apres.map((b) => b.id), ["b", "a"]);
  assertEquals(apres.map((b) => b.ordre), [0, 1]);
});

Deno.test("DEUX BLOCS AU MÊME RANG SE DÉPARTAGENT PAR LEUR GENRE", () => {
  //  La même règle que `fiche_en_bbcode` (0111) : `order by ordre,
  //  genre`. Sans elle, l'écran et la fiche publiée n'auraient pas le
  //  même ordre, et c'est la fiche qui a raison.
  const blocs = [
    bloc({ id: "r", ordre: 0, genre: "rp" }),
    bloc({ id: "i", ordre: 0, genre: "identite" }),
  ];
  assertEquals(blocsRanges(blocs).map((b) => b.id), ["i", "r"]);
});

Deno.test("CE QU'ON PEUT AJOUTER EST CE QUE LA BASE ACCEPTE", () => {
  assertEquals(genresAAjouter([]), [...GENRES]);
  const avecLiens = [bloc({ id: "a", genre: "liens" })];
  assertEquals(genresAAjouter(avecLiens).includes("liens"), false);
  //  TEXTE ET CHRONOLOGIE RESTENT PROPOSÉS, toujours : « on peut
  //  ajouter des blocs de textes ou des blocs de chronologie si on
  //  veut ».
  const plein = GENRES.map((g, i) => bloc({ id: `b${i}`, genre: g }));
  assertEquals(genresAAjouter(plein), ["chronologie", "texte"]);
});

Deno.test("LES UNIQUES SONT CEUX DE LA 0110, ET LE JOURNAL (0168)", () => {
  assertEquals([...GENRES_UNIQUES], ["identite", "histoire", "journal", "liens", "rp"]);
});

Deno.test("LES COLONNES SONT UNE, DEUX OU TROIS, QUOI QU'ON DEMANDE", () => {
  const avec = (colonnes: unknown) => colonnesDuBloc(bloc({ id: "a", reglages: { colonnes } }));
  assertEquals(avec(1), 1);
  assertEquals(avec(3), 3);
  //  LES MÊMES BORNES QUE LA 0111 : un `colonnes: 40` écrit à la main
  //  ferait une grille illisible dans le sujet de quelqu'un d'autre.
  assertEquals(avec(40), 3);
  assertEquals(avec(0), 1);
  assertEquals(avec(-5), 1);
  //  ET DEUX PAR DÉFAUT : une seule colonne fait une liste très
  //  longue, trois serrent les descriptions à rien sur un téléphone.
  assertEquals(avec(undefined), 2);
  assertEquals(avec("beaucoup"), 2);
});

Deno.test("LES ÉTATS DE RP SE NETTOIENT, ET ONT UN DÉFAUT", () => {
  const avec = (etats: unknown) => etatsDuBloc(bloc({ id: "a", reglages: { etats } }));
  assertEquals(avec(["cloture"]), ["cloture"]);
  assertEquals(avec(undefined), ["prevu", "en-cours"]);
  //  UN ÉTAT INVENTÉ NE PASSE PAS : la fiche demanderait à la base un
  //  état qui n'existe pas, et rendrait une liste vide sans le dire.
  assertEquals(avec(["cloture", "transmute", 7]), ["cloture"]);
  //  UNE LISTE VIDE RESTE VIDE : « je ne montre aucun RP » est un
  //  choix, et le remplacer par le défaut le défait.
  assertEquals(avec([]), []);
});

Deno.test("UNE LIGNE ABÎMÉE NE DEVIENT PAS UN BLOC", () => {
  assertEquals(blocDepuis(null), null);
  assertEquals(blocDepuis({ id: "a" }), null, "sans genre");
  assertEquals(blocDepuis({ id: "a", genre: "transmute" }), null, "genre inconnu");
  assertEquals(blocDepuis({ genre: "liens" }), null, "sans identifiant");
});

Deno.test("UN BLOC SE RELIT, ET IL EST AFFICHÉ SAUF SI LA LIGNE DIT NON", () => {
  const lu = blocDepuis({ id: "a", genre: "liens", reglages: { colonnes: 3 } });
  assertEquals(lu?.affiche, true, "le default true de la base");
  assertEquals(lu?.titre, "");
  assertEquals(colonnesDuBloc(lu as Bloc), 3);
  assertEquals(blocDepuis({ id: "a", genre: "liens", affiche: false })?.affiche, false);
});

Deno.test("CHAQUE GENRE A UN TITRE PAR DÉFAUT, ET LA FICHE LES MÊMES", () => {
  //  Les mêmes mots que `fiche_titre_du_bloc` (0111) : deux
  //  vocabulaires pour une même chose, et la personne croit que ce
  //  sont deux choses.
  for (const g of GENRES) assertEquals(TITRE_PAR_DEFAUT[g] !== "", true, g);
  assertEquals(TITRE_PAR_DEFAUT.liens, "Mes liens");
  assertEquals(TITRE_PAR_DEFAUT.chronologie, "Quelques dates");
  assertEquals(TITRE_PAR_DEFAUT.rp, "Mes RP");
});

Deno.test("LE FORUM DE PUBLICATION EST CELUI QU'ELLE A DONNÉ", () => {
  //  « Qu'on poste ici : /f78-repertoires-liens-rp » — 3 décembre.
  //  f46 venait d'un relevé de l'index, jamais confirmé.
  assertEquals(FORUM_DES_FICHES, 78);
});

// ── la fiche publiée, retrouvée et actualisée ─────────────────────────

const SA_FICHE = {
  sujetId: 1039,
  messageId: 15876,
  auteurId: 4,
  ariane: ["/c1-premiers-pas", "/f78-repertoires-liens-rp"],
  estUneFiche: true,
};

Deno.test("ACTUALISER ROUVRE SON MESSAGE AVEC LE DRAPEAU, et seul ce drapeau demande la fiche", () => {
  assertEquals(adresseDActualisation(15876), "/post?p=15876&mode=editpost&wm=fiche");
  assertEquals(veutLActualisation("?p=15876&mode=editpost&wm=fiche"), 15876);
  assertEquals(veutLActualisation("?p=15876&mode=editpost"), null);
  assertEquals(veutLActualisation("?f=78&mode=newtopic&wm=fiche"), null);
  assertEquals(veutLActualisation("?p=abc&mode=editpost&wm=fiche"), null);
});

Deno.test("SEUL L'AUTEUR RETROUVE SA FICHE, et seulement dans le forum des fiches", () => {
  assertEquals(estSaFiche(4, SA_FICHE), true);
  assertEquals(estSaFiche(5, SA_FICHE), false);
  assertEquals(estSaFiche(null, SA_FICHE), false);
  assertEquals(estSaFiche(-1, { ...SA_FICHE, auteurId: -1 }), false);
  assertEquals(estSaFiche(4, { ...SA_FICHE, estUneFiche: false }), false);
  assertEquals(estSaFiche(4, { ...SA_FICHE, ariane: ["/f7-presentations"] }), false);
  //  « /f780- » n'est pas f78.
  assertEquals(estSaFiche(4, { ...SA_FICHE, ariane: ["/f780-autre"] }), false);
});

Deno.test("LE NUMÉRO D'UNE FICHE SUPPRIMÉE, REDONNÉ À UN RP, N'EST PLUS LA FICHE", () => {
  assertEquals(estUnAutreSujet(4, SA_FICHE), false);
  const rp = {
    ...SA_FICHE,
    estUneFiche: false,
    ariane: ["/f96-zones", "/f100-fleuve-paisible"],
  };
  assertEquals(estUnAutreSujet(4, rp), true);
  //  La fiche de quelqu'un d'autre n'est pas la sienne.
  assertEquals(estUnAutreSujet(5, SA_FICHE), true);
  //  Abîmée mais dans son forum, ou déplacée mais entière : c'est elle.
  assertEquals(estUnAutreSujet(4, { ...SA_FICHE, estUneFiche: false }), false);
  assertEquals(estUnAutreSujet(4, { ...SA_FICHE, ariane: [] }), false);
  //  Une page illisible ne prouve rien.
  assertEquals(estUnAutreSujet(4, { ...rp, messageId: null }), false);
  assertEquals(estUnAutreSujet(4, { ...rp, auteurId: null }), false);
});

Deno.test("LA LISTE DU FORUM MONTRE UN SUJET PAR SON NUMÉRO ENTIER", () => {
  assertEquals(laListeMontre('<a href="/t1060-xaden">', 1060), true);
  assertEquals(laListeMontre('<a href="/t10600-autre">', 1060), false);
});

Deno.test("UN MESSAGE INCONNU SE RETROUVE, UN ENVOI SE PUBLIE, UN MESSAGE CONNU NE FAIT RIEN", () => {
  assertEquals(quoiFaireDeSaFiche(null, SA_FICHE, false), "retrouvee");
  assertEquals(
    quoiFaireDeSaFiche({ sujetId: null, messageId: null, aChange: false }, SA_FICHE, false),
    "retrouvee",
  );
  assertEquals(
    quoiFaireDeSaFiche({ sujetId: 1039, messageId: 15876, aChange: true }, SA_FICHE, false),
    "rien",
  );
  assertEquals(
    quoiFaireDeSaFiche({ sujetId: 1039, messageId: 15876, aChange: true }, SA_FICHE, true),
    "publiee",
  );
});

Deno.test("UN ENVOI NE SE RETIENT QUE VINGT MINUTES", () => {
  const t = 1_000_000_000_000;
  assertEquals(envoiRecent(String(t), t + 60_000), true);
  assertEquals(envoiRecent(String(t), t + 21 * 60_000), false);
  assertEquals(envoiRecent(null, t), false);
  assertEquals(envoiRecent("n'importe quoi", t), false);
  assertEquals(envoiRecent(String(t + 5000), t), false);
});

Deno.test("ACTUALISER REMPLACE LA FICHE, ET ELLE SEULE", () => {
  const ancienne =
    '<div class="wm-fdl"><div class="wm-fdl__tete"><div>a</div></div><div>b</div></div>';
  const neuve = '<div class="wm-fdl"><div>neuve</div></div>';
  assertEquals(remplacerLaFiche(ancienne, neuve), neuve);
  assertEquals(
    remplacerLaFiche(`Un mot avant.\n${ancienne}\n[i]et un après[/i]`, neuve),
    `Un mot avant.\n${neuve}\n[i]et un après[/i]`,
  );
  //  SANS FICHE, OU FICHE COUPÉE : on ne remplace rien.
  assertEquals(remplacerLaFiche("Un message ordinaire.", neuve), null);
  assertEquals(remplacerLaFiche('<div class="wm-fdl"><div>pas fermée', neuve), null);
});

Deno.test("LA FICHE SE RETROUVE QUAND SA RACINE PORTE PLUSIEURS CLASSES (0158 et après)", () => {
  //  « le code qui est livré quand je souhaite publier à nouveau ne
  //  correspond pas » — 27 décembre. Toute fiche publiée depuis la 0158
  //  commence ainsi ; l'ancienne recherche ne la trouvait jamais.
  const ancienne = '<div class="wm-fdl wm-fdl--identite-onglets wm-fdl--lac">' +
    '<div class="wm-fdl__qui"><div class="wm-fdl__nom">Jake</div></div>' +
    '<div class="wm-fdl__partie">vieux</div></div>';
  const neuve = '<div class="wm-fdl wm-fdl--suite wm-fdl--mousse"><div>neuve</div></div>';
  assertEquals(remplacerLaFiche(ancienne, neuve), neuve);
  assertEquals(
    remplacerLaFiche(`Avant.\n${ancienne}\nAprès.`, neuve),
    `Avant.\n${neuve}\nAprès.`,
  );
  //  L'ÉDITEUR PEUT RÉÉCRIRE LA BALISE : autre ordre, autres guillemets.
  assertEquals(
    remplacerLaFiche(`<div id="x" class='wm-fdl wm-fdl--lac'><div>a</div></div>`, neuve),
    neuve,
  );
  assertEquals(remplacerLaFiche(`<div class=wm-fdl><div>a</div></div>`, neuve), neuve);
  //  UN MORCEAU DE FICHE N'EST PAS UNE FICHE.
  assertEquals(remplacerLaFiche('<div class="wm-fdl__nom">Jake</div>', neuve), null);
  assertEquals(remplacerLaFiche('<div class="wm-fdl--lac">x</div>', neuve), null);
});

Deno.test("LE MODE DE L'HISTOIRE SE LIT SUR LES INTERRUPTEURS", () => {
  //  « on peut afficher une histoire en bloc, une chronologie ou les
  //  deux » — 25 décembre (0167).
  const h = (affiche: boolean) => bloc({ id: "h", genre: "histoire", affiche });
  const c = (id: string, affiche: boolean) => bloc({ id, genre: "chronologie", affiche });
  assertEquals(modeDeLHistoire([h(true), c("c", true)]), "deux");
  assertEquals(modeDeLHistoire([h(true), c("c", false)]), "texte");
  assertEquals(modeDeLHistoire([h(false), c("c", false), c("d", true)]), "chronologie");
  assertEquals(modeDeLHistoire([h(false)]), "rien");
  assertEquals(interrupteursDuMode("texte"), { histoire: true, chronologie: false });
  assertEquals(interrupteursDuMode("chronologie"), { histoire: false, chronologie: true });
  assertEquals(interrupteursDuMode("deux"), { histoire: true, chronologie: true });
  assertEquals(interrupteursDuMode("rien"), { histoire: false, chronologie: false });
});

Deno.test("CHAQUE PARTIE A SON BLOC, ET CEUX QUI MANQUENT SE NOMMENT", () => {
  assertEquals(
    genresManquants([bloc({ id: "a", genre: "liens" }), bloc({ id: "b", genre: "texte" })]),
    ["identite", "histoire", "chronologie", "journal", "rp"],
  );
});
