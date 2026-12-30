//  COUVERT PAR : outils/tcard.mjs et outils/repertoire.mjs
//
//  L'AVATAR QUE CHACUN PORTE AUJOURD'HUI, lu dans la liste des membres.
//
//  Sorti du répertoire le 30 décembre : la carte dresseur en avait
//  besoin aussi. Elle ne lisait que la base, où un seul personnage sur
//  sept avait une image.
import { avatarsDepuisLignes, type LigneDeMembre } from "../../navigateur/avatars-du-forum.ts";

/** Pour chaque lien de profil, l'image de sa ligne. */
function lignesDeLaListe(page: Document): LigneDeMembre[] {
  return Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href^="/u"]')).map((a) => {
    const ligne = a.closest("li, tr");
    return {
      lien: a.getAttribute("href") ?? "",
      image: ligne?.querySelector("img")?.getAttribute("src") ?? null,
    };
  });
}

/** Deux pages au plus, cinquante comptes chacune. Une liste qui ne répond
 *  pas rend ce qu'on a : l'appelant garde alors l'image de la base. */
export async function avatarsPortes(
  lirePage: (chemin: string) => Promise<Document | null>,
): Promise<Map<number, string>> {
  const tous = new Map<number, string>();
  for (const debut of [0, 50]) {
    try {
      const page = await lirePage(`/memberlist?mode=joined&order=ASC&start=${debut}`);
      if (page === null) break;
      const lus = avatarsDepuisLignes(lignesDeLaListe(page));
      for (const [n, a] of lus) if (!tous.has(n)) tous.set(n, a);
      if (lus.size < 50) break;
    } catch {
      break;
    }
  }
  return tous;
}
