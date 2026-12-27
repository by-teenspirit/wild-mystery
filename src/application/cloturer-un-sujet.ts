// ════════════════════════════════════════════════════════════════════
//  src/application/cloturer-un-sujet.ts
//  Tâche 2 de la relève.
//
//  Ce cas d'usage ORCHESTRE. Il ne calcule rien : le verdict vient du
//  domaine (`evaluerCloture`), l'application vient de la base en une
//  transaction. Lui se contente de rassembler, d'appeler dans le bon
//  ordre, et d'écrire ce qu'il faut dans le sujet.
//
//  La règle qu'il fait respecter : TOUT est versé d'un coup, ou RIEN.
//  Il suffit qu'un seul joueur d'un multi n'ait pas ses balls pour que
//  la clôture entière soit refusée. C'est voulu : un RP se clôt à
//  plusieurs ou pas du tout.
// ════════════════════════════════════════════════════════════════════

import { type Badge, gainsAvecAvantages } from "./avantages.ts";
import { evaluerCloture, type Manque, type Verdict } from "../domaine/cloture.ts";
import { codeDepuisEmpreinte } from "../domaine/code.ts";
import { type LigneDeBilan, redigerLeBilan, redigerLeRefus } from "./bilan.ts";
import type { AdresseDUnObjet, CarteDesVignettes } from "./vignette-objet.ts";
import type {
  AdressesDObjets,
  Avantages,
  Catalogue,
  Cloture,
  EtatDuJeu,
  PosteurSurForum,
  Registre,
  Signataire,
  Versement,
  VignettesDObjets,
} from "./ports.ts";

export type DemandeDeCloture = {
  readonly sujetId: number;
  readonly demandeurId: string;
  readonly demandeurPseudo: string;
};

export type Resultat =
  | {
    readonly issue: "close";
    readonly code: string;
    readonly versements: readonly Versement[];
  }
  | { readonly issue: "deja close" }
  | { readonly issue: "refusee"; readonly manques: ReadonlyMap<string, readonly Manque[]> };

export class ClotureEchouee extends Error {
  readonly raison: unknown;

  constructor(raison: unknown) {
    super(`La base a refusé la clôture : ${String(raison)}`);
    this.name = "ClotureEchouee";
    this.raison = raison;
  }
}

export class CloturerUnSujet {
  constructor(
    private readonly registre: Registre,
    private readonly jeu: EtatDuJeu,
    private readonly cloture: Cloture,
    private readonly forum: PosteurSurForum,
    private readonly catalogue: Catalogue,
    private readonly signataire: Signataire,
    /** La racine du dépôt, pour l'adresse des sprites du bilan.
     *
     *  ── ELLE MANQUAIT, ET LE BILAN PASSAIT SON CODE À LA PLACE ────
     *
     *  `redigerLeBilan(lignes, racine)` recevait `codeDuSujet` en
     *  second argument. Les sprites du bilan posté demandaient donc
     *  « WM-XXXXXXX/assets/sprites-figes/forum/359.png » — une
     *  adresse relative, résolue contre le domaine du forum, donc un
     *  404 à chaque fois.
     *
     *  Personne ne l'a vu parce que les images portent `alt=""` : une
     *  image cassée sans texte de remplacement ne laisse rien à
     *  l'écran, pas même une icône. « Dans les deux bilans, je
     *  voudrais afficher les sprites des pokémons » — 3 décembre. Ils
     *  y étaient, ils ne s'affichaient pas.
     *
     *  ELLE PASSE PAR LE CONSTRUCTEUR, comme pour les trois autres
     *  tâches qui composent un message : la base ne sait pas où le
     *  dépôt est servi, et elle ne doit pas le savoir.
     *
     *  FACULTATIVE pour ne pas casser la poignée de tests qui
     *  construisent cette classe — sans elle, le bilan s'écrit sans
     *  sprites, ce qui est l'état d'avant. */
    private readonly racine: string = "",
    /** La carte des vignettes d'objet (`data/vignettes-objets.json`).
     *
     *  « Je voudrais afficher les sprites […] de ce que j'ai trouvé
     *  au sol, de ce que j'ai dans mon sac, de ce que j'ai
     *  consommé. » Les images d'objets ne sont pas chez nous : il
     *  faut savoir où elles sont et lesquelles existent. */
    //
    //  OU LE COMPOSEUR ENTIER (22 décembre) : la carte seule ne connaît
    //  pas `img/fossiles/`, et un morceau de fossile sortait sans image
    //  du bilan posté. La relève passe le composeur.
    private readonly vignettes: VignettesDObjets | AdressesDObjets | null = null,
    /** Malin et Doux (0183) : ce qu'ils ajoutent aux gains. */
    private readonly avantages: Avantages | null = null,
  ) {}

  async executer(demande: DemandeDeCloture): Promise<Resultat> {
    const { sujetId, demandeurPseudo } = demande;

    if (await this.cloture.deja(sujetId)) return { issue: "deja close" };

    //  ── UN SUJET SANS REGISTRE SE CLÔT AUSSI ─────────────────────────
    //
    //  « Corrige » — 23 décembre, /t1027 : un `[cloture]` posté dans un
    //  sujet où rien n'est inscrit au registre ne recevait AUCUNE réponse.
    //  Cette fonction rendait « rien a clore » et la relève se taisait.
    //  Pire, le sujet restait « en cours » pour toujours : un RP n'est
    //  compté clôturé que s'il a sa ligne dans `cloture` (0073), et c'est
    //  ce compte que lisent les paliers et les médailles. Un RP d'écriture
    //  pure, sans fouille ni rencontre, ne pouvait donc jamais finir.
    //
    //  Le sujet se clôt maintenant au nom de celui qui le demande, sans
    //  rien verser, et le bilan le dit : « Rien à verser pour ce sujet. »
    //  C'est le cas déjà couvert d'un registre présent mais vide d'effets ;
    //  la base reçoit un versement à effets nuls, qu'elle accepte.
    const inscrits = await this.registre.joueursDuSujet(sujetId);
    const joueurs = inscrits.length === 0 ? [demande.demandeurId] : inscrits;

    // On évalue TOUT LE MONDE avant de décider quoi que ce soit : un
    // joueur en règle ne doit pas être versé si son partenaire ne l'est
    // pas.
    const verdicts = new Map<string, Verdict>();
    for (const joueurId of joueurs) {
      const lignes = await this.registre.lignesDuSujet(sujetId, joueurId);
      const etat = await this.jeu.etatDe(joueurId);
      verdicts.set(joueurId, evaluerCloture(lignes, etat));
    }

    const manques = new Map<string, readonly Manque[]>();
    for (const [joueurId, v] of verdicts) {
      if (!v.possible) manques.set(joueurId, v.manques);
    }

    const codeDuSujet = codeDepuisEmpreinte(
      await this.signataire.empreinte(`cloture|${sujetId}|${joueurs.join(",")}`),
    );

    if (manques.size > 0) {
      // Un refus ne change rien en base : on le poste directement, et s'il
      // n'part pas, la relève repassera — le sujet n'est pas clos.
      await this.forum.repondre(
        sujetId,
        demandeurPseudo,
        redigerLeRefus(await this.manquesLisibles(manques), codeDuSujet),
        codeDuSujet,
      );
      return { issue: "refusee", manques };
    }

    const versements: Versement[] = [];
    //  LES AVANTAGES SE COMPTENT APRÈS LE VERDICT : un bonus ne doit
    //  jamais rendre possible une clôture qui ne l'est pas. Un groupe
    //  illisible n'arrête rien, chacun reçoit alors ses gains ordinaires.
    const presents = await this.avantages?.duSujet(sujetId).catch(() => []) ?? [];
    const badges = new Map<string, readonly Badge[]>();
    for (const [joueurId, v] of verdicts) {
      if (!v.possible) continue;
      const g = gainsAvecAvantages(v.effets, joueurId, presents);
      badges.set(joueurId, g.badges);
      versements.push({ joueurId, effets: g.effets });
    }

    const bilan = redigerLeBilan(
      await this.lignesDeBilan(versements, badges),
      this.racine,
      //  DEMANDÉE ICI ET PAS AU MONTAGE : la lecture passe par le
      //  réseau, et un fichier d'images qui ne répond pas ne doit pas
      //  empêcher une clôture. Le port rend `null`, le bilan s'écrit
      //  sans vignettes.
      await this.images(),
    );

    try {
      // Le bilan entre en base AVEC la clôture, dans la même transaction.
      await this.cloture.appliquer(
        sujetId,
        versements,
        codeDuSujet,
        bilan,
        demandeurPseudo,
      );
    } catch (erreur) {
      // La base a dit non. On ne poste rien : le registre est intact,
      // la relève repassera dans cinq minutes.
      throw new ClotureEchouee(erreur);
    }

    // ── ET ON NE POSTE PAS ICI ───────────────────────────────────────
    //  Le bilan est en base, dans la file. C'est `PosterLesBilans` qui le
    //  publie, et elle seule.
    //
    //  POURQUOI, alors qu'on postait ici le 2 octobre au matin. Parce que
    //  publier des deux endroits demandait de marquer le bilan comme posté
    //  des deux endroits — et ça a été oublié. Résultat : un bilan publié
    //  restait en file, et la relève le republiait à chaque passage. Seul
    //  le filet du marqueur l'a évité, et un filet n'est pas une
    //  architecture.
    //
    //  Le joueur n'attend pas pour autant : la fonction Edge lance
    //  `PosterLesBilans` APRÈS ce parcours, donc le bilan part dans le même
    //  passage, quelques secondes plus tard.
    return { issue: "close", code: codeDuSujet, versements };
  }

  /** Ce que chaque joueur emporte, avec des noms lisibles. */
  private async lignesDeBilan(
    versements: readonly Versement[],
    badges: ReadonlyMap<string, readonly Badge[]>,
  ): Promise<readonly LigneDeBilan[]> {
    const lignes: LigneDeBilan[] = [];
    for (const v of versements) {
      const avant = await this.jeu.etatDe(v.joueurId);
      const e = v.effets;

      //  ── NOMMER LES POKÉMON QUI ONT GAGNÉ DE L'EXPÉRIENCE ────────
      //
      //  `xpParPokemon` EST INDEXÉE PAR IDENTIFIANT — `cloture.ts`
      //  ligne 16. Cette ligne recopiait la clé telle quelle, et le
      //  bilan écrivait « EXPÉRIENCE : 3f2a7c1e-… +48 ». Le décor du
      //  test écrivait un nom là où l'appelant passe un UUID, donc
      //  aucun test ne pouvait le dire.
      //
      //  UN SEUL APPEL POUR TOUTE LA LISTE : un bilan à quatre joueurs
      //  ferait sinon douze allers-retours par clôture.
      const nommes = await this.jeu.pokemonNommes([...e.xpParPokemon.keys()]);

      lignes.push({
        pseudo: await this.jeu.pseudoDe(v.joueurId),
        captures: await Promise.all(e.captures.map(async (c) => ({
          nom: await this.catalogue.nomEspece(c.especeId),
          especeId: c.especeId,
          niveau: c.niveau,
          ...(c.sexe === undefined ? {} : { sexe: c.sexe }),
        }))),
        croisees: await Promise.all(
          e.especesCroisees.map(async (id) => ({
            nom: await this.catalogue.nomEspece(id),
            especeId: id,
          })),
        ),
        experience: [...e.xpParPokemon].map(([pokemonId, gain]) => {
          const n = nommes.get(pokemonId);
          return {
            //  SON SURNOM S'IL EN A UN, et l'espèce sinon — la même
            //  règle que la fiche de combat. Un Pokémon effacé entre
            //  le registre et la clôture n'est pas dans la table : on
            //  le dit, plutôt que d'écrire son identifiant.
            nom: n === undefined ? "un Pokémon relâché depuis" : (n.surnom ?? n.nom),
            especeId: n?.especeId ?? null,
            gain,
          };
        }),
        //  L'IDENTIFIANT TRAVERSE, et c'est par lui que le bilan
        //  retrouve la vignette : la carte des images est rangée par
        //  identifiant, parce que le registre compte comme ça.
        ajoutes: await Promise.all(
          [...e.objetsAjoutes].map(async ([id, quantite]) => ({
            objet: await this.catalogue.nomObjet(id),
            quantite,
            objetId: id,
          })),
        ),
        consommes: await Promise.all(
          [...e.objetsConsommes].map(async ([id, quantite]) => ({
            objet: await this.catalogue.nomObjet(id),
            quantite,
            objetId: id,
          })),
        ),
        pokedollarsAvant: avant.pokedollars,
        pokedollarsApres: avant.pokedollars + e.pokedollars,
        ...(e.oeufs.length > 0 ? { oeufs: e.oeufs.length } : {}),
        badges: badges.get(v.joueurId) ?? [],
      });
    }
    return lignes;
  }

  /** Les images du bilan : le composeur s'il y en a un, la carte
   *  sinon, et rien si la lecture tombe. */
  private async images(): Promise<CarteDesVignettes | AdresseDUnObjet | null> {
    const v = this.vignettes;
    if (v === null) return null;
    try {
      return "composer" in v ? await v.composer() : await v.carte();
    } catch {
      return null;
    }
  }

  private async manquesLisibles(
    manques: ReadonlyMap<string, readonly Manque[]>,
  ): Promise<readonly { pseudo: string; manques: readonly string[] }[]> {
    const sortie: { pseudo: string; manques: readonly string[] }[] = [];
    for (const [joueurId, liste] of manques) {
      sortie.push({
        // Le pseudo, pas l'identifiant : un joueur ne doit pas lire un
        // UUID pour savoir que c'est de lui qu'on parle.
        pseudo: await this.jeu.pseudoDe(joueurId),
        manques: await Promise.all(liste.map((m) => this.direLeManque(m))),
      });
    }
    return sortie;
  }

  private async direLeManque(m: Manque): Promise<string> {
    if (m.quoi === "objet") {
      const nom = await this.catalogue.nomObjet(m.objetId);
      return `${m.demande} × ${nom}, et il n'en reste ${m.disponible}`;
    }
    if (m.quoi === "place") {
      return `${m.demande} places en boîte, et il n'y en a ${m.disponible}`;
    }
    return `${m.demande} ₽, et il n'y en a ${m.disponible}`;
  }
}
