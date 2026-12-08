import { assertEquals } from "@std/assert";
import {
  ecrireUneVente,
  prixDeRevente,
  sansVentes,
  totalDeLaVente,
  venteDe,
} from "./revente.ts";
import { panierDe } from "./panier.ts";

Deno.test("LA MOITIÉ DU PRIX D'ACHAT, ARRONDIE VERS LE BAS", () => {
  assertEquals(prixDeRevente(300), 150);
  assertEquals(prixDeRevente(200), 100);
  //  Un prix impair : la boutique ne paie jamais plus que la moitié.
  assertEquals(prixDeRevente(1201), 600);
});

Deno.test("CE QUI N'A PAS DE PRIX D'ACHAT NE SE REVEND PAS", () => {
  //  Les quinze fossiles, les cinq bons et tout ce qui est hors
  //  boutique portent `prix` nul — c'est la seule règle, et elle
  //  couvre les trois exceptions voulues le 8 décembre.
  assertEquals(prixDeRevente(null), null);
});

Deno.test("UN OBJET À UN POKÉDOLLAR NE SE REVEND PAS NON PLUS", () => {
  //  La moitié de 1 fait 0 : « vendu » pour zéro, c'est un objet
  //  qu'on perd en croyant le vendre.
  assertEquals(prixDeRevente(1), null);
  assertEquals(prixDeRevente(0), null);
});

Deno.test("LE BLOC S'ÉCRIT ET SE RELIT", () => {
  const bloc = ecrireUneVente([{ objetId: 990001, quantite: 3 }]);
  assertEquals(bloc, "[[WM-REVENTE:990001x3]]");
  assertEquals(venteDe(`je vends ça ${bloc}`), {
    type: "vente",
    lignes: [{ objetId: 990001, quantite: 3 }],
  });
});

Deno.test("SANS BLOC, IL N'Y A PAS DE VENTE", () => {
  assertEquals(venteDe("bonjour").type, "aucune");
});

Deno.test("UN BLOC DE VENTE N'EST PAS UN PANIER, ET RÉCIPROQUEMENT", () => {
  //  LA RÈGLE QUI COMPTE. Les deux blocs vivent dans le même message,
  //  sous le même catalogue : si l'un se lisait comme l'autre, vendre
  //  ferait acheter. Le préfixe les sépare, et ce test le garde.
  const vente = ecrireUneVente([{ objetId: 990001, quantite: 2 }]);
  assertEquals(panierDe(vente).type, "aucun");
  assertEquals(venteDe("[[WM-PANIER:990001x2]]").type, "aucune");
});

Deno.test("LES DEUX BLOCS COHABITENT DANS UN MÊME MESSAGE", () => {
  const texte = "j'achète et je vends\n[[WM-PANIER:990001x1]]\n[[WM-REVENTE:990020x2]]";
  assertEquals(panierDe(texte), {
    type: "panier",
    lignes: [{ objetId: 990001, quantite: 1 }],
  });
  assertEquals(venteDe(texte), {
    type: "vente",
    lignes: [{ objetId: 990020, quantite: 2 }],
  });
});

Deno.test("LES DOUBLONS S'ADDITIONNENT, COMME POUR LE PANIER", () => {
  assertEquals(venteDe("[[WM-REVENTE:990001x2;990001x3]]"), {
    type: "vente",
    lignes: [{ objetId: 990001, quantite: 5 }],
  });
});

Deno.test("LES BORNES SONT CELLES DE L'ACHAT", () => {
  //  Elles sont partagées par construction : si la vente acceptait ce
  //  que l'achat refuse, le dédoublement de ligne contournerait la
  //  borne du côté le moins surveillé.
  const trop = venteDe("[[WM-REVENTE:990001x60;990001x60]]");
  assertEquals(trop.type, "illisible");
});

Deno.test("UN BLOC VIDE PARLE DE VENTE, PAS DE PANIER", () => {
  const lu = venteDe("[[WM-REVENTE:]]");
  assertEquals(lu.type, "illisible");
  assertEquals(lu.type === "illisible" ? lu.motif : "", "la vente est vide");
});

Deno.test("LE TEXTE SE NETTOIE SANS TOUCHER AU PANIER", () => {
  const texte = "mot [[WM-PANIER:990001x1]] [[WM-REVENTE:990020x2]] fin";
  assertEquals(sansVentes(texte), "mot [[WM-PANIER:990001x1]]  fin");
});

Deno.test("LE TOTAL SE CALCULE SUR LE CATALOGUE DONNÉ", () => {
  const catalogue = new Map([[990001, 200], [990020, 300], [991001, null]]);
  assertEquals(
    totalDeLaVente([
      { objetId: 990001, quantite: 3 },
      { objetId: 990020, quantite: 1 },
    ], catalogue),
    100 * 3 + 150,
  );
  //  Un fossile glissé dans la vente ne rapporte rien ici : c'est le
  //  serveur qui refusera, l'écran ne fait qu'annoncer.
  assertEquals(totalDeLaVente([{ objetId: 991001, quantite: 5 }], catalogue), 0);
  //  Un objet absent du catalogue non plus.
  assertEquals(totalDeLaVente([{ objetId: 42, quantite: 5 }], catalogue), 0);
});
