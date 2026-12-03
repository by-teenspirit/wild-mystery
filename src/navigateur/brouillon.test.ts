import { assert, assertEquals } from "@std/assert";
import {
  adresseDeDepart,
  adresseDuFormulaire,
  ATTENTE_MAX_MIN,
  avantLeDepartEnSecondes,
  commencerUneSession,
  compterLesMots,
  demarrer,
  destinationsDepuis,
  direLaDestination,
  direLeTemps,
  direLObjectif,
  DUREE_MAX,
  ecrirePassation,
  etatDeLaSession,
  familleOuVaLeTexte,
  famillesDe,
  jusquALHeureRonde,
  lirePassation,
  lireUnObjectif,
  motsDeLaSession,
  OPTIONS_DU_CARNET,
  OUTILS,
  partDeLObjectif,
  passationPourIci,
  poserLOutil,
  programmerUneSession,
  restantEnSecondes,
  retirerLesCitations,
  sessionFinie,
} from "./brouillon.ts";

const MAINTENANT = 1_762_000_000_000;
const gras = OUTILS[0];
const citation = OUTILS[4];

// ── LE COMPTEUR ────────────────────────────────────────────────────

Deno.test("les mots se comptent sans les balises", () => {
  assertEquals(compterLesMots("[b]Trois petits mots[/b]"), 3);
  assertEquals(compterLesMots("[color=#ff0000]rouge[/color]"), 1);
  assertEquals(compterLesMots(""), 0);
  assertEquals(compterLesMots("   \n\t  "), 0);
});

Deno.test("UNE CITATION NE COMPTE PAS : citer n'est pas écrire", () => {
  //  C'est le point entier de la fonction. Répondre en citant trois
  //  paragraphes de quelqu'un d'autre n'est pas écrire trois
  //  paragraphes, et un compteur qui dit le contraire est un compteur
  //  qu'on apprend à tromper.
  assertEquals(
    compterLesMots("[quote]un très long passage de quelqu'un d'autre[/quote]deux mots"),
    2,
  );
  assertEquals(
    compterLesMots('[quote="Plume"]ce qu\'elle a dit[/quote]ma réponse tient ici'),
    4,
  );
});

Deno.test("et une citation DANS une citation part avec", () => {
  //  Une regex ne sait pas compter les imbrications : il faut plusieurs
  //  passes, du plus profond vers le plus large.
  const texte = "[quote]elle dit [quote]il avait dit ceci[/quote] et voilà[/quote]seul";
  assertEquals(retirerLesCitations(texte).trim(), "seul");
  assertEquals(compterLesMots(texte), 1);
});

Deno.test("une balise de citation jamais fermée ne mange pas tout le message", () => {
  //  Le cas de quelqu'un qui efface un `[/quote]` par accident. Mieux
  //  vaut compter trop que rendre zéro et laisser croire à une panne.
  assertEquals(compterLesMots("[quote]resté ouvert et puis le texte"), 6);
});

Deno.test("les entités HTML ne deviennent pas des mots", () => {
  assertEquals(compterLesMots("deux&nbsp;mots"), 2);
  assertEquals(compterLesMots("un &#039; apostrophe"), 2);
});

// ── LA BARRE D'OUTILS ──────────────────────────────────────────────

Deno.test("les outils sont sept, et ils écrivent du BBCode", () => {
  //  « Sept boutons, pas trente : l'éditeur complet reste celui du
  //  forum. » Et du BBCode, parce que c'est ce que le formulaire attend.
  assertEquals(OUTILS.length, 7);
  for (const o of OUTILS) {
    assertEquals(o.ouvre.startsWith("["), true);
    assertEquals(o.ferme.startsWith("[/"), true);
    assertEquals(o.ouvre.includes("<"), false);
  }
});

Deno.test("un outil entoure la sélection ET LA GARDE CHOISIE", () => {
  //  Sans ça, cliquer gras puis italique demande de re-sélectionner —
  //  et on finit par écrire ses balises à la main.
  const r = poserLOutil("le mot juste", gras, 3, 6);
  assertEquals(r.texte, "le [b]mot[/b] juste");
  assertEquals(r.texte.slice(r.de, r.a), "mot");
});

Deno.test("sans sélection, le curseur se place ENTRE les deux balises", () => {
  const r = poserLOutil("avant après", gras, 5, 5);
  assertEquals(r.texte, "avant[b][/b] après");
  assertEquals(r.de, r.a);
  assertEquals(r.texte.slice(0, r.de), "avant[b]");
});

Deno.test("des bornes absurdes ne détruisent pas le texte", () => {
  //  Un champ qui vient de perdre le focus rend parfois des bornes
  //  d'avant la dernière frappe.
  const r = poserLOutil("court", citation, 99, -4);
  assertEquals(r.texte, "court[quote][/quote]");
  const inverse = poserLOutil("abcdef", gras, 4, 2);
  assertEquals(inverse.texte, "abcd[b][/b]ef");
});

// ── « ENVOYER DANS LE SUJET » ──────────────────────────────────────

Deno.test("l'adresse est celle du formulaire natif, et LE CORPS N'Y EST PAS", () => {
  //  Un message de RP dépasse de loin ce qu'une URL supporte, et il
  //  finirait dans les journaux du serveur.
  assertEquals(adresseDuFormulaire(1002), "/post?t=1002&mode=reply");
  assertEquals(adresseDuFormulaire(null), "/post?mode=newtopic&f=45");
  assertEquals(adresseDuFormulaire(0), null);
  assertEquals(adresseDuFormulaire(-3), null);
  assertEquals(adresseDuFormulaire(1.5), null);
});

// ── LES SESSIONS ───────────────────────────────────────────────────

Deno.test("une session garde son HEURE DE FIN, pas un compte à rebours", () => {
  //  Un `setInterval` qui décrémente s'égare dès que l'onglet passe en
  //  arrière-plan : les navigateurs ralentissent ces minuteries. Ici
  //  l'affichage se recalcule juste même après dix minutes ailleurs.
  const s = commencerUneSession(25, 0, MAINTENANT);
  assertEquals(s?.finLe, MAINTENANT + 25 * 60_000);
  assertEquals(restantEnSecondes(s!, MAINTENANT + 10 * 60_000), 15 * 60);
  assertEquals(restantEnSecondes(s!, MAINTENANT + 999 * 60_000), 0);
  assertEquals(sessionFinie(s!, MAINTENANT + 24 * 60_000), false);
  assertEquals(sessionFinie(s!, MAINTENANT + 25 * 60_000), true);
});

Deno.test("UNE DURÉE ABSURDE EST REFUSÉE, parce que la saisie est libre", () => {
  //  Une session de soixante-neuf jours n'est pas une session : c'est un
  //  minuteur qu'on ne peut plus arrêter qu'en vidant son navigateur.
  assertEquals(commencerUneSession(0, 0, MAINTENANT), null);
  assertEquals(commencerUneSession(-10, 0, MAINTENANT), null);
  assertEquals(commencerUneSession(99_999, 0, MAINTENANT), null);
  assertEquals(commencerUneSession(Number.NaN, 0, MAINTENANT), null);
  assertEquals(commencerUneSession(DUREE_MAX, 0, MAINTENANT)?.finLe !== undefined, true);
});

Deno.test("le bilan compte les mots DE LA SESSION, pas le total du message", () => {
  const s = commencerUneSession(25, 300, MAINTENANT)!;
  assertEquals(motsDeLaSession(s, 480), 180);
});

Deno.test("et retravailler son texte n'affiche jamais un compte négatif", () => {
  //  Effacer un paragraphe pour le réécrire est du travail, pas une
  //  régression à annoncer en rouge.
  const s = commencerUneSession(25, 300, MAINTENANT)!;
  assertEquals(motsDeLaSession(s, 220), 0);
});

Deno.test("le temps se lit comme une durée, pas comme une horloge", () => {
  assertEquals(direLeTemps(1500), "25:00");
  assertEquals(direLeTemps(59), "0:59");
  assertEquals(direLeTemps(3900), "1:05:00");
  assertEquals(direLeTemps(0), "0:00");
  assertEquals(direLeTemps(-5), "0:00");
});

// ── la session programmée, 1er décembre ─────────────────────────────
//
//  « Ce serait bien de pouvoir programmer une session dans X min par
//  exemple. Ou à la prochaine heure ronde, et avoir une petite notif
//  quand ça se lance […] pareil quand la session est finie. »
//
//  CE QUI SE TESTE ICI EST L'ARITHMÉTIQUE, et elle a deux pièges : un
//  départ différé ne doit pas compter les mots écrits en attendant, et
//  « la prochaine heure ronde » ne doit jamais rendre zéro.

Deno.test("UNE SESSION PROGRAMMÉE NE COMPTE PAS LES MOTS DE L'ATTENTE", () => {
  const t = Date.UTC(2026, 11, 1, 14, 0, 0);
  const s = programmerUneSession(25, 10, 300, t);
  assert(s !== null);
  assertEquals(s.debutLe, t + 10 * 60_000);
  assertEquals(s.finLe, t + 35 * 60_000);
  //  NUL, ET PAS 300 : le compteur se relève au départ.
  assertEquals(s.motsAuDebut, null);
  //  Donc le bilan affiché pendant l'attente est zéro, quoi qu'on
  //  tape — et pas « 420 mots écrits » pour un texte d'avant.
  assertEquals(motsDeLaSession(s, 420), 0);

  const partie = demarrer(s, 420);
  assertEquals(partie.motsAuDebut, 420);
  assertEquals(motsDeLaSession(partie, 500), 80);
});

Deno.test("LES TROIS ÉTATS SE SUIVENT DANS L'ORDRE", () => {
  const t = Date.UTC(2026, 11, 1, 14, 0, 0);
  const s = programmerUneSession(25, 10, 0, t);
  assert(s !== null);
  assertEquals(etatDeLaSession(s, t), "attente");
  assertEquals(avantLeDepartEnSecondes(s, t), 600);
  assertEquals(etatDeLaSession(s, t + 10 * 60_000), "en-cours");
  assertEquals(avantLeDepartEnSecondes(s, t + 10 * 60_000), 0);
  assertEquals(etatDeLaSession(s, t + 34 * 60_000), "en-cours");
  assertEquals(etatDeLaSession(s, t + 35 * 60_000), "finie");
});

Deno.test("UNE SESSION LANCÉE TOUT DE SUITE EST EN COURS, PAS EN ATTENTE", () => {
  const t = Date.UTC(2026, 11, 1, 14, 0, 0);
  const s = commencerUneSession(25, 120, t);
  assert(s !== null);
  assertEquals(s.debutLe, t);
  assertEquals(s.motsAuDebut, 120);
  assertEquals(etatDeLaSession(s, t), "en-cours");
});

Deno.test("UNE ATTENTE ABSURDE SE REFUSE, COMME UNE DURÉE ABSURDE", () => {
  const t = Date.UTC(2026, 11, 1, 14, 0, 0);
  assertEquals(programmerUneSession(25, -1, 0, t), null);
  assertEquals(programmerUneSession(25, ATTENTE_MAX_MIN + 1, 0, t), null);
  assertEquals(programmerUneSession(0, 10, 0, t), null);
  assertEquals(programmerUneSession(Number.NaN, 10, 0, t), null);
  //  LA BORNE EXACTE PASSE : douze heures est le dernier délai tenable.
  assert(programmerUneSession(25, ATTENTE_MAX_MIN, 0, t) !== null);
});

Deno.test("« LA PROCHAINE HEURE RONDE » NE REND JAMAIS ZÉRO", () => {
  //  Les minutes sont celles de l'HEURE LOCALE : `Date.getMinutes()`
  //  et pas `getUTCMinutes()`. Un fuseau à l'heure pile (le nôtre) et
  //  un fuseau à la demie (Katmandou) ne voient pas la même « heure
  //  ronde », et c'est la sienne qui compte.
  const a = new Date(2026, 11, 1, 14, 37, 0).getTime();
  assertEquals(jusquALHeureRonde(a), 23);
  const b = new Date(2026, 11, 1, 14, 59, 30).getTime();
  assertEquals(jusquALHeureRonde(b), 1);
  //  PILE À L'HEURE : la prochaine est dans soixante minutes, pas
  //  maintenant. Un départ « dans 0 minute » annoncé comme programmé
  //  partirait avant qu'on ait lâché la souris.
  const c = new Date(2026, 11, 1, 14, 0, 0).getTime();
  assertEquals(jusquALHeureRonde(c), 60);
  //  ET PAR DEMI-HEURES, pour qui ne veut pas attendre jusqu'à l'heure.
  assertEquals(jusquALHeureRonde(a, 30), 23);
  const d = new Date(2026, 11, 1, 14, 12, 0).getTime();
  assertEquals(jusquALHeureRonde(d, 30), 18);
});

// ── les objectifs de mots, 1er décembre ─────────────────────────────

Deno.test("UNE JAUGE SE BORNE EN HAUT, ET LE CHIFFRE DIT LE DÉPASSEMENT", () => {
  assertEquals(partDeLObjectif(0, 1000), 0);
  assertEquals(partDeLObjectif(500, 1000), 0.5);
  //  BORNÉE : une barre qui dépasse son cadre ne dit rien de plus.
  assertEquals(partDeLObjectif(3000, 1000), 1);
  //  SANS CIBLE, PAS DE JAUGE — et surtout pas une division par zéro.
  assertEquals(partDeLObjectif(500, 0), 0);
  assertEquals(partDeLObjectif(500, Number.NaN), 0);
});

Deno.test("SANS OBJECTIF, LA PHRASE DIT QUAND MÊME CE QUI EST ÉCRIT", () => {
  //  C'est la statistique demandée, et elle vaut sans cible.
  assertEquals(direLObjectif(0, null), "0 mot");
  assertEquals(direLObjectif(1, null), "1 mot");
  assertEquals(direLObjectif(1770, null), "1770 mots");
  assertEquals(direLObjectif(400, 1000), "400 / 1000 mots");
  //  ATTEINT, ON LE DIT : une barre pleine sans un mot se remarque
  //  moins qu'on ne croit.
  assertEquals(direLObjectif(1000, 1000), "1000 mots — objectif atteint (1000)");
  assertEquals(direLObjectif(1200, 1000), "1200 mots — objectif atteint (1000)");
});

Deno.test("ZÉRO EFFACE L'OBJECTIF, ET L'ABSURDE SE REFUSE", () => {
  assertEquals(lireUnObjectif("1000"), 1000);
  assertEquals(lireUnObjectif(" 1 000 "), 1000);
  //  ZÉRO ET LE NÉGATIF VEULENT DIRE « je n'en veux plus ».
  assertEquals(lireUnObjectif("0"), 0);
  assertEquals(lireUnObjectif("-5"), 0);
  //  CE QUI N'EST PAS UN NOMBRE, ET CE QUI N'EST PAS UN OBJECTIF.
  assertEquals(lireUnObjectif("beaucoup"), null);
  assertEquals(lireUnObjectif("99999999"), null);
});

// ── où ça part, 1er décembre ────────────────────────────────────────

const CARTE_DE_TEST = {
  lieux: [
    { forumId: 103, nom: "Monts Enneigés", type: "zone" },
    { forumId: 36, nom: "Steppes Arides", type: "zone" },
    { forumId: 50, nom: "Bourg-Palette", type: "ville" },
    { forumId: 60, nom: "Arène du Nord", type: "ligue" },
    //  CE QUI MANQUE EST ÉCARTÉ, et la liste reste utilisable.
    { forumId: 61, type: "zone" },
    { nom: "Sans numéro", type: "zone" },
    { forumId: 62, nom: "Famille inconnue", type: "nuage" },
  ],
  hors_carte: [
    { forumId: 71, nom: "Le reste du monde", type: "monde" },
    { forumId: 1, nom: "Messenger", type: "sms" },
  ],
  mots: {
    zone: "zone sauvage",
    ville: "ville",
    ligue: "ligue",
    monde: "reste du monde",
    sms: "sms",
  },
};

Deno.test("LES DESTINATIONS VIENNENT DES DEUX FICHIERS, RANGÉES PAR FAMILLE", () => {
  const liste = destinationsDepuis(CARTE_DE_TEST, CARTE_DE_TEST);
  assertEquals(liste.map((d) => d.nom), [
    //  LES ZONES D'ABORD, ET PAR ORDRE ALPHABÉTIQUE FRANÇAIS.
    "Monts Enneigés",
    "Steppes Arides",
    "Bourg-Palette",
    "Arène du Nord",
    "Le reste du monde",
    "Messenger",
  ]);
  assertEquals(famillesDe(liste), [
    "zone sauvage",
    "ville",
    "ligue",
    "reste du monde",
    "sms",
  ]);
  //  LE NUMÉRO SUIT LE NOM : c'est lui qui part dans l'adresse.
  assertEquals(liste[0].forumId, 103);
});

Deno.test("UN LIEU INCOMPLET N'EST PAS PROPOSÉ, ET NE CASSE RIEN", () => {
  const liste = destinationsDepuis(CARTE_DE_TEST, CARTE_DE_TEST);
  //  Sept lieux écrits, quatre reconnus : sans numéro, sans nom, et
  //  famille sans mot sont écartés en silence.
  assertEquals(liste.filter((d) => d.famille === "zone sauvage").length, 2);
  assertEquals(liste.some((d) => d.forumId === 62), false);
  //  ET RIEN DU TOUT RESTE UNE LISTE VIDE, pas une exception.
  assertEquals(destinationsDepuis(null, null), []);
  assertEquals(destinationsDepuis({}, { mots: {} }), []);
});

Deno.test("LE FORUM CHOISI PART DANS L'ADRESSE, ET SON ABSENCE GARDE LE DÉPART", () => {
  assertEquals(adresseDuFormulaire(null, 103), "/post?mode=newtopic&f=103");
  //  SANS CHOIX, LE COMPORTEMENT D'AVANT : le formulaire s'ouvre sur le
  //  forum de départ, et le joueur déplace le menu lui-même.
  assertEquals(adresseDuFormulaire(null, null), "/post?mode=newtopic&f=45");
  assertEquals(adresseDuFormulaire(null), "/post?mode=newtopic&f=45");
  assertEquals(adresseDuFormulaire(null, 0), "/post?mode=newtopic&f=45");
  assertEquals(adresseDuFormulaire(null, -2), "/post?mode=newtopic&f=45");
  //  UNE RÉPONSE IGNORE LE FORUM : le sujet sait déjà où il est.
  assertEquals(adresseDuFormulaire(1002, 103), "/post?t=1002&mode=reply");
});

Deno.test("L'ÉCRAN DIT OÙ ÇA PART, EN MOTS", () => {
  const liste = destinationsDepuis(CARTE_DE_TEST, CARTE_DE_TEST);
  assertEquals(
    direLaDestination(null, 103, liste),
    "Nouveau sujet dans Monts Enneigés",
  );
  assertEquals(
    direLaDestination(null, null, liste),
    "Nouveau sujet — le forum n'est pas encore choisi",
  );
  assertEquals(direLaDestination(1002, null, liste), "Réponse dans le sujet 1002");
  //  UN FORUM QUE LE CARNET NE CONNAÎT PLUS SE DIT, au lieu de faire
  //  comme si : déplacé ou supprimé sur Forumactif, ça se corrige.
  assertEquals(
    direLaDestination(null, 999, liste),
    "Nouveau sujet dans le forum 999, que le carnet ne connaît pas",
  );
});

// ── la passation, 1er décembre ──────────────────────────────────────

const PASSATION = {
  sujet: 1002,
  forum: null,
  titre: "",
  corps: "Elle sortit la main.",
  quand: 1_000_000,
};

Deno.test("UNE PASSATION S'ÉCRIT ET SE RELIT", () => {
  const relue = lirePassation(ecrirePassation(PASSATION), 1_000_000 + 5_000);
  assertEquals(relue, PASSATION);
});

Deno.test("UNE PASSATION PÉRIMÉE NE SE POSE PAS", () => {
  const brut = ecrirePassation(PASSATION);
  //  DIX MINUTES PILE PASSENT ENCORE, onze non.
  assert(lirePassation(brut, 1_000_000 + 10 * 60_000) !== null);
  assertEquals(lirePassation(brut, 1_000_000 + 11 * 60_000), null);
  //  VENUE DU FUTUR : une horloge remise à l'heure entre les deux pages
  //  ne doit pas donner une passation immortelle.
  assertEquals(lirePassation(brut, 1_000_000 - 5 * 60_000), null);
});

Deno.test("CE QUI N'EST PAS UNE PASSATION REND NUL, SANS LEVER", () => {
  assertEquals(lirePassation(null, 1), null);
  assertEquals(lirePassation("", 1), null);
  assertEquals(lirePassation("{pas du json", 1), null);
  assertEquals(lirePassation("[]", 1), null);
  //  SANS TEXTE, IL N'Y A RIEN À POSER.
  assertEquals(lirePassation('{"corps":"   ","quand":1}', 1), null);
  assertEquals(lirePassation('{"corps":"bonjour"}', 1), null);
  //  UN SUJET ABSURDE DEVIENT NUL, et la passation reste lisible : le
  //  texte est ce qui compte, et il part alors dans un nouveau sujet.
  const bizarre = lirePassation(
    '{"corps":"bonjour","quand":1,"sujet":-4,"forum":0}',
    1,
  );
  assertEquals(bizarre?.sujet, null);
  assertEquals(bizarre?.forum, null);
});

Deno.test("UNE PASSATION NE SE POSE QUE DANS LA PAGE QUI L'ATTEND", () => {
  //  UNE RÉPONSE, DANS SON SUJET ET NULLE PART AILLEURS.
  assert(passationPourIci(PASSATION, { sujet: 1002 }));
  assertEquals(passationPourIci(PASSATION, { sujet: 1003 }), false);
  assertEquals(passationPourIci(PASSATION, { forum: 34 }), false);
  //  UN NOUVEAU SUJET, DANS SON FORUM.
  const neuf = { ...PASSATION, sujet: null, forum: 34 };
  assert(passationPourIci(neuf, { forum: 34 }));
  assertEquals(passationPourIci(neuf, { forum: 45 }), false);
  assertEquals(passationPourIci(neuf, { sujet: 1002 }), false);
  //  SANS FORUM CHOISI, N'IMPORTE QUEL FORMULAIRE DE CRÉATION : c'est
  //  bien là qu'on voulait aller, et le joueur a déplacé le menu.
  const flou = { ...PASSATION, sujet: null, forum: null };
  assert(passationPourIci(flou, { forum: 45 }));
  assert(passationPourIci(flou, { forum: 103 }));
  assertEquals(passationPourIci(flou, { sujet: 1002 }), false);
});

Deno.test("LE BOUTON EMMÈNE AU SUJET, OÙ VIVENT LES OPTIONS", () => {
  //  AU SUJET, PAS AU FORMULAIRE : c'est sous la réponse rapide que
  //  « faire apparaître », « fouiller » et « combattre » se trouvent.
  assertEquals(adresseDeDepart(1002, null), "/t1002-");
  //  UN NOUVEAU SUJET N'A PAS DE RÉPONSE RAPIDE : son formulaire, donc.
  assertEquals(adresseDeDepart(null, 34), "/post?mode=newtopic&f=34");
  assertEquals(adresseDeDepart(null, null), "/post?mode=newtopic&f=45");
  assertEquals(adresseDeDepart(0, null), null);
});

// ── les options du carnet, 1er décembre ─────────────────────────────

Deno.test("OÙ VA LE TEXTE, EN FAMILLE DE FORUM", () => {
  const liste = destinationsDepuis(CARTE_DE_TEST, CARTE_DE_TEST);
  const rps = [
    { sujetId: 996, forumId: 103 },
    { sujetId: 977, forumId: 50 },
    //  UN RP DONT LA RELÈVE N'A PAS LE FORUM : ça arrive, et ça ne doit
    //  pas devenir une famille inventée.
    { sujetId: 1200, forumId: null },
  ];
  //  UN NOUVEAU SUJET : le forum choisi décide.
  assertEquals(familleOuVaLeTexte(null, 103, rps, liste), "zone sauvage");
  assertEquals(familleOuVaLeTexte(null, 50, rps, liste), "ville");
  //  UNE RÉPONSE : le forum du RP décide.
  assertEquals(familleOuVaLeTexte(996, null, rps, liste), "zone sauvage");
  assertEquals(familleOuVaLeTexte(977, null, rps, liste), "ville");
  //  ET CE QU'ON NE PEUT PAS SAVOIR REND NUL : un lien collé vers un
  //  sujet inconnu, un RP sans forum, un forum hors de la liste.
  assertEquals(familleOuVaLeTexte(1021, null, rps, liste), null);
  assertEquals(familleOuVaLeTexte(1200, null, rps, liste), null);
  assertEquals(familleOuVaLeTexte(null, null, rps, liste), null);
  assertEquals(familleOuVaLeTexte(null, 999, rps, liste), null);
});

Deno.test("LES OPTIONS DU CARNET PORTENT LES MOTS DE LA BARRE DU SUJET", () => {
  //  AU CARACTÈRE PRÈS : deux écrans qui nomment la même chose
  //  autrement font croire à deux choses différentes.
  assertEquals(OPTIONS_DU_CARNET.map((o) => o.libelle), [
    "Ne rien faire",
    "Faire apparaître un Pokémon",
    "Fouiller la zone",
  ]);
  //  ET PAS LES CINQ DU COMBAT : elles demandent un combat ouvert, et
  //  laquelle — le carnet ne connaît ni l'un ni l'autre.
  assertEquals(OPTIONS_DU_CARNET.length, 3);
});
