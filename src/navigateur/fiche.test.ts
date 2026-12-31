// ════════════════════════════════════════════════════════════════════
//  « Quand on édite son message, ce serait super que ça reste comme
//  ça. »
//
//  Une seule propriété compte ici, et tout le reste en découle :
//
//      lireUneFiche(publier(f)) === f
//
//  Si elle tient, le joueur rouvre sa fiche et la retrouve. Si elle
//  casse, il la retrouve amputée — et il ne le verra qu'après avoir
//  renvoyé le message.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import {
  estUneFicheEntiere,
  etiquetteDuLogement,
  type Fiche,
  ficheVide,
  IDENTITE,
  JOUEUR,
  lireUneFiche,
  OMBRE,
  publier,
  ressembleAUneFiche,
} from "./fiche.ts";

function remplir(
  champs: readonly { clef: string }[],
  suffixe: string,
): Record<string, string> {
  return Object.fromEntries(champs.map((c, i) => [c.clef, `${c.clef} ${suffixe} ${i}`]));
}

const COMPLETE: Fiche = {
  nom: "Jak A. Fering",
  sousTitre: "tout ce qui brûle finit par éclairer",
  tw: "violence, deuil",
  avatar: "https://exemple.test/avatar.png",
  identite: remplir(IDENTITE, "du personnage"),
  histoire: { mode: "pave", texte: "Un <b>pavé</b> avec des balises, et\ndeux lignes." },
  starter: {
    especeId: 25,
    espece: "Pikachu",
    surnom: "Spark",
    talent: "Statik",
    talentId: 9,
    rencontre: "On s'est rencontrés un soir de pluie.",
  },
  ancienneEquipe: "Un Onix, un Roucool, et un troisième dont il ne parle pas.",
  ombre: remplir(OMBRE, "réponse"),
  joueur: remplir(JOUEUR, "du joueur"),
};

Deno.test("UNE FICHE COMPLÈTE SE RELIT À L'IDENTIQUE", () => {
  //  C'est LA propriété. Tout ce fichier est là pour elle.
  assertEquals(lireUneFiche(publier(COMPLETE)), COMPLETE);
});

Deno.test("une chronologie se relit à l'identique, moments compris", () => {
  const f: Fiche = {
    ...COMPLETE,
    histoire: {
      mode: "chronologie",
      moments: [
        { date: "2004", texte: "Naissance à Port-Amarée.", image: "", credit: "" },
        { date: "2015", texte: "Le départ.\nEt ce qui a suivi.", image: "", credit: "" },
        { date: "aujourd'hui", texte: "Il revient.", image: "", credit: "" },
      ],
    },
  };
  assertEquals(lireUneFiche(publier(f)), f);
});

Deno.test("UNE CHRONOLOGIE VIDE RESTE UNE CHRONOLOGIE", () => {
  //  Sans le mode écrit dans la fiche, une chronologie sans moment et
  //  un pavé vide produiraient le même corps, et rouvrir sa fiche en
  //  changerait la forme sous les doigts.
  const f: Fiche = { ...ficheVide(), nom: "X", histoire: { mode: "chronologie", moments: [] } };
  assertEquals(lireUneFiche(publier(f)).histoire, { mode: "chronologie", moments: [] });
});

Deno.test("la fiche vide se relit vide, sans rien inventer", () => {
  const f = { ...ficheVide(), nom: "Sans rien d'autre" };
  assertEquals(lireUneFiche(publier(f)), f);
});

Deno.test("SANS GROUPE OMBRE, LE BLOC N'EXISTE PAS — et il ne revient pas", () => {
  const f: Fiche = { ...COMPLETE, ombre: null };
  const html = publier(f);
  assertEquals(/wmf__ombre/.test(html), false);
  assertEquals(lireUneFiche(html).ombre, null);
});

Deno.test("UNE CASE COCHÉE SANS RÉPONSE RESTE COCHÉE", () => {
  //  C'est la boîte qui dit l'appartenance, pas les réponses : un
  //  joueur du Groupe Ombre qui n'a encore rien rempli doit retrouver
  //  sa case, pas la recocher à chaque visite.
  const vides = Object.fromEntries(OMBRE.map((c) => [c.clef, ""]));
  const f: Fiche = { ...COMPLETE, ombre: vides };
  assertEquals(lireUneFiche(publier(f)).ombre, vides);
});

Deno.test("sans starter, rien ne se publie et rien ne se relit", () => {
  const f: Fiche = { ...COMPLETE, starter: null };
  assertEquals(lireUneFiche(publier(f)).starter, null);
});

// ── ce que le joueur écrit dedans ───────────────────────────────────

Deno.test("LES BALISES DU JOUEUR TRAVERSENT INTACTES", () => {
  //  « Pouvoir ajouter des balises de texte comme on veut. » Les
  //  échapper ferait apparaître `&lt;b&gt;` dans sa fiche.
  const f: Fiche = {
    ...ficheVide(),
    nom: "X",
    histoire: {
      mode: "pave",
      texte: "<b>gras</b>, <i>italique</i>, et [quote]une citation[/quote]",
    },
  };
  assertEquals(
    lireUneFiche(publier(f)).histoire,
    { mode: "pave", texte: "<b>gras</b>, <i>italique</i>, et [quote]une citation[/quote]" },
  );
});

Deno.test("ON NE PEUT PAS COUPER SA PROPRE FICHE EN DEUX", () => {
  //  Un joueur qui écrirait la fermeture d'une de nos balises dans son
  //  texte scinderait la fiche à la relecture : tout ce qui suit
  //  tomberait. Le motif est neutralisé à l'écriture et rendu à la
  //  lecture, donc il se relit tel qu'il a été tapé.
  const piege = "il a dit </wmf-histoire> puis <wmf-nom> et il est parti";
  const f: Fiche = {
    ...ficheVide(),
    nom: "X",
    histoire: { mode: "pave", texte: piege },
  };
  const relue = lireUneFiche(publier(f));
  assertEquals(relue.histoire, { mode: "pave", texte: piege });
  //  ET LE RESTE DE LA FICHE TIENT : c'est tout l'objet.
  assertEquals(relue.nom, "X");
});

Deno.test("un champ long garde ses sauts de ligne", () => {
  //  « On doit pouvoir écrire quelques mots ou un paragraphe. » Un
  //  paragraphe qui perd ses retours à la ligne n'est plus un
  //  paragraphe.
  const f: Fiche = {
    ...ficheVide(),
    nom: "X",
    identite: { ...ficheVide().identite, traits: "Patient.\n\nMais pas toujours." },
  };
  assertEquals(lireUneFiche(publier(f)).identite.traits, "Patient.\n\nMais pas toujours.");
});

// ── ce qu'on refuse d'écraser ───────────────────────────────────────

Deno.test("UN MESSAGE QUI N'EST PAS UNE FICHE SE RECONNAÎT", () => {
  //  Le formulaire réécrit le message entier. Sur une fiche de la V1,
  //  ou sur un texte écrit à la main, écrire reviendrait à effacer le
  //  travail de quelqu'un sans le lui demander.
  assertEquals(ressembleAUneFiche(""), false);
  assertEquals(ressembleAUneFiche("<p>Bonjour, voici mon personnage.</p>"), false);
  //  L'ANCIENNE FICHE, telle que le sujet t50 la donne.
  assertEquals(
    ressembleAUneFiche('<center><div class="bk1"><div class="bkt2">Prénom P. Nom</div>'),
    false,
  );
  assertEquals(ressembleAUneFiche(publier(COMPLETE)), true);
});

Deno.test("une fiche méconnue se lit vide plutôt que de deviner", () => {
  assertEquals(lireUneFiche("<p>un texte libre</p>"), ficheVide());
});

// ── la mise en page qu'elle a demandée ──────────────────────────────

Deno.test("LE NOM EST EN TITRE, ET LA FICHE N'EST PAS CENTRÉE", () => {
  //  « Le nom du personnage en haut, en titre, collé à gauche. »
  //  C'est la seule différence de fond avec la mise en page de la V1,
  //  qui enveloppait tout dans un `<center>`.
  const html = publier(COMPLETE);
  assertEquals(
    /<div class="wmf__titre"><wmf-nom>Jak A\. Fering<\/wmf-nom><\/div>/.test(html),
    true,
  );
  assertEquals(/<center>/i.test(html), false);
});

Deno.test("DEUX COLONNES, ET AUCUN TABLEAU", () => {
  //  « 2 colonnes : une pour l'avatar, à droite les informations. »
  //  Et « je veux pas de tableau, que du flexbox ».
  const html = publier(COMPLETE);
  assertEquals(/<div class="wmf__haut">/.test(html), true);
  assertEquals(/<div class="wmf__avatar">/.test(html), true);
  assertEquals(/<div class="wmf__infos">/.test(html), true);
  assertEquals(/<table|<tr|<td/i.test(html), false);
});

Deno.test("l'avatar choisi devient l'image de la colonne de gauche", () => {
  //  « On peut rajouter le lien de l'avatar pour afficher l'avatar
  //  qu'on souhaite dans sa fiche. » L'adresse est donc à la fois une
  //  valeur qu'on relit et une image qu'on voit.
  const html = publier(COMPLETE);
  assertEquals(html.includes('<img src="https://exemple.test/avatar.png" alt="" />'), true);
  assertEquals(lireUneFiche(html).avatar, "https://exemple.test/avatar.png");
});

Deno.test("SANS AVATAR, PAS D'IMAGE CASSÉE", () => {
  //  Un `<img src="">` dessine l'icône d'image manquante du
  //  navigateur, en plein milieu de la fiche de quelqu'un.
  const html = publier({ ...ficheVide(), nom: "X" });
  assertEquals(/<img/.test(html), false);
});

Deno.test("UN CHAMP VIDE GARDE SON ÉTIQUETTE ET SON TEXTE PAR DÉFAUT", () => {
  //  « Si les champs ne sont pas remplis, tu dois quand même afficher
  //  le label » et « la fiche doit quand même garder son gabarit,
  //  avoir du texte par défaut » — 24 novembre. C'est l'inverse de la
  //  règle d'hier : une fiche à trois champs sur dix n'avait plus de
  //  forme, et deux fiches côte à côte n'avaient plus la même.
  const f: Fiche = {
    ...ficheVide(),
    nom: "X",
    identite: { ...ficheVide().identite, metier: "Ranger" },
  };
  const html = publier(f);
  assertEquals(html.includes("<y>MÉTIER</y>"), true);
  assertEquals(html.includes("<y>SURNOM</y>"), true);
  //  Le champ rempli n'emporte pas d'invite ; le champ vide, si.
  assertEquals(/<wmf-metier>Ranger<\/wmf-metier>/.test(html), true);
  assertEquals(/<wmf-surnom data-vide="[^"]+"><\/wmf-surnom>/.test(html), true);
});

Deno.test("LE TEXTE PAR DÉFAUT NE SE RELIT PAS COMME UNE RÉPONSE", () => {
  //  La garde qui rend l'invite sans danger : elle vit dans un
  //  ATTRIBUT, pas dans le contenu. Si elle était écrite dedans,
  //  rouvrir sa fiche donnerait à chaque champ vide le texte gris
  //  comme valeur, et le joueur le publierait sans le voir.
  const relu = lireUneFiche(publier(ficheVide()));
  assertEquals(relu.identite["surnom"], "");
  assertEquals(relu.nom, "");
  assertEquals(relu.tw, "");
  assertEquals(relu.sousTitre, "");
  assertEquals(relu.starter, null);
});

Deno.test("LES BALISES MUETTES N'ONT PAS DE TEXTE PAR DÉFAUT", () => {
  //  L'adresse de l'avatar et celle de la carte ne se lisent pas dans
  //  le message : elles le portent. Une invite dessus ne serait vue
  //  que si la feuille de style manquait.
  const html = publier(ficheVide());
  assertEquals(html.includes("<wmf-avatar></wmf-avatar>"), true);
  assertEquals(html.includes("<wmf-j-tcard></wmf-j-tcard>"), true);
  assertEquals(/<wmf-avatar data-vide/.test(html), false);
});

Deno.test("UN CHAMP EST UN BLOC, ÉTIQUETTE AU-DESSUS", () => {
  //  « Les gens ont tendance à développer et à écrire quelques lignes
  //  pour chaque info. » Une étiquette au fil du texte se perd dans le
  //  paragraphe d'avant ; il lui faut son bloc.
  const html = publier(COMPLETE);
  assertEquals(html.includes(`<div class="wmf__champ"><y>MÉTIER</y>`), true);
  //  ET CELLES QUI NE SE RANGENT PAS EN GRILLE SONT MARQUÉES.
  assertEquals(html.includes(`<div class="wmf__champ" data-long="oui"><y>TRAITS`), true);
  assertEquals(html.includes(`data-long="oui"><y>AVIS SUR LE FORUM`), true);
});

Deno.test("LE FACECLAIM MONTE SOUS L'AVATAR, ET N'EST PLUS EN BAS", () => {
  //  « Le mieux, mettre ça sous l'avatar, dans un encadré. » Il doit
  //  donc sortir du bloc « Derrière l'écran » — sinon il s'écrirait
  //  deux fois, et `lireUneFiche` relirait le second.
  const html = publier(COMPLETE);
  const haut = html.slice(0, html.indexOf(`class="wmf__histoire"`));
  assertEquals(haut.includes(`<div class="wmf__fc">`), true);
  assertEquals(haut.includes("<wmf-j-avatar>"), true);
  //  UNE SEULE FOIS DANS TOUTE LA FICHE.
  assertEquals(html.split("<wmf-j-avatar>").length - 1, 1);
});

Deno.test("LA TRAINER CARD EST UNE IMAGE, PAS UNE ADRESSE EN TOUTES LETTRES", () => {
  //  « C'est une image carrée. Le mieux, c'est de mettre le lien et de
  //  l'intégrer dans la fiche pour que ça rende bien. »
  const f: Fiche = {
    ...COMPLETE,
    joueur: { ...COMPLETE.joueur, "j-tcard": "https://exemple.test/carte.png" },
  };
  const html = publier(f);
  //  L'IMAGE EST DANS SON CADRE, avec son crédit et son adresse —
  //  « placer à l'intérieur, en bas, le champ adresse de l'image ».
  assertEquals(
    html.includes(
      `<div class="wmf__cadre wmf__cadre--carre"><img src="https://exemple.test/carte.png"`,
    ),
    true,
  );
  assertEquals(html.split("<wmf-j-tcard>").length - 1, 1);
  //  SANS ADRESSE, PAS D'IMAGE CASSÉE — comme pour l'avatar.
  const sans: Fiche = { ...COMPLETE, joueur: { ...COMPLETE.joueur, "j-tcard": "" } };
  assertEquals(publier(sans).includes(`wmf__cadre--carre"><img`), false);
});

Deno.test("LES DEUX IMAGES SE RELISENT, OÙ QU'ELLES SOIENT PASSÉES", () => {
  //  Déplacer un champ dans la mise en page ne doit pas le perdre à la
  //  relecture : c'est le seul risque de ce remaniement.
  const f: Fiche = {
    ...COMPLETE,
    joueur: {
      ...COMPLETE.joueur,
      "j-avatar": "Alex Høgh Andersen",
      "j-tcard": "https://exemple.test/carte.png",
    },
  };
  assertEquals(lireUneFiche(publier(f)), f);
});

Deno.test("LES ÉTIQUETTES SONT CELLES DE L'ANCIENNE FICHE", () => {
  //  Relevées dans le sujet t50. On ne réécrit pas leur texte — sauf
  //  « MEMBRE D'UNE ORGANISATION », devenu « ALLÉGEANCE », qui est le
  //  mot employé maintenant.
  const etiquettes = IDENTITE.map((c) => c.etiquette);
  assertEquals(etiquettes.includes("ÂGE"), true);
  assertEquals(etiquettes.includes("DATE DE NAISSANCE (ÂGE)"), false);
  assertEquals(etiquettes.includes("TRAITS DE CARACTÈRE"), true);
  assertEquals(etiquettes.includes("ALLÉGEANCE"), true);
  assertEquals(JOUEUR.map((c) => c.etiquette).includes("IMAGE POUR LA TRAINER CARD"), true);
  assertEquals(JOUEUR.map((c) => c.etiquette).includes("D'OÙ NOUS CONNAIS-TU ?"), true);
});

Deno.test("LE STARTER NE DEMANDE NI NIVEAU NI ATTAQUES", () => {
  //  « Les niveaux ne sont pas choisis par les joueurs : le staff les
  //  attribuera selon l'âge, le métier et le passé du personnage. »
  //  L'ancienne fiche faisait taper « ATTAQUE 0PP (PUISSANCE) »
  //  quatre fois.
  const html = publier(COMPLETE);
  assertEquals(/ATTAQUE|niveau|niv\./i.test(html), false);
  //  Mais l'espèce et son identifiant y sont, pour que la fiche se
  //  relie à nos données.
  assertEquals(html.includes("<wmf-s-id>25</wmf-s-id>"), true);
});

// ── « NomduPokemon (#ID) » ───────────────────────────────────────────

/*  « Dans la fiche de présentation, est-ce que tu peux écrire les
    pokémon et les talents sous la forme "NomduPokemon (#ID)" »
    — 1er décembre.

    Le message ne porte que le nombre ; les parenthèses et le dièse
    sont posés par `32-la-fiche-de-presentation.css`. Ce qui se teste
    ici est donc la seule chose qui puisse casser côté message : où le
    nombre est écrit, et qu'il ne salisse pas le nom. */

Deno.test("LES DEUX NUMÉROS SE RANGENT DERRIÈRE LEUR NOM", () => {
  const html = publier(COMPLETE);
  //  L'ESPÈCE : le numéro est DANS la ligne de l'espèce, après le nom.
  //  Posé ailleurs, la feuille de style l'afficherait tout seul.
  assert(
    html.includes("<wmf-s-espece>Pikachu</wmf-s-espece><wmf-s-id>25</wmf-s-id></div>"),
    html,
  );
  //  LE TALENT : dans `<ifi>`, après le nom, pour la même raison.
  assert(
    html.includes("<wmf-s-talent>Statik</wmf-s-talent><wmf-s-tid>9</wmf-s-tid></ifi>"),
    html,
  );
});

Deno.test("LE NOM RESTE LE NOM — le numéro n'entre pas dedans", () => {
  //  LE PIÈGE QU'ON ÉVITE : « Absol (#359) » écrit DANS
  //  `<wmf-s-espece>` serait relu comme le nom de l'espèce, puis
  //  republié tel quel. Une fiche rouverte deux fois finirait par
  //  s'appeler « Absol (#359) (#359) », et le menu de l'éditeur ne
  //  retrouverait plus son espèce.
  const relue = lireUneFiche(publier(COMPLETE));
  assertEquals(relue.starter?.espece, "Pikachu");
  assertEquals(relue.starter?.talent, "Statik");
  //  Et la deuxième tournée ne change rien non plus.
  assertEquals(lireUneFiche(publier({ ...COMPLETE, starter: relue.starter })).starter, {
    especeId: 25,
    espece: "Pikachu",
    surnom: "Spark",
    talent: "Statik",
    talentId: 9,
    rencontre: "On s'est rencontrés un soir de pluie.",
  });
});

Deno.test("UNE FICHE D'AVANT LE 1ER DÉCEMBRE N'A PAS DE NUMÉRO DE TALENT", () => {
  //  Celles de Jake et d'Erin sont dans ce cas. Elles doivent se
  //  relire entières, talent compris ; seul le numéro manque, et
  //  l'éditeur le retrouve depuis le nom quand le catalogue arrive.
  const ancienne = publier(COMPLETE).replace("<wmf-s-tid>9</wmf-s-tid>", "");
  const relue = lireUneFiche(ancienne);
  assertEquals(relue.starter?.talent, "Statik");
  assertEquals(relue.starter?.talentId, 0);
  assertEquals(relue.starter?.especeId, 25);
});

Deno.test("UN NUMÉRO INCONNU N'ÉCRIT PAS DE BALISE — pas « (#0) »", () => {
  //  La feuille pose les parenthèses sans pouvoir regarder dedans :
  //  une balise vide donnerait « (#) », un zéro donnerait « (#0) ».
  //  L'absence est la seule réponse juste.
  const html = publier({
    ...COMPLETE,
    starter: { ...COMPLETE.starter!, talentId: 0 },
  });
  assertEquals(/<wmf-s-tid>/.test(html), false);
  const sansEspece = publier(ficheVide());
  assertEquals(/<wmf-s-id>/.test(sansEspece), false);
  assertEquals(/<wmf-s-tid>/.test(sansEspece), false);
});

Deno.test("LES DEUX NUMÉROS NE SE LISENT PAS L'UN POUR L'AUTRE", () => {
  //  `<wmf-s-tid>` contient-il `<wmf-s-id>` ? Non — mais le motif de
  //  lecture est écrit à la main, et c'est le genre de chose qu'on
  //  croit sûre jusqu'au jour où elle ne l'est plus.
  const relue = lireUneFiche(
    publier({
      ...COMPLETE,
      starter: { ...COMPLETE.starter!, especeId: 359, talentId: 154 },
    }),
  );
  assertEquals(relue.starter?.especeId, 359);
  assertEquals(relue.starter?.talentId, 154);
});

Deno.test("CHAQUE CLÉ EST UNIQUE — sinon un champ en écrase un autre", () => {
  //  Deux champs qui porteraient la même clé écriraient la même
  //  balise, et la relecture rendrait le premier aux deux. Ça ne se
  //  voit qu'à l'usage, et tard.
  const clefs = [...IDENTITE, ...JOUEUR, ...OMBRE].map((c) => c.clef);
  assertEquals(new Set(clefs).size, clefs.length);
});

Deno.test("AUCUNE CLÉ N'EST LE PRÉFIXE D'UNE AUTRE", () => {
  //  `<wmf-nom>` et `<wmf-nombre>` : le motif de lecture cherche
  //  `</wmf-nom>`, qui n'apparaît pas dans `</wmf-nombre>` — mais
  //  l'ouverture `<wmf-nom>` ne correspond pas non plus à
  //  `<wmf-nombre>`, donc c'est sûr. Ce contrôle est là pour le jour
  //  où quelqu'un passerait à une lecture plus lâche.
  const clefs = [
    "nom",
    "soustitre",
    "tw",
    "avatar",
    "histoire",
    "ancienne",
    "m-date",
    "m-texte",
    "s-espece",
    "s-surnom",
    "s-talent",
    "s-rencontre",
    ...[...IDENTITE, ...JOUEUR, ...OMBRE].map((c) => c.clef),
  ];
  for (const a of clefs) {
    for (const b of clefs) {
      if (a !== b) assertEquals(b.startsWith(a + "-"), false, `${b} commence par ${a}-`);
    }
  }
});

// ── rendre aussi ce qui est vide, pour l'éditeur ─────────────────────

/*  « Je veux visuellement remplir ma fiche de présentation. »

    L'éditeur EST cette fonction : il rend la fiche, puis rend chacune
    de ses valeurs modifiable sur place. Pour qu'il y ait une zone où
    écrire là où rien n'est encore écrit, `publier` doit savoir rendre
    le vide — sans jamais le faire pour le message publié. */

Deno.test("POUR L'ÉDITEUR, CHAQUE CHAMP A SA ZONE", () => {
  //  C'est la propriété dont dépend tout l'éditeur : un champ sans
  //  balise est un champ sur lequel on ne peut pas cliquer, et le
  //  joueur n'aurait aucun moyen de le remplir.
  const html = publier(ficheVide(), { pourEcrire: true });
  const manquants = [
    "nom",
    "soustitre",
    "tw",
    "avatar",
    "ancienne",
    ...IDENTITE.map((c) => c.clef),
    ...JOUEUR.map((c) => c.clef),
    ...OMBRE.map((c) => c.clef),
    "s-espece",
    "s-surnom",
    "s-talent",
    "s-rencontre",
  ].filter((clef) => !html.includes(`<wmf-${clef}>`));
  assertEquals(manquants, []);
});

Deno.test("POUR L'ÉDITEUR, LES BLOCS OPTIONNELS SONT LÀ AUSSI", () => {
  //  Le starter et l'organisation ne se publient que remplis. À
  //  l'écran, il faut pouvoir les remplir — donc les voir.
  const html = publier(ficheVide(), { pourEcrire: true });
  assertEquals(html.includes(`class="wmf__starter"`), true);
  assertEquals(html.includes(`class="wmf__ombre"`), true);
  assertEquals(html.includes(`class="wmf__tw"`), true);
  assertEquals(html.includes(`class="wmf__soustitre"`), true);
  assertEquals(html.includes(`class="wmf__ancienne"`), true);
});

Deno.test("UNE FICHE CITÉE N'EST PAS UNE FICHE À ROUVRIR", () => {
  //  « Quand je fais prévisualiser, ou si je publie et que je
  //  modifie, ça doit rester le formulaire. » Ces deux pages ne
  //  disent pas dans quel forum on est : le seul indice est le
  //  message. Mais quelqu'un qui RÉPOND à une présentation en citant
  //  son auteur a `<wmf-nom>` dans son message — s'il suffisait, le
  //  formulaire se poserait sur sa réponse et la remplacerait par la
  //  fiche de l'autre à la première frappe.
  const fiche = publier(COMPLETE);
  assertEquals(estUneFicheEntiere(fiche), true);
  assertEquals(estUneFicheEntiere(`\n  ${fiche}\n`), true);
  assertEquals(estUneFicheEntiere(`<blockquote>${fiche}</blockquote>`), false);
  assertEquals(estUneFicheEntiere("Bienvenue à toi !"), false);
  //  Et un message qui OUVRE sur la fiche mais continue après en est
  //  toujours une : c'est le cas de la fiche signée en bas.
  assertEquals(estUneFicheEntiere(`${fiche}<p>— écrit en 2026</p>`), true);
});

Deno.test("LE SOUS-TITRE ET LES TW SONT DEUX SECTIONS, PAS UNE", () => {
  //  « Avoir une section différente pour les triggers warnings et
  //  pour le sous-titre » — 24 novembre. Les deux se suivaient sous
  //  le nom, sans étiquette ni cadre, et se lisaient comme une seule
  //  ligne : on ne savait plus lequel des deux on était en train de
  //  lire.
  const html = publier(COMPLETE);
  //  Le sous-titre est DANS la tête, avec le nom. Les TW sont
  //  DEHORS, après elle.
  const tete = /<div class="wmf__tete">([\s\S]*?)<\/div>\s*<div class="wmf__tw"/.exec(html);
  assertEquals(tete !== null, true);
  assertEquals(tete?.[1].includes("<wmf-soustitre>") ?? false, true);
  assertEquals(tete?.[1].includes("<wmf-tw>") ?? false, false);
  //  Et les TW s'annoncent : un avertissement sans étiquette passe
  //  pour une citation.
  assertEquals(html.includes("<y>TRIGGER WARNINGS</y>"), true);
});

Deno.test("UNE FICHE VIDE GARDE TOUT SON GABARIT", () => {
  //  « Si je remplis rien, la fiche doit quand même garder son
  //  gabarit » — 24 novembre, devant t1016, qui ne montrait que deux
  //  bandeaux. Les sections sont le squelette ; seule l'organisation
  //  reste facultative, parce qu'elle ne concerne qu'un groupe.
  const html = publier(ficheVide());
  for (
    const classe of [
      "wmf__tete",
      "wmf__soustitre",
      "wmf__tw",
      "wmf__haut",
      "wmf__fc",
      "wmf__histoire",
      "wmf__starter",
      "wmf__ancienne",
      "wmf__joueur",
      "wmf__cadre",
      "wmf__adresse",
    ]
  ) {
    assertEquals(html.includes(`class="${classe}"`), true, classe);
  }
  assertEquals(html.includes(`class="wmf__ombre"`), false);
});

Deno.test("UNE FICHE SANS SOUS-TITRE SE RELIT SANS SOUS-TITRE", () => {
  //  Les fiches déjà en ligne n'en portent pas. Les rouvrir ne doit
  //  pas échouer : la lecture rend la chaîne vide, pas une erreur.
  const f: Fiche = { ...COMPLETE, sousTitre: "" };
  assertEquals(lireUneFiche(publier(f)).sousTitre, "");
  assertEquals(lireUneFiche(publier(f)).nom, COMPLETE.nom);
});

Deno.test("LES CONSIGNES RESTENT À L'ÉCRAN, ELLES NE SE PUBLIENT PAS", () => {
  //  Les trois notes du 24 novembre — ce qu'on peut mettre dans son
  //  histoire, quel Pokémon de départ est permis, ce qui se récupère
  //  aux paliers — sont des consignes pour qui remplit sa fiche. Les
  //  laisser partir ferait paraître le règlement en double sous
  //  chaque présentation publiée.
  const ecran = publier(ficheVide(), { pourEcrire: true });
  const message = publier(COMPLETE);
  for (const bout of ["tant qu'il est au stade 1", "jusqu'à 2 pokémons", "une chronologie"]) {
    assertEquals(ecran.includes(bout), true, bout);
    assertEquals(message.includes(bout), false, bout);
  }
  assertEquals(message.includes("wmf__note"), false);
});

Deno.test("LES TROIS LIGNES DU COMPAGNON PORTENT LEUR ÉTIQUETTE", () => {
  //  « Ajoute le label, d'ailleurs. » Sans elles, un surnom et un
  //  talent se lisaient l'un sous l'autre sans qu'on sache lequel
  //  était lequel.
  const html = publier(COMPLETE);
  assertEquals(html.includes("<y>CHOISIS TON COMPAGNON</y>"), true);
  assertEquals(html.includes("<y>SON SURNOM</y>"), true);
  assertEquals(html.includes("<y>SON TALENT</y>"), true);
  //  Et le bloc d'informations dit ce qu'il rassemble.
  assertEquals(html.includes(`<div class="wmf__bandeau">INFORMATIONS</div>`), true);
  //  « Avatar joué par » s'appelle Faceclaim.
  assertEquals(html.includes("<y>FACECLAIM</y>"), true);
  assertEquals(html.includes("AVATAR JOUÉ PAR"), false);
});

Deno.test("UN MOMENT PORTE SON IMAGE ET SON CRÉDIT, ET SE RELIT", () => {
  //  « Faudrait permettre de rajouter un gif ou une image pour chaque
  //  moment de la chronologie […] à permettre de noter le crédit de
  //  l'image aussi. » — 24 novembre.
  const f: Fiche = {
    ...COMPLETE,
    histoire: {
      mode: "chronologie",
      moments: [
        { date: "2012", texte: "L'incendie.", image: "", credit: "" },
        {
          date: "2015",
          texte: "Le départ.",
          image: "https://exemple.test/gare.gif",
          credit: "@quelquun",
        },
      ],
    },
  };
  const relu = lireUneFiche(publier(f));
  assertEquals(relu.histoire, f.histoire);
  //  LE CADRE PART TOUJOURS, MÊME VIDE : c'est le rang qui relie un
  //  moment à son image, donc en sauter un les décale tous. C'est la
  //  feuille qui cache le cadre vide sur la fiche publiée.
  assertEquals(publier(f).split("wmf__moment-image").length - 1, 2);
  //  L'IMAGE VIENT AVANT LE TEXTE, DANS LE MÊME BLOC QUE LUI : c'est
  //  ce qui permet au texte de l'habiller. Posée après, elle
  //  flotterait le long du moment SUIVANT, et la feuille n'y pourrait
  //  rien — l'ordre est ici, pas dans le CSS.
  const html = publier(f);
  const corps = html.indexOf(`<div class="wmf__moment-corps">`);
  assert(corps > -1);
  assert(html.indexOf(`wmf__moment-image`) > corps);
  assert(html.indexOf(`wmf__moment-image`) < html.indexOf(`wmf__moment-texte`));
});

Deno.test("UNE CHRONOLOGIE D'AVANT LE 24 NOVEMBRE SE RELIT ENCORE", () => {
  //  Les moments écrits avant ce jour ne portent ni image ni crédit.
  //  Une fiche qui ne se relit plus est une fiche perdue : on rend la
  //  chaîne vide, pas une erreur.
  const vieux = `<div class="wmf"><wmf-nom>X</wmf-nom>` +
    `<div class="wmf__histoire" data-mode="chronologie"><div class="wmf__chrono">` +
    `<div class="wmf__moment"><div class="wmf__moment-date"><wmf-m-date>2012` +
    `</wmf-m-date></div><div class="wmf__moment-texte"><wmf-m-texte>L'incendie.` +
    `</wmf-m-texte></div></div></div></div></div>`;
  const relu = lireUneFiche(vieux);
  assertEquals(relu.histoire.mode, "chronologie");
  assertEquals(
    relu.histoire.mode === "chronologie" ? relu.histoire.moments : [],
    [{ date: "2012", texte: "L'incendie.", image: "", credit: "" }],
  );
});

Deno.test("UNE CHRONOLOGIE VIDE OFFRE UN MOMENT À REMPLIR", () => {
  const f: Fiche = { ...ficheVide(), histoire: { mode: "chronologie", moments: [] } };
  assertEquals(publier(f).includes("<wmf-m-date>"), false);
  assertEquals(publier(f, { pourEcrire: true }).includes("<wmf-m-date>"), true);
});

Deno.test("L'OPTION NE CHANGE RIEN AU MESSAGE PUBLIÉ", () => {
  //  La garde qui compte : `pourEcrire` sert l'écran, et rien d'autre.
  //  Si elle fuyait dans le chemin de publication, chaque fiche
  //  partirait avec trente étiquettes suivies de rien — et les balises
  //  du joueur en caractères visibles.
  assertEquals(publier(COMPLETE, {}), publier(COMPLETE));
  assertEquals(publier(COMPLETE, { pourEcrire: false }), publier(COMPLETE));
  assertEquals(publier(ficheVide()).includes("<wmf-metier>"), false);
});

Deno.test("POUR L'ÉDITEUR, LES BALISES DU JOUEUR SONT DU TEXTE", () => {
  //  LE DÉFAUT QUI A FAIT NAÎTRE CE DRAPEAU, mesuré sur le vrai
  //  navigateur le 23 novembre : rendu tel quel, `<b>mardi</b>` devient
  //  un vrai élément dans la zone modifiable, et relire la zone rend
  //  « mardi » tout court. La frappe suivante réécrit le message avec
  //  cette version appauvrie — le gras disparaît sans que rien ne le
  //  dise.
  const ecran = publier(COMPLETE, { pourEcrire: true });
  assertEquals(ecran.includes("&lt;b&gt;pavé&lt;/b&gt;"), true);
  assertEquals(ecran.includes("<b>pavé</b>"), false);
  //  ET LE MESSAGE, LUI, LES GARDE VIVANTES.
  assertEquals(publier(COMPLETE).includes("<b>pavé</b>"), true);
});

Deno.test("CE QUI EST ÉCHAPPÉ POUR L'ÉCRAN SE RELIT TEL QUEL", () => {
  //  L'aller-retour de l'éditeur : le navigateur ré-analyse ce HTML,
  //  donc `&lt;` redevient `<` dans la zone, et c'est ce `<` qui part
  //  dans le message. Les deux chemins doivent rendre le même texte.
  const piege: Fiche = {
    ...ficheVide(),
    nom: "A & B",
    histoire: { mode: "pave", texte: '<b>gras</b> & "guillemets" <wmf-nom>forgé</wmf-nom>' },
  };
  const ecran = publier(piege, { pourEcrire: true });
  //  RIEN NE S'Y ANALYSE : ni les balises du joueur, ni une balise à
  //  nous qu'il aurait tapée pour se faire passer pour l'éditeur.
  assertEquals(/<b>|<wmf-nom>forgé/.test(ecran), false);
  //  ET LE DÉSÉCHAPPEMENT DU NAVIGATEUR REND LE TEXTE D'ORIGINE.
  const comme = (s: string) =>
    s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&");
  assertEquals(
    /<wmf-histoire>([\s\S]*?)<\/wmf-histoire>/.exec(ecran)?.[1] ?? "",
    "&lt;b&gt;gras&lt;/b&gt; &amp; &quot;guillemets&quot; &lt;wmf-nom&gt;forgé&lt;/wmf-nom&gt;",
  );
  assertEquals(
    comme(
      "&lt;b&gt;gras&lt;/b&gt; &amp; &quot;guillemets&quot; &lt;wmf-nom&gt;forgé&lt;/wmf-nom&gt;",
    ),
    piege.histoire.mode === "pave" ? piege.histoire.texte : "",
  );
});

// ── le sprite du starter ────────────────────────────────────────────

/*  « Affiche le pokémon qui est sélectionné », puis « mets l'animé ».
    L'adresse arrive toute faite : elle vient de `data/starters.json`,
    où `outils/starters.py` l'a recopiée de la couverture. */

const GIF = "https://exemple.test/sprites/ultra-sun-ultra-moon/25.gif";

Deno.test("LE POKÉMON CHOISI S'AFFICHE", () => {
  //  Un message est du HTML figé : l'adresse part avec la fiche,
  //  parce qu'aucun script ne tournera dedans pour aller la chercher.
  const html = publier(COMPLETE, { sprite: GIF });
  assertEquals(html.includes(`<img class="wmf__sprite" src="${GIF}"`), true);
});

Deno.test("SANS ADRESSE, PAS D'IMAGE — et pas d'image cassée non plus", () => {
  assertEquals(publier(COMPLETE).includes("wmf__sprite"), false);
  assertEquals(publier(COMPLETE, { sprite: "" }).includes("wmf__sprite"), false);
});

Deno.test("SANS ESPÈCE CHOISIE, PAS DE SPRITE", () => {
  //  L'éditeur rend le bloc du starter avant qu'on ait choisi, pour
  //  qu'il y ait où écrire. Une image y serait celle de personne.
  const html = publier(ficheVide(), { pourEcrire: true, sprite: GIF });
  assertEquals(html.includes(`class="wmf__starter"`), true);
  assertEquals(html.includes("wmf__sprite"), false);
});

Deno.test("L'ADRESSE DU SPRITE EST ÉCHAPPÉE COMME LE RESTE", () => {
  //  Elle vient d'un fichier dérivé, pas du joueur — mais elle entre
  //  dans un attribut, et un guillemet y fermerait l'attribut.
  const html = publier(COMPLETE, { sprite: `https://exemple.test/a".png` });
  assertEquals(html.includes(`src="https://exemple.test/a&quot;.png"`), true);
});

Deno.test("L'IMAGE N'EMPÊCHE PAS DE RELIRE LA FICHE", () => {
  //  L'aller-retour qui fait foi, avec le sprite en plus : il ne
  //  porte aucune valeur, donc il ne doit en changer aucune.
  assertEquals(lireUneFiche(publier(COMPLETE, { sprite: GIF })), COMPLETE);
});

Deno.test("LES NUMÉROS DU LOGEMENT DISENT DE QUOI, pour chaque type du fichier", async () => {
  //  « Améliorer l'affichage des champs du logement » — 31 décembre 2026.
  //  Un type d'immeuble ajouté à `data/logements.json` sans son mot dans
  //  la fiche se voit ici.
  const { types } = JSON.parse(
    await Deno.readTextFile(new URL("../../data/logements.json", import.meta.url)),
  ) as { types: { nom: string; immeuble?: boolean; porte?: string }[] };
  const numero = IDENTITE.find((c) => c.clef === "h-numero")!;
  const porte = IDENTITE.find((c) => c.clef === "h-appart")!;
  for (const t of types) {
    const attendu = t.porte === "Chambre"
      ? ["NUMÉRO DE L'HÔTEL", "NUMÉRO DE CHAMBRE"]
      : t.immeuble === true
      ? ["NUMÉRO DE L'IMMEUBLE", "NUMÉRO D'APPARTEMENT"]
      : ["NUMÉRO DU LOGEMENT", "NUMÉRO D'APPARTEMENT"];
    assertEquals(
      [etiquetteDuLogement(numero, t.nom), etiquetteDuLogement(porte, t.nom)],
      attendu,
      t.nom,
    );
  }
});
