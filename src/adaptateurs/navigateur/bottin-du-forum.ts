/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  bottin-du-forum.ts — réunir ce que les bottins savent
//
//  COUVERT PAR : outils/repertoire.mjs
//
//  DEUX PAGES S'EN SERVENT : le répertoire, qui affiche tout, et la fiche
//  de présentation, qui dit si un visage est libre pendant qu'on l'écrit.
//  Deux lectures séparées finiraient par se contredire.
//
//  UN FICHIER QUI MANQUE N'EMPORTE QUE SA PART : sans `lieux.json`, il
//  n'y a pas de lieux de métier, et le reste tient. SEULE LA LISTE DES
//  PERSONNAGES EST INDISPENSABLE — sans elle, dire « ce visage est
//  libre » serait un mensonge, donc cette lecture-là lève.
// ════════════════════════════════════════════════════════════════════

import {
  arenesDepuis,
  logementsDepuis,
  nomsReservesDepuis,
  reservationsDepuis,
  reservesDepuis,
  retenusDepuis,
  type Savoir,
  villesDepuis,
} from "../../navigateur/bottins.ts";
import { personnagesDepuis } from "../../navigateur/repertoire.ts";
import { rolesDepuis } from "../../navigateur/roles.ts";

export type SourcesDuBottin = {
  /** Un fichier de `data/`, ou `null`. */
  readonly fichier: (nom: string) => Promise<unknown>;
  /** Une fonction publique de la base. Lève quand elle ne répond pas. */
  readonly base: (
    fonction:
      | "repertoire"
      | "visages_retenus"
      | "visages_reserves"
      | "noms_reserves"
      | "les_roles",
  ) => Promise<unknown>;
};

export async function lireLeBottin(s: SourcesDuBottin): Promise<Savoir> {
  const ouRien = (x: Promise<unknown>): Promise<unknown> => x.catch(() => null);
  const [gens, retenus, reservations, lieux, logements, reserves, noms, roles] = await Promise
    .all([
      s.base("repertoire"),
      ouRien(s.base("visages_retenus")),
      ouRien(s.fichier("reservations-avatars.json")),
      ouRien(s.fichier("lieux.json")),
      ouRien(s.fichier("logements.json")),
      //  LES RÉSERVATIONS DU COIN DU STAFF (0201) passent après celles du
      //  fichier : pour un même visage, c'est la plus récente qui parle.
      ouRien(s.base("visages_reserves")),
      ouRien(s.base("noms_reserves")),
      ouRien(s.base("les_roles")),
    ]);
  return {
    personnages: personnagesDepuis(gens),
    retenus: retenusDepuis(retenus),
    reservations: [...reservationsDepuis(reservations), ...reservesDepuis(reserves)],
    nomsReserves: nomsReservesDepuis(noms),
    roles: rolesDepuis(roles),
    villes: villesDepuis(lieux),
    arenes: arenesDepuis(lieux),
    logements: logementsDepuis(logements),
  };
}

/** Un fichier de `data/`, servi par GitHub Pages. */
export function fichiersDe(racine: string): SourcesDuBottin["fichier"] {
  return async (nom) => {
    const r = await fetch(`${racine}${nom}`, { credentials: "omit" });
    return r.ok ? await r.json() : null;
  };
}
