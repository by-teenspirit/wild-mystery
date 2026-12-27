// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/forumactif/membres.ts
//
//  Lire `/memberlist` — qui s'appelle comment, AUJOURD'HUI.
//
//  ── POURQUOI LA RELÈVE A BESOIN DE ÇA ──────────────────────────────
//
//  « J'ai découvert "personne n'a écrit" alors qu'Arceus a posté après
//  moi », 13 novembre. La cause n'était pas dans le carnet : la relève
//  cherche les RP par `/search?search_author=<pseudo>`, avec le pseudo
//  rangé dans `joueur.pseudo` — écrit UNE SEULE FOIS par `lier_compte`
//  et plus jamais relu.
//
//  Après un changement de pseudo, le forum ne trouve plus personne. La
//  recherche rend zéro sujet, `dernier_auteur` reste vide, et le carnet
//  affiche « personne n'a écrit » sur un sujet où quelqu'un venait de
//  répondre. Le carnet disait la vérité sur une donnée fausse.
//
//  Le correctif du carnet (`avecLePseudoDuForum`) répare les écrans, et
//  il ne pouvait pas réparer ça : la relève tourne côté serveur, sans
//  navigateur et sans session. C'est ici qu'elle apprend les noms.
//
//  ── POURQUOI LA LISTE, ET PAS `/u<id>` PAR PERSONNAGE ──────────────
//
//  `/u<id>` donnerait le pseudo d'un membre en une page. À trente
//  personnages, c'est trente pages de plus PAR PASSAGE, sur un
//  hébergement partagé dont on n'est pas propriétaires — la tâche 9 ne
//  tourne qu'une fois par heure précisément pour ça.
//
//  `/memberlist` les donne tous d'un coup. Mesurée le 16 novembre sur
//  le forum : 65 Ko, cinq membres, et `?start=50` répond 200 avec zéro
//  membre — la pagination existe et se laisse suivre.
//
//  ── L'ANATOMIE VIENT DU GABARIT, QUI EST DANS CE DÉPÔT ─────────────
//
//  `templates/memberlist_body` écrit, pour chaque ligne :
//
//      <a class="wm-membres__nom" href="{U_VIEWPROFILE}">{USERNAME}</a>
//
//  et `{USERNAME}` apporte sa propre enveloppe de couleur de groupe :
//
//      <span class="group-5 usr_grp_clr" style="color:#4C8A52">
//        <strong>Erin Kavanagh</strong></span>
//
//  On s'accroche donc à `wm-membres__nom`, qui est À NOUS et versionné
//  ici — pas à « un lien vers /u quelque part dans la page ». La barre
//  de navigation porte elle aussi un `/u<id>`, celui de la personne
//  connectée : le prendre renommerait le Maître du Jeu avec le pseudo
//  de tout le monde.
//
//  ── PAS DE DOMParser ───────────────────────────────────────────────
//
//  Comme `recherche.ts` : la fonction Edge tourne sur Deno, où
//  `DOMParser` n'existe pas sans dépendance, et une dépendance pour
//  lire deux champs par ligne est un paquet de plus à suivre.
// ════════════════════════════════════════════════════════════════════
import { decoderLesEntites } from "./recherche.ts";

/** `<a class="wm-membres__nom" href="/u5">…</a>`, bornée à la balise. */
const LIGNE =
  /<a[^>]*\bclass="[^"]*\bwm-membres__nom\b[^"]*"[^>]*\bhref="\/u(\d+)"[^>]*>([\s\S]*?)<\/a>/gi;

/** Les liens de pagination de la liste, tels que `{PAGINATION}` les pose. */
const PAGE = /<a[^>]*\bhref="([^"]*\/memberlist[^"]*\bstart=\d+[^"]*)"/gi;

/** Qui s'appelle comment, d'après une page de `/memberlist`.
 *
 *  LES DOUBLONS NE SONT PAS UNE ERREUR : la même page peut nommer un
 *  membre deux fois — une fois dans la ligne, une fois ailleurs si le
 *  gabarit change. Le dernier vu gagne, et c'est sans conséquence
 *  puisque c'est le même nom.
 *
 *  UN NOM VIDE EST ÉCARTÉ. Un `<a>` sans texte arrive quand le gabarit
 *  pose une image à la place du nom, et renommer quelqu'un « rien »
 *  serait pire que de le laisser vieux d'une heure. */
export function pseudosDeLaListe(code: string): Map<number, string> {
  const table = new Map<number, string>();
  for (const m of code.matchAll(LIGNE)) {
    const id = Number(m[1]);
    if (!Number.isInteger(id) || id <= 0) continue;
    //  ON ENLÈVE L'ENVELOPPE, PAS LE NOM : `{USERNAME}` arrive dans un
    //  `span` de couleur de groupe, souvent avec un `strong` dedans.
    const nom = decoderLesEntites(m[2].replace(/<[^>]*>/g, "")).trim();
    if (nom === "") continue;
    table.set(id, nom);
  }
  return table;
}

/** Combien de messages chacun a postés, d'après une page de `/memberlist`
 *  (27 décembre 2026, pour les médailles de messages).
 *
 *  LA DERNIÈRE COLONNE CHIFFRÉE DE LA LIGNE, et pas la première : quand
 *  les points sont activés dans le panneau, ils prennent une colonne de
 *  la même classe juste avant.
 *
 *  UN NOMBRE ILLISIBLE EST ABSENT, jamais zéro. */
export function messagesDeLaListe(code: string): Map<number, number> {
  const table = new Map<number, number>();
  for (const reste of code.split(/<li\b[^>]*\bclass="[^"]*\bwm-membres__ligne\b/i).slice(1)) {
    const ligne = reste.split(/<\/li>/i)[0];
    const id = /\bwm-membres__nom\b[^>]*\bhref="\/u(\d+)"/i.exec(ligne)?.[1];
    if (id === undefined) continue;
    const chiffres = [
      ...ligne.matchAll(
        /class="[^"]*\bwm-membres__col--chiffre\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi,
      ),
    ];
    const brut = chiffres.at(-1)?.[1].replace(/<[^>]*>/g, "").replace(
      /&nbsp;|[\s.,\u202f\u00a0]/g,
      "",
    );
    if (brut === undefined || !/^\d{1,9}$/.test(brut)) continue;
    table.set(Number(id), Number(brut));
  }
  return table;
}

/** Les adresses des pages suivantes, sans doublon et sans la courante.
 *
 *  On SUIT LES LIENS DU FORUM plutôt que de deviner un pas. Mesuré le
 *  16 novembre : `?start=50` répond 200 avec zéro membre, donc un pas
 *  deviné de 50 sauterait la moitié des membres si le forum en affiche
 *  25 par page. Les liens, eux, disent la vérité quelle que soit la
 *  taille de page réglée dans le panneau d'administration. */
export function pagesDeLaListe(code: string): string[] {
  const vues = new Set<string>();
  for (const m of code.matchAll(PAGE)) {
    const u = decoderLesEntites(m[1]);
    //  `start=0`, c'est la page qu'on vient de lire.
    if (/\bstart=0\b/.test(u)) continue;
    vues.add(u);
  }
  return [...vues];
}

// ── le groupe Administrateurs ───────────────────────────────────────
//
//  « Ça fonctionne en principe pour toutes les personnes qui font
//  partie du groupe "administrateur". » — 28 novembre 2026.
//
//  La page d'un groupe (`/g1-administrateurs`) liste ses membres, et
//  son gabarit est DANS CE DÉPÔT : `templates/groupcp_info_body`
//  écrit, pour chacun,
//
//      <a class="wm-groupe__nom" href="{member_row.U_VIEWPROFILE}">…</a>
//
//  et la même classe pour le modérateur du groupe. On s'accroche donc
//  à `wm-groupe__nom`, qui est à nous et versionné ici.
//
//  CE N'EST PAS UN DÉTAIL : relevé le 28 novembre, « tous les liens
//  vers /u quelque part dans la page » rendait SEPT entrées sur la
//  page du groupe, dont `/u4 · Voir mon profil` — le lien de la barre
//  latérale, c'est-à-dire la personne connectée. La relève se serait
//  donnée les droits elle-même.
//
//  ── LA LISTE DES MEMBRES NE SAIT PAS FILTRER ────────────────────────
//
//  Essayé le même jour : `/memberlist?mode=group&g=1` ignore le `g` et
//  rend tout le monde — huit membres au lieu de six, dont un qui n'est
//  pas administrateur. La page du groupe est la seule source juste.

/** `<a class="wm-groupe__nom" href="/u5">…</a>`, bornée à la balise. */
const MEMBRE_DU_GROUPE =
  /<a[^>]*\bclass="[^"]*\bwm-groupe__nom\b[^"]*"[^>]*\bhref="\/u(\d+)"[^>]*>([\s\S]*?)<\/a>/gi;

/** Qui est dans ce groupe, d'après sa page.
 *
 *  Même nettoyage que `pseudosDeLaListe` : `{USERNAME}` arrive dans une
 *  enveloppe de couleur de groupe, donc on retire les balises avant de
 *  lire le nom. */
export function membresDuGroupe(code: string): Map<number, string> {
  const gens = new Map<number, string>();
  for (const trouve of code.matchAll(MEMBRE_DU_GROUPE)) {
    const id = Number(trouve[1]);
    const nom = decoderLesEntites(trouve[2].replace(/<[^>]*>/g, "")).trim();
    if (Number.isInteger(id) && id > 0 && nom !== "") gens.set(id, nom);
  }
  return gens;
}

/** Le groupe Administrateurs. `/g1-` suffit : le forum complète le
 *  nom lui-même, donc un groupe renommé ne casse rien. */
export const GROUPE_ADMINISTRATEURS = 1;

/** `LecteurDesAdministrateurs`, branché sur une lecture CONNECTÉE.
 *
 *  ── IL LUI FAUT UNE SESSION ─────────────────────────────────────────
 *
 *  Relevé le 28 novembre : en invité, `/g1-administrateurs` répond 200,
 *  fait 54 Ko, et ne nomme **personne**. Elle ne refuse pas, elle ne
 *  redirige pas — elle rend la page vide de ce qui compte. Branchée sur
 *  le lecteur invité, la tâche aurait lu zéro administratrice à chaque
 *  passage, sans la moindre erreur.
 *
 *  D'où `lireConnectee`, qui passe par le compte de publication. Le
 *  Maître du Jeu est lui-même dans le groupe, donc il le voit. */
export class AdministrateursForumactif {
  constructor(
    private readonly lireConnectee: (chemin: string) => Promise<string>,
  ) {}

  async administrateursDuForum(): Promise<ReadonlyMap<number, string>> {
    //  UNE SEULE PAGE, PAS DE PAGINATION : la liste d'un groupe tient
    //  sur une page tant qu'il ne compte pas des centaines de membres,
    //  et un groupe d'administratrices qui en compterait des centaines
    //  serait un problème plus grave que celui-là.
    const page = await this.lireConnectee(`/g${GROUPE_ADMINISTRATEURS}-`);
    const gens = membresDuGroupe(page);

    //  ── UNE LISTE VIDE DOIT DIRE POURQUOI, 16 DÉCEMBRE ──────────────
    //
    //  `staff : LISTE_VIDE` criait à CHAQUE passage, toutes les cinq
    //  minutes, depuis des jours. Le message ne disait rien d'autre
    //  que « c'est vide » : impossible de savoir si la page n'avait pas
    //  été lue, si la session était tombée, ou si le gabarit avait
    //  changé. Une erreur qui revient sans jamais aider devient du
    //  bruit, et on cesse de lire le journal avec elle.
    //
    //  CE QUI A ÉTÉ MESURÉ LE 16 : la page du groupe rend bien ses six
    //  membres pour une administratrice connectée, et rend
    //  « Informations » avec zéro membre pour un visiteur sans session.
    //  La différence entre les deux se lit en trois nombres — et ces
    //  trois nombres partent maintenant dans le journal.
    //
    //  ON NE REND PLUS UNE LISTE VIDE : la base la refuserait de toute
    //  façon par `LISTE_VIDE`, un aller-retour plus tard et sans rien
    //  de plus à dire. Autant crier ici, où l'on sait ce qu'on a lu.
    if (gens.size === 0) {
      const titre = /<title>([^<]*)<\/title>/.exec(page)?.[1]?.trim() ?? "(sans titre)";
      const marques = (page.match(/wm-groupe__nom/g) ?? []).length;
      throw new Error(
        `/g${GROUPE_ADMINISTRATEURS}- ne donne aucun membre — ` +
          `page de ${page.length} octets, titre « ${titre} », ` +
          `${marques} fois wm-groupe__nom. ` +
          (marques === 0
            ? "Sans cette classe, soit le gabarit `groupcp_info_body` n'est pas collé, " +
              "soit la page a été servie à un visiteur déconnecté."
            : "La classe est là mais aucun lien `/uN` ne suit : le gabarit a changé de forme."),
      );
    }
    return gens;
  }
}
