import { assertEquals } from "@std/assert";
import {
  adresseDeLaReponse,
  doitMontrerLeBouton,
  ficheOuvreLeMessage,
  lireLeFragment,
  messageEnForme,
  numeroDeSection,
} from "./signalement-bouton.ts";

const BAGAGE = {
  fiche: "/t1016-if-the-world-was-ending-i-d-wanna-be-next-to-you-erin",
  nom: "Erin Kavanagh",
};

Deno.test("l'adresse mène au formulaire de réponse du sujet 50", () => {
  const a = adresseDeLaReponse(BAGAGE);
  assertEquals(a.startsWith("/post?t=50&mode=reply#"), true, a);
});

Deno.test("ce que le bouton emporte, le formulaire le retrouve", () => {
  const a = adresseDeLaReponse(BAGAGE);
  assertEquals(lireLeFragment(a.slice(a.indexOf("#"))), BAGAGE);
});

Deno.test("un nom avec des caractères gênants survit au voyage", () => {
  for (const nom of ["Jean-Éric O'Hara", "100 % Lune", "Ana & Léo", "Sôjirô"]) {
    const b = { fiche: "/t12-x", nom };
    const a = adresseDeLaReponse(b);
    assertEquals(lireLeFragment(a.slice(a.indexOf("#"))), b, nom);
  }
});

Deno.test("un fragment qui n'est pas le nôtre est ignoré", () => {
  assertEquals(lireLeFragment(""), null);
  assertEquals(lireLeFragment("#p15738"), null);
  assertEquals(lireLeFragment("#wm-signalement=bonjour"), null);
  assertEquals(lireLeFragment("#wm-signalement=%7B%7D"), null);
});

Deno.test("un fragment ne peut pas faire écrire n'importe quel lien", () => {
  //  LE FRAGMENT VIENT DE LA BARRE D'ADRESSE : n'importe qui peut en
  //  fabriquer un, l'envoyer à quelqu'un, et son contenu finirait
  //  dans un message signé par cette personne.
  const avec = (f: string, n = "x") =>
    lireLeFragment(
      "#wm-signalement=" + encodeURIComponent(JSON.stringify({ f, n })),
    );
  assertEquals(avec("https://ailleurs.example/t1-x"), null);
  assertEquals(avec("//ailleurs.example/t1-x"), null);
  assertEquals(avec("javascript:alert(1)"), null);
  assertEquals(avec("/f7-presentations"), null);
  //  Le nom est posé dans du HTML : il est borné ici AUSSI, même si
  //  l'écriture l'échappe.
  assertEquals(avec("/t1-x", "<img src=x onerror=alert(1)>"), null);
  assertEquals(avec("/t1-x", "a".repeat(100)), null);
});

Deno.test("le message mis en forme porte le code des fiches", () => {
  //  RIEN DE NOUVEAU N'EST DESSINÉ : `.wmf`, `.wmf__tete`,
  //  `.wmf__champ`, `<y>` et `.wm-btn` sont déjà dans la feuille, et
  //  les joueuses les voient sur chaque présentation. Un signalement
  //  habillé autrement aurait l'air de venir d'un autre forum.
  const html = messageEnForme([
    {
      clef: "presentation",
      etiquette: "LIEN DE LA PRÉSENTATION",
      fin: ":",
      valeur: "/t12-x",
      lien: true,
    },
    { clef: "prenom", etiquette: "PRÉNOM", fin: ":", valeur: "Erin" },
  ]);
  assertEquals(html.startsWith('<div class="wmf wmf--signalement">'), true, html);
  assertEquals(html.includes('<div class="wmf__champ"><y>PRÉNOM :</y>'), true, html);
  //  LA VALEUR EST DANS UN ÉLÉMENT QUI PORTE SA CLÉ. La règle de la
  //  feuille est `.wmf__champ > y + *` : elle vise l'élément qui suit
  //  l'étiquette, quel qu'il soit. Et la clé est ce par quoi la
  //  relève retrouvera le champ dans un message posté — chercher
  //  « PRÉNOM : » tiendrait jusqu'au premier accent corrigé.
  assertEquals(html.includes("<wmf-v-prenom>Erin</wmf-v-prenom>"), true, html);
});

Deno.test("le message porte le titre et le sous-titre demandés", () => {
  //  « Ajoute un titre, sous-titre et un contour/fond. » — 30
  //  novembre. Le contour et le fond viennent de `.wmf`, réaffirmés
  //  par `wmf--signalement` parce que le socle tient des règles à
  //  (1,1,1) dans un `.postbody`.
  const html = messageEnForme([{
    clef: "prenom",
    etiquette: "PRÉNOM",
    fin: ":",
    valeur: "Erin",
  }]);
  assertEquals(
    html.includes(
      '<div class="wmf__tete"><div class="wmf__titre">Ma présentation est terminée</div>',
    ),
    true,
    html,
  );
  assertEquals(
    html.includes(
      '<div class="wmf__soustitre">Informations importantes sur mon personnage &amp; moi.</div>',
    ),
    true,
    html,
  );
  //  LA TÊTE EST EN PREMIER : un titre après les champs n'en est plus
  //  un.
  assertEquals(html.indexOf("wmf__tete") < html.indexOf("wmf__champ"), true, html);
});

Deno.test("le lien de la présentation est un bouton", () => {
  //  « Le lien = fait en un bouton joli. » — 30 novembre. `.wm-btn`
  //  est le bouton du forum, et `a.wm-btn` est la forme qui gagne
  //  contre `#modernbb .postbody a` du socle.
  const html = messageEnForme([
    {
      clef: "presentation",
      etiquette: "LIEN DE LA PRÉSENTATION",
      fin: ":",
      valeur: "/t12-x",
      lien: true,
    },
    { clef: "prenom", etiquette: "PRÉNOM", fin: ":", valeur: "Erin" },
  ]);
  assertEquals(
    html.includes(
      '<div class="wm-signaler__lien"><a class="wm-btn" href="/t12-x">LIEN DE LA PRÉSENTATION</a></div>',
    ),
    true,
    html,
  );
  //  LE TEXTE DU BOUTON EST L'ÉTIQUETTE DE LA LISTE, pas une
  //  étiquette écrite ici : si elle change dans
  //  `champsDuSignalement`, le bouton suit.
  assertEquals(html.includes("/t12-x</a>"), false, html);
  //  ET LE BOUTON EST EN TÊTE DES CHAMPS, à la place que la liste
  //  donne au lien.
  assertEquals(html.indexOf("wm-signaler__lien") < html.indexOf("wmf__champ"), true, html);
});

Deno.test("un nom ne peut pas faire sortir du balisage", () => {
  //  Le nom vient de la fiche, donc d'une joueuse, et il part dans un
  //  message. `lireLeFragment` le borne déjà ; l'échappement est le
  //  second filet, et il coûte quatre remplacements.
  const html = messageEnForme([
    { clef: "prenom", etiquette: "PRÉNOM", fin: ":", valeur: '<b>gras</b> & "guillemets"' },
  ]);
  assertEquals(html.includes("<b>"), false, html);
  assertEquals(html.includes("&lt;b&gt;gras&lt;/b&gt; &amp; &quot;"), true, html);
});

Deno.test("un numéro de section se lit dans un chemin de forum", () => {
  assertEquals(numeroDeSection("/f7-presentations"), 7);
  assertEquals(numeroDeSection("/f106-gestion"), 106);
  assertEquals(numeroDeSection("/t50-x"), null);
  assertEquals(numeroDeSection("/faq"), null);
});

Deno.test("le bouton n'apparaît que sur SA fiche, dans les présentations", () => {
  //  Le fil d'Ariane réel d'une fiche : accueil, catégorie, section.
  const ariane = ["/c2-premiers-pas", "/f7-presentations"];
  assertEquals(
    doitMontrerLeBouton({ moi: 5, auteurDuPremierMessage: 5, ariane }),
    true,
  );
  //  LA FICHE DE QUELQU'UN D'AUTRE : le staff irait valider une
  //  personne qui n'a rien demandé.
  assertEquals(
    doitMontrerLeBouton({ moi: 4, auteurDuPremierMessage: 5, ariane }),
    false,
  );
  //  AILLEURS QUE DANS LES PRÉSENTATIONS : n'importe quel sujet
  //  deviendrait signalable.
  assertEquals(
    doitMontrerLeBouton({
      moi: 5,
      auteurDuPremierMessage: 5,
      ariane: ["/c1-rhode", "/f99-missions"],
    }),
    false,
  );
  //  LES PRÉSENTATIONS VALIDÉES NON PLUS : la fiche y est déplacée
  //  APRÈS validation.
  assertEquals(
    doitMontrerLeBouton({
      moi: 5,
      auteurDuPremierMessage: 5,
      ariane: ["/f49-presentations-validees"],
    }),
    false,
  );
  //  SANS FIL D'ARIANE, PAS DE BOUTON : on ne devine pas la section.
  assertEquals(
    doitMontrerLeBouton({ moi: 5, auteurDuPremierMessage: 5, ariane: [] }),
    false,
  );
  //  UN INVITÉ N'A PAS DE FICHE.
  assertEquals(
    doitMontrerLeBouton({ moi: null, auteurDuPremierMessage: 5, ariane }),
    false,
  );
  assertEquals(
    doitMontrerLeBouton({ moi: 0, auteurDuPremierMessage: 0, ariane }),
    false,
  );
});

Deno.test("une fiche POSTÉE ouvre bien son message", () => {
  //  RELEVÉ SUR t1017 LE 30 NOVEMBRE. Forumactif enveloppe le message
  //  rendu dans un <div> de plus : `estUneFicheEntiere`, qui exige
  //  que le message COMMENCE par <div class="wmf">, répondait non sur
  //  toutes les fiches en ligne, et le bouton n'apparaissait nulle
  //  part — sans la moindre erreur.
  assertEquals(
    ficheOuvreLeMessage('<div><div class="wmf"><wmf-nom>Jake</wmf-nom></div></div>'),
    true,
  );
  //  Et dans l'éditeur, où il n'y a pas d'enveloppe.
  assertEquals(
    ficheOuvreLeMessage('<div class="wmf"><wmf-nom>Jake</wmf-nom></div>'),
    true,
  );
  //  Plusieurs enveloppes, parce qu'un gabarit peut en ajouter.
  assertEquals(
    ficheOuvreLeMessage(
      '<div>  <div>\n<div class="wmf"><wmf-nom>J</wmf-nom></div></div></div>',
    ),
    true,
  );
});

Deno.test("une fiche CITÉE n'ouvre pas le message", () => {
  //  Sinon le bouton lirait la fiche de quelqu'un d'autre et
  //  signalerait son personnage.
  assertEquals(
    ficheOuvreLeMessage(
      '<div><div class="quote"><div class="wmf"><wmf-nom>X</wmf-nom></div></div></div>',
    ),
    false,
  );
  assertEquals(
    ficheOuvreLeMessage(
      '<div><blockquote><div class="wmf"><wmf-nom>X</wmf-nom></div></blockquote></div>',
    ),
    false,
  );
  //  Un mot avant la fiche, et ce n'est plus une fiche : c'est un
  //  message qui en montre une.
  assertEquals(
    ficheOuvreLeMessage('<div>Regardez : <div class="wmf"><wmf-nom>X</wmf-nom></div></div>'),
    false,
  );
  assertEquals(ficheOuvreLeMessage("<p>Ma présentation.</p>"), false);
  assertEquals(ficheOuvreLeMessage(""), false);
});
