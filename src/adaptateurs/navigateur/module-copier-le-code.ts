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

// ── LES SIGNATURES : LE CODE EST TIRÉ DU RENDU (30 décembre) ─────────
//
//  Vingt signatures avec leur rendu ET leur code échappé dépassaient la
//  limite d'un message (73 000 caractères au compte de Forumactif pour
//  64 900). `outils/balises.py` ne pose donc que le rendu, et un
//  `<code>` vide que l'on remplit ici avec le HTML de la signature.
//
//  LES IMAGES DEVIENNENT « TON-GIF ». L'aperçu montre des paysages de
//  Rhode ; le joueur doit voir où mettre les siennes, pas recopier nos
//  liens.
//
//  ON LIT, ON N'ÉCRIT RIEN DANS LA PAGE : `textContent`, jamais
//  `innerHTML`. Le rendu est ce que Forumactif a gardé du message ; le
//  code qu'on en tire est donc celui qui marche vraiment.
export function tirerLesCodesDesSignatures(doc: Document): number {
  let tires = 0;
  for (const carte of doc.querySelectorAll<HTMLElement>(".wm-codes-sig")) {
    const sig = carte.querySelector<HTMLElement>(".wm-codes-sig__rendu > .wm-sig");
    const code = carte.querySelector<HTMLElement>("details.wm-codes-code code");
    if (sig === null || code === null || (code.textContent ?? "") !== "") continue;
    const copie = sig.cloneNode(true) as HTMLElement;
    for (const image of copie.querySelectorAll("img")) image.setAttribute("src", "TON-GIF");
    code.textContent = copie.outerHTML;
    tires += 1;
  }
  return tires;
}

export function poserLesCopies(doc: Document): number {
  tirerLesCodesDesSignatures(doc);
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
