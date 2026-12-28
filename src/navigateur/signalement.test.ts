import { assert, assertEquals } from "@std/assert";
import { ficheVide } from "./fiche.ts";
import type { Fiche } from "./fiche.ts";
import { coupeLeNom, messageDeSignalement } from "./signalement.ts";

function fiche(modif: Partial<Fiche> = {}): Fiche {
  return { ...ficheVide(), ...modif };
}

function message(modif: Partial<Fiche> = {}, compte = "Jake Dalziel"): string {
  return messageDeSignalement({
    fiche: fiche(modif),
    compte,
    presentation: "https://mysteryinrhode.forumactif.com/t1017-jake",
  });
}

Deno.test("le lien de la présentation est celui d'où l'on clique", () => {
  assert(
    message().includes(
      "LIEN DE LA PRÉSENTATION : https://mysteryinrhode.forumactif.com/t1017-jake",
    ),
  );
});

Deno.test("le prénom et le nom de famille sont posés", () => {
  const m = message({ nom: "Erin Kavanagh" }, "Erin Kavanagh");
  assert(m.includes("PRÉNOM : Erin"));
  assert(m.includes("NOM DE FAMILLE : Kavanagh"));
});

Deno.test("plus aucune balise de la V1", () => {
  //  « Pas besoin d'utiliser les balises vu que ces infos iront dans
  //  le répertoire. » Elles servaient à recopier des lignes dans des
  //  sujets-annuaires que le répertoire remplace.
  const m = message({ nom: "Erin Kavanagh" }, "Erin Kavanagh");
  assertEquals(m.match(/<[a-z]+>/g), null);
  assert(!m.includes("BOTTIN"));
  assert(!m.includes("REGISTRE DES HABITATIONS"));
  assert(!m.includes('@"'));
});

Deno.test("rien d'autre n'est rempli, même quand la fiche le sait", () => {
  //  « Ça remplit juste les champs nom et prénom automatiquement, le
  //  reste tu peux remplir toi-même. » La fiche connaît le faceclaim,
  //  le type et le statut : on ne les pose pas pour autant.
  const m = message({
    nom: "Erin Kavanagh",
    identite: { statut: "célibataire", origine: "alola", metier: "Chercheuse" },
    joueur: { "j-type": "inventé", "j-avatar": "Elizabeth Olsen" },
  });
  for (const su of ["célibataire", "alola", "Chercheuse", "inventé", "Elizabeth Olsen"]) {
    assert(!m.includes(su), su);
  }
});

Deno.test("les invites restent, mot pour mot", () => {
  const m = message({}, "");
  assert(
    m.includes("ES-TU UN POSTE-VACANT OU SCÉNARIO ? mettre le nom du créateur le cas échéant."),
  );
  assert(m.includes("AUTRES COMPTES SUR LE FORUM : le nom du compte"));
  assertEquals(m.match(/réponse ici\./g)?.length, 12);
});

Deno.test("les six questions du répertoire sont posées, et vides", () => {
  const m = message();
  for (
    const q of [
      "RÉGION D'ORIGINE",
      "STATUT MARITAL",
      "LIEU DE VIE",
      "MÉTIER",
      "ÂGE",
      "GROUPE",
    ]
  ) {
    assert(m.includes(`${q} : réponse ici.`), q);
  }
});

Deno.test("LE LIEU DU MÉTIER EST DEMANDÉ, ET IL N'EST PAS LE LIEU DE VIE", () => {
  //  « ajoute dans le métier : Nom du métier & le lieu où le métier
  //  est exercé » — 3 décembre. Deux lignes et pas une : on peut
  //  habiter Samaragd et tenir un bar à Port-Amarée, et le bottin des
  //  métiers rangeait les gens là où ils dorment faute de demander.
  const m = message();
  assert(m.includes("LIEU DE VIE : réponse ici."));
  assert(/LIEU OÙ IL EXERCE : /.test(m));
  //  SON INVITE RENVOIE AU SUJET DE LA VILLE, parce que la réponse
  //  doit tomber dans la liste des quarante-huit lieux : un champ
  //  libre donnerait trois orthographes du même commerce.
  assert(m.includes("Liste des commerces et lieux"));
});

Deno.test("« uc » n'est pas un nom et ne se recopie pas", () => {
  //  La fiche d'essai de Jake en est pleine. Le laisser passer ferait
  //  entrer « uc » dans le répertoire.
  const m = message({ nom: "uc" });
  assert(m.includes("PRÉNOM : prénom"));
  assert(m.includes("NOM DE FAMILLE : nom de famille"));
});

Deno.test("le nom de famille se détache du prénom", () => {
  assertEquals(coupeLeNom("Erin Kavanagh"), { prenom: "Erin", famille: "Kavanagh" });
  assertEquals(coupeLeNom("Arceus"), { prenom: "Arceus", famille: "" });
  assertEquals(coupeLeNom("  Jake  Van   Doren "), { prenom: "Jake", famille: "Van Doren" });
  assertEquals(coupeLeNom(""), { prenom: "", famille: "" });
});

Deno.test("un personnage sans nom de famille garde l'invite", () => {
  const m = message({ nom: "Arceus" });
  assert(m.includes("PRÉNOM : Arceus"));
  assert(m.includes("NOM DE FAMILLE : nom de famille"));
});

Deno.test("douze lignes, pas une de plus", () => {
  //  Le formulaire tient dans un écran. Une question ajoutée ici se
  //  paie en abandons : c'est la dernière chose entre une joueuse qui
  //  a fini sa fiche et le staff.
  //
  //  ── LA NEUVIÈME, LE 30 NOVEMBRE ─────────────────────────────────
  //
  //  Le MÉTIER. Il est la quatrième colonne du répertoire et la seule
  //  qui n'avait aucune source courte : le champ `métier` de la fiche
  //  est de la prose — 201 caractères chez Erin. En tirer un mot
  //  serait réécrire son texte.
  //
  //  PUIS LA DIXIÈME ET LA ONZIÈME, le même jour : la date de
  //  naissance avec l'âge, et le groupe. Ce sont des champs LIBRES de
  //  la fiche — courts chez Erin, mais rien ne les y oblige, et une
  //  règle qui dépend de qui écrit n'est pas une règle.
  //
  //  LA LIMITE N'A PAS DISPARU : chaque ligne s'échange contre une
  //  saisie manuelle du staff à CHAQUE validation, pour toujours.
  //
  //  ── LA DOUZIÈME, LE 3 DÉCEMBRE ──────────────────────────────────
  //
  //  Le LIEU OÙ IL EXERCE. Le calcul a été refait, et il donne le même
  //  résultat que pour le métier : personne d'autre que la joueuse ne
  //  sait où son personnage travaille, et sans cette ligne le staff le
  //  demande en message privé à chaque validation. C'est ce calcul-là
  //  qu'il faudra refaire pour la treizième.
  //
  //  ── ET LES HUIT DU 28 DÉCEMBRE ──────────────────────────────────
  //
  //  Ce que « Valider et lier » remplit : le logement (type, numéro,
  //  porte), le faceclaim, le pokémon de départ et son surnom, et qui
  //  joue le personnage — dit ou non sur sa fiche.
  assertEquals(message({ nom: "Erin Kavanagh" }).split("\n").length, 20);
});
