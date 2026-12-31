// ════════════════════════════════════════════════════════════════════
//  outils/fiche-de-liens.mjs — la fiche publiée, et le bouton de f78
//
//      deno task fiche-de-liens
//      deno run -A outils/fiche-de-liens.mjs --photo
//
//  COUVRE : css/43-la-fiche-de-liens.css
//           src/adaptateurs/navigateur/module-fiche-a-coller.ts
//
//  « Qu'on poste ici : /f78-repertoires-liens-rp quand on a cliqué sur
//  "poster ma fiche de liens" (depuis le carnet de bord) ou "nouveau
//  sujet" (depuis le forum). » — 3 décembre.
//
//  ── DEUX CHOSES, UN SEUL SUJET ──────────────────────────────────────
//
//  LA FICHE PUBLIÉE vit dans un message, sous `.postbody .content`.
//  C'est là que le piège de spécificité se joue — `#modernbb .postbody
//  .content p { margin: 0 0 16px }` gagne contre une règle à un
//  identifiant et une classe — et c'est pour ça que le modèle n'emploie
//  aucun `<p>`. Un `<p>` qui reviendrait dans la fabrique se verrait
//  ICI, et nulle part ailleurs.
//
//  LE BOUTON vit sur `/post?f=78&mode=newtopic`. Il remplit l'éditeur,
//  il n'envoie rien.
//
//  ── LE VRAI PAQUET, PAS UNE PORTE DÉROBÉE ───────────────────────────
//
//  Ce banc livre `js/wild-mystery.js` et laisse `poserLaFicheAEcrire`
//  partir toute seule, comme sur le forum : le laissez-passer est dans
//  `localStorage`, `supabase.json` est le vrai fichier, et
//  `fiche_a_publier` répond. Un banc qui appellerait le module par une
//  poignée exposée exprès mesurerait la poignée — c'est la leçon du
//  sommaire, écrite dans `js/harnais-sommaire.ts`, et celle du
//  messenger payée une seconde fois.
//
//  Le faux SCEditor garde sa valeur À PART du `textarea` : c'est ce qui
//  distingue « rempli » de « rempli au mauvais endroit ».
//
//  ── LE MODÈLE N'EST PAS ÉCRIT ICI ───────────────────────────────────
//
//  Il vient de `fiche_en_bbcode` (migrations 0110 et 0111), mesurée
//  contre un vrai PostgreSQL par
//  `src/contrat/fiche-de-liens.supabase.test.ts`. Ce que ce banc
//  mesure, c'est ce que le NAVIGATEUR en fait : les colonnes, les
//  marges, et qu'il ne déborde pas d'un message.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

/*  LA FICHE, telle que `fiche_rendue` la rend (0158) : UNE SEULE LIGNE,
    parce que l'éditeur de Forumactif change chaque retour du code en
    `<br>`. Recopiée d'une vraie sortie de la fonction, jouée contre
    PostgreSQL — le décor du 24 décembre : sept champs, trois dates dont
    deux portent des RP, quatre liens en deux catégories, deux RP en
    cours et un terminé — et c'est le contrat, pas ce banc, qui mesure
    qu'elle la rend encore. Mise en page par défaut : l'identité, puis
    deux onglets. */
const FICHE =
  '<div class="wm-fdl wm-fdl--identite-onglets wm-fdl--lac" data-wm-onglet="liens">' +
  '<div class="wm-fdl__bandeau wm-fdl__bandeau--avatar">' +
  '<img class="wm-fdl__flou" src="/avatar.png" alt="">' +
  '<img class="wm-fdl__portrait" src="/avatar.png" alt="">' +
  '<div class="wm-fdl__qui"><div class="wm-fdl__nom">Jake Dalziel</div>' +
  '<div class="wm-fdl__sous">têtu · loyal · Palier 2</div>' +
  '<div class="wm-fdl__citation">« Le lac rend toujours ce qu\'on lui confie. »' +
  '</div></div></div><div class="wm-fdl__fixe">' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--identite">' +
  '<div class="wm-fdl__identite"><div class="wm-fdl__champs">' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--gateau"></span>' +
  '<span class="wm-fdl__champ-nom">Âge</span>' +
  '<span class="wm-fdl__champ-val">24 ans</span></div><div class="wm-fdl__champ">' +
  '<span class="wm-fdl__ic wm-fdl__ic--repere"></span>' +
  '<span class="wm-fdl__champ-nom">Origines</span>' +
  '<span class="wm-fdl__champ-val">Cap Sud</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--mallette">' +
  '</span><span class="wm-fdl__champ-nom">Métier</span>' +
  '<span class="wm-fdl__champ-val">garde-pêche à Portevent</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--feuille">' +
  '</span><span class="wm-fdl__champ-nom">Nature</span>' +
  '<span class="wm-fdl__champ-val">hardie</span></div><div class="wm-fdl__champ">' +
  '<span class="wm-fdl__ic wm-fdl__ic--coeur"></span>' +
  '<span class="wm-fdl__champ-nom">Caractère</span>' +
  '<span class="wm-fdl__champ-val">têtu, loyal, rancunier</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--personne">' +
  '</span><span class="wm-fdl__champ-nom">Joué par</span>' +
  '<span class="wm-fdl__champ-val">Callista</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--horloge">' +
  '</span><span class="wm-fdl__champ-nom">Rythme</span>' +
  '<span class="wm-fdl__champ-val">1 réponse par semaine</span></div></div>' +
  '<div class="wm-fdl__colonne"><div class="wm-fdl__chiffres">' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--palier">' +
  '</span><span class="wm-fdl__chiffre-val">2</span>' +
  '<span class="wm-fdl__chiffre-mot">palier</span></div>' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--etoile">' +
  '</span><span class="wm-fdl__chiffre-val">0/11</span>' +
  '<span class="wm-fdl__chiffre-mot">badges</span></div>' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--ball"></span>' +
  '<span class="wm-fdl__chiffre-val">0</span>' +
  '<span class="wm-fdl__chiffre-mot">espèces</span></div>' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--groupe">' +
  '</span><span class="wm-fdl__chiffre-val">0</span>' +
  '<span class="wm-fdl__chiffre-mot">équipe</span></div></div>' +
  '<a class="wm-fdl__porte wm-fdl__porte--carte" href="/t77-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--carte"></span>' +
  '<span class="wm-fdl__porte-mots">' +
  '<span class="wm-fdl__porte-nom">Carte dresseur</span>' +
  '<span class="wm-fdl__porte-dit">équipe, sac, badges, Pokédex</span></span>' +
  '<span class="wm-fdl__ic wm-fdl__ic--fleche"></span></a>' +
  '<a class="wm-fdl__porte wm-fdl__porte--presentation" href="/t412-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--page"></span>' +
  '<span class="wm-fdl__porte-mots"><span class="wm-fdl__porte-nom">Présentation' +
  '</span><span class="wm-fdl__porte-dit">validée</span></span>' +
  '<span class="wm-fdl__ic wm-fdl__ic--fleche"></span></a></div></div></div>' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--histoire"><div class="wm-fdl__titre">' +
  '<span class="wm-fdl__ic wm-fdl__ic--livre"></span><span>Mon histoire</span>' +
  '</div><div class="wm-fdl__texte">Il a grandi au bord du lac.' +
  "<br>À seize ans il est parti.</div></div>" +
  '<div class="wm-fdl__bloc wm-fdl__bloc--chronologie">' +
  '<div class="wm-fdl__titre"><span class="wm-fdl__ic wm-fdl__ic--livre"></span>' +
  '<span>Quelques dates</span></div><ol class="wm-fdl__dates">' +
  '<li class="wm-fdl__moment"><span class="wm-fdl__quand">12/03/2016</span>' +
  '<span class="wm-fdl__date-titre">Le départ</span>' +
  '<span class="wm-fdl__date-dit">Il quitte Cap Sud après une dispute avec Xaden.' +
  '</span></li><li class="wm-fdl__moment wm-fdl__moment--vif">' +
  '<span class="wm-fdl__quand">14/09/2026</span>' +
  '<span class="wm-fdl__date-titre">Portevent</span>' +
  '<span class="wm-fdl__date-dit">Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. ' +
  '</span><span class="wm-fdl__lies"><span class="wm-fdl__ic wm-fdl__ic--lien">' +
  '</span><span class="wm-fdl__lies-mot">liés</span>' +
  '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--en-cours" href="/t990-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span>Ce que la marée a laissé</a>' +
  '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--cloture" href="/t1031-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span>Le marché de Portevent</a>' +
  '</span></li><li class="wm-fdl__moment wm-fdl__moment--vif">' +
  '<span class="wm-fdl__quand">02/12/2026</span>' +
  '<span class="wm-fdl__date-titre">La lettre</span>' +
  '<span class="wm-fdl__date-dit">Retrouvée sur la plage. Il ne l\'a pas encore ouverte.' +
  '</span><span class="wm-fdl__lies"><span class="wm-fdl__ic wm-fdl__ic--lien">' +
  '</span><span class="wm-fdl__lies-mot">liés</span>' +
  '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--en-cours" href="/t1028-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span>La brume ne lève pas</a>' +
  '</span></li></ol></div></div><div class="wm-fdl__onglets">' +
  '<span class="wm-fdl__onglet" data-wm-vers="liens">' +
  '<span class="wm-fdl__ic wm-fdl__ic--lien"></span><span>Liens</span>' +
  '<span class="wm-fdl__bulle">4</span></span>' +
  '<span class="wm-fdl__onglet" data-wm-vers="rp">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span><span>RP</span>' +
  '<span class="wm-fdl__bulle">2</span></span></div><div class="wm-fdl__corps">' +
  '<div class="wm-fdl__panneau" data-wm-panneau="liens">' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--liens"><div class="wm-fdl__titre">' +
  '<span class="wm-fdl__ic wm-fdl__ic--lien"></span><span>Mes liens</span>' +
  '<span class="wm-fdl__bulle">4</span></div><div class="wm-fdl__groupe">' +
  '<div class="wm-fdl__groupe-titre">La famille<span class="wm-fdl__bulle">2' +
  '</span></div><ul class="wm-fdl__liens wm-fdl__liens--2 wm-fdl__liens--cartes">' +
  '<li class="wm-fdl__lien"><span class="wm-fdl__lien-cadre">' +
  '<img src="/erin.png" alt=""><span class="wm-fdl__lien-credit">par Oshiruko' +
  '</span></span><span class="wm-fdl__lien-mots">' +
  '<span class="wm-fdl__lien-nom">Erin Kavanagh</span>' +
  '<span class="wm-fdl__lien-rp"><span class="wm-fdl__ic wm-fdl__ic--plume">' +
  '</span><span class="wm-fdl__bulle">2</span></span>' +
  '<span class="wm-fdl__lien-court">sa sœur de lac</span>' +
  '<span class="wm-fdl__lien-long">Elles ont grandi sur la même rive.' +
  '<br>La seule à qui il ne ment pas.</span></span></li><li class="wm-fdl__lien">' +
  '<span class="wm-fdl__lien-mots"><span class="wm-fdl__lien-nom">Xaden Dalziel' +
  '</span><span class="wm-fdl__lien-court">le frère</span>' +
  '<span class="wm-fdl__lien-long">Un silence de six ans.</span></span></li></ul>' +
  '</div><div class="wm-fdl__groupe">' +
  '<div class="wm-fdl__groupe-titre">Les proches<span class="wm-fdl__bulle">2' +
  '</span></div><ul class="wm-fdl__liens wm-fdl__liens--2 wm-fdl__liens--cartes">' +
  '<li class="wm-fdl__lien"><span class="wm-fdl__lien-cadre">' +
  '<img src="/mira.png" alt=""></span><span class="wm-fdl__lien-mots">' +
  '<span class="wm-fdl__lien-nom">Mira Okonkwo</span>' +
  '<span class="wm-fdl__lien-court">une vieille amie</span>' +
  '<span class="wm-fdl__lien-long">Ils ont grandi dans la même rue.</span></span>' +
  '</li><li class="wm-fdl__lien"><span class="wm-fdl__lien-mots">' +
  '<span class="wm-fdl__lien-nom">Nora Vasquez</span>' +
  '<span class="wm-fdl__lien-court">la rivale</span>' +
  '<span class="wm-fdl__lien-long">Son troisième badge, une semaine avant lui.' +
  "</span></span></li></ul></div></div></div>" +
  '<div class="wm-fdl__panneau" data-wm-panneau="rp">' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--rp"><div class="wm-fdl__titre">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span><span>Mes RP</span></div>' +
  '<div class="wm-fdl__groupe"><div class="wm-fdl__groupe-titre">En cours' +
  '<span class="wm-fdl__bulle">2</span></div>' +
  '<ul class="wm-fdl__rp wm-fdl__rp--lignes"><li class="wm-fdl__rp-ligne">' +
  '<a class="wm-fdl__rp-titre" href="/t1028-">La brume ne lève pas</a>' +
  '<span class="wm-fdl__rp-etat wm-fdl__rp-etat--en-cours">en cours</span>' +
  '<span class="wm-fdl__rp-ou">Plage Grain de Sel · avec Erin Kavanagh</span>' +
  '<span class="wm-fdl__rp-dit">On cherche le phare.</span></li>' +
  '<li class="wm-fdl__rp-ligne">' +
  '<a class="wm-fdl__rp-titre" href="/t990-">Ce que la marée a laissé</a>' +
  '<span class="wm-fdl__rp-etat wm-fdl__rp-etat--en-cours">en cours</span>' +
  '<span class="wm-fdl__rp-ou">Plage Grain de Sel · avec Tom Ashby</span></li>' +
  "</ul></div></div></div></div></div>";

/** La même fiche en trois onglets, puis sans onglet : la même sortie,
 *  avec l'essai `mise_en_page`. */
const EN_TROIS_ONGLETS =
  '<div class="wm-fdl wm-fdl--onglets wm-fdl--lac" data-wm-onglet="liens">' +
  '<div class="wm-fdl__bandeau wm-fdl__bandeau--avatar">' +
  '<img class="wm-fdl__flou" src="/avatar.png" alt="">' +
  '<img class="wm-fdl__portrait" src="/avatar.png" alt="">' +
  '<div class="wm-fdl__qui"><div class="wm-fdl__nom">Jake Dalziel</div>' +
  '<div class="wm-fdl__sous">têtu · loyal · Palier 2</div>' +
  '<div class="wm-fdl__citation">« Le lac rend toujours ce qu\'on lui confie. »' +
  '</div></div></div><div class="wm-fdl__onglets">' +
  '<span class="wm-fdl__onglet" data-wm-vers="identite">' +
  '<span class="wm-fdl__ic wm-fdl__ic--personne"></span><span>Identité</span>' +
  '</span><span class="wm-fdl__onglet" data-wm-vers="liens">' +
  '<span class="wm-fdl__ic wm-fdl__ic--lien"></span><span>Liens</span>' +
  '<span class="wm-fdl__bulle">4</span></span>' +
  '<span class="wm-fdl__onglet" data-wm-vers="rp">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span><span>RP</span>' +
  '<span class="wm-fdl__bulle">2</span></span></div><div class="wm-fdl__corps">' +
  '<div class="wm-fdl__panneau" data-wm-panneau="identite">' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--identite">' +
  '<div class="wm-fdl__identite"><div class="wm-fdl__champs">' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--gateau"></span>' +
  '<span class="wm-fdl__champ-nom">Âge</span>' +
  '<span class="wm-fdl__champ-val">24 ans</span></div><div class="wm-fdl__champ">' +
  '<span class="wm-fdl__ic wm-fdl__ic--repere"></span>' +
  '<span class="wm-fdl__champ-nom">Origines</span>' +
  '<span class="wm-fdl__champ-val">Cap Sud</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--mallette">' +
  '</span><span class="wm-fdl__champ-nom">Métier</span>' +
  '<span class="wm-fdl__champ-val">garde-pêche à Portevent</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--feuille">' +
  '</span><span class="wm-fdl__champ-nom">Nature</span>' +
  '<span class="wm-fdl__champ-val">hardie</span></div><div class="wm-fdl__champ">' +
  '<span class="wm-fdl__ic wm-fdl__ic--coeur"></span>' +
  '<span class="wm-fdl__champ-nom">Caractère</span>' +
  '<span class="wm-fdl__champ-val">têtu, loyal, rancunier</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--personne">' +
  '</span><span class="wm-fdl__champ-nom">Joué par</span>' +
  '<span class="wm-fdl__champ-val">Callista</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--horloge">' +
  '</span><span class="wm-fdl__champ-nom">Rythme</span>' +
  '<span class="wm-fdl__champ-val">1 réponse par semaine</span></div></div>' +
  '<div class="wm-fdl__colonne"><div class="wm-fdl__chiffres">' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--palier">' +
  '</span><span class="wm-fdl__chiffre-val">2</span>' +
  '<span class="wm-fdl__chiffre-mot">palier</span></div>' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--etoile">' +
  '</span><span class="wm-fdl__chiffre-val">0/11</span>' +
  '<span class="wm-fdl__chiffre-mot">badges</span></div>' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--ball"></span>' +
  '<span class="wm-fdl__chiffre-val">0</span>' +
  '<span class="wm-fdl__chiffre-mot">espèces</span></div>' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--groupe">' +
  '</span><span class="wm-fdl__chiffre-val">0</span>' +
  '<span class="wm-fdl__chiffre-mot">équipe</span></div></div>' +
  '<a class="wm-fdl__porte wm-fdl__porte--carte" href="/t77-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--carte"></span>' +
  '<span class="wm-fdl__porte-mots">' +
  '<span class="wm-fdl__porte-nom">Carte dresseur</span>' +
  '<span class="wm-fdl__porte-dit">équipe, sac, badges, Pokédex</span></span>' +
  '<span class="wm-fdl__ic wm-fdl__ic--fleche"></span></a>' +
  '<a class="wm-fdl__porte wm-fdl__porte--presentation" href="/t412-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--page"></span>' +
  '<span class="wm-fdl__porte-mots"><span class="wm-fdl__porte-nom">Présentation' +
  '</span><span class="wm-fdl__porte-dit">validée</span></span>' +
  '<span class="wm-fdl__ic wm-fdl__ic--fleche"></span></a></div></div></div>' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--histoire"><div class="wm-fdl__titre">' +
  '<span class="wm-fdl__ic wm-fdl__ic--livre"></span><span>Mon histoire</span>' +
  '</div><div class="wm-fdl__texte">Il a grandi au bord du lac.' +
  "<br>À seize ans il est parti.</div></div>" +
  '<div class="wm-fdl__bloc wm-fdl__bloc--chronologie">' +
  '<div class="wm-fdl__titre"><span class="wm-fdl__ic wm-fdl__ic--livre"></span>' +
  '<span>Quelques dates</span></div><ol class="wm-fdl__dates">' +
  '<li class="wm-fdl__moment"><span class="wm-fdl__quand">12/03/2016</span>' +
  '<span class="wm-fdl__date-titre">Le départ</span>' +
  '<span class="wm-fdl__date-dit">Il quitte Cap Sud après une dispute avec Xaden.' +
  '</span></li><li class="wm-fdl__moment wm-fdl__moment--vif">' +
  '<span class="wm-fdl__quand">14/09/2026</span>' +
  '<span class="wm-fdl__date-titre">Portevent</span>' +
  '<span class="wm-fdl__date-dit">Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. ' +
  '</span><span class="wm-fdl__lies"><span class="wm-fdl__ic wm-fdl__ic--lien">' +
  '</span><span class="wm-fdl__lies-mot">liés</span>' +
  '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--en-cours" href="/t990-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span>Ce que la marée a laissé</a>' +
  '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--cloture" href="/t1031-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span>Le marché de Portevent</a>' +
  '</span></li><li class="wm-fdl__moment wm-fdl__moment--vif">' +
  '<span class="wm-fdl__quand">02/12/2026</span>' +
  '<span class="wm-fdl__date-titre">La lettre</span>' +
  '<span class="wm-fdl__date-dit">Retrouvée sur la plage. Il ne l\'a pas encore ouverte.' +
  '</span><span class="wm-fdl__lies"><span class="wm-fdl__ic wm-fdl__ic--lien">' +
  '</span><span class="wm-fdl__lies-mot">liés</span>' +
  '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--en-cours" href="/t1028-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span>La brume ne lève pas</a>' +
  "</span></li></ol></div></div>" +
  '<div class="wm-fdl__panneau" data-wm-panneau="liens">' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--liens"><div class="wm-fdl__titre">' +
  '<span class="wm-fdl__ic wm-fdl__ic--lien"></span><span>Mes liens</span>' +
  '<span class="wm-fdl__bulle">4</span></div><div class="wm-fdl__groupe">' +
  '<div class="wm-fdl__groupe-titre">La famille<span class="wm-fdl__bulle">2' +
  '</span></div><ul class="wm-fdl__liens wm-fdl__liens--2 wm-fdl__liens--cartes">' +
  '<li class="wm-fdl__lien"><span class="wm-fdl__lien-cadre">' +
  '<img src="/erin.png" alt=""><span class="wm-fdl__lien-credit">par Oshiruko' +
  '</span></span><span class="wm-fdl__lien-mots">' +
  '<span class="wm-fdl__lien-nom">Erin Kavanagh</span>' +
  '<span class="wm-fdl__lien-rp"><span class="wm-fdl__ic wm-fdl__ic--plume">' +
  '</span><span class="wm-fdl__bulle">2</span></span>' +
  '<span class="wm-fdl__lien-court">sa sœur de lac</span>' +
  '<span class="wm-fdl__lien-long">Elles ont grandi sur la même rive.' +
  '<br>La seule à qui il ne ment pas.</span></span></li><li class="wm-fdl__lien">' +
  '<span class="wm-fdl__lien-mots"><span class="wm-fdl__lien-nom">Xaden Dalziel' +
  '</span><span class="wm-fdl__lien-court">le frère</span>' +
  '<span class="wm-fdl__lien-long">Un silence de six ans.</span></span></li></ul>' +
  '</div><div class="wm-fdl__groupe">' +
  '<div class="wm-fdl__groupe-titre">Les proches<span class="wm-fdl__bulle">2' +
  '</span></div><ul class="wm-fdl__liens wm-fdl__liens--2 wm-fdl__liens--cartes">' +
  '<li class="wm-fdl__lien"><span class="wm-fdl__lien-cadre">' +
  '<img src="/mira.png" alt=""></span><span class="wm-fdl__lien-mots">' +
  '<span class="wm-fdl__lien-nom">Mira Okonkwo</span>' +
  '<span class="wm-fdl__lien-court">une vieille amie</span>' +
  '<span class="wm-fdl__lien-long">Ils ont grandi dans la même rue.</span></span>' +
  '</li><li class="wm-fdl__lien"><span class="wm-fdl__lien-mots">' +
  '<span class="wm-fdl__lien-nom">Nora Vasquez</span>' +
  '<span class="wm-fdl__lien-court">la rivale</span>' +
  '<span class="wm-fdl__lien-long">Son troisième badge, une semaine avant lui.' +
  "</span></span></li></ul></div></div></div>" +
  '<div class="wm-fdl__panneau" data-wm-panneau="rp">' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--rp"><div class="wm-fdl__titre">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span><span>Mes RP</span></div>' +
  '<div class="wm-fdl__groupe"><div class="wm-fdl__groupe-titre">En cours' +
  '<span class="wm-fdl__bulle">2</span></div>' +
  '<ul class="wm-fdl__rp wm-fdl__rp--lignes"><li class="wm-fdl__rp-ligne">' +
  '<a class="wm-fdl__rp-titre" href="/t1028-">La brume ne lève pas</a>' +
  '<span class="wm-fdl__rp-etat wm-fdl__rp-etat--en-cours">en cours</span>' +
  '<span class="wm-fdl__rp-ou">Plage Grain de Sel · avec Erin Kavanagh</span>' +
  '<span class="wm-fdl__rp-dit">On cherche le phare.</span></li>' +
  '<li class="wm-fdl__rp-ligne">' +
  '<a class="wm-fdl__rp-titre" href="/t990-">Ce que la marée a laissé</a>' +
  '<span class="wm-fdl__rp-etat wm-fdl__rp-etat--en-cours">en cours</span>' +
  '<span class="wm-fdl__rp-ou">Plage Grain de Sel · avec Tom Ashby</span></li>' +
  "</ul></div></div></div></div></div>";
const SANS_ONGLET = '<div class="wm-fdl wm-fdl--suite wm-fdl--lac" data-wm-onglet="liens">' +
  '<div class="wm-fdl__bandeau wm-fdl__bandeau--avatar">' +
  '<img class="wm-fdl__flou" src="/avatar.png" alt="">' +
  '<img class="wm-fdl__portrait" src="/avatar.png" alt="">' +
  '<div class="wm-fdl__qui"><div class="wm-fdl__nom">Jake Dalziel</div>' +
  '<div class="wm-fdl__sous">têtu · loyal · Palier 2</div>' +
  '<div class="wm-fdl__citation">« Le lac rend toujours ce qu\'on lui confie. »' +
  '</div></div></div><div class="wm-fdl__corps">' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--identite">' +
  '<div class="wm-fdl__identite"><div class="wm-fdl__champs">' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--gateau"></span>' +
  '<span class="wm-fdl__champ-nom">Âge</span>' +
  '<span class="wm-fdl__champ-val">24 ans</span></div><div class="wm-fdl__champ">' +
  '<span class="wm-fdl__ic wm-fdl__ic--repere"></span>' +
  '<span class="wm-fdl__champ-nom">Origines</span>' +
  '<span class="wm-fdl__champ-val">Cap Sud</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--mallette">' +
  '</span><span class="wm-fdl__champ-nom">Métier</span>' +
  '<span class="wm-fdl__champ-val">garde-pêche à Portevent</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--feuille">' +
  '</span><span class="wm-fdl__champ-nom">Nature</span>' +
  '<span class="wm-fdl__champ-val">hardie</span></div><div class="wm-fdl__champ">' +
  '<span class="wm-fdl__ic wm-fdl__ic--coeur"></span>' +
  '<span class="wm-fdl__champ-nom">Caractère</span>' +
  '<span class="wm-fdl__champ-val">têtu, loyal, rancunier</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--personne">' +
  '</span><span class="wm-fdl__champ-nom">Joué par</span>' +
  '<span class="wm-fdl__champ-val">Callista</span></div>' +
  '<div class="wm-fdl__champ"><span class="wm-fdl__ic wm-fdl__ic--horloge">' +
  '</span><span class="wm-fdl__champ-nom">Rythme</span>' +
  '<span class="wm-fdl__champ-val">1 réponse par semaine</span></div></div>' +
  '<div class="wm-fdl__colonne"><div class="wm-fdl__chiffres">' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--palier">' +
  '</span><span class="wm-fdl__chiffre-val">2</span>' +
  '<span class="wm-fdl__chiffre-mot">palier</span></div>' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--etoile">' +
  '</span><span class="wm-fdl__chiffre-val">0/11</span>' +
  '<span class="wm-fdl__chiffre-mot">badges</span></div>' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--ball"></span>' +
  '<span class="wm-fdl__chiffre-val">0</span>' +
  '<span class="wm-fdl__chiffre-mot">espèces</span></div>' +
  '<div class="wm-fdl__chiffre"><span class="wm-fdl__ic wm-fdl__ic--groupe">' +
  '</span><span class="wm-fdl__chiffre-val">0</span>' +
  '<span class="wm-fdl__chiffre-mot">équipe</span></div></div>' +
  '<a class="wm-fdl__porte wm-fdl__porte--carte" href="/t77-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--carte"></span>' +
  '<span class="wm-fdl__porte-mots">' +
  '<span class="wm-fdl__porte-nom">Carte dresseur</span>' +
  '<span class="wm-fdl__porte-dit">équipe, sac, badges, Pokédex</span></span>' +
  '<span class="wm-fdl__ic wm-fdl__ic--fleche"></span></a>' +
  '<a class="wm-fdl__porte wm-fdl__porte--presentation" href="/t412-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--page"></span>' +
  '<span class="wm-fdl__porte-mots"><span class="wm-fdl__porte-nom">Présentation' +
  '</span><span class="wm-fdl__porte-dit">validée</span></span>' +
  '<span class="wm-fdl__ic wm-fdl__ic--fleche"></span></a></div></div></div>' +
  '<div class="wm-fdl__bloc wm-fdl__bloc--histoire"><div class="wm-fdl__titre">' +
  '<span class="wm-fdl__ic wm-fdl__ic--livre"></span><span>Mon histoire</span>' +
  '</div><div class="wm-fdl__texte">Il a grandi au bord du lac.' +
  "<br>À seize ans il est parti.</div></div>" +
  '<div class="wm-fdl__bloc wm-fdl__bloc--chronologie">' +
  '<div class="wm-fdl__titre"><span class="wm-fdl__ic wm-fdl__ic--livre"></span>' +
  '<span>Quelques dates</span></div><ol class="wm-fdl__dates">' +
  '<li class="wm-fdl__moment"><span class="wm-fdl__quand">12/03/2016</span>' +
  '<span class="wm-fdl__date-titre">Le départ</span>' +
  '<span class="wm-fdl__date-dit">Il quitte Cap Sud après une dispute avec Xaden.' +
  '</span></li><li class="wm-fdl__moment wm-fdl__moment--vif">' +
  '<span class="wm-fdl__quand">14/09/2026</span>' +
  '<span class="wm-fdl__date-titre">Portevent</span>' +
  '<span class="wm-fdl__date-dit">Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. Les premières semaines, il ne parle à personne : il compte les filets et rentre avant la nuit. ' +
  '</span><span class="wm-fdl__lies"><span class="wm-fdl__ic wm-fdl__ic--lien">' +
  '</span><span class="wm-fdl__lies-mot">liés</span>' +
  '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--en-cours" href="/t990-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span>Ce que la marée a laissé</a>' +
  '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--cloture" href="/t1031-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span>Le marché de Portevent</a>' +
  '</span></li><li class="wm-fdl__moment wm-fdl__moment--vif">' +
  '<span class="wm-fdl__quand">02/12/2026</span>' +
  '<span class="wm-fdl__date-titre">La lettre</span>' +
  '<span class="wm-fdl__date-dit">Retrouvée sur la plage. Il ne l\'a pas encore ouverte.' +
  '</span><span class="wm-fdl__lies"><span class="wm-fdl__ic wm-fdl__ic--lien">' +
  '</span><span class="wm-fdl__lies-mot">liés</span>' +
  '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--en-cours" href="/t1028-">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span>La brume ne lève pas</a>' +
  '</span></li></ol></div><div class="wm-fdl__bloc wm-fdl__bloc--liens">' +
  '<div class="wm-fdl__titre"><span class="wm-fdl__ic wm-fdl__ic--lien"></span>' +
  '<span>Mes liens</span><span class="wm-fdl__bulle">4</span></div>' +
  '<div class="wm-fdl__groupe"><div class="wm-fdl__groupe-titre">La famille' +
  '<span class="wm-fdl__bulle">2</span></div>' +
  '<ul class="wm-fdl__liens wm-fdl__liens--2 wm-fdl__liens--cartes">' +
  '<li class="wm-fdl__lien"><span class="wm-fdl__lien-cadre">' +
  '<img src="/erin.png" alt=""><span class="wm-fdl__lien-credit">par Oshiruko' +
  '</span></span><span class="wm-fdl__lien-mots">' +
  '<span class="wm-fdl__lien-nom">Erin Kavanagh</span>' +
  '<span class="wm-fdl__lien-rp"><span class="wm-fdl__ic wm-fdl__ic--plume">' +
  '</span><span class="wm-fdl__bulle">2</span></span>' +
  '<span class="wm-fdl__lien-court">sa sœur de lac</span>' +
  '<span class="wm-fdl__lien-long">Elles ont grandi sur la même rive.' +
  '<br>La seule à qui il ne ment pas.</span></span></li><li class="wm-fdl__lien">' +
  '<span class="wm-fdl__lien-mots"><span class="wm-fdl__lien-nom">Xaden Dalziel' +
  '</span><span class="wm-fdl__lien-court">le frère</span>' +
  '<span class="wm-fdl__lien-long">Un silence de six ans.</span></span></li></ul>' +
  '</div><div class="wm-fdl__groupe">' +
  '<div class="wm-fdl__groupe-titre">Les proches<span class="wm-fdl__bulle">2' +
  '</span></div><ul class="wm-fdl__liens wm-fdl__liens--2 wm-fdl__liens--cartes">' +
  '<li class="wm-fdl__lien"><span class="wm-fdl__lien-cadre">' +
  '<img src="/mira.png" alt=""></span><span class="wm-fdl__lien-mots">' +
  '<span class="wm-fdl__lien-nom">Mira Okonkwo</span>' +
  '<span class="wm-fdl__lien-court">une vieille amie</span>' +
  '<span class="wm-fdl__lien-long">Ils ont grandi dans la même rue.</span></span>' +
  '</li><li class="wm-fdl__lien"><span class="wm-fdl__lien-mots">' +
  '<span class="wm-fdl__lien-nom">Nora Vasquez</span>' +
  '<span class="wm-fdl__lien-court">la rivale</span>' +
  '<span class="wm-fdl__lien-long">Son troisième badge, une semaine avant lui.' +
  "</span></span></li></ul></div></div>" +
  '<div class="wm-fdl__bloc wm-fdl__bloc--rp"><div class="wm-fdl__titre">' +
  '<span class="wm-fdl__ic wm-fdl__ic--plume"></span><span>Mes RP</span></div>' +
  '<div class="wm-fdl__groupe"><div class="wm-fdl__groupe-titre">En cours' +
  '<span class="wm-fdl__bulle">2</span></div>' +
  '<ul class="wm-fdl__rp wm-fdl__rp--lignes"><li class="wm-fdl__rp-ligne">' +
  '<a class="wm-fdl__rp-titre" href="/t1028-">La brume ne lève pas</a>' +
  '<span class="wm-fdl__rp-etat wm-fdl__rp-etat--en-cours">en cours</span>' +
  '<span class="wm-fdl__rp-ou">Plage Grain de Sel · avec Erin Kavanagh</span>' +
  '<span class="wm-fdl__rp-dit">On cherche le phare.</span></li>' +
  '<li class="wm-fdl__rp-ligne">' +
  '<a class="wm-fdl__rp-titre" href="/t990-">Ce que la marée a laissé</a>' +
  '<span class="wm-fdl__rp-etat wm-fdl__rp-etat--en-cours">en cours</span>' +
  '<span class="wm-fdl__rp-ou">Plage Grain de Sel · avec Tom Ashby</span></li>' +
  "</ul></div></div></div></div>";

const SUJET = (fiche) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>La fiche</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<div class="postbody"><div class="content">${fiche}</div></div>
</div></div></body></html>`;

/*  LA PAGE DE RÉDACTION DE FORUMACTIF, réduite à ce que le module
    cherche : le formulaire, le champ de titre, et le `textarea` que
    SCEditor habille. Le même gabarit que `outils/carte-bouton.mjs`,
    pour la même raison : c'est celui qu'on a relevé sur le forum. */
const POSTER = ({ brouillon = "", titre = "", avecEditeur = true }) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Poster un sujet</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<form id="postingbox" action="/post" method="post">
  <input type="text" name="subject" value="${titre}">
  <textarea name="message" id="text_editor_textarea" style="display:none">${brouillon}</textarea>
  <div class="sceditor-container"><iframe title="éditeur"></iframe></div>
  <input type="submit" name="post" value="Envoyer">
</form>
</div></div>
<script>
  window.__envoye = false;
  document.getElementById("postingbox").addEventListener("submit", function (e) {
    e.preventDefault();
    window.__envoye = true;
  });
  ${
    avecEditeur
      ? `window.__editeur = {
    valeur: ${JSON.stringify(brouillon)},
    focus: function () { window.__focus = true; },
    val: function (v) {
      if (v === undefined) return this.valeur;
      this.valeur = v;
      window.__ecritDansEditeur = v;
      return this;
    }
  };
  window.jQuery = function () { return { sceditor: function () { return window.__editeur; } }; };`
      : `window.jQuery = function () { return { sceditor: function () { return undefined; } }; };`
  }
</script>
</body></html>`;

let passes = 0;
const soucis = [];
function ok(quoi, vrai, detail) {
  if (vrai) {
    passes += 1;
    console.log(`  ok   ${quoi}`);
  } else {
    soucis.push(quoi);
    console.log(`   x   ${quoi}${detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`);
  }
}

const nav = await ouvrirChromium(chromium);

/** Monte une page du forum, avec le VRAI paquet livré.
 *
 *  `fiche` est ce que `fiche_a_publier` rendra : une chaîne, ou `null`
 *  pour un refus de la base. `laissez: false` monte la page sans
 *  laissez-passer — le bouton doit alors renvoyer au carnet plutôt
 *  qu'écrire une fiche vide. */
async function monter(
  {
    adresse,
    html,
    connecte = true,
    fiche = FICHE,
    laissez = true,
    large = 1100,
    etat = {},
    moi = 4,
    envoi = null,
    //  CE QUE `arbre_de` RÉPOND, par numéro de membre (0209), et ce que
    //  `famille_sur_le_forum` répond. Rien : pas d'arbre.
    arbres = {},
    famille = null,
  },
) {
  const p = await nav.newPage({ viewport: { width: large, height: 1000 } });
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(e.message));
  let demandes = 0;
  const appels = [];
  const arbresDemandes = [];
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === "/js/wild-mystery.js") {
      return r.fulfill({ contentType: "text/javascript", body: lire("js/wild-mystery.js") });
    }
    if (u.pathname.endsWith(".js")) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    //  LA FONCTION SQL, et c'est la seule que ce chemin appelle.
    if (u.pathname === "/rest/v1/rpc/fiche_a_publier") {
      demandes += 1;
      return fiche === null
        ? r.fulfill({ status: 403, contentType: "application/json", body: "{}" })
        : r.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ texte: fiche, ...etat }),
        });
    }
    //  L'ARBRE GÉNÉALOGIQUE (0209), lu sans session comme la fiche.
    if (u.pathname === "/rest/v1/rpc/arbre_de") {
      const id = JSON.parse(r.request().postData() ?? "{}").p?.forumUserId;
      //  À PART des `appels` : les contrôles de la fiche les comptent.
      arbresDemandes.push(id);
      return r.fulfill({
        contentType: "application/json",
        body: JSON.stringify(arbres[id] ?? null),
      });
    }
    if (u.pathname === "/rest/v1/rpc/famille_sur_le_forum") {
      return r.fulfill({ contentType: "application/json", body: JSON.stringify(famille) });
    }
    //  CE QUE LA PAGE DE LA FICHE PUBLIÉE DIT AU CARNET.
    if (
      u.pathname === "/rest/v1/rpc/fiche_retrouvee" ||
      u.pathname === "/rest/v1/rpc/fiche_est_publiee"
    ) {
      appels.push({
        fonction: u.pathname.split("/").pop(),
        corps: JSON.parse(r.request().postData() ?? "{}"),
      });
      return r.fulfill({ contentType: "application/json", body: '{"ok":true}' });
    }
    if (u.pathname.startsWith("/rest/v1/") || u.pathname.startsWith("/auth/")) {
      return r.fulfill({ status: 404, contentType: "application/json", body: "{}" });
    }
    if (u.pathname.startsWith("/data/")) {
      try {
        return r.fulfill({ contentType: "application/json", body: lire(u.pathname.slice(1)) });
      } catch {
        return r.fulfill({ status: 404, body: "{}" });
      }
    }
    //  LES IMAGES : c'est la boîte qu'on mesure, pas le dessin — mais
    //  elle doit avoir les PROPORTIONS d'un portrait, sinon la tête se
    //  mesure sur un carré qui n'existe pas.
    if (/\.(png|jpe?g|gif|webp)$/.test(u.pathname)) {
      return r.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300">' +
          '<rect width="200" height="300" fill="#cbb79f"/></svg>',
      });
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
  });
  await p.addInitScript(({ co, moi, envoi }) => {
    globalThis._userdata = co
      ? { user_id: moi, username: "Jake Dalziel", session_logged_in: 1, tpl_used: "modernbb" }
      : { user_id: -1, session_logged_in: 0, tpl_used: "modernbb" };
    try {
      localStorage.clear();
      sessionStorage.clear();
      if (envoi !== null) sessionStorage.setItem("wm.fiche.envoyee", String(envoi));
    } catch { /* stockage refusé, tant pis */ }
  }, { co: connecte, moi, envoi });
  await p.goto("http://wild-mystery.test" + adresse);
  //  LE LAISSEZ-PASSER, POSÉ AVANT LE SCRIPT. Sans lui, le module sort
  //  avant tout réseau — et un banc qui l'oublierait mesurerait un
  //  refus en croyant mesurer une fiche.
  if (laissez) {
    await p.evaluate(() =>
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
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(250);
  return { p, erreurs, demandes: () => demandes, appels, arbresDemandes };
}

const presence = (p) =>
  p.evaluate(() => {
    const b = document.querySelector("[data-wm-fiche-ecrire]");
    return {
      bouton: b === null ? null : (b.textContent ?? "").trim(),
      dit: (document.querySelector("[data-wm-fiche-dit]")?.textContent ?? "").trim(),
      //  DANS LE FORMULAIRE, pas en bas de page : un bouton posé après
      //  le bouton « Envoyer » serait trouvé par ce banc et vu par
      //  personne.
      dansLeFormulaire: b !== null && b.closest("#postingbox") !== null,
    };
  });

// ── 1 · le bouton se pose, et écrit dans l'éditeur ──────────────────
console.log("\n── le bouton, sur /post?f=78&mode=newtopic ──");
{
  const { p, erreurs, demandes } = await monter({
    adresse: "/post?f=78&mode=newtopic",
    html: POSTER({}),
  });
  const vu = await presence(p);
  ok(
    "le bouton est posé, dans le formulaire",
    vu.bouton === "Écrire ma fiche de liens" && vu.dansLeFormulaire,
    vu,
  );
  ok("et il dit d'où vient ce qu'il écrira", vu.dit.includes("carnet"), vu.dit);
  //  RIEN N'EST DEMANDÉ AVANT LE CLIC. Lire la fiche de quelqu'un à
  //  chaque arrivée sur le formulaire, c'est un appel par page vue
  //  pour une fiche que personne n'a demandée.
  ok("et rien n'a été demandé à la base avant le clic", demandes() === 0, demandes());

  await p.click("[data-wm-fiche-ecrire]");
  await p.waitForTimeout(400);
  const apres = await p.evaluate(() => ({
    editeur: globalThis.__ecritDansEditeur ?? null,
    zone: document.querySelector("#text_editor_textarea")?.value ?? "",
    titre: document.querySelector('input[name="subject"]')?.value ?? "",
    dit: (document.querySelector("[data-wm-fiche-resultat]")?.textContent ?? "").trim(),
    envoye: globalThis.__envoye === true,
  }));
  ok(
    "le clic écrit la fiche DANS L'ÉDITEUR, pas dans le textarea nu",
    typeof apres.editeur === "string" && apres.editeur.includes("wm-fdl"),
    { editeur: String(apres.editeur).slice(0, 40), zone: apres.zone.slice(0, 40) },
  );
  ok("le titre du sujet est posé", apres.titre === "Jake Dalziel", apres.titre);
  ok("et il dit de relire", apres.dit.includes("Relis"), apres.dit);
  //  « Aucun robot ne poste la fiche de son personnage » : le joueur
  //  clique, le script écrit, LE JOUEUR ENVOIE.
  ok("rien n'a été envoyé", apres.envoye === false);
  ok("et la console est muette", erreurs.length === 0, erreurs);
  await p.close();
}

// ── 1 bis · venu de « Publier ma fiche », tout s'écrit seul ─────────
//
//  « Quand je clique sur publier ça me fait un sujet vide » — 30
//  décembre. Il fallait trouver un second bouton, sous la bannière.
{
  const { p, erreurs } = await monter({
    adresse: "/post?f=78&mode=newtopic&wm=fiche",
    html: POSTER({}),
  });
  await p.waitForTimeout(500);
  const vu = await p.evaluate(() => ({
    editeur: String(globalThis.__ecritDansEditeur ?? ""),
    titre: document.querySelector('input[name="subject"]')?.value ?? "",
    dit: (document.querySelector("[data-wm-fiche-resultat]")?.textContent ?? "").trim(),
    bouton: document.querySelector("[data-wm-fiche-ecrire]") !== null,
    envoye: globalThis.__envoye === true,
  }));
  ok(
    "PUBLIER DEPUIS LE CARNET REMPLIT LE SUJET SANS AUTRE CLIC, titre compris",
    vu.editeur.includes("wm-fdl") && vu.titre === "Jake Dalziel" && !vu.bouton &&
      vu.dit.includes("Envoyer"),
    { ...vu, editeur: vu.editeur.slice(0, 40) },
  );
  ok("et rien n'est envoyé à sa place", !vu.envoye && erreurs.length === 0, erreurs);
  await p.close();
}
{
  const { p } = await monter({
    adresse: "/post?f=78&mode=newtopic&wm=fiche",
    html: POSTER({ brouillon: "déjà écrit" }),
  });
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    bouton: document.querySelector("[data-wm-fiche-ecrire]") !== null,
  }));
  ok("un brouillon commencé attend le clic", vu.ecrit === null && vu.bouton, vu);
  await p.close();
}
{
  const { p } = await monter({
    adresse: "/post?f=78&mode=newtopic&wm=fiche",
    html: POSTER({}),
    laissez: false,
  });
  await p.waitForTimeout(400);
  const dit = await p.textContent("[data-wm-fiche-resultat]");
  ok("si elle ne peut pas être lue, on propose de la coller", dit.includes("colle"), dit);
  await p.close();
}

// ── 2 · là où il ne doit pas se poser ───────────────────────────────
console.log("\n── et là où il ne se pose pas ──");
for (
  const cas of [
    { quoi: "sur un autre forum", adresse: "/post?f=12&mode=newtopic" },
    { quoi: "en réponse à la fiche d'un autre", adresse: "/post?f=78&mode=reply&t=1028" },
    { quoi: "en édition d'un message", adresse: "/post?f=78&mode=editpost&p=15900" },
    { quoi: "sur la page du forum", adresse: "/f78-repertoires-liens-rp" },
    { quoi: "pour un invité", adresse: "/post?f=78&mode=newtopic", connecte: false },
    {
      quoi: "et sans éditeur, rien du tout",
      adresse: "/post?f=78&mode=newtopic",
      sansEditeur: true,
    },
  ]
) {
  const { p } = await monter({
    adresse: cas.adresse,
    connecte: cas.connecte ?? true,
    html: POSTER({ avecEditeur: cas.sansEditeur !== true }),
  });
  const vu = await presence(p);
  ok(cas.quoi + " : aucun bouton", vu.bouton === null, vu);
  await p.close();
}

// ── 3 · ce qu'il fait quand il ne peut pas lire la fiche ────────────
console.log("\n── quand la fiche ne se lit pas ──");
for (
  const cas of [
    { quoi: "la base refuse", fiche: null, laissez: true },
    { quoi: "pas de laissez-passer", fiche: FICHE, laissez: false },
    { quoi: "une fiche vide", fiche: "   ", laissez: true },
  ]
) {
  const { p } = await monter({
    adresse: "/post?f=78&mode=newtopic",
    html: POSTER({}),
    fiche: cas.fiche,
    laissez: cas.laissez,
  });
  await p.click("[data-wm-fiche-ecrire]");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => ({
    editeur: globalThis.__ecritDansEditeur ?? null,
    titre: document.querySelector('input[name="subject"]')?.value ?? "",
    dit: (document.querySelector("[data-wm-fiche-resultat]")?.textContent ?? "").trim(),
    //  ET LE BOUTON REDEVIENT CLIQUABLE : un bouton grisé après un
    //  refus passager laisse recharger la page pour seule issue.
    grise: document.querySelector("[data-wm-fiche-ecrire]")?.disabled === true,
  }));
  //  ON NE COLLE PAS UNE FICHE VIDE. Un modèle sans contenu posté dans
  //  le répertoire y reste, et personne ne saura qu'il attendait le
  //  carnet.
  ok(
    `${cas.quoi} : rien n'est collé, et ça renvoie au carnet`,
    vu.editeur === null && vu.titre === "" && vu.dit.includes("carnet de bord"),
    vu,
  );
  ok(`${cas.quoi} : le bouton reste cliquable`, vu.grise === false);
  await p.close();
}

// ── 4 · un brouillon commencé n'est pas écrasé ──────────────────────
console.log("\n── et le brouillon de quelqu'un ──");
{
  const { p } = await monter({
    adresse: "/post?f=78&mode=newtopic",
    html: POSTER({ brouillon: "je commence par une phrase", titre: "Ma fiche à moi" }),
  });
  await p.click("[data-wm-fiche-ecrire]");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => ({
    editeur: globalThis.__ecritDansEditeur ?? "",
    titre: document.querySelector('input[name="subject"]')?.value ?? "",
  }));
  ok(
    "la fiche se met À LA SUITE du brouillon",
    vu.editeur.startsWith("je commence par une phrase") && vu.editeur.includes("wm-fdl"),
    vu.editeur.slice(0, 60),
  );
  //  ON N'ÉCRASE PAS CE QUE LE JOUEUR A TAPÉ : il a peut-être écrit son
  //  titre avant de cliquer.
  ok("et le titre qu'il avait écrit reste", vu.titre === "Ma fiche à moi", vu.titre);
  await p.close();
}

// ── 5 · la fiche publiée, dans un message ───────────────────────────
console.log("\n── la fiche dans son message ──");
{
  const { p, erreurs } = await monter({
    adresse: "/t1-sa-fiche",
    html: SUJET(FICHE),
    large: 760,
  });
  const vu = await p.evaluate(() => {
    const r = (s) => {
      const e = document.querySelector(s);
      if (e === null) return null;
      const b = e.getBoundingClientRect();
      return {
        l: Math.round(b.width),
        h: Math.round(b.height),
        x: Math.round(b.left),
        y: Math.round(b.top),
      };
    };
    const liens = document.querySelector(".wm-fdl__liens");
    return {
      portrait: r(".wm-fdl__portrait"),
      qui: r(".wm-fdl__qui"),
      champs: r(".wm-fdl__champs"),
      colonne: r(".wm-fdl__colonne"),
      colonnes: liens === null ? "" : getComputedStyle(liens).gridTemplateColumns,
      //  AUCUN `<p>` DANS LE MODÈLE : c'est la seule défense contre
      //  `#modernbb .postbody .content p`, qui gagne contre une règle
      //  à un identifiant et une classe.
      paragraphes: document.querySelectorAll(".wm-fdl p").length,
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
      //  LE CRÉDIT EST POSÉ SUR L'IMAGE, pas sous le texte : « image &
      //  crédit » vont ensemble.
      credit: (() => {
        const c = document.querySelector(".wm-fdl__lien-credit");
        const i = document.querySelector(".wm-fdl__lien-cadre img");
        if (c === null || i === null) return null;
        const bc = c.getBoundingClientRect(), bi = i.getBoundingClientRect();
        return bc.bottom <= bi.bottom + 1 && bc.top >= bi.top - 1;
      })(),
      //  LA CHRONOLOGIE : les dates partagent un bord, ET ce bord est
      //  décalé du point de départ du moment — le trait et ses points
      //  sont à gauche. Sans la feuille, les deux bords coïncident.
      chrono: (() => {
        const m = [...document.querySelectorAll(".wm-fdl__moment")];
        const q = [...document.querySelectorAll(".wm-fdl__quand")];
        if (m.length < 2 || q.length < 2) return null;
        const g = (e) => Math.round(e.getBoundingClientRect().left);
        return { meme: g(q[0]) === g(q[1]), retrait: g(q[0]) - g(m[0]) };
      })(),
      //  UNE ICÔNE EST UN DESSIN : son `::before` a une taille et un
      //  masque. Sans la feuille, c'est un `span` vide de 0 px.
      icone: (() => {
        const i = document.querySelector(".wm-fdl__champ .wm-fdl__ic");
        if (i === null) return null;
        const avant = getComputedStyle(i, "::before");
        return {
          l: Math.round(i.getBoundingClientRect().width),
          masque: (avant.maskImage ?? avant.webkitMaskImage ?? "").startsWith("url("),
        };
      })(),
      //  LES NOMBRES SEULS DANS UNE BULLE : ronde, et pas plus étroite
      //  qu'elle n'est haute.
      bulle: (() => {
        const b = document.querySelector(".wm-fdl__groupe-titre .wm-fdl__bulle");
        if (b === null) return null;
        const r2 = b.getBoundingClientRect();
        return { rond: getComputedStyle(b).borderRadius, carre: r2.width >= r2.height - 1 };
      })(),
      //  UN TEXTE LONG DÉFILE DANS SA HAUTEUR.
      defile: (() => {
        const d = [...document.querySelectorAll(".wm-fdl__date-dit")]
          .find((e) => e.scrollHeight > e.clientHeight + 2);
        return d !== undefined && getComputedStyle(d).overflowY === "auto";
      })(),
    };
  });

  ok("la fiche tient dans la colonne du message", !vu.deborde, vu);
  ok("le modèle n'emploie aucun <p>", vu.paragraphes === 0, { paragraphes: vu.paragraphes });
  ok(
    "les liens sont sur deux colonnes, comme le réglage le dit",
    vu.colonnes.split(" ").length === 2,
    vu.colonnes,
  );
  //  LE PORTRAIT ET LE NOM CÔTE À CÔTE, dans le bandeau.
  ok(
    "le portrait et le nom sont côte à côte",
    vu.portrait !== null && vu.qui !== null && vu.qui.x >= vu.portrait.x + vu.portrait.l,
    { portrait: vu.portrait, qui: vu.qui },
  );
  //  « une colonne avec les infos de la fiche avec une hauteur fixe et
  //  l'autre avec tous les chiffres » — 26 décembre, plus tard (remplace
  //  « la carte dresseur peut prendre toute la largeur »).
  ok(
    "les infos à gauche, en hauteur bornée, et les chiffres à droite",
    vu.champs !== null && vu.colonne !== null &&
      vu.colonne.x >= vu.champs.x + vu.champs.l && Math.abs(vu.colonne.y - vu.champs.y) <= 1 &&
      vu.champs.h <= 380, //  340 de contenu, plus son rembourrage
    { champs: vu.champs, colonne: vu.colonne },
  );
  ok("le crédit est posé SUR l'image", vu.credit === true, vu.credit);
  ok(
    "les dates s'alignent, en retrait du trait de la chronologie",
    vu.chrono !== null && vu.chrono.meme && vu.chrono.retrait >= 20,
    vu.chrono,
  );
  ok(
    "une icône se dessine : une boîte et un masque",
    vu.icone !== null && vu.icone.l >= 20 && vu.icone.masque,
    vu.icone,
  );
  ok(
    "un nombre seul est dans une bulle ronde",
    vu.bulle !== null && vu.bulle.carre && vu.bulle.rond !== "0px",
    vu.bulle,
  );
  ok("un moment trop long défile dans sa hauteur", vu.defile === true);
  ok("et la console est muette", erreurs.length === 0, erreurs);
  await p.close();
}

// ── 5 bis · les onglets ─────────────────────────────────────────────
//
//  « propose une fiche avec onglets, une fiche sans onglet. Une fiche
//  avec l'identité puis deux onglets liens & rps » — 24 décembre.
console.log("\n── les onglets ──");
const ceQuOnVoit = (p) =>
  p.evaluate(() => {
    const vis = (s) => {
      const e = document.querySelector(s);
      return e !== null && e.getClientRects().length > 0 &&
        getComputedStyle(e).visibility !== "hidden";
    };
    return {
      vivante: document.querySelector(".wm-fdl")?.classList.contains("wm-fdl--vivante") ??
        false,
      barre: vis(".wm-fdl__onglets"),
      roles: document.querySelector(".wm-fdl__onglets")?.getAttribute("role") ?? null,
      liens: vis('[data-wm-panneau="liens"]'),
      rp: vis('[data-wm-panneau="rp"]'),
      identite: vis('[data-wm-panneau="identite"]'),
      fixe: vis(".wm-fdl__fixe"),
      choisi: document.querySelector('[aria-selected="true"]')?.getAttribute("data-wm-vers") ??
        null,
      adresse: location.hash,
    };
  });
{
  const { p, erreurs } = await monter({
    adresse: "/t1-sa-fiche",
    html: SUJET(FICHE),
    large: 760,
  });
  const avant = await ceQuOnVoit(p);
  ok("le module allume la fiche, et la barre apparaît", avant.vivante && avant.barre, avant);
  ok("la barre est une liste d'onglets pour un lecteur d'écran", avant.roles === "tablist");
  ok(
    "l'onglet choisi dans le carnet s'ouvre, l'autre se cache",
    avant.choisi === "liens" && avant.liens && !avant.rp,
    avant,
  );
  ok("l'identité reste en haut, hors des onglets", avant.fixe, avant);
  await p.click('[data-wm-vers="rp"]');
  const apres = await ceQuOnVoit(p);
  ok(
    "un clic sur RP montre les RP et cache les liens",
    apres.rp && !apres.liens && apres.choisi === "rp",
    apres,
  );
  ok("et l'adresse le retient, pour envoyer la fiche ouverte", apres.adresse === "#fiche-rp");
  await p.focus('[data-wm-vers="rp"]');
  await p.keyboard.press("ArrowRight");
  const clavier = await ceQuOnVoit(p);
  ok("les flèches tournent d'un onglet à l'autre", clavier.choisi === "liens" && clavier.liens);
  ok("et la console est muette", erreurs.length === 0, erreurs);
  await p.close();
}
{
  //  UNE ANCRE OUVRE SA PARTIE, même si le joueur en a choisi une autre.
  const { p } = await monter({
    adresse: "/t1-sa-fiche#fiche-rp",
    html: SUJET(FICHE),
    large: 760,
  });
  const vu = await ceQuOnVoit(p);
  ok("#fiche-rp ouvre la fiche sur ses RP", vu.choisi === "rp" && vu.rp && !vu.liens, vu);
  await p.close();
}
{
  const { p } = await monter({
    adresse: "/t1-sa-fiche",
    html: SUJET(EN_TROIS_ONGLETS),
    large: 760,
  });
  const vu = await ceQuOnVoit(p);
  ok(
    "en trois onglets, l'identité est un onglet comme les autres",
    vu.choisi === "liens" && !vu.identite && !vu.fixe,
    vu,
  );
  //  LA PASTILLE À CHEVAL SUR LE BANDEAU : elle commence avant qu'il
  //  ne finisse.
  const cheval = await p.evaluate(() => {
    const b = document.querySelector(".wm-fdl__bandeau").getBoundingClientRect();
    const o = document.querySelector(".wm-fdl__onglets").getBoundingClientRect();
    return o.top < b.bottom && o.bottom > b.bottom;
  });
  ok("et la pastille est posée à cheval sur le bandeau", cheval);
  await p.close();
}
{
  //  SANS LE MODULE, TOUT SE LIT : la page n'a pas de script.
  const nu = await nav.newPage({ viewport: { width: 760, height: 1000 } });
  await nu.route(
    "**/*",
    (r) =>
      /\.(png|jpe?g)$/.test(new URL(r.request().url()).pathname)
        ? r.fulfill({
          contentType: "image/svg+xml",
          body: "<svg xmlns='http://www.w3.org/2000/svg'/>",
        })
        : r.fulfill({ contentType: "text/html; charset=utf-8", body: SUJET(FICHE) }),
  );
  await nu.goto("http://wild-mystery.test/t1-sans-script");
  const vu = await ceQuOnVoit(nu);
  ok(
    "sans JavaScript, la barre est cachée et les deux parties se lisent",
    !vu.vivante && !vu.barre && vu.liens && vu.rp && vu.fixe,
    vu,
  );
  await nu.close();
}
{
  const { p } = await monter({ adresse: "/t1-sa-fiche", html: SUJET(SANS_ONGLET), large: 760 });
  const vu = await ceQuOnVoit(p);
  const blocs = await p.evaluate(() =>
    [".wm-fdl__bloc--identite", ".wm-fdl__bloc--liens", ".wm-fdl__bloc--rp"].every((s) =>
      (document.querySelector(s)?.getClientRects().length ?? 0) > 0
    )
  );
  ok("sans onglet, rien à allumer et tout se lit", !vu.barre && blocs, vu);
  await p.close();
}
{
  //  UN SEUL ONGLET N'EN EST PAS UN (0172) : « Si y'a qu'un onglet, ça
  //  sert à rien d'en faire un onglet visuellement, tu marques
  //  simplement la section ». Une fiche postée avant porte encore une
  //  barre d'un seul onglet : le module ne l'allume pas.
  const SEUL =
    '<div class="wm-fdl wm-fdl--identite-onglets wm-fdl--lac" data-wm-onglet="liens">' +
    '<div class="wm-fdl__onglets"><span class="wm-fdl__onglet" data-wm-vers="journal">' +
    "<span>Journal</span></span></div>" +
    '<div class="wm-fdl__corps"><div class="wm-fdl__panneau" data-wm-panneau="journal">' +
    '<div class="wm-fdl__bloc wm-fdl__bloc--journal"><div class="wm-fdl__titre">' +
    "<span>Mon journal</span></div>" +
    '<ol class="wm-fdl__journal wm-fdl__journal--relie"><li class="wm-fdl__page">' +
    '<span class="wm-fdl__quand">Jour 1</span></li></ol></div></div></div></div>';
  const { p } = await monter({ adresse: "/t1-sa-fiche", html: SUJET(SEUL), large: 760 });
  const vu = await ceQuOnVoit(p);
  const journal = await p.evaluate(() =>
    (document.querySelector('[data-wm-panneau="journal"]')?.getClientRects().length ?? 0) > 0
  );
  ok(
    "un seul onglet : pas de barre, la partie se lit avec son titre",
    !vu.vivante && !vu.barre && journal,
    { ...vu, journal },
  );
  await p.close();
}

// ── 6 · une et trois colonnes, cartes et liste ──────────────────────
console.log("\n── une, deux, trois colonnes ──");
for (const combien of [1, 3]) {
  const { p } = await monter({
    adresse: "/t1-sa-fiche",
    html: SUJET(FICHE.replaceAll("wm-fdl__liens--2", `wm-fdl__liens--${combien}`)),
    large: 760,
  });
  const colonnes = await p.evaluate(() =>
    getComputedStyle(document.querySelector(".wm-fdl__liens")).gridTemplateColumns.split(" ")
      .length
  );
  ok(`« ${combien} par ligne » donne ${combien} colonne(s)`, colonnes === combien, colonnes);
  await p.close();
}
{
  //  EN LISTE, l'image se cache ; avec l'image ronde, elle revient en
  //  rond et petite.
  const liste = FICHE.replaceAll("wm-fdl__liens--cartes", "wm-fdl__liens--liste");
  for (const ronde of [false, true]) {
    const { p } = await monter({
      adresse: "/t1-sa-fiche",
      html: SUJET(
        ronde
          ? liste.replaceAll(
            "wm-fdl__liens--liste",
            "wm-fdl__liens--liste wm-fdl__liens--ronde",
          )
          : liste,
      ),
      large: 760,
    });
    const vu = await p.evaluate(() => {
      const i = document.querySelector(".wm-fdl__lien-cadre img");
      if (i === null) return null;
      const b = i.getBoundingClientRect();
      return { l: Math.round(b.width), rond: getComputedStyle(i).borderRadius };
    });
    if (ronde) {
      ok(
        "en liste avec l'image ronde : une pastille de 32 px",
        vu !== null && vu.l === 32 && vu.rond === "50%",
        vu,
      );
    } else {
      ok("en liste, l'image ne s'affiche pas", vu !== null && vu.l === 0, vu);
    }
    await p.close();
  }
}

// ── 7 · le téléphone ────────────────────────────────────────────────
console.log("\n── à 390 de large ──");
{
  const { p } = await monter({ adresse: "/t1-sa-fiche", html: SUJET(FICHE), large: 390 });
  const vu = await p.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > innerWidth + 1,
    //  TROIS COLONNES DANS 320 PX NE SONT PAS TROIS COLONNES, ce sont
    //  trois mots par ligne. La règle de repli écoute la LARGEUR DE LA
    //  FICHE (`@container`), pas celle de l'écran.
    colonnes: getComputedStyle(document.querySelector(".wm-fdl__liens"))
      .gridTemplateColumns.split(" ").length,
    identite: getComputedStyle(document.querySelector(".wm-fdl__identite"))
      .gridTemplateColumns.split(" ").length,
  }));
  ok("rien ne déborde", !vu.deborde, vu);
  ok("les liens repassent en une colonne", vu.colonnes === 1, vu.colonnes);
  ok("l'identité aussi", vu.identite === 1, vu.identite);
  await p.close();
}

// ── la fiche publiée, sur son sujet ──────────────────────────────────
//
//  « il ne détecte pas que ma fiche de liens est publiée et ne
//  l'actualise pas » ; « on peut faire un bouton sinon pour actualiser
//  la fiche ? » — 23 décembre, /t1039.

/*  LE SUJET DE LA FICHE, réduit à ce que la page lit : le fil d'Ariane
    (jamais le menu, qui liste f78 partout), le premier message, son
    auteur dans `.postprofile-name`, et la fiche dans `.content`. */
const SUJET_PUBLIE = (
  { auteur = 4, forum = "/f78-repertoires-liens-rp", fiche = FICHE } = {},
) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Jake Dalziel</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<nav class="wm-sujet__ariane"><a href="/c1-premiers-pas">Premiers pas</a><a href="${forum}">Répertoires</a></nav>
<div class="post" id="p15876">
  <div class="postprofile"><div class="postprofile-name"><a href="/u${auteur}">Jake Dalziel</a></div></div>
  <div class="postbody"><div class="content">${fiche}</div></div>
</div>
<div class="post" id="p15890">
  <div class="postprofile"><div class="postprofile-name"><a href="/u5">Erin Kavanagh</a></div></div>
  <div class="postbody"><div class="content">Une réponse.</div></div>
</div>
</div></div></body></html>`;

const ceQuiSePose = (p) =>
  p.evaluate(() => {
    const b = document.querySelector("[data-wm-fiche-actualiser]");
    return {
      bouton: b === null ? null : (b.textContent ?? "").trim(),
      vers: b?.getAttribute("href") ?? null,
      dit: (document.querySelector("[data-wm-fiche-publiee-dit]")?.textContent ?? "").trim(),
      sousLePremier: b !== null && b.closest("#p15876") !== null &&
        b.closest(".content") === null,
      combien: document.querySelectorAll("[data-wm-fiche-actualiser]").length,
    };
  });

console.log("\n── la fiche publiée, sur son sujet ──");
{
  const { p, erreurs, appels } = await monter({
    adresse: "/t1039-jake-dalziel",
    html: SUJET_PUBLIE(),
    etat: { sujetId: null, messageId: null, publieLe: null, aChange: false },
  });
  await p.waitForTimeout(250);
  const vu = await ceQuiSePose(p);
  const retrouvee = appels.find((a) => a.fonction === "fiche_retrouvee");
  ok(
    "SA FICHE INCONNUE DU CARNET SE RETROUVE : le sujet et le message lui sont donnés",
    retrouvee?.corps?.p?.sujetId === 1039 && retrouvee?.corps?.p?.messageId === 15876 &&
      retrouvee?.corps?.p?.forumUserId === 4 && appels.length === 1,
    appels,
  );
  ok(
    "LE BOUTON « ACTUALISER MA FICHE » SE POSE SOUS LE PREMIER MESSAGE, hors du texte",
    vu.bouton === "Actualiser ma fiche" && vu.sousLePremier && vu.combien === 1,
    vu,
  );
  ok(
    "il rouvre l'édition de CE message, avec le drapeau de la fiche",
    vu.vers === "/post?p=15876&mode=editpost&wm=fiche",
    vu.vers,
  );
  ok(
    "ET IL NE LA DIT PAS À JOUR : le carnet ne sait pas quelle version est en ligne",
    /a changé/.test(vu.dit),
    vu.dit,
  );
  ok("aucune erreur", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p, appels, demandes } = await monter({
    adresse: "/t1039-jake-dalziel",
    html: SUJET_PUBLIE(),
    moi: 5,
  });
  await p.waitForTimeout(250);
  const vu = await ceQuiSePose(p);
  ok(
    "UN AUTRE MEMBRE QUI LIT LA FICHE NE DÉCLARE RIEN et ne voit pas de bouton",
    vu.combien === 0 && appels.length === 0 && demandes() === 0,
    { vu, appels, demandes: demandes() },
  );
  await p.close();
}

{
  const { p, appels } = await monter({
    adresse: "/t1040-une-presentation",
    html: SUJET_PUBLIE({ forum: "/f7-presentations" }),
  });
  await p.waitForTimeout(250);
  ok(
    "hors du forum des fiches, rien ne se pose",
    (await ceQuiSePose(p)).combien === 0 && appels.length === 0,
    appels,
  );
  await p.close();
}

{
  const { p, appels } = await monter({
    adresse: "/t1039-jake-dalziel",
    html: SUJET_PUBLIE(),
    etat: { sujetId: 1039, messageId: 15876, publieLe: "2026-12-20T10:00:00Z", aChange: true },
  });
  await p.waitForTimeout(250);
  const vu = await ceQuiSePose(p);
  ok(
    "UNE FICHE DÉJÀ CONNUE N'EST PAS REDÉCLARÉE, et le bouton propose de l'actualiser",
    appels.length === 0 && vu.bouton === "Actualiser ma fiche" && /a changé/.test(vu.dit),
    { appels, vu },
  );
  await p.close();
}

{
  const { p, appels } = await monter({
    adresse: "/t1039-jake-dalziel",
    html: SUJET_PUBLIE(),
    etat: { sujetId: 1039, messageId: 15876, publieLe: "2026-12-20T10:00:00Z", aChange: true },
    envoi: Date.now(),
  });
  await p.waitForTimeout(250);
  const vu = await ceQuiSePose(p);
  const reste = await p.evaluate(() => sessionStorage.getItem("wm.fiche.envoyee"));
  ok(
    "EN REVENANT D'UN ENVOI, LA FICHE EST DITE PUBLIÉE ET À JOUR",
    appels.length === 1 && appels[0].fonction === "fiche_est_publiee" &&
      appels[0].corps?.p?.messageId === 15876 && /à jour/.test(vu.dit) && reste === null,
    { appels, vu, reste },
  );
  await p.close();
}

console.log("\n── l'édition demandée par « Actualiser » ──");
{
  const { p, erreurs } = await monter({
    adresse: "/post?p=15876&mode=editpost&wm=fiche",
    html: POSTER({
      //  LA RACINE D'UNE FICHE PUBLIÉE DEPUIS LA 0158 porte plusieurs
      //  classes. Le banc écrivait `class="wm-fdl"` seule, et passait
      //  pendant que les vraies fiches n'étaient jamais remplacées (27 déc.).
      brouillon: '<div class="wm-fdl wm-fdl--identite-onglets wm-fdl--lac">' +
        "<div>l'ancienne fiche</div></div>\n[i]Un mot à moi.[/i]",
      titre: "Jake Dalziel",
    }),
  });
  await p.waitForTimeout(250);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    dit: (document.querySelector("[data-wm-fiche-actualisation]")?.textContent ?? "").trim(),
    envoye: globalThis.__envoye,
  }));
  ok(
    "LA FICHE À JOUR REMPLACE L'ANCIENNE, garde ce qui est écrit autour, et rien n'est envoyé",
    vu.ecrit === `${FICHE}\n[i]Un mot à moi.[/i]` && vu.envoye === false &&
      /Relis-la, et envoie/.test(vu.dit),
    vu,
  );
  await p.click('#postingbox input[type="submit"]');
  const retenu = await p.evaluate(() => sessionStorage.getItem("wm.fiche.envoyee"));
  ok(
    "ET L'ENVOI EST RETENU pour que le sujet la dise à jour",
    /^\d+$/.test(retenu ?? ""),
    retenu,
  );
  ok("aucune erreur", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p } = await monter({
    adresse: "/post?p=15876&mode=editpost&wm=fiche",
    html: POSTER({ brouillon: "Un message qui n'est pas une fiche." }),
  });
  await p.waitForTimeout(250);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    dit: (document.querySelector("[data-wm-fiche-actualisation]")?.textContent ?? "").trim(),
  }));
  ok(
    "UN MESSAGE SANS FICHE N'EST PAS RÉÉCRIT, même avec le drapeau",
    vu.ecrit === null && /ne contient pas ta fiche/.test(vu.dit),
    vu,
  );
  await p.close();
}

{
  const { p } = await monter({
    adresse: "/post?p=15876&mode=editpost",
    html: POSTER({ brouillon: "Une faute à corriger." }),
  });
  await p.waitForTimeout(250);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    note: document.querySelector("[data-wm-fiche-actualisation]") !== null,
  }));
  ok(
    "UNE ÉDITION SANS LE DRAPEAU N'EST PAS TOUCHÉE",
    vu.ecrit === null && !vu.note,
    vu,
  );
  await p.close();
}

{
  const { p } = await monter({
    adresse: "/post?p=15876&mode=editpost&wm=fiche",
    html: POSTER({ brouillon: "Ma fiche d'avant." }),
    fiche: null,
  });
  await p.waitForTimeout(250);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    dit: (document.querySelector("[data-wm-fiche-actualisation]")?.textContent ?? "").trim(),
  }));
  ok(
    "SI LA FICHE NE SE LIT PAS, LE MESSAGE N'EST PAS EFFACÉ, et la page le dit",
    vu.ecrit === null && /pas été touché/.test(vu.dit),
    vu,
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
//  L'ARBRE GÉNÉALOGIQUE (0209) — l'onglet « Famille », ajouté à la lecture
//
//  « Ce serait cool de rajouter la possibilité de faire un arbre
//  généalogique dans la fiche de liens » — 30 décembre, sur maquettes
//  validées. La fiche publiée ne le porte pas : le script l'ajoute quand
//  `arbre_de` répond. Une fiche déjà postée le gagne donc sans être
//  republiée.
// ════════════════════════════════════════════════════════════════════
const PERSONNE = (nom, generation, etiquette, cote = "", plus = {}) => ({
  nom,
  generation,
  etiquette,
  cote,
  image: "",
  cible: null,
  aUnArbre: false,
  parti: false,
  ...plus,
});
const ARBRE_DE_JAKE = {
  pseudo: "Jake Dalziel",
  avatar: "",
  personnes: [
    PERSONNE("Albert Dalziel", -2, "grand-père", "Côté père", { parti: true }),
    PERSONNE("Margot Dalziel", -2, "grand-mère", "Côté père"),
    PERSONNE("Yves Lune", -2, "grand-père", "Côté mère"),
    PERSONNE("Henri Dalziel", -1, "père", "Côté père"),
    PERSONNE("Claire Lune", -1, "mère", "Côté mère"),
    PERSONNE("Erin Kavanagh", 0, "demi-sœur", "Fratrie", { cible: 5, aUnArbre: true }),
    PERSONNE("Xaden Dalziel", 0, "frère", "Fratrie"),
    ...Array.from(
      { length: 12 },
      (_, i) => PERSONNE(`Cousin ${i + 1}`, 0, "cousin", "Cousins"),
    ),
    PERSONNE("Tim Dalziel", 1, "fils"),
  ],
};
const ARBRE_D_ERIN = {
  pseudo: "Erin Kavanagh",
  avatar: "",
  personnes: [PERSONNE("Moira Kavanagh", -1, "mère", "", { cible: 6 })],
};
const FAMILLE_DE_JAKE = {
  noeuds: [
    { forumUserId: 4, pseudo: "Jake Dalziel", avatar: "", aUnArbre: true, pas: 0 },
    { forumUserId: 5, pseudo: "Erin Kavanagh", avatar: "", aUnArbre: true, pas: 1 },
    { forumUserId: 6, pseudo: "Moira Kavanagh", avatar: "", aUnArbre: false, pas: 2 },
    { forumUserId: 7, pseudo: "Nora Vasquez", avatar: "", aUnArbre: false, pas: 1 },
  ],
  traits: [
    { de: 4, vers: 5, etiquette: "demi-sœur", generation: 0 },
    { de: 5, vers: 4, etiquette: "demi-frère", generation: 0 },
    { de: 5, vers: 6, etiquette: "mère", generation: -1 },
    { de: 7, vers: 4, etiquette: "cousin", generation: 0 },
  ],
};

{
  const { p, erreurs } = await monter({
    adresse: "/t1-sa-fiche",
    html: SUJET_PUBLIE(),
    arbres: { 4: ARBRE_DE_JAKE, 5: ARBRE_D_ERIN },
    famille: FAMILLE_DE_JAKE,
  });
  await p.waitForSelector('.wm-fdl__onglet[data-wm-vers="famille"]', { timeout: 4000 }).catch(
    () => {},
  );
  const avant = await p.evaluate(() => ({
    onglets: [...document.querySelectorAll(".wm-fdl__onglet")].map((o) => o.dataset.wmVers),
    ouvert: document.querySelector(".wm-fdl")?.dataset.wmOuvert,
    famille: document.querySelector('[data-wm-panneau="famille"]')?.hidden,
    role: document.querySelector('.wm-fdl__onglet[data-wm-vers="famille"]')?.getAttribute(
      "role",
    ),
  }));
  ok(
    "UNE FICHE DÉJÀ POSTÉE GAGNE L'ONGLET « FAMILLE », avant les RP, fermé, sans changer ce qu'on lisait",
    JSON.stringify(avant.onglets) === '["liens","famille","rp"]' && avant.ouvert === "liens" &&
      avant.famille === true && avant.role === "tab",
    avant,
  );
  await p.click('.wm-fdl__onglet[data-wm-vers="famille"]');
  const vu = await p.evaluate(() => {
    const pan = document.querySelector('[data-wm-panneau="famille"]');
    const gens = [...pan.querySelectorAll(".wm-arbre__generation")];
    return {
      ouvert: !pan.hidden,
      liens: document.querySelector('[data-wm-panneau="liens"]')?.hidden,
      rangees: gens.map((g) => g.querySelector(".wm-fdl__groupe-titre")?.textContent),
      cotes: [...gens[0].querySelectorAll(".wm-arbre__cote-titre")].map((c) => c.textContent),
      lui: pan.querySelector(".wm-arbre__personne--lui .wm-arbre__nom")?.textContent,
      parti: pan.querySelector(".wm-arbre__personne--parti .wm-arbre__nom")?.textContent,
      serree: gens.map((g) => g.classList.contains("wm-arbre__generation--serree")),
      plus: pan.querySelector(".wm-arbre__plus")?.textContent,
      caches: pan.querySelectorAll(".wm-arbre__personne[hidden]").length,
      membre: pan.querySelector('.wm-arbre__nom a[href="/u5"]')?.textContent,
      vues: [...pan.querySelectorAll(".wm-arbre__vue")].map((b) =>
        b.getAttribute("aria-selected")
      ),
    };
  });
  ok(
    "L'ARBRE SE RANGE PAR GÉNÉRATION ET PAR CÔTÉ, avec lui au milieu de sa fratrie",
    vu.ouvert && vu.liens === true &&
      JSON.stringify(vu.rangees) === '["Grands-parents","Parents","Sa génération","Enfants"]' &&
      JSON.stringify(vu.cotes) === '["Côté père","Côté mère"]' && vu.lui === "Jake Dalziel" &&
      vu.parti === "Albert Dalziel †" && vu.membre === "Erin Kavanagh",
    vu,
  );
  ok(
    "UNE GÉNÉRATION CHARGÉE SE SERRE, et la fin des cousins se replie derrière « + 4 »",
    JSON.stringify(vu.serree) === "[false,false,true,false]" && vu.plus === "+ 4" &&
      vu.caches === 4,
    vu,
  );
  await p.click(".wm-arbre__plus");
  const deplie = await p.evaluate(() => ({
    caches: document.querySelectorAll('[data-wm-panneau="famille"] .wm-arbre__personne[hidden]')
      .length,
    plus: document.querySelector(".wm-arbre__plus") !== null,
  }));
  ok("« + 4 » DÉPLIE LE RESTE SUR PLACE", deplie.caches === 0 && !deplie.plus, deplie);

  //  ── LA VUE RELIÉE ─────────────────────────────────────────────
  await p.click('.wm-arbre__vue[data-wm-vue="famille"]');
  const clan = await p.evaluate(() => {
    const pan = document.querySelector('[data-wm-panneau="famille"]');
    return {
      noeuds: pan.querySelectorAll(".wm-clan__noeud").length,
      pleins: pan.querySelectorAll(".wm-clan__trait:not(.wm-clan__trait--doute)").length,
      doutes: pan.querySelectorAll(".wm-clan__trait--doute").length,
      mots: [...pan.querySelectorAll(".wm-clan__mot")].map((t) => t.childNodes[0].textContent),
      bulles: [...pan.querySelectorAll(".wm-clan__mot title")].map((t) => t.textContent),
      svg: getComputedStyle(pan.querySelector(".wm-clan")).display,
      lignes: getComputedStyle(pan.querySelector(".wm-clan__lignes")).display,
      vues: [...pan.querySelectorAll(".wm-arbre__vue")].map((b) =>
        b.getAttribute("aria-selected")
      ),
    };
  });
  ok(
    "LA VUE RELIÉE MONTRE LES JOUÉS : plein quand les deux l'ont dit, pointillé sinon",
    clan.noeuds === 4 && clan.pleins === 1 && clan.doutes === 2 &&
      clan.mots.includes("demi-sœur") &&
      clan.mots.includes("cousin") && clan.bulles.includes("« cousin » selon Nora Vasquez") &&
      clan.svg === "block" && clan.lignes === "none" &&
      JSON.stringify(clan.vues) === '["false","true"]',
    clan,
  );
  //  UN CLIC SUR ERIN OUVRE SON ARBRE, ET ON REVIENT.
  await p.click(".wm-clan__noeud--ouvrable");
  await p.waitForSelector(".wm-arbre__retour", { timeout: 3000 }).catch(() => {});
  const chez = await p.evaluate(() => ({
    chez: document.querySelector(".wm-arbre__chez")?.textContent,
    noms: [...document.querySelectorAll('[data-wm-panneau="famille"] .wm-arbre__nom')].map((
      n,
    ) => n.textContent),
  }));
  await p.click(".wm-arbre__retour").catch(() => {});
  const revenu = await p.evaluate(() =>
    document.querySelector(
      '[data-wm-panneau="famille"] .wm-arbre__personne--lui .wm-arbre__nom',
    )?.textContent
  );
  ok(
    "UN CLIC SUR UN PERSONNAGE QUI A SON ARBRE L'OUVRE ICI, et « Revenir » ramène celui de la fiche",
    chez.chez === "L'arbre de Erin Kavanagh" && chez.noms.includes("Moira Kavanagh") &&
      revenu === "Jake Dalziel" && erreurs.length === 0,
    { chez, revenu, erreurs },
  );
  if (Deno.args.includes("--photo")) {
    await p.click('.wm-fdl__onglet[data-wm-vers="famille"]');
    for (const theme of ["clair", "sombre"]) {
      await p.evaluate(
        (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
        theme,
      );
      await p.click('.wm-arbre__vue[data-wm-vue="arbre"]');
      await (await p.$('[data-wm-panneau="famille"]')).screenshot({
        path: `${R}apercu-arbre-${theme}.png`,
      });
      await p.click('.wm-arbre__vue[data-wm-vue="famille"]');
      await (await p.$('[data-wm-panneau="famille"]')).screenshot({
        path: `${R}apercu-famille-${theme}.png`,
      });
    }
    console.log("photo : apercu-arbre-*.png, apercu-famille-*.png");
  }
  await p.close();
}

{
  //  AU TÉLÉPHONE, LA VUE RELIÉE PASSE EN LIGNES.
  const { p } = await monter({
    adresse: "/t1-sa-fiche",
    html: SUJET_PUBLIE(),
    large: 390,
    arbres: { 4: ARBRE_DE_JAKE },
    famille: FAMILLE_DE_JAKE,
  });
  await p.waitForSelector('.wm-fdl__onglet[data-wm-vers="famille"]', { timeout: 4000 }).catch(
    () => {},
  );
  await p.click('.wm-fdl__onglet[data-wm-vers="famille"]');
  await p.click('.wm-arbre__vue[data-wm-vue="famille"]');
  const vu = await p.evaluate(() => {
    const pan = document.querySelector('[data-wm-panneau="famille"]');
    return {
      svg: getComputedStyle(pan.querySelector(".wm-clan")).display,
      lignes: [...pan.querySelectorAll(".wm-clan__liste li")].map((l) => l.textContent),
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });
  ok(
    "AU TÉLÉPHONE, LA VUE RELIÉE SE LIT EN LIGNES, sans déborder",
    vu.svg === "none" && vu.lignes[0] === "Demi-sœur : Erin Kavanagh" &&
      vu.lignes.includes("Dans l'arbre de Erin Kavanagh : Moira Kavanagh, mère") && !vu.deborde,
    vu,
  );
  await p.close();
}

{
  //  SANS ARBRE, LA FICHE NE CHANGE PAS.
  const { p, arbresDemandes } = await monter({ adresse: "/t1-sa-fiche", html: SUJET_PUBLIE() });
  await p.waitForTimeout(500);
  const vu = await p.evaluate(() => ({
    onglets: [...document.querySelectorAll(".wm-fdl__onglet")].map((o) => o.dataset.wmVers),
  }));
  ok(
    "SANS ARBRE, LA FICHE NE CHANGE PAS — et la question a bien été posée pour l'auteur du message",
    JSON.stringify(vu.onglets) === '["liens","rp"]' &&
      arbresDemandes.includes(4),
    { vu, arbresDemandes },
  );
  await p.close();
}

// ── les contrastes, chaque teinte dans les deux thèmes (31 décembre) ─
{
  const mesurer = (p) =>
    p.evaluate(() => {
      const toile = document.createElement("canvas").getContext("2d", {
        willReadFrequently: true,
      });
      const lireCouleur = (c) => {
        toile.clearRect(0, 0, 1, 1);
        toile.fillStyle = c;
        toile.fillRect(0, 0, 1, 1);
        return [...toile.getImageData(0, 0, 1, 1).data];
      };
      const poser = (haut, bas) => {
        const a = haut[3] / 255;
        return [0, 1, 2].map((i) => haut[i] * a + bas[i] * (1 - a)).concat(255);
      };
      const lum = (c) => {
        const [r, v, b] = c.slice(0, 3).map((x) => {
          const y = x / 255;
          return y <= 0.04045 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * v + 0.0722 * b;
      };
      const pauvres = [];
      for (const e of document.querySelectorAll(".wm-fdl *")) {
        const mot = [...e.childNodes].filter((n) => n.nodeType === 3)
          .map((n) => n.data.trim()).join("");
        if (mot === "" || e.getClientRects().length === 0) continue;
        const piles = [];
        for (let x = e; x !== null; x = x.parentElement) {
          //  SUR UNE IMAGE, on mesure le pire : une image toute blanche,
          //  sous le voile du bandeau.
          if (x.matches(".wm-fdl__bandeau--sur-image")) {
            const voile = getComputedStyle(x, "::after");
            const dit = voile.backgroundImage.match(/rgba?\([^)]*\)/)?.[0] ??
              voile.backgroundColor;
            piles.push(lireCouleur(dit), [255, 255, 255, 255]);
            break;
          }
          const f = lireCouleur(getComputedStyle(x).backgroundColor);
          if (f[3] > 0) piles.push(f);
          if (f[3] === 255) break;
        }
        let fond = [255, 255, 255, 255];
        for (const f of piles.reverse()) fond = poser(f, fond);
        const s = getComputedStyle(e);
        const encre = poser(lireCouleur(s.color), fond);
        const [a, b] = [lum(encre), lum(fond)].sort((x, y) => y - x);
        const c = (a + 0.05) / (b + 0.05);
        const grand = parseFloat(s.fontSize) >= 24;
        if (c < (grand ? 3 : 4.5)) {
          pauvres.push(`${e.className || e.tagName} « ${mot.slice(0, 20)} » ${c.toFixed(2)}`);
        }
      }
      return [...new Set(pauvres)];
    });
  const surImage = (h) =>
    h.replace(
      /(class="wm-fdl__bandeau)(?! wm-fdl__bandeau--sur-image)/,
      "$1 wm-fdl__bandeau--sur-image",
    );
  for (
    const [quoi, html] of [
      ["EN ONGLETS", EN_TROIS_ONGLETS],
      ["À PLAT", FICHE],
      ["SUR UNE IMAGE", surImage(EN_TROIS_ONGLETS)],
    ]
  ) {
    const { p } = await monter({ adresse: "/t1-sa-fiche", html: SUJET(html), large: 860 });
    for (const theme of ["clair", "sombre"]) {
      const defauts = {};
      for (const teinte of ["lac", "brique", "mousse", "ecorce", "braise", "nuit"]) {
        await p.evaluate(([t, s]) => {
          document.body.classList.toggle("wm-sombre", s);
          document.documentElement.classList.toggle("wm-sombre", s);
          for (const f of document.querySelectorAll(".wm-fdl")) {
            f.className = f.className.replace(
              /wm-fdl--(lac|brique|mousse|ecorce|braise|nuit)\b/,
              `wm-fdl--${t}`,
            );
          }
        }, [teinte, theme === "sombre"]);
        await p.waitForTimeout(350);
        const d = await mesurer(p);
        if (d.length > 0) defauts[teinte] = d;
      }
      ok(
        `LA FICHE ${quoi} SE LIT DANS SES SIX TEINTES (${theme})`,
        Object.keys(defauts).length === 0,
        defauts,
      );
    }
    await p.close();
  }
}

if (Deno.args.includes("--photo")) {
  const { p } = await monter({ adresse: "/t1-sa-fiche", html: SUJET(FICHE), large: 860 });
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
    await p.waitForTimeout(100);
    await p.screenshot({ path: `${R}apercu-fiche-de-liens-${theme}.png`, fullPage: true });
    console.log(`photo : apercu-fiche-de-liens-${theme}.png`);
  }
  await p.close();
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
if (soucis.length > 0) Deno.exit(1);
