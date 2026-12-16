import { assert, assertEquals } from "@std/assert";
import { aidesDepuis } from "./module-aide.ts";
import { configDepuis } from "./registre.ts";
import { carteDepuis } from "../../navigateur/carte.ts";
import { navigationDepuis } from "../../navigateur/navigation.ts";

// ════════════════════════════════════════════════════════════════════
//  Les derniers fichiers de données sans essai sur le vrai
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  Quatorze fichiers de `data/` sont lus par le navigateur. Neuf
//  avaient déjà un essai qui OUVRE LE VRAI FICHIER plutôt qu'un décor
//  écrit à la main ; cinq n'en avaient pas. Les voici.
//
//  J'EN AVAIS COMPTÉ DEUX. Mon relevé à la main ne cherchait que les
//  `lire("x.json")` des points d'entrée ; `carte.json`,
//  `navigation.json` et `repertoire-contenu.json` passent par un
//  `fetch` direct et m'avaient échappé. C'est la garde ci-dessous,
//  pas moi, qui les a trouvés — et c'est pour ça qu'elle existe.
//
//  CE QUE COÛTE UN DÉCOR ÉCRIT À LA MAIN, mesuré trois fois cette
//  semaine : il a la forme qu'on CROIT, pas celle que le fichier a.
//  `data/especes.json` porte un objet `{id: nom}` ; mon décor portait
//  un tableau de paires, l'essai passait au vert, et la pension
//  affichait « Pokémon niv. 20 » en production. Un essai qui ouvre le
//  vrai fichier n'a pas cette faiblesse : il échoue le jour où le
//  fichier change de forme, ce qui est exactement le jour où il faut
//  le savoir.
//
//  LA GARDE N° 47 REND LA RÈGLE OBLIGATOIRE pour les suivants : un
//  `lire("nouveau.json")` dans `js/` sans essai qui ouvre
//  `data/nouveau.json` fait tomber le garde-fou.
// ════════════════════════════════════════════════════════════════════

Deno.test("LA VRAIE CONFIGURATION SUPABASE SE LIT", async () => {
  const brut = JSON.parse(await Deno.readTextFile("data/supabase.json"));
  const config = configDepuis(brut);

  //  `null` VEUT DIRE « CARNET MORT » : sans configuration, aucun appel
  //  ne part. C'est le fichier le plus petit du lot et le plus coûteux
  //  à se tromper.
  assert(config !== null, "la vraie configuration est refusée par son propre lecteur");
  assert(config.url.startsWith("https://"), `url douteuse : ${config.url}`);
  assert(config.url.includes(".supabase.co"), `url douteuse : ${config.url}`);
  //  LA CLÉ PUBLIABLE EST PUBLIQUE PAR CONCEPTION — elle est bornée
  //  par RLS et vit dans le dépôt. On vérifie qu'elle est là et
  //  plausible, jamais sa valeur.
  assert(config.clePubliable.length > 20, "la clé publiable est trop courte pour être vraie");
});

Deno.test("LA VRAIE AIDE DU CARNET SE LIT, ET ELLE N'EST PAS VIDE", async () => {
  const brut = JSON.parse(await Deno.readTextFile("data/aide-carnet.json"));
  const aides = aidesDepuis(brut);

  //  ZÉRO AIDE N'EST PAS UNE ERREUR POUR LE LECTEUR — il rend une
  //  carte vide et la page se pose sans bulle. C'est précisément pour
  //  ça qu'il faut le mesurer ici : une faute de forme passerait
  //  inaperçue jusqu'à ce qu'un joueur cherche l'aide et n'en trouve
  //  aucune.
  assert(aides.size > 0, "le vrai fichier d'aide ne rend aucune aide");

  //  LES HUIT PAGES DU CARNET sont celles de son gabarit. Si une page
  //  est ajoutée sans son aide, c'est ici qu'on le voit.
  for (const [clef, aide] of aides) {
    assert(clef.trim() !== "", "une aide sans clef de page");
    assert(aide.titre.trim() !== "", `l'aide « ${clef} » n'a pas de titre`);
    assert(aide.aQuoi.trim() !== "", `l'aide « ${clef} » ne dit pas à quoi sert la page`);
    //  LES GESTES SONT LE CŒUR D'UNE AIDE : sans eux, la bulle dit à
    //  quoi sert la page et jamais quoi y faire.
    assert(aide.gestes.length > 0, `l'aide « ${clef} » ne liste aucun geste`);
  }
});

Deno.test("ET LES DEUX FICHIERS SONT DU JSON VALIDE", async () => {
  //  ÉVIDENT, ET C'EST LE BUT : une virgule en trop dans `data/` ne
  //  casse rien à la construction — le paquet se bâtit, la page se
  //  colle, et c'est le navigateur du joueur qui tombe.
  for (const nom of ["supabase.json", "aide-carnet.json"]) {
    const texte = await Deno.readTextFile(`data/${nom}`);
    assertEquals(typeof JSON.parse(texte), "object", `${nom} n'est pas un objet`);
  }
});

Deno.test("LA VRAIE CARTE DE RHODE SE LIT", async () => {
  const brut = JSON.parse(await Deno.readTextFile("data/carte.json"));
  const carte = carteDepuis(brut);

  //  `null` VEUT DIRE « PAS DE CARTE SUR L'INDEX ». Le lecteur rend
  //  `null` dès qu'un lieu n'a pas de quoi se dessiner, donc un seul
  //  lieu mal écrit efface la carte entière.
  assert(carte !== null, "la vraie carte est refusée par son propre lecteur");
  assert(carte.lieux.length > 0, "la vraie carte n'a aucun lieu");

  //  CHAQUE LIEU A DE QUOI SE PLACER ET SE CLIQUER. `forme` est
  //  facultative — les villes sont des épingles, pas des territoires —
  //  mais l'ancre et l'identifiant du forum ne le sont pas : sans
  //  ancre le lieu se dessine en (0,0), sans identifiant il ne mène
  //  nulle part.
  for (const lieu of carte.lieux) {
    assert(lieu.nom !== "", "un lieu de la vraie carte n'a pas de nom");
    assert(lieu.forumId > 0, `« ${lieu.nom} » n'a pas d'identifiant de forum`);
    assert(
      Number.isFinite(lieu.ancre.x) && Number.isFinite(lieu.ancre.y),
      `« ${lieu.nom} » n'a pas d'ancre : il se dessinera dans le coin`,
    );
    //  UNE ZONE SANS CONTOUR EST UNE ZONE INVISIBLE. Les villes et les
    //  ligues s'en passent, une zone non.
    if (lieu.type === "zone") {
      assert(
        typeof lieu.forme === "string" && lieu.forme !== "",
        `la zone « ${lieu.nom} » n'a pas de contour`,
      );
    }
  }
});

Deno.test("LA VRAIE NAVIGATION SE LIT, ET ELLE A DES LIENS", async () => {
  const brut = JSON.parse(await Deno.readTextFile("data/navigation.json"));
  const nav = navigationDepuis(brut);

  //  SANS LIENS, PAS DE BARRE DU TOUT : `poserLaNavigation` rend la
  //  barre à Forumactif et s'en va. Le forum garderait sa barre d'en
  //  haut et personne ne verrait d'erreur — c'est la panne la plus
  //  silencieuse du lot.
  assert(
    nav.liens.length > 0,
    "la vraie navigation ne donne aucun lien : la barre ne sera pas posée",
  );

  //  LE LECTEUR JETTE EN SILENCE ce qui n'a pas les trois champs. On
  //  compare donc ce qu'il a gardé à ce que le fichier annonce : un
  //  lien perdu en route veut dire un champ renommé.
  const annonces = Array.isArray(brut.liens) ? brut.liens.length : 0;
  assertEquals(
    nav.liens.length,
    annonces,
    `${
      annonces - nav.liens.length
    } lien(s) de la barre jetés par le lecteur (titre, clef ou adresse manquants)`,
  );

  for (const lien of nav.liens) {
    assert(lien.adresse !== null, `« ${lien.titre} » n'a pas d'adresse`);
  }
});

Deno.test("LE VRAI CADRE DU RÉPERTOIRE PORTE DES CLEFS QUE LE MODULE CONNAÎT", async () => {
  const brut = JSON.parse(await Deno.readTextFile("data/repertoire-contenu.json"));

  //  `remplacerLeRepertoire` ne regarde que ces deux clefs-là. Une
  //  troisième dans le fichier est du poids mort ; une clef renommée
  //  est une page collée qui ne se met plus jamais à jour, sans rien
  //  dire. On vérifie donc les deux sens.
  const CONNUES = ["grille", "bottins"];
  const clefs = Object.keys(brut);
  assert(clefs.length > 0, "le cadre du répertoire est vide");
  for (const clef of clefs) {
    assert(
      CONNUES.includes(clef),
      `« ${clef} » n'est lue par personne : remplacerLeRepertoire ne connaît que ${
        CONNUES.join(" et ")
      }`,
    );
  }

  //  LE MODULE COMPARE DES EMPREINTES pour ne pas tout réécrire à
  //  chaque chargement. Un fragment sans empreinte serait reposé à
  //  chaque fois, défilement et focus perdus avec lui.
  for (const [clef, valeur] of Object.entries(brut)) {
    assert(typeof valeur === "string" && valeur !== "", `« ${clef} » n'est pas un fragment`);
    assert(
      /data-wm-empreinte="[a-f0-9]+"/.test(valeur as string),
      `« ${clef} » n'a pas d'empreinte : il sera reposé à chaque chargement`,
    );
  }
});
