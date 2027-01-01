/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  module-places-des-annexes.ts — les places des annexes 04, 06, 07 et 13
//
//  COUVERT PAR : outils/types.mjs, qui lance outils/protection.mjs
//
//  « Par contre les "places libres", ça doit s'actualiser aussi » —
//  1er janvier 2027. Les écuries (04), les personnages et les champions (06)
//  le Groupe Ombre (07) et les défis (13) disaient l'état du jour où la page a été collée. On y
//  réécrit ce que dit `les_roles()`, comme dans l'annexe 16.
//
//  RIEN À RECOLLER : on reconnaît chaque place à ce que la page affiche
//  déjà (le nom de l'écurie, du personnage, du rang). Ce qu'on ne
//  reconnaît pas, on n'y touche pas.
// ════════════════════════════════════════════════════════════════════

import { etatDuRole, parCle, quiTient, type Role, type Tenu } from "../../navigateur/roles.ts";
import { poserLesFiltres } from "./module-personnages.ts";
import { poserLesPostesDesRoles } from "./module-postes-des-roles.ts";

const texte = (e: Element | null): string => (e?.textContent ?? "").trim();

/** « Ozias Abernathy », ou « réservé pour Ozias Abernathy ». */
const nomDe = (t: Tenu): string =>
  t.etat === "reserve" ? `réservé${t.qui === "" ? "" : ` pour ${t.qui}`}` : t.qui;

/** Les écuries : les cinq places d'une carte, dans l'ordre du bottin. */
function lesEcuries(doc: Document, roles: readonly Role[]): number {
  let n = 0;
  for (const carte of doc.querySelectorAll<HTMLElement>(".wm-ecurie")) {
    const nom = texte(carte.querySelector(".wm-ecurie__nom"));
    const siennes = nom === ""
      ? []
      : roles.filter((r) => r.cle.includes(":ecurie:") && r.groupe.endsWith(`· ${nom}`));
    const cases = [
      ...carte.querySelectorAll<HTMLElement>(".wm-ecurie__libre, .wm-ecurie__pilote"),
    ];
    if (siennes.length !== cases.length) continue;
    cases.forEach((boite, i) => {
      const t = siennes[i]?.tenus[0];
      const compte = t?.etat === "joue" ? t.compte : null;
      const neuve = doc.createElement(compte === null ? "span" : "a");
      if (compte !== null) neuve.setAttribute("href", `/u${compte}`);
      neuve.className = t === undefined ? "wm-ecurie__libre" : "wm-ecurie__pilote";
      neuve.textContent = t === undefined ? "place libre" : nomDe(t);
      boite.replaceWith(neuve);
      n++;
    });
  }
  return n;
}

/** Les personnages : « Jouable » devient « Joué » ou « Réservé ».
 *
 *  L'INVERSE NE SE FAIT PAS : un personnage que la page dit joué et que le
 *  bottin ne connaît pas a été écrit à la main par le staff. */
function lesPersonnages(doc: Document, roles: readonly Role[]): number {
  const pris = new Map(
    roles.filter((r) => r.famille === "jouable" && r.tenus.length > 0).map((r) => [r.titre, r]),
  );
  let n = 0;
  let change = false;
  for (const fiche of doc.querySelectorAll<HTMLElement>("[data-wm-statut-fiche]")) {
    const r = pris.get(texte(fiche.querySelector(".wm-perso__nom")));
    const etiquette = fiche.querySelector<HTMLElement>(".wm-perso__statut");
    if (r === undefined || etiquette === null) continue;
    change ||= fiche.dataset.wmStatutFiche !== "joue";
    fiche.dataset.wmStatutFiche = "joue";
    etiquette.dataset.wmStatut = "joue";
    const fort = doc.createElement("strong");
    fort.textContent = etatDuRole(r) === "reserve" ? "Réservé" : "Joué";
    etiquette.replaceChildren(fort);
    n++;
  }
  if (change) refaireLesFiltres(doc);
  return n;
}

/** Les trois boutons (jouable, joué, PNJ) comptent et trient les fiches
 *  telles qu'elles étaient à l'ouverture : on refait la barre. */
function refaireLesFiltres(doc: Document): void {
  doc.querySelectorAll(".wm-filtres, .wm-filtres__compte").forEach((e) => e.remove());
  for (const f of doc.querySelectorAll<HTMLElement>("[data-wm-statut-fiche]")) f.hidden = false;
  poserLesFiltres(doc);
}

/** Les champions de l'annexe 06 : chaque poste mène à sa fiche de t1002,
 *  et c'est ce lien qui dit lequel (« …les-champions#eau »). */
function lesChampions(doc: Document, roles: readonly Role[]): number {
  const places = parCle(roles);
  for (const poste of doc.querySelectorAll<HTMLElement>("a.wm-poste, .wm-defi__liens")) {
    const slug = /les-champions#([\w-]+)$/.exec(poste.getAttribute("href") ?? "")?.[1];
    const r = slug === undefined ? undefined : places.get(`champion:${slug}`);
    if (r === undefined) continue;
    poste.dataset.wmRole = r.cle;
    poste.querySelector("[data-wm-qui]")?.remove();
    const t = r.tenus[0];
    if (t === undefined || t.qui === "") continue;
    const qui = doc.createElement("span");
    qui.className = "wm-poste__ville";
    qui.dataset.wmQui = "";
    qui.textContent = `${t.etat === "reserve" ? "réservé" : "tenu"} ${quiTient(t)}`;
    poste.querySelector(".wm-poste__mots")?.append(qui);
  }
  return poserLesPostesDesRoles(doc, roles);
}

/** L'annexe 13 : sous chaque défi, « Poste vacant » devient « Tenue par ».
 *  Le premier lien du bloc nomme l'arène, comme le bottin. */
function lesDefis(doc: Document, roles: readonly Role[]): number {
  const champions = new Map(
    roles.filter((r) => r.famille === "champion").map((r) => [r.titre, r]),
  );
  let n = 0;
  for (const liens of doc.querySelectorAll<HTMLElement>(".wm-defi__liens")) {
    const r = champions.get(texte(liens.querySelector(".wm-renvoi__mot")));
    const renvoi = [...liens.querySelectorAll<HTMLElement>(".wm-renvoi")]
      .find((e) => /^(Poste|Tenue)/.test(texte(e.querySelector(".wm-renvoi__quoi"))));
    const quoi = renvoi?.querySelector(".wm-renvoi__quoi") ?? null;
    const mot = renvoi?.querySelector(".wm-renvoi__mot") ?? null;
    if (r === undefined || renvoi === undefined || quoi === null || mot === null) continue;
    renvoi.dataset.wmDabord ??= texte(mot);
    const t = r.tenus[0];
    quoi.textContent = t === undefined
      ? "Poste vacant"
      : t.etat === "reserve"
      ? "Poste réservé"
      : "Tenue par";
    mot.textContent = t === undefined || t.qui === ""
      ? renvoi.dataset.wmDabord
      : t.etat === "reserve"
      ? quiTient(t)
      : t.qui;
    n++;
  }
  return n;
}

/** Le Groupe Ombre : un nom par poste, et « 1 libre / 2 » en tête de rang. */
function leGroupeOmbre(doc: Document, roles: readonly Role[]): number {
  let n = 0;
  for (const rang of doc.querySelectorAll<HTMLElement>(".wm-orga__rang")) {
    const nom = texte(rang.querySelector(".wm-orga__nom"));
    const siens = roles.filter((r) => r.famille === "ombre" && r.groupe === nom && !r.pnj);
    const postes = [...rang.querySelectorAll<HTMLElement>(".wm-orga__poste")];
    if (siens.length === 0 || postes.length === 0) continue;
    //  LES SBIRES SONT UN SEUL RÔLE À PLUSIEURS : ses noms remplissent les
    //  postes l'un après l'autre.
    const commun = siens.find((r) => r.plusieurs);
    let libres = 0;
    let connus = 0;
    postes.forEach((poste, i) => {
      const role = texte(poste.querySelector(".wm-orga__role"));
      const r = commun ?? siens.find((x) => x.titre.endsWith(` ${role}`));
      const qui = poste.querySelector<HTMLElement>(".wm-orga__qui");
      if (r === undefined || qui === null) return;
      const t = r.tenus[commun === undefined ? 0 : i];
      connus++;
      if (t === undefined) libres++;
      qui.textContent = t === undefined ? "Poste libre" : nomDe(t);
      poste.classList.toggle("wm-orga__poste--libre", t === undefined);
      const jeton = poste.querySelector(".wm-orga__libre");
      if (t !== undefined) jeton?.remove();
      else if (jeton === null) {
        const neuf = doc.createElement("span");
        neuf.className = "wm-orga__libre";
        neuf.textContent = "Libre";
        poste.append(neuf);
      }
      n++;
    });
    const compte = rang.querySelector(".wm-orga__compte");
    if (compte !== null && connus === postes.length) {
      compte.textContent = `${libres} libre${libres > 1 ? "s" : ""} / ${postes.length}`;
    }
  }
  return n;
}

/** Y a-t-il ici une place à tenir à jour ? */
export const PLACES_DES_ANNEXES =
  ".wm-ecurie, [data-wm-statut-fiche], .wm-orga__rang, a.wm-poste, .wm-defi__liens";

/** Réécrit les places de la page. Rend combien. */
export function poserLesPlacesDesAnnexes(doc: Document, roles: readonly Role[]): number {
  if (roles.length === 0) return 0;
  return lesEcuries(doc, roles) + lesPersonnages(doc, roles) + lesChampions(doc, roles) +
    lesDefis(doc, roles) +
    leGroupeOmbre(doc, roles);
}
