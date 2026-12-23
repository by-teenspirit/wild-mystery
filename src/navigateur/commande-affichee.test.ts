import { assertEquals } from "@std/assert";
import { lireLaCommande, lireUnRecu, lireUnRefus } from "./commande-affichee.ts";
import {
  redigerLePanierIllisible,
  redigerLeRecu,
  redigerLeRecuDeVente,
  redigerLeRefusDeCommande,
} from "../application/recu.ts";
import { ecrireUnPanier } from "../domaine/panier.ts";
import { ecrireUneVente } from "../domaine/revente.ts";

const CATALOGUE = [
  { id: 990001, nom: "Poké Ball", slug: "poke-ball", prix: 200 },
  { id: 990020, nom: "Potion", slug: "potion", prix: 300 },
  //  SANS PRIX : un fossile ne s'achète pas, donc il ne se revend pas
  //  non plus. Une seule règle pour les trois exclusions.
  { id: 991001, nom: "Fossile Nautile", slug: "helix-fossil", prix: null },
];

// ── CE QU'UN MESSAGE DEMANDE ────────────────────────────────────────

Deno.test("un message sans bloc ne demande rien", () => {
  assertEquals(lireLaCommande("achat", "Bonjour, je passe par là.", CATALOGUE), null);
});

Deno.test("un achat se lit avec ses noms, ses prix et son total", () => {
  const texte = `Bonjour.\n\n${
    ecrireUnPanier([{ objetId: 990001, quantite: 3 }, { objetId: 990020, quantite: 1 }])
  }`;
  const lu = lireLaCommande("achat", texte, CATALOGUE);
  assertEquals(lu?.sorte, "achat");
  assertEquals(lu?.total, 900);
  assertEquals(lu?.articles, [
    {
      objetId: 990001,
      nom: "Poké Ball",
      slug: "poke-ball",
      quantite: 3,
      prix: 200,
      sousTotal: 600,
    },
    { objetId: 990020, nom: "Potion", slug: "potion", quantite: 1, prix: 300, sousTotal: 300 },
  ]);
});

Deno.test("une vente compte la moitié, arrondie vers le bas", () => {
  //  LA RÈGLE VIT DANS LE DOMAINE (`prixDeRevente`) et n'est pas
  //  réécrite ici : si elle bouge, ce test bouge avec elle.
  const lu = lireLaCommande(
    "vente",
    ecrireUneVente([{ objetId: 990001, quantite: 2 }]),
    CATALOGUE,
  );
  assertEquals(lu?.sorte, "vente");
  assertEquals(lu?.articles[0].prix, 100);
  assertEquals(lu?.total, 200);
});

Deno.test("un objet sans prix d'achat vaut zéro à la vente", () => {
  //  Il ne devrait jamais arriver là — le comptoir ne l'affiche pas —
  //  mais un bloc tapé à la main le peut, et la carte doit rester
  //  lisible plutôt que de montrer `NaN ₽`.
  const lu = lireLaCommande(
    "vente",
    ecrireUneVente([{ objetId: 991001, quantite: 1 }]),
    CATALOGUE,
  );
  assertEquals(lu?.articles[0], {
    objetId: 991001,
    nom: "Fossile Nautile",
    slug: "helix-fossil",
    quantite: 1,
    prix: 0,
    sousTotal: 0,
  });
});

Deno.test("un objet retiré du catalogue garde un nom lisible", () => {
  //  Un message d'il y a six mois peut nommer un objet qui n'est plus
  //  en vente. « objet 999999 » n'est pas joli, mais c'est honnête —
  //  et ça ne casse pas la carte.
  const lu = lireLaCommande(
    "achat",
    ecrireUnPanier([{ objetId: 999999, quantite: 1 }]),
    CATALOGUE,
  );
  assertEquals(lu?.articles[0].nom, "objet 999999");
  assertEquals(lu?.articles[0].slug, null);
});

Deno.test("un achat ne se lit pas comme une vente, ni l'inverse", () => {
  //  LES DEUX RAYONS VIVENT DANS LE MÊME SUJET depuis le 8 décembre, et
  //  un même message peut porter les deux blocs. Les confondre
  //  afficherait une vente à la place d'un achat — et le prix serait
  //  divisé par deux sous les yeux du joueur.
  const deux = `${ecrireUnPanier([{ objetId: 990001, quantite: 1 }])}\n${
    ecrireUneVente([{ objetId: 990020, quantite: 2 }])
  }`;
  assertEquals(lireLaCommande("achat", deux, CATALOGUE)?.total, 200);
  assertEquals(lireLaCommande("vente", deux, CATALOGUE)?.total, 300);
});

Deno.test("un bloc illisible ne se dessine pas", () => {
  //  Le serveur le refusera avec sa raison. Deviner à sa place
  //  afficherait une commande qui ne partira jamais.
  assertEquals(lireLaCommande("achat", "[[WM-PANIER:]]", CATALOGUE), null);
  assertEquals(lireLaCommande("achat", "[[WM-PANIER:nawak]]", CATALOGUE), null);
});

// ── LE REÇU : L'ALLER-RETOUR ────────────────────────────────────────
//
//  C'EST LE TEST QUI TIENT LES DEUX BOUTS. Le reçu est écrit par le
//  serveur (`src/application/recu.ts`) et relu par le navigateur. Les
//  deux ne se parlent que par la forme du texte : le jour où l'un
//  bouge, c'est ici que ça tombe.

const RECU = {
  pseudo: "Jake Dalziel",
  lignes: [
    { objetId: 990001, nom: "Poké Ball", quantite: 3, prix: 200, sousTotal: 600 },
    { objetId: 990022, nom: "Hyper Potion", quantite: 1, prix: 1200, sousTotal: 1200 },
  ],
  total: 1800,
  solde: 12300,
};

Deno.test("ce que le serveur écrit pour un achat, le navigateur le relit", () => {
  const lu = lireUnRecu(redigerLeRecu(RECU, "WM-RJCE-VCX"));
  assertEquals(lu?.sorte, "achat");
  //  LE PSEUDO EST EN CAPITALES DANS LE REÇU : c'est le serveur qui les
  //  pose, et on relit ce qui est écrit, pas ce qu'on aurait voulu.
  assertEquals(lu?.pseudo, "JAKE DALZIEL");
  //  LE REÇU RELU N'A PAS D'IDENTIFIANTS : le texte n'en porte pas, et
  //  en inventer donnerait l'illusion qu'on sait de quel objet il
  //  s'agit. Le nom suffit pour dessiner.
  assertEquals(lu?.lignes, RECU.lignes.map(({ objetId: _, ...reste }) => reste));
  assertEquals(lu?.total, 1800);
  assertEquals(lu?.solde, 12300);
  assertEquals(lu?.code, "WM-RJCE-VCX");
});

Deno.test("et pour une vente, avec son REPRIS POUR", () => {
  const lu = lireUnRecu(redigerLeRecuDeVente(RECU, "WM-ABCD-EFG"));
  assertEquals(lu?.sorte, "vente");
  assertEquals(lu?.total, 1800);
  assertEquals(lu?.solde, 12300);
  assertEquals(lu?.lignes.length, 2);
});

Deno.test("les milliers se relisent, espace insécable comprise", () => {
  //  `toLocaleString("fr-FR")` pose une insécable ÉTROITE (U+202F). Une
  //  expression qui ne la connaît pas ne relit aucun nombre au-dessus
  //  de mille — et tous les totaux le sont.
  const lu = lireUnRecu(
    redigerLeRecu({ ...RECU, total: 1234567, solde: 7654321 }, "WM-X-Y"),
  );
  assertEquals(lu?.total, 1234567);
  assertEquals(lu?.solde, 7654321);
});

Deno.test("un refus n'est pas un reçu", () => {
  assertEquals(
    lireUnRecu(redigerLeRefusDeCommande("Jake", "Il te manque 200 ₽.", "WM-Z")),
    null,
  );
});

Deno.test("un message ordinaire n'est pas un reçu", () => {
  assertEquals(lireUnRecu("TOTAL : 300 ₽ dans mon RP, j'adore."), null);
});

Deno.test("un reçu cité sans son code ne se redessine pas", () => {
  //  Quelqu'un qui cite un reçu en coupe souvent la fin. Sans code, on
  //  ne sait pas de quelle commande on parle : on laisse le texte.
  const entier = redigerLeRecu(RECU, "WM-RJCE-VCX");
  const coupe = entier.split("\n").filter((l) => !l.startsWith("CODE :")).join("\n");
  assertEquals(lireUnRecu(coupe), null);
});

// ── LE REFUS ────────────────────────────────────────────────────────

Deno.test("UN REFUS FAUTE D'ARGENT DIT LES DEUX NOMBRES, tel que la base l'écrit", () => {
  const lu = lireUnRefus(
    redigerLeRefusDeCommande(
      "Jake Dalziel",
      "Le panier coûte 3000 ₽ et il reste 30 ₽.",
      "WM-R7DU-QVH",
    ),
  );
  assertEquals(lu?.pseudo, "JAKE DALZIEL");
  assertEquals(lu?.argent, { cout: 3000, solde: 30 });
  assertEquals(lu?.consigne.startsWith("Rien n'a été débité"), true);
  assertEquals(lu?.code, "WM-R7DU-QVH");
});

Deno.test("LA PHRASE DU REFUS EST BIEN CELLE DE LA MIGRATION", async () => {
  //  Si la base change sa phrase, la carte perd ses nombres sans bruit.
  const sql = await Deno.readTextFile(
    new URL(
      "../../supabase/migrations/0015_deux_appels_ne_levent_plus.sql",
      import.meta.url,
    ),
  );
  assertEquals(sql.includes("'Le panier coûte %s ₽ et il reste %s ₽.'"), true);
});

Deno.test("une autre raison se garde mot pour mot, sans nombres inventés", () => {
  const lu = lireUnRefus(
    redigerLeRefusDeCommande("Jake", "Master Ball n'est pas en vente.", "WM-Z"),
  );
  assertEquals(lu?.raison, "Master Ball n'est pas en vente.");
  assertEquals(lu?.argent, null);
});

Deno.test("un panier illisible a son propre titre", () => {
  const lu = lireUnRefus(redigerLePanierIllisible("Jake", "Le bloc est coupé.", "WM-Z"));
  assertEquals(lu?.titre, "Le panier est illisible");
  assertEquals(lu?.raison, "Le bloc est coupé.");
});

Deno.test("ni un reçu, ni un refus cité sans son code, ne sont un refus", () => {
  assertEquals(lireUnRefus(redigerLeRecu(RECU, "WM-RJCE-VCX")), null);
  const coupe = redigerLeRefusDeCommande("Jake", "Non.", "WM-Z")
    .split("\n").filter((l) => !l.startsWith("CODE :")).join("\n");
  assertEquals(lireUnRefus(coupe), null);
});
