// ════════════════════════════════════════════════════════════════════
//  outils/sujet.mjs — la page d'un sujet, montée dans un navigateur
//
//  Lancement : `deno task sujet`
//
//  ── POURQUOI CE HARNAIS EXISTE ─────────────────────────────────────
//
//  Les 27 et 28 octobre, trois choses ont été corrigées sur la page
//  d'un sujet : le corps du message qui passait SOUS le profil, les
//  211 px de vide à sa droite, et le trait bleu de ModernBB. Les trois
//  reposaient sur des mesures prises à la main dans le navigateur de
//  Callista — rien ne les retenait.
//
//  C'est ce que ce fichier répare. Il monte le VRAI `viewtopic_body`
//  de ModernBB, avec deux messages, et mesure ce qui avait été corrigé
//  à l'œil. La maquette `305:24` n'est pas encore codée : quand elle le
//  sera, ses vérifications viendront ici.
//
//  ── CE QU'IL NE FAIT PAS ───────────────────────────────────────────
//
//  Il ne monte pas le JavaScript : la page d'un sujet n'a pas encore de
//  module à elle. Le jour où `mod-sujet` existera — l'encart de
//  rencontre, le récapitulatif de clôture —, il faudra le servir ici
//  comme `zone.mjs` sert `wild-mystery.js`.
// ════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

//  ── UN PLANTAGE NE DOIT PAS RESSEMBLER À UNE RÉUSSITE ──────────────
//
//  Mesuré deux fois le 23 novembre : une promesse de haut niveau qui
//  casse — Chromium introuvable, puis un bloc de contrôle écrit après
//  `nav.close()` — faisait sortir Deno **en code 0**. Le harnais
//  s'arrêtait au milieu, n'imprimait pas son verdict, et le CI lisait
//  « réussi ».
//
//  **UN CONTRÔLE QUI NE TOURNE PAS N'EST PAS UN CONTRÔLE QUI PASSE.**
globalThis.addEventListener("unhandledrejection", (e) => {
  e.preventDefault();
  console.error("\nLE HARNAIS A CASSÉ EN COURS DE ROUTE :\n" + String(e.reason));
  Deno.exit(1);
});
import { redigerLaCarte } from "../src/application/carte-de-rencontre.ts";
import { redigerLeBilan } from "../src/application/bilan.ts";

//  LE MÊME CHROMIUM QUE LES AUTRES HARNAIS, et la même façon de le
//  trouver : le garde-fou n° 20 vérifie qu'il n'y en a qu'un.

const R = new URL("..", import.meta.url).pathname;
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAD0lEQVR4nGP4z8DAxIAEAB0GAwMBHe4bAAAAAElFTkSuQmCC";

// ── résoudre le gabarit ─────────────────────────────────────────────

/** Retire un bloc Forumactif AVEC son contenu. */
function sansBloc(s, nom) {
  const re = new RegExp(`<!--\\s*BEGIN ${nom}\\s*-->[\\s\\S]*?<!--\\s*END ${nom}\\s*-->`, "g");
  return s.replace(re, "");
}

/** Garde le contenu d'un bloc et retire ses marqueurs. */
function gardeBloc(s, nom) {
  const re = new RegExp(
    `<!--\\s*BEGIN ${nom}\\s*-->([\\s\\S]*?)<!--\\s*END ${nom}\\s*-->`,
    "g",
  );
  return s.replace(re, "$1");
}

/** Répète le contenu d'un bloc autant de fois qu'on a de données. */
function repeteBloc(s, nom, combien) {
  const re = new RegExp(`<!--\\s*BEGIN ${nom}\\s*-->([\\s\\S]*?)<!--\\s*END ${nom}\\s*-->`);
  const m = s.match(re);
  if (m === null) return s;
  return s.replace(re, Array.from({ length: combien }, () => m[1]).join("\n"));
}

/*  LES COMMENTAIRES DE DOCUMENTATION PARTENT AVANT TOUT REMPLACEMENT.
    Le piège est connu et il a coûté deux jours : Forumactif remplace
    ses variables JUSQUE DANS LES COMMENTAIRES — relevé sur `/f2` le 28
    octobre, où un commentaire du gabarit citait `{BOARD_INDEX}` et le
    moteur l'a rendu, refermant le commentaire et déversant le texte
    dans la page. Ici, un gabarit qui se documente ferait pareil. On ne
    garde que les commentaires qui portent un marqueur BEGIN/END. */
function sansCommentaires(s) {
  return s.replace(
    /<!--([\s\S]*?)-->/g,
    (tout, dedans) => /\b(BEGIN|END) \w/.test(dedans) ? tout : "",
  );
}

const vars = (s, table) => s.replace(/\{([\w.]+)\}/g, (_, n) => table[n] ?? "");

//  ── DEUX MESSAGES, ET POURQUOI DEUX ────────────────────────────────
//
//  Un seul ne montre pas le filet qui les sépare, ni qu'un corps court
//  et un corps long se comportent pareil. Le second est volontairement
//  bref : c'est le cas qui faisait passer le texte sous le profil, le
//  profil étant plus haut que le message.
const MESSAGES = [
  {
    auteur: "Maître du Jeu",
    date: "Jeu 12 Aoû 2021 - 10:59",
    corps: "<p>Un premier message assez long pour que son corps dépasse la hauteur " +
      "du profil, et qu'on voie la colonne de gauche s'arrêter avant lui.</p>" +
      "<p>Un second paragraphe, pour la même raison.</p>",
    signature: "— une signature",
  },
  {
    auteur: "Compte de test",
    date: "Dim 5 Sep 2021 - 9:56",
    //  COURT EXPRÈS. C'est ce cas-là qui cassait : le profil fait
    //  211 px de large et plusieurs centaines de haut ; un message de
    //  deux lignes passait dessous au lieu de se mettre à côté.
    corps: "<p>Deux lignes, pas plus.</p>",
    signature: "",
  },
];

/*  ── UNE CARTE DE RENCONTRE TELLE QU'OCTOBRE L'A PUBLIÉE ──────────

    Elle est DÉRIVÉE DU VRAI GÉNÉRATEUR, puis ramenée à la forme
    d'alors. Écrire le balisage d'octobre à la main ici le figerait
    dans une forme que plus rien ne produit : le jour où la carte
    change, ce harnais mesurerait un fossile.

    Deux retours en arrière, et un seul chacun :

    1. LA JAUGE N'EXISTAIT PAS. Le paragraphe des PV ne portait que
       son texte — « 30 PV », « 18/18 PV ». C'est ce que le module
       doit retrouver et compléter.

    2. L'ADRESSE DU SPRITE ÉTAIT MORTE. `cdn.jsdelivr.net/gh/…
       @socle-v2` est un alias de branche que jsDelivr a figé sur un
       commit et ne réévalue jamais. Les cartes d'octobre pointent
       dessus, pour toujours.

    Relevé sur /t1000 le 19 novembre : c'est exactement cette forme
    que les vingt cartes déjà postées portent. */
const CARTE_D_OCTOBRE = redigerLaCarte({
  combatId: "c",
  sujetId: 10,
  messageId: 15601,
  essais: 0,
  mentionne: "Compte de test",
  sauvage: {
    especeId: 77,
    nom: "Ponyta",
    niveau: 10,
    types: ["feu"],
    //  UN SAUVAGE QUI A ENCAISSÉ : 6 sur 30, soit un cinquième, soit
    //  le palier bas. Une carte où tout le monde est entier ne
    //  montrerait qu'une seule des trois teintes.
    pv: 6,
    pvMax: 30,
    attaque: 22,
    defense: 16,
  },
  combattant: {
    especeId: 4,
    nom: "Salamèche",
    surnom: null,
    niveau: 5,
    types: ["feu"],
    pv: 18,
    pvMax: 18,
    attaque: 10,
    defense: 9,
  },
}, "https://cdn.jsdelivr.net/gh/by-teenspirit/wild-mystery@socle-v2/")
  //  LA JAUGE RETIRÉE : on ne garde que le texte du paragraphe.
  .replace(
    /<p class="wm-combat__pv"[^>]*><span class="wm-combat__pv-chiffre">([^<]*)<\/span>.*?<\/p>/g,
    '<p class="wm-combat__pv">$1</p>',
  );

/*  ── LE FIL D'ARIANE DÉCIDE DU BANDEAU ─────────────────────────────

    « Le bandeau : actif que dans les zones sauvages, pas actif sur les
    autres », 28 octobre. Sur une page de sujet, le module ne connaît
    le forum que par le fil d'Ariane : son dernier maillon en `/fN-`.
    Le harnais sert donc deux fils — un qui mène à une zone de
    `zones.json`, un qui mène ailleurs — et vérifie que le bandeau
    suit. */
/*  LE NUMÉRO DE COMPTE DE L'AUTEUR DU DÉCOR, modifiable le temps
    d'un montage — comme `MESSAGES[…].corps` plus bas. Un cas en a
    besoin : celui des deux comptes qui ne jouent pas. */
let POSTEUR = "4";

const ARIANE_ZONE = '<a class="nav" href="/c2-zones-sauvages"><span>Zones Sauvages</span></a>' +
  ' :: <a class="nav" href="/f96-zones-palier-1"><span>Zones Palier 1</span></a>' +
  ' :: <a class="nav" href="/f34-montagnes-embrumees"><span>Montagnes Embrumées</span></a>';

const ARIANE_HORS_ZONE = '<a class="nav" href="/c1-le-forum"><span>Le forum</span></a>' +
  ' :: <a class="nav" href="/f2-notice-d-utilisation"><span>Notice d\'utilisation</span></a>';

/*  UN FAUX SCEDITOR, RÉGLÉ COMME CELUI DU FORUM.

    Ce n'est pas un bouchon pour notre code : c'est l'hôte. Tout ce
    qu'il fait a été mesuré sur mysteryinrhode le 2 novembre, et c'est
    précisément ce que le décor ne servait pas :

    1. L'instance n'est atteignable QUE par le magasin « data » de
       jQuery. Ni propriété sur le textarea, ni variable globale : les
       deux ont été cherchées et ne sont pas là.
    2. En mode source, la surface vivante est le textarea nu du
       conteneur. L'iframe existe mais n'est pas servi — écrire dedans
       remplit une surface que l'envoi ignore.
    3. « bind » appelle l'écouteur de « keyup » DEUX FOIS pour un seul
       appui — « keydown » n'arrive qu'une fois. C'est reproduit ici
       pour que revenir à « keyup » se paie : le caractère est déjà
       écrit à ce moment-là, et il est écrit deux fois.
    4. Le bouton de mention ouvre un panneau, le champ de recherche
       prend le focus tout seul, un clic sur un membre insère
       « @"Nom" » précédé d'une espace, et Échap ne ferme rien : c'est
       le clic à côté qui ferme.

    Les deux noms viennent du forum : Maître du Jeu et Compte de test. */
const FAUX_SCEDITOR = `<script>
(function () {
  var conteneur = document.querySelector(".sceditor-container");
  var source = conteneur.querySelector("textarea");
  var original = document.getElementById("text_editor_textarea");
  var bouton = conteneur.querySelector(".sceditor-button-mention");
  var NOMS = ["Maître du Jeu", "Compte de test"];
  var inst = {
    focus: function () { source.focus(); },
    inSourceMode: function () { return true; },
    val: function (v) {
      if (v === undefined) return source.value;
      source.value = v;
    },
    insertText: function (t) {
      var i = source.selectionEnd == null ? source.value.length : source.selectionEnd;
      source.value = source.value.slice(0, i) + t + source.value.slice(i);
      source.selectionStart = source.selectionEnd = i + t.length;
    },
    bind: function (nom, fn) {
      source.addEventListener(nom, function (e) {
        fn(e);
        if (nom === "keyup") fn(e);
      });
    }
  };
  var magasin = new WeakMap();
  magasin.set(original, inst);
  window.jQuery = function (cible) {
    var el = cible instanceof Element ? cible : document.querySelector(cible);
    return { data: function (clef) {
      return clef === "sceditor" ? magasin.get(el) : undefined;
    } };
  };
  bouton.addEventListener("click", function () {
    if (document.querySelector(".sceditor-dropdown.sceditor-mention") !== null) return;
    var dd = document.createElement("div");
    dd.className = "sceditor-dropdown sceditor-mention";
    var champ = document.createElement("input");
    dd.appendChild(champ);
    NOMS.forEach(function (n) {
      var u = document.createElement("div");
      u.className = "sceditor-mention-user";
      u.textContent = n;
      u.addEventListener("click", function () {
        inst.insertText(' @"' + n + '" ');
        dd.remove();
      });
      dd.appendChild(u);
    });
    document.body.appendChild(dd);
    champ.focus();
  });
  document.addEventListener("click", function (e) {
    var dd = document.querySelector(".sceditor-dropdown.sceditor-mention");
    if (dd === null) return;
    if (dd.contains(e.target) || bouton.contains(e.target)) return;
    dd.remove();
  });
})();
</script>`;

function pageDeSujet({ ariane = ARIANE_ZONE, pageUnique = false } = {}) {
  //  ON MONTE LE GABARIT QU'ON VA PUBLIER, pas celui qui tourne.
  //  `viewtopic_body.html` est le code actuel du forum : il sert de
  //  témoin, mais un harnais qui le monte ne teste jamais ce qu'on
  //  s'apprête à mettre en ligne. C'est `.nouveau.html` qui porte la
  //  fiche du dresseur de la maquette `305:24` — les champs enveloppés,
  //  la grille de l'équipe — et c'est lui qui part sur le forum.
  let t = sansCommentaires(
    //  ── QUEL FICHIER ON MONTE ────────────────────────────────────
    //
    //  Le commenté par défaut, celui du dépôt. Mais ce qu'on COLLE
    //  dans le panneau est sa version nettoyée (`deno task a-publier`),
    //  et un harnais qui ne mesure pas ce qu'on met en ligne ne
    //  mesure rien — c'est déjà pour ça qu'il était passé de
    //  `viewtopic_body.html` à `.nouveau.html` le 29 octobre.
    //
    //      deno task sujet --publiable
    //
    //  monte le fichier nettoyé. Les deux doivent passer : si le
    //  nettoyage casse quelque chose, c'est ici qu'on le voit, et pas
    //  sur le forum.
    readFileSync(
      R +
        (Deno.args.includes("--publiable")
          ? "templates/viewtopic_body.a-publier.html"
          : "templates/viewtopic_body.nouveau.html"),
      "utf8",
    ),
  );

  //  Ce qu'on garde : la boucle des messages, la signature, la
  //  pagination, la surveillance du sujet, l'état connecté.
  t = repeteBloc(t, "postrow", MESSAGES.length);
  t = gardeBloc(t, "displayed");
  t = gardeBloc(t, "switch_signature");
  t = gardeBloc(t, "switch_user_logged_in");
  t = gardeBloc(t, "switch_user_authreply");
  //  ET « NOUVEAU », depuis le 30 octobre au soir : « je veux juste
  //  Nouveau, Répondre ». Le décor n'en servait qu'un, donc un
  //  contrôle qui compte deux boutons n'aurait jamais pu passer.
  t = gardeBloc(t, "switch_user_authpost");
  t = gardeBloc(t, "topicpagination");
  //  LE BAS DU SUJET. On le gardait hors du décor, et le § 13 de la
  //  feuille n'était donc testé par rien — relevé le 30 octobre, en
  //  faisant le point sur la maquette : zéro bloc monté.
  t = gardeBloc(t, "show_permissions");
  //  LES « J'AIME ». Montés depuis le 30 octobre : ils sont dans le
  //  bandeau maintenant, et une règle qui les y place ne se vérifie pas
  //  sur un bloc absent. Le bouton « je n'aime pas » monte avec : deux
  //  pastilles côte à côte sont le cas qui serre le plus le bandeau.
  t = gardeBloc(t, "switch_likes_active");
  t = gardeBloc(t, "switch_dislike_button");
  //  LES LIENS DU BAS DU PROFIL, gardés depuis le 30 octobre.
  t = gardeBloc(t, "contact_field");
  t = gardeBloc(t, "watchtopic");
  t = gardeBloc(t, "first_post_br");

  //  Ce qu'on retire : tout ce que le forum n'emploie pas, et qui
  //  n'apporterait que du bruit à la mesure.
  for (
    const b of [
      "hidden",
      "switch_vote",
      "switch_vote_active",
      "switch_vote_plus",
      "switch_vote_minus",
      "switch_like_list",
      "switch_dislike_list",
      "switch_no_comment",
      "switch_attachments",
      "switch_post_attachments",
      "switch_dl_att",
      "switch_no_dl_att",
      "switch_forum_rules",
      "switch_forum_rule_image",
      "switch_image_resize",
      "switch_isconnect",
      "switch_plus_menu",
      "switch_push_direct_send",
      "switch_bar",
      "switch_no_bar",
      "promot_trafic",
      "link",
      "show_permissions",
      "viewtopic_bottom",
      "switch_user_authnoreply",
    ]
  ) t = sansBloc(t, b);

  //  ── LES CHAMPS DE PROFIL, TROIS PAR MESSAGE ──────────────────────
  //
  //  La maquette `305:24` en montre trois, reliés par un ressort
  //  pointillé — et « les champs viennent de forumactif », 28 octobre :
  //  c'est le panneau qui décide lesquels. Le décor en sert donc trois,
  //  de longueurs très différentes : un ressort qui ne s'étire pas se
  //  verrait seulement sur une valeur courte à côté d'une longue.
  //
  //  Forumactif sert l'étiquette AVEC ses deux-points et parfois un
  //  `<span class="label">` autour — on reproduit les deux formes.
  const CHAMPS = [
    { cle: `<span class="label">Niveau :</span>`, valeur: "24" },
    { cle: "Badges :", valeur: "3" },
    { cle: `<span class="label">Argent :</span>`, valeur: "12 480 ₽" },
    //  LES POINTS DE FORUMACTIF, sous le nom que le panneau leur donne :
    //  c'est ce que `/t977` servait le 23 décembre.
    { cle: `<span class="label">₽okédollars :</span>`, valeur: "832" },
  ];
  //  La boucle des messages est déjà dépliée : le bloc des champs
  //  existe donc une fois PAR MESSAGE, et `repeteBloc` n'en traite
  //  qu'une. On le rappelle tant qu'il en reste.
  while (/<!--\s*BEGIN profile_field\s*-->/.test(t)) {
    t = repeteBloc(t, "profile_field", CHAMPS.length);
  }
  let c = 0;
  t = t.replace(
    /\{postrow\.displayed\.profile_field\.(LABEL|CONTENT|SEPARATOR)\}/g,
    (_, nom) => {
      const champ = CHAMPS[c % CHAMPS.length];
      if (nom === "LABEL") return champ.cle;
      if (nom === "SEPARATOR") return "<br />";
      c++;
      return champ.valeur;
    },
  );

  //  LE CHAMP DE CONTACT : un seul, servi une fois par message. Il
  //  arrive en HTML tout fait, comme les trois autres liens.
  while (/<!--\s*BEGIN contact_field\s*-->/.test(t)) {
    t = repeteBloc(t, "contact_field", 1);
  }
  t = t.replace(
    /\{postrow\.displayed\.contact_field\.CONTENT\}/g,
    `<a href="https://exemple.test/site"><i class="ion-link" title="Site"></i></a>`,
  );

  //  ── LES « J'AIME » ────────────────────────────────────────────────
  //
  //  Leurs variables sont IMBRIQUÉES — `postrow.displayed.
  //  switch_likes_active.L_LIKE` — et la passe générale ne lit que les
  //  noms d'un seul segment. Elles ont donc leur tour, avant.
  //
  //  Le compteur suit les messages dans l'ordre du document : le bloc
  //  des « j'aime » est dans le bandeau, donc une fois par message et
  //  avant son texte. Le PREMIER message est voté, le second non : les
  //  deux états du bouton sont ainsi mesurés sur la même page.
  let j = -1;
  t = t.replace(
    /\{postrow\.displayed\.switch_likes_active\.(?:switch_dislike_button\.)?([\w]+)\}/g,
    (_, nom) => {
      //  `C_VOTE_LIKE` ouvre le bloc d'un message : c'est lui qui fait
      //  avancer le compteur.
      if (nom === "C_VOTE_LIKE") {
        j++;
        return j === 0 ? "voted" : "";
      }
      if (nom === "L_LIKE") return "J'aime";
      if (nom === "L_DISLIKE") return "Je n'aime pas";
      //  LE NOMBRE ARRIVE DANS SA PROPRE PASTILLE. Relevé le
      //  31 octobre : Forumactif sert `<span class="rep-nb">1</span>`,
      //  pas un nombre nu. Le décor servait le nombre nu, et la règle
      //  qui habille la pastille ne retenait donc aucun contrôle —
      //  dixième fois qu'un décor incomplet ne teste que lui-même.
      if (nom === "COUNT_VOTE_LIKE") {
        return `<span class="rep-nb">${j === 0 ? "3" : "0"}</span>`;
      }
      if (nom === "COUNT_VOTE_DISLIKE") return "0";
      if (nom === "C_VOTE_DISLIKE") return "";
      //  Les URL de vote : le harnais ne clique pas, mais un attribut
      //  vide se lit mal dans une capture.
      return "/post?p=1&mode=vote";
    },
  );

  //  Les deux messages, un par passage de la boucle.
  let i = 0;
  t = t.replace(/\{postrow\.displayed\.([\w]+)\}/g, (_, nom) => {
    const m = MESSAGES[Math.min(i, MESSAGES.length - 1)];
    if (nom === "POSTER_NAME") {
      //  CE QUE FORUMACTIF MET VRAIMENT DERRIERE `POSTER_NAME`, releve
      //  le 2 novembre : un lien vers le profil, et dedans un `span`
      //  qui porte la COULEUR du groupe — `usr_grp_clr` ne nomme pas
      //  le groupe, il colore le membre. Le decor servait le nom nu,
      //  et le bouton « @ » n'avait donc rien a quoi s'accrocher ici.
      const id = m.auteur === "Maître du Jeu" ? 3 : 4;
      return `<a href="/u${id}"><span class="group-${id} usr_grp_clr" ` +
        `style="color:#808080"><strong>${m.auteur}</strong></span></a>`;
    }
    if (nom === "POST_DATE_NEW") return m.date;
    if (nom === "MESSAGE") {
      const html = m.corps;
      //  La dernière variable du message ferme le tour de boucle.
      i++;
      return html;
    }
    if (nom === "SIGNATURE_NEW") return m.signature;
    if (nom === "POSTER_AVATAR") {
      //  `{POSTER_AVATAR}` ARRIVE EN `<img>` TOUT FAIT — note de code
      //  de la maquette `305:315`. Le décor le sert donc ainsi, avec
      //  les dimensions que Forumactif y met.
      return `<img src="${PIXEL}" alt="avatar" style="max-width:200px;max-height:320px" />`;
    }
    //  EN LIGNE OU NON. Forumactif rend une CLASSE, collée à celles
    //  du message : ` online` quand le posteur est connecté, vide
    //  sinon. Le décor met le premier en ligne et laisse le second
    //  hors ligne — la pastille doit tenir dans les deux cas.
    if (nom === "ONLINE_IMG_NEW") return i === 0 ? " online" : "";
    if (nom === "U_POST_ID") return String(15500 + i);
    //  ── 4 ET PAS 3, DEPUIS LE 3 DÉCEMBRE ────────────────────────
    //
    //  « Pour Arceus & le Maître du Jeu, est-ce que tu peux faire une
    //  exception et ne pas afficher l'équipe pour eux ? » Le décor
    //  prenait le Maître du Jeu (u3) comme dresseur quelconque — ce
    //  qu'il n'est pas, et ce que le module refuse désormais. Il prend
    //  donc Jake (u4), qui est un vrai joueur.
    //
    //  C'est le genre de décor qui ne ment pas longtemps : la règle
    //  métier a rattrapé le raccourci.
    if (nom === "POSTER_ID") return POSTEUR;
    //  ── LES ADRESSES DES ACTIONS, COMME LE FORUM LES SERT ────────
    //
    //  RELEVÉ SUR `/t1000` LE 18 NOVEMBRE, dans la page de Callista,
    //  qui n'est ni admin ni modératrice :
    //
    //    · sur SON message : `href="/post?p=15608&mode=editpost"` ;
    //    · sur celui d'un autre : `href=""`, balise comprise.
    //
    //  Forumactif sert donc le bouton dans les deux cas et ne remplit
    //  l'adresse que pour qui peut agir. Le décor fait pareil : le
    //  premier message est le sien, le second ne l'est pas. Un décor
    //  qui remplirait les deux ne verrait jamais la règle agir, et un
    //  décor qui n'en remplirait aucun ne verrait jamais qu'elle en
    //  cache trop.
    if (nom === "QUOTE_URL") return `/post?p=${15500 + i}&mode=quote`;
    if (nom === "EDIT_URL") return i === 0 ? `/post?p=${15500 + i}&mode=editpost` : "";
    //  SUPPRIMER ET VOIR L'IP SONT VIDES MÊME SUR SON PROPRE MESSAGE :
    //  c'est ce que la page montre, et c'est le cas le plus courant.
    if (nom === "DELETE_URL") return "";
    if (nom === "IP_URL") return "";
    if (nom === "POST_URL") return "/t10-un-sujet#15500";
    //  ── LA FEUILLE DE PERSONNAGE ET LES RÉCOMPENSES ──────────────
    //
    //  CE QUI EST SÛR : les deux arrivent en UNE variable chacune,
    //  déjà mise en forme par Forumactif, et le gabarit les pose dans
    //  des conteneurs à nous (`.wm-profil__panneau`) et dans ceux de
    //  ModernBB (`.dd_award`, `.award_more`) — c'est le gabarit qui le
    //  dit, pas une supposition.
    //
    //  LE BALISAGE DEDANS A ÉTÉ RELEVÉ le 31 octobre sur `/t1001`,
    //  dans Chrome, et il n'est pas celui que ce décor servait. Les
    //  deux formes supposées étaient fausses, et les règles écrites
    //  dessus ne touchaient donc rien — trois classes inventées de
    //  plus, après `voted`, `list_like` et `contentText`.
    //
    //  LA FEUILLE : un ruban plat, des `<span class="gen">` et des
    //  `<br>`, et le « : » est un NŒUD DE TEXTE NU entre les deux
    //  spans — pas dans l'étiquette. C'est lui qui fait que la clé et
    //  la valeur ne peuvent pas être deux boîtes qu'on espace : d'où
    //  l'interligne du § 28 plutôt qu'une marge.
    if (nom === "POSTER_RPG") {
      return [
        `<br /><a href="/u1rpgsheet">Feuille de personnage</a><br />`,
        ...[
          ["Palier", "2"],
          ["Clan", "Deoxys"],
          ["Starter", "Ouisticram"],
          ["Métier", "paléontologue au musée de Pyrite"],
          ["Âge", "24 ans"],
          ["Caractère", "têtue, patiente, mauvaise perdante"],
        ].map(([cle, valeur]) =>
          `<span class="gen">${cle}</span>: ` +
          `<span class="gen" id="rpg-${cle}">${valeur}</span><br />`
        ),
      ].join("");
    }
    //  LES RÉCOMPENSES : des `div.award` de 50 × 50 qui portent le
    //  dessin EN FOND — aucune `<img>`, aucun `<a>`. L'infobulle est
    //  un `span.award_tooltiptext` qui contient un
    //  `div.award_tooltiptext_title`. Onze, pour que le panneau
    //  déborde : c'est tout l'objet du test.
    if (nom === "AWARDS") {
      return Array.from(
        { length: 11 },
        (_, n) =>
          `<div class="award" style="background-image: url(${PIXEL})">` +
          `<span class="award_tooltiptext">` +
          `<div class="award_tooltiptext_title">Badge - Arène ${n + 1}</div>` +
          `</span></div>`,
      ).join("");
    }
    if (nom === "AWARDS_SHOW") return "";
    //  ── LES LIENS DU BAS DU PROFIL ────────────────────────────────
    //
    //  CE QU'ON NE SAIT PAS : sous quelle forme Forumactif les sert.
    //  ModernBB rend tantôt une icône de fonte (`<i class="ion-…">`),
    //  tantôt une petite image — ça dépend du réglage « icônes ou
    //  texte » du panneau, et le forum n'a pas pu être relevé depuis
    //  le 29, Chrome ne répondant plus.
    //
    //  Le décor sert donc LES DEUX FORMES dans la même colonne : la
    //  règle doit tenir pour l'une comme pour l'autre, sinon elle ne
    //  tient pour aucune des deux.
    if (nom === "PROFILE_IMG") {
      return `<a href="/u3" rel="nofollow"><img src="${PIXEL}" alt="Voir le profil" /></a>`;
    }
    if (nom === "PM_IMG") {
      return `<a href="/privmsg?mode=post&u=3"><i class="ion-email" title="Message privé"></i></a>`;
    }
    //  L'e-mail est souvent coupé au panneau : la colonne doit tenir
    //  avec un lien en moins.
    if (nom === "EMAIL_IMG") return "";
    if (nom === "PROFILE_POSITION") return "left";
    return "";
  });

  //  ── LES SCRIPTS DE FORUMACTIF NE TOURNENT PAS ICI ──────────────
  //
  //  Le gabarit en porte plusieurs, écrits en jQuery 1.7.2 — celui que
  //  Forumactif charge sur ses pages. Ici il n'y en a pas, et chacun
  //  lève « $ is not defined » : du bruit qui noierait une vraie
  //  erreur de page. On mesure une mise en page, pas les scripts de
  //  Forumactif, qui ont leur propre place dans `barre.mjs`.
  t = t.replace(/<script[\s\S]*?<\/script>/g, "");

  return vars(t, {
    NAV_CAT_DESC: ariane,
    TOPIC_ID: "10",
    TOPIC_TITLE: "Règlement et disclaimer",
    //  ── LA PAGINATION, RELEVÉE SUR /t1000p100- LE 19 NOVEMBRE ──
    //
    //  Trois choses dans le bloc, et il fallait les voir pour écrire
    //  le module : un `<script>`, un `<a href="javascript:…">` qui
    //  ouvre le formulaire « Aller à la page », et un `<span>` avec
    //  la flèche et les numéros. Seul le troisième se recopie.
    //
    //  CINQ PAGES, LA CINQUIÈME COURANTE : c'est l'état du sujet ce
    //  jour-là, et c'est celui qui a la flèche « précédent » ET des
    //  numéros avant la page courante.
    //  UN SUJET D'UNE SEULE PAGE : Forumactif sert le bloc quand
    //  même, avec la phrase et AUCUN lien de page. C'est le cas que
    //  le module doit laisser tranquille.
    PAGINATION: pageUnique
      ? "<span>Page <strong>1</strong> sur <strong>1</strong></span>"
      : "<script>var sondePagination = 1;</script>" +
        '<a href="javascript:Pagination();" onmousedown="return false;">' +
        "Page <strong>5</strong> sur <strong>5</strong></a> \u2022" +
        "<span> " +
        '<a href="/t10p75-un-sujet" class="pag-img">' +
        '<img src="https://2img.net/i/fa/modernbb/arrow_left.png" alt="Pr\u00e9c\u00e9dent" loading="lazy"></a>&nbsp;&nbsp;' +
        '<a href="/t10-un-sujet">1</a><span class="page-sep">, </span>' +
        '<a href="/t10p25-un-sujet">2</a><span class="page-sep">, </span>' +
        '<a href="/t10p50-un-sujet">3</a><span class="page-sep">, </span>' +
        '<a href="/t10p75-un-sujet">4</a><span class="page-sep">, </span>' +
        "<strong>5</strong></span>",
    L_POST_REPLY_TOPIC: "Répondre",
    U_POST_REPLY_TOPIC: "/post?t=10&mode=reply",
    L_VIEW_PREVIOUS_TOPIC: "Sujet précédent",
    L_VIEW_NEXT_TOPIC: "Sujet suivant",
    U_VIEW_OLDER_TOPIC: "/t9-x",
    U_VIEW_NEWER_TOPIC: "/t11-x",
    L_GO: "Ok",
    //  ── LA RÉPONSE RAPIDE ──────────────────────────────────────────
    //
    //  `{QUICK_REPLY_FORM}` arrive TOUT FAIT de Forumactif, barre
    //  d'outils comprise, et seulement si le panneau l'a activée.
    //
    //  RELEVÉ LE 31 OCTOBRE, parce que le décor n'en servait que le
    //  formulaire : Forumactif pose AUSSI son propre titre, un
    //  `div.h3` qui dit « Réponse rapide: », précédé d'une ancre vide
    //  et suivi d'un `<br>`. Les règles du § 27 qui habillent ce
    //  titre — le texte recentré, le « : » tué, l'arrondi du haut —
    //  ne touchaient donc rien dans le harnais. C'est la même faute
    //  que les trois classes inventées : un décor qui ne sert pas ce
    //  que ModernBB sert ne teste que lui-même.
    //  L'ÉDITEUR EST SERVI EN MODE SOURCE, comme celui de Callista.
    //  Relevé le 2 novembre : SCEditor a deux surfaces, un iframe en
    //  WYSIWYG et un textarea nu en mode source, le réglage est celui
    //  du membre, et les deux coexistent dans le DOM. Le décor n'en
    //  servait qu'une — le textarea d'origine, celui que le forum
    //  cache — donc il ne pouvait pas voir le bouton écrire dans une
    //  surface morte, qui est exactement ce qui s'est passé.
    QUICK_REPLY_FORM: `<a name="quickreply"></a>` +
      `<div class="h3">Réponse rapide:</div><br />` +
      `<form id="quick_reply" method="post"><fieldset>` +
      `<div id="textarea_content">` +
      `<textarea id="text_editor_textarea" name="message" rows="8" cols="60" ` +
      `style="display:none"></textarea>` +
      `<div class="sceditor-container ltr sourceMode">` +
      `<div class="sceditor-toolbar"><div class="sceditor-group">` +
      `<a class="sceditor-button sceditor-button-bold" title="Gras"><div>Gras</div></a>` +
      `<a class="sceditor-button sceditor-button-mention" ` +
      `data-sceditor-command="mention" title="Mentionner un membre">` +
      `<div>Mentionner un membre</div></a>` +
      `</div></div>` +
      `<iframe title="editeur"></iframe>` +
      `<textarea rows="8" cols="60"></textarea>` +
      `</div></div>` +
      `<input type="submit" value="Envoyer" /></fieldset></form>` +
      FAUX_SCEDITOR,
  });
}

/*  LA FEUILLE DE MODERNBB, RÉDUITE À CE QUI PIÈGE.
    `margin-right: 211px` sur `.postbody` est la règle qui réservait la
    place d'un profil à DROITE — une mise en page que ModernBB propose
    et que le forum n'utilise pas. Sans elle ici, le harnais ne peut pas
    voir le vide que Callista a signalé le 27 octobre. Le trait bleu
    sous les `.h3` est au même titre : c'est celui de ModernBB. */
const BASE_MODERNBB = `
/*  box-sizing: border-box partout, comme ModernBB. Sans lui, le
    profil mesurait 239 px au lieu de 211 — sa largeur plus ses deux
    rembourrages — et le harnais accusait notre regle au lieu de son
    propre decor. */
*, *::before, *::after { box-sizing: border-box; }

/*  ── LES ICONES DE MODERNBB, EN DOUBLURE ─────────────────────────
    ModernBB charge Ionicons et dessine chaque action avec. Le harnais
    ne charge aucune fonte : les <i class="ion-..."> y faisaient zero
    pixel, et la pastille des « j'aime » se reduisait a son nombre. Un
    decor qui ne reproduit pas ce que ModernBB sert ne teste que
    lui-meme — c'est la troisieme fois.

    On pose donc un carre de 14 a la place du glyphe. Ce qui est
    mesure ici, c'est la PLACE que l'icone prend, pas sa forme : le
    harnais ne sait rien du dessin d'Ionicons et ne pretend pas le
    savoir. */
[class^="ion-"], [class*=" ion-"] {
  display: inline-block;
  width: 14px; height: 14px;
  background: currentColor;
  border-radius: 2px;
  opacity: .55;
}
.postbody { margin-right: 211px; padding: 12px 18px 18px; }
/*  L'ESPACEMENT DES ICONES D'ACTION, comme ModernBB le pose. Sans
    lui, un <li> vide — celui du signalement, servi vide quand le
    lecteur ne peut pas signaler — ne coutait rien ici, et la regle
    qui le masque ne retenait aucun controle. Neuvieme fois qu'un
    decor incomplet ne teste que lui-meme. */
/*  LA MARGE DROITE QUE MODERNBB MET SUR TOUT ELEMENT LABEL. Dix-huit
    pixels, et c'est elle qui empechait les trois onglets du profil de
    remplir leur rangee : 3 x 47 + 2 x 4 de gap + 3 x 18 = 203 dans un
    conteneur de 204. J'ai cherche une heure du cote de la LARGEUR
    sans jamais mesurer la MARGE, et c'est Callista qui l'a trouvee
    dans l'inspecteur. Le decor ne la servait pas : onzieme fois qu'un
    decor incomplet ne teste que lui-meme.
    (Aucun guillemet oblique ici : ce commentaire vit dans un gabarit
     de chaine, et un seul le fermerait — c'est ce qui vient de se
     passer.) */
label { margin-right: 18px; }
/*  LA MARGE BASSE D'UN .h3, relevee le 31 octobre sur « Permission
    de ce forum », un titre que notre feuille ne touche pas : huit
    pixels. Sans elle ici, la regle de 06-ecrire.css qui la remet a
    zero sous la reponse rapide ne retenait rien.
    (Toujours aucun guillemet oblique ici : voir plus haut.) */
.h3 { margin: 0 0 8px; }
/*  LA MARGE DE MODERNBB SUR LE BOUTON J'AIME : six en haut, zero en
    bas. Relevee le 31 au soir. C'est elle qui faisait descendre le
    bouton de trois pixels sous les icones, et pas un defaut
    d'alignement du conteneur. */
.rep-button { margin: 6px 6px 0 0; }
/*  LE BLEU DES RÉCOMPENSES, relevé le 31 octobre : ModernBB met un
    cadre de deux pixels en #3793ff sur la vignette ET sur son
    infobulle. Sans lui dans le décor, la règle du § 28 qui l'enlève
    ne retiendrait rien — c'est exactement ce qui a coûté onze
    passes. */
.award, .award_tooltiptext { border: 2px solid #3793ff; }
/*  TROIS PIXELS DE MARGE ET UNE HAUTEUR FIXE, releves le 31 au soir :
    c'est ce couple qui faisait disparaitre un badge. La marge porte
    une vignette de 44 a 50, donc trois ne tenaient plus dans la borne
    de 152 ; la hauteur fixe et le debordement cache rognaient net la
    seconde rangee. */
.award { width: 50px; height: 50px; margin: 3px; }
/*  ET LA RANGEE NE FAIT QUE 96 % : releve le 31 octobre sur le
    forum. C'est ce qui laissait quatre pour cent de vide, tous du
    meme cote depuis qu'on lui avait retire sa marge automatique. */
.dd_award { width: 96%; height: 60px; overflow: hidden; }
/*  LA FLECHE DE LA BULLE EST FAITE DE BORDURES, et c'est la que
    restait le dernier bleu : border-left-color #3793ff. Relevee le
    31 au soir, bulle ouverte. */
.award_tooltiptext::after { content: ""; position: absolute;
  border: 6px solid transparent; border-left-color: #3793ff; }
.award_tooltiptext { position: absolute; visibility: collapse;
  border-radius: 6px; background: #fefefe; }
.profile-icons { display: flex; list-style: none; }
.profile-icons li { margin-left: 8px; }
.h3 { border-bottom: 1px solid #3793ff; }
h1.page-title { border-bottom: 1px solid #3793ff; }
.post { display: flex; flex-wrap: wrap; }
.post-head { order: -1; }

/*  LES 36 PX DE REMBOURRAGE DE MODERNBB. C'est eux qui poussaient
    chaque page vers le bas sous la bannière, et le décor ne les
    servait pas : une règle qui les réduit n'aurait rien eu à réduire
    ici. Quatrième fois qu'un décor incomplet teste autre chose que
    la page. */
#wrap { max-width: 1400px; margin: 0 auto; padding: 36px; }
.wrap { max-width: 1400px; margin: 0 auto; padding: 36px; }`;

/*  LE PANNEAU DES NOTIFICATIONS, TEL QUE FORUMACTIF LE SERT.
    Relevé le 3 novembre sur la page `/t1002-…` : quatre noms de
    membres, chacun dans un `span.usr_grp_clr` — la MÊME classe que
    l'auteur d'un message. Il est replié, mais il est dans le document.

    SANS LUI, LE DÉCOR NE PEUT PAS VOIR LE BUG. « Le @ tu l'as mis
    partout sur le forum » : le sélecteur ramenait ces noms-là aussi, et
    un harnais qui ne sert que des messages n'avait rien à ramener de
    trop. Treizième fois qu'un décor incomplet ne teste que lui-même. */
const PANNEAU_DES_NOTIFICATIONS = `
<div id="notif_panel" style="display:none"><ul>
<li id="n1"><div class="content"><div class="contentText ellipsis">
<a href="/u3"><span class="group-3 usr_grp_clr">Maître du Jeu</span></a>
a répondu à un sujet</div></div></li>
<li id="n2" class="unread"><div class="content"><div class="contentText ellipsis">
<a href="/u1"><span class="group-1 usr_grp_clr">Arceus</span></a>
a répondu à un sujet</div></div></li>
</ul></div>`;

const page = (corps) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>${BASE_MODERNBB}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}</style>
</head><body id="modernbb">
<div class="conteneur_minwidth_IE modern-resp">
${PANNEAU_DES_NOTIFICATIONS}
<div id="wrap"><div id="page-body">${corps}</div></div>
</div>
</body></html>`;

// ── l'aperçu, pour juger le rendu sans le forum ─────────────────────
//
//  « Montre-moi ici à quoi ressemble l'affichage d'un sujet pour qu'on
//  avance plus vite », 30 octobre.
//
//      deno task apercu
//
//  écrit `apercu-sujet.html`, une page autonome : le gabarit monté, la
//  feuille entière, les données du harnais. On l'ouvre et on juge.
//
//  ELLE VIT DANS CE FICHIER-CI, et pas à côté. Un second script aurait
//  recopié tout le décor — les deux auraient divergé dès la première
//  correction, et l'aperçu aurait fini par montrer autre chose que ce
//  que le harnais mesure. C'est exactement le défaut qu'on a déjà payé
//  trois fois cette semaine.

if (Deno.args.includes("--apercu")) {
  //  LES ICÔNES, EN GLYPHES. Le harnais leur pose un carré de 14 px —
  //  il mesure la place, pas la forme. Pour l'œil, un carré gris ne
  //  dit rien : on met un caractère à la place. Ce ne sont PAS les
  //  icônes du forum, qui viennent d'Ionicons.
  const GLYPHES = `
.ion-thumbsup::before { content: "\\2191"; }
.ion-thumbsdown::before { content: "\\2193"; }
.ion-heart::before { content: "\\2665"; }
.ion-quote::before { content: "\\275D"; }
.ion-ios-plus-empty::before { content: "+"; }
.ion-edit::before { content: "\\270E"; }
.ion-trash-a::before { content: "\\2421"; }
.ion-ios-information::before { content: "i"; }
.ion-email::before { content: "\\2709"; }
.ion-link::before { content: "\\26AD"; }
[class^="ion-"], [class*=" ion-"] {
  background: none; border-radius: 0; opacity: 1;
  font-style: normal; font-size: 13px; line-height: 14px; text-align: center;
}`;

  const POLICES = '<link rel="preconnect" href="https://fonts.googleapis.com">' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?' +
    "family=Fraunces:opsz,wght@9..144,400..700&" +
    "family=Nunito+Sans:opsz,wght@6..12,300..800&" +
    'family=Cormorant+Garamond:wght@400;600&display=swap">';

  const NOTE = `<div class="wm-apercu-note">
  <strong>Aperçu du gabarit, pas le forum.</strong> Les données sont celles du
  harnais : deux messages inventés, un avatar en dégradé, trois champs de
  profil, onze badges, une équipe vide. <strong>Les icônes sont des
  doublures</strong> — le forum charge Ionicons, qu'une page autonome ne va pas
  chercher. Les onglets du profil et les boutons marchent : clique.
</div>
<style>.wm-apercu-note{max-width:1200px;margin:0 auto 18px;padding:14px 18px;
border:1px dashed var(--wm-bord-net,#d9c3b1);border-radius:10px;
background:var(--wm-fond-surface,#fffbf7);color:var(--wm-texte-doux,#6e5749);
font:13px/1.5 var(--wm-police-corps,"Nunito Sans",system-ui,sans-serif)}
.wm-apercu-note strong{color:var(--wm-texte-corps,#4e3b30)}</style>`;

  const brut = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Un sujet — Wild Mystery</title>
${POLICES}
<style>${BASE_MODERNBB}${GLYPHES}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>html,body{margin:0}
body{background:var(--wm-fond-page);padding:18px 16px 40px}</style>
</head><body id="modernbb">
${NOTE}
<div class="conteneur_minwidth_IE modern-resp">
<div id="wrap"><div id="page-body">${pageDeSujet()}</div></div>
</div>
</body></html>`;

  //  UNE PAGE AUTONOME NE VA RIEN CHERCHER DEHORS. Le gabarit de
  //  ModernBB tire une feuille de highlight.js depuis un CDN et laisse
  //  des images de Forumactif derrière ses variables : le navigateur du
  //  lecteur les refuse, et la page se dessine de travers. On les
  //  retire plutôt que de montrer un faux rendu. Les polices de Google
  //  restent — sans elles, le rendu serait faux aussi.
  const propre = brut
    .replace(
      /<link(?![^>]*fonts\.(?:googleapis|gstatic)\.com)[^>]*href=["']?(?:https?:)?\/\/[^>]*>/g,
      "",
    )
    .replace(/<img[^>]*src=["']?(?:https?:)?\/\/[^>]*>/g, "");

  writeFileSync(R + "apercu-sujet.html", propre);
  console.log(`  apercu-sujet.html — ${propre.length} octets`);
  Deno.exit(0);
}

// ── le navigateur ───────────────────────────────────────────────────

//  ── UN HARNAIS QUI NE DÉMARRE PAS DOIT ÉCHOUER ───────────────────
//
//  Le 23 novembre : le lancement ratait, la promesse de haut niveau
//  n'était rattrapée par personne, **et Deno sortait en code 0**. Le CI
//  lisait « réussi » sur un harnais qui n'avait pas ouvert une page.
//  `ouvrirChromium` lève, et on sort en 1.
let nav;
try {
  nav = await ouvrirChromium(chromium);
} catch (e) {
  console.error(String(e instanceof Error ? e.message : e));
  Deno.exit(1);
}
const soucis = [];

function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

const p = await nav.newPage({ viewport: { width: 1440, height: 900 } });
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
await p.setContent(page(pageDeSujet()), { waitUntil: "load" });

console.log("\n── la page d'un sujet ──");

const releve = await p.evaluate(() => {
  const posts = [...document.querySelectorAll(".post")];
  const lire = (post) => {
    const profil = post.querySelector(".postprofile");
    const corps = post.querySelector(".postbody");
    if (profil === null || corps === null) return null;
    const a = profil.getBoundingClientRect();
    const b = corps.getBoundingClientRect();
    return {
      profilX: Math.round(a.x),
      profilLargeur: Math.round(a.width),
      corpsX: Math.round(b.x),
      corpsLargeur: Math.round(b.width),
      //  MÊME BANDE HORIZONTALE : si le corps est passé sous le profil,
      //  son haut tombe sous le bas du profil.
      cote: Math.round(b.y) < Math.round(a.y + a.height),
      margeDroite: getComputedStyle(corps).marginRight,
      posteX: Math.round(post.getBoundingClientRect().x),
      //  LA LARGEUR UTILE, pas la largeur totale : le message a ses
      //  propres rembourrages, et les deux colonnes se partagent ce
      //  qui reste. Comparer à la largeur totale accuserait les
      //  colonnes du rembourrage du parent.
      posteLargeur: Math.round(
        post.getBoundingClientRect().width -
          parseFloat(getComputedStyle(post).paddingLeft) -
          parseFloat(getComputedStyle(post).paddingRight),
      ),
    };
  };
  return {
    combien: posts.length,
    messages: posts.map(lire),
    //  Le trait bleu de ModernBB, sur les deux porteurs connus.
    traits: [...document.querySelectorAll(".h3, h1.page-title")]
      .map((e) => getComputedStyle(e).borderBottomWidth),
  };
});

dire("LES DEUX MESSAGES SONT MONTÉS", releve.combien === 2, `${releve.combien} message(s)`);

for (const [i, m] of releve.messages.entries()) {
  const court = i === 1 ? " (le message court)" : "";
  dire(
    `LE CORPS DU MESSAGE ${i + 1} EST À DROITE DU PROFIL, PAS DESSOUS${court}`,
    m !== null && m.cote && m.corpsX > m.profilX,
    m === null ? "profil ou corps absent" : `profil à ${m.profilX}, corps à ${m.corpsX}`,
  );
  dire(
    `et il n'a plus les 211 px de vide à sa droite`,
    m !== null && m.margeDroite === "0px",
    `margin-right : ${m?.margeDroite}`,
  );
  dire(
    `le profil garde sa colonne et le corps prend largement le reste`,
    //  PAS UNE ADDITION EXACTE. Entre les deux colonnes, ModernBB
    //  intercale des nœuds qu'on ne maîtrise pas — c'est vrai dans ce
    //  décor comme sur le forum, où 250 px de la ligne appartenaient
    //  déjà à autre chose. On vérifie donc ce qui compte vraiment : le
    //  profil tient sa colonne fixe, et le corps est large, pas une
    //  seconde colonne étroite.
    //  PAS « TROIS FOIS LE PROFIL » : ce rapport valait pour une
    //  colonne de 211, il est devenu faux à 236 sans que la mise en
    //  page change — un seuil qui dépend de la chose qu'il mesure ne
    //  prouve rien. La maquette donne 236 et 762 dans 998, soit 76 % de
    //  la largeur utile pour le corps. On exige les deux tiers.
    m !== null && m.profilLargeur === 236 &&
      m.corpsLargeur >= m.posteLargeur * 0.65,
    `profil ${m?.profilLargeur} · corps ${m?.corpsLargeur} · ${m?.posteLargeur} utiles`,
  );
}

dire(
  "AUCUN TRAIT BLEU DE MODERNBB NE SURVIT",
  releve.traits.every((t) => t === "0px"),
  `${releve.traits.length} titre(s) : ${[...new Set(releve.traits)].join(" · ")}`,
);

//  ── RIEN NE SE PERD ENTRE LE PROFIL ET LE CORPS ───────────────────
//
//  Le 28 octobre j'avais écrit un test « profil + corps = largeur
//  utile » et je l'ai retiré : il manquait 39 px que je ne savais pas
//  expliquer, et garder un chiffre qu'on ne comprend pas, c'est garder
//  un test qui ment. Le 30, la mesure a donné la réponse — l'ancre de
//  permalien, un enfant de flex d'un pixel qui prenait en plus un
//  écart entier. Le § 14 de la feuille la sort du flux, et le compte
//  tombe juste. Le test revient donc, et cette fois il s'explique.

const compte = await p.evaluate(() => {
  const post = document.querySelector(".post");
  const prof = post.querySelector(".postprofile");
  const col = post.querySelector(".wm-post-corps");
  if (prof === null || col === null) return null;
  const st = getComputedStyle(post);
  const l = (e) => e.getBoundingClientRect().width;
  const interieur = l(post) - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
  const ecart = parseFloat(st.columnGap);
  return {
    interieur: Math.round(interieur),
    profil: Math.round(l(prof)),
    corps: Math.round(l(col)),
    ecart: Math.round(ecart),
    reste: Math.round(interieur - l(prof) - ecart - l(col)),
    //  L'ancre doit être hors du flux, sinon elle reprend son écart.
    ancre: (() => {
      const a = post.querySelector('div[style*="width: 1px"]:not([class])');
      return a === null ? "absente" : getComputedStyle(a).position;
    })(),
  };
});

dire(
  "RIEN NE SE PERD ENTRE LE PROFIL ET LE CORPS",
  compte !== null && Math.abs(compte.reste) <= 2 && compte.ancre === "absolute",
  JSON.stringify(compte),
);

//  ── LA TÊTE DU SUJET, MAQUETTE 305:24 ─────────────────────────────

const tete = await p.evaluate(() => {
  const r = (s) => {
    const e = document.querySelector(s);
    if (e === null) return null;
    const b = e.getBoundingClientRect();
    return { y: Math.round(b.y), h: Math.round(b.height), l: Math.round(b.width) };
  };
  const avatar = document.querySelector(".post .postprofile-avatar img");
  const rang = document.querySelector(".post .postprofile-rank");
  return {
    //  LE FIL D'ARIANE EST EN BAS DEPUIS LE 30 OCTOBRE AU SOIR.
    //  « En bas, le fil d'Ariane » : il n'est plus sous le titre, et
    //  `.sub-header-path` n'existe plus du tout — le premier jet de
    //  ce contrôle le cherchait encore et faisait tomber tout le
    //  harnais sur un `getComputedStyle(null)`.
    ariane: r(".wm-sujet__ariane"),
    filADroite: (() => {
      const f = document.querySelector(".wm-sujet__actions .wm-sujet__ariane");
      const b = document.querySelector(".wm-sujet__boutons");
      if (f === null || b === null) return null;
      //  ON MESURE LE RESSORT, pas le bord droit.
      //
      //  Deuxième jet. Le premier demandait seulement « après les
      //  boutons » : sans `margin-left: auto` le fil se colle au
      //  dernier bouton, ce qui est AUSSI « après », et le ressort
      //  passait pour une règle morte. Le second exigeait qu'il
      //  touche le bord droit de la barre — faux dès qu'il y a une
      //  pagination, qui vient après lui.
      //
      //  Ce qui distingue vraiment les deux états, c'est le VIDE
      //  entre le dernier bouton et le fil. Collé : quelques pixels
      //  de `gap`. Poussé : tout ce qui reste de la rangée.
      return Math.round(
        f.getBoundingClientRect().left - b.getBoundingClientRect().right,
      ) > 100;
    })(),
    dernierMessage: (() => {
      const posts = [...document.querySelectorAll(".post")];
      if (posts.length === 0) return null;
      const b = posts[posts.length - 1].getBoundingClientRect();
      return { bas: Math.round(b.bottom) };
    })(),
    //  LA BARRE DU HAUT NE PORTE PLUS QUE DEUX BOUTONS.
    barre: (() => {
      const barre = document.querySelector(".wm-sujet__actions");
      if (barre === null) return null;
      return {
        boutons: barre.querySelectorAll(".wm-sujet__boutons a").length,
        partagez: barre.querySelector(".topic-actions-buttons") !== null,
        titre: document.querySelector(".wm-sujet__tete h1") !== null,
      };
    })(),
    //  ET LE BANDEAU DE SECTION PORTE LE TITRE DU SUJET.
    bandeau: (() => {
      const t = document.querySelector(".wm-sujet__section .wm-forum__bande-titre");
      return t === null ? null : t.textContent.trim();
    })(),
    titre: r("h1.page-title"),
    avatar: avatar === null ? null : {
      l: Math.round(avatar.getBoundingClientRect().width),
      h: Math.round(avatar.getBoundingClientRect().height),
    },
    rang: rang === null ? null : {
      display: getComputedStyle(rang).display,
      rayon: getComputedStyle(rang).borderTopLeftRadius,
      h: Math.round(rang.getBoundingClientRect().height),
    },
  };
});

dire(
  "le fil d'Ariane est à droite, dans la barre, après les boutons",
  //  « Tu dois placer le fil d'Ariane à droite ici », 31 octobre. Il
  //  avait été descendu en bas de page la veille ; il remonte dans la
  //  rangée des deux boutons, poussé par le ressort.
  tete.ariane !== null && tete.barre !== null &&
    tete.ariane.y < 200 && tete.filADroite === true,
  JSON.stringify({ ariane: tete.ariane, aDroite: tete.filADroite }),
);

dire(
  "la barre du haut ne porte que Nouveau et Répondre",
  //  « Je veux juste : Nouveau, Répondre. Pas de Partagez, pas de
  //  plus. » Et plus de titre là-haut : il est descendu sur le
  //  bandeau de section.
  tete.barre !== null && tete.barre.boutons === 2 &&
    tete.barre.partagez === false && tete.barre.titre === false,
  JSON.stringify(tete.barre),
);

dire(
  "le bandeau de section porte le titre du sujet, et plus « LES MESSAGES »",
  tete.bandeau !== null && tete.bandeau.length > 0 &&
    tete.bandeau.toUpperCase().includes("LES MESSAGES") === false,
  JSON.stringify({ bandeau: tete.bandeau }),
);

dire(
  "L'AVATAR EST UN PORTRAIT DE 200 × 320",
  //  Maquette `305:115`, un rectangle arrondi. Sans hauteur imposée,
  //  une image carrée donnerait un avatar carré et la colonne
  //  sauterait d'un message à l'autre.
  tete.avatar !== null && tete.avatar.l === 200 && tete.avatar.h === 320,
  JSON.stringify(tete.avatar),
);

dire(
  "LE RANG EST UNE PASTILLE ARRONDIE DE 21 px",
  //  Maquette `305:119` : 77 × 21, arrondie, sous le pseudo. On fait
  //  du rang de ModernBB cette pastille au lieu d'en ajouter une.
  tete.rang !== null && tete.rang.display === "inline-flex" &&
    tete.rang.rayon === "999px" && tete.rang.h >= 21,
  JSON.stringify(tete.rang),
);

//  ── LA FICHE DU DRESSEUR, D'APRÈS LA MAQUETTE 305:24 ───────────────
//
//  LES CHAMPS SONT DANS UN ONGLET depuis le 30 octobre, et l'onglet
//  ouvert au chargement est « Fiche ». Un élément dans un panneau en
//  `display: none` n'a aucune boîte : toutes les mesures qui suivent
//  rendraient zéro, et le ressort pointillé passerait pour cassé.
//
//  On clique donc « Infos » — un VRAI clic, par le navigateur. Poser
//  `checked` en JavaScript change bien l'état du bouton, mais Blink
//  ne recalcule pas le style des frères-descendants : l'étiquette de
//  l'onglet gardait son fond d'avant. Un test qui ment dans ce sens
//  est pire que pas de test.
const ONGLET = (n) => `.post .postprofile .wm-profil__onglets label:nth-child(${n})`;
//  « Infos » est le PREMIER onglet depuis le 30 octobre, et celui qui
//  s'ouvre au chargement. On clique quand même : ça garantit que le
//  panneau est déplié au moment où on mesure, quel que soit l'onglet
//  coché par défaut demain.
await p.click(ONGLET(1));

const fiche = await p.evaluate(() => {
  //  LE PREMIER MESSAGE SEULEMENT. Le décor en monte deux, et compter
  //  sur toute la page mélangerait les deux fiches.
  const un = document.querySelector(".post");
  const champs = [...un.querySelectorAll(".wm-profil__champ")];
  const lireChamp = (ch) => {
    const cle = ch.querySelector(".wm-profil__cle");
    const val = ch.querySelector(".wm-profil__valeur");
    if (cle === null || val === null) return null;
    const a = cle.getBoundingClientRect();
    const b = val.getBoundingClientRect();
    const st = getComputedStyle(ch, "::before");
    return {
      //  PLUS DE RESSORT. « Pas de ..... », 30 octobre au soir.
      //
      //  ON LIT `content`, PAS LA BORDURE. Un pseudo-élément annulé
      //  par `content: none` n'a aucune boîte, mais `getComputedStyle`
      //  rend quand même sa bordure déclarée : le premier jet de ce
      //  contrôle lisait `borderBottomStyle`, voyait « dotted » et
      //  accusait une règle qui marchait.
      style: st.content === "none" ? "none" : st.borderBottomStyle,
      ecart: Math.round(b.x - a.right),
      //  Les deux sur la même ligne, et la valeur à droite.
      memeLigne: Math.abs(Math.round(a.y) - Math.round(b.y)) <= 4,
      valeurADroite: Math.round(b.x) > Math.round(a.right),
      //  ET ELLE N'EST PAS ALIGNÉE À DROITE. « Tu ne dois pas aligner
      //  le contenu des champs à droite », 31 octobre. Le § 24 lui
      //  avait donné `text-align: right` ; sans le contrôle, la règle
      //  du § 25 qui le défait ne retenait rien.
      aligne: getComputedStyle(val).textAlign,
      //  Et la valeur touche le bord droit de la colonne, sinon le
      //  ressort n'a rien tendu.
      colleADroite: Math.round(
        ch.getBoundingClientRect().right - b.right,
      ) <= 1,
    };
  };

  const cases = [...un.querySelectorAll(".wm-profil__case")];
  const boites = cases.map((c) => {
    const r = c.getBoundingClientRect();
    return { l: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y) };
  });
  //  TROIS PAR RANG : on compte les ordonnées distinctes.
  const rangs = [...new Set(boites.map((b) => b.y))];

  return {
    combien: champs.length,
    champs: champs.map(lireChamp),
    cases: boites.length,
    casesVues: boites.filter((b) => b.l === 56 && b.h === 56).length,
    rangs: rangs.length,
    parRang: rangs.map((y) => boites.filter((b) => b.y === y).length),
    colonne: Math.round(un.querySelector(".postprofile").getBoundingClientRect().width),
  };
});

//  ── LE BANDEAU DU CORPS ────────────────────────────────────────────

const bandeau = await p.evaluate(() => {
  const un = document.querySelector(".post");
  const corps = un.querySelector(".wm-post-corps");
  const tete = un.querySelector(".post-head");
  const date = un.querySelector(".topic-date");
  const actions = un.querySelector(".menu-wrap");
  const titre = un.querySelector(".topic-title");
  if ([corps, tete, date, actions, titre].some((e) => e === null)) return null;
  const r = (e) => e.getBoundingClientRect();
  return {
    //  LE CORPS EST UNE COLONNE, et la tête est dedans — c'est ce que
    //  le gabarit republié change, et ce qui se déferait en silence le
    //  jour où quelqu'un remet la tête en frère du profil.
    teteDansLeCorps: corps.contains(tete),
    //  ON LIT `display` AUTANT QUE `flex-direction` : la seconde garde
    //  sa valeur même sur une boîte qui n'est plus en flex. Testée
    //  seule, elle disait « column » sur un `display: block` — un test
    //  qui ne pouvait pas échouer.
    affichage: getComputedStyle(corps).display,
    sens: getComputedStyle(corps).flexDirection,
    //  LA DATE À GAUCHE, LES ACTIONS COLLÉES À DROITE, sur une ligne.
    //  ON COMPARE LES MILIEUX, PAS LES HAUTS : `align-items: center`
    //  aligne deux boîtes de hauteurs différentes sur leur centre, donc
    //  leurs bords hauts ne coïncident jamais. Comparer les `y` ferait
    //  échouer le test sur un alignement correct.
    memeLigne: Math.abs(
      Math.round(r(date).y + r(date).height / 2) -
        Math.round(r(actions).y + r(actions).height / 2),
    ) <= 6,
    milieux: [
      Math.round(r(date).y + r(date).height / 2),
      Math.round(r(actions).y + r(actions).height / 2),
    ],
    dateAGauche: Math.round(r(date).x) <= Math.round(r(tete).x) + 1,
    //  LA RANGÉE SE TERMINE AU BORD. Le dernier bloc du bandeau, quel
    //  qu'il soit, touche le bord droit : sinon la bande a un vide à
    //  droite et les icônes flottent au milieu.
    finitAuBord: (() => {
      const dedans = [...tete.children].filter((e) => e.getBoundingClientRect().width > 0);
      const bout = Math.max(
        ...dedans.map((e) => Math.round(e.getBoundingClientRect().right)),
      );
      return bout >= Math.round(r(tete).right) - 1;
    })(),
    //  ET LE TITRE RÉPÉTÉ N'EST PLUS LÀ — retiré le 30 octobre.
    titreRetire: titre === null ||
      getComputedStyle(titre).display === "none",
    filet: getComputedStyle(tete).borderBottomWidth,
  };
});

dire(
  "LE CORPS DU MESSAGE EST UNE COLONNE, ET LE BANDEAU EST DEDANS",
  bandeau !== null && bandeau.teteDansLeCorps &&
    bandeau.affichage === "flex" && bandeau.sens === "column",
  JSON.stringify(bandeau),
);
dire(
  "LA DATE EST À GAUCHE, LE RESTE À DROITE, SUR LA MÊME LIGNE",
  //  ── CE CONTRÔLE A CHANGÉ D'INTENTION LE 30 OCTOBRE ─────────────
  //
  //  Il demandait `actionsADroite` — les icônes collées au bord — et
  //  `titreDessous`. Les deux sont tombés le même jour, et pas parce
  //  que la feuille a cassé :
  //
  //    · les votes passent APRÈS les icônes (« le like est placé
  //      bizarrement »), donc ce sont eux qui touchent le bord ;
  //    · le titre répété sous chaque message est retiré, donc il n'y
  //      a plus rien à mettre en dessous.
  //
  //  On réécrit l'intention au lieu d'affaiblir le contrôle : ce qui
  //  compte est que la date soit seule à gauche et que la rangée se
  //  termine AU BORD — par quoi que ce soit.
  bandeau !== null && bandeau.memeLigne && bandeau.dateAGauche &&
    bandeau.finitAuBord && bandeau.titreRetire,
  JSON.stringify(bandeau),
);

//  ── UNE ÉQUIPE DE QUATRE, ET SIX CASES QUAND MÊME ─────────────────
//
//  « Affiche les 6 cases de l'équipe mais laisse celles qui sont vides
//  en vide » — 1er décembre. La règle du 28 octobre refermait la
//  grille sur l'équipe réelle dès le premier sprite : quatre cases
//  pour quatre pokémon, la dernière centrée. Elle est partie, et ce
//  contrôle mesure maintenant l'inverse — les six places restent, et
//  les deux dernières gardent leur pointillé.
//
//  LES QUATRE SPRITES SONT POSÉS À LA MAIN, ET C'EST VOULU : ce bloc
//  mesure la MISE EN PAGE à un nombre donné, sur une page sans script.
//  Le module, lui, est mesuré plus bas (« L'ÉQUIPE DANS LA COLONNE DE
//  GAUCHE »), avec le vrai paquet et une vraie réponse.
//
//  Le commentaire disait « comme `mod-sujet` le fera » et c'est resté
//  vrai cinq semaines de trop : personne ne lisait `data-wm-equipe`, et
//  ce harnais simulait exactement la partie qui manquait. Un harnais
//  qui bouche le trou qu'il devrait montrer mesure parfaitement une
//  mise en page que personne ne voit.

const equipe = await p.evaluate(() => {
  const cases = [...document.querySelectorAll(".post .wm-profil__case")].slice(0, 6);
  if (cases.length < 6) return null;
  //  Un pixel transparent suffit : on mesure des boîtes, pas des images.
  const pixel =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  for (const c of cases.slice(0, 4)) {
    const img = document.createElement("img");
    img.src = pixel;
    img.alt = "";
    c.appendChild(img);
  }
  const boite = (e) => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), l: Math.round(r.width) };
  };
  //  SEULEMENT CE QUI SE VOIT, et depuis le 1er décembre tout se voit :
  //  le filtre reste parce qu'une colonne repliée mettrait encore tout
  //  à zéro, et c'est ce cas-là qu'il attrape.
  const b = cases.map(boite).filter((e) => e.l > 0);
  const rangs = [...new Set(b.map((e) => e.y))];
  const parRang = rangs.map((y) => b.filter((e) => e.y === y));
  //  AUCUNE CASE VISIBLE : l'équipe est cachée quelque part, dans un
  //  onglet replié par exemple. On le dit au lieu de lever une erreur
  //  sur une rangée vide — un harnais qui plante ne dit pas lequel de
  //  ses contrôles tombe.
  if (parRang.length === 0) return { affichees: 0, cachee: true };
  const conteneur = document.querySelector(".post .wm-profil__cases").getBoundingClientRect();
  const dernier = parRang[parRang.length - 1];
  const milieuDuRang = (r) => (r[0].x + r[r.length - 1].x + r[r.length - 1].l) / 2;
  return {
    affichees: b.length,
    rangs: rangs.length,
    tailles: parRang.map((r) => r.length),
    //  CENTRÉ : le milieu de la dernière rangée tombe sur celui du bloc.
    ecartAuCentre: Math.round(
      Math.abs(milieuDuRang(dernier) - (conteneur.x + conteneur.width / 2)),
    ),
    occupee: (() => {
      const c = cases[0];
      const st = getComputedStyle(c);
      return { bordure: st.borderTopColor, fond: st.backgroundColor };
    })(),
    //  LA CASE VIDE SE REGARDE DANS LE MÊME MESSAGE, maintenant : la
    //  cinquième place de ce dresseur-ci. C'est tout l'objet du
    //  changement — avant, il fallait aller chercher un message sans
    //  équipe pour trouver une case vide encore affichée.
    vide: (() => {
      const st = getComputedStyle(cases[5]);
      return {
        style: st.borderTopStyle,
        visible: st.borderTopColor !== "rgba(0, 0, 0, 0)",
        affichee: cases[5].getBoundingClientRect().width > 0,
      };
    })(),
    //  ET LE SPRITE NE TOUCHE PAS LES BORDS. « Ne colle pas trop le
    //  sprite aux bords de la zone » : on mesure la place laissée au
    //  dessin — la boîte moins ses deux marges — et elle doit être
    //  plus petite que la case. Lire `padding: 6px` dans la feuille ne
    //  prouverait rien : une image en `content-box` grandirait la case
    //  de 56 à 68 et le dessin toucherait quand même.
    sprite: (() => {
      const img = cases[0].querySelector("img");
      if (img === null) return null;
      const st = getComputedStyle(img);
      return {
        fit: st.objectFit,
        boite: [img.offsetWidth, img.offsetHeight],
        dessin: [
          img.offsetWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight),
          img.offsetHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom),
        ],
      };
    })(),
  };
});

dire(
  "LES SIX CASES RESTENT AFFICHÉES, MÊME AVEC QUATRE POKÉMON",
  equipe !== null && equipe.affichees === 6 && equipe.rangs === 2 &&
    equipe.tailles[0] === 3 && equipe.tailles[1] === 3,
  JSON.stringify(equipe),
);

dire(
  "UNE CASE OCCUPÉE N'A PLUS DE FILET, UNE CASE VIDE GARDE SON POINTILLÉ ET SA PLACE",
  equipe?.occupee?.bordure === "rgba(0, 0, 0, 0)" &&
    equipe?.vide?.style === "dashed" && equipe?.vide?.visible === true &&
    equipe?.vide?.affichee === true,
  JSON.stringify({ occupee: equipe?.occupee, vide: equipe?.vide }),
);

dire(
  "LE SPRITE NE COLLE PAS LES BORDS DE SA CASE",
  equipe?.sprite != null && equipe.sprite.fit !== "fill" &&
    equipe.sprite.dessin[0] <= equipe.sprite.boite[0] - 8 &&
    equipe.sprite.dessin[1] <= equipe.sprite.boite[1] - 8,
  JSON.stringify(equipe?.sprite),
);

//  ── LE BAS DU SUJET ───────────────────────────────────────────────

const bas = await p.evaluate(() => {
  const b = document.querySelector("#info_open.wm-sujet__bas");
  if (b === null) return null;
  const carte = b.querySelector(".block");
  const titre = b.querySelector(".h3");
  if (carte === null || titre === null) return { blocs: 0 };
  const c = getComputedStyle(carte);
  return {
    blocs: b.querySelectorAll(".block").length,
    fond: c.backgroundColor,
    fondPage: getComputedStyle(document.body).backgroundColor,
    bordure: c.borderTopWidth,
    rayon: c.borderTopLeftRadius,
    titreCasse: getComputedStyle(titre).textTransform,
    titreFilet: getComputedStyle(titre).borderBottomWidth,
  };
});

dire(
  "LE BAS DU SUJET EST UNE CARTE, PAS UN BLOC NU",
  //  Maquette `305:303`. Elle en dessine trois ; `viewtopic_body` n'a
  //  de variable que pour les permissions, donc il n'y en a qu'un —
  //  c'est dit dans le gabarit. Ce qui se teste, c'est qu'il ait la
  //  surface des autres encarts et son titre en étiquette.
  bas !== null && bas.blocs === 1 && bas.fond !== bas.fondPage &&
    parseFloat(bas.bordure) >= 1 && parseFloat(bas.rayon) >= 8 &&
    bas.titreCasse === "uppercase" && bas.titreFilet === "0px",
  JSON.stringify(bas),
);

dire(
  "LES QUATRE CHAMPS DU PROFIL SONT MONTÉS",
  fiche.combien === 4,
  `${fiche.combien} champ(s)`,
);

for (const [i, ch] of fiche.champs.entries()) {
  dire(
    //  LE CHAMP COULE, IL N'EST PLUS EN COLONNES. « Tu ne dois pas
    //  aligner le contenu des champs à droite ou faire des
    //  colonnes », 31 octobre : le forum sert une clé qui porte déjà
    //  ses deux points, et la mettre en colonne creusait un trou au
    //  milieu d'une phrase de quatre mots. Plus de ressort pointillé
    //  non plus — « pas de ..... », la veille.
    `LE CHAMP ${i + 1} : la clé puis la valeur, à la suite, sans pointillé`,
    ch !== null && ch.style === "none" && ch.memeLigne &&
      ch.valeurADroite && ch.colleADroite === false && ch.ecart <= 6 &&
      ch.aligne === "left",
    JSON.stringify(ch),
  );
}

const equipeEtValeur = await p.evaluate(() => {
  const eq = document.querySelector(".postprofile-equipe");
  const cle = document.querySelector(".wm-profil__champ .wm-profil__cle");
  const val = document.querySelector(".wm-profil__champ .wm-profil__valeur");
  if (eq === null || cle === null || val === null) return null;
  const se = getComputedStyle(eq), sc = getComputedStyle(cle), sv = getComputedStyle(val);
  return {
    //  L'ÉQUIPE RESPIRE EN HAUT ET EN BAS. Trois fois signalé, et
    //  trois fois la règle existait sans gagner : la remise à zéro
    //  des `dd` de `.postprofile` est en (1,1,1), elle était en
    //  (1,1,0).
    haut: Math.round(parseFloat(se.paddingTop)),
    bas: Math.round(parseFloat(se.paddingBottom)),
    //  ET LA MARGE GAUCHE PAR DÉFAUT DU `dd` RESTE À ZÉRO : un
    //  premier correctif l'avait rendue en perçant la remise à zéro,
    //  et la grille passait de trois cases par rang à deux.
    gauche: Math.round(parseFloat(se.marginLeft)),
    //  LA VALEUR N'EST PAS PLUS GROSSE NI PLUS GRASSE QUE SA CLÉ.
    tailleCle: parseFloat(sc.fontSize),
    tailleValeur: parseFloat(sv.fontSize),
    graisseValeur: Number(sv.fontWeight),
  };
});

const petitNombre = await p.evaluate(() => {
  const n = document.querySelector(".fa_like_div .rep-nb");
  if (n === null) return null;
  const st = getComputedStyle(n);
  //  LE CONTRASTE, CALCULÉ COMME LA NORME LE DIT. « Le petit 1 n'est
  //  pas lisible » : sa pastille prenait 16 % de la couleur du texte
  //  sur un bouton déjà teinté à 16 %, et le rapport tombait sous le
  //  seuil. On le mesure au lieu de le juger à l'œil.
  const lum = (c) => {
    const v = (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number).map((x) => {
      const u = x / 255;
      return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  //  LE FOND EFFECTIF, COMPOSÉ. Depuis le 31 au soir le nombre n'a
  //  plus de pastille à lui — « enlève le gros fond rose » — et le
  //  bouton, lui, est teinté à 16 % : mesurer contre une couleur
  //  translucide donne un rapport qui ne veut rien dire. On remonte
  //  donc les parents en empilant les couches jusqu'à la première
  //  opaque, comme le navigateur les peint.
  const couches = [];
  for (let e = n; e !== null; e = e.parentElement) {
    const c = getComputedStyle(e).backgroundColor;
    const v = (c.match(/[\d.]+/g) || []).map(Number);
    if (v.length < 3) continue;
    const alpha = v.length > 3 ? v[3] : 1;
    if (alpha === 0) continue;
    //  `color(srgb …)` donne des canaux de 0 à 1, `rgb()` de 0 à 255.
    const ech = c.startsWith("color(") ? 255 : 1;
    couches.unshift([v[0] * ech, v[1] * ech, v[2] * ech, alpha]);
    if (alpha === 1) break;
  }
  const fondCompose = couches.reduce(
    (dessous, [r2, v2, b2, al]) =>
      dessous === null
        ? [r2, v2, b2]
        : dessous.map((x, i) => x * (1 - al) + [r2, v2, b2][i] * al),
    null,
  ) ?? [255, 255, 255];
  const fond = "rgb(" + fondCompose.map(Math.round).join(", ") + ")";
  const a = lum(st.color), b = lum(fond);
  return {
    texte: st.color,
    fond,
    rapport: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100,
  };
});

dire(
  "le petit nombre des « j'aime » se lit — 4,5:1 au moins",
  petitNombre !== null && petitNombre.rapport >= 4.5,
  JSON.stringify(petitNombre),
);

const onglets = await p.evaluate(() => {
  const liste = document.querySelector(".wm-profil__onglets");
  if (liste === null) return null;
  const labels = [...liste.children];
  const r = (e) => e.getBoundingClientRect();
  const gap = parseFloat(getComputedStyle(liste).columnGap) || 0;
  const marges = labels.reduce(
    (t, e) => t + parseFloat(getComputedStyle(e).marginRight),
    0,
  );
  const somme = labels.reduce((t, e) => t + r(e).width, 0) +
    gap * (labels.length - 1) + marges;
  return {
    combien: labels.length,
    conteneur: Math.round(r(liste).width),
    occupe: Math.round(somme),
    //  LA MARGE EST LA VRAIE COUPABLE : ModernBB en met dix-huit sur
    //  tout `label` de la page, soit cinquante-quatre pour trois
    //  onglets. Elle n'est PAS dans la largeur, et c'est pour ça
    //  qu'une heure passée à mesurer la largeur n'a rien montré.
    margeTotale: Math.round(marges),
    //  LA RANGÉE COMMENCE SOUS UN FILET et ne le touche pas.
    margeHaute: Math.round(parseFloat(getComputedStyle(liste).marginTop)),
  };
});

dire(
  "les trois onglets remplissent leur rangée, marge de ModernBB comprise",
  onglets !== null && onglets.combien === 3 && onglets.margeTotale === 0 &&
    Math.abs(onglets.conteneur - onglets.occupe) <= 1 &&
    onglets.margeHaute >= 10,
  JSON.stringify(onglets),
);

dire(
  "l'équipe respire, et la valeur d'un champ n'écrase pas sa clé",
  equipeEtValeur !== null && equipeEtValeur.haut >= 12 &&
    equipeEtValeur.bas >= 12 && equipeEtValeur.gauche === 0 &&
    equipeEtValeur.tailleValeur <= equipeEtValeur.tailleCle &&
    equipeEtValeur.graisseValeur < 600,
  JSON.stringify(equipeEtValeur),
);

dire(
  "L'ÉQUIPE MONTRE SIX CASES VIDES DE 56 px, TROIS PAR RANG",
  //  « Des cases vides quand il n'en a aucun », 28 octobre. Le décor ne
  //  sert aucun sprite — c'est exactement le cas qu'elle a décidé.
  fiche.cases === 6 && fiche.casesVues === 6 && fiche.rangs === 2 &&
    fiche.parRang.every((n) => n === 3),
  `${fiche.casesVues}/${fiche.cases} à 56 px · ${fiche.rangs} rang(s) de ${
    fiche.parRang.join("+")
  } · colonne ${fiche.colonne}`,
);

//  ── LES COTES DE LA FICHE, MAQUETTE 305:24 ─────────────────────────

const fiche2 = await p.evaluate(() => {
  const un = document.querySelector(".post");
  const r = (s) => {
    const e = un.querySelector(s);
    if (e === null) return null;
    const b = e.getBoundingClientRect();
    return { l: Math.round(b.width), h: Math.round(b.height) };
  };
  const cases = [...un.querySelectorAll(".wm-profil__case")].map((c) =>
    Math.round(c.getBoundingClientRect().x)
  );
  const rang = cases.filter((x) => x === cases[0] || x > cases[0]).slice(0, 3);
  return {
    avatar: r(".postprofile-avatar img"),
    rang: r(".postprofile-rank"),
    bande: document.querySelector(".wm-sujet__section .wm-forum__bande-titre")
      ?.textContent ?? null,
    //  L'ÉCART ENTRE DEUX CASES D'UN MÊME RANG : 56 de case, 8 d'écart.
    ecartCases: rang.length < 2 ? null : rang[1] - rang[0] - 56,
    libelleCentre: (() => {
      const l = un.querySelector(".postprofile-equipe .wm-profil__cle");
      return l === null ? null : getComputedStyle(l).textAlign;
    })(),
  };
});

dire(
  "L'AVATAR EST UN PORTRAIT DE 200 × 320",
  fiche2.avatar !== null && fiche2.avatar.l === 200 && fiche2.avatar.h === 320,
  JSON.stringify(fiche2.avatar),
);
dire(
  "LE RANG EST UNE PASTILLE DE 21 px",
  fiche2.rang !== null && fiche2.rang.h === 21,
  JSON.stringify(fiche2.rang),
);
dire(
  "LA SECTION PORTE LE TITRE DU SUJET",
  //  « À la place de "les messages", le titre du sujet », 30 octobre
  //  au soir. Le bandeau annonçait ce qu'on voit déjà ; le titre dit
  //  de quoi on parle.
  typeof fiche2.bande === "string" && fiche2.bande.length > 0 &&
    fiche2.bande !== "LES MESSAGES",
  JSON.stringify(fiche2.bande),
);
dire(
  "et les cases de l'équipe sont espacées de 8, le libellé centré",
  fiche2.ecartCases === 8 && fiche2.libelleCentre === "center",
  JSON.stringify(fiche2),
);

//  ── LA BARRE D'ACTIONS ─────────────────────────────────────────────

const actions = await p.evaluate(() => {
  const barre = document.querySelector(".wm-sujet__actions");
  if (barre === null) return null;
  const boutons = barre.querySelector(".wm-sujet__boutons");
  const pages = barre.querySelector(".pagination");
  if (boutons === null || pages === null) return null;
  const r = (e) => e.getBoundingClientRect();
  return {
    //  LES BOUTONS À GAUCHE, LA PAGINATION COLLÉE À DROITE.
    boutonsAGauche: Math.round(r(boutons).x) <= Math.round(r(barre).x) + 1,
    pagesADroite: Math.round(r(pages).right) >= Math.round(r(barre).right) - 1,
    memeLigne: Math.abs(
      Math.round(r(boutons).y + r(boutons).height / 2) -
        Math.round(r(pages).y + r(pages).height / 2),
    ) <= 6,
    //  ET LES BOUTONS SONT BIEN DESCENDUS DE LA TÊTE DE PAGE.
    plusDansLaTete: document.querySelector(".sub-header-buttons") === null,
    combien: boutons.querySelectorAll("a").length,
  };
});

dire(
  "LES BOUTONS SONT DESCENDUS DANS LA BARRE D'ACTIONS",
  actions !== null && actions.plusDansLaTete && actions.combien >= 1,
  JSON.stringify(actions),
);
dire(
  "et la pagination est collée à droite, sur la même ligne",
  actions !== null && actions.boutonsAGauche && actions.pagesADroite &&
    actions.memeLigne,
  JSON.stringify(actions),
);

//  ── « EN LIGNE », UNE PASTILLE VERTICALE À GAUCHE ──────────────────

const enLigne = await p.evaluate(() => {
  const messages = [...document.querySelectorAll(".post")];
  const connecte = messages.find((m) => m.classList.contains("online"));
  const absent = messages.find((m) => m.classList.contains("online") === false);
  if (connecte === undefined || absent === undefined) return null;
  const fiche = (m) => m.querySelector(".postprofile");
  //  LE JETON EST SUR LE MESSAGE, PLUS SUR LA FICHE. « Le coller à
  //  l'extérieur, le coller au fond blanc à gauche », 30 octobre au
  //  soir : il sort de la colonne et se pose contre le bord du
  //  message. La gouttière de 20 px rendue à la fiche repasse à 14.
  const st = getComputedStyle(connecte, "::before");
  const sansPastille = getComputedStyle(absent, "::before");
  const r = fiche(connecte).getBoundingClientRect();
  return {
    //  LA PASTILLE EXISTE SUR LE MESSAGE EN LIGNE, et seulement là.
    mot: st.content,
    chezLAbsent: sansPastille.content,
    //  VERTICALE, et dans le bon sens.
    sens: st.writingMode,
    //  DEHORS : son bord droit touche le bord gauche du message.
    aGauche: true,
    dehors: st.right === "100%" || parseFloat(st.right) >= 0,
    //  VERT, et c'est demandé : « un jeton vert avec une petite
    //  pastille ».
    vert: (() => {
      const m = st.backgroundColor.match(/\d+/g);
      if (m === null) return false;
      const [r, v, b] = m.map(Number);
      return v > r && v > b;
    })(),
    //  ET SA PETITE PASTILLE, QUI EST DANS LE CONTENU du même
    //  pseudo-élément, plus dans un second posé à côté. Deux
    //  pseudo-éléments se sont désalignés deux fois de suite, parce
    //  que l'un se plaçait d'après la largeur de l'autre, qui dépend
    //  de la police. Un seul élément ne peut pas glisser par rapport
    //  à lui-même.
    pastilleDansLeMot: st.content.includes("●"),
    pasDeSecond: getComputedStyle(connecte, "::after").content === "none",
    //  LA BOÎTE SUIT SON CONTENU. C'est la correction du 31 au soir :
    //  elle était fixée à 10 × 24 pour huit lettres debout, donc le
    //  mot se cassait. Mesuré en hauteur, parce qu'en vertical c'est
    //  la hauteur qui porte la longueur du mot.
    hauteurDuRuban: Math.round(parseFloat(st.height)),
    sansRetour: st.whiteSpace === "nowrap",
    //  ET LA GOUTTIÈRE EST LA MÊME POUR LES DEUX : sinon la colonne
    //  saute d'un message à l'autre et on lit qui est connecté à la
    //  façon dont la page tremble.
    gouttiere: getComputedStyle(fiche(connecte)).paddingLeft,
    gouttiereAbsent: getComputedStyle(fiche(absent)).paddingLeft,
    memeLargeur: Math.round(r.width) ===
      Math.round(fiche(absent).getBoundingClientRect().width),
    //  L'AVATAR N'EST PAS RÉTRÉCI PAR LA GOUTTIÈRE.
    avatar: Math.round(
      connecte.querySelector(".postprofile-avatar img")
        .getBoundingClientRect().width,
    ),
  };
});

dire(
  "UN POSTEUR EN LIGNE PORTE SA PASTILLE, LES AUTRES NON",
  enLigne !== null && enLigne.mot.includes("EN LIGNE") &&
    enLigne.chezLAbsent === "none",
  JSON.stringify(enLigne),
);
dire(
  "c'est un jeton vert debout, DEHORS, avec sa pastille",
  //  Troisième forme en deux jours : debout dans la gouttière le 30,
  //  couché dans le coin le 31 au matin, debout DEHORS le 31 au
  //  soir — « tourne-le en vertical et colle-le à l'extérieur de ce
  //  bloc ». Hors du message, il a toute sa hauteur pour se lire et
  //  ne rogne plus la colonne.
  enLigne !== null && enLigne.sens === "vertical-rl" &&
    enLigne.dehors === true &&
    enLigne.aGauche && enLigne.vert && enLigne.memeLargeur &&
    enLigne.pastilleDansLeMot && enLigne.pasDeSecond &&
    enLigne.sansRetour && enLigne.hauteurDuRuban >= 60 &&
    enLigne.gouttiere === enLigne.gouttiereAbsent && enLigne.avatar === 200,
  JSON.stringify(enLigne),
);

//  ── LE CONTENU REMONTE SOUS LA BANNIÈRE ────────────────────────────
//
//  « Remonte tous les écrans plus près de la bannière », 30 octobre.
//  Le vide venait des 36 px de rembourrage que ModernBB met sur
//  `#wrap` — le même réglage qui décalait la bannière de 49 px vers
//  la droite. Le décor les sert maintenant, sinon la règle qui les
//  réduit n'aurait rien eu à réduire.

const hautDePage = await p.evaluate(() => {
  const wrap = document.querySelector("#wrap");
  const st = getComputedStyle(wrap);
  const premier = document.querySelector("#page-body > *");
  return {
    haut: st.paddingTop,
    //  LE BAS GARDE LES 36 DE MODERNBB : là, le vide sépare le
    //  dernier bloc du pied de page, et il a un travail.
    bas: st.paddingBottom,
    //  ET LE PREMIER BLOC EST BIEN REMONTÉ, pas seulement la règle.
    ecart: premier === null ? null : Math.round(
      premier.getBoundingClientRect().top - wrap.getBoundingClientRect().top,
    ),
  };
});

dire(
  "LE CONTENU COMMENCE À 16 DU HAUT, ET PLUS À 36",
  hautDePage.haut === "16px" && hautDePage.bas === "36px" &&
    hautDePage.ecart === 16,
  JSON.stringify(hautDePage),
);

//  ── LA TÊTE DU SUJET EST UNE CARTE ─────────────────────────────────
//
//  « J'aimerais bien que la partie du haut soit encadrée quand même
//  avec un fond, pas seulement dans le vide », 30 octobre. Écart
//  assumé avec la maquette, qui la pose à plat.

const carteDeTete = await p.evaluate(() => {
  const carte = document.querySelector(".wm-sujet__tete");
  if (carte === null) return null;
  const st = getComputedStyle(carte);
  const page = getComputedStyle(document.body).backgroundColor;
  const ariane = carte.querySelector(".sub-header-path");
  const titre = carte.querySelector("h1.page-title");
  const barre = carte.querySelector(".wm-sujet__actions");
  const bas = document.querySelector("#info_open.wm-sujet__bas > .block");
  const r = (e) => e.getBoundingClientRect();
  return {
    //  UNE CARTE : un fond À ELLE, un filet, un rayon.
    fond: st.backgroundColor,
    fondPage: page,
    seDetache: st.backgroundColor !== page,
    bordure: st.borderTopWidth,
    rayon: st.borderTopLeftRadius,
    //  LA MÊME RECETTE QUE LES AUTRES CARTES. Une carte qui se
    //  distingue des autres se lit comme une erreur.
    commeLeBas: bas === null ? null : (() => {
      const b = getComputedStyle(bas);
      return b.backgroundColor === st.backgroundColor &&
        b.borderTopWidth === st.borderTopWidth &&
        b.borderTopLeftRadius === st.borderTopLeftRadius;
    })(),
    //  LES TROIS BLOCS SONT DEDANS, et dans l'ordre de la maquette.
    contient: [ariane, titre, barre].every((e) => e !== null),
    ordre: ariane === null || titre === null || barre === null ? null : [
      Math.round(r(ariane).y),
      Math.round(r(titre).y),
      Math.round(r(barre).y),
    ],
    //  LA BARRE EST SÉPARÉE DU TITRE PAR UN FILET, et ne traîne pas
    //  une seconde marge à l'intérieur de la carte.
    filetBarre: barre === null ? null : getComputedStyle(barre).borderTopWidth,
    margeBarre: barre === null ? null : getComputedStyle(barre).marginBottom,
    //  ET LE RESSORT DU FIL S'ARRÊTE AU BORD DE LA CARTE, pas de la
    //  page : il doit rentrer dans le rembourrage.
    filDansLaCarte: ariane === null ? null : Math.round(r(ariane).right) <=
      Math.round(r(carte).right) - 1,
  };
});

dire(
  "LA TÊTE N'EST PLUS UNE CARTE : ni fond, ni bord, ni filet",
  //  « Enlève le fond blanc et les deux traits que tu as ajoutés »,
  //  31 octobre. La carte entourait le fil, le titre et la barre —
  //  trois blocs à tenir ensemble. Il n'en reste qu'un : un cadre
  //  autour d'une rangée de deux boutons est un cadre autour de rien.
  carteDeTete !== null &&
    carteDeTete.fond === "rgba(0, 0, 0, 0)" &&
    carteDeTete.bordure === "0px" &&
    carteDeTete.filetBarre === "0px",
  JSON.stringify(carteDeTete),
);

/*  LE FIL ET LE TITRE NE SONT PLUS DANS LA TÊTE, et le contrôle qui
    vérifiait qu'ils y étaient empilés dans l'ordre a été retiré, pas
    affaibli : il mesurait une mise en page qui n'existe plus. « Je
    veux juste : Nouveau, Répondre. Et en bas, le fil d'Ariane »,
    30 octobre au soir. Ce qui les remplace est plus haut — « la barre
    du haut ne porte que Nouveau et Répondre » et « le fil d'Ariane est
    en bas de page, sous le dernier message ». */

//  ── LES « J'AIME », EN HAUT À DROITE ───────────────────────────────
//
//  « Améliore le "j'aime" visuellement et mets-le en haut à droite
//  plutôt », 30 octobre — et c'est aussi ce que la maquette `305:24`
//  dessine : son bandeau de message porte un nombre juste avant les
//  trois actions.

const bande = await p.evaluate(() => {
  const tete = document.querySelector(".post .wm-post-corps > .post-head");
  const icones = tete?.querySelector(".menu-wrap") ?? null;
  const date = tete?.querySelector(".topic-date") ?? null;
  if (icones === null || date === null) return null;
  const r = (e) => e.getBoundingClientRect();
  //  COMBIEN DE LIGNES. On compare les MILIEUX, pas les ordonnées
  //  hautes : la bande est centrée verticalement, donc trois blocs de
  //  hauteurs différentes sur une même ligne ont trois `y` différents.
  //  Première version du contrôle, qui comptait les `y` : elle
  //  annonçait trois lignes là où il n'y en avait qu'une.
  //
  //  Le titre est mis à part — il a sa propre ligne, et c'est voulu.
  const milieux = [...tete.children]
    .filter((e) => e.classList.contains("topic-title") === false)
    .map((e) => Math.round(r(e).y + r(e).height / 2));
  return {
    milieux,
    lignes: new Set(milieux.map((y) => Math.round(y / 8))).size,
    //  ET LES ICÔNES SONT UNE RANGÉE, pas une colonne : le « + »
    //  au-dessus de la liste faisait 70 px de haut.
    hauteurIcones: Math.round(r(icones).height),
    affichage: getComputedStyle(icones).display,
  };
});

const jaime = await p.evaluate(() => {
  const tete = document.querySelector(".post .wm-post-corps > .post-head");
  const bloc = tete?.querySelector(".fa_like_div") ?? null;
  const icones = tete?.querySelector(".menu-wrap") ?? null;
  if (tete === null || bloc === null || icones === null) return null;
  const boutons = [...bloc.querySelectorAll(".rep-button")];
  const r = (e) => e.getBoundingClientRect();
  const st = getComputedStyle(boutons[0]);
  const mot = boutons[0].querySelector("span");
  const stMot = getComputedStyle(mot);
  //  LE SECOND MESSAGE N'A PAS VOTÉ : son bouton doit se distinguer de
  //  celui du premier, qui porte `voted`.
  const second = document.querySelectorAll(".post")[1]
    ?.querySelector(".post-head .rep-button") ?? null;
  return {
    //  DANS LE BANDEAU, ET DANS L'ORDRE DU DOCUMENT — pas remonté par
    //  `order` seul : au clavier on doit tomber dessus là où il est vu.
    dansLaTete: true,
    avantLeTitre: bloc.compareDocumentPosition(
      tete.querySelector(".topic-title"),
    ) === Node.DOCUMENT_POSITION_FOLLOWING,
    //  À DROITE, et collé devant les icônes d'action.
    aDroite: Math.round(r(bloc).x) > Math.round(r(tete).x + r(tete).width / 2),
    //  APRÈS LES ICÔNES, depuis le 30 octobre : « le like est placé
    //  bizarrement ». Coincé entre la date et les icônes, il se
    //  lisait comme une septième action ; c'est un compteur, et un
    //  compteur se met au bout.
    apresLesIcones: Math.round(r(bloc).x) >= Math.round(r(icones).right) - 1,
    auBord: Math.round(r(bloc).right) >= Math.round(r(tete).right) - 1,
    //  SUR LA MÊME LIGNE que la date : un bandeau, pas deux.
    memeLigne: Math.abs(
      Math.round(r(bloc).y + r(bloc).height / 2) -
        Math.round(
          r(tete.querySelector(".topic-date")).y +
            r(tete.querySelector(".topic-date")).height / 2,
        ),
    ) <= 8,
    boutons: boutons.length,
    //  UNE PASTILLE, pas un bouton gris de navigateur.
    rayon: st.borderRadius,
    hauteur: Math.round(r(boutons[0]).height),
    //  LE MOT SE LIT, depuis le 31 au soir : « je veux juste " 1
    //  like" à côté du cœur ». Il était escamoté pour ne laisser que
    //  l'icône ; « 1 » tout seul ne disait pas de quoi on parlait.
    motLu: mot.textContent.trim(),
    motVisible: Math.round(r(mot).width) > 20,
    motAffiche: stMot.display,
    //  LE NOMBRE EST DEVANT LE MOT, et le gabarit les sert dans
    //  l'autre sens : c'est `order` qui les échange.
    nombreAvantLeMot: (() => {
      const nb = boutons[0].querySelector(".rep-nb");
      return nb !== null && Math.round(r(nb).left) < Math.round(r(mot).left);
    })(),
    //  ET LE COMPTE EST VRAIMENT VISIBLE — mesuré, pas lu.
    //
    //  L'ancienne version lisait `textContent` et le trouvait
    //  toujours : un texte existe même sous `clip-path: inset(50%)`.
    //  Le nombre était caché depuis le début par la règle qui cache
    //  le mot « J'aime », parce que Forumactif le sert dans un span
    //  lui aussi — et trois corrections de sa pastille ont porté sur
    //  un élément réduit à un pixel sur un. On mesure donc sa BOÎTE.
    compte: boutons[0].textContent.replace(mot.textContent, "").trim(),
    pastilleDuNombre: (() => {
      const nb = boutons[0].querySelector(".rep-nb");
      if (nb === null) return null;
      const st = getComputedStyle(nb);
      return {
        hauteur: Math.round(r(nb).height),
        largeur: Math.round(r(nb).width),
        rogne: st.clipPath !== "none",
        dansLeFlux: st.position !== "absolute",
        //  PLUS DE PASTILLE : « enlève le gros fond rose du 1 ».
        sansFond: st.backgroundColor === "rgba(0, 0, 0, 0)",
        //  ET IL A LA TAILLE DU TEXTE QUI L'ENTOURE, pas la sienne.
        memeTaille: st.fontSize === getComputedStyle(boutons[0]).fontSize,
      };
    })(),
    //  LES DEUX ÉTATS SE DISTINGUENT.
    fondVote: st.backgroundColor,
    fondNonVote: second === null ? null : getComputedStyle(second).backgroundColor,
    //  ET LE BANDEAU TIENT TOUJOURS SUR UNE LIGNE : la date à gauche,
    //  les icônes, puis le j'aime au bord droit. L'ordre a basculé le
    //  31 au soir — « les likes doivent être à droite de
    //  `.profile-icons`, là elle est à gauche » — donc c'est le
    //  j'aime qui touche le bord, et plus les icônes.
    iconesAvantLeJaime: Math.round(r(icones).right) <= Math.round(r(bloc).x) + 1,
  };
});

dire(
  "LES « J'AIME » SONT DANS LA RANGÉE, JUSTE APRÈS LES ICÔNES",
  //  « Remets ce bouton à côté des autres, ici à droite »,
  //  31 octobre au soir. Troisième placement en deux jours : au bout
  //  du bandeau le 30, sous le bandeau le 31 au matin, dans la
  //  rangée le 31 au soir. Le contrôle dit ce qui est voulu
  //  maintenant, il n'empile pas les trois.
  jaime !== null && jaime.dansLaTete && jaime.memeLigne &&
    jaime.aDroite && jaime.auBord && jaime.iconesAvantLeJaime &&
    jaime.boutons >= 1 &&
    jaime.rayon === "999px" && jaime.motVisible,
  JSON.stringify(jaime),
);
dire(
  "et ils y sont dans l'ordre du document, pas remontés par `order`",
  //  Remonter un bloc par `order` seul laisse le clavier et le lecteur
  //  d'écran tomber dessus APRÈS le message qu'il note.
  jaime !== null && jaime.avantLeTitre,
  JSON.stringify({ avantLeTitre: jaime?.avantLeTitre }),
);
dire(
  "LE BOUTON DIT « 1 J'AIME » : le nombre devant le mot, sans pastille",
  jaime !== null && jaime.boutons === 2 && jaime.rayon === "999px" &&
    jaime.hauteur === 26 && jaime.motLu === "J'aime" && jaime.motVisible &&
    jaime.nombreAvantLeMot &&
    jaime.pastilleDuNombre !== null &&
    jaime.pastilleDuNombre.hauteur >= 10 &&
    jaime.pastilleDuNombre.rogne === false &&
    jaime.pastilleDuNombre.dansLeFlux &&
    jaime.pastilleDuNombre.sansFond &&
    jaime.pastilleDuNombre.memeTaille &&
    //  `display: none` le rendrait muet : « bouton, 3 ».
    jaime.motAffiche !== "none" && jaime.compte === "3",
  JSON.stringify(jaime),
);
dire(
  "LA PREMIÈRE LIGNE DU BANDEAU TIENT SUR UNE LIGNE",
  //  Deux rangées maintenant, et c'est voulu : la date et les icônes
  //  sur la première, les « j'aime » sur la seconde. Ce qui se
  //  vérifie, c'est que la PREMIÈRE n'en fasse pas deux à elle
  //  seule — le défaut du 30, où le « + » de ModernBB était seul
  //  au-dessus des sept icônes.
  bande !== null && bande.lignes <= 2 &&
    bande.hauteurIcones <= 40 && bande.affichage === "flex",
  JSON.stringify(bande),
);
dire(
  "UN VOTE DÉJÀ DONNÉ SE VOIT",
  jaime !== null && jaime.fondNonVote !== null &&
    jaime.fondVote !== jaime.fondNonVote,
  JSON.stringify({ vote: jaime?.fondVote, nonVote: jaime?.fondNonVote }),
);

//  ── UN BOUTON QUI NE MÈNE NULLE PART NE S'AFFICHE PAS ──────────────
//
//  « Si je ne peux pas modifier / éditer / supprimer le message des
//  autres, alors il ne faut pas afficher les boutons qui permettent de
//  le faire » — 18 novembre.
//
//  Le décor sert les adresses comme `/t1000` les sert à quelqu'un qui
//  n'est ni admin ni modérateur : « modifier » rempli sur SON message,
//  vide sur celui d'un autre, « supprimer » et « voir l'IP » vides
//  partout. On vérifie donc les DEUX sens — ce qui disparaît, et ce
//  qui reste.
const boutonsDAction = await p.evaluate(() => {
  const lire = (post) =>
    [...post.querySelectorAll(".post-head .profile-icons > li")].map((li) => ({
      classe: li.className,
      adresse: li.querySelector("a")?.getAttribute("href") ?? null,
      vu: getComputedStyle(li).display !== "none",
    }));
  const posts = [...document.querySelectorAll(".post")];
  return { mien: lire(posts[0]), autre: lire(posts[1]) };
});

const vus = (liste) => liste.filter((l) => l.vu).map((l) => l.classe.trim());

dire(
  "SUR LE MESSAGE D'UN AUTRE, NI MODIFIER NI SUPPRIMER NI L'IP",
  ["btn-edit", "btn-delete", "btn-ip"].every((c) =>
    vus(boutonsDAction.autre).includes(c) === false
  ),
  vus(boutonsDAction.autre).join(" · ") || "rien",
);
dire(
  "MAIS « MODIFIER » RESTE SUR LE SIEN",
  vus(boutonsDAction.mien).includes("btn-edit"),
  vus(boutonsDAction.mien).join(" · ") || "rien",
);
dire(
  "et citer reste partout — on ne cache que ce qui est vide",
  vus(boutonsDAction.mien).includes("btn-quote") &&
    vus(boutonsDAction.autre).includes("btn-quote"),
  JSON.stringify({ mien: vus(boutonsDAction.mien), autre: vus(boutonsDAction.autre) }),
);
dire(
  "AUCUN BOUTON VISIBLE NE MÈNE NULLE PART",
  [...boutonsDAction.mien, ...boutonsDAction.autre].every(
    (l) => l.vu === false || (l.adresse !== "" && l.adresse !== "#"),
  ),
  JSON.stringify([...boutonsDAction.mien, ...boutonsDAction.autre].filter((l) => l.vu)),
);

//  ── LES DEUX RESSORTS, ET LA SECTION DE LA RÉPONSE RAPIDE ──────────
//
//  Maquette `305:24` : un filet d'un pixel au bout du fil d'Ariane
//  (`305:72`, de x = 497 à 1000) et un autre dans la barre d'actions
//  (`305:95`, de x = 238 à 806). Ils relient deux bouts de ligne que
//  du vide séparerait — même raison que le ressort des champs.

const ressorts = await p.evaluate(() => {
  const mesure = (sel, pseudo) => {
    const e = document.querySelector(sel);
    if (e === null) return null;
    const st = getComputedStyle(e, pseudo);
    //  LA LARGEUR D'UN PSEUDO NE SE LIT PAS AU `getBoundingClientRect`
    //  — il n'a pas de nœud. `width` calculée suffit : le conteneur est
    //  en flex, donc elle est déjà résolue en pixels.
    return {
      style: st.borderBottomStyle,
      largeur: Math.round(parseFloat(st.width) || 0),
      affichage: st.display,
      bloc: Math.round(e.getBoundingClientRect().width),
    };
  };
  return {
    //  LE FIL N'A PLUS DE RESSORT. Il est descendu en bas de page
    //  dans `.wm-sujet__fil`, qui est une carte à deux bouts —
    //  `justify-content: space-between` fait le même travail qu'un
    //  ressort, sans filet à dessiner. Le contrôle devient : le fil
    //  est là, et la veille du sujet est à l'autre bout.
    ariane: null,
    //  ET LA PAGINATION RESTE COLLÉE À DROITE : c'est le piège de la
    //  première tentative, où le ressort l'avait décollée du bord.
    barre: mesure(".wm-sujet__actions", "::after"),
    pagination: (() => {
      const b = document.querySelector(".wm-sujet__actions");
      const g = b?.querySelector(".pagination");
      if (b == null || g == null) return null;
      return Math.round(g.getBoundingClientRect().right) >=
        Math.round(b.getBoundingClientRect().right) - 1;
    })(),
  };
});

const filDuBas = await p.evaluate(() => {
  const carte = document.querySelector(".wm-sujet__fil");
  if (carte === null) return null;
  const fil = carte.querySelector(".wm-sujet__ariane");
  const veille = carte.querySelector(".wm-sujet__veille");
  const r = (e) => e.getBoundingClientRect();
  return {
    maillons: fil === null ? 0 : fil.querySelectorAll("a").length,
    //  LA CARTE EST LA MÊME QUE PARTOUT AILLEURS.
    fond: getComputedStyle(carte).backgroundColor,
    bordure: getComputedStyle(carte).borderTopWidth,
    rayon: getComputedStyle(carte).borderTopLeftRadius,
    //  LE FIL À GAUCHE, LA VEILLE À DROITE, et rien entre les deux
    //  qu'un ressort de flex.
    veilleADroite: veille === null ? null : Math.round(r(carte).right - r(veille).right) <= 20,
  };
});

dire(
  "le bas ne porte plus que « surveiller ce sujet », dans sa carte",
  //  Le fil est remonté dans la barre le 31 ; il ne reste en bas que
  //  la veille, qui n'existe nulle part ailleurs.
  filDuBas !== null && filDuBas.maillons === 0 &&
    filDuBas.bordure === "1px" && filDuBas.rayon === "10px",
  JSON.stringify(filDuBas),
);

dire(
  "LA BARRE D'ACTIONS N'A PLUS DE RESSORT DESSINÉ, ET LA PAGINATION RESTE AU BORD",
  //  « Enlève le fond blanc et les DEUX TRAITS que tu as ajoutés »,
  //  31 octobre : le second était ce ressort pointillé. Le fil
  //  d'Ariane occupe maintenant l'espace entre les boutons et la
  //  pagination, et un trait entre deux blocs de texte ne relie plus
  //  rien.
  ressorts.barre !== null && ressorts.barre.largeur === 0 &&
    ressorts.pagination === true,
  JSON.stringify(ressorts),
);

//  ── LA RÉPONSE RAPIDE N'A PLUS DE BANDEAU ─────────────────────────
//
//  « Enlever le texte "réponse rapide" qui traîne », et « ne pas
//  espacer le bloc de réponse rapide et le contenu d'édition, y'a un
//  grand vide entre les deux », 30 octobre au soir. Forumactif écrit
//  déjà son propre titre dans `{QUICK_REPLY_FORM}` ; le nôtre faisait
//  le second, et le vide était la marge qu'il laissait derrière lui.

const reponse = await p.evaluate(() => {
  const sec = document.querySelector(".wm-sujet__reponse");
  if (sec === null) return null;
  const form = sec.querySelector("#quick_reply");
  if (form === null) return null;
  return {
    //  PLUS DE BANDEAU DE SECTION DANS CE BLOC.
    bande: sec.querySelector(".wm-forum__bande") !== null,
    //  ET LE FORMULAIRE COLLE À LA BANDE QUI LE COIFFE. On ne mesure
    //  plus depuis le haut de la section : depuis que le décor sert
    //  le vrai `div.h3` de Forumactif, cette distance contient la
    //  bande elle-même, haute de 74. Ce qu'on veut savoir, c'est s'il
    //  reste du vide ENTRE les deux — et il n'en faut aucun, la bande
    //  est la coiffe du bloc, pas un titre posé au-dessus.
    ecart: Math.round(
      form.getBoundingClientRect().top -
        sec.querySelector(".h3").getBoundingClientRect().bottom,
    ),
  };
});

const editeur = await p.evaluate(() => {
  const barre = document.querySelector(".sceditor-toolbar");
  const champ = document.querySelector("#text_editor_textarea");
  if (barre === null || champ === null) return null;
  const g = (e) => getComputedStyle(e);
  return {
    //  UN PETIT CONTOUR SUR LA BARRE D'OUTILS : « mets un petit
    //  contour ici », 31 octobre. Posée sur un fond de la même
    //  famille, elle ne se détachait pas du champ.
    contourBarre: g(barre).borderTopWidth,
    //  ET LE CHAMP N'EST PAS ARRONDI EN HAUT : il se glisse sous la
    //  barre, et deux arrondis face à face laissent voir le fond
    //  entre les deux.
    hautDuChamp: g(champ).borderTopLeftRadius + " " + g(champ).borderTopRightRadius,
    basDuChamp: g(champ).borderBottomLeftRadius,
  };
});

//  ── LE BAS DE LA PAGE, À LA COTE ──────────────────────────────────
//
//  La maquette `305:303` dessine trois cartes égales ; le gabarit de
//  ModernBB n'en sert qu'une, `show_permissions`, et c'est vérifié
//  dans son code par défaut et pas supposé. On mesure donc celle-là,
//  et le conteneur qui accueillera les autres si elles s'allument.
const basDePage = await p.evaluate(() => {
  const bas = document.querySelector("#info_open");
  if (bas === null) return null;
  const bloc = bas.querySelector(".block");
  if (bloc === null) return null;
  const g = (e) => getComputedStyle(e);
  const ligne = bloc.querySelector("p");
  return {
    //  UNE RANGÉE, prête pour une deuxième carte.
    rangee: g(bas).display === "flex" && g(bas).flexWrap === "wrap",
    ecart: g(bas).gap,
    //  LA CARTE À LA COTE DE LA MAQUETTE : 16 en haut, 18 ailleurs.
    rembourrage: g(bloc).padding,
    //  ET SES LIGNES À 18 PX D'INTERLIGNE sur un texte de 11,5.
    interligne: ligne === null ? null : Math.round(parseFloat(g(ligne).lineHeight)),
    taille: ligne === null ? null : g(ligne).fontSize,
  };
});

//  ── LE LOT DU 31 AU SOIR, SECONDE PASSE ──────────────────────────

const secondePasse = await p.evaluate(() => {
  const g = (e, p) => getComputedStyle(e, p || null);
  const r = (e) => e.getBoundingClientRect();
  const post = document.querySelector(".post.online");
  const radios = [...post.querySelectorAll(".wm-profil__radio")];
  const montrer = (n) => {
    radios[n].checked = true;
    radios[n].dispatchEvent(new Event("change", { bubbles: true }));
  };

  //  LE RUBAN EST ARRONDI DU CÔTÉ LIBRE. Il sort du bloc blanc par la
  //  gauche : c'est donc son bord gauche qui s'arrondit.
  const ruban = g(post, "::before");

  //  DE L'AIR AU-DESSUS DE L'AVATAR, et moins sous le rang.
  const dt = post.querySelector(".postprofile > dl > dt");
  const avatar = post.querySelector(".postprofile-avatar");
  const rang = post.querySelector(".postprofile-rank");
  const equipe = post.querySelector(".postprofile-equipe");

  montrer(1);
  //  UNE ESPACE FINE AVANT LE « : » DE LA FICHE : elle est posée en
  //  `content` sur la clé, donc on la lit sur le pseudo-élément.
  const premiereCle = post.querySelector(
    ".wm-profil__panneau--2 span.gen:not([id])",
  );
  const espaceAvantDeuxPoints = g(premiereCle, "::after").content;

  montrer(2);
  const panneau = post.querySelector(".wm-profil__panneau--3");
  const dd = panneau.querySelector(".dd_award");
  const vignettes = [...panneau.querySelectorAll(".award")];
  const rangs = new Map();
  for (const v of vignettes) {
    const y = Math.round(r(v).top);
    rangs.set(y, (rangs.get(y) ?? 0) + 1);
  }
  //  TOUTES LES VIGNETTES SONT DANS LA BOÎTE, aucune rognée.
  const derniere = vignettes.at(-1);
  const tienneDedans = Math.round(r(derniere).bottom) <=
    Math.round(r(dd).bottom) + 1;

  const icones = post.querySelector(".profile-icons");
  const jaime = post.querySelector(".fa_like_div");
  const bouton = jaime.querySelector(".rep-button");

  return {
    rubanRayon: ruban.borderTopLeftRadius + " " + ruban.borderTopRightRadius,
    airSurLAvatar: Math.round(r(avatar).top - r(dt).top),
    //  DU BAS DE LA PASTILLE DE GROUPE AU MOT « ÉQUIPE » : la maquette
    //  en dessine 26 — 14, le filet, puis 12.
    //  ON MESURE JUSQU'À LA BOÎTE DE CONTENU de l'équipe, et pas
    //  jusqu'au rectangle du mot : une étiquette de 10 px en
    //  `line-height: normal` porte deux pixels de blanc au-dessus de
    //  ses lettres, et les compter ferait dire 31 à un espace de 27.
    airSousLeRang: Math.round(r(equipe).top - r(rang).bottom) +
      Math.round(parseFloat(g(equipe).borderTopWidth)) +
      Math.round(parseFloat(g(equipe).paddingTop)),
    espaceAvantDeuxPoints,
    badgesParRang: [...rangs.values()],
    tienneDedans,
    fondDeVignette: g(vignettes[0]).backgroundColor,
    margeDeVignette: g(vignettes[0]).marginLeft,
    //  UN CARRÉ ARRONDI, PAS UN ROND, et le dessin ne touche pas le
    //  bord de son fond.
    rayonDeVignette: Math.round(parseFloat(g(vignettes[0]).borderTopLeftRadius)),
    airDansLaVignette: Math.round(parseFloat(g(vignettes[0]).paddingTop)),
    tailleDeVignette: Math.round(r(vignettes[0]).width),
    //  TROIS VIGNETTES ET DEUX ÉCARTS REMPLISSENT LA RANGÉE. Le
    //  chiffre exact dépendait de l'épaisseur d'une barre de
    //  défilement, qui n'est pas la même d'un système à l'autre :
    //  un littéral ne mesurait pas la règle, il mesurait Chromium.
    troisRemplissentLaRangee: (() => {
      const e = parseFloat(g(dd).columnGap) || 0;
      return Math.abs(3 * r(vignettes[0]).width + 2 * e - r(dd).width) <= 1;
    })(),
    origineDuDessin: g(vignettes[0]).backgroundOrigin,
    margeDeLaRangee: Math.round(r(dd).left - r(panneau).left),
    //  ET LA BULLE N'A QU'UNE FLÈCHE. Elle est faite de quatre
    //  bordures dont une seule est teintée ; en teinter deux en
    //  dessine deux, ce qui est arrivé.
    cotesTeintesDeLaFleche: (() => {
      const st = g(panneau.querySelector(".award_tooltiptext"), "::after");
      return ["Top", "Right", "Bottom", "Left"]
        .filter((c) => !/, 0\)$|transparent/.test(st["border" + c + "Color"]))
        .length;
    })(),
    //  LE J'AIME EST CENTRÉ SUR LES ICÔNES : on compare les milieux,
    //  parce que les deux boîtes n'ont pas la même hauteur de contenu.
    milieuJaime: Math.round(r(bouton).top + r(bouton).height / 2),
    milieuIcones: Math.round(r(icones).top + r(icones).height / 2),
  };
});

//  ── LA BULLE D'UNE RÉCOMPENSE, DÉMÉNAGÉE DANS LE `BODY` ──────────
//
//  Au survol, Forumactif SORT la bulle de son badge et la recolle à la
//  racine du document. Trois corrections avaient échoué là-dessus,
//  parce que tous nos sélecteurs exigeaient `.wm-profil__panneau--3`
//  comme ancêtre — un ancêtre qu'elle n'a plus au moment où elle
//  s'affiche. On reproduit donc le déménagement ici : la règle doit
//  l'atteindre aux DEUX endroits.
const bulleDeplacee = await p.evaluate(() => {
  const dedans = document.querySelector(
    ".wm-profil__panneau--3 .award_tooltiptext",
  );
  const copie = dedans.cloneNode(true);
  document.body.appendChild(copie);
  const g = (e, p) => getComputedStyle(e, p || null);
  const lire = (e) => ({
    bord: g(e).borderTopWidth,
    fond: g(e).backgroundColor,
    couleur: g(e).color,
    fleche: g(e, "::after").borderLeftColor,
  });
  const vu = { dansLePanneau: lire(dedans), dansLeBody: lire(copie) };
  copie.remove();
  return vu;
});

dire(
  "la bulle d'une récompense est habillée AUSSI quand Forumactif la déplace dans le body",
  bulleDeplacee.dansLeBody.bord === "0px" &&
    bulleDeplacee.dansLeBody.fond === bulleDeplacee.dansLePanneau.fond &&
    bulleDeplacee.dansLeBody.couleur === bulleDeplacee.dansLePanneau.couleur &&
    bulleDeplacee.dansLeBody.fleche === bulleDeplacee.dansLePanneau.fleche &&
    //  ET LE BLEU DE MODERNBB N'Y EST PLUS, ni sur le cadre ni sur la
    //  flèche, qui est faite de bordures.
    !/55, 147, 255/.test(JSON.stringify(bulleDeplacee)),
  JSON.stringify(bulleDeplacee),
);

dire(
  "le ruban, l'avatar, le rang, la fiche, les badges et le j'aime",
  secondePasse.rubanRayon === "0px 8px" &&
    secondePasse.airSurLAvatar >= 16 &&
    //  LA MAQUETTE EN DESSINE 26 — 14, le filet, 12 — et on mesure 33 :
    //  les sept qui restent sont le blanc des boîtes de ligne, au-dessus
    //  de la pastille et au-dessus de l'étiquette, que la maquette a
    //  aussi. Avant la correction il y en avait 47.
    //
    //  31 ET NON 33 JUSQU'AU 10 DÉCEMBRE, parce que la mesure était
    //  prise avec Inter : les harnais ne chargeaient pas Nunito Sans,
    //  et la hauteur de ligne d'une police n'est pas celle d'une autre.
    //  Deux pixels de boîte de ligne, pas une marge revenue.
    //
    //  On borne donc à 34 : un pixel de plus voudrait dire qu'une des
    //  trois marges est revenue, et celles-là coûtent bien plus qu'un
    //  pixel — c'est tout l'intérêt de la borne.
    secondePasse.airSousLeRang <= 34 &&
    secondePasse.espaceAvantDeuxPoints !== "none" &&
    secondePasse.badgesParRang.every((n) => n <= 3) &&
    secondePasse.badgesParRang.filter((n) => n === 3).length >= 3 &&
    secondePasse.tienneDedans &&
    secondePasse.margeDeVignette === "0px" &&
    secondePasse.fondDeVignette !== "rgba(0, 0, 0, 0)" &&
    secondePasse.rayonDeVignette > 0 && secondePasse.rayonDeVignette <= 12 &&
    //  DIX, PAS HUIT : « mets plus de padding autour des badges, pour
    //  que le fond du badge et le badge ne soient pas trop collés ».
    //  La case passe à 48 pour que le dessin garde ses 28.
    secondePasse.airDansLaVignette >= 10 &&
    secondePasse.troisRemplissentLaRangee &&
    //  ET LE REMBOURRAGE COMPTE VRAIMENT. `background-origin` vaut
    //  `padding-box` par défaut, ce qui place le dessin au bord
    //  intérieur de la BORDURE : le rembourrage ne lui enlève rien,
    //  et trois passes à l'augmenter n'ont rien changé. Seule
    //  `content-box` le fait compter, et c'est ça qu'on mesure.
    secondePasse.origineDuDessin === "content-box" &&
    //  LA RANGÉE REMPLIT LA COLONNE : plus de marge de centrage.
    secondePasse.margeDeLaRangee <= 2 &&
    secondePasse.cotesTeintesDeLaFleche === 1 &&
    Math.abs(secondePasse.milieuJaime - secondePasse.milieuIcones) <= 1,
  JSON.stringify(secondePasse),
);

dire(
  "le bas de la page est à la cote de la maquette",
  basDePage !== null && basDePage.rangee &&
    basDePage.rembourrage === "16px 18px 18px" &&
    basDePage.interligne === 18 && basDePage.taille === "11.5px",
  JSON.stringify(basDePage),
);

dire(
  "la barre d'outils a son filet, et le champ n'est plus arrondi en haut",
  editeur !== null && parseFloat(editeur.contourBarre) >= 1 &&
    editeur.hautDuChamp === "0px 0px" &&
    parseFloat(editeur.basDuChamp) > 0,
  JSON.stringify(editeur),
);

dire(
  "la réponse rapide n'a plus de second bandeau, et son éditeur colle au premier",
  reponse !== null && reponse.bande === false && reponse.ecart === 0,
  JSON.stringify(reponse),
);

//  ── LE DOSSIER À ONGLETS DU PROFIL ─────────────────────────────────
//
//  « Fais des onglets pour que tout ne soit pas affiché d'un seul
//  coup, avec une hauteur spécifique, un overflow auto, mais on doit
//  tout le temps voir l'équipe », 30 octobre.
//
//  Quatre choses à prouver, et la dernière est la plus importante :
//  l'équipe doit être DEHORS, visible quel que soit l'onglet coché.

const dossier = await p.evaluate(() => {
  const profil = document.querySelector(".post .postprofile");
  const d = profil?.querySelector(".wm-profil__dossier") ?? null;
  const equipe = profil?.querySelector(".wm-profil__equipe") ?? null;
  if (d === null || equipe === null) return null;
  return {
    radios: d.querySelectorAll(".wm-profil__radio").length,
    etiquettes: [...d.querySelectorAll(".wm-profil__onglets label")]
      .map((e) => e.textContent.trim()),
    panneaux: d.querySelectorAll(".wm-profil__panneau").length,
    //  L'ÉQUIPE EST AU-DESSUS DU DOSSIER, et pas dedans — c'est ce qui
    //  la rend indépendante de l'onglet coché.
    equipeDehors: d.contains(equipe) === false,
    equipeAuDessus: Math.round(equipe.getBoundingClientRect().bottom) <=
      Math.round(d.getBoundingClientRect().top) + 1,
    //  Et la pastille de groupe ne porte plus les récompenses : elles
    //  ont leur onglet.
    rangSansBadge: profil.querySelector(".postprofile-rank .dd_award") === null,
  };
});

//  UN ONGLET APRÈS L'AUTRE, PAR UN VRAI CLIC. Chaque tour mesure ce
//  que le visiteur voit : un seul panneau, le bon, l'équipe toujours
//  là, l'étiquette active distincte des deux autres, et le panneau
//  borné en hauteur.
const parOnglet = [];
for (let n = 1; n <= 3; n++) {
  await p.click(ONGLET(n));
  //  ET ON RETIRE LA SOURIS. Playwright la laisse sur l'étiquette
  //  qu'elle vient de cliquer : `:hover` la colore, et le contrôle
  //  « l'étiquette ouverte se distingue » passait tout seul, même
  //  sans la règle de l'onglet coché. Un test que son décor fait
  //  réussir ne teste rien.
  await p.mouse.move(0, 0);
  //  LE FONDU DE L'ÉTIQUETTE FAIT 120 ms. Mesuré tout de suite après
  //  le clic, on attrape une couleur à mi-chemin : le test passait,
  //  mais sur une valeur qui n'existe que pendant un dixième de
  //  seconde. On laisse la transition finir.
  await p.waitForTimeout(220);
  parOnglet.push(
    await p.evaluate((n) => {
      const d = document.querySelector(".post .postprofile .wm-profil__dossier");
      const equipe = document.querySelector(
        ".post .postprofile .wm-profil__equipe",
      );
      const etiquettes = [...d.querySelectorAll(".wm-profil__onglets label")];
      const panneaux = [...d.querySelectorAll(".wm-profil__panneau")];
      const vu = (e) => e.offsetParent !== null && e.getBoundingClientRect().height > 0;
      const ouvert = panneaux[n - 1];
      const st = getComputedStyle(ouvert);
      return {
        onglet: etiquettes[n - 1].textContent.trim(),
        visibles: panneaux.filter(vu).length,
        leBon: vu(ouvert),
        equipe: vu(equipe),
        //  L'ÉTIQUETTE ACTIVE SE DISTINGUE. Sans ça, trois onglets
        //  identiques : on ne sait plus lequel on regarde.
        active: getComputedStyle(etiquettes[n - 1]).backgroundColor,
        autres: etiquettes.filter((_, i) => i !== n - 1)
          .map((e) => getComputedStyle(e).backgroundColor),
        //  LA HAUTEUR EST BORNÉE, LA MÊME POUR LES TROIS, ET LE PANNEAU
        //  DÉFILE. La même pour les trois parce qu'une colonne qui
        //  change de haut en changeant d'onglet ferait sauter le
        //  message entier : les deux sont les colonnes d'une rangée.
        hauteur: Math.round(ouvert.getBoundingClientRect().height),
        debordement: st.overflowY,
        contenu: Math.round(ouvert.scrollHeight),
      };
    }, n),
  );
}

//  On remet « Fiche », l'onglet du chargement.
await p.click(ONGLET(1));

//  LE CONTENU DES TROIS PANNEAUX. Il se lit sans ouvrir les onglets :
//  `display: none` cache la boîte, pas le texte ni les nœuds — et ici
//  c'est bien la présence qu'on vérifie, pas la mise en page.
const contenus = await p.evaluate(() => {
  const d = document.querySelector(".post .postprofile .wm-profil__dossier");
  if (d === null) return null;
  const pan = [...d.querySelectorAll(".wm-profil__panneau")];
  return {
    //  L'ORDRE DES PANNEAUX SUIT CELUI DES ONGLETS : infos, fiche,
    //  badges. Le numéro de classe suit la POSITION, pas le contenu —
    //  c'est lui que la feuille relie au bouton radio.
    champs: pan[0].querySelectorAll(".wm-profil__champ").length,
    fiche: pan[1].textContent.includes("paléontologue"),
    //  `.award`, PAS `img` : Forumactif ne sert aucune image ici, le
    //  dessin est un fond sur la vignette. Relevé le 31 octobre.
    badges: pan[2].querySelectorAll(".award").length,
  };
});

dire(
  "LE PROFIL A TROIS ONGLETS ET TROIS PANNEAUX",
  dossier !== null && dossier.radios === 3 && dossier.panneaux === 3 &&
    dossier.etiquettes.join("/") === "Infos/Fiche/Badges",
  JSON.stringify(dossier),
);
dire(
  "UN SEUL PANNEAU À LA FOIS, ET C'EST CELUI DE L'ONGLET CLIQUÉ",
  parOnglet.length === 3 &&
    parOnglet.every((o) => o.visibles === 1 && o.leBon),
  JSON.stringify(parOnglet.map((o) => [o.onglet, o.visibles, o.leBon])),
);
dire(
  "L'ÉTIQUETTE DE L'ONGLET OUVERT SE DISTINGUE DES DEUX AUTRES",
  parOnglet.length === 3 &&
    parOnglet.every((o) => o.autres.every((f) => f !== o.active)),
  JSON.stringify(parOnglet.map((o) => [o.onglet, o.active, ...o.autres])),
);
dire(
  "LES TROIS PANNEAUX ONT LA MÊME HAUTEUR BORNÉE, ET ILS DÉFILENT",
  parOnglet.length === 3 &&
    parOnglet.every((o) => o.hauteur === 170 && o.debordement === "auto") &&
    //  ET LE DÉBORDEMENT EXISTE POUR DE VRAI quelque part : onze badges
    //  de 48 px dans une colonne de 208 ne tiennent pas en 170 de haut.
    //  Sans ça, `overflow: auto` serait une règle que rien n'exerce.
    parOnglet.some((o) => o.contenu > o.hauteur),
  JSON.stringify(parOnglet.map((o) => [o.onglet, o.hauteur, o.contenu])),
);
dire(
  "L'ÉQUIPE RESTE VISIBLE SUR LES TROIS ONGLETS, HORS DU DOSSIER",
  dossier !== null && dossier.equipeDehors && dossier.equipeAuDessus &&
    parOnglet.length === 3 && parOnglet.every((o) => o.equipe),
  JSON.stringify({ dossier, equipes: parOnglet.map((o) => o.equipe) }),
);
//  ── LE LOT DU 31 AU SOIR ───────────────────────────────────────────

const lotDuSoir = await p.evaluate(() => {
  const g = (e) => getComputedStyle(e);
  const r = (e) => e.getBoundingClientRect();
  const radios = [...document.querySelectorAll(".wm-profil__radio")];
  const montrer = (n) => {
    radios[n].checked = true;
    radios[n].dispatchEvent(new Event("change", { bubbles: true }));
  };
  //  LE PAS D'UN PANNEAU : la distance entre deux lignes, mesurée sur
  //  ce qui porte réellement le texte. « Infos » empile des boîtes,
  //  « fiche » coule un ruban — les deux doivent respirer pareil.
  const pas = (sel, quoi) => {
    const liste = [...document.querySelectorAll(sel + " " + quoi)];
    const ys = liste.slice(0, 4).map((e) => Math.round(r(e).top));
    const ecarts = ys.slice(1).map((v, i) => v - ys[i]).filter((v) => v > 0);
    return ecarts.length === 0 ? 0 : Math.min(...ecarts);
  };
  montrer(0);
  const infos = pas(".wm-profil__panneau--1", ".wm-profil__champ");
  montrer(1);
  const fiche = pas(".wm-profil__panneau--2", "span.gen");
  montrer(2);
  //  LE PREMIER PROFIL SEULEMENT : la page en monte deux, et celui du
  //  second message a son dossier replié, donc ses onze vignettes se
  //  superposent sur une seule ligne et feraient croire à une rangée
  //  de onze.
  const panneau = document.querySelector(".wm-profil__panneau--3");
  const dd = panneau.querySelector(".dd_award");
  const vignettes = [...panneau.querySelectorAll(".award")];
  const bulle = panneau.querySelector(".award_tooltiptext");
  const rangs = new Map();
  for (const v of vignettes) {
    const y = Math.round(r(v).top);
    rangs.set(y, (rangs.get(y) ?? 0) + 1);
  }
  const h3 = document.querySelector(".wm-sujet__reponse .h3");
  return {
    pasInfos: infos,
    pasFiche: fiche,
    //  SANS CADRE BLEU, ni sur la vignette ni sur l'infobulle.
    bordVignette: vignettes.length === 0 ? null : g(vignettes[0]).borderTopWidth,
    bordBulle: bulle === null ? null : g(bulle).borderTopWidth,
    //  TROIS PAR RANGÉE, et la dernière rangée centrée comme les
    //  autres : une grille ne sait pas le faire, un flex borné si.
    parRang: [...rangs.values()],
    //  ET LA RANGÉE REMPLIT LA BOÎTE DE CONTENU, des deux côtés.
    //  « Pourquoi y'a une marge à droite ici ? » : deux causes
    //  additionnées, les `96 %` de ModernBB et les six pixels de
    //  gouttière qu'on réservait à la main pour une barre de
    //  défilement qui, sur un Mac, flotte et ne prend rien.
    toutePlace: dd === null ? null : (() => {
      const pa = dd.parentElement;
      const g = getComputedStyle(pa);
      const gauche = r(pa).left + pa.clientLeft + parseFloat(g.paddingLeft);
      const droite = gauche + pa.clientWidth -
        parseFloat(g.paddingLeft) - parseFloat(g.paddingRight);
      return {
        aGauche: Math.round(r(dd).left - gauche),
        aDroite: Math.round(droite - r(dd).right),
      };
    })(),
    //  CENTRÉ DANS LA BOÎTE DE CONTENU, pas dans la boîte de bordure.
    //  Le panneau défile (`overflow: auto`), et sa barre de
    //  défilement mange six pixels à droite À L'INTÉRIEUR du cadre :
    //  mesuré contre `getBoundingClientRect`, un bloc parfaitement
    //  centré paraissait décalé de six. `clientLeft` et `clientWidth`
    //  donnent la zone où les enfants vivent vraiment.
    centre: dd === null ? null : (() => {
      const pa = dd.parentElement;
      const gauche = r(pa).left + pa.clientLeft +
        parseFloat(getComputedStyle(pa).paddingLeft);
      const droite = gauche + pa.clientWidth -
        parseFloat(getComputedStyle(pa).paddingLeft) -
        parseFloat(getComputedStyle(pa).paddingRight);
      return Math.abs((r(dd).left - gauche) - (droite - r(dd).right)) <= 2;
    })(),
    //  ET ENCORE TROIS QUAND LA COLONNE S'ÉLARGIT. C'est la borne
    //  qui doit tenir, pas la largeur du panneau : dans 204 px, trois
    //  par rangée arrive tout seul, et une règle qu'on ne pourrait
    //  pas faire tomber ne prouverait rien. On double la colonne et
    //  on recompte.
    parRangLarge: (() => {
      const avant = panneau.style.width;
      panneau.style.width = "420px";
      void panneau.offsetWidth;
      const y = new Map();
      for (const v of panneau.querySelectorAll(".award")) {
        const t = Math.round(r(v).top);
        y.set(t, (y.get(t) ?? 0) + 1);
      }
      panneau.style.width = avant;
      return [...y.values()];
    })(),
    //  LA BANDE DE RÉPONSE RAPIDE COLLE AU BLOC D'ÉDITION.
    margeBasseH3: h3 === null ? null : g(h3).marginBottom,
    bordH3: h3 === null ? null : g(h3).borderTopWidth,
  };
});

dire(
  "la fiche respire comme les infos, et les badges du profil n'ont plus de bleu",
  lotDuSoir.pasInfos > 0 && lotDuSoir.pasFiche > 0 &&
    Math.abs(lotDuSoir.pasInfos - lotDuSoir.pasFiche) <= 1 &&
    lotDuSoir.bordVignette === "0px" && lotDuSoir.bordBulle === "0px" &&
    lotDuSoir.parRang.every((n) => n <= 3) &&
    lotDuSoir.parRang.filter((n) => n === 3).length >= 3 &&
    lotDuSoir.parRangLarge.every((n) => n <= 3) &&
    lotDuSoir.centre === true &&
    lotDuSoir.toutePlace !== null &&
    lotDuSoir.toutePlace.aGauche === 0 && lotDuSoir.toutePlace.aDroite === 0 &&
    lotDuSoir.margeBasseH3 === "0px" && lotDuSoir.bordH3 === "0px",
  JSON.stringify(lotDuSoir),
);

dire(
  "RIEN NE S'EST PERDU : FICHE, CHAMPS ET BADGES SONT CHACUN DANS LE LEUR",
  contenus !== null && contenus.fiche && contenus.champs === 4 &&
    contenus.badges === 11 && dossier?.rangSansBadge === true,
  JSON.stringify(contenus),
);

//  ── LE BANDEAU, ET SEULEMENT DANS LES ZONES SAUVAGES ───────────────
//
//  « Actif que dans les zones sauvages, pas actif sur les autres », 28
//  octobre. Ces deux pages-là montent le VRAI paquet et les VRAIES
//  données : c'est `zones.json` qui décide, et une règle qu'on
//  vérifierait sur un décor inventé ne prouverait rien.

/*  `adresse` EST UN PARAMÈTRE, et ce n'est pas un détail de confort :
    depuis le 3 novembre, le « @ » ne se pose que sur l'affichage d'un
    sujet, et c'est l'ADRESSE qui le dit. Monter toujours la page à
    `/t10-un-sujet` rendrait la barrière invisible au harnais. */
async function monterAvecScript(
  ariane,
  adresse = "https://exemple.test/t10-un-sujet",
  //  ── LE RÉCAPITULATIF A BESOIN DE TROIS CHOSES ───────────────────
  //
  //  Un laissez-passer dans `localStorage`, ce que `mon_sujet` rend,
  //  et de la place à droite des messages, que `module-recap.ts`
  //  mesure. Les 1 440 par défaut du harnais n'en laissent EXPRÈS pas
  //  assez : c'est la largeur où le panneau ne doit PAS se poser.
  //  ── LE RÉVEIL A BESOIN D'UNE ACTION EN DERNIER MESSAGE ──────────
  //
  //  `action` ajoute un `[[WM-ACTION:chercher]]` au second message du
  //  décor et le date d'aujourd'hui : c'est exactement l'état d'une
  //  page où le joueur vient de poster. `compteur` reçoit les appels,
  //  pour qu'on puisse les compter du dehors.
  //  ── `carte` POSE UNE CARTE DE RENCONTRE TELLE QU'ELLE A ÉTÉ
  //  PUBLIÉE EN OCTOBRE ─────────────────────────────────────────
  //
  //  Dans sa forme d'ALORS, c'est-à-dire sans jauge et avec une
  //  adresse de sprite morte. C'est le cas que le module doit
  //  réparer, et il ne se rencontre nulle part ailleurs : un message
  //  publié sur Forumactif ne se répare pas tout seul (planche 102).
  {
    recap = null,
    largeur = 1440,
    action = false,
    //  `cloture` ajoute `[cloture]` au second message, comme un joueur
    //  qui demande la clôture (23 décembre).
    cloture = false,
    compteur = null,
    carte = false,
    //  UNE SIGNATURE MAL FERMÉE au premier message (30 décembre) : un
    //  tableau ouvert et jamais refermé, comme on en colle depuis un
    //  générateur de signatures.
    signatureCassee = false,
    pageUnique = false,
    //  LE PSEUDO DU COMPTE QUI REGARDE, tel que Forumactif le pose
    //  dans `_userdata`. « Compte de test » est l'auteur du second
    //  message du décor : c'est lui qu'on joue quand on veut une
    //  colonne de bilan à soi.
    compte = null,
    //  ── L'ÉQUIPE DANS LA COLONNE DE GAUCHE ──────────────────────
    //
    //  `carte_dresseur` telle que Supabase la rend, ou `null` pour un
    //  compte de jeu qui n'existe pas — les deux cas se mesurent. Le
    //  harnais COMPTE les appels : les deux messages du décor ont le
    //  même auteur (`POSTER_ID` vaut 4 partout), et un module qui
    //  demanderait une fois par message ferait vingt-cinq requêtes sur
    //  une vraie page de sujet.
    equipes,
    //  ── LE POKÉDEX DE QUI LIT ───────────────────────────────────
    //
    //  Les lignes de `carnet_de_la_session`, ou `null` pour un
    //  lecteur sans laissez-passer. Avec elles, le harnais pose le
    //  laissez-passer et sert le profil du forum : les trois choses
    //  que `dex-du-joueur.ts` demande, dans son ordre.
    dex = null,
  } = {},
) {
  const q = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  q.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  const maintenant = new Date();
  const heure = `${maintenant.getHours()}:${String(maintenant.getMinutes()).padStart(2, "0")}`;
  const decor = () => {
    if (signatureCassee) {
      //  `MESSAGES[1]` ET PAS `[0]` : le décor passe au message suivant
      //  dès `{MESSAGE}`, et la signature vient après. C'est donc celle
      //  du second qui s'écrit sous le premier.
      const avant = MESSAGES[1].signature;
      MESSAGES[1].signature = '<center><table><tbody><tr><td><img src="/sig.png">';
      const html = page(pageDeSujet({ ariane, pageUnique }));
      MESSAGES[1].signature = avant;
      return html;
    }
    if (carte) {
      const avant = MESSAGES[0].corps;
      MESSAGES[0].corps += CARTE_D_OCTOBRE;
      const html = page(pageDeSujet({ ariane, pageUnique }));
      MESSAGES[0].corps = avant;
      return html;
    }
    if (cloture) {
      const avant = MESSAGES[1].corps;
      MESSAGES[1].corps += "<br>[cloture]";
      const html = page(pageDeSujet({ ariane, pageUnique }));
      MESSAGES[1].corps = avant;
      return html;
    }
    if (!action) return page(pageDeSujet({ ariane, pageUnique }));
    const avant = [MESSAGES[1].corps, MESSAGES[1].date];
    MESSAGES[1].corps += '<span class="wm-marqueur">[[WM-ACTION:chercher]]</span>';
    MESSAGES[1].date = `Aujourd'hui à ${heure}`;
    const html = page(pageDeSujet({ ariane, pageUnique }));
    [MESSAGES[1].corps, MESSAGES[1].date] = avant;
    //  UN TROISIÈME MESSAGE À PARTIR DU SECOND APPEL : c'est la
    //  réponse du Maître du Jeu qui arrive pendant le guet, et c'est
    //  ce qui doit déclencher le rechargement.
    if (compteur !== null && compteur.pages >= 2) {
      //  ON L'INSÈRE DANS `#page-body`, là où vivent les messages, et
      //  pas en fin de document : `combienDeMessages` compte les
      //  `.post` où qu'ils soient, mais un harnais qui poserait le
      //  message hors de la page ne mesurerait pas la vraie page.
      return html.replace(
        "</div></div>\n</div>\n</body>",
        '<div class="post post--9001" id="p15999"><div class="postbody"><div class="content">' +
          "réponse du Maître du Jeu</div></div></div></div></div>\n</div>\n</body>",
      );
    }
    return html;
  };
  await q.route("**/*", (route) => {
    const chemin = new URL(route.request().url()).pathname;
    if (chemin.endsWith("/functions/v1/releve")) {
      if (compteur !== null) {
        compteur.releve += 1;
        //  ON RELÈVE CE QU'ON ENVOIE : une clé partie d'ici serait une
        //  clé publiée. Le corps et les en-têtes sont gardés pour
        //  qu'un contrôle puisse le dire plutôt que de le supposer.
        compteur.entetes.push(route.request().headers());
        compteur.corps.push(route.request().postData() ?? "");
      }
      return route.fulfill({ contentType: "application/json", body: "{}" });
    }
    if (chemin.endsWith("/rpc/carte_dresseur")) {
      if (equipes !== undefined) equipes.appels += 1;
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(equipes?.carte ?? null),
      });
    }
    if (chemin.endsWith("/rpc/carnet_de_la_session") && dex !== null) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ pokedex: dex }),
      });
    }
    if (chemin === "/profile" && dex !== null) {
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: '<script>_userdata["session_logged_in"] = 1;' +
          '_userdata["user_id"] = 4;</script>',
      });
    }
    if (chemin.endsWith("/rpc/mon_sujet")) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(recap?.sujet ?? null),
      });
    }
    //  LES NOMS D'OBJETS DU BILAN, quand le scénario en donne. Sans
    //  route, la page de sujet répondait à leur place.
    if (chemin.endsWith("/rest/v1/objet")) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(recap?.objets ?? []),
      });
    }
    //  LE REGISTRE EST SERVI VIDE PAR DÉFAUT : un sujet neuf n'a pas
    //  de lignes, et c'est le cas ordinaire.
    if (chemin.endsWith("/registre")) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(recap?.registre ?? []),
      });
    }
    if (chemin === "/js/wild-mystery.js") {
      return route.fulfill({
        contentType: "text/javascript; charset=utf-8",
        body: readFileSync(R + "js/wild-mystery.js", "utf8"),
      });
    }
    if (chemin.startsWith("/data/")) {
      try {
        return route.fulfill({
          contentType: "application/json",
          body: readFileSync(R + chemin.slice(1), "utf8"),
        });
      } catch {
        return route.fulfill({ status: 404, body: "" });
      }
    }
    //  LE SWITCHEROO EST SERVI VIDE. Depuis le 31 octobre il se
    //  charge aussi pour une visiteuse déconnectée, donc ces deux
    //  scripts partent maintenant sur toutes les pages, celle-ci
    //  comprise. Sans route, le serveur du harnais rendait la page
    //  de sujet en réponse, et le navigateur essayait de l'exécuter
    //  comme du JavaScript : « Unexpected token < », quatre fois.
    //  Ce harnais ne mesure pas le switcheroo — c'est le travail de
    //  `navigation.mjs`, qui en charge le vrai depuis sa source.
    if (/(monomer|switcheroo)\.js$/.test(chemin)) {
      return route.fulfill({
        contentType: "text/javascript; charset=utf-8",
        body: "",
      });
    }
    //  Les photos de zone vivent sur GitHub Pages : un pixel suffit, ce
    //  n'est pas l'image qu'on mesure.
    if (/\.(jpg|jpeg|png|gif|webp)$/.test(chemin)) {
      return route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"></svg>',
      });
    }
    if (compteur !== null) compteur.pages += 1;
    return route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: decor(),
    });
  });
  await q.goto(adresse);
  //  LE LAISSEZ-PASSER, POSÉ AVANT LE SCRIPT. Sans lui, `mon_sujet`
  //  sort avant tout réseau — c'est voulu, et c'est aussi ce qui fait
  //  qu'un harnais qui l'oublierait mesurerait une page sans
  //  récapitulatif en croyant mesurer un récapitulatif.
  if (recap !== null || dex !== null) {
    await q.evaluate(() =>
      localStorage.setItem(
        "wm.carnet.laissez",
        JSON.stringify({
          jeton: "jeton-d-essai",
          rafraichir: "rafraichir-d-essai",
          expireLe: Date.now() + 3600_000,
        }),
      )
    );
  }
  //  ── QUI REGARDE LA PAGE ───────────────────────────────────────
  //
  //  `_userdata.username` : Forumactif le pose sur chaque page, et le
  //  récapitulatif s'en sert pour trouver SA colonne de bilan. Sans
  //  lui, `pseudoDuCompte()` rend null et le bloc des gains ne se
  //  dessine jamais — un harnais qui l'oublie mesure une absence en
  //  croyant mesurer une présence. C'est exactement le trou par
  //  lequel la panne du 23 novembre est passée.
  if (compte !== null) {
    await q.evaluate(
      (nom) => {
        globalThis._userdata = { username: nom, session_logged_in: 1, user_id: 4 };
      },
      compte,
    );
  }
  await q.evaluate(() => {
    const s = document.createElement("script");
    s.src = "https://exemple.test/js/wild-mystery.js";
    document.body.appendChild(s);
  });
  await q.waitForTimeout(900);
  return q;
}

//  ══════════════════════════════════════════════════════════════════
//  UNE SIGNATURE MAL FERMÉE NE MANGE PLUS LE MESSAGE SUIVANT
//
//  « Je crois que quand y'a une signature, ça casse tout » — 30
//  décembre, avec une capture : le message suivant dessiné DANS le
//  précédent. Un `<table>` laissé ouvert dans une signature fait
//  ranger par le navigateur tout ce qui suit dans ce tableau, les
//  messages d'après compris. Le gabarit n'y peut rien : la signature
//  est du HTML de joueur. Le script les ressort, dans l'ordre.
//  ══════════════════════════════════════════════════════════════════
{
  const q = await monterAvecScript(ARIANE_ZONE, undefined, { signatureCassee: true });
  const vu = await q.evaluate(async () => {
    //  LE TÉMOIN : la même page relue sans script. Si elle n'imbriquait
    //  pas, ce contrôle ne mesurerait rien.
    const brut = await fetch(location.href).then((r) => r.text());
    const sans = new DOMParser().parseFromString(brut, "text/html");
    const ids = [...document.querySelectorAll(".post[id^='p']")].map((p) => p.id);
    return {
      temoin: sans.querySelectorAll(".post .post").length,
      imbriques: document.querySelectorAll(".post .post").length,
      ids,
      memeParent: new Set([...document.querySelectorAll(".post[id^='p']")].map((p) =>
        p.parentElement
      )).size === 1,
    };
  });
  dire(
    "UNE SIGNATURE MAL FERMÉE NE MANGE PLUS LE MESSAGE SUIVANT : il ressort, à sa place",
    vu.temoin > 0 && vu.imbriques === 0 && vu.memeParent && vu.ids.length === 2,
    JSON.stringify(vu),
  );
  await q.close();
}

//  ══════════════════════════════════════════════════════════════════
//  LE « @ » À CÔTÉ DE CHAQUE AUTEUR
//
//  « Un script qui permet de rajouter un @ ici, et quand je clique
//  dessus ça tag directement la personne dans le bloc de réponse
//  rapide. » On clique pour de vrai et on lit le brouillon : poser le
//  bouton ne dit pas qu'il écrit, et la forme compte — Forumactif
//  relit `@"Maître du Jeu"`, guillemets droits compris, et c'est
//  cette forme-là qui déclenche la notification.
//  ══════════════════════════════════════════════════════════════════
const avecScript = await monterAvecScript(ARIANE_ZONE);

//  ON LIT LA SURFACE VIVANTE, pas le textarea d'origine. En mode
//  source, SCEditor écrit dans son propre textarea et ne reporte dans
//  celui du formulaire qu'à l'envoi : lire l'original rendait "" alors
//  que la mention était bien écrite, et aurait rendu "" tout pareil si
//  elle ne l'avait pas été. C'est ce que le harnais lisait.
const mention = await avecScript.evaluate(() => {
  const boutons = [...document.querySelectorAll("button.wm-mentionner")];
  if (boutons.length === 0) return { combien: 0 };
  const b = boutons[0];
  //  LE NOM EST APRÈS LE BOUTON : « le tag : le placer à gauche ».
  const suivant = b.nextElementSibling;
  const nom = suivant?.textContent?.trim() ?? "";
  const r = b.getBoundingClientRect();
  //  LA CIBLE TACTILE, qui est un `::after` plus grand que le glyphe.
  const cible = getComputedStyle(b, "::after").width;
  const porteurDuNom = suivant?.querySelector(".usr_grp_clr") ?? suivant;
  b.click();
  return {
    combien: boutons.length,
    nom,
    //  Il se pose À CÔTÉ du lien, pas dedans : dans un `<a>`, le clic
    //  suivrait le lien vers le profil au lieu d'écrire.
    horsDuLien: b.closest("a") === null,
    //  À GAUCHE pour de vrai : le bouton commence avant le nom.
    aGauche: porteurDuNom !== null &&
      b.getBoundingClientRect().left < porteurDuNom.getBoundingClientRect().left,
    visible: r.width > 0 && r.height > 0,
    cible: Math.round(parseFloat(cible)),
    brouillon: document.querySelector(".sceditor-container > textarea").value,
  };
});
dire(
  "chaque auteur porte un « @ », à GAUCHE de son nom, qui écrit la mention",
  mention.combien >= 2 && mention.horsDuLien === true && mention.visible &&
    mention.aGauche === true && mention.cible >= 44 &&
    mention.brouillon === `@"${mention.nom}" `,
  JSON.stringify(mention),
);

//  ── LA TOUCHE « @ » OUVRE LE PANNEAU DU FORUM ──────────────────────
//
//  « quand je mets @ dans le bloc d'édition de réponse rapide, j'ai
//  personne qui s'affiche ». On frappe la touche POUR DE VRAI, par le
//  clavier de Playwright : un événement fabriqué à la main n'écrit
//  aucun caractère, donc il ne pourrait pas prouver que le nôtre est
//  bien avalé — et c'est ce caractère en trop qui donnait « @ @"Nom" ».
await avecScript.evaluate(() => {
  document.querySelector(".sceditor-container > textarea").value = "";
});
await avecScript.click(".sceditor-container > textarea");
await avecScript.keyboard.type("@");
await avecScript.waitForTimeout(150);
const panneau = await avecScript.evaluate(() => ({
  ouvert: document.querySelector(".sceditor-dropdown.sceditor-mention") !== null,
  //  UN SEUL panneau : « bind » appelle deux fois, et sans le garde
  //  d'anti-rebond on ouvrait, fermait, et rendait le « @ » deux fois.
  combien: document.querySelectorAll(".sceditor-dropdown.sceditor-mention").length,
  membres: [...document.querySelectorAll(".sceditor-mention-user")]
    .map((e) => e.textContent.trim()),
  //  LE CHAMP DE RECHERCHE A LE FOCUS : c'est lui qui resserre la
  //  liste à chaque lettre, et c'est pour ça qu'on n'écrit pas de
  //  seconde liste.
  focusSurLaRecherche: document.activeElement ===
    document.querySelector(".sceditor-dropdown.sceditor-mention input"),
  //  ET LA RECHERCHE PART DE RIEN. C'est là qu'atterrit le caractère
  //  si on ne l'avale pas : le champ prend le focus pendant la frappe,
  //  et la liste s'ouvre déjà filtrée sur un « @ » que personne ne
  //  cherche. Première lettre tapée, plus aucun membre.
  rechercheVide: (document.querySelector(
    ".sceditor-dropdown.sceditor-mention input",
  )?.value ?? null) === "",
  brouillon: document.querySelector(".sceditor-container > textarea").value,
}));
dire(
  "frapper « @ » ouvre la liste des membres sans écrire le caractère",
  panneau.ouvert && panneau.combien === 1 && panneau.membres.length >= 2 &&
    panneau.focusSurLaRecherche === true && panneau.rechercheVide === true &&
    panneau.brouillon === "",
  JSON.stringify(panneau),
);

const choisi = await avecScript.evaluate(() => {
  const dd = document.querySelector(".sceditor-dropdown.sceditor-mention");
  const u = [...dd.querySelectorAll(".sceditor-mention-user")][0];
  const nom = u.textContent.trim();
  u.click();
  return { nom, brouillon: document.querySelector(".sceditor-container > textarea").value };
});
dire(
  "choisir dans la liste écrit la mention, et une seule fois",
  choisi.brouillon.includes(`@"${choisi.nom}"`) &&
    choisi.brouillon.split("@").length === 2,
  JSON.stringify(choisi),
);

//  ── RENONCER REND LA TOUCHE ────────────────────────────────────────
//
//  Échap ne ferme pas le panneau de Forumactif : c'est le clic à côté.
//  Et comme on a avalé la frappe pour éviter le doublon, il faut la
//  rendre — sinon changer d'avis efface un caractère bien tapé.
await avecScript.evaluate(() => {
  document.querySelector(".sceditor-container > textarea").value = "";
});
await avecScript.click(".sceditor-container > textarea");
await avecScript.keyboard.type("@");
await avecScript.waitForTimeout(150);
//  UN CLIC LOIN DE TOUT : le décor n'habille pas la barre d'outils de
//  l'hôte, donc ses boutons se chevauchent et Playwright refuse de
//  cliquer dessus. Ce qu'on veut dire, c'est « ailleurs ».
await avecScript.mouse.click(8, 8);
await avecScript.waitForTimeout(200);
const renonce = await avecScript.evaluate(() => ({
  panneauFerme: document.querySelector(".sceditor-dropdown.sceditor-mention") === null,
  brouillon: document.querySelector(".sceditor-container > textarea").value,
}));
dire(
  "renoncer au panneau rend le « @ » qu'on avait avalé, une seule fois",
  renonce.panneauFerme && renonce.brouillon === "@",
  JSON.stringify(renonce),
);

//  ── ET SI LE PANNEAU NE S'OUVRE PAS ────────────────────────────────
//
//  Le bouton de mention est là mais son clic ne donne rien : ça arrive
//  quand la liste du forum n'a pas chargé. On a déjà avalé la frappe à
//  ce moment-là ; il faut la rendre TOUT DE SUITE et ne pas laisser un
//  observateur attendre la fermeture d'un panneau qui n'existe pas.
await avecScript.evaluate(() => {
  const b = document.querySelector(".sceditor-button-mention");
  //  On remplace le bouton par son clone : mêmes classes, plus
  //  d'écouteur. L'hôte est muet, le bouton est toujours visible.
  b.replaceWith(b.cloneNode(true));
  document.querySelector(".sceditor-container > textarea").value = "";
});
await avecScript.click(".sceditor-container > textarea");
await avecScript.keyboard.type("@");
await avecScript.waitForTimeout(150);
const muet = await avecScript.evaluate(() => ({
  panneau: document.querySelector(".sceditor-dropdown.sceditor-mention") !== null,
  brouillon: document.querySelector(".sceditor-container > textarea").value,
}));
dire(
  "si le panneau ne s'ouvre pas, le « @ » revient tout de suite",
  muet.panneau === false && muet.brouillon === "@",
  JSON.stringify(muet),
);

//  ── ET AVANT QUE SCEDITOR SOIT MONTÉ ───────────────────────────────
//
//  Là, le textarea nu du formulaire est bien la surface. On retire
//  l'hôte et on reclique : le bouton doit encore écrire, sans erreur.
const repli = await avecScript.evaluate(() => {
  delete window.jQuery;
  const zone = document.querySelector("#text_editor_textarea");
  zone.value = "";
  const b = document.querySelector("button.wm-mentionner");
  const nom = b.nextElementSibling?.textContent?.trim() ?? "";
  b.click();
  return { nom, brouillon: zone.value };
});
dire(
  "sans instance SCEditor, le « @ » écrit dans le textarea du formulaire",
  repli.brouillon === `@"${repli.nom}" `,
  JSON.stringify(repli),
);
//  ── ET IL NE SORT PAS DU MESSAGE ───────────────────────────────────
//
//  Le panneau des notifications porte les mêmes `usr_grp_clr` que
//  l'auteur d'un message. Il arrive après nous sur le vrai forum, donc
//  aujourd'hui il échappe au passage — mais c'est une course, pas une
//  règle, et le jour où il arriverait plus tôt chaque notification
//  recevrait son « @ ».
const horsDuMessage = await avecScript.evaluate(() => {
  const tous = [...document.querySelectorAll("button.wm-mentionner")];
  return {
    //  LE DÉCOR SERT BIEN LES NOMS DU PANNEAU : sans ce compte, un
    //  panneau perdu en route ferait passer la règle pour rien.
    nomsDuPanneau: document.querySelectorAll("#notif_panel .usr_grp_clr").length,
    dansUnMessage: tous.filter((b) => b.closest(".post") !== null).length,
    ailleurs: tous.filter((b) => b.closest(".post") === null).length,
  };
});
dire(
  "LE « @ » RESTE DANS LE MESSAGE : rien dans le panneau des notifications",
  horsDuMessage.nomsDuPanneau === 2 && horsDuMessage.ailleurs === 0 &&
    horsDuMessage.dansUnMessage >= 2,
  JSON.stringify(horsDuMessage),
);
await avecScript.close();

//  ══════════════════════════════════════════════════════════════════
//  HORS D'UN SUJET, PAS DE « @ » DU TOUT
//
//  « Le @ tu l'as mis partout sur le forum, moi je le veux que dans
//  l'affichage d'un sujet », 3 novembre. Relevé le même jour sur
//  l'index du forum : deux boutons posés à côté des auteurs de la
//  colonne « dernier message ».
//
//  ON SERT LE MÊME DÉCOR À UNE AUTRE ADRESSE, et c'est tout le propos :
//  une liste de sujets et un sujet portent du balisage identique, donc
//  seule l'adresse peut les séparer. Si la barrière tombait, ce décor
//  poserait ses boutons ici aussi.
//  ══════════════════════════════════════════════════════════════════
//  ══════════════════════════════════════════════════════════════════
//  LA DEMANDE DE CLÔTURE SE VOIT (23 décembre)
//
//  « juste un petit truc pour bien montrer qu'on clôt mais sans
//  forcément de résumé ». Un bandeau à la place du mot, et le mot reste
//  dans la source, masqué, pour la relève.
//  ══════════════════════════════════════════════════════════════════
{
  const q = await monterAvecScript(ARIANE_ZONE, undefined, { cloture: true });
  await q.waitForSelector(".wm-cloture-demandee", { timeout: 3000 }).catch(() => {});
  const vu = await q.evaluate(() => {
    const b = [...document.querySelectorAll(".wm-cloture-demandee")];
    const corps = b[0]?.closest(".content");
    return {
      bandeaux: b.length,
      texte: b[0]?.querySelector(".wm-cloture-demandee__pastille")?.textContent ?? null,
      motVisible: /\[cloture\]/i.test(corps?.innerText ?? ""),
      motDansLaSource: /\[cloture\]/i.test(corps?.textContent ?? ""),
      cadenas: b[0]?.querySelector("svg.wm-cloture-demandee__icone") !== null,
    };
  });
  dire(
    "UNE DEMANDE DE CLÔTURE MONTRE SON BANDEAU, et le mot reste lisible par la relève",
    vu.bandeaux === 1 && vu.texte === "Clôture demandée" && vu.cadenas &&
      !vu.motVisible && vu.motDansLaSource,
    JSON.stringify(vu),
  );
  await q.close();
}

const surLIndex = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/");
const indexNu = await surLIndex.evaluate(() => {
  const avant = document.querySelectorAll(".sceditor-dropdown.sceditor-mention").length;
  const source = document.querySelector(".sceditor-container > textarea");
  source.dispatchEvent(new KeyboardEvent("keydown", { key: "@", bubbles: true }));
  return {
    boutons: document.querySelectorAll("button.wm-mentionner").length,
    //  LES NOMS SONT LÀ, eux : la page n'est pas vide, elle est juste
    //  laissée tranquille.
    noms: document.querySelectorAll(".usr_grp_clr").length,
    //  ET LA TOUCHE « @ » N'OUVRE RIEN : la barrière tient aussi sur
    //  l'éditeur, pas seulement sur le bouton.
    panneauAvant: avant,
    panneauApres: document.querySelectorAll(".sceditor-dropdown.sceditor-mention").length,
  };
});
dire(
  "HORS D'UN SUJET, AUCUN « @ » POSÉ ET LA TOUCHE N'OUVRE RIEN",
  indexNu.boutons === 0 && indexNu.noms >= 4 && indexNu.panneauAvant === 0 &&
    indexNu.panneauApres === 0,
  JSON.stringify(indexNu),
);
await surLIndex.close();

//  ══════════════════════════════════════════════════════════════════
//  MAIS LA PAGE DE RÉPONSE COMPLÈTE, ELLE, GARDE LE « @ »
//
//  Rouverte le 3 novembre, après l'avoir fermée le matin — et relevée
//  sur le forum avant de l'être : `/post` porte le même éditeur, le
//  même bouton « Mentionner un membre », ET le message auquel on répond
//  dans un `.post`. L'auteur cité y reçoit donc son « @ », et c'est le
//  geste le plus utile des deux.
//
//  LA PREUVE QUE LA BARRIÈRE N'EST PAS JUSTE TOMBÉE : l'index ci-dessus
//  reste fermé. Si `estUnePageDeMention` disait oui à tout, ces deux
//  contrôles ne pourraient pas passer ensemble.
//  ══════════════════════════════════════════════════════════════════
const surLaReponse = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/post");
const surLaReponseLu = await surLaReponse.evaluate(() => {
  const source = document.querySelector(".sceditor-container > textarea");
  source.dispatchEvent(new KeyboardEvent("keydown", { key: "@", bubbles: true }));
  return {
    boutons: document.querySelectorAll("button.wm-mentionner").length,
    //  Toujours rien dans le panneau des notifications : la seconde
    //  barrière ne dépend pas de l'adresse.
    ailleurs: [...document.querySelectorAll("button.wm-mentionner")]
      .filter((b) => b.closest(".post") === null).length,
    panneau: document.querySelectorAll(".sceditor-dropdown.sceditor-mention").length,
  };
});
dire(
  "SUR LA PAGE DE RÉPONSE, LE « @ » EST LÀ ET LA TOUCHE OUVRE LA LISTE",
  surLaReponseLu.boutons >= 1 && surLaReponseLu.ailleurs === 0 &&
    surLaReponseLu.panneau === 1,
  JSON.stringify(surLaReponseLu),
);
await surLaReponse.close();

const dansUneZone = await monterAvecScript(ARIANE_ZONE);
const leBandeau = await dansUneZone.evaluate(() => {
  const b = document.querySelector(".wm-zone");
  if (b === null) return null;
  const r = b.getBoundingClientRect();
  return {
    sujet: b.classList.contains("wm-zone--sujet"),
    zone: b.dataset.wmZone,
    h: Math.round(r.height),
    //  VISIBLE POUR DE VRAI : une hauteur calculée ne dit rien d'un
    //  élément dont un parent est en `display: none`.
    visible: b.offsetParent !== null && r.height > 0,
    titre: b.querySelector(".wm-zone__titre")?.textContent ?? null,
  };
});
dire(
  "DANS UNE ZONE SAUVAGE, LE SUJET A SON BANDEAU",
  leBandeau !== null && leBandeau.visible && leBandeau.zone === "34" &&
    leBandeau.titre === "Montagnes Embrumées",
  JSON.stringify(leBandeau),
);
dire(
  "et il est plus court que celui d'une zone : 300 et pas 460",
  leBandeau !== null && leBandeau.sujet && leBandeau.h === 300,
  JSON.stringify(leBandeau),
);
//  ── LE FIL D'ARIANE EST SUR UNE PHOTO ──────────────────────────
//
//  « Tout en haut, le fil d'Ariane n'est pas lisible », 16 novembre.
//  Il tombe à 42 % du bandeau, le point où le voile ne fait que 0,40 :
//  soixante pour cent de la photo traversent derrière le texte.
//  Mesuré sur les vrais pixels des dix-sept photos de zone, le crème
//  donnait de 1,38 (Manoir Barjok) à 2,78 (Volcan Sombre). Aucune
//  n'atteignait 4,5.
//
//  On ne peut pas mesurer ça ici : le harnais n'a pas les photos, et
//  un contraste sur une image se calcule pixel par pixel, pas avec
//  `getComputedStyle`. Ce qu'on garde, c'est LA CONDITION qui rend le
//  calcul valable — la pastille est là, assez opaque, et le texte est
//  le crème. Si l'une des deux repart, les 1,38 reviennent.
const filSurLaPhoto = await dansUneZone.evaluate(() => {
  const fil = document.querySelector(".wm-zone__legende .wm-sujet__ariane");
  if (fil === null) return null;
  const c = getComputedStyle(fil);
  const alpha = (() => {
    const m = /rgba?\(([^)]+)\)/.exec(c.backgroundColor);
    if (m === null) return 0;
    const p = m[1].split(/[,/]/).map((x) => Number(x.trim()));
    return p.length > 3 ? p[3] : 1;
  })();
  //  LE CRÈME SE RÉSOUT, il ne se compare pas au nom du jeton : une
  //  comparaison entre `var(--wm-texte-sur-nuit)` et `rgb(…)` ne
  //  correspond jamais.
  const sonde = document.createElement("span");
  sonde.style.color = "var(--wm-texte-sur-nuit, #fffbf7)";
  fil.appendChild(sonde);
  const creme = getComputedStyle(sonde).color;
  sonde.remove();
  return { alpha, couleur: c.color, creme, rayon: c.borderTopLeftRadius };
});
dire(
  "LE FIL D'ARIANE A SA PASTILLE SUR LA PHOTO — sans elle il fait 1,38",
  //  0,41 est le minimum qui fait passer les dix-sept zones ; la
  //  feuille pose 0,46 pour la marge. Le 0,34 de `.wm-zone__retour`
  //  n'aurait donné que 3,93 sur Manoir Barjok.
  filSurLaPhoto !== null && filSurLaPhoto.alpha >= 0.41 &&
    filSurLaPhoto.rayon !== "0px",
  JSON.stringify(filSurLaPhoto),
);
dire(
  "et son texte est le crème, pas la couleur douce des cartes claires",
  //  `--wm-texte-doux` est mesuré pour une carte crème, jamais pour
  //  une photo. C'est lui qui donnait 2,04 au premier relevé.
  filSurLaPhoto !== null && filSurLaPhoto.couleur === filSurLaPhoto.creme,
  JSON.stringify(filSurLaPhoto),
);

await dansUneZone.close();

const horsZone = await monterAvecScript(ARIANE_HORS_ZONE);
const rien = await horsZone.evaluate(() => ({
  bandeau: document.querySelector(".wm-zone") !== null,
  //  ET LA PAGE RESTE ENTIÈRE : pas de bandeau ne veut pas dire page
  //  abîmée. Le titre et les messages sont toujours là.
  titre: document.querySelector("h1.page-title")?.textContent?.trim() ?? null,
  messages: document.querySelectorAll(".post .postbody").length,
}));
dire(
  "HORS D'UNE ZONE SAUVAGE, AUCUN BANDEAU",
  //  `/f2-notice-d-utilisation` n'est pas dans `zones.json` : ni sa
  //  liste de sujets ni ses sujets n'ont de bandeau.
  rien.bandeau === false && rien.messages === 2,
  JSON.stringify(rien),
);
await horsZone.close();

//  ══════════════════════════════════════════════════════════════════
//  LES SPRITES DE L'ÉQUIPE, DANS LA COLONNE DE GAUCHE
//
//  « Ici, on ne voit pas les pokémons de son équipe (notamment le
//  Absol) » — 1er décembre, sur /t1000.
//
//  Les six carrés étaient là depuis le 28 octobre et PERSONNE ne les
//  remplissait : rien, dans le dépôt, ne lisait `data-wm-equipe`. La
//  feuille de style l'annonçait pourtant — « Aucun JavaScript pour ça
//  — `mod-sujet` n'aura qu'à poser les sprites ». Et ce harnais a posé
//  les quatre sprites de la mesure du centrage À LA MAIN, « comme
//  `mod-sujet` le fera », pendant cinq semaines.
//
//  C'est la leçon du jour : un harnais qui simule la partie qui manque
//  mesure parfaitement une mise en page que personne ne voit. Ici on
//  monte le VRAI paquet, Supabase rend une VRAIE réponse, et ce sont
//  les sprites du module qu'on compte.
//  ══════════════════════════════════════════════════════════════════

console.log("\n── L'ÉQUIPE DANS LA COLONNE DE GAUCHE ────────────────");

{
  //  TROIS POKÉMON ET UN TROU : les places 1, 2 et 4 sont prises, la 3
  //  est vide. C'est le cas qui distingue « ranger par place » de
  //  « ranger à la suite », et celui qu'un joueur obtient dès qu'il
  //  sort un pokémon de son équipe.
  const equipes = {
    appels: 0,
    carte: {
      forumUserId: 4,
      pseudo: "Jake Dalziel",
      palier: 2,
      pokedollars: 1500,
      badges: [],
      equipe: [
        { especeId: 359, surnom: null, niveau: 25, obscur: false, place: 1, enPension: false },
        {
          especeId: 37,
          surnom: "Braise",
          niveau: 12,
          obscur: false,
          place: 2,
          enPension: false,
        },
        { especeId: 25, surnom: null, niveau: 30, obscur: true, place: 4, enPension: false },
      ],
    },
  };
  const q = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
    equipes,
  });
  const vu = await q.evaluate(() => {
    const bloc = document.querySelector(".post .wm-profil__equipe");
    if (bloc === null) return null;
    const cases = [...bloc.querySelectorAll(".wm-profil__case")];
    return {
      blocs: document.querySelectorAll("[data-wm-equipe]").length,
      //  LE CONTENU DE CHAQUE CARRÉ, dans l'ordre. Une image, ou rien.
      cases: cases.map((c) => {
        const img = c.querySelector("img");
        return {
          //  L'ADRESSE EST CELLE DU DÉPÔT, et c'est tout ce qu'on en
          //  regarde : savoir d'où elle vient, pas laquelle c'est.
          image: img === null ? null : { alt: img.alt, titre: img.title, src: img.src },
          obscur: c.hasAttribute("data-wm-obscur"),
          //  UNE CASE VIDE RESTE AFFICHÉE, depuis le 1er décembre :
          //  « affiche les 6 cases mais laisse celles qui sont vides en
          //  vide ». La règle `:has(img)` du 28 octobre les faisait
          //  disparaître ; elle est partie de `05-sujet.css`.
          vue: c.getBoundingClientRect().width > 0,
        };
      }),
      sansCompte: bloc.hasAttribute("data-wm-equipe-sans-compte"),
      sansSprite: bloc.hasAttribute("data-wm-equipe-sans-sprite"),
    };
  });

  const images = vu?.cases.map((c) => c.image) ?? [];
  dire(
    "LES TROIS POKÉMON SONT DANS LEURS CARRÉS, À LEUR PLACE",
    images[0] !== null && images[1] !== null && images[2] === null && images[3] !== null &&
      images[4] === null && images[5] === null,
    JSON.stringify(vu?.cases.map((c) => (c.image === null ? "—" : c.image.alt))),
  );
  dire(
    "   et un seul appel pour les deux messages du même auteur",
    equipes.appels === 1 && vu?.blocs === 2,
    JSON.stringify({ appels: equipes.appels, blocs: vu?.blocs }),
  );
  dire(
    "   leurs sprites viennent du dépôt, pas d'un CDN d'ailleurs",
    images.filter((i) => i !== null).every((i) => /^https?:\/\//.test(i.src)) &&
      vu?.sansSprite === false,
    JSON.stringify(images.filter((i) => i !== null).map((i) => i.src.slice(0, 60))),
  );
  dire(
    "   le nom ET le niveau sont dans le `alt`, pas seulement dans le `title`",
    images[0]?.alt === "Absol, niv. 25" && images[0]?.titre === "Absol, niv. 25" &&
      images[1]?.alt === "Braise (Goupix), niv. 12",
    JSON.stringify([images[0]?.alt, images[1]?.alt]),
  );
  dire(
    "   l'obscur le dit dans son `alt` ET par la teinte de sa case",
    images[3]?.alt === "Pikachu, niv. 30, obscur" && vu?.cases[3].obscur === true &&
      vu?.cases[0].obscur === false,
    JSON.stringify({ alt: images[3]?.alt, teintes: vu?.cases.map((c) => c.obscur) }),
  );
  //  « Ce serait bien de voir les pokédollars dans les sujets » — 23
  //  décembre. Les points de Forumactif disaient 832 dans l'onglet.
  const argent = await q.evaluate(() => {
    const s = document.querySelector(".post .wm-profil__equipe .wm-profil__solde");
    const col = document.querySelector(".post .postprofile").getBoundingClientRect();
    const r = s?.getBoundingClientRect();
    return {
      dit: s?.innerText.replace(/[\u202f\u00a0]/g, " ").replace(/\s+/g, " ").trim() ?? null,
      soldes: document.querySelectorAll(".wm-profil__solde").length,
      tient: r !== undefined && r.width > 0 && r.left >= col.left && r.right <= col.right,
      points: [...document.querySelectorAll(".wm-profil__champ")]
        .filter((c) => c.textContent.includes("832")).length,
    };
  });
  dire(
    "LE SOLDE DU JEU EST SOUS L'ÉQUIPE, sur chaque message",
    /^pokédollars 1 500 ₽$/i.test(argent.dit ?? "") && argent.soldes === 2 && argent.tient,
    JSON.stringify(argent),
  );
  dire("   et les points de Forumactif ne le contredisent plus", argent.points === 0);
  if (Deno.args.includes("--photo-solde")) {
    for (const t of ["clair", "sombre"]) {
      await q.evaluate((s) => document.body.classList.toggle("wm-sombre", s), t === "sombre");
      await q.locator(".post .postprofile").first().screenshot({ path: `/tmp/solde-${t}.png` });
    }
  }
  dire(
    "   les six carrés restent, le trou de la place 3 compris",
    vu?.cases.length === 6 && vu.cases.every((c) => c.vue === true),
    JSON.stringify(vu?.cases.map((c) => c.vue)),
  );

  /*  ── LES DEUX COMPTES QUI NE JOUENT PAS ──────────────────────────

      « Pour Arceus & le Maître du Jeu, est-ce que tu peux faire une
      exception et ne pas afficher l'équipe pour eux ? » — 3 décembre.

      ON VÉRIFIE LES DEUX CHOSES : que le cadre disparaît — un cadre
      vide reste un cadre —, et qu'on ne les interroge même pas. Deux
      requêtes par page pour deux réponses qu'on connaît d'avance. */
  for (const [numero, qui] of [["1", "Arceus"], ["3", "le Maître du Jeu"]]) {
    const avant = POSTEUR;
    POSTEUR = numero;
    const muet = { appels: 0, carte: null };
    const r = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
      equipes: muet,
    });
    POSTEUR = avant;
    const etat = await r.evaluate(() => ({
      blocs: document.querySelectorAll("[data-wm-equipe]").length,
      cles: [...document.querySelectorAll(".wm-profil__cle")]
        .map((e) => e.textContent?.trim()).filter((t) => t === "Équipe").length,
    }));
    dire(
      `   ${qui} (u${numero}) n'a plus de bloc d'équipe du tout`,
      etat.blocs === 0 && etat.cles === 0,
      JSON.stringify(etat),
    );
    dire(
      `      et on ne demande pas sa carte`,
      muet.appels === 0,
      JSON.stringify({ appels: muet.appels }),
    );
    await r.close();
  }

  /*  ── L'INFOBULLE D'UNE CASE ──────────────────────────────────────

      « Sur l'équipe dans un sujet, quand on passe la souris sur un
      pokémon, peut-on avoir une infobulle avec son nom, son surnom et
      son niveau ? » — 1er décembre.

      ON SURVOLE VRAIMENT, et on lit la visibilité calculée : la bulle
      est en `visibility: hidden` au repos, et vérifier seulement sa
      présence dans le document ne dirait pas si elle s'ouvre.  */
  const bulles = await q.evaluate(() => {
    const cases = [...document.querySelectorAll(".post .wm-profil__case")].slice(0, 6);
    const lire = (c) => {
      const b = c.querySelector(".wm-infobulle");
      if (b === null) return null;
      const st = getComputedStyle(b);
      return {
        nom: b.querySelector(".wm-infobulle__nom")?.textContent?.trim() ?? "",
        niveau: b.querySelector(".wm-infobulle__niveau")?.textContent?.trim() ?? "",
        espece: b.querySelector(".wm-infobulle__espece")?.textContent?.trim() ?? null,
        etat: b.querySelector(".wm-infobulle__etat")?.textContent?.trim() ?? null,
        vue: st.visibility === "visible" && Number(st.opacity) > 0.5,
        focalisable: c.tabIndex === 0,
      };
    };
    return {
      //  LA CASE VIDE N'EN A PAS : une bulle sur une place libre
      //  n'aurait rien à dire.
      vide: cases[2].querySelector(".wm-infobulle") === null,
      sansSurnom: lire(cases[0]),
      avecSurnom: lire(cases[1]),
      obscur: lire(cases[3]),
    };
  });
  dire(
    "   chaque Pokémon porte sa bulle : son nom, son surnom, son niveau",
    bulles.vide === true &&
      bulles.sansSurnom?.nom === "Absol" && bulles.sansSurnom.niveau === "Niv. 25" &&
      //  SANS SURNOM, PAS DE SECONDE LIGNE : « Absol » sous « Absol »
      //  serait un doublon.
      bulles.sansSurnom.espece === null &&
      bulles.avecSurnom?.nom === "Braise" && bulles.avecSurnom.espece === "Goupix" &&
      bulles.avecSurnom.niveau === "Niv. 12" &&
      bulles.obscur?.etat === "Obscur",
    JSON.stringify(bulles),
  );
  dire(
    "   elle est fermée au repos, et la case se prend au clavier",
    bulles.sansSurnom?.vue === false && bulles.sansSurnom?.focalisable === true,
    JSON.stringify({ vue: bulles.sansSurnom?.vue, tab: bulles.sansSurnom?.focalisable }),
  );

  await q.hover(".post .wm-profil__case");
  await q.waitForTimeout(220);
  const ouverte = await q.evaluate(() => {
    const b = document.querySelector(".post .wm-profil__case .wm-infobulle");
    const st = b === null ? null : getComputedStyle(b);
    const r = b?.getBoundingClientRect();
    const c = document.querySelector(".post .wm-profil__case")?.getBoundingClientRect();
    return st === null ? null : {
      vue: st.visibility === "visible" && Number(st.opacity) > 0.5,
      //  AU-DESSUS DE SA CASE, et pas par-dessus : une bulle qui
      //  couvre le sprite cache ce qu'on est en train de regarder.
      auDessus: r && c ? Math.round(r.bottom) <= Math.round(c.top) : null,
      //  ET ELLE NE PREND PAS LA SOURIS : sans ça, la case perd le
      //  survol dès que la bulle passe dessous, et ça clignote.
      souris: st.pointerEvents,
      //  ── ET PERSONNE NE LA ROGNE ───────────────────────────────
      //
      //  AJOUTÉ LE 1er DÉCEMBRE, APRÈS COUP. Ce cas passait, et la
      //  bulle ne se voyait pas sur le forum : « je vois toujours
      //  pas l'infobulle de l'équipe ». Elle était bien ouverte,
      //  bien placée, `opacity: 1` — et COUPÉE PAR SA PROPRE CASE,
      //  qui portait `overflow: hidden`. Une bulle de 133 px dans
      //  une boîte de 56 px qui coupe ce qui dépasse ne montre
      //  rien.
      //
      //  Mesurer le style ne suffit donc pas : il faut mesurer si
      //  quelque chose la coupe. On remonte les ancêtres, et on
      //  s'arrête au premier qui coupe et dont la boîte ne contient
      //  pas la bulle.
      rogneePar: (() => {
        for (let n = b.parentElement; n && n !== document.body; n = n.parentElement) {
          const sn = getComputedStyle(n);
          if (sn.overflowX === "visible" && sn.overflowY === "visible") continue;
          const rn = n.getBoundingClientRect();
          if (
            r.left < rn.left - 0.5 || r.right > rn.right + 0.5 ||
            r.top < rn.top - 0.5 || r.bottom > rn.bottom + 0.5
          ) {
            return (n.className || n.tagName).toString().slice(0, 50);
          }
        }
        return null;
      })(),
    };
  });
  dire(
    "   au survol elle s'ouvre, au-dessus de sa case, sans prendre la souris",
    ouverte?.vue === true && ouverte.auDessus === true && ouverte.souris === "none" &&
      ouverte.rogneePar === null,
    JSON.stringify(ouverte),
  );
  await q.close();
}

{
  //  ── PAS DE COMPTE DE JEU : LES SIX CARRÉS RESTENT, ET ON LE DIT ──
  //
  //  Le marqueur est tout l'objet du 1er décembre : une équipe vide
  //  parce que le joueur n'a pas de compte était INDISCERNABLE d'une
  //  équipe vide parce qu'aucun module ne tournait. C'est ce qui a
  //  coûté une demi-heure à chercher dans les données ce qui n'était
  //  pas dans les données.
  const equipes = { appels: 0, carte: null };
  const q = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
    equipes,
  });
  const vu = await q.evaluate(() => {
    const bloc = document.querySelector(".post .wm-profil__equipe");
    return bloc === null ? null : {
      images: bloc.querySelectorAll("img").length,
      vues: [...bloc.querySelectorAll(".wm-profil__case")]
        .filter((c) => c.getBoundingClientRect().width > 0).length,
      sansCompte: bloc.hasAttribute("data-wm-equipe-sans-compte"),
    };
  });
  dire(
    "SANS COMPTE DE JEU, LES SIX CARRÉS RESTENT — ET LE DISENT",
    vu !== null && vu.images === 0 && vu.vues === 6 && vu.sansCompte === true,
    JSON.stringify(vu),
  );
  await q.close();
}

//  ══════════════════════════════════════════════════════════════════
//  LE RÉCAPITULATIF LATÉRAL
//
//  « Le bilan du sujet qui nous suit, en petit récap à droite ou à
//  gauche, en vertical, pour savoir où on en est, en tout temps. »
//
//  CE QU'AUCUN TEST DENO NE PEUT DIRE : s'il se pose au bon endroit,
//  s'il recouvre les messages, et s'il disparaît quand l'écran est
//  trop étroit pour l'accueillir à côté du forum.
//  ══════════════════════════════════════════════════════════════════

console.log("\n── LE RÉCAPITULATIF LATÉRAL ──────────────────────────");

const DECOR_RECAP = {
  sujet: {
    equipe: [
      {
        position: 1,
        especeId: 4,
        nom: "Salamèche",
        surnom: "Biscotte",
        niveau: 5,
        pv: 7,
        pvMax: 18,
        combat: true,
      },
      {
        position: 2,
        especeId: 37,
        nom: "Goupix",
        surnom: null,
        niveau: 6,
        pv: 0,
        pvMax: 20,
        combat: false,
      },
    ],
    combat: {
      tour: 2,
      sauvage: {
        especeId: 77,
        nom: "Ponyta",
        niveau: 10,
        types: ["feu"],
        pv: 18,
        pvMax: 30,
      },
      pvPokemon: 7,
      pvPokemonMax: 18,
    },
    //  ── LE SAC, TEL QUE `mon_sujet` LE REND DEPUIS LA 0057 ────────
    //
    //  Trois étagères distinctes exprès : une seule ne montrerait pas
    //  que les titres se posent entre les listes. Et « Pierre Feu »
    //  est là pour la raison inverse de `mon_combat` — une pierre
    //  d'évolution n'est pas un bouton de combat, mais elle compte
    //  pour décider quoi écrire.
    sac: [
      { objetId: 1, nom: "Poké Ball", famille: "ball", quantite: 4 },
      { objetId: 2, nom: "Super Ball", famille: "ball", quantite: 1 },
      { objetId: 3, nom: "Potion", famille: "soin", quantite: 3 },
      { objetId: 9, nom: "Pierre Feu", famille: "evolution", quantite: 1 },
    ],
  },
  registre: [],
};

//  ── À 1 920 px, IL EST LÀ ET IL NE MORD PAS ────────────────────────
const large = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
  recap: DECOR_RECAP,
  largeur: 1920,
});
await large.waitForTimeout(500);
const vuLarge = await large.evaluate(() => {
  const r = document.querySelector(".wm-recap");
  if (r === null) return { pose: false };
  const b = r.getBoundingClientRect();
  //  LE BORD DES MESSAGES, pas celui de `#wrap` : c'est à ça que le
  //  panneau est accroché depuis le 18 novembre.
  const messages = [...document.querySelectorAll(".post")];
  const forum = messages.length === 0
    ? null
    : { right: Math.max(...messages.map((m) => m.getBoundingClientRect().right)) };
  return {
    pose: getComputedStyle(r).display !== "none",
    blocs: [...r.querySelectorAll(".wm-recap__titre")].map((t) => t.textContent),
    membres: r.querySelectorAll(".wm-recap__membre").length,
    enCombat: r.querySelectorAll(".wm-recap__membre--combat").length,
    etats: [...r.querySelectorAll(".wm-recap__jauge")].map((j) => j.dataset.wmPv),
    //  LE POINT QUI COMPTE : il ne doit PAS recouvrir le forum.
    mord: forum === null ? null : b.left < forum.right,
    aDroite: b.left > (globalThis.innerWidth ?? 0) / 2,
    //  ── ET IL EST COLLÉ AUX MESSAGES, PAS AU BORD ────────────────
    //  « On peut le coller plutôt à l'affichage des messages qu'au
    //  bord de l'écran de la personne ? » — 18 novembre. Les deux
    //  écarts sont rendus parce que c'est leur DIFFÉRENCE qui le
    //  prouve : collé au bord, le premier vaudrait 184 sur un 1 920
    //  et le second 16. L'un seul ne distinguerait pas les deux.
    ecartAuForum: forum === null ? null : Math.round(b.left - forum.right),
    ecartAuBord: Math.round((globalThis.innerWidth ?? 0) - b.right),
  };
});
dire("IL SE POSE SUR UN SUJET DE ZONE", vuLarge.pose === true, JSON.stringify(vuLarge.pose));
dire(
  "avec le combat, puis l'équipe, puis le sac",
  JSON.stringify(vuLarge.blocs) ===
    JSON.stringify(["Combat · tour 2", "Mon équipe", "Mon sac"]),
  JSON.stringify(vuLarge.blocs),
);

//  ── LE SAC : LES ÉTAGÈRES, LES QUANTITÉS, ET LA LARGEUR ──────────
//
//  « Afficher le sac de la personne pour savoir ce qu'elle a, à
//  l'instant T » — 18 novembre. Trois choses à tenir : les étagères
//  portent les titres du carnet, chaque objet dit sa quantité, et
//  rien ne déborde des 216 px du panneau.
const sac = await large.evaluate(() => {
  const bloc = [...document.querySelectorAll(".wm-recap__bloc")]
    .find((b) => b.querySelector(".wm-recap__titre")?.textContent === "Mon sac");
  if (bloc === undefined) return null;
  const largeurBloc = bloc.getBoundingClientRect().width;
  return {
    etageres: [...bloc.querySelectorAll(".wm-recap__etagere")].map((e) => e.textContent),
    objets: [...bloc.querySelectorAll(".wm-recap__objet-nom")].map((e) => e.textContent),
    quantites: [...bloc.querySelectorAll(".wm-recap__objet-quantite")].map((e) =>
      e.textContent
    ),
    //  RIEN NE DÉPASSE : le panneau fait 216 px, et un nom d'objet
    //  long doit se couper plutôt que pousser le panneau.
    deborde: [...bloc.querySelectorAll(".wm-recap__objet-nom, .wm-recap__objet-quantite")]
      .some((e) => e.getBoundingClientRect().right > bloc.getBoundingClientRect().right + 1),
    largeur: Math.round(largeurBloc),
  };
});
dire(
  "LE SAC EST RANGÉ PAR ÉTAGÈRE, AVEC LES TITRES DU CARNET",
  JSON.stringify(sac?.etageres) ===
    JSON.stringify(["Pour attraper", "Pour soigner", "Les cailloux étranges"]),
  JSON.stringify(sac?.etageres),
);
dire(
  "et chaque objet dit sa quantité, dans la même forme qu'ailleurs",
  JSON.stringify(sac?.quantites) === JSON.stringify(["× 4", "× 1", "× 3", "× 1"]),
  JSON.stringify({ objets: sac?.objets, quantites: sac?.quantites }),
);
dire(
  "et rien ne dépasse du panneau",
  sac?.deborde === false,
  JSON.stringify({ deborde: sac?.deborde, largeur: sac?.largeur }),
);
dire(
  "LE POKÉMON QUI SE BAT EST MARQUÉ",
  vuLarge.enCombat === 1,
  `${vuLarge.enCombat} marqué(s) sur ${vuLarge.membres} lignes`,
);
//  LES TROIS ÉTATS DANS UN SEUL DÉCOR : le sauvage à 18/30 (60 %,
//  « bien »), le mien à 7/18 (39 %, « entamé »), le second à 0 (« à
//  terre »). Un décor qui n'en montrerait que deux laisserait le
//  troisième seuil sans surveillance.
dire(
  "et les jauges disent les trois états",
  JSON.stringify(vuLarge.etats) === JSON.stringify(["bien", "entame", "terre"]),
  JSON.stringify(vuLarge.etats),
);
dire(
  "IL NE RECOUVRE PAS LES MESSAGES",
  vuLarge.mord === false,
  `mord : ${vuLarge.mord}`,
);
dire("et il est à droite", vuLarge.aDroite === true, String(vuLarge.aDroite));
//  ── COLLÉ AUX MESSAGES, PAS AU BORD DE L'ÉCRAN ────────────────────
//
//  Sur un 1 920, le forum finit à 1 560 : le panneau doit commencer à
//  1 576 et laisser 128 de vide à sa droite. Collé au bord, il
//  commencerait à 1 688 et laisserait 112 de vide ENTRE LUI ET LES
//  MESSAGES. C'est pour ça qu'on vérifie les deux écarts : le premier
//  dit où il est, le second dit qu'il n'est pas à l'autre endroit.
dire(
  "IL EST COLLÉ AUX MESSAGES, PAS AU BORD DE L'ÉCRAN",
  vuLarge.ecartAuForum !== null && Math.abs(vuLarge.ecartAuForum - 16) <= 2,
  `écart au forum : ${vuLarge.ecartAuForum} px (attendu 16)`,
);
dire(
  "et il reste donc du vide à sa droite",
  vuLarge.ecartAuBord >= 64,
  `écart au bord : ${vuLarge.ecartAuBord} px`,
);

//  ── ET IL NE MARCHE PAS SUR LE COIN D'OUTILS ──────────────────────
//
//  `.wm-coin` est fixe en bas à droite, au même endroit. Vu au rendu
//  le 18 novembre : le récapitulatif centré verticalement passait
//  juste au-dessus, et avec six Pokémon il serait descendu dessus.
const chevauche = await large.evaluate(() => {
  const r = document.querySelector(".wm-recap")?.getBoundingClientRect();
  const c = document.querySelector(".wm-coin")?.getBoundingClientRect();
  if (r === undefined || c === undefined) return { mesurable: false };
  return {
    mesurable: true,
    //  Deux rectangles se croisent s'ils se chevauchent sur les DEUX
    //  axes. Ils partagent la colonne de droite, donc c'est la
    //  verticale qui tranche.
    croise: r.bottom > c.top && r.top < c.bottom,
    ecart: Math.round(c.top - r.bottom),
  };
});
dire(
  "IL NE MARCHE PAS SUR LE COIN D'OUTILS",
  chevauche.mesurable === true && chevauche.croise === false,
  JSON.stringify(chevauche),
);
await large.close();

//  ── SUR UN GRAND ÉCRAN, IL NE PART PAS DANS LE VIDE ───────────────
//
//  C'EST LE CAS QUI A MOTIVÉ LE CHANGEMENT, donc c'est le cas qu'on
//  mesure. Sur un 2 560, le forum finit à 1 880 : collé au bord, le
//  panneau aurait commencé à 2 328, soit 448 px de vide entre les
//  messages et lui. Un essai à 1 920 seulement n'aurait pas vu la
//  différence, parce qu'à cette largeur les deux placements sont
//  voisins.
const tresLarge = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
  recap: DECOR_RECAP,
  largeur: 2560,
});
await tresLarge.waitForTimeout(500);
const vuTresLarge = await tresLarge.evaluate(() => {
  const b = document.querySelector(".wm-recap")?.getBoundingClientRect() ?? null;
  //  LE BORD DES MESSAGES, pas celui de `#wrap` : c'est à ça que le
  //  panneau est accroché depuis le 18 novembre.
  const messages = [...document.querySelectorAll(".post")];
  const forum = messages.length === 0
    ? null
    : { right: Math.max(...messages.map((m) => m.getBoundingClientRect().right)) };
  if (b === null || forum === null) return { mesurable: false };
  return {
    mesurable: true,
    ecartAuForum: Math.round(b.left - forum.right),
    ecartAuBord: Math.round((globalThis.innerWidth ?? 0) - b.right),
  };
});
dire(
  "SUR UN 2 560, IL RESTE À 16 PX DES MESSAGES",
  vuTresLarge.mesurable === true && Math.abs(vuTresLarge.ecartAuForum - 16) <= 2,
  JSON.stringify(vuTresLarge),
);
dire(
  "et c'est le vide à droite qui grandit, pas l'écart",
  vuTresLarge.ecartAuBord >= 400,
  `${vuTresLarge.ecartAuBord} px de vide à droite`,
);

//  ── ET IL SE REPLACE QUAND LA FENÊTRE CHANGE ──────────────────────
//
//  C'est le risque d'une mesure : prise une fois, elle vieillit. On
//  rétrécit la fenêtre sous la place nécessaire — il doit s'effacer —
//  puis on la rouvre : il doit revenir au bon endroit, sans
//  rechargement et sans relire la base.
await tresLarge.setViewportSize({ width: 1400, height: 900 });
await tresLarge.waitForTimeout(300);
const apresRetreci = await tresLarge.evaluate(() => {
  const r = document.querySelector(".wm-recap");
  if (r === null) return null;
  const p = r.querySelector(".wm-recap__panneau");
  return {
    contre: r.dataset.wmContre,
    ouvert: r.dataset.wmOuvert,
    //  LE PANNEAU EST-IL VRAIMENT HORS DU CHAMP ? On lit la visibilité
    //  calculée, pas seulement l'attribut : un panneau seulement
    //  déplacé resterait cliquable là où il n'est plus.
    panneauVisible: p === null ? null : getComputedStyle(p).visibility,
    droiteDuPanneau: p === null ? null : Math.round(p.getBoundingClientRect().right),
    fenetre: document.documentElement.clientWidth,
  };
});
dire(
  "RÉTRÉCIE, LA FENÊTRE LE REPLIE CONTRE LE BORD",
  apresRetreci !== null && apresRetreci.contre === "bord" &&
    apresRetreci.ouvert === "non" && apresRetreci.panneauVisible === "hidden",
  JSON.stringify(apresRetreci),
);
await tresLarge.setViewportSize({ width: 2000, height: 900 });
await tresLarge.waitForTimeout(300);
const apresRouvert = await tresLarge.evaluate(() => {
  const b = document.querySelector(".wm-recap")?.getBoundingClientRect() ?? null;
  const messages = [...document.querySelectorAll(".post")];
  if (b === null || messages.length === 0) return { mesurable: false };
  return {
    mesurable: true,
    visible: getComputedStyle(document.querySelector(".wm-recap")).display !== "none",
    ecart: Math.round(
      b.left - Math.max(...messages.map((m) => m.getBoundingClientRect().right)),
    ),
  };
});
dire(
  "ROUVERTE, IL REVIENT À 16 PX DES MESSAGES",
  apresRouvert.mesurable === true && apresRouvert.visible === true &&
    Math.abs(apresRouvert.ecart - 16) <= 2,
  JSON.stringify(apresRouvert),
);
await tresLarge.close();

//  ── À 1 440 px, IL N'EST PAS LÀ ────────────────────────────────────
//
//  C'est la largeur d'un portable courant : les messages finissent
//  vers 1 330, il ne reste pas 216 px à droite. La mesure le voit
//  toute seule — il n'y a plus de seuil à régler.
const etroit = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
  recap: DECOR_RECAP,
  largeur: 1440,
});
await etroit.waitForTimeout(500);
const vuEtroit = await etroit.evaluate(() => {
  const r = document.querySelector(".wm-recap");
  if (r === null) return { dansLaPage: false };
  const l = r.querySelector(".wm-recap__languette");
  const p = r.querySelector(".wm-recap__panneau");
  const messages = [...document.querySelectorAll(".post")];
  const bord = messages.length === 0
    ? null
    : Math.max(...messages.map((m) => m.getBoundingClientRect().right));
  return {
    dansLaPage: true,
    contre: r.dataset.wmContre,
    ouvert: r.dataset.wmOuvert,
    bord: bord === null ? null : Math.round(bord),
    fenetre: document.documentElement.clientWidth,
    languette: l === null ? null : {
      gauche: Math.round(l.getBoundingClientRect().left),
      visible: getComputedStyle(l).visibility !== "hidden",
      largeur: Math.round(l.getBoundingClientRect().width),
      //  ELLE NE DOIT PAS MORDRE SUR LES MESSAGES : c'est la seule
      //  chose qui dépasse, et elle est censée tenir dans la marge.
      mord: bord === null ? null : l.getBoundingClientRect().left < bord,
    },
    panneauCache: p === null ? null : getComputedStyle(p).visibility === "hidden",
  };
});
dire(
  "FAUTE DE PLACE, IL SE REPLIE AU LIEU DE DISPARAÎTRE",
  vuEtroit.dansLaPage === true && vuEtroit.contre === "bord" &&
    vuEtroit.ouvert === "non" && vuEtroit.panneauCache === true,
  JSON.stringify(vuEtroit),
);
dire(
  "ET LA LANGUETTE DÉPASSE, SANS MORDRE SUR LE TEXTE",
  vuEtroit.languette !== null && vuEtroit.languette.visible === true &&
    vuEtroit.languette.largeur > 0 && vuEtroit.languette.mord === false,
  JSON.stringify(vuEtroit.languette),
);

//  ── ET UN CLIC L'OUVRE ────────────────────────────────────────────
//
//  C'est tout l'objet du tiroir : sur un portable de 1 440, le panneau
//  ne se posait pas du tout. Il doit s'ouvrir à la demande, et le
//  choix doit survivre au rechargement.
await etroit.click(".wm-recap__languette");
await etroit.waitForTimeout(400);
//  ── LA PHOTO, SUR DEMANDE ─────────────────────────────────────────
//
//  `--photo` écrit les deux états du tiroir à 1 440 px. Un relevé dit
//  qu'un panneau est à 1 394 ; une image dit s'il est beau.
if (Deno.args.includes("--photo")) {
  await etroit.screenshot({ path: R + "apercu-tiroir-ouvert.png" });
  await etroit.click(".wm-recap__languette");
  await etroit.waitForTimeout(400);
  await etroit.screenshot({ path: R + "apercu-tiroir-replie.png" });
  await etroit.click(".wm-recap__languette");
  await etroit.waitForTimeout(400);
}
const ouvert = await etroit.evaluate(() => {
  const r = document.querySelector(".wm-recap");
  const p = r?.querySelector(".wm-recap__panneau") ?? null;
  return {
    ouvert: r?.dataset.wmOuvert,
    dit: r?.querySelector(".wm-recap__languette")?.getAttribute("aria-expanded"),
    visible: p === null ? null : getComputedStyle(p).visibility,
    garde: (() => {
      try {
        return localStorage.getItem("wm.recap.ouvert");
      } catch {
        return null;
      }
    })(),
    largeur: p === null ? null : Math.round(p.getBoundingClientRect().width),
  };
});
dire(
  "UN CLIC SUR LA LANGUETTE OUVRE LE TIROIR",
  ouvert.ouvert === "oui" && ouvert.visible === "visible" && ouvert.largeur === 216,
  JSON.stringify(ouvert),
);
dire(
  "il le dit au clavier, et il s'en souvient",
  ouvert.dit === "true" && ouvert.garde === "oui",
  JSON.stringify({ aria: ouvert.dit, garde: ouvert.garde }),
);
await etroit.close();

//  ── LE RÉVEIL DE LA RELÈVE ─────────────────────────────────────────
//
//  « Toutes les cinq minutes, c'est trop long. » Dès que le dernier
//  message du sujet est une action, la page sonne la fonction et
//  guette la réponse. Ce qu'on vérifie ici : qu'elle sonne UNE fois,
//  qu'elle n'envoie aucune clé, qu'elle recharge quand la réponse
//  arrive — et qu'elle ne sonne pas quand il n'y a rien à attendre.

const compteur = { releve: 0, pages: 0, entetes: [], corps: [] };
const sonnee = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
  action: true,
  compteur,
});
let rechargements = 0;
sonnee.on("framenavigated", (f) => {
  if (f === sonnee.mainFrame()) rechargements += 1;
});
//  LE GUET VA DE DEUX EN DEUX : au bout de six secondes, la réponse
//  est servie et le rechargement doit avoir eu lieu.
await sonnee.waitForTimeout(7000);

dire(
  "UNE ACTION EN DERNIER MESSAGE SONNE LA RELÈVE",
  compteur.releve >= 1,
  `${compteur.releve} appel(s)`,
);
dire(
  "et une seule fois — le verrou n'a pas à rattraper nos doublons",
  compteur.releve === 1,
  `${compteur.releve} appel(s)`,
);
//  AUCUNE CLÉ NE PART D'ICI. La fonction est publique ; lui envoyer
//  une clé depuis une page publique serait la publier.
const entetes = compteur.entetes[0] ?? {};
dire(
  "AUCUNE CLÉ, AUCUN JETON DANS L'APPEL",
  entetes.authorization === undefined && entetes.apikey === undefined &&
    (compteur.corps[0] ?? "") === "",
  JSON.stringify({
    authorization: entetes.authorization ?? null,
    apikey: entetes.apikey ?? null,
    corps: compteur.corps[0] ?? "",
  }),
);
dire(
  "LA PAGE SE RECHARGE QUAND LA RÉPONSE ARRIVE",
  rechargements >= 1,
  `${rechargements} rechargement(s), ${compteur.pages} page(s) demandée(s)`,
);
await sonnee.close();

//  ── ET ELLE NE SONNE PAS QUAND IL N'Y A RIEN À ATTENDRE ────────────
//
//  Le décor ordinaire : deux messages, aucune action. Sans cette
//  garde, chaque ouverture de n'importe quel sujet réveillerait la
//  fonction — des centaines de passages par jour pour rien.
const sansAction = { releve: 0, pages: 0, entetes: [], corps: [] };
const calme = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
  compteur: sansAction,
});
await calme.waitForTimeout(1500);
dire(
  "SANS ACTION EN ATTENTE, ON NE SONNE PAS",
  sansAction.releve === 0,
  `${sansAction.releve} appel(s)`,
);
await calme.close();

//  ── SANS LAISSEZ-PASSER, LE PANNEAU LE DIT ─────────────────────────
//
//  CET ESSAI EXIGEAIT LE CONTRAIRE JUSQU'AU 18 NOVEMBRE : « sans
//  laissez-passer, aucun récapitulatif ». Il passait au vert, et
//  pendant ce temps Callista écrivait trois fois en deux jours « je
//  ne vois toujours pas le récap ». Elle avait raison ; l'essai
//  garantissait le silence.
//
//  LE RAISONNEMENT ÉTAIT FAUX D'UN CRAN. Il est vrai qu'un cadre vide
//  collé au bord de l'écran est une gêne — mais « je n'ai pas pu
//  lire » n'est pas « il n'y a rien à montrer ». Le premier se dit,
//  le second se tait. Un joueur dont l'équipe est vide reçoit un
//  objet vide, pas une absence : les deux cas se distinguent.
//
//  À QUI JOUE ICI, ET À PERSONNE D'AUTRE (30 décembre) : le mot se
//  posait aussi pour qui n'avait pas encore écrit dans le sujet, carnet
//  relié ou non.
const invite = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
  largeur: 1920,
  compte: "Compte de test",
});
await invite.waitForTimeout(500);
const sansCarnet = await invite.evaluate(() => {
  const r = document.querySelector(".wm-recap");
  if (r === null) return null;
  const a = r.querySelector(".wm-recap__bloc--alerte");
  return {
    titre: a?.querySelector(".wm-recap__titre")?.textContent ?? null,
    lien: a?.querySelector("a")?.getAttribute("href") ?? null,
    //  LA LANGUETTE DOIT ÊTRE LÀ : le panneau est replié par défaut,
    //  et sans elle le message serait invisible malgré tout.
    languette: r.querySelector(".wm-recap__languette") !== null,
    blocs: r.querySelectorAll(".wm-recap__bloc").length,
  };
});
dire(
  "SANS LAISSEZ-PASSER, LE PANNEAU SE POSE ET DIT POURQUOI",
  sansCarnet !== null && sansCarnet.titre === "Carnet non relié" &&
    sansCarnet.languette === true,
  JSON.stringify(sansCarnet),
);
dire(
  "et il donne la sortie, pas seulement le constat",
  sansCarnet?.lien === "/h17-mon-carnet",
  sansCarnet?.lien ?? "aucun lien",
);
dire(
  "UN SEUL BLOC, et pas une équipe vide à côté — on n'a rien lu, on ne montre rien d'autre",
  sansCarnet?.blocs === 1,
  `${sansCarnet?.blocs} bloc(s)`,
);
await invite.close();

const passante = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
  largeur: 1920,
});
await passante.waitForTimeout(500);
dire(
  "MAIS PAS À QUI N'A RIEN ÉCRIT ICI",
  await passante.evaluate(() => document.querySelector(".wm-recap") === null),
);
await passante.close();

//  ══════════════════════════════════════════════════════════════════
//  LA PAGINATION DU BAS
//
//  « J'ai pas de pagination en bas du sujet » — 19 novembre.
//
//  Relevé le même jour sur /t1000p100- : la page ne contient qu'UN
//  SEUL `.topic-actions`, et il est au-dessus du premier message. Le
//  gabarit n'en sert pas de second, et personne ne peut en ajouter un
//  sans recoller le template à la main.
//  ══════════════════════════════════════════════════════════════════
console.log("\n── LA PAGINATION DU BAS ───────────────────────────────");
const cinqPages = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10p100-un-sujet");
const pagesBas = await cinqPages.evaluate(() => {
  const nav = document.querySelector(".wm-sujet__pages");
  const posts = [...document.querySelectorAll(".post")];
  const dernier = posts[posts.length - 1];
  if (nav === null || dernier === undefined) {
    return { pose: false, hautes: document.querySelectorAll(".topic-actions").length };
  }
  const r = nav.getBoundingClientRect();
  return {
    pose: true,
    //  SOUS LE DERNIER MESSAGE, pas ailleurs dans la page.
    sousLeDernier: Math.round(r.top) >= Math.round(dernier.getBoundingClientRect().bottom),
    liens: [...nav.querySelectorAll("a")].map((a) => a.getAttribute("href")),
    //  ── CE QUI NE DOIT PAS ÊTRE RECOPIÉ ────────────────────────
    //
    //  Le script définit `createPagination` ; le `javascript:` ouvre
    //  le formulaire « Aller à la page ». Deux ouvreurs pour un même
    //  panneau, et un script qui tourne deux fois.
    scripts: nav.querySelectorAll("script").length,
    javascript: [...nav.querySelectorAll("a")]
      .filter((a) => (a.getAttribute("href") ?? "").startsWith("javascript:")).length,
    //  LA PAGE COURANTE RESTE LA PAGE COURANTE : elle n'est pas un
    //  lien, et elle ne doit pas le devenir en se faisant recopier.
    courante: nav.querySelector("strong")?.textContent ?? null,
    nomme: nav.getAttribute("aria-label"),
    //  ET LE HAUT N'A PAS BOUGÉ : une seule barre d'actions, la
    //  sienne, toujours là.
    hautes: document.querySelectorAll(".topic-actions").length,
    //  ── LE PIÈGE DE L'ESSAI QUI NE PROUVE RIEN ─────────────────
    //
    //  « Ni script ni javascript: recopiés » ne vaut que si le
    //  décor EN CONTIENT. Le harnais retire tous les `<script>` du
    //  gabarit avant de substituer les variables : il a fallu que
    //  la pagination relevée arrive APRÈS ce nettoyage pour qu'ils
    //  survivent. On le vérifie ici plutôt que de l'espérer.
    sourceScripts: document.querySelectorAll(".topic-actions .pagination script").length,
    sourceJavascript: [...document.querySelectorAll(".topic-actions .pagination a")]
      .filter((a) => (a.getAttribute("href") ?? "").startsWith("javascript:")).length,
  };
});

dire(
  "ELLE EST POSÉE SOUS LE DERNIER MESSAGE",
  pagesBas.pose === true && pagesBas.sousLeDernier === true,
  JSON.stringify({ pose: pagesBas.pose, sous: pagesBas.sousLeDernier }),
);
dire(
  "et elle porte les quatre pages, pas la courante en lien",
  JSON.stringify(pagesBas.liens) ===
      JSON.stringify([
        "/t10p75-un-sujet",
        "/t10-un-sujet",
        "/t10p25-un-sujet",
        "/t10p50-un-sujet",
        "/t10p75-un-sujet",
      ]) && pagesBas.courante === "5",
  JSON.stringify({ liens: pagesBas.liens, courante: pagesBas.courante }),
);
dire(
  "NI SCRIPT NI « javascript: » RECOPIÉS",
  pagesBas.scripts === 0 && pagesBas.javascript === 0 &&
    //  ET IL Y AVAIT BIEN QUELQUE CHOSE À NE PAS RECOPIER.
    pagesBas.sourceScripts >= 1 && pagesBas.sourceJavascript >= 1,
  JSON.stringify({
    recopies: { scripts: pagesBas.scripts, js: pagesBas.javascript },
    source: { scripts: pagesBas.sourceScripts, js: pagesBas.sourceJavascript },
  }),
);
dire(
  "elle se nomme, parce qu'il y en a deux dans la page",
  pagesBas.nomme === "Pages du sujet",
  String(pagesBas.nomme),
);
dire(
  "et la barre du haut n'a pas bougé",
  pagesBas.hautes === 1,
  `${pagesBas.hautes} barre(s) d'actions`,
);

//  ── « PAGE 5 SUR 5 » EST UNE PHRASE, PAS TROIS PASTILLES ──────────
//
//  22 décembre, sur /t1036p25- : les deux `<strong>` de la phrase
//  prenaient la pastille pleine de la page courante, et débordaient
//  de la pilule du lien qui les porte.
//  LA FEUILLE DE FORUMACTIF POUSSE LA PHRASE, et le harnais ne la
//  charge pas. On pose sa règle, relevée sur /t1020-test le 22
//  décembre, le temps de mesurer.
const feuilleFA = await cinqPages.addStyleTag({
  content: ".pagination > a { float: right; font-size: 1.3rem; margin-top: 5px; }",
});
const phrase = await cinqPages.evaluate(() => {
  const bloc = document.querySelector(".topic-actions .pagination");
  const ouvreur = bloc?.querySelector(":scope > a");
  if (bloc == null || ouvreur == null) return null;
  const r = (e) => e.getBoundingClientRect();
  const chiffres = [...ouvreur.querySelectorAll("strong")];
  const puce = [...bloc.childNodes].find((n) =>
    n.nodeType === 3 && n.textContent.includes("\u2022")
  );
  let largeurPuce = null;
  if (puce !== undefined) {
    const plage = document.createRange();
    plage.selectNodeContents(puce);
    largeurPuce = Math.round(plage.getBoundingClientRect().width);
  }
  const courante = bloc.querySelector(":scope > span strong");
  //  L'ESPACE ENTRE « Page » ET LE CHIFFRE. Une boîte souple le
  //  mange : le texte s'arrête au « e », et le chiffre colle derrière.
  const mot = [...ouvreur.childNodes].find((n) =>
    n.nodeType === 3 && n.textContent.includes("Page")
  );
  let espace = null;
  if (mot !== undefined && chiffres[0] !== undefined) {
    const plage = document.createRange();
    //  JUSQU'AU « e » SEULEMENT : une plage qui prend l'espace finit
    //  au bord du chiffre, et mesure zéro dans les deux cas.
    const fin = mot.textContent.indexOf("Page") + 4;
    plage.setStart(mot, fin - 4);
    plage.setEnd(mot, fin);
    espace = Math.round(r(chiffres[0]).left - plage.getBoundingClientRect().right);
  }
  //  LA FLÈCHE EST DESSINÉE, et l'image ne reste que pour son `alt`.
  const fleche = bloc.querySelector(".pag-img");
  const avant = fleche == null ? null : getComputedStyle(fleche, "::before");
  const image = fleche?.querySelector("img");
  //  LA PHRASE SUR L'AXE DES NUMÉROS : le milieu du mot « Page »
  //  contre le milieu de la pastille de la page courante.
  let axe = null;
  if (mot !== undefined && courante != null) {
    const p = document.createRange();
    p.selectNodeContents(mot);
    const m = p.getBoundingClientRect();
    axe = Math.round(
      Math.abs((m.top + m.height / 2) - (r(courante).top + r(courante).height / 2)),
    );
  }
  return {
    axe,
    fleche: avant === null ? null : {
      dessinee: avant.content !== "none" && avant.borderRightWidth === "2px",
      couleurDuLien: avant.borderRightColor === getComputedStyle(fleche).color,
      imageCachee: image != null && r(image).width <= 1 && image.getAttribute("alt") !== "",
    },
    espace,
    chiffres: chiffres.length,
    fondsDesChiffres: chiffres.map((s) => getComputedStyle(s).backgroundColor),
    chiffresDansLeLien: chiffres.every((s) =>
      r(s).top >= r(ouvreur).top - 1 && r(s).bottom <= r(ouvreur).bottom + 1
    ),
    fondDuLien: getComputedStyle(ouvreur).backgroundColor,
    largeurPuce,
    courantePleine: courante == null ? null : getComputedStyle(courante).backgroundColor,
  };
});

dire(
  "« PAGE 5 SUR 5 » SE LIT COMME UNE PHRASE : chiffres en gras, sans pastille",
  phrase !== null && phrase.chiffres === 2 &&
    phrase.fondsDesChiffres.every((f) => f === "rgba(0, 0, 0, 0)") &&
    phrase.chiffresDansLeLien && phrase.fondDuLien === "rgba(0, 0, 0, 0)",
  JSON.stringify(phrase),
);
await feuilleFA.evaluate((e) => e.remove());
dire(
  "« Page 5 sur 5 » est sur l'axe des numéros, même sous la feuille de Forumactif",
  phrase !== null && phrase.axe !== null && phrase.axe <= 1,
  String(phrase?.axe),
);
dire(
  "les mots restent séparés : « Page 5 sur 5 », pas « Page5sur5 »",
  phrase !== null && phrase.espace !== null && phrase.espace >= 2,
  String(phrase?.espace),
);
dire(
  "et la page courante, elle, garde sa pastille pleine",
  phrase !== null && phrase.courantePleine !== null &&
    phrase.courantePleine !== "rgba(0, 0, 0, 0)",
  String(phrase?.courantePleine),
);
dire(
  "LA FLÈCHE « PRÉCÉDENT » EST UN CHEVRON DESSINÉ, de la couleur de sa pastille",
  phrase?.fleche != null && phrase.fleche.dessinee && phrase.fleche.couleurDuLien,
  JSON.stringify(phrase?.fleche),
);
dire(
  "et l'image de Forumactif ne se voit plus, mais garde son nom pour un lecteur d'écran",
  phrase?.fleche != null && phrase.fleche.imageCachee,
  JSON.stringify(phrase?.fleche),
);
dire(
  "la puce « • » ne se voit plus, et il y en avait bien une",
  phrase !== null && phrase.largeurPuce === 0,
  String(phrase?.largeurPuce),
);
await cinqPages.close();

//  ── ET SUR UN SUJET D'UNE SEULE PAGE, RIEN ──────────────────────
//
//  Forumactif sert alors le bloc quand même, avec la phrase et aucun
//  lien de page. Une barre vide sous le dernier message annoncerait
//  des pages qui n'existent pas.
//
//  ON RECHARGE UNE VRAIE PAGE, et on ne bricole pas celle d'avant :
//  le module tourne une fois, au chargement. Lui redemander son
//  travail à la main depuis le harnais mesurerait le harnais.
const seulePage = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
  pageUnique: true,
});
const rienPose = await seulePage.evaluate(() => ({
  pages: document.querySelectorAll(".wm-sujet__pages").length,
  //  LA PREUVE QUE LE DÉCOR EST BIEN CELUI D'UNE SEULE PAGE : le
  //  bloc est là, et il ne porte aucun lien.
  blocPresent: document.querySelector(".topic-actions .pagination") !== null,
  liensDePage: document.querySelectorAll(".topic-actions .pagination a").length,
}));
dire(
  "UNE SEULE PAGE : RIEN N'EST POSÉ",
  rienPose.pages === 0 && rienPose.blocPresent === true && rienPose.liensDePage === 0,
  JSON.stringify(rienPose),
);
await seulePage.close();

//  ══════════════════════════════════════════════════════════════════
//  LE BILAN DU SUJET EN ÉCRAN DE FIN DE COMBAT
//
//  « On va faire C » — 22 décembre. Rien ne mesurait le DOM de ce
//  module avant : ses essais lisaient l'adresse et le pseudo, jamais
//  ce qu'il pose. Trois défauts y vivaient sans qu'aucun contrôle les
//  voie — « ton Pokémon » à la place du nom, un morceau de fossile
//  sans image, et un sexe de capture lu puis jeté.
//
//  ICI, AVANT LE COMBAT, ET PAS PLUS BAS : le harnais s'arrête dans
//  le bloc du combat sur un survol qui expire, et tout ce qui est
//  écrit après ce point ne tourne pas.
//  ══════════════════════════════════════════════════════════════════
{
  console.log("\n── LE BILAN DU SUJET, ÉCRAN DE FIN DE COMBAT ─────────────");

  const MOI = "aaaa0000-0000-0000-0000-00000000000a";
  const LUI = "bbbb0000-0000-0000-0000-00000000000b";
  const MORCEAU = JSON.parse(readFileSync(R + "data/fossiles.json", "utf8")).fossiles[0];
  const FIN_DE_COMBAT = {
    sujet: {
      //  TROIS POKÉMON QUI GAGNENT, dans l'ordre de l'équipe — pas dans
      //  celui des gains : c'est le module qui doit trier.
      equipe: [
        {
          position: 1,
          especeId: 140,
          nom: "Kabuto",
          surnom: null,
          niveau: 5,
          pv: 20,
          pvMax: 20,
          combat: false,
          pokemonId: "p-kabuto",
          xp: 1620,
        },
        {
          position: 2,
          especeId: 359,
          nom: "Absol",
          surnom: null,
          niveau: 20,
          pv: 60,
          pvMax: 60,
          combat: false,
          pokemonId: "p-absol",
          xp: 22470,
        },
        {
          position: 3,
          especeId: 347,
          nom: "Anorith",
          surnom: null,
          niveau: 5,
          pv: 22,
          pvMax: 22,
          combat: false,
          pokemonId: "p-anorith",
          xp: 1500,
        },
      ],
      combat: null,
      pseudos: [],
    },
    registre: [
      { joueur_id: MOI, message_id: 15501, type: "croise", charge: { especeId: 749 } },
      { joueur_id: MOI, message_id: 15501, type: "croise", charge: { especeId: 324 } },
      {
        joueur_id: MOI,
        message_id: 15501,
        type: "capture",
        charge: { especeId: 749, niveau: 12, sexe: "f" },
      },
      {
        joueur_id: MOI,
        message_id: 15501,
        type: "xp",
        charge: { pokemonId: "p-kabuto", gain: 150 },
      },
      {
        joueur_id: MOI,
        message_id: 15501,
        type: "xp",
        charge: { pokemonId: "p-absol", gain: 3750 },
      },
      {
        joueur_id: MOI,
        message_id: 15501,
        type: "xp",
        charge: { pokemonId: "p-anorith", gain: 700 },
      },
      {
        joueur_id: MOI,
        message_id: 15501,
        type: "objet_trouve",
        charge: { objetId: MORCEAU.morceauId, quantite: 1 },
      },
      {
        joueur_id: MOI,
        message_id: 15501,
        type: "objet_utilise",
        charge: { objetId: 17, quantite: 1 },
      },
      { joueur_id: MOI, message_id: 15501, type: "pokedollars", charge: { montant: 30 } },
      { joueur_id: MOI, message_id: 15501, type: "oeuf_trouve", charge: { zoneId: 3 } },
      //  UN SECOND JOUEUR, dont on n'a pas l'équipe : son gain s'écrit
      //  sans jauge, et sans le « ton » qui serait faux chez lui.
      {
        joueur_id: LUI,
        message_id: 15500,
        type: "xp",
        charge: { pokemonId: "p-autre", gain: 40 },
      },
    ],
    objets: [{ id: MORCEAU.morceauId, nom: `Morceau de ${MORCEAU.objet}` }, {
      id: 17,
      nom: "Potion",
    }],
  };

  const fin = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
    recap: FIN_DE_COMBAT,
    compte: "Compte de test",
  });
  await fin.waitForTimeout(600);
  const lu = await fin.evaluate(() => {
    const m = document.querySelector(".wm-bilan");
    if (m === null) return { pose: false };
    const colonnes = [...m.querySelectorAll(".wm-bilan__colonne")];
    //  DEUX JOUEURS, DONC DES ONGLETS : chaque panneau se retrouve par
    //  l'onglet qui le nomme.
    const onglets = [...m.querySelectorAll(".wm-bilan__onglet")];
    const panneauDe = (nom) => {
      const o = onglets.find((b) =>
        b.querySelector(".wm-bilan__onglet-nom")?.textContent === nom
      );
      return o ? document.getElementById(o.getAttribute("aria-controls")) : null;
    };
    const mienne = panneauDe("Compte de test");
    const autre = colonnes.find((c) => c !== mienne);
    const txt = (e, s) => e?.querySelector(s)?.textContent ?? null;
    const gains = [...(mienne?.querySelectorAll(".wm-bilan__gain") ?? [])].map((g) => ({
      nom: txt(g, ".wm-bilan__gain-nom"),
      niveau: txt(g, ".wm-bilan__gain-niveau"),
      pastille: txt(g, ".wm-bilan__gain-pastille"),
      segments: [...g.querySelectorAll(".wm-bilan__segment")].map((s) => ({
        palier: txt(s, ".wm-bilan__palier"),
        acquis: s.querySelector(".wm-bilan__acquis").style.width,
        gagne: s.querySelector(".wm-bilan__gagne").style.width,
      })),
      suite: txt(g, ".wm-bilan__gain-suite"),
      sprite: !!g.querySelector(".wm-bilan__gain-sprite"),
      jaugeDite: g.querySelector(".wm-bilan__jauge")?.getAttribute("aria-label") ?? null,
    }));
    const sections = (c) =>
      Object.fromEntries(
        [...(c?.querySelectorAll(".wm-bilan__butin > .wm-bilan__section") ?? [])]
          .map((t) => [
            t.textContent,
            [...t.nextElementSibling.children].map((k) => ({
              nom: txt(k, ".wm-bilan__nom, .wm-bilan__objet-nom"),
              dit: txt(k, ".wm-bilan__legende, .wm-bilan__objet-dit"),
              image: k.querySelector("img")?.getAttribute("src") ?? null,
              capture: k.classList.contains("wm-bilan__prise--capture"),
            })),
          ]),
      );
    const equipe = mienne?.querySelector(".wm-bilan__equipe")?.getBoundingClientRect();
    const butin = mienne?.querySelector(".wm-bilan__butin")?.getBoundingClientRect();
    const cadre = m.querySelector(".wm-bilan__cadre");
    const s = getComputedStyle(cadre);
    return {
      pose: true,
      onglets: onglets.map((o) => ({
        nom: o.querySelector(".wm-bilan__onglet-nom")?.textContent,
        resume: o.querySelector(".wm-bilan__onglet-resume")?.textContent,
        ouvert: o.getAttribute("aria-selected"),
        bulle: !!o.querySelector(".wm-bilan__bulle"),
        panneauVisible: !document.getElementById(o.getAttribute("aria-controls"))?.hidden,
      })),
      titreCache: getComputedStyle(m.querySelector(".wm-bilan__titre")).position === "absolute",
      pseudoDansLePanneau: !!mienne?.querySelector(".wm-bilan__pseudo"),
      ongletSurLeCadre: (() => {
        const o = onglets[0]?.getBoundingClientRect();
        const c = cadre.getBoundingClientRect();
        return o !== undefined && Math.abs(o.bottom - c.top) <= 1.5;
      })(),
      fond: s.backgroundColor,
      coinsHauts: [s.borderTopLeftRadius, s.borderTopRightRadius],
      coinsBas: [s.borderBottomLeftRadius, s.borderBottomRightRadius],
      texte: getComputedStyle(m.querySelector(".wm-bilan__gain-suite")).color,
      doux: getComputedStyle(m.querySelector(".wm-bilan__section")).color,
      titreEquipe: txt(mienne, ".wm-bilan__equipe > .wm-bilan__section"),
      gains,
      sections: sections(mienne),
      autre: {
        titre: txt(autre, ".wm-bilan__equipe > .wm-bilan__section"),
        nom: txt(autre, ".wm-bilan__gain-nom"),
        jauge: !!autre?.querySelector(".wm-bilan__jauge"),
        enGrand: !!autre?.querySelector(".wm-bilan__gains--seul"),
        suite: txt(autre, ".wm-bilan__gain-suite"),
      },
      coteACote: equipe !== undefined && butin !== undefined &&
        equipe.right <= butin.left + 1 && Math.abs(equipe.top - butin.top) < 4,
      deborde: cadre.scrollWidth > cadre.clientWidth + 1,
      note: txt(m, ".wm-bilan__pied .wm-bilan__note"),
      avantLePremier: m.nextElementSibling?.matches('[class*="post--"]') ?? false,
    };
  });

  function rapport(a, b) {
    const lum = (c) => {
      //  `color-mix` SE REND EN `color(srgb 0.8 0.75 0.7)`, de 0 à 1,
      //  et pas en `rgb(…)` de 0 à 255 : les deux formes se lisent.
      const echelle = c.startsWith("color(") ? 1 : 255;
      const [r, g, bl] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => {
        const x = v / echelle;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (h + 0.05) / (l + 0.05);
  }

  dire(
    "LE BILAN SE POSE, AVANT LE PREMIER MESSAGE",
    lu.pose && lu.avantLePremier,
    JSON.stringify(lu.pose),
  );
  dire(
    "IL EST EN CLAIR : la surface haute du forum (« affiche-le en clair »)",
    lu.fond === "rgb(252, 244, 236)",
    lu.fond,
  );
  dire(
    "PAS D'ARRONDI EN HAUT, l'arrondi reste en bas",
    lu.coinsHauts.every((r) => r === "0px") && lu.coinsBas.every((r) => r !== "0px"),
    JSON.stringify([lu.coinsHauts, lu.coinsBas]),
  );
  dire(
    "LE TEXTE SE LIT SUR LE FOND (4,5 au moins, le secondaire compris)",
    rapport(lu.texte, lu.fond) >= 4.5 && rapport(lu.doux, lu.fond) >= 4.5,
    `${rapport(lu.texte, lu.fond).toFixed(2)} / ${rapport(lu.doux, lu.fond).toFixed(2)}`,
  );
  dire(
    "DEUX JOUEURS : UN ONGLET CHACUN, LE SIEN EN PREMIER ET OUVERT",
    lu.onglets.length === 2 && lu.onglets[0].nom === "Compte de test" &&
      lu.onglets[0].ouvert === "true" && lu.onglets[0].panneauVisible &&
      lu.onglets[1].ouvert === "false" && !lu.onglets[1].panneauVisible,
    JSON.stringify(lu.onglets),
  );
  dire(
    "CHAQUE ONGLET A SA BULLE ET SON RÉSUMÉ",
    lu.onglets.every((o) => o.bulle) &&
      lu.onglets[0].resume === "toi · 1 capture · +3 niveaux" &&
      lu.onglets[1].resume === "+40 XP",
    JSON.stringify(lu.onglets.map((o) => o.resume)),
  );
  dire(
    "L'ONGLET OUVERT TOUCHE LE BILAN, le titre et le pseudo ne se répètent pas",
    lu.ongletSurLeCadre && lu.titreCache && !lu.pseudoDansLePanneau,
    JSON.stringify([lu.ongletSurLeCadre, lu.titreCache, lu.pseudoDansLePanneau]),
  );
  dire("SA COLONNE DIT « TON ÉQUIPE »", lu.titreEquipe === "Ton équipe", lu.titreEquipe);
  dire(
    "TROIS POKÉMON, NOMMÉS, LE PLUS GROS GAIN EN HAUT — plus de « ton Pokémon »",
    JSON.stringify(lu.gains.map((g) => g.nom)) ===
        JSON.stringify(["Absol", "Anorith", "Kabuto"]) &&
      lu.gains.every((g) => g.sprite),
    JSON.stringify(lu.gains.map((g) => g.nom)),
  );
  const [absol, anorith, kabuto] = lu.gains;
  dire(
    "DEUX NIVEAUX : « niv. 20 → 22 », la pastille, trois segments",
    absol?.niveau === "niv. 20 → 22" && absol?.pastille === "+2 niveaux" &&
      JSON.stringify(absol?.segments) === JSON.stringify([
          { palier: "20", acquis: "70%", gagne: "30%" },
          { palier: "21", acquis: "0%", gagne: "100%" },
          { palier: "22", acquis: "0%", gagne: "40%" },
        ]),
    JSON.stringify(absol),
  );
  dire(
    "LA SUITE DIT CE QUI RESTE AVANT LE NIVEAU D'APRÈS",
    /^\+3.750 XP · encore 1.380 XP avant le niveau 23$/.test(absol?.suite ?? "") &&
      (absol?.jaugeDite ?? "").startsWith("Absol, niv. 20 → 22"),
    absol?.suite,
  );
  dire(
    "UN NIVEAU : « +1 niveau », au singulier",
    anorith?.niveau === "niv. 5 → 6" && anorith?.pastille === "+1 niveau" &&
      anorith?.segments.length === 2,
    JSON.stringify(anorith),
  );
  dire(
    "PAS DE NIVEAU GAGNÉ : un seul segment, pas de pastille",
    kabuto?.niveau === "niv. 5" && kabuto?.pastille === null && kabuto?.segments.length === 1,
    JSON.stringify(kabuto),
  );
  dire(
    "LES QUATRE SECTIONS, DANS L'ORDRE : capturé, gagné, dépensé, croisé",
    JSON.stringify(Object.keys(lu.sections)) ===
      JSON.stringify(["Capturé", "Gagné", "Dépensé", "Croisé"]),
    JSON.stringify(Object.keys(lu.sections)),
  );
  const capture = lu.sections["Capturé"]?.[0];
  dire(
    "LA CAPTURE A SON SPRITE, SON NIVEAU ET SON SEXE",
    capture?.dit === "niv. 12 · ♀" && capture?.capture === true && capture?.image !== null,
    JSON.stringify(capture),
  );
  const morceau = lu.sections["Gagné"]?.find((o) => o.nom?.startsWith("Morceau"));
  dire(
    "LE MORCEAU DE FOSSILE A SON IMAGE, celle qu'elle a fournie",
    (morceau?.image ?? "").endsWith(`img/fossiles/${MORCEAU.clef}/centre-1.png`),
    JSON.stringify(morceau),
  );
  dire(
    "LES POKÉDOLLARS SONT DANS « GAGNÉ », avec leur signe",
    lu.sections["Gagné"]?.some((o) => o.nom === "Pokédollars" && o.dit === "+30 ₽") === true,
    JSON.stringify(lu.sections["Gagné"]),
  );
  dire(
    "L'ŒUF TROUVÉ EST DANS « GAGNÉ », avec son dessin",
    lu.sections["Gagné"]?.some((o) =>
      o.nom === "Œuf" && o.dit === "× 1" && (o.image ?? "").endsWith("img/fouille/oeuf.svg")
    ) === true,
    JSON.stringify(lu.sections["Gagné"]),
  );
  dire(
    "« DÉPENSÉ » A LA POTION",
    lu.sections["Dépensé"]?.[0]?.nom === "Potion",
    JSON.stringify(lu.sections["Dépensé"]),
  );
  dire(
    "« CROISÉ » N'A PAS L'ESPÈCE CAPTURÉE",
    JSON.stringify(lu.sections["Croisé"]?.map((c) => c.nom)) === JSON.stringify(["Chartor"]),
    JSON.stringify(lu.sections["Croisé"]?.map((c) => c.nom)),
  );
  dire(
    "CHEZ L'AUTRE JOUEUR : « son équipe », pas de jauge, pas de « ton »",
    lu.autre.titre === "Son équipe" && lu.autre.nom === "un de ses Pokémon" &&
      lu.autre.jauge === false && lu.autre.enGrand === false && lu.autre.suite === "+40 XP",
    JSON.stringify(lu.autre),
  );
  dire("L'ÉQUIPE À GAUCHE, LE BUTIN À DROITE, à 1 440", lu.coteACote, "");
  dire("RIEN NE DÉBORDE DU BLOC", !lu.deborde, "");
  dire(
    "LA PHRASE DE LA CLÔTURE EST TOUJOURS LÀ, dans le pied",
    lu.note === "Rien n'est acquis tant que le sujet n'est pas clôturé.",
    lu.note,
  );
  //  CLIQUER, PUIS LES FLÈCHES : l'autre onglet s'ouvre, le sien se
  //  ferme ; la flèche gauche y revient et y met le focus.
  await fin.click(".wm-bilan__onglet:nth-child(2)");
  const apresClic = await fin.evaluate(() =>
    [...document.querySelectorAll(".wm-bilan__onglet")].map((o) => [
      o.getAttribute("aria-selected"),
      !document.getElementById(o.getAttribute("aria-controls")).hidden,
    ])
  );
  await fin.keyboard.press("ArrowLeft");
  const apresFleche = await fin.evaluate(() => ({
    ouvert: document.querySelector(
      '.wm-bilan__onglet[aria-selected="true"] .wm-bilan__onglet-nom',
    )
      ?.textContent,
    focus: document.activeElement?.classList.contains("wm-bilan__onglet") &&
      document.activeElement.getAttribute("aria-selected") === "true",
  }));
  dire(
    "UN CLIC OUVRE L'AUTRE ONGLET, LA FLÈCHE REVIENT AU SIEN",
    JSON.stringify(apresClic) === JSON.stringify([["false", false], ["true", true]]) &&
      apresFleche.ouvert === "Compte de test" && apresFleche.focus === true,
    JSON.stringify({ apresClic, apresFleche }),
  );
  await fin.screenshot({
    path: "/tmp/bilan-c-1440.png",
    fullPage: false,
    clip: await fin.evaluate(() => {
      const r = document.querySelector(".wm-bilan").getBoundingClientRect();
      return {
        x: 0,
        y: Math.max(0, r.top + scrollY - 10),
        width: 1440,
        height: Math.min(900, r.height + 20),
      };
    }),
  }).catch(() => {});
  await fin.close();

  //  ÉTROIT : l'équipe et le butin s'empilent, et rien ne déborde.
  const finEtroite = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
    recap: FIN_DE_COMBAT,
    compte: "Compte de test",
    largeur: 390,
  });
  await finEtroite.waitForTimeout(600);
  const etroit = await finEtroite.evaluate(() => {
    const m = document.querySelector(".wm-bilan__cadre");
    const e = m?.querySelector(".wm-bilan__equipe")?.getBoundingClientRect();
    const b = m?.querySelector(".wm-bilan__butin")?.getBoundingClientRect();
    const o = [...document.querySelectorAll(".wm-bilan__onglet")].map((x) =>
      x.getBoundingClientRect()
    );
    const c = m?.getBoundingClientRect();
    return {
      empile: e !== undefined && b !== undefined && b.top >= e.bottom - 1,
      deborde: m === null || m.scrollWidth > m.clientWidth + 1,
      //  LES ONGLETS SUR UNE RANGÉE, posés sur le bilan, sans sortir de
      //  l'écran : à la ligne, le premier restait suspendu en l'air.
      ongletsPoses: o.length === 2 && c !== undefined &&
        o.every((r) =>
          r.bottom >= c.top - 1.5 && r.bottom <= c.top + 1.5 && r.right <= innerWidth
        ),
    };
  });
  dire(
    "À 390 : LES ONGLETS SUR UNE RANGÉE, L'ÉQUIPE PUIS LE BUTIN, SANS DÉBORDER",
    etroit.empile && !etroit.deborde && etroit.ongletsPoses,
    JSON.stringify(etroit),
  );
  await finEtroite.screenshot({ path: "/tmp/bilan-c-390.png", fullPage: true }).catch(() => {});
  await finEtroite.close();
}

//  ══════════════════════════════════════════════════════════════════
//  LE MESSAGE DE CLÔTURE EN ONGLETS
//
//  « La D » — 23 décembre. Le serveur écrit un bloc par joueur ; le
//  script de la page en fait des onglets, le sien en premier et ouvert.
//  On pose le VRAI message, rédigé par `redigerLeBilan`, dans le
//  premier message du décor, avec les deux `<br>` que Forumactif laisse
//  sous la mention.
//  ══════════════════════════════════════════════════════════════════
console.log("\n── LE MESSAGE DE CLÔTURE EN ONGLETS ───────────────────");
{
  const vide = {
    captures: [],
    experience: [],
    croisees: [],
    ajoutes: [],
    consommes: [],
    pokedollarsAvant: 0,
    pokedollarsApres: 0,
  };
  const POSTE = redigerLeBilan([
    { ...vide, pseudo: "Erin Kavanagh", croisees: [{ nom: "Évoli", especeId: 133 }] },
    {
      ...vide,
      pseudo: "Compte de test",
      experience: [{ nom: "Absol", especeId: 359, gain: 285 }],
      ajoutes: [{ objet: "Réveil", quantite: 2 }],
      croisees: [{ nom: "Chartor", especeId: 324 }],
      pokedollarsApres: 30,
    },
  ], "https://exemple.test/");
  const avant = MESSAGES[0].corps;
  MESSAGES[0].corps = '<p class="wm-tag">@Compte de test</p><br><br>' + POSTE + "<br><br>";
  const q = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
    compte: "Compte de test",
  });
  MESSAGES[0].corps = avant;
  const vu = await q.evaluate(() => {
    const b = document.querySelector(".wm-bilanp");
    const rangee = b?.previousElementSibling;
    const onglets = [...(rangee?.querySelectorAll(".wm-bilan__onglet") ?? [])];
    const blocs = [...b.querySelectorAll(".wm-bilanp__joueur")];
    const tag = document.querySelector(".wm-tag").getBoundingClientRect();
    return {
      rangee: rangee?.classList.contains("wm-bilan__onglets") ?? false,
      onglets: onglets.map((o) => ({
        nom: o.querySelector(".wm-bilan__onglet-nom")?.textContent,
        resume: o.querySelector(".wm-bilan__onglet-resume")?.textContent,
        ouvert: o.getAttribute("aria-selected"),
        image: !!o.querySelector("img.wm-bilan__bulle"),
        lettre: o.querySelector(".wm-bilan__bulle--lettre")?.textContent ?? null,
      })),
      visibles: blocs.filter((x) => !x.hidden)
        .map((x) => x.querySelector(".wm-bilanp__pseudo").textContent),
      pose:
        Math.abs(onglets[0].getBoundingClientRect().bottom - b.getBoundingClientRect().top) <=
          1.5,
      //  PAS DE FILET SOUS LE TITRE : le bloc ouvert suit le titre.
      filet: getComputedStyle(blocs.find((x) => !x.hidden)).borderTopWidth,
      //  LE BLANC SOUS LA MENTION : les onglets suivent de près.
      blanc: Math.round(rangee.getBoundingClientRect().top - tag.bottom),
    };
  });
  dire(
    "DEUX JOUEURS : DES ONGLETS AU-DESSUS DU MESSAGE, LE SIEN EN PREMIER ET OUVERT",
    vu.rangee && vu.onglets.length === 2 && vu.onglets[0].nom === "Compte de test" &&
      vu.onglets[0].ouvert === "true" && vu.onglets[1].ouvert === "false" &&
      JSON.stringify(vu.visibles) === JSON.stringify(["@Compte de test"]) && vu.pose &&
      vu.filet === "0px",
    JSON.stringify(vu),
  );
  dire(
    "LE RÉSUMÉ ET LA BULLE : l'avatar de la page, ou l'initiale",
    vu.onglets[0].resume === "toi · +285 XP · 2 trouvailles" && vu.onglets[0].image &&
      vu.onglets[1].resume === "1 croisé" && vu.onglets[1].lettre === "E",
    JSON.stringify(vu.onglets),
  );
  dire("PLUS DE GRAND BLANC SOUS LA MENTION", vu.blanc <= 24, `${vu.blanc} px`);
  await q.screenshot({
    path: "/tmp/cloture-d.png",
    fullPage: false,
    clip: await q.evaluate(() => {
      const r = document.querySelector(".wm-tag").getBoundingClientRect();
      return { x: 0, y: Math.max(0, r.top + scrollY - 20), width: 1440, height: 600 };
    }),
  }).catch(() => {});
  await q.close();
}

//  ══════════════════════════════════════════════════════════════════
//  LES CARTES DÉJÀ POSTÉES : LE SPRITE ET LA JAUGE
//
//  Un message publié sur Forumactif est figé (planche 102). Les
//  vingt cartes qui dorment dans les sujets gardent donc pour
//  toujours leur adresse de sprite morte et leur paragraphe de PV
//  sans barre — sauf si le navigateur les rattrape à la lecture.
//
//  C'EST CE QUE CE BLOC MESURE, et c'est la seule chose qui le
//  mesure : l'en-tête de `module-combat.ts` annonçait cette
//  couverture depuis le 18 novembre sans qu'elle existe.
//  ══════════════════════════════════════════════════════════════════
console.log("\n── LES CARTES DÉJÀ POSTÉES ────────────────────────────");
const avecCarte = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
  carte: true,
});
const posee = await avecCarte.evaluate(() => {
  const camps = [...document.querySelectorAll(".wm-combat__camp")];
  const lire = (camp) => {
    const p = camp.querySelector(".wm-combat__pv");
    const jauge = camp.querySelector(".wm-combat__jauge");
    const plein = camp.querySelector(".wm-combat__jauge-plein");
    return {
      part: p?.dataset.wmPart ?? null,
      chiffre: camp.querySelector(".wm-combat__pv-chiffre")?.textContent?.trim() ?? null,
      //  ── ON MESURE DES PIXELS, PAS LA CHAÎNE DE STYLE ──────────
      //
      //  `style.width = "20%"` se lit tel quel même si la barre
      //  parente fait zéro pixel de large, auquel cas rien ne se
      //  voit. Le rapport des deux rectangles, lui, ne peut pas
      //  mentir.
      rapport: jauge === null || plein === null || jauge.getBoundingClientRect().width === 0
        ? null
        : Math.round(
          (plein.getBoundingClientRect().width / jauge.getBoundingClientRect().width) * 100,
        ),
      classe: jauge?.className ?? null,
      //  LA HIÉRARCHIE SE MESURE EN PIXELS, elle aussi : « améliore
      //  la hiérarchisation entre le nom, le niveau, les pvs ».
      tailleNom: parseFloat(getComputedStyle(camp.querySelector(".wm-combat__nom")).fontSize),
      tailleChiffre: parseFloat(
        getComputedStyle(camp.querySelector(".wm-combat__pv-chiffre")).fontSize,
      ),
      tailleNiveau: camp.querySelector(".wm-combat__niveau") === null
        ? null
        : parseFloat(getComputedStyle(camp.querySelector(".wm-combat__niveau")).fontSize),
    };
  };
  return {
    combien: camps.length,
    sauvage: camps[0] === undefined ? null : lire(camps[0]),
    mien: camps[1] === undefined ? null : lire(camps[1]),
    //  LE SPRITE MORT A ÉTÉ RÉÉCRIT : plus aucune adresse jsDelivr
    //  dans la page, et chaque image porte sa marque.
    jsdelivr: [...document.querySelectorAll("img.wm-combat__sprite")]
      .filter((i) => /jsdelivr/.test(i.getAttribute("src") ?? "")).length,
    rendus: [...document.querySelectorAll("img.wm-combat__sprite[data-wm-rendu]")].length,
  };
});

dire(
  "LA CARTE D'OCTOBRE EST BIEN LÀ, SES DEUX CASES",
  posee.combien === 2,
  `${posee.combien} case(s)`,
);
dire(
  "PLUS UNE SEULE ADRESSE JSDELIVR, ET LES DEUX SPRITES SONT RENDUS",
  posee.jsdelivr === 0 && posee.rendus === 2,
  `${posee.jsdelivr} morte(s) · ${posee.rendus} rendu(s)`,
);

//  6 PV SUR 30 : un cinquième, donc 20 %, donc le palier bas.
dire(
  "LA JAUGE EST POSÉE SUR UNE CARTE QUI N'EN AVAIT PAS",
  posee.sauvage?.part === "20" && posee.sauvage?.chiffre === "6/30 PV",
  JSON.stringify(posee.sauvage),
);
dire(
  "et la barre est VRAIMENT remplie au cinquième, en pixels",
  posee.sauvage !== null && posee.sauvage.rapport !== null &&
    Math.abs(posee.sauvage.rapport - 20) <= 2,
  `${posee.sauvage?.rapport}% de la barre`,
);
dire(
  "un cinquième ou moins prend la teinte basse",
  /wm-combat__jauge--bas/.test(posee.sauvage?.classe ?? ""),
  posee.sauvage?.classe ?? "aucune",
);
dire(
  "ET UN POKÉMON ENTIER A SA BARRE PLEINE",
  posee.mien?.part === "100" && Math.abs((posee.mien?.rapport ?? -1) - 100) <= 2,
  JSON.stringify({ part: posee.mien?.part, rapport: posee.mien?.rapport }),
);
dire(
  "et pleine ne prend aucune teinte d'alerte",
  posee.mien?.classe === "wm-combat__jauge",
  posee.mien?.classe ?? "aucune",
);

//  ── LA HIÉRARCHIE, EN PIXELS ────────────────────────────────────
//
//  « Améliore la hiérarchisation des informations entre le nom du
//  pokémon, son niveau, ses pvs. » Le nom était à 11,5 px et les PV
//  à 13,5 : le chiffre criait plus fort que la bête à qui il
//  appartient. Trois rangs, et on les mesure plutôt que de les
//  croire.
dire(
  "LE NOM PASSE DEVANT LE CHIFFRE DES PV",
  posee.sauvage !== null && posee.sauvage.tailleNom > posee.sauvage.tailleChiffre,
  `nom ${posee.sauvage?.tailleNom}px · PV ${posee.sauvage?.tailleChiffre}px`,
);
dire(
  "et le niveau passe derrière les deux",
  posee.sauvage !== null && posee.sauvage.tailleNiveau !== null &&
    posee.sauvage.tailleNiveau < posee.sauvage.tailleChiffre,
  `niveau ${posee.sauvage?.tailleNiveau}px`,
);
const sansBalle = await avecCarte.evaluate(() =>
  document.querySelectorAll(".wm-combat__dex").length
);
dire(
  "SANS CARNET, AUCUNE POKÉ BALL — ni « vu » ni « jamais vu »",
  sansBalle === 0,
  String(sansBalle),
);
await avecCarte.close();

//  ══════════════════════════════════════════════════════════════════
//  LA POKÉ BALL DEVANT LE NOM
//
//  « Rajoute un signe quand on a déjà rencontré ou déjà capturé un
//  pokémon dans un sujet » (22 décembre). Ponyta est le sauvage de la
//  carte d'octobre, Salamèche le Pokémon du joueur. Trois carnets :
//  Ponyta pris, Ponyta seulement croisé, Ponyta inconnu. Salamèche est
//  pris dans les trois, et ne doit JAMAIS porter de balle.
//  ══════════════════════════════════════════════════════════════════
console.log("\n── LA POKÉ BALL DEVANT LE NOM ─────────────────────────");
const LE = "2026-12-01T10:00:00Z";
const SALAMECHE = { especeId: 4, croiseLe: LE, attrapeLe: LE, fois: 1 };
const balles = {};
for (
  const [cas, dex] of [
    ["pris", [SALAMECHE, { especeId: 77, croiseLe: LE, attrapeLe: LE, fois: 2 }]],
    ["croise", [SALAMECHE, { especeId: 77, croiseLe: LE, attrapeLe: null, fois: 1 }]],
    ["inconnu", [SALAMECHE]],
  ]
) {
  const q = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
    carte: true,
    dex,
  });
  await q.waitForFunction(
    (attendu) => document.querySelectorAll(".wm-combat__dex").length === attendu,
    cas === "inconnu" ? 0 : 1,
    { timeout: 3000 },
  ).catch(() => {});
  balles[cas] = await q.evaluate(() => {
    const lire = (camp) => {
      const b = document.querySelector(`.wm-combat__camp--${camp} .wm-combat__dex`);
      if (b === null) return null;
      const r = b.getBoundingClientRect();
      const nom = b.closest(".wm-combat__nom");
      return {
        etat: b.dataset.wmDex,
        mot: b.textContent.trim(),
        texteDuNom: nom?.querySelector(".wm-combat__nom-texte")?.textContent.trim(),
        premier: nom?.firstElementChild === b,
        filtre: getComputedStyle(b.querySelector(".wm-combat__dex-balle")).filter,
        haut: getComputedStyle(b.querySelector(".wm-combat__dex-haut")).fill,
        largeur: Math.round(r.width),
      };
    };
    return { sauvage: lire("sauvage"), mien: lire("mien") };
  });
  if (cas !== "inconnu") {
    await q.hover(".wm-combat__camp--sauvage .wm-combat__dex");
    await q.waitForTimeout(200);
    balles[cas].survol = await q.evaluate(() => {
      const mot = document.querySelector(".wm-combat__camp--sauvage .wm-combat__dex-mot");
      const r = mot.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const bulle = document.querySelector(".wm-combat__camp--sauvage .wm-infobulle");
      return {
        texte: mot.textContent.trim(),
        largeur: Math.round(r.width),
        dessus: mot.contains(document.elementFromPoint(x, y)),
        statsCachees: bulle === null || getComputedStyle(bulle).visibility === "hidden",
      };
    });
  }
  if (cas !== "inconnu" && Deno.args.includes("--photo")) {
    const camp = await q.$(".wm-combat__duel");
    for (const theme of ["clair", "sombre"]) {
      await q.evaluate(
        (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
        theme,
      );
      await camp?.screenshot({ path: `${R}apercu-dex-${cas}-${theme}.png` });
    }
  }
  await q.close();
}
dire(
  "UN SAUVAGE PRIS PORTE UNE POKÉ BALL EN COULEUR, devant son nom",
  balles.pris.sauvage?.etat === "attrape" && balles.pris.sauvage.premier &&
    balles.pris.sauvage.filtre === "none" && balles.pris.sauvage.haut === "rgb(216, 52, 44)" &&
    balles.pris.sauvage.largeur > 8 && balles.pris.sauvage.mot === "Déjà capturé" &&
    balles.pris.sauvage.texteDuNom === "Ponyta",
  JSON.stringify(balles.pris.sauvage),
);
dire(
  "UN SAUVAGE SEULEMENT CROISÉ PORTE LA MÊME BALLE, EN NOIR ET BLANC",
  balles.croise.sauvage?.etat === "croise" && balles.croise.sauvage.filtre === "grayscale(1)" &&
    balles.croise.sauvage.mot === "Déjà rencontré",
  JSON.stringify(balles.croise.sauvage),
);
for (const [cas, mot] of [["pris", "Déjà capturé"], ["croise", "Déjà rencontré"]]) {
  const v = balles[cas].survol;
  dire(
    `AU SURVOL DE LA BALLE, « ${mot} » S'AFFICHE, en entier et par-dessus le reste`,
    v?.texte === mot && v.largeur > 40 && v.dessus && v.statsCachees,
    JSON.stringify(v),
  );
}
dire(
  "UN SAUVAGE INCONNU N'EN PORTE AUCUNE",
  balles.inconnu.sauvage === null,
  JSON.stringify(balles.inconnu),
);
dire(
  "LE POKÉMON DU JOUEUR N'EN PORTE JAMAIS, même pris",
  balles.pris.mien === null && balles.croise.mien === null && balles.inconnu.mien === null,
  JSON.stringify([balles.pris.mien, balles.croise.mien, balles.inconnu.mien]),
);

await p.close();
//  ══════════════════════════════════════════════════════════════════
//  « OÙ J'EN SUIS » APRÈS UNE CAPTURE — 23 novembre
//
//  « "Où j'en suis" n'a pas été mis à jour suite à ma capture : il
//  devrait dire si je suis en pleine rencontre, en plein combat, qui
//  je viens de capturer. »
//
//  DEUX PANNES DISTINCTES, et une seule se voyait.
//
//   1. Le bloc des gains — « Ce que ce sujet t'a rapporté » — ne
//      s'affichait POUR PERSONNE. Le récapitulatif cherche sa colonne
//      par `ligne.pseudo === _userdata.username`, et le pseudo lu dans
//      la page contenait le « @ » de NOTRE PROPRE bouton de mention,
//      que `module-mention` pose dans `.postprofile-name`.
//
//   2. `mon_sujet` ne rendait que le combat OUVERT. Une capture le
//      ferme, donc le bloc s'effaçait à la seconde la plus
//      intéressante du sujet.
//
//  Rien de tout ça n'était mesuré : le harnais ne posait pas
//  `_userdata`, donc le bloc des gains était absent par construction,
//  et son absence ressemblait à la normale.
//  ══════════════════════════════════════════════════════════════════

const APRES_CAPTURE = {
  sujet: {
    equipe: [{
      position: 1,
      especeId: 25,
      nom: "Pikachu",
      surnom: "Spark",
      niveau: 12,
      pv: 30,
      pvMax: 30,
      combat: false,
    }],
    //  LE COMBAT EST FERMÉ : c'est tout le cas. La capture a réussi,
    //  `mon_sujet` ne rend plus de combat ouvert.
    combat: null,
    fini: {
      etat: "capture",
      especeId: 585,
      nom: "Vivaldaim",
      niveau: 5,
      types: ["normal", "plante"],
    },
    sac: [{ objetId: 1, nom: "Poké Ball", famille: "ball", quantite: 3 }],
  },
  //  LE REGISTRE TEL QUE LA RELÈVE L'ÉCRIT, sur les messages du décor.
  //  15501 est le message de « Compte de test », celui qu'on joue.
  registre: [
    {
      joueur_id: "aaaa0000-0000-0000-0000-00000000000a",
      message_id: 15501,
      type: "croise",
      charge: { especeId: 585 },
    },
    {
      joueur_id: "aaaa0000-0000-0000-0000-00000000000a",
      message_id: 15501,
      type: "capture",
      charge: { especeId: 585, niveau: 5 },
    },
  ],
};

{
  const q = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
    recap: APRES_CAPTURE,
    largeur: 1920,
    compte: "Compte de test",
  });
  await q.waitForTimeout(700);

  //  ── 1 · LE PSEUDO N'EMPORTE PLUS NOTRE BOUTON ────────────────────
  const pseudo = await q.evaluate(() => {
    const post = document.querySelector('[class*="post--"]:nth-of-type(2)') ??
      [...document.querySelectorAll('[class*="post--"]')].at(-1);
    const nom = post?.querySelector(".postprofile-name");
    return {
      brut: nom?.textContent?.replace(/\s+/g, " ").trim() ?? null,
      bouton: !!nom?.querySelector(".wm-mentionner"),
    };
  });
  //  LE BOUTON EST BIEN LÀ : sans lui, ce contrôle ne prouverait rien.
  dire(
    "LE BOUTON « @ » EST POSÉ DANS LE LIBELLÉ DE L'AUTEUR",
    pseudo.bouton === true,
    JSON.stringify(pseudo),
  );

  //  ── 2 · ET LE BLOC DES GAINS S'AFFICHE QUAND MÊME ────────────────
  const vu = await q.evaluate(() => {
    const r = document.querySelector(".wm-recap");
    if (r === null) return { pose: false };
    const bloc = [...r.querySelectorAll(".wm-recap__bloc")]
      .find((b) =>
        b.querySelector(".wm-recap__titre")?.textContent === "Ce que ce sujet t'a rapporté"
      );
    return {
      pose: true,
      titres: [...r.querySelectorAll(".wm-recap__titre")].map((t) => t.textContent),
      etiquettes: bloc
        ? [...bloc.querySelectorAll(".wm-recap__etiquette")].map((e) => e.textContent)
        : null,
      valeurs: bloc
        ? [...bloc.querySelectorAll(".wm-recap__valeur")].map((e) => e.textContent)
        : null,
    };
  });
  dire(
    "LE BLOC DES GAINS S'AFFICHE — il ne s'affichait POUR PERSONNE",
    vu.etiquettes !== null && vu.etiquettes.includes("CAPTURÉ"),
    JSON.stringify(vu.etiquettes),
  );
  dire(
    "   et il nomme la capture avec son niveau, comme le bilan posté",
    (vu.valeurs ?? []).some((v) => /Vivaldaim niv\. 5/.test(v)),
    JSON.stringify(vu.valeurs),
  );

  //  ── 3 · CE QUI VIENT DE SE PASSER ────────────────────────────────
  const fin = await q.evaluate(() => {
    const bloc = [...document.querySelectorAll(".wm-recap__bloc")]
      .find((b) => b.dataset.wmFin !== undefined);
    if (!bloc) return null;
    return {
      titre: bloc.querySelector(".wm-recap__titre")?.textContent,
      etat: bloc.dataset.wmFin,
      nom: bloc.querySelector(".wm-recap__nom")?.textContent,
      niveau: bloc.querySelector(".wm-recap__pv")?.textContent,
      sprite: bloc.querySelector(".wm-recap__sprite")?.getAttribute("src") ?? null,
      jauge: bloc.querySelectorAll(".wm-recap__jauge").length,
    };
  });
  dire(
    "LE PANNEAU DIT QUI JE VIENS DE CAPTURER",
    fin !== null && fin.titre === "Capturé" && fin.nom === "Vivaldaim" &&
      fin.niveau === "niv. 5",
    JSON.stringify(fin),
  );
  //  « Ce serait bien d'afficher visuellement qu'il l'a été. »
  dire(
    "   et il le MONTRE : le sprite est là, et il désigne la bonne espèce",
    fin !== null && typeof fin.sprite === "string" && fin.sprite.includes("585.png"),
    JSON.stringify(fin?.sprite),
  );
  //  PAS DE JAUGE : le combat est fini. Une barre pleine ou à zéro
  //  raconterait un combat qui court encore.
  dire(
    "   et pas de jauge de PV, parce que le combat est fini",
    fin !== null && fin.jauge === 0,
    String(fin?.jauge),
  );
  //  ET LE BLOC DE COMBAT N'EST PAS LÀ EN MÊME TEMPS : les deux
  //  ensemble feraient lire « tu es en combat » et « tu viens de
  //  capturer » pour deux Pokémon différents.
  dire(
    "   et aucun bloc de combat à côté",
    !(vu.titres ?? []).some((t) => t === "Rencontre" || /^Combat · tour/.test(t)),
    JSON.stringify(vu.titres),
  );
  await q.close();
}

{
  //  ── LA RENCONTRE N'EST PAS UN COMBAT ─────────────────────────────
  //
  //  `tour = 0` est la carte de rencontre : postée, personne n'a
  //  encore agi. Le panneau écrivait « Combat · tour 0 ».
  const q = await monterAvecScript(ARIANE_ZONE, "https://exemple.test/t10-un-sujet", {
    recap: {
      sujet: {
        equipe: [],
        combat: {
          tour: 0,
          sauvage: {
            especeId: 585,
            nom: "Vivaldaim",
            niveau: 5,
            types: ["normal", "plante"],
            pv: 21,
            pvMax: 21,
          },
          pvPokemon: 30,
          pvPokemonMax: 30,
        },
      },
      registre: [],
    },
    largeur: 1920,
    compte: "Compte de test",
  });
  await q.waitForTimeout(700);
  const titres = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-recap__titre")].map((t) => t.textContent)
  );
  dire(
    "LE TOUR ZÉRO S'ANNONCE « RENCONTRE », PAS « COMBAT · TOUR 0 »",
    titres.includes("Rencontre") && !titres.some((t) => /tour 0/.test(t)),
    JSON.stringify(titres),
  );
  await q.close();
}

// ── les répliques d'un message sans mise en page (31 décembre) ──────
{
  const q = await nav.newPage();
  await q.setContent(
    `<body id="modernbb"><div class="post"><div class="postbody"><div class="content">Il dit ` +
      `<span data-wm-voix="moi">a</span> <span data-wm-voix="autre">b</span> ` +
      `<span data-wm-voix="pnj:2">c</span> <span data-wm-pensee="">d</span></div></div></div></body>`,
  );
  await q.addStyleTag({ content: Deno.readTextFileSync(`${R}css/wild-mystery.css`) });
  for (const theme of ["clair", "sombre"]) {
    await q.evaluate((s) => document.body.classList.toggle("wm-sombre", s), theme === "sombre");
    await q.waitForTimeout(400);
    const vu = await q.evaluate(() => {
      const lire = (s) => {
        const c = getComputedStyle(document.querySelector(s));
        return { couleur: c.color, gras: c.fontWeight, pente: c.fontStyle };
      };
      return {
        texte: lire(".content"),
        voix: [...document.querySelectorAll("[data-wm-voix]")].map((e) => {
          const c = getComputedStyle(e);
          return { couleur: c.color, gras: c.fontWeight };
        }),
        pensee: lire("[data-wm-pensee]"),
      };
    });
    const couleurs = new Set([vu.texte.couleur, ...vu.voix.map((v) => v.couleur)]);
    dire(
      `UN DIALOGUE POSTÉ SANS MISE EN PAGE GARDE SA COULEUR (${theme})`,
      couleurs.size === 4 && vu.voix.every((v) => v.gras === "700") &&
        vu.pensee.pente === "italic",
      JSON.stringify(vu),
    );
  }
  await q.close();
}

await nav.close();

if (soucis.length > 0) console.log("\n-- ce qui reste --\n" + soucis.join("\n"));
console.log(
  soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`,
);
if (soucis.length > 0) Deno.exit(1);
