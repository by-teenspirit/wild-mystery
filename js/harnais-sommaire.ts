/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  js/harnais-sommaire.ts
//
//  Une porte d'entrée pour le harnais de contraste, et rien d'autre.
//  Elle expose `poserLeSommaire` au harnais, qui mesure ainsi le VRAI
//  balisage du module au lieu d'un balisage recopié à la main — une
//  feuille vérifiée contre un faux balisage ne vérifie rien.
//
//  Elle n'est jamais servie au forum : `overall_header` ne charge que
//  `wild-mystery.js`.
// ════════════════════════════════════════════════════════════════════
import {
  poserLaSuivante,
  poserLeSommaire,
} from "../src/adaptateurs/navigateur/module-annexes.ts";
import { poserLeTheme } from "../src/adaptateurs/navigateur/module-theme-annexe.ts";
import { poserLesAvertissements } from "../src/adaptateurs/navigateur/module-tw.ts";
import { poserLeProfil } from "../src/adaptateurs/navigateur/module-profil.ts";
import { poserSonJeu } from "../src/adaptateurs/navigateur/module-profil-jeu.ts";
import { decorDesSprites } from "../src/adaptateurs/navigateur/module-tcard.ts";
import {
  poserLInfobulle,
  type ReglagesDInfobulle,
} from "../src/adaptateurs/navigateur/module-infobulle.ts";
import {
  type DependancesDuPreLien,
  poserLePreLien,
} from "../src/adaptateurs/navigateur/module-pre-lien.ts";
import { STYLE_PAR_DEFAUT } from "../src/navigateur/sprites.ts";
import { Preferences } from "../src/navigateur/preferences.ts";
import { poserLeRecap } from "../src/adaptateurs/navigateur/module-recap.ts";
import { StockageLocal } from "../src/adaptateurs/navigateur/stockage.ts";

const g = globalThis as unknown as Record<string, unknown>;

g.wmPoserLeSommaire = (donnees: unknown): boolean => {
  const pose = poserLeSommaire({ doc: document, donnees });
  poserLaSuivante({ doc: document, donnees });
  return pose;
};

//  LE BOUTON DE THÈME EST MONTÉ PAR LE HARNAIS AUSSI. Mesurer une page
//  sans lui, c'est mesurer une page que personne ne verra : il ajoute
//  un bouton dans la barre, et le thème sombre passe par lui.
g.wmPoserLeTheme = (): boolean => poserLeTheme(document, new Preferences(new StockageLocal()));

//  LES PASSAGES MASQUÉS, pour `outils/annonces.mjs`. Même raison que
//  le sommaire : le harnais mesure le bouton POSÉ PAR LE MODULE, pas
//  un bouton que j'aurais recopié dans la page d'essai — et qui serait
//  resté juste même après que le module ait cessé de l'être.
g.wmPoserLesAvertissements = (): number => poserLesAvertissements(document);

//  LE PROFIL, pour `outils/profil.mjs` : même raison que les deux
//  au-dessus — le harnais mesure le balisage du module, pas une copie.
g.wmPoserLeProfil = (): boolean => poserLeProfil(document);

//  ── « OÙ J'EN SUIS », AVEC SA LECTURE SERVIE PAR LE HARNAIS ───────
//
//  Il n'en avait aucun, et ça s'est vu : ses deux sprites ont demandé
//  une adresse inexistante pendant deux semaines — « dans "où j'en
//  suis", les sprites des pokémons ne s'affichent pas », 3 décembre.
//
//  LE HARNAIS SERT LA RÉPONSE, comme pour « son jeu » : ce qu'on
//  mesure est le rendu du module, pas le réseau.
//  LE DÉCOR PASSE ENTIER, vignettes comprises : un harnais qui ne
//  pourrait pas les passer ne dirait jamais si les images du sac
//  s'affichent — c'est le harnais qui ment, pas le code qu'il mesure.
g.wmPoserLeRecap = (decor: unknown, reponse: unknown): Promise<boolean> =>
  poserLeRecap({
    doc: document,
    decor: decor as Parameters<typeof poserLeRecap>[0]["decor"],
    lire: () =>
      Promise.resolve(
        reponse as Parameters<typeof poserLeRecap>[0] extends { lire: () => Promise<infer T> }
          ? T
          : never,
      ),
  });

//  « SON JEU », pour `outils/profil.mjs`. Le harnais sert lui-même la
//  réponse de `carte_dresseur` et les deux fichiers de données : ce
//  qu'on mesure est le rendu, pas le réseau.
//  LE DÉCOR DES SPRITES EST CONSTRUIT PAR LA MÊME FONCTION QUE LA
//  PAGE, depuis `/data/sprites-couverture.json` que le harnais sert :
//  un décor écrit à la main ici mesurerait l'invention du harnais, et
//  c'est exactement comme ça que l'adresse `assets/pokemon/<id>.png`
//  a vécu des semaines sans que personne la voie.
g.wmPoserSonJeu = async (url: string, cle: string): Promise<boolean> =>
  poserSonJeu(
    document,
    { url, clePubliable: cle },
    "/data/",
    await decorDesSprites("/data/", "/", STYLE_PAR_DEFAUT),
  );

//  L'INFOBULLE, pour `outils/petites-pieces.mjs`. Le harnais sert
//  lui-même la réponse de `infobulles` : ce qu'on mesure est le
//  module — un observateur, une bulle insérée après coup, une phrase
//  écrite dedans — et pas le réseau.
g.poserLInfobulle = (r: ReglagesDInfobulle): () => void => poserLInfobulle(r);

//  LE FORMULAIRE DU PRÉ-LIEN, pour `outils/pre-liens.mjs`. Le harnais
//  sert son propre brouillon : ce qu'on mesure est le formulaire — ce
//  qu'il écrit, ce qu'il relit, et le moment où il s'arrête — pas
//  l'éditeur de Forumactif.
g.poserLePreLien = (r: DependancesDuPreLien): boolean => poserLePreLien(r);
