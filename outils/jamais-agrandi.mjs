// ════════════════════════════════════════════════════════════════════
//  outils/jamais-agrandi.mjs
//
//  « fait attention, des fois tu fais agrandir les sprites. Vérifie
//  partout qu'ils ne sont agrandis nulle part » — 22 décembre.
//
//  « PARTOUT », C'EST TOUS LES HARNAIS. Ce guetteur n'est pas un banc
//  de plus : `chromium.mjs` le pose sur CHAQUE page que chaque harnais
//  ouvre, et le relève à la fermeture du navigateur. Un sprite peint
//  plus grand que son image, sur n'importe quelle page montée par
//  n'importe quel harnais, fait échouer ce harnais.
//
//  CE QUI COMPTE COMME UN SPRITE : les mêmes adresses que
//  `estUnSprite` (sprites figés du dépôt, sprites de PokeAPI), plus les
//  aperçus du panneau de confort. Ni les avatars, ni les décors.
//
//  CE QUI COMPTE COMME AGRANDI : la taille PEINTE, pas la taille de la
//  boîte. Une case de 96 avec `object-fit: contain` agrandit un sprite
//  de 40 ; la même case en `scale-down` ne l'agrandit pas. On calcule
//  donc ce que `object-fit` fait réellement, dans la boîte de contenu
//  (sans le padding que `module-sprites-nets` pose pour centrer).
// ════════════════════════════════════════════════════════════════════

/** Tourne DANS la page. Pose une ronde qui note chaque sprite agrandi
 *  dans `window.__wmAgrandis`. Idempotent. */
export const GUETTEUR = () => {
  if (window.__wmAgrandis !== undefined) return;
  window.__wmAgrandis = {};
  const SPRITE = /\/assets\/sprites-figes\/|\/assets\/apercus\/|\/PokeAPI\/sprites[@/]/;
  const n = (v) => parseFloat(v) || 0;
  const ronde = () => {
    for (const i of document.images) {
      const src = i.currentSrc || i.src;
      if (!SPRITE.test(src) || !i.complete || i.naturalWidth === 0) continue;
      const r = i.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const s = getComputedStyle(i);
      const w = r.width - n(s.paddingLeft) - n(s.paddingRight) - n(s.borderLeftWidth) -
        n(s.borderRightWidth);
      const h = r.height - n(s.paddingTop) - n(s.paddingBottom) - n(s.borderTopWidth) -
        n(s.borderBottomWidth);
      if (w < 1 || h < 1) continue;
      const fx = w / i.naturalWidth, fy = h / i.naturalHeight;
      const e = s.objectFit === "contain"
        ? Math.min(fx, fy)
        : s.objectFit === "none"
        ? 1
        : s.objectFit === "scale-down"
        ? Math.min(1, fx, fy)
        : Math.max(fx, fy); // fill, cover
      //  Un demi-pixel de tolérance : les arrondis de mise en page.
      if (
        e * Math.min(i.naturalWidth, i.naturalHeight) >
          Math.min(i.naturalWidth, i.naturalHeight) + 0.5
      ) {
        const nom = src.split("/").slice(-2).join("/");
        const ou = (i.id ? "#" + i.id : "") +
            (i.className ? "." + String(i.className).split(" ")[0] : "") ||
          (i.parentElement?.className
            ? "dans ." + String(i.parentElement.className).split(" ")[0]
            : "");
        const cle = `${nom} ${ou}` +
          ` [nat ${i.naturalWidth}×${i.naturalHeight} · contenu ${Math.round(w * 10) / 10}×${
            Math.round(h * 10) / 10
          } · ${s.objectFit} · net=${i.dataset.wmSpriteNet ?? "—"}]`;
        window.__wmAgrandis[cle] = Math.max(
          window.__wmAgrandis[cle] ?? 0,
          Math.round(e * 100) / 100,
        );
      }
    }
  };
  ronde();
  setInterval(ronde, 250);
  document.addEventListener("load", ronde, true);
};

const vus = new Map(); // `${harnais} · ${sprite}` → échelle
let pages = new Set();

export function guetter(page) {
  pages.add(page);
}

export async function poser(page) {
  try {
    await page.evaluate(GUETTEUR);
  } catch { /* page d'erreur ou fermée : rien à guetter */ }
}

/** Relève ce que les pages encore ouvertes ont vu. */
export async function relever() {
  for (const p of pages) {
    try {
      if (p.isClosed()) continue;
      const vu = await p.evaluate(() => window.__wmAgrandis ?? {});
      for (const [k, e] of Object.entries(vu)) vus.set(k, Math.max(vus.get(k) ?? 0, e));
    } catch { /* fermée entre-temps */ }
  }
}

export function bilan() {
  return [...vus.entries()];
}
