import { assertEquals } from "@std/assert";
import {
  adresseDeLaReponse,
  doitMontrerLeBouton,
  ficheOuvreLeMessage,
  lireLeFragment,
  numeroDeSection,
  PREMIERE_LIGNE,
} from "./signalement-bouton.ts";

const MESSAGE = [
  `${PREMIERE_LIGNE} /t1016-erin`,
  "PRÉNOM : Erin",
  "NOM DE FAMILLE : Kavanagh",
  "RÉGION D'ORIGINE : réponse ici.",
].join("\n");

Deno.test("l'adresse mène au formulaire de réponse du sujet 50", () => {
  const a = adresseDeLaReponse(MESSAGE);
  assertEquals(a.startsWith("/post?t=50&mode=reply#"), true, a);
});

Deno.test("ce que le bouton emporte, le formulaire le retrouve", () => {
  //  L'aller-retour complet, avec les accents, les apostrophes et les
  //  retours à la ligne du vrai message : c'est la seule chose qui
  //  compte.
  const a = adresseDeLaReponse(MESSAGE);
  assertEquals(lireLeFragment(a.slice(a.indexOf("#"))), MESSAGE);
});

Deno.test("un fragment qui n'est pas le nôtre est ignoré", () => {
  assertEquals(lireLeFragment(""), null);
  assertEquals(lireLeFragment("#p15738"), null);
  assertEquals(lireLeFragment("#wm-signalement=bonjour"), null);
});

Deno.test("un fragment ne peut pas faire écrire n'importe quoi", () => {
  //  LE FRAGMENT VIENT DE LA BARRE D'ADRESSE : n'importe qui peut en
  //  fabriquer un, l'envoyer à quelqu'un, et son contenu finirait
  //  dans un message signé par cette personne.
  const avec = (m: string) => lireLeFragment("#wm-signalement=" + encodeURIComponent(m));
  //  Sans le sceau de la première ligne.
  assertEquals(avec("Venez tous sur mon-site.example"), null);
  //  Avec le sceau, mais du balisage derrière.
  assertEquals(avec(`${PREMIERE_LIGNE} /t1-x\n<img src=x onerror=alert(1)>`), null);
  //  Avec le sceau, mais trop long pour être un signalement.
  assertEquals(avec(`${PREMIERE_LIGNE} ` + "a".repeat(1300)), null);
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
