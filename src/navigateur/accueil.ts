// ════════════════════════════════════════════════════════════════════
//  src/navigateur/accueil.ts
//
//  Ce que le bloc d'accueil affiche, lu dans `data/accueil.json`.
//
//  AUCUN DOM ICI. Ce fichier décide ce qui s'affiche et ce qui est
//  écarté ; `module-accueil.ts` le dessine. La séparation n'est pas une
//  politesse d'architecture : c'est ce qui permet de tester les sept
//  blocs sans navigateur, et ils ont chacun une règle d'écart.
//
//  ── LA RÈGLE, UNE FOIS POUR TOUTES : ON N'INVENTE RIEN ──────────────
//
//  Une entrée incomplète n'est jamais complétée. Elle est soit écartée,
//  soit affichée dans l'état, selon ce que son absence coûte :
//
//  · **une URL vide ne devient pas un lien.** Un `<a>` sans adresse
//    recharge la page et ne dit pas pourquoi. Le texte reste, en gris :
//    Callista VOIT ce qui lui manque, et un visiteur ne clique pas dans
//    le vide ;
//  · **une entrée sans texte disparaît.** Un partenaire sans nom, une
//    actualité sans titre : il n'y a rien à montrer, et une puce vide
//    dans une liste ressemble à un défaut d'affichage ;
//  · **une image absente n'est pas remplacée.** Pas de silhouette grise,
//    pas d'image par défaut : l'avatar manquant laisse un rond vide, qui
//    se remarque.
//
//  Le fichier entier illisible rend un accueil VIDE, et le module ne
//  dessine alors rien du tout — le bloc de repli collé dans le panneau
//  reste à l'écran. C'est le bon comportement : mieux vaut la version
//  sans JavaScript qu'une moitié de page.
// ════════════════════════════════════════════════════════════════════

/** Un lien : un texte, et une adresse qui peut manquer. */
export type Lien = {
  readonly texte: string;
  /** Vide quand elle n'est pas encore renseignée. Le module n'en fait
   *  alors pas un `<a>`. */
  readonly url: string;
};

export type Contexte = {
  readonly titre: string;
  readonly chapo: string;
  readonly paragraphes: readonly string[];
  readonly lien: Lien | null;
};

export type Partenaire = {
  readonly nom: string;
  readonly url: string;
  /** Une image propre au partenaire. Sans elle, c'est l'étoile de la
   *  maquette qui sert — elle est dessinée, pas téléchargée. */
  readonly image: string;
};

export type Vote = {
  readonly nom: string;
  readonly url: string;
  readonly image: string;
};

export type MembreDuStaff = {
  readonly pseudo: string;
  readonly role: string;
  readonly profil: string;
  readonly avatar: string;
  /** Les comptes du membre, taggués `@` sous son pseudo.
   *
   *  C'ÉTAIT UNE LISTE DE NOMS, C'EST UNE LISTE DE COMPTES. Les noms
   *  seuls ne menaient nulle part : on lisait « Elijah Springsteen »
   *  sans pouvoir aller le voir. Demandé le 8 octobre.
   *
   *  Un nom simple reste accepté dans le fichier — il devient un
   *  `@nom` sans adresse, et la règle du reste du bloc s'applique : pas
   *  de `<a>` sans URL. */
  readonly personnages: readonly Lien[];
  /** « Présente », « Absente jusqu'au 3 », … Texte libre : c'est une
   *  phrase que le staff écrit, pas un état que le code connaît. */
  readonly presence: string;
};

export type Actualite = {
  readonly date: string;
  readonly titre: string;
  /** ÉVÉNEMENT, MISE À JOUR, ZONE, ANNONCE — en petites capitales dans
   *  la maquette, et c'est la feuille qui s'en charge. */
  readonly categorie: string;
  readonly url: string;
};

/** Une bulle de pré-lien. L'infobulle dit les trois choses que Callista
 *  a demandées le 7 octobre : le lien attendu, l'adresse du sujet, et
 *  qui l'attend. */
export type Prelien = {
  readonly personnage: string;
  readonly avatar: string;
  readonly lienAttendu: string;
  readonly auteur: string;
  readonly url: string;
};

/** Le gros bloc qui pousse vers les annexes.
 *
 *  « Un gros bloc qui contient un lien vers les annexes : c'est là que
 *  la personne va pouvoir découvrir tout l'univers du forum, donc faut
 *  le pousser à aller cliquer dessus » (9 novembre). Il remplace trois
 *  liens rapides qui pesaient le même poids qu'un bottin d'avatars. */
export type Decouvrir = {
  readonly surtitre: string;
  readonly titre: string;
  readonly texte: string;
  /** Le pokémon en transparence, à droite. Décoratif, et facultatif. */
  readonly image: string;
  readonly lien: Lien | null;
};

export type Accueil = {
  readonly contexte: Contexte | null;
  readonly decouvrir: Decouvrir | null;
  readonly liens: readonly Lien[];
  readonly partenaires: {
    readonly titre: string;
    readonly lien: Lien | null;
    readonly liste: readonly Partenaire[];
  };
  readonly votes: { readonly titre: string; readonly liste: readonly Vote[] };
  readonly staff: readonly MembreDuStaff[];
  readonly actualites: {
    readonly titre: string;
    readonly lien: Lien | null;
    readonly liste: readonly Actualite[];
  };
  readonly preliens: { readonly titre: string; readonly liste: readonly Prelien[] };
  readonly images: {
    readonly mascotte: string;
    readonly fond: string;
  };
  /*  IL Y A EU UN TROISIÈME CHAMP, `bandeauStaff`, ET IL A DISPARU LE
      7 OCTOBRE. C'était le dégradé derrière l'étiquette « Staff », un
      PNG de 99 × 318 sorti de la maquette — donc une image, donc une
      chose qui ne suit pas le thème : en sombre, le bandeau restait
      clair, seul bloc clair de toute la page.

      Le dégradé est maintenant peint par `14-accueil` à partir des
      jetons, et il n'y a plus rien à télécharger ni à tenir à jour. Un
      champ de données qui ne sert plus est un piège : on l'enlève
      plutôt que de le laisser traîner. */
};

/** L'accueil vide. Rendu quand le fichier est illisible, et c'est ce qui
 *  laisse le bloc de repli à l'écran. */
export const ACCUEIL_VIDE: Accueil = {
  contexte: null,
  decouvrir: null,
  liens: [],
  partenaires: { titre: "", lien: null, liste: [] },
  votes: { titre: "", liste: [] },
  staff: [],
  actualites: { titre: "", lien: null, liste: [] },
  preliens: { titre: "", liste: [] },
  images: { mascotte: "", fond: "" },
};

function objet(v: unknown): Record<string, unknown> | null {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? v as Record<string, unknown>
    : null;
}

function texte(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

function liste(v: unknown): readonly unknown[] {
  return Array.isArray(v) ? v : [];
}

/**
 * Une adresse, ou la chaîne vide.
 *
 * **CE N'EST PAS DE LA PARANOÏA.** Ce fichier est servi par GitHub
 * Pages et lu par un script qui tourne sur le forum : une adresse
 * `javascript:` y serait du code exécuté au clic, sur la page d'accueil,
 * pour tout le monde. On n'accepte donc que ce qui mène quelque part —
 * une adresse relative, ou `http(s)`.
 *
 * Même règle que `sourceDAvatar` dans `navigation.ts`, et pour la même
 * raison.
 */
export function adresse(brut: unknown): string {
  const u = texte(brut);
  if (u === "") return "";
  if (u.startsWith("/") || u.startsWith("./") || u.startsWith("#")) return u;
  if (/^https?:\/\//i.test(u)) return u;
  //  Tout le reste — `javascript:`, `data:`, `ftp:`, un schéma inventé —
  //  est écarté en silence : l'entrée s'affichera sans lien.
  return "";
}

function lienDepuis(v: unknown): Lien | null {
  const o = objet(v);
  if (o === null) return null;
  const t = texte(o.texte);
  //  Un lien sans texte n'a rien à afficher, même avec une adresse.
  return t === "" ? null : { texte: t, url: adresse(o.url) };
}

function contexteDepuis(v: unknown): Contexte | null {
  const o = objet(v);
  if (o === null) return null;
  const paragraphes = liste(o.paragraphes).map(texte).filter((p) => p !== "");
  const chapo = texte(o.chapo);
  //  Un contexte sans une ligne de texte est un bloc vide : on préfère
  //  ne pas le dessiner du tout.
  if (chapo === "" && paragraphes.length === 0) return null;
  return {
    titre: texte(o.titre) || "Contexte",
    chapo,
    paragraphes,
    lien: lienDepuis(o.lien),
  };
}

function partenairesDepuis(v: unknown): Accueil["partenaires"] {
  const o = objet(v) ?? {};
  return {
    titre: texte(o.titre),
    lien: lienDepuis(o.lien),
    liste: liste(o.liste).flatMap((b) => {
      const p = objet(b);
      if (p === null) return [];
      const nom = texte(p.nom);
      //  Un partenaire sans nom n'est pas affichable : son étoile serait
      //  un lien muet, que personne ne peut annoncer à voix haute.
      if (nom === "") return [];
      return [{ nom, url: adresse(p.url), image: adresse(p.image) }];
    }),
  };
}

function votesDepuis(v: unknown): Accueil["votes"] {
  const o = objet(v) ?? {};
  return {
    titre: texte(o.titre),
    liste: liste(o.liste).flatMap((b) => {
      const t = objet(b);
      if (t === null) return [];
      const nom = texte(t.nom);
      const url = adresse(t.url);
      //  UN BOUTON DE VOTE SANS ADRESSE N'EXISTE PAS. Contrairement au
      //  reste, on l'écarte : son seul contenu est une image, donc
      //  sans lien il ne reste qu'une vignette inerte.
      if (nom === "" || url === "") return [];
      return [{ nom, url, image: adresse(t.image) }];
    }),
  };
}

/** Un compte du staff, écrit en nom simple ou en couple nom + adresse.
 *
 *  LES DEUX FORMES SONT ACCEPTÉES parce que le fichier contient les
 *  deux : les personnages déjà associés à un compte du forum, et ceux
 *  qui ne le sont pas encore. Le second cas n'est pas une erreur, c'est
 *  l'état normal d'un forum qui ouvre — et il se dit à l'écran comme
 *  partout ailleurs ici : un texte, pas un `<a>` qui ne mène nulle
 *  part. */
function personnageDepuis(v: unknown): Lien[] {
  if (typeof v === "string") {
    const t = v.trim();
    return t === "" ? [] : [{ texte: t, url: "" }];
  }
  const o = objet(v);
  if (o === null) return [];
  //  `nom` ou `texte` : le fichier dit « nom » pour une personne, et le
  //  reste du modèle dit « texte ». On lit les deux plutôt que
  //  d'imposer au fichier un mot qui n'est pas le sien.
  const t = texte(o.nom) || texte(o.texte);
  return t === "" ? [] : [{ texte: t, url: adresse(o.url) }];
}

function staffDepuis(v: unknown): readonly MembreDuStaff[] {
  return liste(v).flatMap((b) => {
    const m = objet(b);
    if (m === null) return [];
    const pseudo = texte(m.pseudo);
    if (pseudo === "") return [];
    return [{
      pseudo,
      role: texte(m.role),
      profil: adresse(m.profil),
      avatar: adresse(m.avatar),
      personnages: liste(m.personnages).flatMap(personnageDepuis),
      presence: texte(m.presence),
    }];
  });
}

/** La plus récente d'abord, quand les dates se comparent.
 *
 *  « Annonces dans les actualités : mettre la dernière actualité en
 *  premier. » — 3 décembre.
 *
 *  ── POURQUOI PAS SIMPLEMENT RETOURNER LA LISTE ────────────────────
 *
 *  Parce que ça suppose que le fichier soit écrit dans l'ordre
 *  chronologique, et rien ne l'y oblige. Une entrée ajoutée au mauvais
 *  endroit ressortirait au mauvais endroit, et personne ne verrait
 *  pourquoi.
 *
 *  ON TRIE DONC SUR LA DATE, et seulement si TOUTES se lisent comme un
 *  nombre — les dates d'aujourd'hui sont des années. Dès qu'une seule
 *  ne se lit pas, on garde l'ordre du fichier : un tri à moitié
 *  applicable range au hasard, ce qui est pire que de ne pas ranger.
 *
 *  LE TRI EST STABLE : deux entrées de la même année gardent leur
 *  ordre d'écriture. */
export function plusRecentesDAbord(
  liste: readonly Actualite[],
): readonly Actualite[] {
  const annees = liste.map((a) => Number(a.date.trim()));
  if (annees.some((n) => !Number.isFinite(n))) return liste;
  return liste
    .map((a, i) => ({ a, i, n: annees[i] }))
    .sort((x, y) => (y.n - x.n) || (x.i - y.i))
    .map((x) => x.a);
}

function actualitesDepuis(v: unknown): Accueil["actualites"] {
  const o = objet(v) ?? {};
  return {
    titre: texte(o.titre),
    lien: lienDepuis(o.lien),
    liste: plusRecentesDAbord(
      liste(o.liste).flatMap((b) => {
        const a = objet(b);
        if (a === null) return [];
        const titre = texte(a.titre);
        if (titre === "") return [];
        return [{
          date: texte(a.date),
          titre,
          categorie: texte(a.categorie).toLocaleUpperCase("fr"),
          url: adresse(a.url),
        }];
      }),
    ),
  };
}

function preliensDepuis(v: unknown): Accueil["preliens"] {
  const o = objet(v) ?? {};
  return {
    titre: texte(o.titre),
    liste: liste(o.liste).flatMap((b) => {
      const p = objet(b);
      if (p === null) return [];
      const personnage = texte(p.personnage);
      //  LE NOM DU PERSONNAGE EST LA SEULE CHOSE INDISPENSABLE : c'est
      //  lui qui nomme la bulle pour qui l'écoute. Le reste de
      //  l'infobulle peut manquer ligne à ligne.
      if (personnage === "") return [];
      return [{
        personnage,
        avatar: adresse(p.avatar),
        lienAttendu: texte(p.lienAttendu),
        auteur: texte(p.auteur),
        url: adresse(p.url),
      }];
    }),
  };
}

/** Le gros bloc, ou `null`.
 *
 *  SANS TITRE, PAS DE BLOC. Un pavé qui n'annonce rien n'appelle
 *  personne, et c'est tout ce qu'on lui demande. Le lien, lui, peut
 *  manquer : la carte reste lisible, et `lienOuTexte` rend un texte
 *  mort plutôt qu'un lien vers nulle part — même règle que partout
 *  ailleurs dans ce fichier.
 */
function decouvrirDepuis(v: unknown): Decouvrir | null {
  const o = objet(v);
  if (o === null) return null;
  const titre = texte(o.titre);
  if (titre === "") return null;
  return {
    surtitre: texte(o.surtitre),
    titre,
    texte: texte(o.texte),
    //  `adresse` et pas `texte` : l'image passe par le même filtre que
    //  les liens, donc un `javascript:` collé là ne devient pas un
    //  attribut `src`.
    image: adresse(o.image),
    lien: lienDepuis(o.lien),
  };
}

/** Tout le bloc d'accueil, lu et nettoyé. Ne lève jamais. */
export function accueilDepuis(brut: unknown): Accueil {
  const o = objet(brut);
  if (o === null) return ACCUEIL_VIDE;
  const images = objet(o.images) ?? {};
  return {
    contexte: contexteDepuis(o.contexte),
    decouvrir: decouvrirDepuis(o.decouvrir),
    liens: liste(o.liens).flatMap((l) => {
      const lien = lienDepuis(l);
      return lien === null ? [] : [lien];
    }),
    partenaires: partenairesDepuis(o.partenaires),
    votes: votesDepuis(o.votes),
    staff: staffDepuis(o.staff),
    actualites: actualitesDepuis(o.actualites),
    preliens: preliensDepuis(o.preliens),
    images: {
      mascotte: adresse(images.mascotte),
      fond: adresse(images.fond),
    },
  };
}

/** Vrai quand il n'y a RIEN à dessiner.
 *
 *  Le module s'en sert pour ne pas remplacer le bloc de repli par un
 *  panneau vide : une page d'accueil blanche est pire qu'une page
 *  d'accueil sans JavaScript. */
export function estVide(a: Accueil): boolean {
  return a.contexte === null &&
    a.decouvrir === null &&
    a.liens.length === 0 &&
    a.partenaires.liste.length === 0 &&
    a.votes.liste.length === 0 &&
    a.staff.length === 0 &&
    a.actualites.liste.length === 0 &&
    a.preliens.liste.length === 0;
}

/** Ce que l'infobulle d'une bulle de pré-lien annonce, ligne à ligne.
 *
 *  Trois choses, demandées par Callista le 7 octobre : le lien attendu
 *  avec l'autre personnage, l'adresse du pré-lien, et qui l'attend. On
 *  rend les lignes PRÉSENTES, pas des cases vides : une infobulle qui
 *  dit « attendu par : » suivi de rien fait douter du reste. */
export function lignesDUnPrelien(p: Prelien): readonly { cle: string; valeur: string }[] {
  const out: { cle: string; valeur: string }[] = [];
  if (p.lienAttendu !== "") out.push({ cle: "Lien attendu", valeur: p.lienAttendu });
  if (p.auteur !== "") out.push({ cle: "Attendu par", valeur: p.auteur });
  return out;
}

// ── la mise à l'échelle ─────────────────────────────────────────────

/** La largeur pour laquelle la composition est dessinée.
 *
 *  ── 1200 DEPUIS LE 30 OCTOBRE ──────────────────────────────────────
 *
 *  « La page d'accueil est toujours trop grande. » Elle faisait 1 292
 *  dans un forum de 1 200 : quarante-six pixels de débordement de
 *  chaque côté.
 *
 *  J'avais écarté cette valeur sans la vérifier, en croyant qu'il
 *  faudrait recomposer. Le calcul dit le contraire : la bande du haut
 *  demande 635 + 474 + 31 d'écart, soit 1 140, et un forum de 1 200
 *  offre 1 152 une fois le retrait du panneau retiré. Les deux bandes
 *  tiennent sans se replier, et aucune cote de la feuille 14 ne bouge.
 *
 *  C'est à 1 000 que la recomposition devenait nécessaire — pas à
 *  1 200.
 *
 *  Relevée sur le forum le 8 octobre : à 1 440 px de fenêtre, le bloc
 *  d'accueil fait 1 292. C'est la largeur que la maquette `390:3170`
 *  suppose, et toutes les cotes de la feuille 14 en dépendent — les
 *  474 du staff, les 396 des actualités, les 46 entre les pré-liens et
 *  les partenaires. */
export const LARGEUR_COMPOSITION = 1200;

/** En deçà, on ne réduit plus. */
export const ECHELLE_MIN = 0.1;
/** Au-delà, on n'agrandit plus. */
export const ECHELLE_MAX = 1.6;

/** De quel facteur réduire la composition pour qu'elle tienne.
 *
 *  ── POURQUOI LA PAGE D'ACCUEIL NE SE REPLIE PLUS ────────────────────
 *
 *  Demande de Callista du 8 octobre : « fais en sorte que la PA
 *  s'affiche pareil en mobile et en desktop ». Choix confirmé : la
 *  MÊME composition, en plus petit — et pas la même en empilé.
 *
 *  Ce que ça remplace : sept blocs qui se mettaient en colonne sous
 *  1 100 px, la carte des votes qui remontait en tête, la mascotte qui
 *  disparaissait, et les titres verticaux qui se recouchaient. Un
 *  téléphone voyait une autre page.
 *
 *  Maintenant il voit la même, réduite. C'est `zoom` qui s'en charge
 *  côté feuille — et pas `transform: scale()`, qui laisserait dans le
 *  flux un trou de la hauteur d'origine : `zoom` met la MISE EN PAGE à
 *  l'échelle, donc le bloc occupe vraiment sa place réduite.
 *
 *  LE PRIX EST ASSUMÉ ET IL EST CONNU : à 390 px de large, le facteur
 *  vaut 0,28 et un texte de 13,5 px s'affiche à moins de 4. C'est le
 *  choix de Callista, pris en connaissance de cause.
 *
 *  La fonction est ici et pas dans le module parce que c'est une
 *  division et deux bornes, et que ce genre de calcul se trompe d'un
 *  sens sans qu'on le voie. */
export function echelleDeLAccueil(
  largeurDisponible: number,
  composition = LARGEUR_COMPOSITION,
): number {
  if (!Number.isFinite(largeurDisponible) || largeurDisponible <= 0) return 1;
  if (!Number.isFinite(composition) || composition <= 0) return 1;
  const brut = largeurDisponible / composition;
  return Math.min(ECHELLE_MAX, Math.max(ECHELLE_MIN, brut));
}
