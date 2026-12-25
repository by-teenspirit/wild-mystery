// ════════════════════════════════════════════════════════════════════
//  src/application/message-de-pension.ts
//
//  Le message que le Maître du Jeu poste sous celui du joueur quand la
//  pension a fait ce qu'on lui demandait.
//
//  « Le Maître du Jeu doit passer dans la Pension d'Aulne juste après
//  le message d'un joueur simplement pour l'informer que sa demande a
//  bien été prise en compte. Mais la pension l'accepte toute seule. »
//  — 7 décembre 2026.
//
//  ── LES DEUX MOITIÉS DE CETTE PHRASE ────────────────────────────────
//
//  « SIMPLEMENT POUR L'INFORMER » : ce message n'autorise rien, ne
//  valide rien, n'attend rien. Au moment où il se poste, le dépôt est
//  déjà en base et l'horloge tourne déjà. Il accuse réception, et c'est
//  tout son emploi.
//
//  « LA PENSION L'ACCEPTE TOUTE SEULE » : il ne dit donc jamais « le
//  staff va regarder », ni rien qui ferait attendre. La seule attente
//  qui existe est celle d'un gérant qui n'a pas encore pris — et c'est
//  un état de la base, pas du staff.
//
//  ── RIEN N'EST INVENTÉ ICI ──────────────────────────────────────────
//
//  « je veux pas que le texte soit fait par IA ». Tout ce que ce
//  fichier écrit est un CHIFFRE ou un NOM venu de la base : le rythme,
//  le plafond, le tarif, les jours écoulés, les niveaux gagnés, la
//  somme payée, le nom du Pokémon. Pas une phrase de décor, pas une
//  ambiance, pas un adjectif. Si un chiffre manque, la ligne qui le
//  portait ne s'écrit pas — on ne la remplace pas par une tournure.
//
//  C'est la même règle que le gabarit de t1028 : ce qui est écrit
//  décrit des règles qui tournent déjà, et le décor est à elle.
//
//  ── LE MARQUEUR N'EST PAS ICI ───────────────────────────────────────
//
//  L'adaptateur Forumactif le pose. Ce fichier ne connaît pas le
//  forum, et c'est ce qui permet de le tester sans réseau.
// ════════════════════════════════════════════════════════════════════

import type { PensionEnAttente } from "./ports.ts";
import { echapper, enveloppe, joindre } from "./fiche-de-combat.ts";
import { adresseDuSpriteFige } from "./sprite.ts";
import { annoncer } from "./annonce.ts";

/** Les Pokédollars, écrits comme partout ailleurs : espace insécable
 *  fine avant le symbole, et la forme fixée par `bilan.ts`. */
function pokedollars(n: number): string {
  return `${n.toLocaleString("fr-FR").replace(/ | /g, " ")} ₽`;
}

function jours(n: number): string {
  return `${n} jour${n > 1 ? "s" : ""}`;
}

function niveaux(n: number): string {
  return `${n} niveau${n > 1 ? "x" : ""}`;
}

/*  ── LES QUATRE PHRASES D'ANNONCE ──────────────────────────────────
    Elles disent LEQUEL des quatre gestes a été pris en compte, et rien
    de plus : les chiffres sont dans l'encadré juste dessous. */
const PHRASES = {
  confie: "ton dépôt est enregistré.",
  pris: "le séjour commence.",
  rendu: "ton Pokémon est de retour.",
  ouverte: "ta pension est ouverte.",
  eclosion: "ton œuf a éclos !",
} as const;

/** Le nom du Pokémon tel qu'on l'écrit : son surnom s'il en a un, sinon
 *  son espèce. La base a déjà fait ce choix (`coalesce`) ; on reprend
 *  l'espèce entre parenthèses seulement quand le surnom la cache. */
function nomDuPokemon(c: PensionEnAttente["charge"]): string {
  const nom = c.pokemon ?? c.espece ?? "";
  if (nom === "") return "";
  if (c.espece === undefined || c.espece === null || c.espece === nom) {
    return echapper(nom);
  }
  return `${echapper(nom)} (${echapper(c.espece)})`;
}

/** Où le séjour se passe, dit par le nom du gérant ou par « Aulne ».
 *
 *  LA PENSION PUBLIQUE EST LA SEULE SANS GÉRANT, et c'est ce qui en
 *  fait le filet : `pension_jours_par_niveau` lui donne dix jours
 *  contre sept chez un joueur. On ne dit donc pas « chez personne ». */
function chez(c: PensionEnAttente["charge"]): string {
  if (c.gerant !== undefined && c.gerant !== null && c.gerant !== "") {
    return `chez ${echapper(c.gerant)}`;
  }
  return c.publique === true ? "à la pension d'Aulne" : "";
}

/** Le bandeau d'un Pokémon : son sprite à gauche, le texte à côté.
 *
 *  ── « ET ON A LA CARD DU POKÉMON QU'ON DÉPOSE » (17 décembre) ───────
 *
 *  Le message de pension était le seul de la famille sans aucune image,
 *  alors que la base envoyait `especeId` depuis la 0108 : c'est le type
 *  de la charge qui ne le déclarait pas.
 *
 *  LES MÊMES CLASSES QUE L'ÉCRIN DE LA FOUILLE, posé le matin même.
 *  Elles ne parlent pas de fouille, elles parlent d'un bandeau — en
 *  créer une deuxième paire ferait deux CSS à tenir d'accord pour un
 *  seul dessin.
 *
 *  SANS SPRITE, PAS D'ÉCRIN VIDE : un cadre autour de rien se lit comme
 *  une image qui n'a pas chargé. C'est la règle tranchée pour la
 *  bredouille, et elle vaut ici — une file d'avant la 0108, une espèce
 *  de test hors Pokédex, une racine de données absente. */
/** Le Pokémon sur une ligne, puis ce qu'on a à en dire.
 *
 *  ── LA MÊME LIGNE QUE DANS SON MESSAGE À ELLE (18 décembre) ─────────
 *
 *  « Une ligne par pokémon, (C) c'est très bien. Par contre un contour
 *  avec un fond sable foncé. »
 *
 *  Ce sont les classes `wm-depot__*` — celles de l'encart que la
 *  planche pose sous le message du joueur. Deux endroits qui parlent du
 *  même Pokémon, à deux messages d'écart : ils se ressemblent, ou l'un
 *  des deux a tort.
 *
 *  L'ANCIENNE VERSION ÉTAIT UN ÉCRIN DE 48 px avec le texte à droite,
 *  dans un `wm-combat__butin`. Elle venait de la fouille, où il y a un
 *  objet à montrer ; ici il y a un Pokémon à nommer, ce qui n'est pas
 *  la même chose. */
function enLigne(
  adresse: string | null,
  nom: string,
  niveau: number | null | undefined,
  lignes: readonly string[],
): readonly string[] {
  if (adresse === null && nom === "") return lignes;
  const ligne = ['<li class="wm-depot__un">'];
  if (adresse !== null) {
    ligne.push(
      `<img class="wm-depot__sprite" src="${echapper(adresse)}" alt="" ` +
        `loading="lazy" width="36" height="36">`,
    );
  }
  ligne.push(`<b class="wm-depot__nom">${echapper(nom === "" ? "Ton Pokémon" : nom)}</b>`);
  if (typeof niveau === "number" && Number.isFinite(niveau)) {
    ligne.push(`<span class="wm-depot__pastille">Niv. ${niveau}</span>`);
  }
  ligne.push("</li>");
  return [
    '<div class="wm-depot">',
    '<ul class="wm-depot__liste">',
    ...ligne,
    "</ul>",
    "</div>",
    ...lignes,
  ];
}

export function redigerLaPension(
  p: PensionEnAttente,
  /** La racine du dépôt, pour le sprite. `null` quand la relève ne la
   *  connaît pas : le message part alors sans image, comme avant. */
  racineDuDepot: string | null = null,
): string {
  const c = p.charge;
  const nom = nomDuPokemon(c);
  const ou = chez(c);
  /*  ── PLUS DE SURTITRE « PENSION » ICI (18 décembre) ──────────────

      « j'aime pas l'affichage des deux blocs quand je poste et quand
      le Maître du Jeu passe. »

      Le mot était écrit DEUX FOIS : une fois comme titre du message
      (`TITRES.pension`), une fois comme surtitre de l'encadré, trois
      lignes plus bas. Et l'encadré, posé dans un message qui est déjà
      un bloc, faisait un cadre dans un cadre.

      Le titre du message suffit à nommer la section. Ce qui reste ici,
      c'est ce qui s'est passé.  */
  const dedans: string[] = [];
  //  L'OUVERTURE D'UNE PENSION N'A PAS DE POKÉMON — c'est le seul des
  //  quatre gestes qui parle du gérant et pas d'un pensionnaire.
  const sprite = racineDuDepot === null || p.quoi === "ouverte" ||
      c.especeId === undefined || c.especeId === null
    ? null
    : adresseDuSpriteFige(racineDuDepot, c.especeId);

  switch (p.quoi) {
    case "confie": {
      //  ── LE TITRE DIT LE FAIT, PAS L'INTENTION ───────────────────
      //
      //  « est en pension », au présent : à l'instant où ce message
      //  se lit, le Pokémon a quitté l'équipe. Dire « sera déposé »
      //  serait faux d'un passage de relève.
      dedans.push(
        `<p class="wm-combat__titre">${nom === "" ? "Ton Pokémon" : nom} est en pension${
          ou === "" ? "" : ` ${ou}`
        }.</p>`,
      );
      /*  PLUS DE « Il est parti au niveau 12 » : la pastille de la
          ligne, juste au-dessus, dit « Niv. 12 ». Le défaut du
          18 décembre au matin, sur le message de dépôt — « le nom et
          le niveau ne sont pas écrits deux fois » —, s'était
          réinstallé ici par l'autre porte.  */
      //  LE RYTHME ET LE PLAFOND ENSEMBLE : l'un sans l'autre laisse
      //  croire qu'un séjour de six mois donne dix-huit niveaux.
      if (c.joursParNiveau !== undefined && c.joursParNiveau !== null) {
        const plafond = c.plafond === undefined || c.plafond === null
          ? ""
          : `, jusqu'à ${niveaux(c.plafond)}`;
        dedans.push(
          `<p class="wm-combat__recit">Un niveau tous les ${
            jours(c.joursParNiveau)
          }${plafond}.</p>`,
        );
      }
      if (c.tarif !== undefined && c.tarif !== null) {
        /*  ── « PAR JOUR » DEPUIS LE 18 DÉCEMBRE (0130) ─────────────

            Le tarif était une somme forfaitaire par séjour ; c'est
            maintenant un prix par JOUR de garde. Écrire « Tarif :
            100 ₽ » sans le dire laisserait croire qu'un séjour de
            trois mois coûte cent pokédollars.

            ET ON DIT QUAND ÇA COMMENCE À COURIR, parce que la règle
            n'est pas devinable : rien n'est dû tant qu'aucun niveau
            n'est tombé.  */
        dedans.push(
          `<p class="wm-combat__recit">Tarif : ${
            pokedollars(c.tarif)
          } par jour de garde, payés à la reprise — rien tant qu'il n'a pas gagné de niveau.</p>`,
        );
      }
      //  CHEZ UN GÉRANT, LE SÉJOUR N'A PAS COMMENCÉ. C'est la seule
      //  attente de toute la pension, et elle n'est pas celle du
      //  staff : il faut que le gérant prenne.
      dedans.push(
        `<p class="wm-combat__appel">${
          c.publique === false
            ? "Le séjour commencera quand le gérant l'aura pris."
            : "Reprends-le quand tu veux : il n'y a personne à attendre."
        }</p>`,
      );
      break;
    }

    case "pris": {
      dedans.push(
        `<p class="wm-combat__titre">Le séjour de ${nom === "" ? "ton Pokémon" : nom} commence${
          ou === "" ? "" : ` ${ou}`
        }.</p>`,
      );
      if (c.joursParNiveau !== undefined && c.joursParNiveau !== null) {
        dedans.push(
          `<p class="wm-combat__recit">Un niveau tous les ${
            jours(c.joursParNiveau)
          } à partir d'aujourd'hui.</p>`,
        );
      }
      break;
    }

    case "rendu": {
      dedans.push(
        `<p class="wm-combat__titre">${nom === "" ? "Ton Pokémon" : nom} sort de pension.</p>`,
      );
      //  LE COMPTE, EN ENTIER : combien de jours, combien de niveaux,
      //  combien payé. C'est exactement ce que `rendre_pension` a
      //  calculé, et le joueur doit pouvoir le refaire de tête.
      if (
        c.jours !== undefined && c.jours !== null &&
        c.niveaux !== undefined && c.niveaux !== null
      ) {
        dedans.push(
          `<p class="wm-combat__recit">${jours(c.jours)} de séjour, ${
            niveaux(c.niveaux)
          } gagné${c.niveaux > 1 ? "s" : ""}.</p>`,
        );
      }
      if (c.niveau !== undefined && c.niveau !== null) {
        dedans.push(
          `<p class="wm-combat__recit">Il revient au niveau ${c.niveau}.</p>`,
        );
      }
      //  ── ZÉRO NIVEAU, ZÉRO POKÉDOLLAR ────────────────────────────
      //
      //  La règle de la 0065 — « on paie ce qu'on a obtenu » — et elle
      //  se dit, sinon un joueur qui reprend trop tôt croit à une
      //  erreur de caisse.
      if (c.paye !== undefined && c.paye !== null) {
        dedans.push(
          `<p class="wm-combat__recit">${
            c.paye === 0
              ? "Rien à payer : aucun niveau gagné."
              : `Payé : ${pokedollars(c.paye)}.`
          }</p>`,
        );
      }
      dedans.push(ouIlRevient(c));
      break;
    }

    case "ouverte": {
      dedans.push('<p class="wm-combat__titre">Ta pension est ouverte.</p>');
      if (c.tarif !== undefined && c.tarif !== null) {
        dedans.push(
          `<p class="wm-combat__recit">Tarif : ${
            pokedollars(c.tarif)
          } par jour de garde, que tu touches à la reprise.</p>`,
        );
      }
      if (c.joursParNiveau !== undefined && c.joursParNiveau !== null) {
        const plafond = c.plafond === undefined || c.plafond === null
          ? ""
          : `, jusqu'à ${niveaux(c.plafond)}`;
        dedans.push(
          `<p class="wm-combat__recit">Un niveau tous les ${
            jours(c.joursParNiveau)
          }${plafond}.</p>`,
        );
      }
      //  CE QU'IL LUI RESTE À FAIRE, et c'est le seul geste de toute la
      //  pension qui demande quelqu'un en face.
      dedans.push(
        '<p class="wm-combat__appel">Les dépôts attendent que tu les prennes.</p>',
      );
      break;
    }

    case "eclosion": {
      /*  ── LA SCÈNE DE L'ÉCLOSION (22 décembre 2026) ────────────────

          Callista a choisi le traitement D sur quatre : le Pokémon au
          centre, en grand, et un fond qui change quand il est
          chromatique.

          UN SEUL BLOC, DEUX PEAUX. Les quatre maquettes montraient la
          scène chromatique à part ; les fondre évite deux mises en
          page à tenir d'accord — et la joie d'un chromatique se dit
          par la couleur, pas par une disposition différente.

          LE SPRITE PASSE DE 36 À 96 px. C'est le seul moment du jeu où
          on découvre une tête qu'on n'a pas choisie ; la ligne du
          dépôt, elle, rappelle un Pokémon qu'on connaît déjà.

          LES TRAITS DEVIENNENT DES PASTILLES. En prose, ils faisaient
          quatre paragraphes pour douze mots. */
      const chroma = c.chromatique === true;
      const scene: string[] = [
        `<div class="wm-eclosion${chroma ? " wm-eclosion--chroma" : ""}">`,
      ];

      /*  LE MOT « CHROMATIQUE » EN TOUTES LETTRES, au-dessus et en
          premier. C'est la seule chose de ce message qui ne se
          rattrape pas : qui ne sait pas qu'il en a eu un ne le
          regardera jamais. La couleur seule ne suffit pas à le dire —
          elle ne se voit que si on a déjà vu l'autre. */
      if (chroma) {
        scene.push('<p class="wm-eclosion__mot">Chromatique</p>');
      }

      if (racineDuDepot !== null && typeof c.especeId === "number") {
        scene.push(
          `<img class="wm-eclosion__sprite" src="${
            echapper(sprite ?? "")
          }" alt="" loading="lazy" width="96" height="96">`,
        );
      }

      scene.push(
        `<p class="wm-eclosion__nom">${nom === "" ? "Ton Pokémon" : echapper(nom)}</p>`,
      );

      /*  LES PASTILLES, DANS L'ORDRE OÙ ON LES REGARDE : ce qu'il est,
          puis où il est. `place` vaut zéro pour la boîte — il n'y a
          pas de position numérotée là-bas —, donc on ne l'écrit pas. */
      const pastilles: string[] = ["Niv. 1"];
      if (c.sexe === "f") pastilles.push("♀");
      else if (c.sexe === "m") pastilles.push("♂");
      if (typeof c.nature === "string" && c.nature !== "") {
        pastilles.push(echapper(c.nature));
      }
      if (c.ou === "equipe") {
        pastilles.push(
          typeof c.place === "number" && c.place > 0 ? `Équipe · ${c.place}ᵉ` : "Équipe",
        );
      } else if (c.ou === "boite") {
        pastilles.push("Boîte");
      }
      scene.push(
        '<p class="wm-eclosion__traits">' +
          pastilles.map((x) => `<span class="wm-eclosion__trait">${x}</span>`).join("") +
          "</p>",
      );

      scene.push("</div>");
      dedans.push(scene.join(""));

      /*  L'ÉQUIPE PLEINE SE DIT EN TOUTES LETTRES, hors de la scène :
          « si mon équipe était pleine, alors il est allé dans quelle
          boîte ? » — 17 décembre. Une pastille « Boîte » répond où, pas
          pourquoi. */
      if (c.ou === "boite") {
        const lui = c.sexe === "f" ? "elle" : c.sexe === "m" ? "il" : "iel";
        dedans.push(
          `<p class="wm-combat__recit">Ton équipe était pleine : ${lui} t'attend dans ta boîte.</p>`,
        );
      }

      //  LA RÈGLE DE LA SEMAINE, rappelée ici et nulle part ailleurs :
      //  c'est le moment où elle compte, puisqu'elle vient de se
      //  déclencher.
      dedans.push(
        '<p class="wm-combat__appel">Un œuf par semaine : le prochain attendra sept jours.</p>',
      );
      break;
    }
  }

  //  LE SURTITRE RESTE AU-DESSUS DU BANDEAU : il nomme l'encadré, pas
  //  le Pokémon. Le glisser dans l'écrin le ferait lire comme une
  //  légende de l'image.
  /*  LE TITRE DU MESSAGE RESTE AU-DESSUS, la ligne du Pokémon vient
      ensuite, et les récits dessous. Un seul encadré, celui de la
      ligne : le message lui-même ne porte plus de cadre.  */
  /*  L'ÉCLOSION NE PASSE PAS PAR LA LIGNE. Les autres gestes montrent
      le Pokémon sur une ligne — sprite à gauche, nom et pastille à
      droite. L'éclosion, elle, EST une image : le nouveau-né au centre,
      en grand, sur un fond qui change s'il est chromatique.

      CE CONTOURNEMENT A DÉJÀ ÉTÉ PERDU UNE FOIS, le 23 décembre 2026 :
      en resynchronisant trente-trois fichiers depuis la branche, j'ai
      écrasé ma propre fusion. Le message est reparti en `wm-depot`,
      personne ne l'a vu, et c'est Callista qui l'a trouvé au rendu.
      L'essai « UNE ÉCLOSION NE PASSE PAS PAR LA LIGNE DU DÉPÔT » plus
      bas refuse maintenant ce retour en arrière.  */
  const corps = p.quoi === "eclosion" ? dedans : enLigne(sprite, nom, c.niveau, dedans);
  return joindre([
    ...annoncer("pension", PHRASES[p.quoi]),
    enveloppe("pension", [...corps]),
  ]);
}

/** Les quatre gestes que ce fichier sait écrire. Si la base en rend un
 *  autre, l'adaptateur lève — mieux vaut un accusé qui reste en file
 *  qu'un message vide posté dans un sujet. */
/** Où le Pokémon est revenu (0137) : sa case, s'il l'a retrouvée. Une
 *  annonce d'avant la 0137 ne le dit pas, et garde la phrase d'avant. */
function ouIlRevient(c: PensionEnAttente["charge"]): string {
  if (c.ou === "equipe") {
    return '<p class="wm-combat__appel">Il a retrouvé sa place dans ton équipe.</p>';
  }
  if (c.ou === "boite" && typeof c.place === "number" && typeof c.boite === "number") {
    return `<p class="wm-combat__appel">Il a retrouvé sa place dans ta boîte ${c.boite}.</p>`;
  }
  return '<p class="wm-combat__appel">Il est dans ta boîte ; remets-le dans ' +
    "ton équipe depuis ton carnet de bord.</p>";
}

/*  ── LES GESTES QUE LA RELÈVE SAIT ÉCRIRE ──────────────────────────

    CETTE LISTE EST UNE PORTE, pas une documentation.
    `poster-les-pensions.ts` refuse d'écrire un geste qui n'y figure
    pas, et laisse son annonce en file plutôt que de poster un encadré
    vide. C'est voulu : la base peut avoir une migration d'avance sur la
    fonction Edge.

    Le 23 décembre 2026, « eclosion » manquait ici alors que `PHRASES`
    et le `switch` plus bas la traitaient depuis cinq jours. Résultat :
    l'œuf de Callista a éclos pour de bon — Pokémon créé, œuf consommé —
    et le Maître du Jeu est resté muet pendant quatre jours, avec cette
    ligne dans le journal à chaque passage :

      « eclosion » n'est pas un geste que cette relève sait écrire

    Aucun essai ne l'a vu, et c'est le plus instructif : il en existait
    un pour la porte, mais il poussait un FAUX geste (« transmute ») et
    vérifiait qu'elle le rejette. La porte avait donc l'air juste
    pendant qu'elle rejetait un vrai geste. Un essai qui ne montre
    qu'un refus ne dit rien de ce qui doit passer.

    DONC LA LISTE N'EST PLUS ÉCRITE À LA MAIN : elle est lue dans
    `PHRASES`, qui devient la seule source. Ajouter un geste, c'est
    ajouter sa phrase — la porte s'ouvre d'elle-même, et le `switch`
    plus bas ne compile pas tant qu'il ne traite pas le nouveau cas.
    Un essai de cohérence aurait signalé l'oubli ; ceci le rend
    impossible. */
export const GESTES = Object.keys(PHRASES) as readonly Geste[];

export type Geste = keyof typeof PHRASES;
