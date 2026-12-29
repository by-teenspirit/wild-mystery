/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-copier-le-code.ts
//
//  COUVERT PAR : outils/annonces.mjs — le bouton copie le code de la fiche
//  (et outils/balises.mjs, sur le vrai sujet t1030).
//
//  « Copier le code » sous chaque fiche de RP de t1030. Le code est
//  déjà dans un `<details>` qui se déplie sans script : le bouton n'est
//  qu'un raccourci, et sans lui on sélectionne à la main.
//
//  SI LE PRESSE-PAPIERS REFUSE (page non sûre, navigateur ancien), on
//  déplie le code et on le sélectionne : il reste Ctrl+C, et la page
//  le dit.
// ════════════════════════════════════════════════════════════════════

export function poserLesCopies(doc: Document): number {
  let poses = 0;
  for (const bloc of doc.querySelectorAll<HTMLDetailsElement>("details.wm-codes-code")) {
    if (bloc.previousElementSibling?.classList.contains("wm-codes-copier")) continue;
    const code = bloc.querySelector("code");
    if (code === null) continue;
    const bouton = doc.createElement("button");
    bouton.type = "button";
    bouton.className = "wm-codes-copier";
    bouton.textContent = "Copier le code";
    bouton.addEventListener("click", async () => {
      const texte = code.textContent ?? "";
      const dire = (mot: string, etat: string) => {
        bouton.textContent = mot;
        bouton.dataset.wmCopie = etat;
        doc.defaultView?.setTimeout(() => {
          bouton.textContent = "Copier le code";
          delete bouton.dataset.wmCopie;
        }, 2200);
      };
      try {
        await doc.defaultView?.navigator.clipboard.writeText(texte);
        dire("Copié !", "ok");
      } catch {
        bloc.open = true;
        const plage = doc.createRange();
        plage.selectNodeContents(code);
        const sel = doc.defaultView?.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(plage);
        dire("Sélectionné : Ctrl+C", "a-la-main");
      }
    });
    bloc.before(bouton);
    poses += 1;
  }
  return poses;
}
