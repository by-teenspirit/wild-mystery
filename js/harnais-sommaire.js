(() => {
  // src/adaptateurs/navigateur/module-copier-le-code.ts
  function tirerLesCodesDesSignatures(doc) {
    let tires = 0;
    for (const carte2 of doc.querySelectorAll(".wm-codes-sig")) {
      const sig = carte2.querySelector(".wm-codes-sig__rendu > .wm-sig");
      const code = carte2.querySelector("details.wm-codes-code code");
      if (sig === null || code === null || (code.textContent ?? "") !== "") continue;
      const copie = sig.cloneNode(true);
      for (const image3 of copie.querySelectorAll("img")) image3.setAttribute("src", "TON-GIF");
      code.textContent = copie.outerHTML;
      tires += 1;
    }
    return tires;
  }
  function poserLesCopies(doc) {
    tirerLesCodesDesSignatures(doc);
    let poses = 0;
    for (const bloc2 of doc.querySelectorAll("details.wm-codes-code")) {
      if (bloc2.previousElementSibling?.classList.contains("wm-codes-copier")) continue;
      const code = bloc2.querySelector("code");
      if (code === null) continue;
      const bouton4 = doc.createElement("button");
      bouton4.type = "button";
      bouton4.className = "wm-codes-copier";
      bouton4.textContent = "Copier le code";
      bouton4.addEventListener("click", async () => {
        const texte7 = code.textContent ?? "";
        const dire = (mot5, etat) => {
          bouton4.textContent = mot5;
          bouton4.dataset.wmCopie = etat;
          doc.defaultView?.setTimeout(() => {
            bouton4.textContent = "Copier le code";
            delete bouton4.dataset.wmCopie;
          }, 2200);
        };
        try {
          await doc.defaultView?.navigator.clipboard.writeText(texte7);
          dire("Copi\xE9 !", "ok");
        } catch {
          bloc2.open = true;
          const plage = doc.createRange();
          plage.selectNodeContents(code);
          const sel = doc.defaultView?.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(plage);
          dire("S\xE9lectionn\xE9 : Ctrl+C", "a-la-main");
        }
      });
      bloc2.before(bouton4);
      poses += 1;
    }
    return poses;
  }

  // src/navigateur/telephone.ts
  var lien = (clef, titre2, adresse2) => ({
    clef,
    titre: titre2,
    adresse: adresse2,
    geste: null
  });
  var bouton = (clef, titre2, geste) => ({
    clef,
    titre: titre2,
    adresse: null,
    geste
  });
  var ACCUEIL = lien("accueil", "Accueil", "/");
  var CARNET = lien("carnet", "Carnet", "/h17-mon-carnet");
  var ANNEXES = lien("annexes", "Annexes", "/h1-par-ou-commencer");
  var MESSAGERIE = lien("messages", "Messages", "/privmsg?folder=inbox");
  function barreDuBas(lieu) {
    if (lieu === "annexe") {
      return [
        ACCUEIL,
        CARNET,
        MESSAGERIE,
        bouton("sommaire", "Sommaire", "tiroir")
      ];
    }
    if (lieu === "carnet") {
      return [
        ACCUEIL,
        ANNEXES,
        MESSAGERIE,
        bouton("onglets", "Onglets", "tiroir")
      ];
    }
    return [
      ACCUEIL,
      CARNET,
      bouton("messages", "Messages", "messages"),
      bouton("outils", "Outils", "outils"),
      bouton("menu", "Menu", "menu")
    ];
  }
  var REPLIS = [
    {
      bloc: ".wm-annonce",
      titre: ".wm-annonce__titre",
      des: 2,
      premierOuvert: true
    },
    {
      bloc: ".wm-annonce__duel",
      titre: ".wm-annonce__duel-tete",
      des: 2,
      premierOuvert: true
    },
    {
      bloc: ".wm-annonce__bloc",
      titre: ".wm-annonce__bloc-titre",
      des: 3,
      premierOuvert: false,
      voisins: true
    },
    {
      bloc: ".wm-prl-guide__etape",
      titre: ".wm-prl-guide__nom",
      des: 2,
      premierOuvert: false
    },
    {
      bloc: ".wm-zonerp",
      titre: ".wm-zonerp__tete",
      des: 2,
      premierOuvert: true
    },
    {
      bloc: ".wm-annexe__carte",
      titre: ".wm-annexe__carte-titre",
      des: 3,
      premierOuvert: true
    },
    {
      bloc: ".wm-maitrise",
      titre: ".wm-maitrise__tete",
      des: 3,
      premierOuvert: false
    },
    {
      bloc: ".wm-paliers__branche",
      titre: ".wm-paliers__nom",
      des: 2,
      premierOuvert: false
    },
    {
      bloc: ".wm-groupe__texte",
      titre: ".wm-groupe__nom",
      des: 2,
      premierOuvert: true
    }
  ];
  function naitFerme(repli, rang, total) {
    if (total < repli.des) return false;
    return !(repli.premierOuvert && rang === 0);
  }
  var nu = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  function correspond(requete, texte7) {
    const t = nu(texte7);
    return nu(requete).split(/\s+/).every((mot5) => t.includes(mot5));
  }

  // src/adaptateurs/navigateur/module-telephone.ts
  var SVG = "http://www.w3.org/2000/svg";
  var TRACES = {
    accueil: "M4 11 12 4l8 7v9h-5v-6H9v6H4Z",
    carnet: "M6 4h12v16H6ZM9 8h6M9 12h6M9 16h3",
    annexes: "M5 5h6v14H5ZM13 5h6v14h-6",
    messages: "M4 5h16v11H11l-4 4v-4H4Z",
    outils: "M4 8h9M17 8h3M15 6v4M4 16h3M11 16h9M9 14v4",
    menu: "M4 7h16M4 12h16M4 17h16",
    sommaire: "M4 7h2M9 7h11M4 12h2M9 12h11M4 17h2M9 17h11",
    onglets: "M4 7h2M9 7h11M4 12h2M9 12h11M4 17h2M9 17h11"
  };
  function icone(doc, clef) {
    const svg2 = doc.createElementNS(SVG, "svg");
    svg2.setAttribute("viewBox", "0 0 24 24");
    svg2.setAttribute("aria-hidden", "true");
    svg2.setAttribute("class", "wm-bas__icone");
    const p = doc.createElementNS(SVG, "path");
    p.setAttribute("d", TRACES[clef] ?? "");
    svg2.appendChild(p);
    return svg2;
  }
  function basculer(doc, classe, bouton4, force) {
    const racine = doc.getElementById("modernbb") ?? doc.body;
    const ouvert = racine.classList.toggle(classe, force);
    bouton4.setAttribute("aria-expanded", String(ouvert));
  }
  var CLASSE = {
    outils: "wm-outils-ouverts",
    tiroir: "wm-tiroir-ouvert"
  };
  function faire(doc, geste, b) {
    if (geste === "messages") {
      const bulle = doc.querySelector("#FAM-button, #FAM-button-open");
      if (bulle !== null) bulle.click();
      else doc.location.assign("/privmsg?folder=inbox");
      return;
    }
    if (geste === "menu") {
      doc.querySelector(".wm-nav__logo")?.click();
      return;
    }
    basculer(doc, CLASSE[geste], b);
  }
  function entreeEnDOM(doc, e) {
    const n = doc.createElement(e.adresse === null ? "button" : "a");
    n.className = "wm-bas__entree";
    n.dataset.wmBas = e.clef;
    if (e.adresse !== null) {
      n.href = e.adresse;
      if (doc.location?.pathname === e.adresse) n.setAttribute("aria-current", "page");
    } else {
      n.type = "button";
      if (e.geste === "outils" || e.geste === "tiroir") n.setAttribute("aria-expanded", "false");
      n.addEventListener("click", () => faire(doc, e.geste, n));
    }
    n.appendChild(icone(doc, e.clef));
    const mot5 = doc.createElement("span");
    mot5.textContent = e.titre;
    n.appendChild(mot5);
    return n;
  }
  function poserLaBarreDuBas(doc, lieu) {
    if (doc.querySelector(".wm-bas") !== null) return false;
    const barre = doc.createElement("nav");
    barre.className = "wm-bas";
    barre.setAttribute("aria-label", "Raccourcis");
    for (const e of barreDuBas(lieu)) barre.appendChild(entreeEnDOM(doc, e));
    (doc.querySelector("#modernbb") ?? doc.body).appendChild(barre);
    const tiroir = barre.querySelector('[data-wm-bas="sommaire"], [data-wm-bas="onglets"]');
    if (tiroir !== null) {
      const voile = doc.createElement("div");
      voile.className = "wm-bas__voile";
      voile.addEventListener("click", () => basculer(doc, CLASSE.tiroir, tiroir, false));
      barre.before(voile);
      doc.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") basculer(doc, CLASSE.tiroir, tiroir, false);
      });
      doc.querySelector(".wm-annexe__sommaire, .wm-carnet__barre")?.addEventListener("click", (ev) => {
        if (ev.target.closest("a") !== null) {
          basculer(doc, CLASSE.tiroir, tiroir, false);
        }
      });
    }
    return true;
  }
  var CADRES = ".postbody, .wm-annexe__corps";
  var OUTIL = "button, input, select, textarea, [data-wm-sous-onglets]";
  function unRepli(doc, bloc2, titre2, ferme) {
    bloc2.classList.add("wm-repli");
    bloc2.classList.toggle("wm-repli--ferme", ferme);
    titre2.classList.add("wm-repli__tete");
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "wm-repli__bouton";
    const dire = () => {
      const f = bloc2.classList.contains("wm-repli--ferme");
      b.setAttribute("aria-expanded", String(!f));
      b.setAttribute("aria-label", f ? "Ouvrir ce bloc" : "Replier ce bloc");
    };
    dire();
    titre2.appendChild(b);
    titre2.addEventListener("click", (ev) => {
      if (ev.target.closest("a") !== null) return;
      bloc2.classList.toggle("wm-repli--ferme");
      dire();
    });
  }
  function ouvrirVersLAncre(doc, ancre) {
    if (ancre.length < 2) return;
    ouvrirLesReplisAutour(doc.getElementById(decodeURIComponent(ancre.slice(1))));
  }
  function ouvrirLesReplisAutour(noeud) {
    for (let n = noeud; n !== null; n = n.parentElement) {
      if (n.classList.contains("wm-repli--ferme")) {
        n.classList.remove("wm-repli--ferme");
        const b = n.querySelector(".wm-repli__bouton");
        b?.setAttribute("aria-expanded", "true");
        b?.setAttribute("aria-label", "Replier ce bloc");
      }
    }
  }
  function poserLesReplis(doc) {
    let poses = 0;
    for (const cadre3 of doc.querySelectorAll(CADRES)) {
      for (const r of REPLIS) {
        const trouves = [
          ...cadre3.querySelectorAll(r.bloc)
        ].filter((b) => !b.classList.contains("wm-repli") && b.querySelector(`:scope > ${r.titre}`) !== null);
        const parents = r.voisins === true ? [
          ...new Set(trouves.map((b) => b.parentElement))
        ] : [
          null
        ];
        for (const parent of parents) {
          const blocs = parent === null ? trouves : trouves.filter((b) => b.parentElement === parent);
          if (blocs.length < r.des) continue;
          blocs.forEach((b, i) => {
            if (b.querySelector(OUTIL) !== null) return;
            unRepli(doc, b, b.querySelector(`:scope > ${r.titre}`), naitFerme(r, i, blocs.length));
            poses++;
          });
        }
      }
    }
    if (poses > 0) {
      ouvrirVersLAncre(doc, doc.location?.hash ?? "");
      doc.addEventListener("click", (ev) => {
        const a = ev.target?.closest?.("a[href*='#']");
        if (a === null || a === void 0 || a.hash.length < 2) return;
        if (a.pathname !== doc.location.pathname || a.host !== doc.location.host) return;
        ouvrirVersLAncre(doc, a.hash);
      });
    }
    return poses;
  }
  function poserLaRechercheDeBoutique(doc) {
    let poses = 0;
    for (const liste3 of doc.querySelectorAll(".wm-boutique__liste")) {
      const articles = [
        ...liste3.querySelectorAll(".wm-boutique__article")
      ];
      liste3.addEventListener("click", (ev) => {
        const cible2 = ev.target;
        if (cible2.closest("button, a, input") !== null) return;
        cible2.closest(".wm-boutique__article")?.classList.toggle("wm-boutique__article--ouvert");
      });
      if (articles.length < 12 || liste3.previousElementSibling?.matches(".wm-boutique__cherche")) {
        continue;
      }
      const champ4 = doc.createElement("input");
      champ4.type = "search";
      champ4.className = "wm-boutique__cherche";
      champ4.placeholder = "Chercher un nom ou un type";
      champ4.setAttribute("aria-label", "Chercher dans cette liste");
      const rien = doc.createElement("p");
      rien.className = "wm-boutique__rien";
      rien.setAttribute("role", "status");
      champ4.addEventListener("input", () => {
        let vus = 0;
        for (const a of articles) {
          a.hidden = !correspond(champ4.value, a.textContent ?? "");
          if (!a.hidden) vus++;
        }
        rien.textContent = vus === 0 ? "Rien ne correspond." : "";
      });
      liste3.before(champ4, rien);
      poses++;
    }
    return poses;
  }

  // src/navigateur/texte-riche.ts
  function decouper(code) {
    const sortie = [];
    const motif2 = /<!--[\s\S]*?-->|<!\w[^>]*>|<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>|<|[^<]+/g;
    for (const m of code.matchAll(motif2)) {
      const tout = m[0];
      if (m[2] !== void 0) {
        const nom = m[2].toLowerCase();
        const attrs = [];
        const motifAttr = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;
        const reste = (m[3] ?? "").replace(/\/\s*$/, "");
        for (const a of reste.matchAll(motifAttr)) {
          let v = a[2] ?? "";
          if (v.startsWith('"') || v.startsWith("'")) v = v.slice(1, -1);
          attrs.push([
            a[1].toLowerCase(),
            v
          ]);
        }
        sortie.push({
          t: m[1] === "/" ? "ferme" : "ouvre",
          nom,
          attrs,
          brut: tout
        });
      } else if (tout.startsWith("<!--") || tout.startsWith("<!")) {
        sortie.push({
          t: "autre",
          v: tout
        });
      } else if (tout === "<") {
        sortie.push({
          t: "texte",
          v: "&lt;"
        });
      } else {
        sortie.push({
          t: "texte",
          v: tout
        });
      }
    }
    return sortie;
  }

  // src/navigateur/pre-lien.ts
  var IDENTITE = [
    {
      clef: "i-age",
      etiquette: "\xC2ge",
      invite: "son \xE2ge"
    },
    {
      clef: "i-origine",
      etiquette: "R\xE9gion d'origine",
      invite: "d'o\xF9 il ou elle vient"
    },
    {
      clef: "i-orientation",
      etiquette: "Orientation",
      invite: "son orientation"
    },
    {
      clef: "i-statut",
      etiquette: "Statut civil",
      invite: "son statut civil"
    },
    {
      clef: "i-metier",
      etiquette: "M\xE9tier",
      invite: "son m\xE9tier"
    },
    //  « Les suggestions d'avatar possibles » : des NOMS de personnes,
    //  pas des images. C'est à qui prend le pré-lien de trouver les
    //  siennes.
    {
      clef: "i-avatars",
      etiquette: "Suggestions d'avatar",
      invite: "quelques noms"
    }
  ];
  function personneVide() {
    return {
      image: "",
      ronde: false,
      nom: "",
      intitule: "",
      description: "",
      credit: ""
    };
  }
  var COLONNES = [
    1,
    2,
    3
  ];
  function lireColonnes(x) {
    const n = Number(x.trim());
    return n === 2 || n === 3 ? n : 1;
  }
  function preLienVide(modele = "classique") {
    return {
      modele,
      titre: "",
      sousTitre: "",
      avatar: "",
      avatarCredit: "",
      identite: Object.fromEntries(IDENTITE.map((c) => [
        c.clef,
        ""
      ])),
      caractere: "",
      histoire: {
        mode: "pave",
        texte: ""
      },
      //  UN BLOC DE DÉPART, VIDE. Un pré-lien sans aucun bloc de lien
      //  n'a pas de raison d'être, et une liste vide devant un bouton
      //  « ajouter » demande de deviner à quoi ressemble ce qu'on
      //  ajoute.
      personnes: [
        personneVide()
      ],
      //  UNE SEULE COLONNE AU DÉPART : « afficher les liens de la même
      //  manière qu'on les édite : en colonne ».
      colonnes: 1,
      attentes: ""
    };
  }
  var INVITES = {
    titre: "le titre du pr\xE9-lien",
    soustitre: "une phrase, une accroche",
    avatar: "l'adresse de l'image",
    "avatar-credit": "qui l'a faite",
    caractere: "son caract\xE8re, en quelques lignes",
    attentes: "\xE9cris ici ce que tu attends de qui le prendra",
    "h-texte": "raconte son histoire ici",
    "m-date": "la date",
    "m-texte": "raconte ici ce qui s'est pass\xE9 \xE0 cette date",
    "m-image": "l'adresse de l'image",
    "m-credit": "qui l'a faite",
    "p-image": "l'adresse de l'image",
    "p-credit": "qui l'a faite",
    "p-nom": "le nom du personnage",
    "p-intitule": "ce qui les lie, en deux mots",
    "p-description": "ce qui les lie, en d\xE9tail",
    ...Object.fromEntries(IDENTITE.map((c) => [
      c.clef,
      c.invite
    ]))
  };
  function inviteDe(clef, modele) {
    if (modele === "groupe") {
      if (clef === "h-texte") return "pr\xE9sente le groupe ici";
      if (clef === "p-intitule") return "sa place dans le groupe, en deux mots";
      if (clef === "p-description") return "qui c'est, en d\xE9tail";
    }
    return INVITES[clef] ?? "";
  }
  function echappe(texte7) {
    return texte7.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function sur(texte7) {
    return echappe(texte7).replace(/\r\n|\r|\n/g, "<br />");
  }
  var RICHES = /* @__PURE__ */ new Set([
    "h-texte",
    "m-texte",
    "caractere",
    "attentes",
    "p-description"
  ]);
  var SEULES = /* @__PURE__ */ new Set([
    "br",
    "hr",
    "img"
  ]);
  var REFUSEES = /* @__PURE__ */ new Set([
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "link",
    "meta",
    "base",
    "form",
    //  Les nôtres : `decouper` lit `<wmp-nom>` comme « wmp ».
    "wmp",
    "wmf"
  ]);
  function vivant(texte7) {
    const jetons = decouper(texte7);
    const gardes = /* @__PURE__ */ new Set();
    const pile = [];
    jetons.forEach((j, i) => {
      if (j.t === "texte" || j.t === "autre" || REFUSEES.has(j.nom)) return;
      if (SEULES.has(j.nom)) {
        if (j.t === "ouvre") gardes.add(i);
        return;
      }
      if (j.t === "ouvre") {
        pile.push({
          nom: j.nom,
          i
        });
        return;
      }
      const k = pile.findLastIndex((x) => x.nom === j.nom);
      if (k < 0) return;
      gardes.add(pile[k].i).add(i);
      pile.length = k;
    });
    return jetons.map((j, i) => {
      if (j.t === "texte") {
        return j.v === "&lt;" ? j.v : j.v.replace(/&(?=(?:lt|gt|quot|amp);)/g, "&amp;");
      }
      if (j.t === "autre") return echappe(j.v);
      return gardes.has(i) ? j.brut : echappe(j.brut);
    }).join("").replace(/\r\n|\r|\n/g, "<br />");
  }
  function debalise(html) {
    return html.replace(/<br\s*\/?>/gi, "\n").replace(/&quot;/g, '"').replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&");
  }
  function balise(clef, valeur, pourEcrire) {
    const dedans = pourEcrire ? echappe(valeur) : RICHES.has(clef) ? vivant(valeur) : sur(valeur);
    return `<wmp-${clef}>${dedans}</wmp-${clef}>`;
  }
  function lire(html, clef) {
    const m = new RegExp(`<wmp-${clef}>([\\s\\S]*?)</wmp-${clef}>`).exec(html);
    return m === null ? "" : debalise(m[1]);
  }
  var UN_BLOC_DE_LIEN = /<div class="wmp__lien(?: [^"]*)?">([\s\S]*?)<\/div><!--\/lien-->/g;
  function blocsDePersonne(html) {
    const out = [];
    for (const m of html.matchAll(new RegExp(UN_BLOC_DE_LIEN))) out.push(m[1]);
    return out;
  }
  function cadre(classe, adresse2, clefAdresse, clefCredit, credit, pourEcrire) {
    const propre = adresse2.trim();
    const img = propre === "" ? "" : `<img class="wmp__cadre-image" src="${echappe(propre)}" alt="" />`;
    return `<div class="${classe}">` + img + `<div class="wmp__credit-tag">${balise(clefCredit, credit, pourEcrire)}</div><div class="wmp__adresse">${balise(clefAdresse, adresse2, pourEcrire)}</div></div>`;
  }
  function personneEnHtml(p, pourEcrire) {
    const forme = p.ronde ? " wmp__lien--rond" : "";
    return `<div class="wmp__lien${forme}">` + cadre("wmp__cadre wmp__cadre--lien", p.image, "p-image", "p-credit", p.credit, pourEcrire) + `<div class="wmp__lien-texte"><div class="wmp__lien-nom">${balise("p-nom", p.nom, pourEcrire)}</div><div class="wmp__lien-intitule">${balise("p-intitule", p.intitule, pourEcrire)}</div><div class="wmp__lien-description">${balise("p-description", p.description, pourEcrire)}</div></div></div><!--/lien-->`;
  }
  function histoireEnHtml(h, modele, pourEcrire) {
    const bandeau = `<div class="wmp__bandeau">${modele === "groupe" ? "DESCRIPTION DU GROUPE" : "SON HISTOIRE"}</div>`;
    if (h.mode === "pave") {
      return `<div class="wmp__histoire wmp__histoire--pave">` + bandeau + `<wmp-h-mode>pave</wmp-h-mode><div class="wmp__pave">${balise("h-texte", h.texte, pourEcrire)}</div></div>`;
    }
    const moments = h.moments.map((m) => `<div class="wmp__moment"><div class="wmp__moment-date">${balise("m-date", m.date, pourEcrire)}</div><div class="wmp__moment-corps">` + //  L'IMAGE VIENT AVANT LE TEXTE, comme dans la présentation : elle
    //  flotte à gauche et le texte l'habille.
    cadre("wmp__cadre wmp__cadre--moment", m.image, "m-image", "m-credit", m.credit, pourEcrire) + `<div class="wmp__moment-texte">${balise("m-texte", m.texte, pourEcrire)}</div></div></div><!--/moment-->`).join("");
    return `<div class="wmp__histoire wmp__histoire--chrono">` + bandeau + `<wmp-h-mode>chronologie</wmp-h-mode>${moments}</div>`;
  }
  function publier(p, r = {}) {
    const ecrire = r.pourEcrire === true;
    const b = (clef, v) => balise(clef, v, ecrire);
    const bouts = [];
    bouts.push(`<div class="wmp wmp--${p.modele}">`);
    bouts.push(`<wmp-modele>${p.modele}</wmp-modele>`);
    bouts.push(`<wmp-colonnes>${p.colonnes}</wmp-colonnes>`);
    bouts.push(`<div class="wmp__tete"><div class="wmp__titre">${b("titre", p.titre)}</div><div class="wmp__soustitre">${b("soustitre", p.sousTitre)}</div></div>`);
    if (p.modele === "classique") {
      bouts.push(`<div class="wmp__haut"><div class="wmp__avatar">` + cadre("wmp__cadre wmp__cadre--avatar", p.avatar, "avatar", "avatar-credit", p.avatarCredit, ecrire) + `</div><div class="wmp__infos"><div class="wmp__bandeau">SES INFORMATIONS</div>` + //  ── PAS D'ESPACE ENTRE L'ÉTIQUETTE ET LA VALEUR ────────────
      //
      //  « L'écart entre le champ et le contenu du champ est
      //  bizarre. Mets plutôt un after après le champ et rapproche
      //  le contenu du champ. » — 3 décembre.
      //
      //  L'écart était fait de DEUX choses qui s'ajoutaient : une
      //  marge de huit pixels sur l'étiquette, et une espace écrite
      //  ici, dans le balisage. Onze pixels mesurés sur le forum
      //  entre « ÂGE » et « 21 ans », sans rien pour dire que l'un
      //  nomme l'autre.
      //
      //  L'ESPACE PART, le deux-points arrive dans la feuille, et
      //  la ligne se range en flex : une valeur longue tient alors
      //  sa propre colonne au lieu de repasser sous l'étiquette.
      IDENTITE.map((c) => `<div class="wmp__info"><y>${c.etiquette}</y>${b(c.clef, p.identite[c.clef] ?? "")}</div>`).join("") + //  ── LE CARACTÈRE EST UNE INFORMATION, PAS UN BLOC ──────────
      //
      //  « Caractère : propose un champ plus haut. Comme dans la
      //  présentation. Le caractère va avec le reste des infos par
      //  contre. Donc ce n'est pas un bloc solitaire. » — 3
      //  décembre. Il était seul entre l'identité et l'histoire,
      //  avec son propre encadré : trois blocs là où il y a deux
      //  idées. Il rentre dans la carte d'identité, en dernier et
      //  sur toute sa largeur, parce qu'il se lit en lignes et pas
      //  en mots.
      `<div class="wmp__info wmp__info--large"><y>${"Caract\xE8re"}</y>${b("caractere", p.caractere)}</div></div></div>`);
    }
    bouts.push(histoireEnHtml(p.histoire, p.modele, ecrire));
    bouts.push(`<div class="wmp__liens wmp__liens--c${p.colonnes}"><div class="wmp__bandeau">${p.modele === "groupe" ? "LES PERSONNAGES" : "LES LIENS"}</div>` + p.personnes.map((x) => personneEnHtml(x, ecrire)).join("") + `</div>`);
    bouts.push(`<div class="wmp__attentes"><y>CE QUE J'ATTENDS</y> ${b("attentes", p.attentes)}</div>`);
    bouts.push(`</div>`);
    return bouts.join("");
  }
  function ressembleAUnPreLien(html) {
    return /<wmp-modele>(classique|groupe)<\/wmp-modele>/.test(html);
  }
  function lireHistoire(html) {
    const mode = lire(html, "h-mode");
    if (mode !== "chronologie") return {
      mode: "pave",
      texte: lire(html, "h-texte")
    };
    const moments = [];
    for (const m of html.matchAll(/<div class="wmp__moment">([\s\S]*?)<\/div><!--\/moment-->/g)) {
      const bloc2 = m[1];
      moments.push({
        date: lire(bloc2, "m-date"),
        texte: lire(bloc2, "m-texte"),
        image: lire(bloc2, "m-image"),
        credit: lire(bloc2, "m-credit")
      });
    }
    return {
      mode: "chronologie",
      moments
    };
  }
  function lirePreLien(html) {
    const modele = lire(html, "modele") === "groupe" ? "groupe" : "classique";
    const identite = Object.fromEntries(IDENTITE.map((c) => [
      c.clef,
      lire(html, c.clef)
    ]));
    const personnes = blocsDePersonne(html).map((bloc2, i) => ({
      //  LA FORME SE RELIT SUR LE CONTENEUR, parce qu'elle n'a pas de
      //  balise à elle : c'est une classe, et une classe suffit pour un
      //  booléen.
      ronde: /<div class="wmp__lien wmp__lien--rond">/.test(blocsDePersonneEntiers(html)[i] ?? ""),
      image: lire(bloc2, "p-image"),
      nom: lire(bloc2, "p-nom"),
      intitule: lire(bloc2, "p-intitule"),
      description: lire(bloc2, "p-description"),
      credit: lire(bloc2, "p-credit")
    }));
    return {
      modele,
      titre: lire(html, "titre"),
      sousTitre: lire(html, "soustitre"),
      avatar: lire(html, "avatar"),
      //  `avatar-credit` ET PAS `avatar` : `lire` n'est pas gourmand et
      //  les deux balises sont distinctes, donc aucune des deux ne
      //  mange l'autre.
      avatarCredit: lire(html, "avatar-credit"),
      identite,
      caractere: lire(html, "caractere"),
      histoire: lireHistoire(html),
      //  AU MOINS UN BLOC, toujours : un pré-lien relu sans aucun lien
      //  rouvrirait un formulaire sans rien à remplir.
      personnes: personnes.length === 0 ? [
        personneVide()
      ] : personnes,
      colonnes: lireColonnes(lire(html, "colonnes")),
      attentes: lire(html, "attentes")
    };
  }
  function blocsDePersonneEntiers(html) {
    const out = [];
    for (const m of html.matchAll(new RegExp(UN_BLOC_DE_LIEN))) out.push(m[0]);
    return out;
  }

  // src/navigateur/roles.ts
  var FAMILLES = [
    "champion",
    "jouable",
    "pre-lien",
    "ombre",
    "protection"
  ];
  var texte = (v) => typeof v === "string" ? v.trim() : "";
  function rolesDepuis(brut) {
    if (!Array.isArray(brut)) return [];
    return brut.flatMap((r) => {
      if (r === null || typeof r !== "object") return [];
      const o = r;
      const famille = FAMILLES.find((f) => f === o.famille);
      const titre2 = texte(o.titre);
      if (famille === void 0 || titre2 === "" || texte(o.cle) === "") return [];
      const tenus = (Array.isArray(o.tenus) ? o.tenus : []).flatMap((t) => {
        if (t === null || typeof t !== "object") return [];
        const x = t;
        const etat = x.etat === "joue" ? "joue" : x.etat === "reserve" ? "reserve" : null;
        if (etat === null) return [];
        return [
          {
            id: Number(x.id) || 0,
            etat,
            qui: texte(x.qui),
            compte: Number(x.compte) > 0 ? Number(x.compte) : 0
          }
        ];
      });
      return [
        {
          cle: texte(o.cle),
          famille,
          groupe: texte(o.groupe),
          titre: titre2,
          sousTitre: texte(o.sousTitre),
          pnj: o.pnj === true,
          plusieurs: o.plusieurs === true,
          tenus
        }
      ];
    });
  }
  function etatDuRole(r) {
    if (r.pnj) return "pnj";
    if (r.plusieurs) return "ouvert";
    const t = r.tenus[0];
    return t === void 0 ? "libre" : t.etat;
  }
  function cleDeRole(texte7) {
    return texte7.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function parCle(roles) {
    return new Map(roles.map((r) => [
      r.cle,
      r
    ]));
  }
  function motDuPoste(r) {
    const e = etatDuRole(r);
    if (e === "joue") return {
      mot: "poste pris",
      reserve: false
    };
    if (e === "reserve") return {
      mot: "poste r\xE9serv\xE9",
      reserve: true
    };
    return {
      mot: "poste vacant",
      reserve: false
    };
  }
  function cleDuPosteParAdresse(adresse2, arenes) {
    const numero = (a2) => {
      let chemin = a2;
      try {
        chemin = new URL(a2, "https://forum.invalid").pathname;
      } catch {
        return null;
      }
      return chemin.match(/^\/f(\d+)(?:-|$)/)?.[1] ?? null;
    };
    const n = numero(adresse2);
    if (n === null) return null;
    const a = arenes.find((x) => numero(x.forum) === n);
    return a === void 0 ? null : `champion:${a.slug}`;
  }
  function arenesDepuis(brut) {
    const liste3 = brut?.arenes;
    if (!Array.isArray(liste3)) return [];
    return liste3.flatMap((a) => {
      const o = a;
      return o !== null && typeof o.slug === "string" && typeof o.forum === "string" ? [
        {
          slug: o.slug,
          forum: o.forum
        }
      ] : [];
    });
  }

  // src/navigateur/repertoire-des-pre-liens.ts
  function debutDe(texte7, longueur) {
    const net = texte7.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    if (net.length <= longueur) return net;
    const coupe = net.slice(0, longueur + 1);
    const espace = coupe.lastIndexOf(" ");
    return `${coupe.slice(0, espace > 0 ? espace : longueur).replace(/[\s,;:.]+$/, "")}\u2026`;
  }
  function image(adresse2) {
    const nette = adresse2.trim();
    return /^https?:\/\/\S+$/i.test(nette) ? nette : null;
  }
  function preLienDuSujet(html, sujet2) {
    if (!ressembleAUnPreLien(html)) return null;
    const p = lirePreLien(html);
    const moment = p.histoire.mode === "chronologie" ? p.histoire.moments.find((m) => m.texte.trim() !== "") : void 0;
    const histoire = p.histoire.mode === "pave" ? p.histoire.texte : moment === void 0 ? "" : [
      moment.date.trim(),
      moment.texte
    ].filter((x) => x !== "").join(" : ");
    const titre2 = debutDe(p.titre, 80);
    return {
      adresse: sujet2.adresse,
      titre: titre2 === "" ? sujet2.titre : titre2,
      histoire: debutDe(histoire, 320),
      image: image(p.avatar),
      age: p.modele === "groupe" ? "" : debutDe(p.identite["i-age"] ?? "", 40),
      groupe: p.modele !== "groupe" ? null : p.personnes.map((x) => ({
        nom: debutDe(x.nom, 60),
        image: image(x.image),
        info: debutDe(x.intitule, 60),
        texte: debutDe(x.description, 180)
      })).filter((x) => x.nom !== "" || x.info !== "" || x.texte !== "" || x.image !== null)
    };
  }
  var objet = (x) => typeof x === "object" && x !== null ? x : {};
  var liste = (x) => Array.isArray(x) ? x : [];
  var mot = (x) => typeof x === "string" ? x.trim() : "";
  function enPhrase(texte7) {
    const bas = texte7.toLowerCase().replace(/\s+-\s+/g, ", ").replace(/^f\/m/, "F/M");
    return bas.charAt(0).toUpperCase() + bas.slice(1);
  }
  function preLiensDuStaff(brut) {
    const arenes = new Map(liste(objet(brut.arenes).arenes).map((a) => [
      mot(objet(a).slug),
      objet(a)
    ]));
    const champions = Object.entries(objet(objet(brut.champions).champions)).map(([slug2, c]) => ({
      slug: slug2,
      c: objet(c),
      a: arenes.get(slug2) ?? {}
    })).sort((x, y) => Number(x.a.niveau ?? 0) - Number(y.a.niveau ?? 0)).map(({ slug: slug2, c, a }) => ({
      slug: slug2,
      nom: mot(c.nomDuPoste),
      type: mot(a.type),
      age: mot(c.age).replace(/\.$/, ""),
      traits: mot(c.traits).replace(/\.?$/, "."),
      reservePar: mot(c.reservePar) === "" ? null : mot(c.reservePar),
      libre: mot(c.statut) === "libre"
    }));
    const jouables = liste(objet(objet(brut.personnages).celebrites).fiches).map(objet).filter((f) => f.statut === "jouable").map((f) => ({
      nom: mot(f.nom),
      image: image(mot(f.avatar)),
      info: mot(f.role),
      texte: debutDe(mot(f.texte), 240)
    }));
    const intrigues = liste(objet(brut.preLiens).intrigues).map(objet).map((i) => ({
      titre: mot(i.titre),
      histoire: debutDe(mot(liste(i.histoire)[0]), 260),
      roles: liste(i.roles).map(liste).map((r) => ({
        nom: mot(r[0]),
        age: enPhrase(mot(r[1])),
        texte: debutDe(mot(r[2]), 200)
      }))
    }));
    return {
      champions,
      jouables,
      intrigues
    };
  }
  var combienDuStaff = (s) => s.champions.length + s.jouables.length + s.intrigues.reduce((n, i) => n + i.roles.length, 0);
  function avecLesRoles(s, roles) {
    if (roles.length === 0) return s;
    const places2 = parCle(roles);
    const champions = s.champions.map((c) => {
      const r = places2.get(`champion:${c.slug}`);
      if (r === void 0) return c;
      const t = r.tenus[0];
      const etat = etatDuRole(r);
      return {
        ...c,
        libre: etat === "libre",
        reservePar: etat === "reserve" && t !== void 0 && t.qui !== "" ? t.qui : null,
        jouePar: etat === "joue" && t !== void 0 ? t.qui : null
      };
    });
    const jouables = s.jouables.map((p) => {
      const r = places2.get(`jouable:${cleDeRole(p.nom)}`);
      if (r === void 0) return p;
      return {
        ...p,
        etat: etatDuRole(r),
        tenuPar: r.tenus[0]?.qui ?? ""
      };
    });
    const intrigues = s.intrigues.map((i) => ({
      ...i,
      roles: i.roles.map((x) => {
        const r = places2.get(`pre-lien:${cleDeRole(i.titre)}:${cleDeRole(x.nom)}`);
        return r === void 0 ? x : {
          ...x,
          pris: r.tenus.map((t) => t.qui).filter((q) => q !== "")
        };
      })
    }));
    return {
      champions,
      jouables,
      intrigues
    };
  }

  // src/adaptateurs/navigateur/module-postes-des-roles.ts
  var POSTES_DES_ROLES = "[data-wm-role], a.wm-poste";
  function poserLesPostesDesRoles(doc, roles, arenes = []) {
    if (roles.length === 0) return 0;
    const places2 = parCle(roles);
    let n = 0;
    for (const poste of doc.querySelectorAll(POSTES_DES_ROLES)) {
      const cle = poste.dataset.wmRole ?? cleDuPosteParAdresse(poste.getAttribute("href") ?? "", arenes) ?? "";
      const r = places2.get(cle);
      const etat = poste.querySelector(".wm-poste__etat");
      if (r === void 0 || etat === null) continue;
      const { mot: mot5, reserve } = motDuPoste(r);
      etat.textContent = mot5;
      etat.classList.toggle("wm-poste__etat--reserve", reserve);
      etat.classList.toggle("wm-poste__etat--pris", mot5 === "poste pris");
      n++;
    }
    return n;
  }

  // src/domaine/marche.ts
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var TYPE = /^[a-z]{3,12}$/;
  var MOT_MAX = 200;
  var PRIX_MAX = 9999999;
  function encoder(texte7) {
    return encodeURIComponent(texte7).replace(/[!'()*.~_-]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  }
  function decoder(brut) {
    try {
      return decodeURIComponent(brut ?? "").trim();
    } catch {
      return "";
    }
  }
  var carteEcrite = (c) => [
    c.especeId,
    c.niveau,
    c.sexe,
    encoder(c.surnom ?? "")
  ];
  function ecrireLeGeste(g2) {
    const champs = (() => {
      switch (g2.quoi) {
        case "annonce":
          return [
            g2.sorte,
            g2.pokemonId,
            ...carteEcrite(g2.carte),
            g2.voeu.quoi === "espece" ? g2.voeu.especeId : 0,
            g2.voeu.quoi === "espece" ? g2.voeu.niveau : 0,
            g2.voeu.quoi === "type" ? g2.voeu.type : "",
            g2.prix,
            encoder(g2.mot.slice(0, MOT_MAX))
          ];
        case "propose":
          return [
            g2.annonceId,
            g2.pokemonId,
            ...carteEcrite(g2.carte),
            ...carteEcrite(g2.contre),
            encoder(g2.pseudo)
          ];
        case "prend":
          return [
            g2.annonceId,
            ...carteEcrite(g2.carte),
            g2.prix,
            encoder(g2.pseudo)
          ];
        case "repond":
          return [
            g2.reponse,
            g2.propositionId,
            ...carteEcrite(g2.carte),
            ...carteEcrite(g2.contre),
            encoder(g2.pseudo),
            g2.propositionRang
          ];
        case "retire":
          return [
            g2.annonceId,
            ...carteEcrite(g2.carte)
          ];
      }
    })();
    return `[[WM-MARCHE:${[
      g2.quoi,
      ...champs
    ].join(",")}]]`;
  }
  function entier(brut, min, max) {
    if (brut === void 0 || !/^\d{1,15}$/.test(brut)) return null;
    const n = Number(brut);
    return n >= min && n <= max ? n : null;
  }
  function carteLue(champs, de) {
    const especeId = entier(champs[de], 1, 99999);
    const niveau = entier(champs[de + 1], 1, 100);
    if (especeId === null || niveau === null) return null;
    const sexe = champs[de + 2];
    const surnom = decoder(champs[de + 3]);
    return {
      especeId,
      niveau,
      sexe: sexe === "m" || sexe === "f" ? sexe : "inconnu",
      surnom: surnom === "" ? null : surnom
    };
  }
  function voeuLu(champs, de) {
    const especeId = entier(champs[de], 1, 99999);
    if (especeId !== null) {
      return {
        quoi: "espece",
        especeId,
        niveau: entier(champs[de + 1], 1, 100) ?? 1
      };
    }
    const type = champs[de + 2];
    return TYPE.test(type) ? {
      quoi: "type",
      type
    } : {
      quoi: "tout"
    };
  }
  var GESTES_MAX = 10;
  function lireLesGestes(texte7) {
    return [
      ...texte7.matchAll(/\[\[WM-MARCHE:([^\]]*)\]\]/g)
    ].map((m) => lireUnMarqueur(m[1]));
  }
  function lireUnMarqueur(contenu) {
    const [quoi, ...c] = contenu.split(",");
    const uuid = (i) => UUID.test(c[i] ?? "") ? c[i] : null;
    switch (quoi) {
      case "annonce": {
        const sorte = c[0];
        const pokemonId = uuid(1);
        const carte2 = carteLue(c, 2);
        const prix = entier(c[9], 0, PRIX_MAX);
        if (sorte !== "echange" && sorte !== "vente" && sorte !== "don") return "illisible";
        if (pokemonId === null || carte2 === null || prix === null) return "illisible";
        if (sorte === "vente" && prix < 1) return "illisible";
        return {
          quoi,
          sorte,
          pokemonId,
          carte: carte2,
          voeu: sorte === "echange" ? voeuLu(c, 6) : {
            quoi: "tout"
          },
          prix: sorte === "vente" ? prix : 0,
          mot: decoder(c[10]).slice(0, MOT_MAX)
        };
      }
      case "propose": {
        const annonceId = uuid(0);
        const pokemonId = uuid(1);
        const carte2 = carteLue(c, 2);
        const contre = carteLue(c, 6);
        if (annonceId === null || pokemonId === null || carte2 === null || contre === null) {
          return "illisible";
        }
        return {
          quoi,
          annonceId,
          pokemonId,
          carte: carte2,
          contre,
          pseudo: decoder(c[10])
        };
      }
      case "prend": {
        const annonceId = uuid(0);
        const carte2 = carteLue(c, 1);
        const prix = entier(c[5], 0, PRIX_MAX);
        if (annonceId === null || carte2 === null || prix === null) return "illisible";
        return {
          quoi,
          annonceId,
          carte: carte2,
          prix,
          pseudo: decoder(c[6])
        };
      }
      case "repond": {
        const reponse = c[0];
        const propositionId = entier(c[1], 1, Number.MAX_SAFE_INTEGER);
        const carte2 = carteLue(c, 2);
        const contre = carteLue(c, 6);
        if (reponse !== "accepte" && reponse !== "refuse") return "illisible";
        if (propositionId === null || carte2 === null || contre === null) return "illisible";
        return {
          quoi,
          reponse,
          propositionId,
          propositionRang: entier(c[11], 1, 999) ?? 1,
          carte: carte2,
          contre,
          pseudo: decoder(c[10])
        };
      }
      case "retire": {
        const annonceId = uuid(0);
        const carte2 = carteLue(c, 1);
        return annonceId === null || carte2 === null ? "illisible" : {
          quoi,
          annonceId,
          carte: carte2
        };
      }
      default:
        return "illisible";
    }
  }

  // src/navigateur/boutique.ts
  function pokedollars(montant) {
    return `${montant.toLocaleString("fr-FR")} \u20BD`;
  }

  // src/navigateur/marche.ts
  var clefDuGeste = (messageId, rang) => `${messageId}:${rang}`;
  var objet2 = (v) => v !== null && typeof v === "object" && !Array.isArray(v) ? v : {};
  var liste2 = (v) => Array.isArray(v) ? v : [];
  var entier2 = (v) => typeof v === "number" && Number.isInteger(v) ? v : null;
  var texte2 = (v) => typeof v === "string" ? v : "";
  function carteDepuis(v) {
    const o = objet2(v);
    const especeId = entier2(o.especeId);
    const niveau = entier2(o.niveau);
    if (especeId === null || niveau === null || texte2(o.espece) === "") return null;
    return {
      especeId,
      espece: texte2(o.espece),
      niveau,
      sexe: o.sexe === "m" || o.sexe === "f" ? o.sexe : "inconnu",
      surnom: texte2(o.surnom) === "" ? null : texte2(o.surnom),
      types: liste2(o.types).filter((t) => typeof t === "string"),
      chromatique: o.chromatique === true
    };
  }
  function lireLeMarche(brut) {
    const o = objet2(brut);
    const annonces = liste2(o.annonces).flatMap((x) => {
      const a = objet2(x);
      const carte2 = carteDepuis(a.carte);
      const sorte = a.sorte;
      const messageId = entier2(a.messageId);
      if (sorte !== "echange" && sorte !== "vente" && sorte !== "don") return [];
      if (carte2 === null || messageId === null || texte2(a.id) === "") return [];
      return [
        {
          id: texte2(a.id),
          messageId,
          sorte,
          pseudo: texte2(a.pseudo),
          forumUserId: entier2(a.forumUserId) ?? 0,
          carte: carte2,
          voeuEspeceId: entier2(a.voeuEspeceId),
          voeuEspece: texte2(a.voeuEspece) || null,
          voeuNiveau: entier2(a.voeuNiveau) ?? 1,
          voeuType: texte2(a.voeuType) || null,
          prix: entier2(a.prix) ?? 0,
          mot: texte2(a.mot),
          jusquAu: texte2(a.jusquAu),
          propositions: entier2(a.propositions) ?? 0
        }
      ];
    });
    const messages2 = /* @__PURE__ */ new Map();
    for (const x of liste2(o.messages)) {
      const m = objet2(x);
      const id = entier2(m.messageId);
      if (id === null) continue;
      messages2.set(clefDuGeste(id, entier2(m.rang) ?? 1), {
        etat: texte2(m.etat),
        reponseDe: entier2(m.reponseDe)
      });
    }
    return {
      annonces,
      messages: messages2
    };
  }
  function lireMonMarche(brut) {
    if (brut === null || brut === void 0 || !Array.isArray(objet2(brut).pokemon)) return null;
    const o = objet2(brut);
    return {
      pokedollars: entier2(o.pokedollars) ?? 0,
      pokemon: liste2(o.pokemon).flatMap((x) => {
        const p = objet2(x);
        const carte2 = carteDepuis(p);
        if (carte2 === null || texte2(p.id) === "") return [];
        return [
          {
            ...carte2,
            id: texte2(p.id),
            rang: p.ou === "equipe" ? "\xC9quipe" : p.ou === "pension" ? "Pension" : `Bo\xEEte ${entier2(p.boite) ?? 1}`,
            empeche: texte2(p.empeche) || null
          }
        ];
      })
    };
  }
  var TYPES = {
    acier: "Acier",
    combat: "Combat",
    dragon: "Dragon",
    eau: "Eau",
    electrik: "\xC9lectrik",
    fee: "F\xE9e",
    feu: "Feu",
    glace: "Glace",
    insecte: "Insecte",
    normal: "Normal",
    plante: "Plante",
    poison: "Poison",
    psy: "Psy",
    roche: "Roche",
    sol: "Sol",
    spectre: "Spectre",
    tenebres: "T\xE9n\xE8bres",
    vol: "Vol"
  };
  var LES_TYPES = Object.entries(TYPES);
  var nomDuType = (t) => TYPES[t] ?? t;
  var nomDe = (c) => c.surnom ?? c.espece;
  function faitsDe(c) {
    return [
      ...c.surnom === null ? [] : [
        c.espece
      ],
      `Niv. ${c.niveau}`,
      ...c.sexe === "inconnu" ? [] : [
        c.sexe === "f" ? "femelle" : "m\xE2le"
      ],
      ...c.types.length === 0 ? [] : [
        c.types.map(nomDuType).join(" et ")
      ],
      ...c.chromatique ? [
        "chromatique"
      ] : []
    ].join(", ");
  }
  function contreQuoi(a) {
    if (a.sorte === "vente") return {
      quoi: pokedollars(a.prix),
      detail: ""
    };
    if (a.sorte === "don") return {
      quoi: "Rien",
      detail: "au premier qui le demande"
    };
    if (a.voeuEspece !== null) {
      return {
        quoi: a.voeuEspece,
        detail: a.voeuNiveau > 1 ? `\xE0 partir du niveau ${a.voeuNiveau}` : "peu importe le niveau"
      };
    }
    if (a.voeuType !== null) {
      return {
        quoi: `Un type ${nomDuType(a.voeuType)}`,
        detail: "n'importe lequel"
      };
    }
    return {
      quoi: "Ouvert \xE0 tout",
      detail: "aucune pr\xE9f\xE9rence"
    };
  }
  function correspond2(a, p) {
    if (a.voeuEspeceId !== null) {
      return p.especeId === a.voeuEspeceId && p.niveau >= a.voeuNiveau;
    }
    return a.voeuType === null ? null : p.types.includes(a.voeuType);
  }
  function avisSur(a, p) {
    const bon = correspond2(a, p);
    if (bon === null) return `${a.pseudo} regarde toutes les propositions.`;
    return bon ? `${nomDe(p)} est ce que ${a.pseudo} cherche.` : `${nomDe(p)} n'est pas ce que ${a.pseudo} cherche. Tu peux le proposer quand m\xEAme.`;
  }
  function pourquoiPas(code) {
    switch (code) {
      case "DERNIER":
        return "ton dernier Pok\xE9mon";
      case "OBSCUR":
        return "Obscur";
      case "EN_PENSION":
        return "en pension";
      case "EN_COMBAT":
        return "au combat";
      case "AU_MARCHE":
        return "d\xE9j\xE0 au march\xE9";
      default:
        return "indisponible";
    }
  }
  function erreurPour(p) {
    const nom = nomDe(p);
    switch (p.empeche) {
      case "DERNIER":
        return `${nom} est ton dernier Pok\xE9mon : tu ne peux pas t'en s\xE9parer. Attrapes-en un autre d'abord.`;
      case "OBSCUR":
        return `${nom} est un Pok\xE9mon Obscur : il ne se vend ni ne s'\xE9change.`;
      case "EN_PENSION":
        return `${nom} est en pension : reprends-le d'abord.`;
      case "EN_COMBAT":
        return `${nom} est en plein combat : attends la fin.`;
      case "AU_MARCHE":
        return `${nom} est d\xE9j\xE0 au march\xE9 : retire son annonce d'abord.`;
      default:
        return `${nom} n'est pas disponible pour l'instant.`;
    }
  }
  var INCONNU = "inconnu";
  function etatDit(g2, etat) {
    if (etat === null) {
      return "Le Ma\xEEtre du Jeu s'en occupe \xE0 son prochain passage.";
    }
    if (etat === INCONNU) return "";
    if (etat === "refus") return "\xC7a n'a pas pu se faire. Le Ma\xEEtre du Jeu t'a r\xE9pondu.";
    if (g2.quoi === "annonce") {
      return {
        ouverte: "Au tableau.",
        conclue: "Conclu : il a trouv\xE9 quelqu'un.",
        retiree: "Annonce retir\xE9e.",
        perimee: "Annonce expir\xE9e apr\xE8s trente jours."
      }[etat] ?? "";
    }
    if (g2.quoi === "propose") {
      return {
        attend: `En attente de la r\xE9ponse de ${g2.pseudo}.`,
        acceptee: "Accept\xE9e : l'\xE9change est fait.",
        refusee: "Refus\xE9e.",
        caduque: "L'annonce s'est ferm\xE9e avant la r\xE9ponse."
      }[etat] ?? "";
    }
    if (g2.quoi === "repond") return etat === "echange" ? "L'\xE9change est fait." : "C'est not\xE9.";
    if (g2.quoi === "retire") return "Annonce retir\xE9e.";
    return "Conclu.";
  }
  var mention = (pseudo) => pseudo === "" ? "" : `@"${pseudo}" `;
  function phraseDuGeste(g2, espece) {
    const n = (c) => c.surnom ?? espece(c.especeId) ?? "un Pok\xE9mon";
    switch (g2.quoi) {
      case "annonce":
        if (g2.sorte === "vente") return `Je vends ${n(g2.carte)} pour ${pokedollars(g2.prix)}.`;
        if (g2.sorte === "don") return `Je donne ${n(g2.carte)}.`;
        return g2.voeu.quoi === "espece" ? `J'\xE9change ${n(g2.carte)} contre ${espece(g2.voeu.especeId) ?? "un Pok\xE9mon"}.` : g2.voeu.quoi === "type" ? `J'\xE9change ${n(g2.carte)} contre un type ${nomDuType(g2.voeu.type)}.` : `J'\xE9change ${n(g2.carte)}, ouvert \xE0 tout.`;
      case "propose":
        return `Je te propose ${n(g2.carte)} contre ${n(g2.contre)}.`;
      case "prend":
        return g2.prix > 0 ? `Je t'ach\xE8te ${n(g2.carte)} pour ${pokedollars(g2.prix)}.` : `Je veux bien ${n(g2.carte)}.`;
      case "repond":
        return g2.reponse === "accepte" ? `J'accepte ${n(g2.carte)} contre ${n(g2.contre)}.` : `Non merci pour ${n(g2.carte)}.`;
      case "retire":
        return `Je retire l'annonce de ${n(g2.carte)}.`;
    }
  }
  function texteDuGeste(g2, espece) {
    const qui = "pseudo" in g2 ? mention(g2.pseudo) : "";
    return `${qui}${phraseDuGeste(g2, espece)}
${ecrireLeGeste(g2)}`;
  }
  var CITATION = /\[quote[^\]]*\][\s\S]*?\[\/quote\]/gi;
  function gestesDeLaReponse(texte7) {
    return lireLesGestes(texte7.replace(CITATION, "")).filter((g2) => g2 !== "illisible");
  }
  function ecrireLesGestes(avant, gestes, espece) {
    const citations = [];
    const reste = avant.replace(CITATION, (c) => `\0${citations.push(c) - 1}\0`).replace(/(?:^|\n)[^\n]*\n?\[\[WM-MARCHE:[^\]]*\]\]/g, "").trim().replace(/\u0000(\d+)\u0000/g, (_, i) => citations[Number(i)]);
    return [
      ...reste === "" ? [] : [
        reste
      ],
      ...gestes.map((g2) => texteDuGeste(g2, espece))
    ].join("\n\n");
  }
  function cible(g2) {
    switch (g2.quoi) {
      case "annonce":
        return `pokemon ${g2.pokemonId}`;
      case "propose":
        return `annonce ${g2.annonceId} ${g2.pokemonId}`;
      case "prend":
      case "retire":
        return `annonce ${g2.annonceId}`;
      case "repond":
        return `proposition ${g2.propositionId} ${g2.propositionRang}`;
    }
  }
  var enlever = (gestes, g2) => gestes.filter((x) => cible(x) !== cible(g2));
  function ajouter(gestes, g2, mien) {
    const autres = enlever(gestes, g2);
    if (autres.length >= GESTES_MAX) {
      return `Un message porte ${GESTES_MAX} demandes au plus. Envoie celui-ci, puis continue.`;
    }
    if (mien !== null && g2.quoi === "prend" && g2.prix > 0) {
      const deja = autres.reduce((n, x) => n + (x.quoi === "prend" ? x.prix : 0), 0);
      const manque = deja + g2.prix - mien.pokedollars;
      if (manque > 0) {
        return `Avec ce que tu ach\xE8tes d\xE9j\xE0 dans ce message, il te manque ${pokedollars(manque)}.`;
      }
    }
    if (mien !== null && g2.quoi === "annonce" && g2.sorte !== "echange") {
      const partis = new Set(autres.flatMap((x) => x.quoi === "annonce" && x.sorte !== "echange" ? [
        x.pokemonId
      ] : []));
      if (!mien.pokemon.some((p) => p.id !== g2.pokemonId && !partis.has(p.id))) {
        return "Avec les autres de ce message, ce serait ton dernier Pok\xE9mon : garde-en un.";
      }
    }
    return [
      ...autres,
      g2
    ];
  }
  function especeDite(dit, noms) {
    const clef = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const cherche = clef(dit);
    if (cherche === "") return null;
    for (const [id, nom] of noms) if (clef(nom) === cherche) return id;
    return null;
  }

  // src/adaptateurs/navigateur/module-repertoire-des-pre-liens.ts
  var REPERTOIRE_DES_PRE_LIENS = "[data-wm-pre-liens]";
  var CHAMPIONS = "/t1002-les-champions";
  var JOUABLES = "/h6-personnages-jouables-champions-celebrites";
  var INTRIGUES = "/t1009-pre-liens-de-rhode";
  var analyser = (html) => new DOMParser().parseFromString(html, "text/html");
  var DE_FRONT = 4;
  async function lireLesPreLiens(forumId, lire4, memoire) {
    const gardes = memoire.lire();
    if (gardes !== null) return gardes;
    const pages = [
      `/f${forumId}-`
    ];
    const sujets = /* @__PURE__ */ new Map();
    const suivante = new RegExp(`^/f${forumId}p\\d+-`);
    for (let i = 0; i < pages.length; i += 1) {
      const doc = analyser(await lire4(pages[i]));
      for (const a of doc.querySelectorAll("a.topictitle")) {
        const adresse2 = (a.getAttribute("href") ?? "").replace(/[?#].*$/, "");
        const id = /^\/t(\d+)(?:p\d+)?-/.exec(adresse2);
        if (id === null) continue;
        sujets.set(id[1], {
          //  TOUJOURS LA PREMIÈRE PAGE : le pré-lien est le premier message.
          adresse: adresse2.replace(/^(\/t\d+)p\d+-/, "$1-"),
          titre: (a.textContent ?? "").trim()
        });
      }
      for (const a of doc.querySelectorAll("a[href]")) {
        const adresse2 = (a.getAttribute("href") ?? "").replace(/[?#].*$/, "");
        if (suivante.test(adresse2) && !pages.includes(adresse2)) pages.push(adresse2);
      }
    }
    const file = [
      ...sujets.values()
    ];
    const lus = file.map(() => null);
    let entier8 = true;
    let rang = 0;
    const ouvrier = async () => {
      while (rang < file.length) {
        const ici = rang++;
        try {
          const doc = analyser(await lire4(file[ici].adresse));
          const bloc2 = doc.querySelector(".postbody .content")?.querySelector(".wmp");
          if (bloc2) lus[ici] = preLienDuSujet(bloc2.outerHTML, file[ici]);
        } catch {
          entier8 = false;
        }
      }
    };
    await Promise.all(Array.from({
      length: DE_FRONT
    }, ouvrier));
    const trouves = lus.filter((x) => x !== null);
    if (entier8) memoire.garder(trouves);
    return trouves;
  }
  function memoireDeSession(coffre, maintenant) {
    const CLEF = "wm-pre-liens-1";
    const DUREE = 10 * 60 * 1e3;
    return {
      lire() {
        try {
          const lu3 = JSON.parse(coffre.getItem(CLEF) ?? "null");
          const age = maintenant() - Number(lu3?.le);
          return age >= 0 && age < DUREE && Array.isArray(lu3.lus) ? lu3.lus : null;
        } catch {
          return null;
        }
      },
      garder(lus) {
        try {
          coffre.setItem(CLEF, JSON.stringify({
            le: maintenant(),
            lus
          }));
        } catch {
        }
      }
    };
  }
  function el(doc, nom, classe = "", texte7) {
    const e = doc.createElement(nom);
    if (classe !== "") e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function cadre2(doc, adresse2, classe) {
    const c = el(doc, "div", `wm-prl__cadre wm-prl__cadre--${classe}`);
    if (adresse2 === null) return c;
    const img = el(doc, "img", "wm-prl__image");
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", () => img.remove());
    img.src = adresse2;
    c.append(img);
    return c;
  }
  function lien2(doc, adresse2, mot5, de) {
    const a = el(doc, "a", "wm-prl__lien", mot5);
    a.href = adresse2;
    a.setAttribute("aria-label", `${mot5} : ${de}`);
    return a;
  }
  var ligne = (doc, classe, texte7) => texte7 === "" ? [] : [
    el(doc, "p", classe, texte7)
  ];
  function titre(doc, mot5, combien) {
    const t = el(doc, "h3", "wm-prl__titre", mot5);
    t.append(el(doc, "span", "wm-prl__combien", combien));
    return t;
  }
  var compter = (n, un) => `${n} ${un}${n > 1 ? "s" : ""}`;
  function affiche(doc, adresse2, classe, nom, info) {
    const c = cadre2(doc, adresse2, classe);
    const pied = el(doc, "div", "wm-prl__affiche");
    pied.append(nom, ...ligne(doc, "wm-prl__info", info));
    c.append(pied);
    return c;
  }
  function laGalerie(doc, lus, ecrire) {
    if (lus.length === 0) {
      const vide = el(doc, "p", "wm-prl__vide", "Aucun membre n'a encore propos\xE9 de pr\xE9-lien. ");
      const a = el(doc, "a", "", "\xC9crire le premier");
      a.href = ecrire;
      vide.append(a);
      return [
        vide
      ];
    }
    const seuls = lus.filter((p) => p.groupe === null);
    const groupes = lus.filter((p) => p.groupe !== null);
    const rayon = (mot5, nb, ...dedans) => {
      const bloc2 = el(doc, "section", "wm-prl__rayon");
      bloc2.append(titre(doc, mot5, compter(nb, "pr\xE9-lien")), ...dedans);
      return bloc2;
    };
    const blocs = [];
    if (seuls.length > 0) {
      const grille = el(doc, "div", "wm-prl__galerie");
      for (const p of seuls) {
        const carte2 = el(doc, "article", "wm-prl__carte wm-prl__portrait");
        const dit = el(doc, "div", "wm-prl__dit");
        dit.append(...ligne(doc, "wm-prl__debut wm-prl__debut--5", p.histoire), lien2(doc, p.adresse, "Lire le pr\xE9-lien", p.titre));
        const nom = el(doc, "h4", "wm-prl__nom", p.titre);
        carte2.append(affiche(doc, p.image, "portrait", nom, p.age), dit);
        grille.append(carte2);
      }
      const place = el(doc, "a", "wm-prl__place");
      place.href = ecrire;
      const plus = el(doc, "span", "wm-prl__plus", "+");
      plus.setAttribute("aria-hidden", "true");
      place.append(plus, el(doc, "span", "wm-prl__nom", "Et le tien ?"), el(doc, "span", "", "Propose un pr\xE9-lien"));
      grille.append(place);
      blocs.push(rayon("Un personnage", seuls.length, grille));
    }
    if (groupes.length > 0) {
      const cartes = groupes.map((g2) => {
        const persos = g2.groupe ?? [];
        const carte2 = el(doc, "article", "wm-prl__carte wm-prl__groupe");
        const entete = el(doc, "div", "wm-prl__entete");
        const nom = el(doc, "div");
        nom.append(el(doc, "h4", "wm-prl__nom wm-prl__nom--grand", g2.titre), ...ligne(doc, "wm-prl__info", persos.length === 0 ? "" : compter(persos.length, "personnage")));
        entete.append(nom, lien2(doc, g2.adresse, "Lire le pr\xE9-lien", g2.titre));
        carte2.append(entete, ...ligne(doc, "wm-prl__debut", g2.histoire));
        const grille = el(doc, "div", "wm-prl__galerie");
        for (const p of persos) {
          const un = el(doc, "div", "wm-prl__membre");
          un.append(affiche(doc, p.image, "membre", el(doc, "h5", "wm-prl__nom", p.nom), p.info));
          if (p.texte !== "") {
            const dit = el(doc, "div", "wm-prl__dit");
            dit.append(...ligne(doc, "wm-prl__debut wm-prl__debut--4", p.texte));
            un.append(dit);
          }
          grille.append(un);
        }
        if (persos.length > 0) carte2.append(grille);
        return carte2;
      });
      blocs.push(rayon("Un groupe", groupes.length, ...cartes));
    }
    return blocs;
  }
  function fiche(doc, p, ou, mot5, faits = [], etat = []) {
    const carte2 = el(doc, "article", "wm-prl__carte wm-prl__fiche");
    const pied = el(doc, "div", "wm-prl__pied");
    pied.append(...etat, lien2(doc, ou, mot5, p.nom));
    const dit = el(doc, "div", "wm-prl__dit");
    dit.append(el(doc, "h4", "wm-prl__nom", p.nom), ...ligne(doc, "wm-prl__info", p.info), ...faits, ...ligne(doc, "wm-prl__debut wm-prl__debut--4", p.texte), pied);
    carte2.append(cadre2(doc, p.image, "fiche"), dit);
    return carte2;
  }
  function leRegistre(doc, s, photo) {
    const rayon = (mot5, combien, ...dedans) => {
      const bloc2 = el(doc, "section", "wm-prl__rayon");
      bloc2.append(titre(doc, mot5, combien), ...dedans);
      return {
        mot: mot5,
        bloc: bloc2
      };
    };
    const paire = (cartes) => {
      const g2 = el(doc, "div", "wm-prl__registre");
      g2.append(...cartes);
      return g2;
    };
    const rayons = [];
    if (s.champions.length > 0) {
      rayons.push(rayon("Champions", `${compter(s.champions.filter((c) => c.libre).length, "libre")} sur ${s.champions.length}`, paire(s.champions.map((c) => {
        const etat = c.libre ? "Libre" : c.jouePar !== void 0 && c.jouePar !== null ? c.jouePar === "" ? "Jou\xE9" : `Jou\xE9 par ${c.jouePar}` : c.reservePar === null ? "R\xE9serv\xE9" : `R\xE9serv\xE9 par ${c.reservePar}`;
        const faits = el(doc, "p", "wm-prl__faits");
        const type = el(doc, "span", `wm-type wm-type--${c.type}`, nomDuType(c.type));
        type.dataset.wmType = c.type;
        faits.append(type, el(doc, "span", "", c.age));
        const pastille2 = el(doc, "span", "wm-prl__etat", etat);
        if (c.libre) pastille2.classList.add("wm-prl__etat--libre");
        return fiche(
          doc,
          {
            nom: c.nom,
            image: photo(c.slug),
            info: "",
            texte: c.traits
          },
          CHAMPIONS,
          //  poste est dit aux lecteurs d'écran.
          "Voir",
          [
            faits
          ],
          [
            pastille2
          ]
        );
      }))));
    }
    if (s.jouables.length > 0) {
      rayons.push(rayon("Personnages des jeux", compter(s.jouables.length, "personnage"), paire(s.jouables.map((p) => {
        if (p.etat === void 0) return fiche(doc, p, JOUABLES, "Voir sa fiche");
        const qui = p.tenuPar ?? "";
        const mot5 = p.etat === "joue" ? qui === "" ? "Jou\xE9" : `Jou\xE9 par ${qui}` : p.etat === "reserve" ? qui === "" ? "R\xE9serv\xE9" : `R\xE9serv\xE9 par ${qui}` : p.etat === "pnj" ? "PNJ" : "Libre";
        const pastille2 = el(doc, "span", "wm-prl__etat", mot5);
        if (p.etat === "libre") pastille2.classList.add("wm-prl__etat--libre");
        return fiche(doc, p, JOUABLES, "Voir sa fiche", [], [
          pastille2
        ]);
      }))));
    }
    if (s.intrigues.length > 0) {
      rayons.push(rayon("Li\xE9s \xE0 l'intrigue", compter(s.intrigues.reduce((n, i) => n + i.roles.length, 0), "r\xF4le"), ...s.intrigues.map((i) => {
        const carte2 = el(doc, "article", "wm-prl__carte wm-prl__groupe");
        const roles = el(doc, "div", "wm-prl__roles");
        for (const r of i.roles) {
          const un = el(doc, "div", "wm-prl__role");
          const qui = el(doc, "div");
          qui.append(
            el(doc, "h5", "wm-prl__nom", r.nom),
            ...ligne(doc, "wm-prl__info", r.age),
            ...ligne(doc, "wm-prl__info wm-prl__pris", r.pris === void 0 || r.pris.length === 0 ? "" : `Pris par ${r.pris.join(", ")}`)
          );
          un.append(qui, el(doc, "p", "wm-prl__debut wm-prl__debut--3", r.texte));
          roles.append(un);
        }
        const entete = el(doc, "div", "wm-prl__entete");
        entete.append(el(doc, "h4", "wm-prl__nom wm-prl__nom--grand", i.titre), lien2(doc, INTRIGUES, "Voir le sujet", i.titre));
        carte2.append(entete, ...ligne(doc, "wm-prl__debut", i.histoire), roles);
        return carte2;
      })));
    }
    return rayons;
  }
  function choix(doc, classe, nom, mots, choisir3) {
    const rangee = el(doc, "div", classe);
    rangee.setAttribute("role", "group");
    rangee.setAttribute("aria-label", nom);
    const boutons = mots.map(({ mot: mot5, nb }, rang) => {
      const b = el(doc, "button", `${classe}-bouton`, mot5);
      b.type = "button";
      if (nb !== void 0) b.append(" ", el(doc, "span", "wm-prl__compte", String(nb)));
      b.addEventListener("click", () => presser(rang));
      return b;
    });
    const presser = (rang) => {
      boutons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === rang)));
      choisir3(rang);
    };
    rangee.append(...boutons);
    presser(0);
    return rangee;
  }
  function forumDuRepertoire(doc) {
    const n = Number(doc.querySelector(REPERTOIRE_DES_PRE_LIENS)?.dataset.wmPreLiens);
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  function poserLeRepertoireDesPreLiens(d) {
    const { doc } = d;
    const cible2 = doc.querySelector(REPERTOIRE_DES_PRE_LIENS);
    const forumId = forumDuRepertoire(doc);
    if (cible2 === null || forumId === null) return false;
    const membres = el(doc, "div", "wm-prl__page");
    if (d.membres === null) {
      const dit = el(doc, "p", "wm-prl__vide", "Les pr\xE9-liens n'ont pas pu \xEAtre lus. ");
      const a = el(doc, "a", "", "Ouvrir le forum des pr\xE9-liens");
      a.href = `/f${forumId}-pre-liens`;
      dit.append(a);
      membres.append(dit);
    } else membres.append(...laGalerie(doc, d.membres, `/post?f=${forumId}&mode=newtopic`));
    const staff = el(doc, "div", "wm-prl__page");
    const rayons = leRegistre(doc, d.staff, d.photo);
    staff.append(choix(doc, "wm-prl__filtres", "Filtrer les pr\xE9-liens du staff", [
      {
        mot: "Tout"
      },
      ...rayons.map(({ mot: mot5 }) => ({
        mot: mot5
      }))
    ], (rang) => rayons.forEach((r, i) => r.bloc.hidden = rang !== 0 && rang !== i + 1)), ...rayons.map((r) => r.bloc));
    const pages = [
      membres,
      staff
    ];
    cible2.classList.add("wm-prl");
    cible2.replaceChildren(choix(doc, "wm-prl__onglets", "Qui propose", [
      {
        mot: "Ceux des membres",
        nb: d.membres?.length
      },
      {
        mot: "Ceux du staff",
        nb: combienDuStaff(d.staff)
      }
    ], (rang) => pages.forEach((p, i) => p.hidden = i !== rang)), ...pages);
    return true;
  }

  // src/adaptateurs/navigateur/choix-de-pokemon.ts
  var RECHERCHE_DES = 12;
  function el2(doc, nom, classe = "", texte7) {
    const e = doc.createElement(nom);
    if (classe !== "") e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function sprite(o, especeId) {
    const cadre3 = el2(o.doc, "span", "wm-marche__cadre");
    const adresse2 = o.spriteDe(especeId);
    if (adresse2 !== null) {
      const img = el2(o.doc, "img", "wm-marche__sprite");
      img.src = adresse2;
      img.alt = "";
      img.loading = "lazy";
      cadre3.append(img);
    }
    return cadre3;
  }
  function choixDePokemon(o, pokemon) {
    const { doc } = o;
    const bloc2 = el2(doc, "div", "wm-marche__choix");
    const rangs = [
      ...new Set(pokemon.map((p) => p.rang))
    ];
    let rang = rangs[0] ?? "";
    let filtre = "";
    let choisi = null;
    const tete = el2(doc, "div", "wm-marche__rangs");
    const grille = el2(doc, "div", "wm-marche__grille");
    const rien = el2(doc, "p", "wm-marche__mot", "Aucun Pok\xE9mon de ce nom.");
    const cartes = pokemon.map((p) => {
      const b = el2(doc, "button", "wm-marche__carte");
      b.type = "button";
      if (p.empeche !== null) b.setAttribute("aria-disabled", "true");
      b.append(sprite(o, p.especeId), el2(doc, "b", "wm-marche__carte-nom", nomDe(p)), el2(doc, "span", "wm-marche__carte-dit", o.dit(p)));
      b.addEventListener("click", () => o.surClic(p));
      grille.append(b);
      return {
        p,
        b
      };
    });
    const cherche = el2(doc, "input", "wm-marche__champ wm-marche__chercher");
    const onglets = rangs.map((r) => {
      const b = el2(doc, "button", "wm-marche__onglet", r);
      b.type = "button";
      b.addEventListener("click", () => {
        rang = r;
        filtre = "";
        cherche.value = "";
        montrer();
      });
      if (rangs.length > 1) tete.append(b);
      return {
        r,
        b
      };
    });
    cherche.type = "search";
    cherche.placeholder = "Chercher un Pok\xE9mon";
    cherche.setAttribute("aria-label", "Chercher un de mes Pok\xE9mon");
    cherche.addEventListener("input", () => {
      filtre = cherche.value.trim().toLowerCase();
      montrer();
    });
    if (pokemon.length > RECHERCHE_DES) tete.append(cherche);
    function montrer() {
      let vus = 0;
      for (const { p, b } of cartes) {
        const la = filtre === "" ? p.rang === rang : `${nomDe(p)} ${p.espece}`.toLowerCase().includes(filtre);
        b.hidden = !la;
        if (la) vus += 1;
        b.setAttribute("aria-pressed", p.id === choisi ? "true" : "false");
      }
      for (const { r, b } of onglets) {
        b.setAttribute("aria-pressed", filtre === "" && r === rang ? "true" : "false");
      }
      rien.hidden = vus > 0;
    }
    if (tete.childElementCount > 0) bloc2.append(tete);
    bloc2.append(grille, rien);
    montrer();
    return {
      bloc: bloc2,
      marquer(id) {
        choisi = id;
        const p = pokemon.find((k) => k.id === id);
        if (p !== void 0 && filtre === "") rang = p.rang;
        montrer();
      }
    };
  }

  // src/application/vignette-objet.ts
  function lireLaCarteDesVignettes(brut) {
    if (brut === null || typeof brut !== "object") return null;
    const o = brut;
    const base = typeof o.base === "string" ? o.base.trim() : "";
    if (base === "") return null;
    if (!Array.isArray(o.slugs)) return null;
    const slugs = o.slugs.filter((x) => typeof x === "string" && x !== "");
    if (slugs.length === 0) return null;
    const parIdentifiant = /* @__PURE__ */ new Map();
    const brutId = o.parIdentifiant;
    if (brutId !== null && typeof brutId === "object" && !Array.isArray(brutId)) {
      for (const [clef, valeur] of Object.entries(brutId)) {
        const id = Number(clef);
        if (Number.isInteger(id) && typeof valeur === "string" && valeur !== "") {
          parIdentifiant.set(id, valeur);
        }
      }
    }
    return {
      base: base.endsWith("/") ? base.slice(0, -1) : base,
      slugs,
      parIdentifiant
    };
  }
  function adresseParIdentifiant(carte2, objetId) {
    if (carte2 === null || objetId === null || objetId === void 0) return null;
    return adresseDeLaVignette(carte2, carte2.parIdentifiant.get(objetId));
  }
  function adresseDeLaVignette(carte2, slug2) {
    if (carte2 === null || slug2 === void 0) return null;
    const propre = slug2.trim();
    if (propre === "" || !carte2.slugs.includes(propre)) return null;
    return `${carte2.base}/${propre}.png`;
  }
  var PREMIER_MORCEAU = "centre-1.png";
  function adresseDesPokedollars(racineDuDepot) {
    if (racineDuDepot === null || racineDuDepot === "") return null;
    const base = racineDuDepot.endsWith("/") ? racineDuDepot : `${racineDuDepot}/`;
    return `${base}img/fouille/pokedollars.svg`;
  }
  function adresseDeLOeuf(racineDuDepot) {
    if (racineDuDepot === null || racineDuDepot === "") return null;
    const base = racineDuDepot.endsWith("/") ? racineDuDepot : `${racineDuDepot}/`;
    return `${base}img/fouille/oeuf.svg`;
  }
  function composerLesAdresses(carte2, fossiles, racineDuDepot) {
    const parFossile = /* @__PURE__ */ new Map();
    if (fossiles !== null && racineDuDepot !== null && racineDuDepot !== "") {
      const base = racineDuDepot.endsWith("/") ? racineDuDepot : `${racineDuDepot}/`;
      for (const f of fossiles) {
        parFossile.set(f.id, `${base}img/fossiles/${f.clef}/entier.png`);
        parFossile.set(f.morceauId, `${base}img/fossiles/${f.clef}/${PREMIER_MORCEAU}`);
      }
    }
    return (objetId) => {
      if (objetId === null || objetId === void 0) return null;
      const duCatalogue = adresseParIdentifiant(carte2, objetId);
      if (duCatalogue !== null) return duCatalogue;
      return parFossile.get(objetId) ?? null;
    };
  }

  // src/domaine/rencontre.ts
  var CHANCE_CHROMATIQUE = 1 / 512;

  // src/domaine/nature.ts
  var MASCOTTE = {
    hardi: "Keldeo",
    serieux: "Uxie",
    malin: "Hoopa",
    doux: "Shaymin",
    brave: "Cresselia",
    jovial: "Celebi"
  };

  // src/application/avantages.ts
  var EMBLEME = {
    ...MASCOTTE,
    serieux: "Cr\xE9helf"
  };

  // src/application/bilan.ts
  function pokedollars2(n) {
    const signe2 = n < 0 ? "-" : "";
    const chiffres = Math.abs(n).toString();
    const groupes = [];
    for (let i = chiffres.length; i > 0; i -= 3) {
      groupes.unshift(chiffres.slice(Math.max(0, i - 3), i));
    }
    return signe2 + groupes.join("\u202F");
  }
  function quantifie(quantite, nom) {
    return quantite === 1 ? `1 ${nom}` : `${quantite} ${nom}`;
  }
  function enumerer(morceaux2) {
    return morceaux2.join(" \xB7 ");
  }
  function rubriquesCommunes(l) {
    const sortie = [];
    const pose = (etiquette, valeur) => sortie.push({
      etiquette,
      valeur
    });
    if (l.captures.length > 0) {
      pose("CAPTUR\xC9", enumerer(l.captures.map((c) => `${c.nom} niv. ${c.niveau}`)));
    }
    if (l.croisees.length > 0) {
      pose("CROIS\xC9", enumerer(l.croisees.map((c) => c.nom)));
    }
    if (l.experience.length > 0) {
      pose("EXP\xC9RIENCE", enumerer(l.experience.map((x) => `${x.nom} +${x.gain}`)));
    }
    if (l.ajoutes.length > 0) {
      pose("AJOUT\xC9 AU SAC", enumerer(l.ajoutes.map((o) => quantifie(o.quantite, o.objet))));
    }
    if (l.consommes.length > 0) {
      pose("CONSOMM\xC9", enumerer(l.consommes.map((o) => quantifie(o.quantite, o.objet))));
    }
    return sortie;
  }
  function legendeDeCapture(niveau, sexe) {
    return sexe === void 0 ? `niv. ${niveau}` : `niv. ${niveau} \xB7 ${sexe === "m" ? "\u2642" : "\u2640"}`;
  }
  function sectionsDuBilan(l, vignettes = null, imageDeLOeuf = null) {
    const sortie = [];
    const adresse2 = typeof vignettes === "function" ? vignettes : (id) => adresseParIdentifiant(vignettes, id);
    if (l.captures.length > 0) {
      sortie.push({
        titre: "CAPTUR\xC9",
        pokemons: l.captures.map((c) => ({
          especeId: c.especeId,
          nom: c.nom,
          legende: legendeDeCapture(c.niveau, c.sexe)
        }))
      });
    }
    const prises = new Set(l.captures.map((c) => c.especeId).filter((x) => x !== null));
    const vues = /* @__PURE__ */ new Set();
    const croisees = l.croisees.filter((c) => {
      if (c.especeId === null) return true;
      if (prises.has(c.especeId) || vues.has(c.especeId)) return false;
      vues.add(c.especeId);
      return true;
    });
    if (croisees.length > 0) {
      sortie.push({
        titre: "CROIS\xC9",
        //  PAS DE LÉGENDE : le titre de la section la dit déjà, et
        //  « croisé » écrit sous chaque carte d'une section « CROISÉ »
        //  est exactement le doublon qu'on vient de retirer.
        pokemons: croisees.map((c) => ({
          especeId: c.especeId,
          nom: c.nom,
          legende: ""
        }))
      });
    }
    if (l.experience.length > 0) {
      sortie.push({
        titre: "EXP\xC9RIENCE",
        pokemons: l.experience.map((x) => ({
          especeId: x.especeId,
          nom: x.nom,
          legende: `+${x.gain} XP`
        }))
      });
    }
    for (const [titre2, liste3] of [
      [
        "TROUV\xC9",
        l.ajoutes
      ],
      [
        "UTILIS\xC9",
        l.consommes
      ]
    ]) {
      const objets = liste3.map((o) => ({
        adresse: adresse2(o.objetId ?? null),
        nom: o.objet,
        quantite: o.quantite
      }));
      if (titre2 === "TROUV\xC9" && (l.oeufs ?? 0) > 0) {
        objets.push({
          adresse: imageDeLOeuf,
          nom: "\u0152uf",
          quantite: l.oeufs ?? 0
        });
      }
      if (objets.length === 0) continue;
      sortie.push({
        titre: titre2,
        objets
      });
    }
    return sortie;
  }
  function rubriquesEnAttente(l) {
    const sortie = rubriquesCommunes(l);
    if (l.pokedollars !== 0) {
      const signe2 = l.pokedollars > 0 ? "+" : "\u2212";
      sortie.push({
        etiquette: "POK\xC9DOLLARS",
        valeur: `${signe2}${pokedollars2(Math.abs(l.pokedollars))}`
      });
    }
    return sortie;
  }

  // src/navigateur/recap.ts
  function gainDExperience(membre, gain) {
    const { xp, xpNiveau, xpSuivant } = membre;
    if (xp === void 0 || xpNiveau === void 0) return null;
    if (xpSuivant === void 0 || xpSuivant === null) {
      return {
        membre,
        gain,
        part: 100,
        partEnAttente: 0,
        niveauApres: null
      };
    }
    const large = Math.max(1, xpSuivant - xpNiveau);
    const acquis = Math.max(0, Math.min(large, xp - xpNiveau));
    const part = Math.round(acquis / large * 100);
    const enAttente = Math.max(0, Math.min(large - acquis, gain));
    return {
      membre,
      gain,
      part,
      partEnAttente: Math.round(enAttente / large * 100),
      niveauApres: xp + gain >= xpSuivant ? membre.niveau + 1 : null
    };
  }
  function gainsDuSujet(equipe, experience) {
    const sortie = [];
    for (const m of equipe) {
      if (m.pokemonId === void 0) continue;
      const ligne3 = experience.find((x) => x.pokemonId === m.pokemonId);
      if (ligne3 === void 0 || ligne3.gain <= 0) continue;
      const g2 = gainDExperience(m, ligne3.gain);
      if (g2 !== null) sortie.push(g2);
    }
    return sortie;
  }
  var FAMILLES2 = [
    [
      "ball",
      "Pour attraper"
    ],
    [
      "soin",
      "Pour soigner"
    ],
    [
      "statut",
      "Contre les statuts"
    ],
    [
      "rappel",
      "Pour ranimer"
    ],
    [
      "evolution",
      "Les cailloux \xE9tranges"
    ],
    [
      "tenu",
      "\xC0 faire tenir"
    ],
    [
      "fossile",
      "Les fossiles"
    ]
  ];
  function sacDuRecap(sac) {
    const sections = [];
    const vues = /* @__PURE__ */ new Set();
    for (const [famille, titre2] of FAMILLES2) {
      vues.add(famille);
      const lignes = sac.filter((l) => l.famille === famille && l.quantite > 0);
      if (lignes.length > 0) sections.push({
        famille,
        titre: titre2,
        lignes
      });
    }
    const reste = sac.filter((l) => !vues.has(l.famille) && l.quantite > 0);
    if (reste.length > 0) sections.push({
      famille: "inconnu",
      titre: "Le reste",
      lignes: reste
    });
    return sections;
  }
  function nomDuMembre(m) {
    const propre = m.surnom?.trim();
    return propre ? `${propre} (${m.nom})` : m.nom;
  }
  function partDePv(pv, pvMax) {
    if (!Number.isFinite(pv) || !Number.isFinite(pvMax) || pvMax <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round(pv / pvMax * 100)));
  }
  function etatDePv(pv, pvMax) {
    if (pv <= 0) return "terre";
    const part = partDePv(pv, pvMax);
    if (part <= 20) return "critique";
    if (part <= 50) return "entame";
    return "bien";
  }
  function placementDuRecap(ancre, fenetre, largeur, ecart) {
    if (ancre === null || !Number.isFinite(ancre.droite) || !Number.isFinite(fenetre)) {
      return {
        pose: false,
        gauche: 0
      };
    }
    const gauche = Math.round(ancre.droite + ecart);
    return {
      pose: gauche + largeur + ecart <= fenetre,
      gauche
    };
  }
  function etatDuRecap(ancre, fenetre, largeur, ecart, voulu) {
    const { pose, gauche } = placementDuRecap(ancre, fenetre, largeur, ecart);
    return {
      contre: pose ? "messages" : "bord",
      gauche,
      //  SANS CHOIX, LA PLACE DÉCIDE : ouvert là où il ne gêne personne,
      //  replié là où il couvrirait le texte.
      ouvert: voulu ?? pose
    };
  }
  function titreDuCombat(tour) {
    return tour <= 0 ? "Rencontre" : `Combat \xB7 tour ${tour}`;
  }
  function titreDeLaFin(etat) {
    switch (etat) {
      case "capture":
        return "Captur\xE9";
      case "fuite":
        return "Il s'est enfui";
      case "victoire":
        return "Mis K.O.";
      case "defaite":
        return "Mon Pok\xE9mon est K.O.";
      case "expire":
        return "La rencontre a tourn\xE9 court";
    }
  }
  function blocsDuRecap(sujet2, mien) {
    const blocs = [];
    if (sujet2 === null) return [
      {
        quoi: "carnet"
      }
    ];
    const fini = sujet2.fini ?? null;
    if (sujet2 !== null && sujet2.combat !== null) {
      blocs.push({
        quoi: "combat",
        combat: sujet2.combat
      });
    } else if (fini !== null) {
      blocs.push({
        quoi: "fini",
        fini
      });
    }
    if (sujet2 !== null && sujet2.equipe.length > 0) {
      blocs.push({
        quoi: "equipe",
        equipe: sujet2.equipe
      });
    }
    const sections = sacDuRecap(sujet2.sac ?? []);
    if (sections.length > 0) blocs.push({
      quoi: "sac",
      sections
    });
    const gains = mien === null ? [] : gainsDuSujet(sujet2.equipe, mien.experience);
    if (gains.length > 0) blocs.push({
      quoi: "experience",
      gains
    });
    const couverts = new Set(gains.map((g2) => g2.membre.pokemonId));
    const restantes = mien === null ? null : {
      ...mien,
      experience: mien.experience.filter((x) => x.pokemonId === void 0 || !couverts.has(x.pokemonId))
    };
    const rubriques = restantes === null ? [] : rubriquesEnAttente(restantes);
    if (rubriques.length > 0) blocs.push({
      quoi: "gains",
      rubriques
    });
    return blocs;
  }

  // src/domaine/experience.ts
  var NIVEAU_MIN = 1;
  var NIVEAU_MAX = 100;
  var BAREME = [
    4,
    3,
    2,
    1.5,
    1,
    1 / 1.5,
    1 / 2,
    1 / 3,
    1 / 4,
    1 / 5
  ];
  var NiveauInvalide = class extends Error {
    constructor(niveau) {
      super(`Niveau ${niveau} hors de ${NIVEAU_MIN}\u2013${NIVEAU_MAX}.`);
      this.name = "NiveauInvalide";
    }
  };
  function exigeNiveau(niveau) {
    if (!Number.isInteger(niveau) || niveau < NIVEAU_MIN || niveau > NIVEAU_MAX) {
      throw new NiveauInvalide(niveau);
    }
  }
  function seuil(niveau) {
    exigeNiveau(niveau);
    if (niveau === NIVEAU_MIN) return 0;
    return 100 * niveau * (niveau + 1) / 2;
  }

  // src/navigateur/jauge-d-experience.ts
  var SEGMENTS_MAX = 4;
  function borne(x, bas, haut) {
    return Math.max(bas, Math.min(haut, x));
  }
  function jaugeDuGain(niveau, xp, gain) {
    if (!Number.isInteger(niveau) || niveau < NIVEAU_MIN || niveau > NIVEAU_MAX) return null;
    if (!Number.isFinite(xp) || xp < 0) return null;
    if (!Number.isFinite(gain) || gain <= 0) return null;
    const apres = xp + gain;
    let niveauApres = niveau;
    while (niveauApres < NIVEAU_MAX && apres >= seuil(niveauApres + 1)) niveauApres++;
    const tous = [];
    for (let n = niveau; n <= niveauApres; n++) {
      if (n === NIVEAU_MAX) {
        tous.push({
          niveau: n,
          acquis: 100,
          gagne: 0
        });
        continue;
      }
      const bas = seuil(n);
      const large = seuil(n + 1) - bas;
      const debut = n === niveau ? borne(xp - bas, 0, large) : 0;
      const fin = borne(apres - bas, 0, large);
      const acquis = Math.round(debut / large * 100);
      const brut = Math.round(fin / large * 100) - acquis;
      const gagne = fin > debut ? Math.max(1, brut) : 0;
      tous.push({
        niveau: n,
        acquis,
        gagne: Math.min(gagne, 100 - acquis)
      });
    }
    return {
      niveauAvant: niveau,
      niveauApres,
      niveauxGagnes: niveauApres - niveau,
      segments: plier(tous),
      resteAvantLeSuivant: niveauApres === NIVEAU_MAX ? null : seuil(niveauApres + 1) - apres
    };
  }
  function plier(segments) {
    if (segments.length <= SEGMENTS_MAX) return segments;
    const premier = segments[0];
    const dernier = segments[segments.length - 1];
    const milieu = segments.slice(1, -1);
    return [
      premier,
      {
        niveau: milieu[0].niveau,
        jusqua: milieu[milieu.length - 1].niveau,
        acquis: 0,
        gagne: 100
      },
      dernier
    ];
  }

  // src/navigateur/vue-du-bilan.ts
  var POKEMON_D_UN_AUTRE = "un de ses Pok\xE9mon";
  function vueDuBilan(ligne3, equipe, adresse2, mien, imageDeLOeuf = null) {
    const sections = sectionsDuBilan(ligne3, adresse2, imageDeLOeuf);
    const section = (titre2) => sections.find((s) => s.titre === titre2);
    const gains = ligne3.experience.filter((x) => x.gain > 0).map((x) => {
      const membre = mien && x.pokemonId !== void 0 ? equipe?.find((m) => m.pokemonId === x.pokemonId) : void 0;
      if (membre !== void 0) {
        return {
          nom: nomDuMembre(membre),
          especeId: membre.especeId,
          gain: x.gain,
          jauge: membre.xp === void 0 ? null : jaugeDuGain(membre.niveau, membre.xp, x.gain)
        };
      }
      return {
        nom: !mien && x.especeId === null ? POKEMON_D_UN_AUTRE : x.nom,
        especeId: x.especeId,
        gain: x.gain,
        jauge: null
      };
    }).sort((a, b) => b.gain - a.gain);
    const captures = ligne3.captures.map((c) => ({
      nom: c.nom,
      especeId: c.especeId,
      legende: legendeDeCapture(c.niveau, c.sexe)
    }));
    const gagne = section("TROUV\xC9")?.objets ?? [];
    const depense = section("UTILIS\xC9")?.objets ?? [];
    const croises = section("CROIS\xC9")?.pokemons ?? [];
    return {
      pseudo: ligne3.pseudo,
      gains,
      captures,
      gagne,
      depense,
      pokedollars: ligne3.pokedollars,
      croises,
      vide: gains.length === 0 && captures.length === 0 && gagne.length === 0 && depense.length === 0 && croises.length === 0 && ligne3.pokedollars === 0
    };
  }
  function niveauxDuGain(j) {
    if (j === null) return null;
    return j.niveauxGagnes === 0 ? `niv. ${j.niveauAvant}` : `niv. ${j.niveauAvant} \u2192 ${j.niveauApres}`;
  }
  function pastilleDuGain(j) {
    if (j === null || j.niveauxGagnes === 0) return null;
    return j.niveauxGagnes === 1 ? "+1 niveau" : `+${j.niveauxGagnes} niveaux`;
  }
  function suiteDuGain(g2) {
    const gain = `+${pokedollars2(g2.gain)} XP`;
    if (g2.jauge === null) return gain;
    if (g2.jauge.resteAvantLeSuivant === null) return `${gain} \xB7 niveau maximum`;
    return `${gain} \xB7 encore ${pokedollars2(g2.jauge.resteAvantLeSuivant)} XP avant le niveau ${g2.jauge.niveauApres + 1}`;
  }
  function etiquetteDuSegment(s) {
    return s.jusqua === void 0 ? String(s.niveau) : `${s.niveau}\u2013${s.jusqua}`;
  }
  function jaugeEnMots(g2) {
    const niveaux = niveauxDuGain(g2.jauge);
    return niveaux === null ? null : `${g2.nom}, ${niveaux}, ${suiteDuGain(g2)}`;
  }
  function ecartDePokedollars(n) {
    return `${n > 0 ? "+" : "\u2212"}${pokedollars2(Math.abs(n))} \u20BD`;
  }
  function ordreDesOnglets(vues, moi) {
    const mienne = vues.find((v) => moi !== null && v.pseudo === moi);
    return mienne === void 0 ? vues : [
      mienne,
      ...vues.filter((v) => v !== mienne)
    ];
  }
  function initialeDe(pseudo) {
    const premiere = [
      ...pseudo.trim()
    ][0];
    return premiere === void 0 ? "?" : premiere.toLocaleUpperCase("fr-FR");
  }
  function pluriel(n, un, plusieurs) {
    return `${pokedollars2(n)} ${n > 1 ? plusieurs : un}`;
  }
  function resumeDuJoueur(v, mien) {
    return resumeDesComptes({
      captures: v.captures.length,
      niveaux: v.gains.reduce((n, g2) => n + (g2.jauge?.niveauxGagnes ?? 0), 0),
      xp: v.gains.reduce((n, g2) => n + g2.gain, 0),
      trouvailles: v.gagne.reduce((n, o) => n + o.quantite, 0),
      croises: v.croises.length
    }, mien);
  }
  function resumeDesComptes(c, mien) {
    const morceaux2 = [
      c.captures > 0 ? pluriel(c.captures, "capture", "captures") : null,
      c.niveaux > 0 ? `+${pluriel(c.niveaux, "niveau", "niveaux")}` : c.xp > 0 ? `+${pokedollars2(c.xp)} XP` : null,
      c.trouvailles > 0 ? pluriel(c.trouvailles, "trouvaille", "trouvailles") : null,
      c.croises > 0 ? pluriel(c.croises, "crois\xE9", "crois\xE9s") : null
    ].filter((m) => m !== null).slice(0, 2);
    const dit = morceaux2.length === 0 ? "rien \xE0 verser" : morceaux2.join(" \xB7 ");
    return mien ? `toi \xB7 ${dit}` : dit;
  }

  // src/adaptateurs/navigateur/module-recap.ts
  function element(doc, balise2, classe, texte7) {
    const e = doc.createElement(balise2);
    e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function adresseDuSprite(depot, especeId) {
    if (depot === null || !Number.isInteger(especeId) || especeId <= 0) return null;
    const base = depot.endsWith("/") ? depot : `${depot}/`;
    return `${base}assets/sprites-figes/forum/${especeId}.png`;
  }
  function sprite2(doc, decor, especeId, classe) {
    const adresse2 = adresseDuSprite(decor.depot, especeId);
    if (adresse2 === null) return element(doc, "span", classe);
    const img = doc.createElement("img");
    img.className = classe;
    img.src = adresse2;
    img.alt = "";
    img.loading = "lazy";
    return img;
  }
  function jauge(doc, pv, pvMax) {
    const boite = element(doc, "span", "wm-recap__jauge");
    boite.dataset.wmPv = etatDePv(pv, pvMax);
    const barre = element(doc, "span", "wm-recap__barre");
    barre.style.width = `${partDePv(pv, pvMax)}%`;
    boite.appendChild(barre);
    return boite;
  }
  function ligneDUnMembre(doc, decor, m, seBat) {
    const li = element(doc, "li", "wm-recap__membre");
    if (seBat) {
      li.classList.add("wm-recap__membre--combat");
      li.setAttribute("aria-current", "true");
    }
    li.appendChild(sprite2(doc, decor, m.especeId, "wm-recap__sprite"));
    const texte7 = element(doc, "span", "wm-recap__texte");
    texte7.appendChild(element(doc, "span", "wm-recap__nom", nomDuMembre(m)));
    texte7.appendChild(jauge(doc, m.pv, m.pvMax));
    texte7.appendChild(element(doc, "span", "wm-recap__pv", `${m.pv}/${m.pvMax} PV`));
    li.appendChild(texte7);
    return li;
  }
  function bloc(doc, titre2) {
    const section = element(doc, "section", "wm-recap__bloc");
    section.appendChild(element(doc, "h3", "wm-recap__titre", titre2));
    return section;
  }
  function dessinerUnBloc(doc, decor, b) {
    if (b.quoi === "carnet") {
      const section2 = bloc(doc, "Carnet non reli\xE9");
      section2.classList.add("wm-recap__bloc--alerte");
      section2.appendChild(element(doc, "p", "wm-recap__alerte-texte", "Ton \xE9quipe, ton sac et ton combat se lisent dans ton carnet, et il n'est pas reli\xE9 \xE0 ce navigateur. Relie-le pour les voir ici."));
      const lien3 = doc.createElement("a");
      lien3.className = "wm-recap__alerte-lien";
      lien3.href = "/h17-mon-carnet";
      lien3.textContent = "Relier mon carnet";
      section2.appendChild(lien3);
      return section2;
    }
    if (b.quoi === "combat") {
      const section2 = bloc(doc, titreDuCombat(b.combat.tour));
      const liste4 = element(doc, "ul", "wm-recap__liste");
      const s = b.combat.sauvage;
      liste4.appendChild(ligneDUnMembre(doc, decor, {
        position: null,
        especeId: s.especeId,
        nom: s.nom,
        surnom: null,
        niveau: s.niveau,
        pv: s.pv,
        pvMax: s.pvMax,
        combat: false
      }, false));
      section2.appendChild(liste4);
      return section2;
    }
    if (b.quoi === "fini") {
      const section2 = bloc(doc, titreDeLaFin(b.fini.etat));
      section2.dataset.wmFin = b.fini.etat;
      const liste4 = element(doc, "ul", "wm-recap__liste");
      const li = element(doc, "li", "wm-recap__membre");
      li.appendChild(sprite2(doc, decor, b.fini.especeId, "wm-recap__sprite"));
      const texte7 = element(doc, "span", "wm-recap__texte");
      texte7.appendChild(element(doc, "span", "wm-recap__nom", b.fini.nom));
      texte7.appendChild(element(doc, "span", "wm-recap__pv", `niv. ${b.fini.niveau}`));
      li.appendChild(texte7);
      liste4.appendChild(li);
      section2.appendChild(liste4);
      return section2;
    }
    if (b.quoi === "equipe") {
      const section2 = bloc(doc, "Mon \xE9quipe");
      const liste4 = element(doc, "ul", "wm-recap__liste");
      for (const m of b.equipe) liste4.appendChild(ligneDUnMembre(doc, decor, m, m.combat));
      section2.appendChild(liste4);
      return section2;
    }
    if (b.quoi === "sac") {
      const section2 = bloc(doc, "Mon sac");
      for (const etagere of b.sections) {
        section2.appendChild(element(doc, "p", "wm-recap__etagere", etagere.titre));
        const liste4 = element(doc, "ul", "wm-recap__objets");
        for (const ligne3 of etagere.lignes) {
          const li = element(doc, "li", "wm-recap__objet");
          const adresse2 = adresseDeLaVignette(decor.vignettes ?? null, ligne3.slug);
          if (adresse2 === null) {
            li.appendChild(element(doc, "span", "wm-recap__objet-image"));
          } else {
            const img = doc.createElement("img");
            img.className = "wm-recap__objet-image";
            img.src = adresse2;
            img.alt = "";
            img.loading = "lazy";
            li.appendChild(img);
          }
          li.appendChild(element(doc, "span", "wm-recap__objet-nom", ligne3.nom));
          li.appendChild(element(doc, "span", "wm-recap__objet-quantite", `\xD7 ${ligne3.quantite}`));
          liste4.appendChild(li);
        }
        section2.appendChild(liste4);
      }
      return section2;
    }
    if (b.quoi === "experience") {
      const section2 = bloc(doc, "Exp\xE9rience gagn\xE9e");
      const liste4 = element(doc, "ul", "wm-recap__liste");
      for (const g2 of b.gains) {
        const li = element(doc, "li", "wm-recap__membre");
        li.appendChild(sprite2(doc, decor, g2.membre.especeId, "wm-recap__sprite"));
        const texte7 = element(doc, "span", "wm-recap__texte");
        texte7.appendChild(element(doc, "span", "wm-recap__nom", nomDuMembre(g2.membre)));
        const boite = element(doc, "span", "wm-recap__jauge");
        boite.dataset.wmXp = "oui";
        const acquis = element(doc, "span", "wm-recap__barre");
        acquis.style.width = `${g2.part}%`;
        const attendu = element(doc, "span", "wm-recap__barre wm-recap__barre--attente");
        attendu.style.width = `${g2.partEnAttente}%`;
        boite.append(acquis, attendu);
        texte7.appendChild(boite);
        const dit = g2.niveauApres === null ? `niv. ${g2.membre.niveau} \xB7 +${g2.gain} XP` : `niv. ${g2.membre.niveau} \u2192 ${g2.niveauApres} \xB7 +${g2.gain} XP`;
        const ligne3 = element(doc, "span", "wm-recap__pv", dit);
        if (g2.niveauApres !== null) ligne3.dataset.wmMonte = "oui";
        texte7.appendChild(ligne3);
        li.appendChild(texte7);
        liste4.appendChild(li);
      }
      section2.appendChild(liste4);
      section2.appendChild(element(doc, "p", "wm-recap__note", "Ces gains s'appliquent \xE0 la cl\xF4ture du sujet."));
      return section2;
    }
    const section = bloc(doc, "Ce que ce sujet t'a rapport\xE9");
    const liste3 = element(doc, "dl", "wm-recap__rubriques");
    for (const { etiquette, valeur } of b.rubriques) {
      liste3.appendChild(element(doc, "dt", "wm-recap__etiquette", etiquette));
      liste3.appendChild(element(doc, "dd", "wm-recap__valeur", valeur));
    }
    section.appendChild(liste3);
    return section;
  }
  var ANCRES = [
    ".post",
    ".wm-sujet__section",
    "#page-body .wrap"
  ];
  function bordDesMessages(doc) {
    for (const quoi of ANCRES) {
      const trouves = [
        ...doc.querySelectorAll(quoi)
      ];
      if (trouves.length === 0) continue;
      const droite = Math.max(...trouves.map((e) => e.getBoundingClientRect().right));
      if (Number.isFinite(droite) && droite > 0) return droite;
    }
    return null;
  }
  var LARGEUR = 216;
  var ECART = 16;
  var CLE_OUVERT = "wm.recap.ouvert";
  function choixGarde() {
    try {
      const v = localStorage.getItem(CLE_OUVERT);
      return v === null ? null : v === "oui";
    } catch {
      return null;
    }
  }
  function garderLeChoix(ouvert) {
    try {
      localStorage.setItem(CLE_OUVERT, ouvert ? "oui" : "non");
    } catch {
    }
  }
  function ancrerLeRecap(doc, aside) {
    const bord = bordDesMessages(doc);
    const e = etatDuRecap(bord === null ? null : {
      droite: bord
    }, doc.documentElement.clientWidth, LARGEUR, ECART, choixGarde());
    aside.dataset.wmPose = "oui";
    aside.dataset.wmContre = e.contre;
    aside.dataset.wmOuvert = e.ouvert ? "oui" : "non";
    if (e.contre === "messages") aside.style.left = `${e.gauche}px`;
    else aside.style.removeProperty("left");
    const languette = aside.querySelector(".wm-recap__languette");
    languette?.setAttribute("aria-expanded", String(e.ouvert));
    return e.ouvert;
  }
  var ID = "wm-recap";
  async function poserLeRecap(d) {
    const { doc, decor } = d;
    const lu3 = await d.lire();
    const blocs = lu3 === null ? [] : blocsDuRecap(lu3.sujet, lu3.mien);
    const ancien = doc.getElementById(ID);
    if (blocs.length === 0) {
      ancien?.remove();
      return false;
    }
    const aside = element(doc, "aside", "wm-recap");
    aside.id = ID;
    aside.setAttribute("aria-label", "O\xF9 j'en suis dans ce sujet");
    const languette = doc.createElement("button");
    languette.type = "button";
    languette.className = "wm-recap__languette";
    languette.textContent = "O\xF9 j'en suis";
    languette.setAttribute("aria-expanded", "false");
    languette.setAttribute("aria-controls", `${ID}-panneau`);
    languette.addEventListener("click", () => {
      const ouvert = aside.dataset.wmOuvert !== "oui";
      aside.dataset.wmOuvert = ouvert ? "oui" : "non";
      languette.setAttribute("aria-expanded", String(ouvert));
      garderLeChoix(ouvert);
    });
    aside.appendChild(languette);
    const panneau = element(doc, "div", "wm-recap__panneau");
    panneau.id = `${ID}-panneau`;
    for (const b of blocs) panneau.appendChild(dessinerUnBloc(doc, decor, b));
    aside.appendChild(panneau);
    if (ancien === null) doc.body.appendChild(aside);
    else ancien.replaceWith(aside);
    ancrerLeRecap(doc, aside);
    return true;
  }

  // src/domaine/cloture.ts
  function ajoute(m, cle, n) {
    m.set(cle, (m.get(cle) ?? 0) + n);
  }
  function cumuler(lignes) {
    return rejouer(lignes, sansContrainte(lignes)).effets;
  }
  function sansContrainte(lignes) {
    const sac = /* @__PURE__ */ new Map();
    for (const { evenement } of lignes) {
      if (evenement.type === "objet_utilise") {
        sac.set(evenement.objetId, Number.MAX_SAFE_INTEGER);
      }
    }
    return {
      sac,
      placesEnBoite: Infinity,
      pokedollars: Infinity
    };
  }
  function rejouer(lignes, etat) {
    const ordre = [
      ...lignes
    ].map((l, i) => ({
      l,
      i
    })).sort((a, b) => a.l.messageId - b.l.messageId || a.i - b.i).map(({ l }) => l);
    const stock = new Map(etat.sac);
    const consommes = /* @__PURE__ */ new Map();
    const ajoutes = /* @__PURE__ */ new Map();
    const xp = /* @__PURE__ */ new Map();
    const croisees = [];
    const captures = [];
    const manques = [];
    let pokedollars3 = 0;
    const oeufs = [];
    for (const { evenement: e, messageId } of ordre) {
      switch (e.type) {
        case "croise":
          if (!croisees.includes(e.especeId)) croisees.push(e.especeId);
          break;
        case "capture":
          captures.push({
            especeId: e.especeId,
            niveau: e.niveau,
            ...e.chromatique === true ? {
              chromatique: true
            } : {},
            //  LE SEXE ET LE TALENT SUIVENT POUR LA MÊME RAISON : un
            //  Pokémon capturé est un individu. Son sexe ne se retire pas
            //  au sort dans la boîte, il se recopie de la rencontre.
            ...e.sexe !== void 0 ? {
              sexe: e.sexe
            } : {},
            ...e.talentId !== void 0 && e.talentId > 0 ? {
              talentId: e.talentId
            } : {}
          });
          break;
        case "xp":
          xp.set(e.pokemonId, (xp.get(e.pokemonId) ?? 0) + e.gain);
          break;
        case "objet_trouve":
          ajoute(stock, e.objetId, e.quantite);
          ajoute(ajoutes, e.objetId, e.quantite);
          break;
        case "objet_utilise": {
          const dispo = stock.get(e.objetId) ?? 0;
          if (dispo < e.quantite) {
            manques.push({
              quoi: "objet",
              objetId: e.objetId,
              demande: e.quantite,
              disponible: dispo
            });
            break;
          }
          stock.set(e.objetId, dispo - e.quantite);
          ajoute(consommes, e.objetId, e.quantite);
          break;
        }
        case "pokedollars":
          pokedollars3 += e.montant;
          break;
        case "oeuf_trouve":
          oeufs.push({
            zoneId: e.zoneId,
            messageId
          });
          break;
      }
    }
    if (captures.length > etat.placesEnBoite) {
      manques.push({
        quoi: "place",
        demande: captures.length,
        disponible: etat.placesEnBoite
      });
    }
    if (etat.pokedollars + pokedollars3 < 0) {
      manques.push({
        quoi: "argent",
        demande: -pokedollars3,
        disponible: etat.pokedollars
      });
    }
    return {
      manques,
      effets: {
        especesCroisees: croisees,
        captures,
        xpParPokemon: xp,
        objetsConsommes: consommes,
        objetsAjoutes: ajoutes,
        pokedollars: pokedollars3,
        oeufs
      }
    };
  }

  // src/navigateur/bilan.ts
  function entier3(valeur) {
    return typeof valeur === "number" && Number.isFinite(valeur) ? valeur : null;
  }
  function entierPositif(valeur) {
    const n = entier3(valeur);
    return n !== null && Number.isInteger(n) && n > 0 ? n : null;
  }
  function texte3(valeur) {
    return typeof valeur === "string" && valeur !== "" ? valeur : null;
  }
  function evenementDepuis(type, charge) {
    if (typeof charge !== "object" || charge === null) return null;
    const c = charge;
    switch (type) {
      case "croise": {
        const especeId = entierPositif(c.especeId);
        return especeId === null ? null : {
          type: "croise",
          especeId
        };
      }
      case "capture": {
        const especeId = entierPositif(c.especeId);
        const niveau = entierPositif(c.niveau);
        if (especeId === null || niveau === null) return null;
        const sexe = c.sexe === "m" || c.sexe === "f" ? c.sexe : void 0;
        return {
          type: "capture",
          especeId,
          niveau,
          ...sexe === void 0 ? {} : {
            sexe
          }
        };
      }
      case "xp": {
        const pokemonId = texte3(c.pokemonId);
        const gain = entier3(c.gain);
        return pokemonId === null || gain === null ? null : {
          type: "xp",
          pokemonId,
          gain
        };
      }
      case "objet_trouve":
      case "objet_utilise": {
        const objetId = entierPositif(c.objetId);
        const quantite = entierPositif(c.quantite);
        return objetId === null || quantite === null ? null : {
          type,
          objetId,
          quantite
        };
      }
      case "oeuf_trouve": {
        const zoneId = entierPositif(c.zoneId);
        return zoneId === null ? null : {
          type: "oeuf_trouve",
          zoneId
        };
      }
      case "pokedollars": {
        const montant = entier3(c.montant);
        return montant === null ? null : {
          type: "pokedollars",
          montant
        };
      }
      default:
        return null;
    }
  }
  function lignesDepuis(donnees) {
    if (!Array.isArray(donnees)) return [];
    const sortie = [];
    for (const brut of donnees) {
      if (typeof brut !== "object" || brut === null) continue;
      const r = brut;
      const joueurId = texte3(r.joueur_id);
      const messageId = entierPositif(r.message_id);
      if (joueurId === null || messageId === null) continue;
      const evenement = evenementDepuis(r.type, r.charge);
      if (evenement === null) continue;
      sortie.push({
        joueurId,
        ligne: {
          messageId,
          evenement
        }
      });
    }
    return sortie;
  }
  function parJoueur(lignes) {
    const par = /* @__PURE__ */ new Map();
    for (const { joueurId, ligne: ligne3 } of lignes) {
      const sien = par.get(joueurId);
      if (sien === void 0) par.set(joueurId, [
        ligne3
      ]);
      else sien.push(ligne3);
    }
    return par;
  }
  function aNommer(effets) {
    const especes = new Set(effets.especesCroisees);
    for (const c of effets.captures) especes.add(c.especeId);
    const objets = /* @__PURE__ */ new Set([
      ...effets.objetsAjoutes.keys(),
      ...effets.objetsConsommes.keys()
    ]);
    return {
      especes: [
        ...especes
      ],
      objets: [
        ...objets
      ]
    };
  }
  function nomme(id, noms) {
    return noms.get(id) ?? `#${id}`;
  }
  var POKEMON_SANS_NOM = "ton Pok\xE9mon";
  function ligneEnAttente(pseudo, lignes, noms) {
    const e = cumuler(lignes);
    return {
      pseudo,
      captures: e.captures.map((c) => ({
        nom: nomme(c.especeId, noms.especes),
        especeId: c.especeId,
        niveau: c.niveau,
        //  LE SEXE TRAVERSE quand le registre le porte : le bilan en
        //  écran de fin de combat l'écrit sous la capture.
        ...c.sexe === void 0 ? {} : {
          sexe: c.sexe
        }
      })),
      croisees: e.especesCroisees.map((id) => ({
        nom: nomme(id, noms.especes),
        especeId: id
      })),
      experience: [
        ...e.xpParPokemon
      ].map(([pokemonId, gain]) => {
        const p = noms.pokemon.get(pokemonId);
        return {
          nom: p?.nom ?? POKEMON_SANS_NOM,
          especeId: p?.especeId ?? null,
          //  L'IDENTIFIANT TRAVERSE, et c'est par lui que le
          //  récapitulatif apparie le gain avec le membre d'équipe qui
          //  l'a fait — donc qu'il peut montrer un sprite et une jauge
          //  au lieu d'écrire « ton Pokémon +285 » (3 décembre).
          pokemonId,
          gain
        };
      }),
      //  L'IDENTIFIANT D'OBJET TRAVERSE LUI AUSSI, et pour la même
      //  raison que celui du Pokémon : c'est par lui qu'on retrouve la
      //  vignette de l'objet. « C'est ici que je voulais tous les
      //  sprites » — 3 décembre, en pointant ce module-ci.
      ajoutes: [
        ...e.objetsAjoutes
      ].map(([id, quantite]) => ({
        objet: nomme(id, noms.objets),
        quantite,
        objetId: id
      })),
      consommes: [
        ...e.objetsConsommes
      ].map(([id, quantite]) => ({
        objet: nomme(id, noms.objets),
        quantite,
        objetId: id
      })),
      pokedollars: e.pokedollars,
      ...e.oeufs.length > 0 ? {
        oeufs: e.oeufs.length
      } : {}
    };
  }
  function pseudoParJoueur(lignes, pseudoDuMessage, pseudoDuJoueur = () => null) {
    const pseudos = /* @__PURE__ */ new Map();
    for (const { joueurId, ligne: ligne3 } of lignes) {
      if (pseudos.has(joueurId)) continue;
      const lu3 = pseudoDuMessage(ligne3.messageId) ?? pseudoDuJoueur(joueurId);
      if (lu3 !== null && lu3 !== "") pseudos.set(joueurId, lu3);
    }
    return pseudos;
  }
  function repertoireDesJoueurs(noms) {
    const table = new Map((noms ?? []).map((n) => [
      n.joueurId,
      n.pseudo
    ]));
    return (joueurId) => table.get(joueurId) ?? null;
  }
  function colonnesDuBilan(lignes, pseudos, noms) {
    const sortie = [];
    for (const [joueurId, siennes] of parJoueur(lignes)) {
      const pseudo = pseudos.get(joueurId);
      if (pseudo === void 0) continue;
      sortie.push({
        joueurId,
        ligne: ligneEnAttente(pseudo, siennes, noms)
      });
    }
    return sortie;
  }
  function sujetClos(titreDuDocument) {
    return /^(\(\d+\)\s*)?\[clôturé\]/i.test(titreDuDocument.trim());
  }
  function etatDuBoutonDeCloture(demandee) {
    return demandee ? {
      demandee,
      libelle: "Annuler la cl\xF4ture",
      note: "C'est \xE9crit dans ta r\xE9ponse. Il reste \xE0 l'envoyer."
    } : {
      demandee,
      libelle: "Cl\xF4turer le sujet",
      note: "Le mot sera \xE9crit dans ta r\xE9ponse. Rien ne part sans toi."
    };
  }

  // src/navigateur/redaction.ts
  var MOT_DE_CLOTURE = "[cloture]";
  var EST_UNE_CLOTURE = /\[\s*cl[oô]ture\s*\]/i;
  function clotureDemandee(texte7) {
    return EST_UNE_CLOTURE.test(texte7);
  }
  function avecLaCloture(texte7) {
    if (clotureDemandee(texte7)) return texte7;
    const propre = texte7.replace(/\s+$/, "");
    return propre === "" ? MOT_DE_CLOTURE : `${propre}

${MOT_DE_CLOTURE}`;
  }
  function sansLaCloture(texte7) {
    return texte7.replace(EST_UNE_CLOTURE, "").replace(/\s+$/, "");
  }
  function basculerLaCloture(texte7) {
    return clotureDemandee(texte7) ? sansLaCloture(texte7) : avecLaCloture(texte7);
  }

  // src/adaptateurs/navigateur/module-bilan.ts
  function image2(doc, classe, adresse2) {
    const img = doc.createElement("img");
    img.className = classe;
    img.src = adresse2;
    img.alt = "";
    img.loading = "lazy";
    return img;
  }
  function spriteDe(doc, decor, especeId, classe) {
    if (decor === null || especeId === null) return null;
    const adresse2 = adresseDuSprite(decor.depot, especeId);
    return adresse2 === null ? null : image2(doc, classe, adresse2);
  }
  function ligneDeGain(doc, decor, g2) {
    const ligne3 = element2(doc, "div", "wm-bilan__gain");
    const sprite6 = spriteDe(doc, decor, g2.especeId, "wm-bilan__gain-sprite");
    if (sprite6 !== null) ligne3.appendChild(sprite6);
    const corps = element2(doc, "div", "wm-bilan__gain-corps");
    const tete = element2(doc, "p", "wm-bilan__gain-tete");
    tete.appendChild(element2(doc, "span", "wm-bilan__gain-nom", g2.nom));
    const niveaux = niveauxDuGain(g2.jauge);
    if (niveaux !== null) {
      tete.appendChild(element2(doc, "span", "wm-bilan__gain-niveau", niveaux));
    }
    const pastille2 = pastilleDuGain(g2.jauge);
    if (pastille2 !== null) {
      tete.appendChild(element2(doc, "span", "wm-bilan__gain-pastille", pastille2));
    }
    corps.appendChild(tete);
    if (g2.jauge !== null) {
      const jauge2 = element2(doc, "div", "wm-bilan__jauge");
      jauge2.setAttribute("role", "img");
      jauge2.setAttribute("aria-label", jaugeEnMots(g2) ?? "");
      for (const s of g2.jauge.segments) {
        const segment = element2(doc, "div", "wm-bilan__segment");
        if (s.jusqua !== void 0) segment.classList.add("wm-bilan__segment--plie");
        segment.setAttribute("aria-hidden", "true");
        const barre = element2(doc, "div", "wm-bilan__barre");
        const acquis = element2(doc, "span", "wm-bilan__acquis");
        acquis.style.width = `${s.acquis}%`;
        const gagne = element2(doc, "span", "wm-bilan__gagne");
        gagne.style.width = `${s.gagne}%`;
        barre.append(acquis, gagne);
        segment.append(barre, element2(doc, "span", "wm-bilan__palier", etiquetteDuSegment(s)));
        jauge2.appendChild(segment);
      }
      corps.appendChild(jauge2);
    }
    corps.appendChild(element2(doc, "p", "wm-bilan__gain-suite", suiteDuGain(g2)));
    ligne3.appendChild(corps);
    return ligne3;
  }
  function titreDeSection(doc, titre2) {
    return element2(doc, "p", "wm-bilan__section", titre2);
  }
  function carteDePokemon(doc, decor, p, classe) {
    const carte2 = element2(doc, "span", classe);
    const sprite6 = spriteDe(doc, decor, p.especeId, "wm-bilan__sprite");
    if (sprite6 !== null) carte2.appendChild(sprite6);
    carte2.appendChild(element2(doc, "span", "wm-bilan__nom", p.nom));
    if (p.legende !== "") carte2.appendChild(element2(doc, "span", "wm-bilan__legende", p.legende));
    return carte2;
  }
  function carteDObjet(doc, o) {
    const carte2 = element2(doc, "span", "wm-bilan__objet");
    if (o.adresse !== null) carte2.appendChild(image2(doc, "wm-bilan__objet-image", o.adresse));
    carte2.append(element2(doc, "span", "wm-bilan__objet-nom", o.nom), element2(doc, "span", "wm-bilan__objet-dit", `\xD7 ${o.quantite}`));
    return carte2;
  }
  function carteDePokedollars(doc, decor, n) {
    const carte2 = element2(doc, "span", "wm-bilan__objet wm-bilan__objet--argent");
    const adresse2 = adresseDesPokedollars(decor?.depot ?? null);
    if (adresse2 !== null) carte2.appendChild(image2(doc, "wm-bilan__objet-image", adresse2));
    carte2.append(element2(doc, "span", "wm-bilan__objet-nom", "Pok\xE9dollars"), element2(doc, "span", "wm-bilan__objet-dit", ecartDePokedollars(n)));
    return carte2;
  }
  function colonneDuJoueur(doc, decor, v, mien, avecPseudo = true) {
    const colonne = element2(doc, "article", "wm-bilan__colonne");
    if (avecPseudo) colonne.appendChild(element2(doc, "h3", "wm-bilan__pseudo", `@${v.pseudo}`));
    if (v.vide) {
      colonne.appendChild(element2(doc, "p", "wm-bilan__rien", "Rien \xE0 verser pour l'instant."));
      return colonne;
    }
    const corps = element2(doc, "div", "wm-bilan__corps");
    if (v.gains.length > 0) {
      const equipe = element2(doc, "div", "wm-bilan__equipe");
      equipe.appendChild(titreDeSection(doc, mien ? "Ton \xE9quipe" : "Son \xE9quipe"));
      const liste3 = element2(doc, "div", "wm-bilan__gains");
      if (v.gains.length === 1 && mien) liste3.classList.add("wm-bilan__gains--seul");
      for (const g2 of v.gains) liste3.appendChild(ligneDeGain(doc, decor, g2));
      equipe.appendChild(liste3);
      corps.appendChild(equipe);
    }
    const butin = element2(doc, "div", "wm-bilan__butin");
    const bande = (classe, cartes) => {
      const b = element2(doc, "div", classe);
      b.append(...cartes);
      return b;
    };
    if (v.captures.length > 0) {
      butin.append(titreDeSection(doc, "Captur\xE9"), bande("wm-bilan__prises", v.captures.map((c) => carteDePokemon(doc, decor, c, "wm-bilan__prise wm-bilan__prise--capture"))));
    }
    const gagne = v.gagne.map((o) => carteDObjet(doc, o));
    if (v.pokedollars > 0) gagne.push(carteDePokedollars(doc, decor, v.pokedollars));
    if (gagne.length > 0) {
      butin.append(titreDeSection(doc, "Gagn\xE9"), bande("wm-bilan__objets", gagne));
    }
    const depense = v.depense.map((o) => carteDObjet(doc, o));
    if (v.pokedollars < 0) depense.push(carteDePokedollars(doc, decor, v.pokedollars));
    if (depense.length > 0) {
      butin.append(titreDeSection(doc, "D\xE9pens\xE9"), bande("wm-bilan__objets", depense));
    }
    if (v.croises.length > 0) {
      butin.append(titreDeSection(doc, "Crois\xE9"), bande("wm-bilan__prises", v.croises.map((c) => carteDePokemon(doc, decor, c, "wm-bilan__prise"))));
    }
    if (butin.childElementCount > 0) corps.appendChild(butin);
    colonne.appendChild(corps);
    return colonne;
  }
  function sujetDepuisAdresse(chemin) {
    const trouve = /^\/t(\d+)(?:p\d+)?-/.exec(chemin);
    return trouve === null ? null : Number(trouve[1]);
  }
  function pseudoLu(brut) {
    return (brut ?? "").replace(/\s+/g, " ").trim().replace(/^@\s*/, "").trim();
  }
  function sansDecor(nom) {
    if (nom === null) return "";
    const copie = nom.cloneNode(true);
    for (const pose of copie.querySelectorAll("[class*='wm-']")) pose.remove();
    return copie.textContent ?? "";
  }
  function lecteurDAvatars(doc) {
    const avatars = /* @__PURE__ */ new Map();
    for (const post of doc.querySelectorAll('[class*="post--"]')) {
      const pseudo = pseudoLu(sansDecor(post.querySelector(".postprofile-name")));
      const src = post.querySelector(".postprofile-avatar img")?.getAttribute("src");
      if (pseudo !== "" && src && !avatars.has(pseudo)) avatars.set(pseudo, src);
    }
    return avatars;
  }
  function lecteurDePseudos(doc) {
    const pseudos = /* @__PURE__ */ new Map();
    for (const post of doc.querySelectorAll('[class*="post--"]')) {
      const trouve = /post--(\d+)/.exec(post.className);
      if (trouve === null) continue;
      const texte7 = pseudoLu(sansDecor(post.querySelector(".postprofile-name")));
      if (texte7 !== "") pseudos.set(Number(trouve[1]), texte7);
    }
    return (messageId) => pseudos.get(messageId) ?? null;
  }
  function element2(doc, balise2, classe, texte7) {
    const e = doc.createElement(balise2);
    e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function premierMessage(doc) {
    return doc.querySelector('[class*="post--"]');
  }
  function boutonDeCloture(doc, brouillon) {
    const zone = element2(doc, "div", "wm-bilan__cloture");
    const bouton4 = doc.createElement("button");
    bouton4.type = "button";
    bouton4.className = "wm-bilan__bouton";
    const note = element2(doc, "p", "wm-bilan__cloture-note");
    const rafraichir = () => {
      const { demandee, libelle: libelle2, note: texte7 } = etatDuBoutonDeCloture(clotureDemandee(brouillon.lire()));
      bouton4.textContent = libelle2;
      bouton4.setAttribute("aria-pressed", String(demandee));
      bouton4.classList.toggle("wm-bilan__bouton--pose", demandee);
      note.textContent = texte7;
    };
    bouton4.addEventListener("click", () => {
      brouillon.ecrire(basculerLaCloture(brouillon.lire()));
      rafraichir();
      amenerAlaReponse(doc);
    });
    brouillon.surChangement(rafraichir);
    rafraichir();
    zone.appendChild(bouton4);
    zone.appendChild(note);
    return zone;
  }
  function amenerAlaReponse(doc) {
    const cible2 = doc.querySelector("#quick_reply") ?? doc.querySelector("form[name=post]") ?? doc.querySelector("#text_editor_textarea");
    try {
      cible2?.scrollIntoView?.({
        block: "center"
      });
      doc.querySelector("#text_editor_textarea")?.focus?.();
    } catch {
    }
  }
  function rangeeDOnglets(doc, entrees, prefixe) {
    const onglets = element2(doc, "div", "wm-bilan__onglets");
    onglets.setAttribute("role", "tablist");
    onglets.setAttribute("aria-label", "Joueurs du sujet");
    const boutons = [];
    const ouvrir = (n, focus) => {
      boutons.forEach((b, k) => {
        b.setAttribute("aria-selected", String(k === n));
        b.tabIndex = k === n ? 0 : -1;
        entrees[k].panneau.hidden = k !== n;
      });
      if (focus) boutons[n].focus();
    };
    entrees.forEach(({ pseudo, resume, avatar, panneau }, n) => {
      const id = `${prefixe}-${n}`;
      const bouton4 = doc.createElement("button");
      bouton4.type = "button";
      bouton4.className = "wm-bilan__onglet";
      bouton4.id = id;
      bouton4.setAttribute("role", "tab");
      bouton4.setAttribute("aria-controls", `${id}-panneau`);
      if (avatar !== null) {
        bouton4.appendChild(image2(doc, "wm-bilan__bulle", avatar));
      } else {
        const lettre = element2(doc, "span", "wm-bilan__bulle wm-bilan__bulle--lettre", initialeDe(pseudo));
        lettre.setAttribute("aria-hidden", "true");
        bouton4.appendChild(lettre);
      }
      const textes = element2(doc, "span", "wm-bilan__onglet-textes");
      textes.append(element2(doc, "span", "wm-bilan__onglet-nom", pseudo), element2(doc, "span", "wm-bilan__onglet-resume", resume));
      bouton4.appendChild(textes);
      bouton4.addEventListener("click", () => ouvrir(n, false));
      bouton4.addEventListener("keydown", (e) => {
        const cible2 = e.key === "ArrowRight" ? (n + 1) % entrees.length : e.key === "ArrowLeft" ? (n - 1 + entrees.length) % entrees.length : e.key === "Home" ? 0 : e.key === "End" ? entrees.length - 1 : null;
        if (cible2 === null) return;
        e.preventDefault();
        ouvrir(cible2, true);
      });
      panneau.id = `${id}-panneau`;
      panneau.setAttribute("role", "tabpanel");
      panneau.setAttribute("aria-labelledby", id);
      boutons.push(bouton4);
      onglets.appendChild(bouton4);
    });
    ouvrir(0, false);
    return onglets;
  }
  async function poserLeBilan({ doc, registre, catalogue, brouillon = null, decor = null, pseudosDuSujet, moi = null, monAvatar = null, equipeDuSujet }) {
    const sujetId = sujetDepuisAdresse(doc.location?.pathname ?? "");
    if (sujetId === null) return false;
    const ancre = premierMessage(doc);
    if (ancre === null) return false;
    const lignes = lignesDepuis(await registre.lignesDuSujet(sujetId));
    if (lignes.length === 0) return false;
    const tout = cumuler([
      ...parJoueur(lignes).values()
    ].flat());
    const quoi = aNommer(tout);
    const especes = /* @__PURE__ */ new Map();
    for (const id of quoi.especes) {
      const nom = await catalogue.nomEspece(id);
      if (nom !== null) especes.set(id, nom);
    }
    const objets = await registre.nomsDObjets(quoi.objets);
    const [noms, equipe] = await Promise.all([
      pseudosDuSujet === void 0 ? [] : pseudosDuSujet(sujetId).catch(() => []),
      equipeDuSujet === void 0 ? null : equipeDuSujet(sujetId).catch(() => null)
    ]);
    const pokemon = /* @__PURE__ */ new Map();
    for (const m of equipe ?? []) {
      if (m.pokemonId !== void 0) {
        pokemon.set(m.pokemonId, {
          nom: nomDuMembre(m),
          especeId: m.especeId
        });
      }
    }
    const colonnes = colonnesDuBilan(lignes, pseudoParJoueur(lignes, lecteurDePseudos(doc), repertoireDesJoueurs(noms)), {
      especes,
      objets,
      pokemon
    });
    if (colonnes.length === 0) return false;
    const adresse2 = decor === null ? () => null : composerLesAdresses(decor.vignettes ?? null, decor.fossiles ?? null, decor.depot);
    const module = element2(doc, "section", "wm-bilan");
    module.setAttribute("aria-label", "Bilan du sujet");
    const cadre3 = element2(doc, "div", "wm-bilan__cadre");
    const titre2 = element2(doc, "h2", "wm-bilan__titre", "Bilan du sujet");
    cadre3.appendChild(titre2);
    const vues = ordreDesOnglets(colonnes.map(({ ligne: ligne3 }) => {
      const mien = moi !== null && ligne3.pseudo === moi;
      return {
        pseudo: ligne3.pseudo,
        mien,
        vue: vueDuBilan(ligne3, mien ? equipe : null, adresse2, mien, adresseDeLOeuf(decor?.depot ?? null))
      };
    }), moi);
    const grille = element2(doc, "div", "wm-bilan__colonnes");
    if (vues.length === 1) {
      const [{ vue, mien }] = vues;
      grille.appendChild(colonneDuJoueur(doc, decor, vue, mien));
    } else {
      titre2.classList.add("wm-bilan__titre--cache");
      module.classList.add("wm-bilan--onglets");
      const avatars = lecteurDAvatars(doc);
      const entrees = vues.map(({ pseudo, mien, vue }) => ({
        pseudo,
        resume: resumeDuJoueur(vue, mien),
        avatar: (mien ? monAvatar : null) ?? avatars.get(pseudo) ?? null,
        panneau: colonneDuJoueur(doc, decor, vue, mien, false)
      }));
      for (const e of entrees) grille.appendChild(e.panneau);
      module.appendChild(rangeeDOnglets(doc, entrees, "wm-bilan-onglet"));
    }
    cadre3.appendChild(grille);
    const pied = element2(doc, "div", "wm-bilan__pied");
    const clos = sujetClos(doc.title ?? "");
    pied.appendChild(element2(doc, "p", "wm-bilan__note", clos ? "Le sujet est cl\xF4tur\xE9." : "Rien n'est acquis tant que le sujet n'est pas cl\xF4tur\xE9."));
    if (brouillon !== null && !clos) pied.appendChild(boutonDeCloture(doc, brouillon));
    cadre3.appendChild(pied);
    module.appendChild(cadre3);
    ancre.parentNode?.insertBefore(module, ancre);
    return true;
  }

  // src/adaptateurs/navigateur/module-marche.ts
  var TABLEAU = "[data-wm-marche]";
  var CORPS = ".postbody .content";
  function el3(doc, nom, classe = "", texte7) {
    const e = doc.createElement(nom);
    if (classe !== "") e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function bouton2(doc, mot5, faire2, style = "plein") {
    const b = el3(doc, "button", `wm-marche__bouton wm-marche__bouton--${style}`, mot5);
    b.type = "button";
    b.addEventListener("click", faire2);
    return b;
  }
  function sprite3(d, especeId, creux = false) {
    const cadre3 = el3(d.doc, "span", "wm-marche__cadre" + (creux ? " wm-marche__cadre--creux" : ""));
    const adresse2 = d.spriteDe(especeId);
    if (adresse2 !== null) {
      const img = el3(d.doc, "img", "wm-marche__sprite");
      img.src = adresse2;
      img.alt = "";
      img.loading = "lazy";
      cadre3.append(img);
    }
    return cadre3;
  }
  var SORTES = {
    echange: {
      titre: "\xC9change",
      signe: "\u21C4",
      choix: "L'\xE9changer"
    },
    vente: {
      titre: "Vente",
      signe: "\u20BD",
      choix: "Le vendre"
    },
    don: {
      titre: "Don",
      signe: "\u2661",
      choix: "Le donner"
    }
  };
  var SVG2 = "http://www.w3.org/2000/svg";
  var TRAITS = {
    "\u21C4": "M3 7h13M12.5 3.5 16 7l-3.5 3.5M17 13H4M7.5 9.5 4 13l3.5 3.5",
    "\u2192": "M3 10h13M11.5 5.5 16 10l-4.5 4.5"
  };
  function signe(doc, sorte, dessin = SORTES[sorte].signe) {
    const rond = el3(doc, "span", "wm-marche__signe");
    rond.setAttribute("aria-hidden", "true");
    if (TRAITS[dessin] === void 0) {
      rond.textContent = dessin;
      return rond;
    }
    const svg2 = doc.createElementNS(SVG2, "svg");
    svg2.setAttribute("viewBox", "0 0 20 20");
    const trait = doc.createElementNS(SVG2, "path");
    trait.setAttribute("d", TRAITS[dessin]);
    svg2.append(trait);
    rond.append(svg2);
    return rond;
  }
  function pastille(doc, type) {
    const b = el3(doc, "span", `wm-type wm-type--${type}`, nomDuType(type));
    b.setAttribute("data-wm-type", type);
    return b;
  }
  var carteDuMessage = (c) => ({
    especeId: c.especeId,
    niveau: c.niveau,
    sexe: c.sexe,
    surnom: c.surnom
  });
  var nommer = (d) => (id) => d.especes.get(id) ?? null;
  var AJOUTE = "Ajout\xE9 \xE0 ta r\xE9ponse. Tu peux continuer, ou l'envoyer.";
  function ajouterALaReponse(d, geste) {
    const b = d.brouillon;
    if (b === null) return {
      dit: "",
      ok: false
    };
    const suite = ajouter(gestesDeLaReponse(b.lire()), geste, d.mien);
    if (typeof suite === "string") return {
      dit: suite,
      ok: false
    };
    b.ecrire(ecrireLesGestes(b.lire(), suite, nommer(d)));
    return {
      dit: AJOUTE,
      ok: true
    };
  }
  function amenerALaReponse(doc) {
    const cible2 = doc.querySelector("#quick_reply") ?? doc.querySelector("#text_editor_textarea");
    cible2?.scrollIntoView?.({
      block: "center"
    });
    doc.querySelector("#text_editor_textarea")?.focus?.();
  }
  function recapitulatif(d, b) {
    const { doc } = d;
    const bloc2 = el3(doc, "div", "wm-marche__recap");
    bloc2.setAttribute("role", "status");
    const dire = () => {
      const gestes = gestesDeLaReponse(b.lire());
      bloc2.hidden = gestes.length === 0;
      if (gestes.length === 0) return bloc2.replaceChildren();
      const ul = el3(doc, "ul", "wm-marche__recap-liste");
      for (const g2 of gestes) {
        const phrase = phraseDuGeste(g2, nommer(d));
        const li = el3(doc, "li", "wm-marche__recap-ligne");
        const oter = el3(doc, "button", "wm-marche__oter", "\xD7");
        oter.type = "button";
        oter.setAttribute("aria-label", `Enlever : ${phrase}`);
        oter.addEventListener("click", () => {
          b.ecrire(ecrireLesGestes(b.lire(), enlever(gestesDeLaReponse(b.lire()), g2), nommer(d)));
        });
        li.append(el3(doc, "span", "", phrase), oter);
        ul.append(li);
      }
      bloc2.replaceChildren(el3(doc, "p", "wm-marche__recap-titre", "Dans ta r\xE9ponse"), ul, bouton2(doc, "Aller l'envoyer", () => amenerALaReponse(doc), "creux"));
    };
    b.surChangement(dire);
    dire();
    return bloc2;
  }
  function choisir(d, mien, surChoix) {
    const choix4 = choixDePokemon({
      doc: d.doc,
      spriteDe: d.spriteDe,
      dit: (p) => p.empeche === null ? `niv. ${p.niveau}` : pourquoiPas(p.empeche),
      surClic: (p) => {
        if (p.empeche !== null) return surChoix(null, erreurPour(p));
        choix4.marquer(p.id);
        surChoix(p, null);
      }
    }, mien.pokemon);
    return choix4.bloc;
  }
  function faceAFace(d, a) {
    const { doc } = d;
    const rangee = el3(doc, "div", "wm-marche__face");
    const gauche = el3(doc, "div", "wm-marche__cote");
    gauche.append(sprite3(d, a.carte.especeId));
    const dit = el3(doc, "div", "wm-marche__dit");
    const faits = el3(doc, "p", "wm-marche__faits wm-marche__faits--types");
    faits.append(el3(doc, "span", "", faitsDe({
      ...a.carte,
      types: []
    })), ...a.carte.types.map((t) => pastille(doc, t)));
    dit.append(el3(doc, "p", "wm-marche__nom", nomDe(a.carte)), faits);
    const par = el3(doc, "p", "wm-marche__faits", "par ");
    if (a.forumUserId === d.moi) par.append(el3(doc, "b", "wm-marche__qui", "toi"));
    else {
      const lien3 = el3(doc, "a", "wm-marche__qui", a.pseudo);
      lien3.href = `/u${a.forumUserId}`;
      par.append(lien3);
    }
    dit.append(par);
    gauche.append(dit);
    const sorte = el3(doc, "p", `wm-marche__sorte wm-marche__sorte--${a.sorte}`);
    sorte.append(signe(doc, a.sorte), SORTES[a.sorte].titre);
    const droite = el3(doc, "div", "wm-marche__cote");
    if (a.voeuEspeceId !== null) droite.append(sprite3(d, a.voeuEspeceId, true));
    const { quoi, detail } = contreQuoi(a);
    const veut = el3(doc, "div", "wm-marche__dit");
    veut.append(el3(doc, "p", "wm-marche__nom", quoi));
    const sous = a.sorte === "vente" && d.mien !== null && a.forumUserId !== d.moi ? `tu as ${pokedollars(d.mien.pokedollars)}` : detail;
    if (sous !== "") veut.append(el3(doc, "p", "wm-marche__faits", sous));
    droite.append(veut);
    rangee.append(gauche, sorte, droite);
    return rangee;
  }
  function ligneDAnnonce(d, a) {
    const { doc } = d;
    const li = el3(doc, "li", "wm-marche__ligne");
    li.dataset.wmAnnonce = a.id;
    const face = faceAFace(d, a);
    li.append(face);
    if (a.mot !== "") li.append(el3(doc, "p", "wm-marche__citation", a.mot));
    if (d.brouillon === null || d.moi === null) return li;
    const action = el3(doc, "div", "wm-marche__action");
    face.append(action);
    const ecrit = el3(doc, "p", "wm-marche__avis", "");
    ecrit.setAttribute("role", "status");
    ecrit.hidden = true;
    li.append(ecrit);
    const poser = (g2) => {
      const { dit, ok } = ajouterALaReponse(d, g2);
      ecrit.textContent = dit;
      ecrit.dataset.wmTon = ok ? "oui" : "non";
      ecrit.hidden = false;
      pose = ok ? g2 : null;
    };
    let pose = null;
    d.brouillon?.surChangement(() => {
      if (pose === null || d.brouillon === null) return;
      const gestes = gestesDeLaReponse(d.brouillon.lire());
      if (enlever(gestes, pose).length === gestes.length) ecrit.hidden = true;
    });
    if (a.forumUserId === d.moi) {
      if (a.propositions > 0) {
        const n = a.propositions;
        action.append(el3(doc, "p", "wm-marche__faits", `${n} proposition${n > 1 ? "s" : ""} plus bas`));
      }
      action.append(bouton2(doc, "Retirer", () => poser({
        quoi: "retire",
        annonceId: a.id,
        carte: carteDuMessage(a.carte)
      }), "creux"));
      return li;
    }
    if (a.sorte !== "echange") {
      const manque = a.sorte === "vente" && d.mien !== null ? a.prix - d.mien.pokedollars : 0;
      const b = bouton2(doc, manque > 0 ? `Il te manque ${pokedollars(manque)}` : a.sorte === "vente" ? "Acheter" : "Le demander", () => poser({
        quoi: "prend",
        annonceId: a.id,
        carte: carteDuMessage(a.carte),
        prix: a.prix,
        pseudo: a.pseudo
      }));
      b.disabled = manque > 0;
      action.append(b);
      return li;
    }
    let tiroir = null;
    const ouvrir = bouton2(doc, "Proposer un \xE9change", () => {
      if (tiroir !== null) {
        tiroir.remove();
        tiroir = null;
      } else {
        tiroir = tiroirDEchange(d, a, poser);
        li.insertBefore(tiroir, ecrit);
      }
      ouvrir.textContent = tiroir === null ? "Proposer un \xE9change" : "Fermer";
      ouvrir.classList.toggle("wm-marche__bouton--plein", tiroir === null);
      ouvrir.classList.toggle("wm-marche__bouton--creux", tiroir !== null);
      ouvrir.setAttribute("aria-expanded", tiroir === null ? "false" : "true");
    });
    ouvrir.setAttribute("aria-expanded", "false");
    action.append(ouvrir);
    return li;
  }
  function tiroirDEchange(d, a, poser) {
    const { doc, mien } = d;
    const bloc2 = el3(doc, "div", "wm-marche__tiroir");
    if (mien === null) {
      bloc2.append(sansCarnet(doc));
      return bloc2;
    }
    bloc2.append(el3(doc, "p", "wm-marche__question", "Lequel tu donnes ?"));
    let choisi = null;
    const pied = el3(doc, "div", "wm-marche__pied");
    const avis = el3(doc, "p", "wm-marche__avis", "");
    avis.setAttribute("role", "status");
    const ok = bouton2(doc, "Ajouter \xE0 ma r\xE9ponse", () => {
      if (choisi === null) return;
      poser({
        quoi: "propose",
        annonceId: a.id,
        pokemonId: choisi.id,
        carte: carteDuMessage(choisi),
        contre: carteDuMessage(a.carte),
        pseudo: a.pseudo
      });
    });
    ok.disabled = true;
    bloc2.append(choisir(d, mien, (p, erreur) => {
      if (p !== null) choisi = p;
      ok.disabled = choisi === null;
      avis.textContent = erreur ?? (choisi === null ? "" : avisSur(a, choisi));
      avis.dataset.wmTon = erreur !== null ? "non" : choisi !== null && correspond2(a, choisi) === true ? "oui" : "";
    }));
    pied.append(avis, ok);
    bloc2.append(pied);
    return bloc2;
  }
  function sansCarnet(doc) {
    return el3(doc, "p", "wm-marche__mot", "Connecte ton carnet de bord sur ce navigateur pour voir tes Pok\xE9mon ici.");
  }
  function formulaire(d, mien, fermer) {
    const { doc } = d;
    const f = el3(doc, "div", "wm-marche__formulaire");
    let choisi = null;
    let sorte = "echange";
    let veut = "espece";
    const avis = el3(doc, "p", "wm-marche__avis", "");
    avis.setAttribute("role", "status");
    const dire = (quoi, ton) => {
      avis.textContent = quoi;
      avis.dataset.wmTon = ton;
    };
    const question = (mot6) => el3(doc, "p", "wm-marche__question", mot6);
    const groupe = (options, lire4, poser) => {
      const g2 = el3(doc, "div", "wm-marche__options");
      const bs = options.map(([v, mot6]) => {
        const b = el3(doc, "button", "wm-marche__onglet", mot6);
        b.type = "button";
        b.addEventListener("click", () => {
          poser(v);
          for (const x of bs) x.b.setAttribute("aria-pressed", x.v === lire4() ? "true" : "false");
          rafraichir();
        });
        b.setAttribute("aria-pressed", v === lire4() ? "true" : "false");
        g2.append(b);
        return {
          v,
          b
        };
      });
      return g2;
    };
    const champ4 = (mot6, entree) => {
      const l = el3(doc, "label", "wm-marche__etiquette", mot6);
      entree.classList.add("wm-marche__champ");
      entree.addEventListener("input", () => rafraichir());
      l.append(entree);
      return l;
    };
    const nombre2 = (max, valeur = "") => {
      const i = el3(doc, "input");
      i.type = "number";
      i.min = "1";
      i.max = String(max);
      i.value = valeur;
      return i;
    };
    const espece = el3(doc, "input");
    espece.type = "text";
    espece.setAttribute("list", "wm-marche-especes");
    espece.autocomplete = "off";
    const especes = el3(doc, "datalist");
    especes.id = "wm-marche-especes";
    for (const nom of d.especes.values()) {
      const o = el3(doc, "option");
      o.value = nom;
      especes.append(o);
    }
    const niveau = nombre2(100, "1");
    const type = el3(doc, "select");
    for (const [v, nom] of LES_TYPES) {
      const o = el3(doc, "option", "", nom);
      o.value = v;
      type.append(o);
    }
    const prix = nombre2(PRIX_MAX);
    const mot5 = el3(doc, "textarea");
    mot5.rows = 2;
    mot5.maxLength = MOT_MAX;
    const blocEspece = el3(doc, "div", "wm-marche__champs");
    blocEspece.append(champ4("Quel Pok\xE9mon", espece), champ4("Niveau minimum", niveau), especes);
    const blocType = el3(doc, "div", "wm-marche__champs");
    blocType.append(champ4("Quel type", type));
    const blocVoeu = el3(doc, "div", "wm-marche__groupe");
    blocVoeu.append(question("En \xE9change de"), groupe([
      [
        "espece",
        "Un Pok\xE9mon pr\xE9cis"
      ],
      [
        "type",
        "Un type"
      ],
      [
        "tout",
        "Je regarde tout"
      ]
    ], () => veut, (v) => veut = v), blocEspece, blocType);
    const blocPrix = el3(doc, "div", "wm-marche__champs");
    blocPrix.append(champ4("\xC0 quel prix, en \u20BD", prix));
    const apercu = el3(doc, "div", "wm-marche__apercu");
    const ok = bouton2(doc, "Ajouter \xE0 ma r\xE9ponse", () => {
      const g2 = geste();
      if (typeof g2 === "string") return dire(g2, "non");
      const { dit, ok: ok2 } = ajouterALaReponse(d, g2);
      if (!ok2) return dire(dit, "non");
      const nom = choisi === null ? "" : nomDe(choisi);
      choisi = null;
      mot5.value = "";
      choix4.replaceWith(choix4 = nouveauChoix());
      rafraichir();
      dire(`${nom} est dans ta r\xE9ponse. Tu peux en ajouter un autre, ou l'envoyer.`, "oui");
    });
    function geste() {
      if (choisi === null) return "Choisis d'abord un Pok\xE9mon.";
      const combien = Number(prix.value);
      if (sorte === "vente" && !(Number.isInteger(combien) && combien >= 1)) {
        return "\xC9cris un prix.";
      }
      if (sorte === "vente" && combien > PRIX_MAX) {
        return `Le prix ne peut pas d\xE9passer ${pokedollars(PRIX_MAX)}.`;
      }
      let voeu = {
        quoi: "tout"
      };
      if (sorte === "echange" && veut === "type") voeu = {
        quoi: "type",
        type: type.value
      };
      if (sorte === "echange" && veut === "espece") {
        const especeId = especeDite(espece.value, d.especes);
        if (especeId === null) {
          return espece.value.trim() === "" ? "\xC9cris le Pok\xE9mon que tu cherches, ou choisis \xAB Je regarde tout \xBB." : `\xAB ${espece.value.trim()} \xBB n'est pas un Pok\xE9mon que je connais. Prends-le dans la liste.`;
        }
        const n = Math.round(Number(niveau.value));
        voeu = {
          quoi: "espece",
          especeId,
          niveau: Math.min(100, Math.max(1, n || 1))
        };
      }
      return {
        quoi: "annonce",
        sorte,
        pokemonId: choisi.id,
        carte: carteDuMessage(choisi),
        voeu,
        prix: sorte === "vente" ? combien : 0,
        mot: mot5.value.replace(/\s+/g, " ").trim()
      };
    }
    function rafraichir() {
      blocVoeu.hidden = sorte !== "echange";
      blocEspece.hidden = veut !== "espece";
      blocType.hidden = veut !== "type";
      blocPrix.hidden = sorte !== "vente";
      dire("", "");
      apercu.replaceChildren();
      if (choisi === null) return;
      const vu = especeDite(espece.value, d.especes);
      apercu.append(el3(doc, "p", "wm-marche__question", "Ce que verront les autres"));
      const boite = el3(doc, "div", "wm-marche__ligne");
      boite.append(faceAFace({
        ...d,
        mien: null
      }, {
        id: "",
        messageId: 0,
        sorte,
        pseudo: "",
        forumUserId: d.moi ?? 0,
        carte: choisi,
        voeuEspeceId: sorte === "echange" && veut === "espece" ? vu : null,
        voeuEspece: sorte === "echange" && veut === "espece" ? vu === null ? "\u2026" : d.especes.get(vu) ?? "\u2026" : null,
        voeuNiveau: Number(niveau.value) || 1,
        voeuType: sorte === "echange" && veut === "type" ? type.value : null,
        prix: Number(prix.value) || 0,
        mot: "",
        jusquAu: "",
        propositions: 0
      }));
      const dit = mot5.value.trim();
      if (dit !== "") boite.append(el3(doc, "p", "wm-marche__citation", dit));
      apercu.append(boite);
    }
    const nouveauChoix = () => choisir(d, mien, (p, erreur) => {
      if (p !== null) choisi = p;
      rafraichir();
      if (erreur !== null) dire(erreur, "non");
    });
    let choix4 = nouveauChoix();
    const pied = el3(doc, "div", "wm-marche__pied");
    pied.append(avis, bouton2(doc, "Fermer", fermer, "creux"), ok);
    f.append(question("Lequel ?"), choix4, question("Je veux"), groupe([
      "echange",
      "vente",
      "don"
    ].map((s) => [
      s,
      SORTES[s].choix
    ]), () => sorte, (s) => sorte = s), blocVoeu, blocPrix, champ4("Un mot, si tu veux", mot5), apercu, pied, el3(doc, "p", "wm-marche__mot", "L'annonce tient trente jours. Pendant ce temps, il reste avec toi mais ne peut pas partir en pension."));
    rafraichir();
    return f;
  }
  function poserLeTableauDuMarche(d) {
    const { doc } = d;
    const cible2 = doc.querySelector(TABLEAU);
    if (cible2 === null) return false;
    cible2.replaceChildren();
    cible2.classList.add("wm-marche");
    const { annonces } = d.etat;
    let filtre = "tout";
    const garde2 = {
      tout: () => true,
      echange: (a) => a.sorte === "echange",
      vente: (a) => a.sorte === "vente",
      don: (a) => a.sorte === "don",
      mien: (a) => a.forumUserId === d.moi
    };
    const mots = [
      [
        "tout",
        "Tout"
      ],
      [
        "echange",
        "\xC9changes"
      ],
      [
        "vente",
        "Ventes"
      ],
      [
        "don",
        "Dons"
      ],
      ...d.moi === null ? [] : [
        [
          "mien",
          "Les miennes"
        ]
      ]
    ];
    const tete = el3(doc, "div", "wm-marche__tete");
    const filtres = el3(doc, "div", "wm-marche__options");
    const boutons = mots.map(([f, mot5]) => {
      const b = el3(doc, "button", "wm-marche__onglet", mot5);
      b.type = "button";
      b.append(el3(doc, "span", "wm-marche__compte", String(annonces.filter(garde2[f]).length)));
      b.addEventListener("click", () => {
        filtre = f;
        montrer();
      });
      filtres.append(b);
      return {
        f,
        b
      };
    });
    if (annonces.length > 0) tete.append(filtres);
    const place = el3(doc, "div");
    if (d.brouillon !== null && d.moi !== null) {
      let ouvert = false;
      const proposer = bouton2(doc, "Proposer un de mes Pok\xE9mon", () => basculer2());
      const basculer2 = () => {
        ouvert = !ouvert;
        place.replaceChildren(...ouvert ? [
          d.mien === null ? sansCarnet(doc) : formulaire(d, d.mien, basculer2)
        ] : []);
        proposer.setAttribute("aria-expanded", ouvert ? "true" : "false");
        proposer.hidden = ouvert && d.mien !== null;
      };
      proposer.setAttribute("aria-expanded", "false");
      tete.append(proposer);
    }
    const ul = el3(doc, "ul", "wm-marche__liste");
    const lignes = annonces.map((a) => {
      const li = ligneDAnnonce(d, a);
      ul.append(li);
      return {
        a,
        li
      };
    });
    const vide = el3(doc, "p", "wm-marche__mot", "");
    function montrer() {
      let vus = 0;
      for (const { a, li } of lignes) {
        li.hidden = !garde2[filtre](a);
        if (!li.hidden) vus += 1;
      }
      for (const { f, b } of boutons) {
        b.setAttribute("aria-pressed", f === filtre ? "true" : "false");
      }
      vide.hidden = vus > 0;
      vide.textContent = annonces.length === 0 ? "Personne ne propose de Pok\xE9mon pour l'instant." : filtre === "mien" ? "Tu n'as aucune annonce en cours." : "Rien de ce c\xF4t\xE9 pour l'instant.";
    }
    cible2.append(tete, place, ul, vide);
    if (d.brouillon !== null) cible2.append(recapitulatif(d, d.brouillon));
    montrer();
    return true;
  }
  function messagesDuMarche(doc) {
    return [
      ...doc.querySelectorAll(CORPS)
    ].flatMap((corps) => {
      const id = /^p(\d+)$/.exec(corps.closest(".post")?.id ?? "");
      if (id === null) return [];
      const marqueurs = [
        ...corps.querySelectorAll(".wm-marqueur")
      ].filter((m) => m.closest("blockquote") === null && (m.textContent ?? "").includes("[[WM-MARCHE:"));
      const texte7 = marqueurs.map((m) => m.textContent ?? "").join("");
      return lireLesGestes(texte7).flatMap((geste, i) => geste === "illisible" ? [] : [
        {
          corps,
          id: Number(id[1]),
          rang: i + 1,
          geste,
          marqueur: marqueurs[i] ?? null
        }
      ]);
    });
  }
  var seul = (t) => t.replace(/\s+/g, " ").trim();
  function cacherLaPhrase(doc, marqueur, phrase) {
    const vide = (n) => n !== null && (n.nodeName === "BR" || n.nodeType === 3 && seul(n.textContent ?? "") === "");
    const cacher = (n) => {
      const cache2 = el3(doc, "span", "wm-troc__cache");
      n.replaceWith(cache2);
      cache2.append(n);
    };
    const sauts = (depart, sens) => {
      let n = depart[sens];
      while (vide(n)) {
        const suivant = n[sens];
        cacher(n);
        n = suivant;
      }
      return n;
    };
    sauts(marqueur, "nextSibling");
    const texte7 = sauts(marqueur, "previousSibling");
    if (texte7 === null || texte7.nodeType !== 3) return;
    const lu3 = seul(texte7.textContent ?? "");
    if (!lu3.endsWith(seul(phrase))) return;
    const reste = lu3.slice(0, lu3.length - seul(phrase).length).trim();
    if (reste !== "" && !reste.startsWith("@")) return;
    const avant = texte7.previousSibling;
    const cache = el3(doc, "span", "wm-troc__cache", texte7.textContent ?? "");
    texte7.replaceWith(cache);
    if (avant !== null && avant.nodeType === 1 && (avant.textContent ?? "").startsWith("@")) {
      const lien3 = el3(doc, "span", "wm-troc__cache");
      avant.replaceWith(lien3);
      lien3.append(avant);
      sauts(lien3, "previousSibling");
    } else sauts(cache, "previousSibling");
  }
  function rangeePour(doc, corps, marqueur) {
    if (marqueur === null) {
      const bout = el3(doc, "div", "wm-trocs");
      corps.append(bout);
      return bout;
    }
    let n = marqueur.previousSibling;
    while (n !== null) {
      const classe = n.nodeType === 1 ? n.classList : null;
      if (classe?.contains("wm-trocs")) return n;
      const invisible = classe?.contains("wm-troc__cache") || classe?.contains("wm-marqueur") || n.nodeType === 3 && seul(n.textContent ?? "") === "";
      if (!invisible) break;
      n = n.previousSibling;
    }
    const rangee = el3(doc, "div", "wm-trocs");
    marqueur.after(rangee);
    return rangee;
  }
  function dessinerLesTrocs(d) {
    const { doc } = d;
    const nom = (c) => c.surnom ?? d.especes.get(c.especeId) ?? "Pok\xE9mon";
    const pokemon = (c, titre2) => ({
      titre: titre2,
      rond: sprite3(d, c.especeId),
      nom: nom(c),
      sous: faitsDe({
        ...c,
        espece: d.especes.get(c.especeId) ?? "Pok\xE9mon",
        types: [],
        chromatique: false
      })
    });
    const rond = (glyphe, classe = "creux") => {
      const r = el3(doc, "span", `wm-marche__cadre wm-marche__cadre--${classe}`, glyphe);
      r.setAttribute("aria-hidden", "true");
      return r;
    };
    const argent = (prix, sous) => ({
      rond: rond("\u20BD", "argent"),
      nom: pokedollars(prix),
      sous
    });
    const voulu = (v) => {
      if (v.quoi === "espece") {
        return {
          rond: sprite3(d, v.especeId, true),
          nom: d.especes.get(v.especeId) ?? "Pok\xE9mon",
          sous: v.niveau > 1 ? `\xE0 partir du niveau ${v.niveau}` : "peu importe le niveau"
        };
      }
      if (v.quoi === "tout") {
        return {
          rond: rond("?"),
          nom: "Ouvert \xE0 tout",
          sous: "fais-lui une proposition"
        };
      }
      const r = rond("?");
      r.style.color = `var(--wm-type-${v.type}-texte)`;
      r.style.background = `var(--wm-type-${v.type}-fond)`;
      return {
        rond: r,
        nom: `Un type ${nomDuType(v.type)}`,
        sous: "n'importe lequel"
      };
    };
    const poserLeCote = (c) => {
      const bloc2 = el3(doc, "div", "wm-troc__cote");
      const dit = el3(doc, "div", "wm-troc__dit");
      if (c.titre !== void 0) dit.append(el3(doc, "p", "wm-marche__faits", c.titre));
      dit.append(el3(doc, "p", "wm-marche__nom", c.nom));
      if (c.sous !== void 0 && c.sous !== "") {
        dit.append(el3(doc, "p", "wm-marche__faits", c.sous));
      }
      bloc2.append(c.rond, dit);
      return bloc2;
    };
    let posees = 0;
    const lus = messagesDuMarche(doc);
    const faits = new Set(lus.map((l) => l.corps).filter((c) => c.querySelector(".wm-troc") !== null));
    for (const { corps, id, rang, geste: g2, marqueur } of lus) {
      if (faits.has(corps)) continue;
      const auteur = lecteurDePseudos(doc)(id) ?? "";
      let sorte = "echange";
      let titre2;
      let cotes;
      switch (g2.quoi) {
        case "annonce":
          sorte = g2.sorte;
          titre2 = {
            echange: "\xC0 \xE9changer",
            vente: "\xC0 vendre",
            don: "\xC0 donner"
          }[g2.sorte];
          cotes = [
            pokemon(g2.carte),
            g2.sorte === "vente" ? argent(g2.prix, "au premier qui l'ach\xE8te") : g2.sorte === "don" ? {
              rond: rond("\u2661", "don"),
              nom: "Offert",
              sous: "au premier qui le demande"
            } : voulu(g2.voeu)
          ];
          break;
        case "propose":
          titre2 = `Proposition \xE0 ${g2.pseudo}`;
          cotes = [
            pokemon(g2.carte, "Je donne"),
            pokemon(g2.contre, "Je voudrais")
          ];
          break;
        case "prend":
          sorte = g2.prix > 0 ? "vente" : "don";
          titre2 = g2.prix > 0 ? `Achat \xE0 ${g2.pseudo}` : `Demande \xE0 ${g2.pseudo}`;
          cotes = [
            pokemon(g2.carte),
            g2.prix > 0 ? argent(g2.prix) : {
              rond: rond("\u2661", "don"),
              nom: "Offert"
            }
          ];
          break;
        case "repond":
          titre2 = g2.reponse === "accepte" ? `J'accepte l'\xE9change de ${g2.pseudo}` : `Je refuse l'\xE9change de ${g2.pseudo}`;
          cotes = [
            pokemon(g2.carte, g2.reponse === "accepte" ? "Je re\xE7ois" : "Non merci"),
            pokemon(g2.contre, g2.reponse === "accepte" ? "Je donne" : "Je garde")
          ];
          break;
        case "retire":
          titre2 = "Je retire mon annonce";
          cotes = [
            pokemon(g2.carte)
          ];
      }
      const carte2 = el3(doc, "div", `wm-troc wm-troc--${sorte}`);
      const tete = el3(doc, "div", "wm-troc__tete");
      tete.append(el3(doc, "p", "wm-troc__titre", titre2));
      const face = el3(doc, "div", "wm-troc__face");
      face.append(poserLeCote(cotes[0]));
      if (cotes.length > 1) {
        face.append(signe(doc, sorte, sorte === "don" ? "\u2192" : "\u21C4"), poserLeCote(cotes[1]));
      }
      carte2.append(tete, face);
      if (g2.quoi === "annonce" && g2.mot !== "") {
        carte2.append(el3(doc, "p", "wm-marche__citation", g2.mot));
      }
      const vu = d.etat.messages.get(clefDuGeste(id, rang)) ?? null;
      const etat = etatDit(g2, vu?.etat ?? null);
      if (g2.quoi === "propose" && vu?.etat === "attend" && vu.reponseDe !== null && vu.reponseDe === d.moi && d.brouillon !== null) {
        const pied = el3(doc, "div", "wm-marche__pied");
        const dit = el3(doc, "p", "wm-marche__avis", "C'est \xE0 toi de r\xE9pondre.");
        dit.setAttribute("role", "status");
        const repondre = (reponse) => () => {
          const { dit: mot5 } = ajouterALaReponse(d, {
            quoi: "repond",
            reponse,
            propositionId: id,
            propositionRang: rang,
            carte: g2.carte,
            contre: g2.contre,
            pseudo: auteur
          });
          dit.textContent = mot5;
        };
        pied.append(dit, bouton2(doc, "Accepter", repondre("accepte")), bouton2(doc, "Refuser", repondre("refuse"), "creux"));
        carte2.append(pied);
      } else if (etat.length > 0 && etat.length <= 20) {
        tete.append(el3(doc, "p", "wm-troc__etat", etat.replace(/\.$/, "")));
      } else if (etat !== "") {
        const pied = el3(doc, "div", "wm-marche__pied");
        pied.append(el3(doc, "p", "wm-marche__avis", etat));
        carte2.append(pied);
      }
      if (marqueur !== null) cacherLaPhrase(doc, marqueur, phraseDuGeste(g2, nommer(d)));
      rangeePour(doc, corps, marqueur).append(carte2);
      if (vu !== null && vu.etat !== INCONNU) {
        corps.closest(".post")?.querySelector(".wm-attente")?.remove();
      }
      posees += 1;
    }
    return posees;
  }

  // src/domaine/demandes-de-rp.ts
  var TYPES_DE_RP = [
    "capture",
    "combat",
    "normal"
  ];
  var IDEE_MAX = 3e3;
  var TITRE_MAX = 160;
  var AVATAR_MAX = 500;
  function encoder2(texte7) {
    return encodeURIComponent(texte7).replace(/[!'()*.~_-]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  }
  function avatarSur(brut) {
    const a = (brut ?? "").trim();
    if (a === "" || a.length > AVATAR_MAX) return null;
    if (/^https:\/\/[^\s"'<>]+$/i.test(a)) return a;
    if (/^\/[^/\s"'<>][^\s"'<>]*$/.test(a)) return a;
    return null;
  }
  function ecrireLaDemande(d) {
    const avatar = encoder2(avatarSur(d.avatar) ?? "");
    const champs = d.quoi === "partenaire" ? [
      d.type,
      d.contexte ? 1 : 0,
      encoder2(d.contexte ? d.idee.trim().slice(0, IDEE_MAX) : ""),
      avatar
    ] : [
      d.type,
      d.sujetId,
      encoder2(d.titre.trim().slice(0, TITRE_MAX)),
      encoder2(d.lieu.trim().slice(0, TITRE_MAX)),
      avatar
    ];
    return `[[WM-PARTENAIRE:${[
      d.quoi,
      ...champs
    ].join(",")}]]`;
  }

  // src/navigateur/demandes-de-rp.ts
  var NOM_DU_TYPE = {
    capture: "Capture",
    combat: "Combat",
    normal: "Normal"
  };
  function lireLeTableau(brut) {
    if (!Array.isArray(brut)) return null;
    return brut.flatMap((l) => {
      const o = l ?? {};
      const type = o.type;
      if (typeof o.messageId !== "number" || !TYPES_DE_RP.includes(type) || o.quoi !== "partenaire" && o.quoi !== "libre" || typeof o.forumUserId !== "number" || typeof o.deposeLe !== "string") {
        return [];
      }
      const texte7 = (v) => typeof v === "string" ? v : "";
      return [
        {
          messageId: o.messageId,
          quoi: o.quoi,
          type,
          contexte: o.contexte === true,
          idee: texte7(o.idee),
          pseudo: texte7(o.pseudo),
          forumUserId: o.forumUserId,
          avatar: avatarSur(texte7(o.avatar)),
          deposeLe: o.deposeLe,
          trouve: o.trouve === true,
          rpSujetId: typeof o.rpSujetId === "number" ? o.rpSujetId : null,
          rpTitre: texte7(o.rpTitre),
          rpLieu: texte7(o.rpLieu)
        }
      ];
    });
  }
  function depuisQuand(deposeLe, maintenant) {
    const t = Date.parse(deposeLe);
    if (Number.isNaN(t)) return "";
    const minutes = Math.max(0, Math.floor((maintenant - t) / 6e4));
    if (minutes < 1) return "\xE0 l'instant";
    if (minutes < 60) return `il y a ${minutes} minute${minutes > 1 ? "s" : ""}`;
    const heures = Math.floor(minutes / 60);
    if (heures < 24) return `il y a ${heures} heure${heures > 1 ? "s" : ""}`;
    const jours = Math.floor(heures / 24);
    return `il y a ${jours} jour${jours > 1 ? "s" : ""}`;
  }
  function filtrer(cartes, f) {
    return f === "tout" ? cartes : cartes.filter((c) => c.type === f);
  }
  function compter2(cartes) {
    const n = {
      tout: cartes.length,
      capture: 0,
      combat: 0,
      normal: 0
    };
    for (const c of cartes) n[c.type] += 1;
    return n;
  }
  function parPartie(cartes) {
    return {
      partenaires: cartes.filter((c) => c.quoi === "partenaire"),
      libres: cartes.filter((c) => c.quoi === "libre")
    };
  }
  function gestesPossibles(c, moi) {
    if (moi === null || moi !== c.forumUserId || c.trouve) return [];
    return c.quoi === "partenaire" ? [
      "trouve",
      "retire"
    ] : [
      "retire"
    ];
  }
  function sujetColle(texte7) {
    const t = texte7.trim();
    const m = /(?:^|\/)t(\d{1,9})(?:[-#?p/]|$)/.exec(t) ?? /^(\d{1,9})$/.exec(t);
    if (m === null) return null;
    const n = Number(m[1]);
    return n > 0 ? n : null;
  }
  function messageDeLaDemande(d, adresseDuSujet2 = "") {
    const phrase = d.quoi === "partenaire" ? `Je cherche un partenaire pour un RP ${NOM_DU_TYPE[d.type].toLowerCase()}.

` + (d.contexte && d.idee.trim() !== "" ? `Mon id\xE9e de contexte :
${d.idee.trim()}` : "Pas d'id\xE9e de contexte : on l'invente ensemble.") : `Je propose un RP libre (${NOM_DU_TYPE[d.type].toLowerCase()}), \xE0 rejoindre : [url=${adresseDuSujet2 || `/t${d.sujetId}-`}]${d.titre || `t${d.sujetId}`}[/url]` + (d.lieu ? ` \u2014 ${d.lieu}` : "") + ".";
    return `${phrase}

${ecrireLaDemande(d)}`;
  }

  // src/navigateur/tableau-des-rp.ts
  function adresseDuSujet(sujetId, messageId) {
    const base = `/t${sujetId}-`;
    return messageId === null || messageId === void 0 ? base : `${base}#${messageId}`;
  }

  // src/adaptateurs/navigateur/module-demandes-de-rp.ts
  var TABLEAU2 = "[data-wm-demandes-rp]";
  var FORMULAIRE = "wm-demandes-rp-formulaire";
  function el4(doc, tag, classe, texte7) {
    const e = doc.createElement(tag);
    e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function initiales(pseudo) {
    return pseudo.split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]).join("").toUpperCase() || "?";
  }
  function teinte(pseudo) {
    let h = 0;
    for (const c of pseudo) h = (h * 31 + c.charCodeAt(0)) % 997;
    return h % 4;
  }
  function carte(d, c, apres) {
    const { doc } = d;
    const li = el4(doc, "li", "wm-demandes-rp__carte");
    li.dataset.wmDemande = String(c.messageId);
    if (c.trouve) li.classList.add("wm-demandes-rp__carte--trouvee");
    if (d.moi !== null && d.moi === c.forumUserId) {
      li.classList.add("wm-demandes-rp__carte--mienne");
    }
    const qui = el4(doc, "div", "wm-demandes-rp__qui");
    if (c.avatar !== null) {
      const img = el4(doc, "img", "wm-demandes-rp__avatar");
      img.src = c.avatar;
      img.alt = "";
      img.loading = "lazy";
      qui.append(img);
    } else {
      qui.append(el4(doc, "span", `wm-demandes-rp__avatar wm-demandes-rp__avatar--initiales wm-demandes-rp__avatar--${teinte(c.pseudo)}`, initiales(c.pseudo)));
    }
    const mots = el4(doc, "div", "wm-demandes-rp__qui-mots");
    const nom = el4(doc, "a", "wm-demandes-rp__nom", c.pseudo);
    nom.href = `/u${c.forumUserId}`;
    mots.append(nom, el4(doc, "span", "wm-demandes-rp__depuis", depuisQuand(c.deposeLe, d.maintenant)));
    qui.append(mots, el4(doc, "span", `wm-demandes-rp__type wm-demandes-rp__type--${c.type}`, NOM_DU_TYPE[c.type]));
    li.append(qui);
    if (c.quoi === "partenaire") {
      if (c.contexte && c.idee !== "") {
        li.append(el4(doc, "p", "wm-demandes-rp__mot", "Son id\xE9e de contexte"));
        const idee = el4(doc, "p", "wm-demandes-rp__idee", c.idee);
        li.append(idee);
        if (c.idee.length > 260) {
          idee.classList.add("wm-demandes-rp__idee--repliee");
          const plus = el4(doc, "button", "wm-demandes-rp__plus", "Lire la suite");
          plus.type = "button";
          plus.addEventListener("click", () => {
            const repliee = idee.classList.toggle("wm-demandes-rp__idee--repliee");
            plus.textContent = repliee ? "Lire la suite" : "Replier";
          });
          li.append(plus);
        }
      } else {
        li.append(el4(doc, "p", "wm-demandes-rp__sans", "Pas d'id\xE9e de contexte : \xE0 inventer ensemble."));
      }
    } else if (c.rpSujetId !== null) {
      const rp = el4(doc, "a", "wm-demandes-rp__rp");
      rp.href = adresseDuSujet(c.rpSujetId);
      rp.append(el4(doc, "b", "wm-demandes-rp__rp-titre", c.rpTitre || `Sujet t${c.rpSujetId}`));
      if (c.rpLieu !== "") rp.append(el4(doc, "span", "wm-demandes-rp__rp-lieu", c.rpLieu));
      li.append(rp);
    }
    const pied = el4(doc, "div", "wm-demandes-rp__pied");
    const dit = el4(doc, "p", "wm-demandes-rp__dit");
    dit.setAttribute("aria-live", "polite");
    const gestes = gestesPossibles(c, d.moi);
    if (c.trouve) {
      pied.append(el4(doc, "span", "wm-demandes-rp__trouve", "\u2713 A trouv\xE9 un partenaire"));
    } else if (gestes.length > 0) {
      for (const g2 of gestes) {
        const b = el4(doc, "button", "wm-demandes-rp__bouton", g2 === "trouve" ? "J'ai trouv\xE9" : "Retirer");
        b.type = "button";
        b.dataset.wmGeste = g2;
        b.addEventListener("click", () => {
          for (const x of pied.querySelectorAll("button")) {
            x.disabled = true;
          }
          void d.geste(c.messageId, g2).then((fait) => {
            if (!fait) {
              dit.textContent = "\xC7a n'a pas march\xE9. V\xE9rifie que ton carnet est connect\xE9, et r\xE9essaie.";
              for (const x of pied.querySelectorAll("button")) {
                x.disabled = false;
              }
              return;
            }
            apres(c.messageId, g2);
          });
        });
        pied.append(b);
      }
    } else if (c.quoi === "partenaire") {
      const r = el4(doc, "a", "wm-demandes-rp__lien", "Lui r\xE9pondre \u2192");
      r.href = `/post?p=${c.messageId}&mode=quote`;
      pied.append(r);
    } else if (c.rpSujetId !== null) {
      const r = el4(doc, "a", "wm-demandes-rp__lien", "Rejoindre ce RP \u2192");
      r.href = adresseDuSujet(c.rpSujetId);
      pied.append(r);
    }
    li.append(pied, dit);
    return li;
  }
  function poserLeTableauDesDemandes(d) {
    const ou = d.doc.querySelector(TABLEAU2);
    if (ou === null) return false;
    ou.replaceChildren();
    if (d.cartes === null) {
      ou.append(el4(d.doc, "p", "wm-demandes-rp__vide", "Le tableau ne se charge pas pour le moment. Recharge la page dans un instant."));
      return true;
    }
    const cartes = [
      ...d.cartes
    ];
    let filtre = "tout";
    const barre = el4(d.doc, "div", "wm-demandes-rp__barre");
    const filtres = el4(d.doc, "div", "wm-demandes-rp__filtres");
    filtres.setAttribute("role", "group");
    filtres.setAttribute("aria-label", "Filtrer par type de RP");
    barre.append(filtres);
    if (d.formulaire) {
      const deposer = el4(d.doc, "a", "wm-demandes-rp__deposer", "\uFF0B D\xE9poser ma demande");
      deposer.href = `#${FORMULAIRE}`;
      barre.append(deposer);
    }
    const corps = el4(d.doc, "div", "wm-demandes-rp__corps");
    ou.append(barre, corps);
    const peindre = () => {
      const n = compter2(cartes);
      filtres.replaceChildren();
      for (const f of [
        "tout",
        ...TYPES_DE_RP
      ]) {
        const b = el4(d.doc, "button", "wm-demandes-rp__filtre");
        b.type = "button";
        b.dataset.wmFiltre = f;
        b.setAttribute("aria-pressed", String(f === filtre));
        b.append(f === "tout" ? "Tout" : NOM_DU_TYPE[f], el4(d.doc, "span", "wm-demandes-rp__compte", String(n[f])));
        b.addEventListener("click", () => {
          filtre = f;
          peindre();
        });
        filtres.append(b);
      }
      corps.replaceChildren();
      const { partenaires, libres } = parPartie(filtrer(cartes, filtre));
      for (const [titre2, liste3, mot5, vide] of [
        [
          "Cherchent un partenaire",
          partenaires,
          "demande",
          "Personne ne cherche de partenaire pour l'instant."
        ],
        [
          "RP libres \xE0 rejoindre",
          libres,
          "sujet",
          "Aucun RP libre \xE0 rejoindre pour l'instant."
        ]
      ]) {
        const partie = el4(d.doc, "section", "wm-demandes-rp__partie");
        const h = el4(d.doc, "h3", "wm-demandes-rp__titre", titre2);
        h.append(el4(d.doc, "span", "wm-demandes-rp__combien", `${liste3.length} ${mot5}${liste3.length > 1 ? "s" : ""}`));
        partie.append(h);
        if (liste3.length === 0) partie.append(el4(d.doc, "p", "wm-demandes-rp__vide", vide));
        else {
          const ul = el4(d.doc, "ul", "wm-demandes-rp__grille");
          for (const c of liste3) ul.append(carte(d, c, apres));
          partie.append(ul);
        }
        corps.append(partie);
      }
    };
    const apres = (messageId, geste) => {
      const i = cartes.findIndex((c) => c.messageId === messageId);
      if (i < 0) return;
      if (geste === "retire") cartes.splice(i, 1);
      else cartes[i] = {
        ...cartes[i],
        trouve: true
      };
      peindre();
    };
    peindre();
    return true;
  }
  function choix2(doc, nom, options, defaut) {
    const bloc2 = el4(doc, "div", "wm-demandes-rp__choix");
    bloc2.setAttribute("role", "radiogroup");
    const ecouteurs = [];
    for (const [valeur, texte7] of options) {
      const label = el4(doc, "label", "wm-demandes-rp__option");
      const input = el4(doc, "input", "wm-demandes-rp__radio");
      input.type = "radio";
      input.name = nom;
      input.value = valeur;
      input.checked = valeur === defaut;
      input.addEventListener("change", () => ecouteurs.forEach((f) => f()));
      label.append(input, el4(doc, "span", "wm-demandes-rp__option-mot", texte7));
      bloc2.append(label);
    }
    return {
      bloc: bloc2,
      valeur: () => bloc2.querySelector(`input[name="${nom}"]:checked`)?.value ?? defaut,
      surChange: (f) => ecouteurs.push(f)
    };
  }
  function champ(doc, titre2, dedans, aide) {
    const c = el4(doc, "div", "wm-demandes-rp__champ");
    c.append(el4(doc, "p", "wm-demandes-rp__etiquette", titre2), dedans);
    if (aide !== void 0) c.append(el4(doc, "p", "wm-demandes-rp__aide", aide));
    return c;
  }
  function poserLeFormulaireDeDemande(d) {
    const { doc } = d;
    if (doc.getElementById(FORMULAIRE) !== null) return false;
    const editeur = doc.querySelector("#text_editor_textarea");
    const form = editeur?.closest("form") ?? null;
    if (form === null) return false;
    const bloc2 = el4(doc, "div", "wm-demandes-rp__formulaire");
    bloc2.id = FORMULAIRE;
    const onglets = el4(doc, "div", "wm-demandes-rp__onglets");
    onglets.setAttribute("role", "tablist");
    const ongletP = el4(doc, "button", "wm-demandes-rp__onglet", "Je cherche un partenaire");
    const ongletL = el4(doc, "button", "wm-demandes-rp__onglet", "Je propose un RP libre");
    for (const o of [
      ongletP,
      ongletL
    ]) {
      o.type = "button";
      o.setAttribute("role", "tab");
    }
    onglets.append(ongletP, ongletL);
    const types = TYPES_DE_RP.map((t) => [
      t,
      NOM_DU_TYPE[t]
    ]);
    const panP = el4(doc, "div", "wm-demandes-rp__panneau");
    const typeP = choix2(doc, "wm-rp-type", types, "capture");
    const ctx = choix2(doc, "wm-rp-contexte", [
      [
        "oui",
        "Oui"
      ],
      [
        "non",
        "Non, on l'invente ensemble"
      ]
    ], "non");
    const idee = el4(doc, "textarea", "wm-demandes-rp__zone");
    idee.maxLength = IDEE_MAX;
    idee.rows = 6;
    idee.placeholder = "Raconte ton id\xE9e : le lieu, ce qui se passe, ce que ton personnage cherche\u2026";
    const champIdee = champ(doc, "Ton id\xE9e", idee, "Aussi long que tu veux. Le tableau en montre le d\xE9but, et le reste se d\xE9plie.");
    const montrerIdee = () => champIdee.hidden = ctx.valeur() !== "oui";
    ctx.surChange(montrerIdee);
    montrerIdee();
    panP.append(champ(doc, "Quel RP ?", typeP.bloc), champ(doc, "As-tu une id\xE9e de contexte ?", ctx.bloc), champIdee);
    const panL = el4(doc, "div", "wm-demandes-rp__panneau");
    const adresse2 = el4(doc, "input", "wm-demandes-rp__ligne");
    adresse2.type = "url";
    adresse2.placeholder = "https://mysteryinrhode.forumactif.com/t1050-\u2026";
    const typeL = choix2(doc, "wm-rp-type-libre", types, "normal");
    panL.append(champ(doc, "L'adresse de ton sujet", adresse2, "Il quitte le tableau d\xE8s que quelqu'un y r\xE9pond, ou quand il est cl\xF4tur\xE9."), champ(doc, "Quel RP ?", typeL.bloc));
    const pied = el4(doc, "div", "wm-demandes-rp__ligne-pied");
    const dit = el4(doc, "p", "wm-demandes-rp__aide", "Ta demande s'\xE9crit dans le message. Tu relis, tu envoies, et elle arrive au tableau au prochain passage.");
    dit.setAttribute("aria-live", "polite");
    const ecrire = el4(doc, "button", "wm-demandes-rp__ecrire", "\xC9crire ma demande");
    ecrire.type = "button";
    pied.append(dit, ecrire);
    let libre = false;
    const montrer = () => {
      panP.hidden = libre;
      panL.hidden = !libre;
      ongletP.setAttribute("aria-selected", String(!libre));
      ongletL.setAttribute("aria-selected", String(libre));
      ecrire.textContent = libre ? "\xC9crire ma proposition" : "\xC9crire ma demande";
    };
    ongletP.addEventListener("click", () => {
      libre = false;
      montrer();
    });
    ongletL.addEventListener("click", () => {
      libre = true;
      montrer();
    });
    montrer();
    const ajouter2 = (texte7) => {
      const avant = d.brouillon.lire().trim();
      d.brouillon.ecrire(avant === "" ? texte7 : `${avant}

${texte7}`);
    };
    ecrire.addEventListener("click", () => {
      if (!libre) {
        const avecIdee = ctx.valeur() === "oui";
        if (avecIdee && idee.value.trim() === "") {
          dit.textContent = "\xC9cris ton id\xE9e, ou choisis \xAB Non, on l'invente ensemble \xBB.";
          idee.focus();
          return;
        }
        ajouter2(messageDeLaDemande({
          quoi: "partenaire",
          type: typeP.valeur(),
          contexte: avecIdee,
          idee: avecIdee ? idee.value : "",
          avatar: d.avatar
        }));
        dit.textContent = "Ta demande est dans le message. Relis-la, et envoie.";
        return;
      }
      const sujetId = sujetColle(adresse2.value);
      if (sujetId === null) {
        dit.textContent = "Colle l'adresse de ton sujet, celle qui commence par /t et un num\xE9ro.";
        adresse2.focus();
        return;
      }
      ecrire.disabled = true;
      dit.textContent = "Je lis ton sujet\u2026";
      void d.lireLeSujet(sujetId).then((lu3) => {
        ecrire.disabled = false;
        if (lu3 === null) {
          dit.textContent = "Ce sujet ne s'ouvre pas. V\xE9rifie l'adresse.";
          return;
        }
        ajouter2(messageDeLaDemande({
          quoi: "libre",
          type: typeL.valeur(),
          sujetId,
          titre: lu3.titre,
          lieu: lu3.lieu,
          avatar: d.avatar
        }, lu3.adresse));
        dit.textContent = "Ta proposition est dans le message. Relis-la, et envoie.";
      });
    });
    bloc2.append(onglets, panP, panL, pied);
    form.before(bloc2);
    return true;
  }

  // src/domaine/oeuf.ts
  var DELAI_ENTRE_DEUX_ECLOSIONS = 7 * 24 * 60 * 60 * 1e3;

  // src/domaine/miracle.ts
  var PALIERS = [
    1,
    2,
    3
  ];
  var MARQUEUR = /\[\[WM-MIRACLE:([^\]]*)\]\]/;
  var UUID2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var SURNOM_MAX = 40;
  function encoder3(texte7) {
    return encodeURIComponent(texte7).replace(/[!'()*.~_-]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  }
  function decoder2(brut) {
    try {
      return decodeURIComponent(brut).trim();
    } catch {
      return "";
    }
  }
  function entier4(brut, min, max) {
    if (brut === void 0 || !/^\d{1,6}$/.test(brut)) return null;
    const n = Number(brut);
    return n >= min && n <= max ? n : null;
  }
  function ecrireLaDemande2(d) {
    const c = d.carte;
    const surnom = encoder3((c.surnom ?? "").slice(0, SURNOM_MAX));
    return `[[WM-MIRACLE:${d.pokemonId},${c.especeId},${c.niveau},${c.sexe},${surnom}]]`;
  }
  function lireLaDemande(texte7) {
    const m = MARQUEUR.exec(texte7);
    if (m === null) return null;
    const [pokemonId, espece, niveau, sexe, surnom] = m[1].split(",");
    const especeId = entier4(espece, 1, 99999);
    const niv = entier4(niveau, 1, 100);
    if (!UUID2.test(pokemonId) || especeId === null || niv === null) return "illisible";
    const lu3 = decoder2(surnom ?? "");
    return {
      pokemonId: pokemonId.toLowerCase(),
      carte: {
        especeId,
        niveau: niv,
        sexe: sexe === "m" || sexe === "f" ? sexe : "inconnu",
        surnom: lu3 === "" ? null : lu3
      }
    };
  }

  // src/navigateur/miracle.ts
  function lireMonMiracle(brut) {
    const mien = lireMonMarche(brut);
    if (mien === null) return null;
    const prochain = brut.prochain;
    return {
      pokemon: mien.pokemon,
      prochain: typeof prochain === "string" && prochain !== "" ? prochain : null
    };
  }
  function jourDit(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "dans quinze jours";
    return "le " + d.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      timeZone: "Europe/Paris"
    });
  }
  function pourquoiPas2(code) {
    switch (code) {
      case "DERNIER":
        return "ton dernier Pok\xE9mon";
      case "OBSCUR":
        return "Obscur";
      case "EN_PENSION":
        return "en pension";
      case "EN_COMBAT":
        return "au combat";
      case "AU_MARCHE":
        return "annonc\xE9 au march\xE9";
      default:
        return "indisponible";
    }
  }
  function erreurPour2(p) {
    const nom = nomDe(p);
    switch (p.empeche) {
      case "DERNIER":
        return `${nom} est ton dernier Pok\xE9mon : tu ne peux pas t'en s\xE9parer.`;
      case "OBSCUR":
        return `${nom} est un Pok\xE9mon Obscur : il ne s'\xE9change pas.`;
      case "EN_PENSION":
        return `${nom} est en pension : reprends-le d'abord.`;
      case "EN_COMBAT":
        return `${nom} est en plein combat : attends la fin.`;
      case "AU_MARCHE":
        return `${nom} est annonc\xE9 au march\xE9 : retire son annonce d'abord.`;
      default:
        return `${nom} n'est pas disponible pour l'instant.`;
    }
  }
  function phraseDeLaDemande(nom) {
    return `J'envoie ${nom} \xE0 l'\xE9change miracle.`;
  }
  var MARQUEUR2 = /\[\[WM-MIRACLE:[^\]]*\]\]/g;
  function avecLaDemande(texte7, pokemonId, carte2, nom) {
    const sans = sansLaDemande(texte7);
    const demande = `${phraseDeLaDemande(nom)}
${ecrireLaDemande2({
      pokemonId,
      carte: carte2
    })}`;
    return sans === "" ? demande : `${sans}

${demande}`;
  }
  function sansLaDemande(texte7) {
    return texte7.replace(/J'envoie [^\n]* à l'échange miracle\.\n?(?=\[\[WM-MIRACLE:)/g, "").replace(MARQUEUR2, "").trim();
  }
  function pokemonDeLaReponse(texte7) {
    const d = lireLaDemande(texte7);
    return d === null || d === "illisible" ? null : d.pokemonId;
  }

  // src/adaptateurs/navigateur/module-miracle.ts
  var GUICHET = "[data-wm-miracle]";
  var CORPS2 = ".postbody .content";
  function el5(doc, nom, classe = "", texte7) {
    const e = doc.createElement(nom);
    if (classe !== "") e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function sprite4(d, especeId) {
    const cadre3 = el5(d.doc, "span", "wm-marche__cadre");
    const adresse2 = d.spriteDe(especeId);
    if (adresse2 !== null) {
      const img = el5(d.doc, "img", "wm-marche__sprite");
      img.src = adresse2;
      img.alt = "";
      img.loading = "lazy";
      cadre3.append(img);
    }
    return cadre3;
  }
  function amenerALaReponse2(doc) {
    const cible2 = doc.querySelector("#quick_reply") ?? doc.querySelector("#text_editor_textarea");
    cible2?.scrollIntoView?.({
      block: "center"
    });
    doc.querySelector("#text_editor_textarea")?.focus?.();
  }
  function mot2(doc, texte7) {
    return el5(doc, "p", "wm-marche__mot", texte7);
  }
  function choisir2(d, mien, b) {
    const { doc } = d;
    const dit = el5(doc, "p", "wm-marche__avis", "");
    dit.setAttribute("role", "status");
    const aller = el5(doc, "button", "wm-marche__bouton wm-marche__bouton--plein", "Aller \xE0 ma r\xE9ponse");
    aller.type = "button";
    aller.hidden = true;
    aller.addEventListener("click", () => amenerALaReponse2(doc));
    const choix4 = choixDePokemon({
      doc,
      spriteDe: d.spriteDe,
      dit: (p) => p.empeche === null ? `niv. ${p.niveau} \xB7 ${p.rang}` : pourquoiPas2(p.empeche),
      surClic: (p) => {
        if (p.empeche !== null) {
          dit.textContent = erreurPour2(p);
          aller.hidden = true;
          return;
        }
        b.ecrire(avecLaDemande(b.lire(), p.id, carteDe(p), nomDe(p)));
        dit.textContent = `${nomDe(p)} partira quand tu enverras ta r\xE9ponse.`;
        aller.hidden = false;
        montrer();
      }
    }, mien.pokemon);
    function montrer() {
      choix4.marquer(pokemonDeLaReponse(b.lire()));
    }
    b.surChangement(montrer);
    montrer();
    const pied = el5(doc, "div", "wm-marche__pied");
    pied.append(dit, aller);
    choix4.bloc.append(pied);
    return choix4.bloc;
  }
  var carteDe = (p) => ({
    especeId: p.especeId,
    niveau: p.niveau,
    sexe: p.sexe,
    surnom: p.surnom
  });
  function poserLeGuichetDuMiracle(d) {
    const { doc } = d;
    const cible2 = doc.querySelector(GUICHET);
    if (cible2 === null) return false;
    cible2.replaceChildren();
    cible2.classList.add("wm-marche", "wm-miracle");
    const titre2 = el5(doc, "p", "wm-miracle__titre", "Choisis le Pok\xE9mon \xE0 envoyer");
    cible2.append(titre2);
    if (d.brouillon === null || d.moi === null) {
      cible2.append(mot2(doc, "Connecte-toi pour envoyer un de tes Pok\xE9mon \xE0 l'\xE9change miracle."));
      return true;
    }
    if (d.mien === null) {
      cible2.append(mot2(doc, "Connecte ton carnet de bord sur ce navigateur pour voir tes Pok\xE9mon ici."));
      return true;
    }
    if (d.mien.prochain !== null) {
      const quand = el5(doc, "p", "wm-miracle__attente", `Ton prochain \xE9change miracle sera possible ${jourDit(d.mien.prochain)}.`);
      quand.setAttribute("role", "status");
      cible2.append(quand);
      return true;
    }
    if (d.mien.pokemon.length === 0) {
      cible2.append(mot2(doc, "Tu n'as aucun Pok\xE9mon \xE0 envoyer pour l'instant."));
      return true;
    }
    cible2.append(choisir2(d, d.mien, d.brouillon));
    return true;
  }
  function demandesDeLaPage(doc) {
    return [
      ...doc.querySelectorAll(CORPS2)
    ].flatMap((corps) => {
      const marqueur = [
        ...corps.querySelectorAll(".wm-marqueur")
      ].find((m) => m.closest("blockquote") === null && (m.textContent ?? "").includes("[[WM-MIRACLE:"));
      if (marqueur === void 0) return [];
      const demande = lireLaDemande(marqueur.textContent ?? "");
      return demande === null || demande === "illisible" ? [] : [
        {
          corps,
          demande,
          marqueur
        }
      ];
    });
  }
  var seul2 = (t) => t.replace(/\s+/g, " ").trim();
  function cacherLaPhrase2(doc, marqueur, nom) {
    let n = marqueur.previousSibling;
    const vide = (x) => x.nodeName === "BR" || x.nodeType === 3 && seul2(x.textContent ?? "") === "";
    while (n !== null && vide(n)) {
      const avant2 = n.previousSibling;
      const cache2 = el5(doc, "span", "wm-troc__cache");
      n.replaceWith(cache2);
      cache2.append(n);
      n = avant2;
    }
    if (n === null || n.nodeType !== 3) return;
    const brut = n.textContent ?? "";
    const ou = brut.lastIndexOf(phraseDeLaDemande(nom));
    if (ou < 0 || seul2(brut.slice(ou + phraseDeLaDemande(nom).length)) !== "") return;
    const avant = brut.slice(0, ou);
    const cache = el5(doc, "span", "wm-troc__cache", brut.slice(ou));
    n.replaceWith(...seul2(avant) === "" ? [] : [
      doc.createTextNode(avant)
    ], cache);
  }
  function dessinerLesDemandesDeMiracle(d) {
    const { doc } = d;
    let posees = 0;
    for (const { corps, demande, marqueur } of demandesDeLaPage(doc)) {
      if (corps.querySelector(".wm-troc--miracle") !== null) continue;
      const c = demande.carte;
      const espece = d.especes.get(c.especeId) ?? "Pok\xE9mon";
      const nom = c.surnom ?? espece;
      const carte2 = el5(doc, "div", "wm-troc wm-troc--miracle");
      const tete = el5(doc, "div", "wm-troc__tete");
      tete.append(el5(doc, "p", "wm-troc__titre", "\xC0 l'\xE9change miracle"));
      const face = el5(doc, "div", "wm-troc__face");
      const cote = (rond, titre2, sous) => {
        const bloc2 = el5(doc, "div", "wm-troc__cote");
        const dit = el5(doc, "div", "wm-troc__dit");
        dit.append(el5(doc, "p", "wm-marche__nom", titre2));
        if (sous !== "") dit.append(el5(doc, "p", "wm-marche__faits", sous));
        bloc2.append(rond, dit);
        return bloc2;
      };
      const signe2 = el5(doc, "span", "wm-marche__signe", "\u2192");
      signe2.setAttribute("aria-hidden", "true");
      const mystere = el5(doc, "span", "wm-marche__cadre wm-marche__cadre--creux", "?");
      mystere.setAttribute("aria-hidden", "true");
      face.append(cote(sprite4(d, c.especeId), nom, faitsDe({
        ...c,
        espece,
        types: [],
        chromatique: false
      })), signe2, cote(mystere, "Un Pok\xE9mon au hasard", "de ton palier"));
      carte2.append(tete, face);
      cacherLaPhrase2(doc, marqueur, c.surnom ?? espece);
      const rangee = el5(doc, "div", "wm-trocs");
      rangee.append(carte2);
      marqueur.after(rangee);
      posees += 1;
    }
    return posees;
  }

  // src/domaine/refuge.ts
  var MARQUEUR3 = /\[\[WM-REFUGE:([^\]]*)\]\]/;
  var UUID3 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function ecrireLaDemande3(d) {
    return `[[WM-REFUGE:${d.offreId},${d.especeId},${d.palier}]]`;
  }
  function lireLaDemande2(texte7) {
    const m = MARQUEUR3.exec(texte7);
    if (m === null) return null;
    const [offreId, espece, palier] = m[1].split(",");
    const especeId = /^\d{1,5}$/.test(espece ?? "") ? Number(espece) : 0;
    const p = Number(palier);
    if (!UUID3.test(offreId) || especeId < 1 || !PALIERS.includes(p)) {
      return "illisible";
    }
    return {
      offreId: offreId.toLowerCase(),
      especeId,
      palier: p
    };
  }
  var MOIS = [
    "janvier",
    "f\xE9vrier",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "ao\xFBt",
    "septembre",
    "octobre",
    "novembre",
    "d\xE9cembre"
  ];
  function moisDit(mois) {
    return MOIS[Number(mois.slice(5, 7)) - 1] ?? "ce mois-ci";
  }

  // src/navigateur/refuge.ts
  var entier5 = (v) => typeof v === "number" && Number.isInteger(v) ? v : null;
  var palierDe = (v) => v === 1 || v === 2 || v === 3 ? v : null;
  function lireLeRefuge(brut) {
    if (brut === null || typeof brut !== "object") return null;
    const o = brut;
    if (typeof o.mois !== "string" || !Array.isArray(o.offres)) return null;
    return {
      mois: o.mois,
      offres: o.offres.flatMap((l) => {
        const x = l ?? {};
        const palier = palierDe(x.palier);
        const [especeId, niveau, prix] = [
          entier5(x.especeId),
          entier5(x.niveau),
          entier5(x.prix)
        ];
        if (typeof x.id !== "string" || x.id === "" || palier === null || especeId === null || niveau === null || prix === null || typeof x.espece !== "string") return [];
        return [
          {
            id: x.id,
            palier,
            especeId,
            espece: x.espece,
            niveau,
            prix,
            adoptee: x.adoptee === true,
            adopteePar: typeof x.adopteePar === "string" && x.adopteePar !== "" ? x.adopteePar : null
          }
        ];
      })
    };
  }
  function lireMonRefuge(brut) {
    if (brut === null || typeof brut !== "object") return null;
    const o = brut;
    const palier = palierDe(o.palier);
    const argent = entier5(o.pokedollars);
    if (palier === null || argent === null) return null;
    return {
      palier,
      pokedollars: argent,
      adopteCeMois: o.adopteCeMois === true
    };
  }
  function empechement(o, moi) {
    if (o.adoptee) return "ADOPTEE";
    if (o.palier > moi.palier) return "PALIER";
    if (moi.adopteCeMois) return "DEJA";
    if (moi.pokedollars < o.prix) return "ARGENT";
    return null;
  }
  var ruban = (n) => `${n.toLocaleString("fr-FR")} \u20BD`;
  function pourquoiPas3(o, e) {
    switch (e) {
      case "ADOPTEE":
        return o.adopteePar === null ? "adopt\xE9" : `adopt\xE9 par ${o.adopteePar}`;
      case "PALIER":
        return `palier ${o.palier}`;
      case "DEJA":
        return `niv. ${o.niveau} \xB7 ${ruban(o.prix)}`;
      case "ARGENT":
        return `${ruban(o.prix)} \xB7 trop cher`;
      default:
        return `niv. ${o.niveau} \xB7 ${ruban(o.prix)}`;
    }
  }
  function erreurPour3(o, e, moi) {
    switch (e) {
      case "ADOPTEE":
        return o.adopteePar === null ? `${o.espece} a d\xE9j\xE0 \xE9t\xE9 adopt\xE9.` : `${o.espece} a d\xE9j\xE0 \xE9t\xE9 adopt\xE9 par ${o.adopteePar}.`;
      case "PALIER":
        return `${o.espece} attend un dresseur du palier ${o.palier} : tu es au palier ${moi.palier}.`;
      case "DEJA":
        return "Tu as d\xE9j\xE0 adopt\xE9 ce mois-ci : reviens le mois prochain.";
      case "ARGENT":
        return `${o.espece} co\xFBte ${ruban(o.prix)}, et tu as ${ruban(moi.pokedollars)}.`;
    }
  }
  function phraseDeLaDemande2(espece) {
    return `J'adopte ${espece} au refuge.`;
  }
  var MARQUEUR4 = /\[\[WM-REFUGE:[^\]]*\]\]/g;
  function avecLaDemande2(texte7, o) {
    const sans = sansLaDemande2(texte7);
    const demande = `${phraseDeLaDemande2(o.espece)}
${ecrireLaDemande3({
      offreId: o.id,
      especeId: o.especeId,
      palier: o.palier
    })}`;
    return sans === "" ? demande : `${sans}

${demande}`;
  }
  function sansLaDemande2(texte7) {
    return texte7.replace(/J'adopte [^\n]* au refuge\.\n?(?=\[\[WM-REFUGE:)/g, "").replace(MARQUEUR4, "").trim();
  }
  function offreDeLaReponse(texte7) {
    const d = lireLaDemande2(texte7);
    return d === null || d === "illisible" ? null : d.offreId;
  }

  // src/adaptateurs/navigateur/module-refuge.ts
  var GUICHET2 = "[data-wm-refuge]";
  var CORPS3 = ".postbody .content";
  function el6(doc, nom, classe = "", texte7) {
    const e = doc.createElement(nom);
    if (classe !== "") e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function sprite5(d, especeId) {
    const cadre3 = el6(d.doc, "span", "wm-marche__cadre");
    const adresse2 = d.spriteDe(especeId);
    if (adresse2 !== null) {
      const img = el6(d.doc, "img", "wm-marche__sprite");
      img.src = adresse2;
      img.alt = "";
      img.loading = "lazy";
      cadre3.append(img);
    }
    return cadre3;
  }
  function amenerALaReponse3(doc) {
    const cible2 = doc.querySelector("#quick_reply") ?? doc.querySelector("#text_editor_textarea");
    cible2?.scrollIntoView?.({
      block: "center"
    });
    doc.querySelector("#text_editor_textarea")?.focus?.();
  }
  var mot3 = (doc, texte7) => el6(doc, "p", "wm-marche__mot", texte7);
  function pensionnaires(d, refuge, agir) {
    const { doc } = d;
    const bloc2 = el6(doc, "div", "wm-marche__choix");
    const tete = el6(doc, "div", "wm-marche__rangs");
    const grille = el6(doc, "div", "wm-marche__grille");
    const dit = el6(doc, "p", "wm-marche__avis", "");
    dit.setAttribute("role", "status");
    const aller = el6(doc, "button", "wm-marche__bouton wm-marche__bouton--plein", "Aller \xE0 ma r\xE9ponse");
    aller.type = "button";
    aller.hidden = true;
    aller.addEventListener("click", () => amenerALaReponse3(doc));
    const paliers = [
      ...new Set(refuge.offres.map((o) => o.palier))
    ].sort();
    let palier = agir !== null && paliers.includes(agir.mien.palier) ? agir.mien.palier : paliers[0];
    const cartes = refuge.offres.map((o) => {
      const e = agir === null ? o.adoptee ? "ADOPTEE" : null : empechement(o, agir.mien);
      const c = el6(doc, "button", "wm-marche__carte");
      c.type = "button";
      if (agir === null || e !== null) c.setAttribute("aria-disabled", "true");
      c.append(sprite5(d, o.especeId), el6(doc, "b", "wm-marche__carte-nom", o.espece), el6(doc, "span", "wm-marche__carte-dit", pourquoiPas3(o, e)));
      c.addEventListener("click", () => {
        if (agir === null) return;
        if (e !== null) {
          dit.textContent = erreurPour3(o, e, agir.mien);
          aller.hidden = true;
          return;
        }
        agir.b.ecrire(avecLaDemande2(agir.b.lire(), o));
        dit.textContent = `${o.espece} sera \xE0 toi quand tu enverras ta r\xE9ponse, si personne n'est pass\xE9 avant.`;
        aller.hidden = false;
        montrer();
      });
      grille.append(c);
      return {
        o,
        c
      };
    });
    const onglets = paliers.map((p) => {
      const b = el6(doc, "button", "wm-marche__onglet", `Palier ${p}`);
      b.type = "button";
      b.addEventListener("click", () => {
        palier = p;
        montrer();
      });
      if (paliers.length > 1) tete.append(b);
      return {
        p,
        b
      };
    });
    function montrer() {
      const choisi = agir === null ? null : offreDeLaReponse(agir.b.lire());
      for (const { o, c } of cartes) {
        c.hidden = o.palier !== palier;
        c.setAttribute("aria-pressed", o.id === choisi ? "true" : "false");
      }
      for (const { p, b } of onglets) {
        b.setAttribute("aria-pressed", p === palier ? "true" : "false");
      }
    }
    function suivreLaReponse() {
      const choisi = agir === null ? null : offreDeLaReponse(agir.b.lire());
      const sienne = refuge.offres.find((o) => o.id === choisi);
      if (sienne !== void 0) palier = sienne.palier;
      montrer();
    }
    agir?.b.surChangement(suivreLaReponse);
    suivreLaReponse();
    if (tete.childElementCount > 0) bloc2.append(tete);
    bloc2.append(grille);
    if (agir !== null) {
      const pied = el6(doc, "div", "wm-marche__pied");
      pied.append(dit, aller);
      bloc2.append(pied);
    }
    return bloc2;
  }
  function poserLeGuichetDuRefuge(d) {
    const { doc } = d;
    const cible2 = doc.querySelector(GUICHET2);
    if (cible2 === null) return false;
    cible2.replaceChildren();
    cible2.classList.add("wm-marche", "wm-refuge");
    if (d.refuge === null) {
      cible2.append(mot3(doc, "Le refuge ne r\xE9pond pas pour l'instant. Reviens un peu plus tard."));
      return true;
    }
    cible2.append(el6(doc, "p", "wm-refuge__titre", `Les pensionnaires de ${moisDit(d.refuge.mois)}`));
    if (d.refuge.offres.length === 0) {
      cible2.append(mot3(doc, "Les pensionnaires de ce mois arrivent bient\xF4t."));
      return true;
    }
    let agir = null;
    if (d.brouillon === null || d.moi === null) {
      cible2.append(mot3(doc, "Connecte-toi pour adopter un pensionnaire."));
    } else if (d.mien === null) {
      cible2.append(mot3(doc, "Connecte ton carnet de bord sur ce navigateur pour adopter."));
    } else {
      const etat = el6(doc, "p", d.mien.adopteCeMois ? "wm-refuge__attente" : "wm-refuge__solde", d.mien.adopteCeMois ? "Tu as d\xE9j\xE0 adopt\xE9 ce mois-ci : reviens le mois prochain." : `Tu as ${ruban(d.mien.pokedollars)} \xB7 palier ${d.mien.palier}`);
      etat.setAttribute("role", "status");
      cible2.append(etat);
      if (!d.mien.adopteCeMois) agir = {
        mien: d.mien,
        b: d.brouillon
      };
    }
    cible2.append(pensionnaires(d, d.refuge, agir));
    return true;
  }
  function demandesDeLaPage2(doc) {
    return [
      ...doc.querySelectorAll(CORPS3)
    ].flatMap((corps) => {
      const marqueur = [
        ...corps.querySelectorAll(".wm-marqueur")
      ].find((m) => m.closest("blockquote") === null && (m.textContent ?? "").includes("[[WM-REFUGE:"));
      if (marqueur === void 0) return [];
      const demande = lireLaDemande2(marqueur.textContent ?? "");
      return demande === null || demande === "illisible" ? [] : [
        {
          corps,
          demande,
          marqueur
        }
      ];
    });
  }
  var seul3 = (t) => t.replace(/\s+/g, " ").trim();
  function cacherLaPhrase3(doc, marqueur, espece) {
    let n = marqueur.previousSibling;
    const vide = (x) => x.nodeName === "BR" || x.nodeType === 3 && seul3(x.textContent ?? "") === "";
    while (n !== null && vide(n)) {
      const avant2 = n.previousSibling;
      const cache2 = el6(doc, "span", "wm-troc__cache");
      n.replaceWith(cache2);
      cache2.append(n);
      n = avant2;
    }
    if (n === null || n.nodeType !== 3) return;
    const brut = n.textContent ?? "";
    const phrase = phraseDeLaDemande2(espece);
    const ou = brut.lastIndexOf(phrase);
    if (ou < 0 || seul3(brut.slice(ou + phrase.length)) !== "") return;
    const avant = brut.slice(0, ou);
    const cache = el6(doc, "span", "wm-troc__cache", brut.slice(ou));
    n.replaceWith(...seul3(avant) === "" ? [] : [
      doc.createTextNode(avant)
    ], cache);
  }
  function dessinerLesDemandesDuRefuge(d) {
    const { doc } = d;
    let posees = 0;
    for (const { corps, demande, marqueur } of demandesDeLaPage2(doc)) {
      if (corps.querySelector(".wm-troc--refuge") !== null) continue;
      const offre = d.refuge?.offres.find((o) => o.id === demande.offreId);
      const espece = offre?.espece ?? d.especes.get(demande.especeId) ?? "Pok\xE9mon";
      const carte2 = el6(doc, "div", "wm-troc wm-troc--refuge");
      const tete = el6(doc, "div", "wm-troc__tete");
      tete.append(el6(doc, "p", "wm-troc__titre", "Au refuge"));
      const face = el6(doc, "div", "wm-troc__face");
      const cote = el6(doc, "div", "wm-troc__cote");
      const dit = el6(doc, "div", "wm-troc__dit");
      dit.append(el6(doc, "p", "wm-marche__nom", espece));
      dit.append(el6(doc, "p", "wm-marche__faits", offre === void 0 ? `palier ${demande.palier}` : `Niv. ${offre.niveau} \xB7 ${ruban(offre.prix)}`));
      cote.append(sprite5(d, demande.especeId), dit);
      face.append(cote);
      carte2.append(tete, face);
      cacherLaPhrase3(doc, marqueur, espece);
      const rangee = el6(doc, "div", "wm-trocs");
      rangee.append(carte2);
      marqueur.after(rangee);
      posees += 1;
    }
    return posees;
  }

  // src/domaine/breche.ts
  var NOM_DE_REGION = {
    alola: "Alola",
    galar: "Galar",
    hisui: "Hisui"
  };
  function estUneRegion(v) {
    return v === "alola" || v === "galar" || v === "hisui";
  }

  // src/navigateur/oeufs.ts
  var AUCUN_OEUF = {
    oeufs: [],
    peutEclore: false,
    joursAvantLaProchaine: 0
  };
  var UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function entierOuRien(v) {
    return typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;
  }
  function lireMesOeufs(brut) {
    if (typeof brut !== "object" || brut === null) return AUCUN_OEUF;
    const o = brut;
    const liste3 = Array.isArray(o.oeufs) ? o.oeufs : [];
    const oeufs = [];
    for (const e of liste3) {
      if (typeof e !== "object" || e === null) continue;
      const r = e;
      if (typeof r.id !== "string" || !UUID4.test(r.id)) continue;
      if (r.origine !== "sauvage" && r.origine !== "elevage" && r.origine !== "mystere") continue;
      oeufs.push({
        id: r.id.toLowerCase(),
        origine: r.origine,
        zoneId: entierOuRien(r.zoneId),
        mereEspeceId: entierOuRien(r.mereEspeceId),
        trouveLe: typeof r.trouveLe === "string" ? r.trouveLe : null,
        ...estUneRegion(r.region) ? {
          region: r.region
        } : {}
      });
    }
    const jours = entierOuRien(o.joursAvantLaProchaine) ?? 0;
    return {
      oeufs,
      peutEclore: o.peutEclore === true,
      joursAvantLaProchaine: jours
    };
  }
  var TITRES = {
    sauvage: "\u0152uf sauvage",
    elevage: "\u0152uf d'\xE9levage",
    mystere: "\u0152uf myst\xE8re"
  };
  function titreDeLOeuf(o) {
    return TITRES[o.origine];
  }
  function provenanceDeLOeuf(o, noms) {
    if (o.region !== void 0) return `Br\xE8che vers ${NOM_DE_REGION[o.region]}`;
    if (o.origine === "sauvage" && o.zoneId !== null) return noms.zone(o.zoneId);
    if (o.origine === "elevage" && o.mereEspeceId !== null) {
      const mere = noms.espece(o.mereEspeceId);
      return mere === null ? null : `M\xE8re : ${mere}`;
    }
    return null;
  }
  function pourquoiPasEncore(o, mes) {
    if (o.origine === "mystere") return "Pas encore d'\xE9closion pour un \u0153uf myst\xE8re.";
    if (!mes.peutEclore) {
      const n = mes.joursAvantLaProchaine;
      return n <= 1 ? "Prochaine \xE9closion demain." : `Prochaine \xE9closion dans ${n} jours.`;
    }
    return null;
  }
  var MOIS2 = [
    "janv.",
    "f\xE9vr.",
    "mars",
    "avr.",
    "mai",
    "juin",
    "juil.",
    "ao\xFBt",
    "sept.",
    "oct.",
    "nov.",
    "d\xE9c."
  ];
  function trouveLe(o) {
    if (o.trouveLe === null) return null;
    const d = new Date(o.trouveLe);
    if (Number.isNaN(d.getTime())) return null;
    return `Trouv\xE9 le ${d.getUTCDate()} ${MOIS2[d.getUTCMonth()]}`;
  }

  // src/navigateur/annexes.ts
  var VIDE = {
    sections: []
  };
  function texte4(v) {
    return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  }
  function adresse(v) {
    const a = texte4(v);
    return /^\/(?!\/)[^\s]*$/.test(a) ? a : null;
  }
  function entreeDepuis(brute) {
    if (typeof brute !== "object" || brute === null) return null;
    const r = brute;
    const titre2 = texte4(r.titre);
    const slug2 = texte4(r.slug);
    if (titre2 === "" || slug2 === "") return null;
    return {
      numero: texte4(r.numero),
      slug: slug2,
      titre: titre2,
      adresse: adresse(r.adresse)
    };
  }
  function sommaireDepuis(donnees) {
    if (typeof donnees !== "object" || donnees === null) return VIDE;
    const d = donnees;
    if (!Array.isArray(d.sections)) return VIDE;
    const sections = [];
    for (const brute of d.sections) {
      if (typeof brute !== "object" || brute === null) continue;
      const s = brute;
      if (!Array.isArray(s.entrees)) continue;
      const entrees = s.entrees.map(entreeDepuis).filter((e) => e !== null);
      if (entrees.length > 0) sections.push({
        titre: texte4(s.titre),
        entrees
      });
    }
    return {
      sections
    };
  }
  function slugDepuisAdresse(chemin) {
    const trouve = /^\/h\d+-([a-z0-9-]+)\/?$/.exec(chemin);
    return trouve === null ? null : trouve[1];
  }
  function pageDeLAdresse(adresse2) {
    if (adresse2 === null) return null;
    const trouve = /\/h(\d+)(?:-|\/|$)/.exec(adresse2);
    if (trouve === null) return null;
    const n = Number(trouve[1]);
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  function sommaireAffiche(sommaire, slugCourant, pageCourante = null) {
    return sommaire.sections.map((s) => ({
      titre: s.titre,
      entrees: s.entrees.map((e) => {
        const sienne = pageDeLAdresse(e.adresse);
        const active = sienne !== null && pageCourante !== null ? sienne === pageCourante : slugCourant !== null && e.slug === slugCourant;
        return {
          ...e,
          active,
          //  UNE PAGE QU'ON EST EN TRAIN DE LIRE N'EST PAS « À VENIR ».
          //  `adresse` dit seulement si quelqu'un l'a reportée dans
          //  `annexes.json` ; la page, elle, est sous les yeux. Sans
          //  cette ligne, son entrée cumulait le fond d'accent de
          //  l'entrée courante et la pâleur de l'entrée absente, et
          //  tombait à 3,47 de contraste — la seule illisible du
          //  sommaire, sur chacune des pages pas encore reportées.
          aVenir: e.adresse === null && !active
        };
      })
    }));
  }

  // src/navigateur/sous-onglets.ts
  function slug(titre2) {
    return titre2.trim().toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function ongletActif(demande, clefs) {
    if (clefs.length === 0) return null;
    const propre = demande.replace(/^#/, "").trim().toLowerCase();
    return clefs.includes(propre) ? propre : clefs[0];
  }
  function voisin(clefs, actif, pas) {
    const i = clefs.indexOf(actif);
    if (i === -1 || clefs.length === 0) return clefs[0] ?? actif;
    const n = clefs.length;
    return clefs[((i + pas) % n + n) % n];
  }

  // src/adaptateurs/navigateur/module-annexes.ts
  function element3(doc, balise2, classe, texte7) {
    const e = doc.createElement(balise2);
    e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function entreeEnDOM2(doc, e) {
    const li = element3(doc, "li", "wm-annexe__entree");
    if (e.active) li.classList.add("wm-annexe__entree--active");
    if (e.aVenir) li.classList.add("wm-annexe__entree--a-venir");
    const cliquable = !e.aVenir && !e.active;
    const corps = doc.createElement(cliquable ? "a" : "span");
    corps.className = "wm-annexe__lien";
    if (cliquable && e.adresse !== null) corps.href = e.adresse;
    if (e.active) corps.setAttribute("aria-current", "page");
    corps.appendChild(doc.createTextNode(e.numero === "" ? e.titre : `${e.numero} \xB7 ${e.titre}`));
    li.appendChild(corps);
    return li;
  }
  function sectionEnDOM(doc, s, premiere) {
    const bloc2 = element3(doc, "div", "wm-annexe__section");
    if (s.titre !== "" && !premiere) {
      bloc2.appendChild(element3(doc, "p", "wm-annexe__intertitre", s.titre));
    }
    const liste3 = element3(doc, "ul", "wm-annexe__liste");
    for (const e of s.entrees) liste3.appendChild(entreeEnDOM2(doc, e));
    bloc2.appendChild(liste3);
    return bloc2;
  }
  function poserLeSommaire({ doc, donnees }) {
    const trou = doc.querySelector("[data-wm-sommaire]");
    if (trou === null) return false;
    const sections = sommaireAffiche(sommaireDepuis(donnees), slugDepuisAdresse(doc.location?.pathname ?? ""), pageDeLAdresse(doc.location?.pathname ?? ""));
    if (sections.length === 0) return false;
    trou.textContent = "";
    const entete = element3(doc, "div", "wm-annexe__entete");
    const logo = element3(doc, "div", "wm-annexe__logo");
    logo.setAttribute("aria-hidden", "true");
    entete.appendChild(logo);
    entete.appendChild(element3(doc, "p", "wm-annexe__enseigne", "Les annexes"));
    trou.appendChild(entete);
    sections.forEach((s, i) => trou.appendChild(sectionEnDOM(doc, s, i === 0)));
    amenerLActive(trou);
    return true;
  }
  function amenerLActive(sommaire) {
    const active = sommaire.querySelector('[aria-current="page"]');
    if (active === null) return;
    const liste3 = sommaire.getBoundingClientRect();
    const cible2 = active.getBoundingClientRect();
    if (sommaire.scrollWidth > sommaire.clientWidth) {
      sommaire.scrollLeft += cible2.left - liste3.left - (sommaire.clientWidth - cible2.width) / 2;
    }
    if (sommaire.scrollHeight <= sommaire.clientHeight) return;
    if (cible2.top >= liste3.top && cible2.bottom <= liste3.bottom) return;
    sommaire.scrollTop += cible2.top - liste3.top - (sommaire.clientHeight - cible2.height) / 2;
  }
  function poserLaSuivante({ doc, donnees }) {
    const bouton4 = doc.querySelector("a.wm-suivante__bouton");
    if (bouton4 === null) return false;
    const sections = sommaireAffiche(sommaireDepuis(donnees), slugDepuisAdresse(doc.location?.pathname ?? ""), pageDeLAdresse(doc.location?.pathname ?? ""));
    const toutes = sections.flatMap((s) => s.entrees);
    const ici = toutes.findIndex((e) => e.active);
    if (ici === -1) return false;
    const suite = toutes.slice(ici + 1).concat(toutes.slice(0, ici)).find((e) => e.adresse !== null && !e.aVenir);
    if (suite === void 0 || suite.adresse === null) {
      bouton4.remove();
      return false;
    }
    bouton4.setAttribute("href", suite.adresse);
    const etiquette = bouton4.querySelector(".wm-suivante__etiquette");
    bouton4.textContent = "";
    if (etiquette !== null) bouton4.appendChild(etiquette);
    bouton4.appendChild(doc.createTextNode(` ${suite.titre} \u2192`));
    return true;
  }
  function poserLesSousOnglets(doc) {
    let poses = 0;
    for (const groupe of Array.from(doc.querySelectorAll("[data-wm-sous-onglets]"))) {
      const sections = Array.from(groupe.querySelectorAll("[data-wm-sous-onglet]")).filter((s) => s.closest("[data-wm-sous-onglets]") === groupe);
      if (sections.length < 2) continue;
      if (groupe.classList.contains("wm-sous-onglets--posee")) continue;
      const clefs = [];
      for (const s of sections) {
        const titre2 = s.querySelector("h2, h3")?.textContent?.trim() ?? "";
        const clef = s.dataset.wmSousOnglet || slug(titre2);
        s.dataset.wmSousOnglet = clef;
        clefs.push(clef);
      }
      const barre = doc.createElement("div");
      barre.className = "wm-sous-onglets__barre";
      barre.setAttribute("role", "tablist");
      const boutons = /* @__PURE__ */ new Map();
      const montrer = (clef, deplacerLeFocus) => {
        for (const s of sections) s.hidden = s.dataset.wmSousOnglet !== clef;
        for (const [k, b] of boutons) {
          const sien = k === clef;
          b.classList.toggle("wm-onglet--actif", sien);
          b.setAttribute("aria-selected", String(sien));
          b.tabIndex = sien ? 0 : -1;
          if (sien && deplacerLeFocus) b.focus();
        }
      };
      for (const [i, s] of sections.entries()) {
        const clef = s.dataset.wmSousOnglet ?? "";
        const tete = s.querySelector("h2, h3");
        const titre2 = tete?.textContent?.trim() ?? clef;
        const bouton4 = doc.createElement("button");
        bouton4.type = "button";
        bouton4.className = "wm-onglet";
        const icone3 = tete?.querySelector(":scope > svg, :scope > img") ?? s.firstElementChild?.querySelector(":scope > svg, :scope > img") ?? null;
        if (icone3 !== null) {
          const copie = icone3.cloneNode(true);
          copie.setAttribute("alt", "");
          copie.setAttribute("aria-hidden", "true");
          bouton4.appendChild(copie);
        }
        bouton4.appendChild(element3(doc, "span", "wm-onglet__mot", titre2));
        bouton4.setAttribute("role", "tab");
        bouton4.id = `wm-onglet-${clef}`;
        s.setAttribute("role", "tabpanel");
        s.setAttribute("aria-labelledby", bouton4.id);
        bouton4.addEventListener("click", () => {
          montrer(clef, false);
          try {
            globalThis.history?.replaceState(null, "", `#${clef}`);
          } catch {
          }
        });
        bouton4.addEventListener("keydown", (e) => {
          const k = e.key;
          const pas = k === "ArrowRight" ? 1 : k === "ArrowLeft" ? -1 : 0;
          if (pas === 0) return;
          e.preventDefault();
          montrer(voisin(clefs, clef, pas), true);
        });
        boutons.set(clef, bouton4);
        barre.appendChild(bouton4);
        if (i === 0) groupe.insertBefore(barre, s);
      }
      const ancre = globalThis.location?.hash ?? "";
      const autour = sections.find((s) => [
        ...s.querySelectorAll("[data-wm-sous-onglet]")
      ].some((d) => `#${d.dataset.wmSousOnglet}` === ancre));
      const voulu = ongletActif(autour?.dataset.wmSousOnglet ?? ancre, clefs);
      if (voulu !== null) montrer(voulu, false);
      groupe.classList.add("wm-sous-onglets--posee");
      poses += 1;
    }
    return poses;
  }

  // src/domaine/depot-en-pension.ts
  var SEXES = [
    "m",
    "f",
    "inconnu"
  ];
  var MARQUEUR_DE_DEPOT = /\[\[WM-PENSION:([^\]]+)\]\]/;
  var MARQUEUR_DE_REPRISE = /\[\[WM-REPRISE:([^\]]+)\]\]/;
  var UUID5 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var DEPOTS_PAR_MESSAGE_MAX = 2;
  function lireLaReprise(texte7) {
    return lireAvec(MARQUEUR_DE_REPRISE, texte7);
  }
  function lireLesDepots(texte7) {
    return lireAvec(MARQUEUR_DE_DEPOT, texte7);
  }
  function lireAvec(marqueur, texte7) {
    const m = marqueur.exec(texte7);
    if (m === null) return null;
    const depots = [];
    const ecartees = [];
    for (const [i, brut] of m[1].split("|").entries()) {
      const coupe = brut.indexOf("@");
      const id = (coupe < 0 ? brut : brut.slice(0, coupe)).trim();
      const carte2 = coupe < 0 ? [] : brut.slice(coupe + 1).split(":");
      const especeId = entierPositifOuNul(carte2[0]);
      const niveau = entierPositifOuNul(carte2[1]);
      const sexeLu = carte2[2]?.trim();
      const sexe = sexeLu !== void 0 && SEXES.includes(sexeLu) ? sexeLu : null;
      const surnom = surnomDecode(carte2[3]);
      if (depots.length >= DEPOTS_PAR_MESSAGE_MAX) {
        ecartees.push(`d\xE9p\xF4t ${i + 1} : au-del\xE0 des ${DEPOTS_PAR_MESSAGE_MAX} d'un message`);
        continue;
      }
      if (!UUID5.test(id)) {
        ecartees.push(`d\xE9p\xF4t ${i + 1} : \xAB ${brut} \xBB n'est pas un identifiant`);
        continue;
      }
      if (depots.some((d) => d.pokemonId.toLowerCase() === id.toLowerCase())) {
        ecartees.push(`d\xE9p\xF4t ${i + 1} : \xAB ${id} \xBB est d\xE9j\xE0 dans ce message`);
        continue;
      }
      depots.push({
        rang: depots.length + 1,
        pokemonId: id,
        especeId,
        niveau,
        sexe,
        surnom
      });
    }
    return {
      depots,
      ecartees
    };
  }
  function entierPositifOuNul(brut) {
    if (brut === void 0) return null;
    const n = Number.parseInt(brut.trim(), 10);
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  function surnomDecode(brut) {
    if (brut === void 0) return null;
    try {
      const propre = decodeURIComponent(brut).trim();
      return propre === "" ? null : propre;
    } catch {
      return null;
    }
  }

  // src/adaptateurs/navigateur/module-depot.ts
  var CORPS4 = ".postbody .content";
  var LIGNE = /^\s*—\s*(.+?)\s*$/;
  function el7(doc, nom, classe, texte7) {
    const e = doc.createElement(nom);
    e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function nomEtEspece(d, nomDEspece) {
    const espece = d.especeId === null ? null : nomDEspece(d.especeId);
    const surnom = d.surnom?.trim();
    if (surnom !== void 0 && surnom !== "") return {
      nom: surnom,
      espece
    };
    return {
      nom: espece ?? "Pok\xE9mon",
      espece: null
    };
  }
  function ligneDuDepot(doc, d, { nomDEspece, spriteDe: spriteDe2 }) {
    const li = el7(doc, "li", "wm-depot__un");
    const adresse2 = d.especeId === null ? null : spriteDe2(d.especeId);
    const { nom, espece } = nomEtEspece(d, nomDEspece);
    if (adresse2 !== null) {
      const img = doc.createElement("img");
      img.className = "wm-depot__sprite";
      img.src = adresse2;
      img.alt = "";
      img.loading = "lazy";
      img.width = 36;
      img.height = 36;
      li.append(img);
    }
    li.append(el7(doc, "b", "wm-depot__nom", nom));
    if (d.niveau !== null) {
      li.append(el7(doc, "span", "wm-depot__pastille", `Niv. ${d.niveau}`));
    }
    if (d.sexe === "m" || d.sexe === "f") {
      const s = el7(doc, "span", "wm-labo__sexe", d.sexe === "f" ? "\u2640" : "\u2642");
      s.setAttribute("data-wm-sexe", d.sexe);
      s.setAttribute("role", "img");
      s.setAttribute("aria-label", d.sexe === "f" ? "Femelle" : "M\xE2le");
      li.append(s);
    }
    if (espece !== null) {
      li.append(el7(doc, "span", "wm-depot__apres", espece));
    }
    return li;
  }
  function legendes(corps) {
    const trouvees = [];
    for (const n of corps.querySelectorAll("p, div")) {
      if (n.children.length !== 0) continue;
      if (!LIGNE.test(n.textContent ?? "")) continue;
      trouvees.push({
        hide: () => n.hidden = true
      });
    }
    const doc = corps.ownerDocument;
    for (const n of [
      ...corps.childNodes
    ]) {
      if (n.nodeType !== 3) continue;
      if (!LIGNE.test(n.textContent ?? "")) continue;
      trouvees.push({
        hide: () => {
          const sac = doc.createElement("span");
          sac.className = "wm-depot__repris";
          sac.hidden = true;
          n.parentNode?.insertBefore(sac, n);
          sac.append(n);
          const apres = sac.nextSibling;
          if (apres !== null && apres.nodeName === "BR") sac.append(apres);
        }
      });
    }
    return trouvees;
  }
  function dessinerLesDepots(d) {
    return dessiner(d, {
      jeton: "[[WM-PENSION:",
      lire: lireLesDepots,
      titre: (n) => n === 1 ? "D\xE9p\xF4t en pension" : `D\xE9p\xF4t en pension \xB7 ${n}`
    });
  }
  function dessinerLesReprises(d) {
    return dessiner(d, {
      jeton: "[[WM-REPRISE:",
      lire: lireLaReprise,
      titre: (n) => n === 1 ? "Reprise de pension" : `Reprise de pension \xB7 ${n}`
    });
  }
  function dessiner({ doc, nomDEspece, spriteDe: spriteDe2 }, quoi) {
    let posees = 0;
    for (const corps of doc.querySelectorAll(CORPS4)) {
      const marqueurs = [
        ...corps.querySelectorAll(".wm-marqueur")
      ];
      const porteur = marqueurs.find((m) => (m.textContent ?? "").includes(quoi.jeton));
      if (porteur === void 0) continue;
      if (corps.querySelector(".wm-depot") !== null) continue;
      const lu3 = quoi.lire(marqueurs.map((m) => m.textContent ?? "").join("\n"));
      if (lu3 === null || lu3.depots.length === 0) continue;
      const encart = el7(doc, "div", "wm-depot");
      encart.append(el7(doc, "p", "wm-depot__surtitre", quoi.titre(lu3.depots.length)));
      const liste3 = el7(doc, "ul", "wm-depot__liste");
      for (const d of lu3.depots) {
        liste3.append(ligneDuDepot(doc, d, {
          nomDEspece,
          spriteDe: spriteDe2
        }));
      }
      encart.append(liste3);
      porteur.after(encart);
      if (lu3.depots.every((d) => d.niveau !== null)) {
        for (const l of legendes(corps)) l.hide();
        replierLesSauts(corps);
      }
      posees += 1;
    }
    return posees;
  }
  function replierLesSauts(corps) {
    let suite = 0;
    for (const n of [
      ...corps.childNodes
    ]) {
      if (n.nodeType === 1 && n.hidden) continue;
      if (n.nodeType === 3 && (n.textContent ?? "").trim() === "") continue;
      if (n.nodeName === "BR") {
        suite += 1;
        if (suite > 2) n.hidden = true;
        continue;
      }
      suite = 0;
    }
  }

  // src/adaptateurs/navigateur/editeur.ts
  var CHAMP = "#text_editor_textarea";
  var GLOBALES = [
    "jQuery",
    "$"
  ];
  function jQueryDe(globales) {
    for (const nom of GLOBALES) {
      const candidat = globales[nom];
      if (typeof candidat === "function") return candidat;
    }
    return null;
  }
  function instance(champ4) {
    const jq = jQueryDe(globalThis);
    if (jq === null) return null;
    try {
      const sur2 = jq(champ4);
      if (typeof sur2?.sceditor !== "function") return null;
      const trouvee = sur2.sceditor("instance");
      return trouvee && typeof trouvee.val === "function" ? trouvee : null;
    } catch {
      return null;
    }
  }
  var BrouillonForumactif = class _BrouillonForumactif {
    #champ;
    constructor(champ4) {
      this.#champ = champ4;
    }
    /** Rend null s'il n'y a pas de formulaire de réponse sur cette page —
     *  ce qui est le cas de la plupart des pages du forum. */
    static surLaPage(doc) {
      const champ4 = doc.querySelector(CHAMP);
      return champ4 ? new _BrouillonForumactif(champ4) : null;
    }
    lire() {
      return instance(this.#champ)?.val() ?? this.#champ.value;
    }
    ecrire(texte7) {
      const edit = instance(this.#champ);
      if (edit) {
        edit.val(texte7);
        edit.updateOriginal?.();
      } else {
        this.#champ.value = texte7;
      }
      this.#prevenir();
    }
    /** Un `input` à la main, **dans les deux chemins**.
     *
     *  Deux publics l'écoutent, et aucun des deux ne voit une écriture
     *  faite en JavaScript : le compteur de mots du forum — un compteur
     *  figé donne l'impression que rien n'a été écrit — et nos propres
     *  boutons, depuis que DEUX endroits posent `[cloture]` (la barre sous
     *  l'éditeur et le module au-dessus du premier message). Sans cet
     *  événement, cliquer dans l'un laisse l'autre afficher le contraire.
     *
     *  Il n'était émis que dans le repli, et ça suffisait tant qu'un seul
     *  bouton écrivait. */
    #prevenir() {
      this.#champ.dispatchEvent(new Event("input", {
        bubbles: true
      }));
    }
    surChangement(quoi) {
      const zone = this.#champ.closest("form") ?? this.#champ;
      for (const quand of [
        "input",
        "keyup"
      ]) {
        zone.addEventListener(quand, quoi, {
          passive: true
        });
      }
    }
  };

  // src/adaptateurs/navigateur/marqueurs.ts
  var MARQUEUR5 = /\[\[WM-ACTION:[a-z]+(?::[a-z0-9-]+)*\]\]|\[\[WM-[A-Z]+\]\]|\[\[WM-CARNET:[^\]]*\]\]|\[\[WM-FOSSILE:[^\]]*\]\]|\[\[WM-MARCHE:[^\]]*\]\]|\[\[WM-MIRACLE:[^\]]*\]\]|\[\[WM-PANIER:[^\]]*\]\]|\[\[WM-PARTENAIRE:[^\]]*\]\]|\[\[WM-REFUGE:[^\]]*\]\]|\[\[WM-OEUF:[^\]]*\]\]|\[\[WM-PENSION:[^\]]*\]\]|\[\[WM-REPRISE:[^\]]*\]\]|\[\[WM-REVENTE:[^\]]*\]\]|\[\[WM:[A-Za-z0-9_-]+:[A-Z0-9-]+\]\]/g;
  var CORPS5 = ".postbody .content";
  function masquerDansUnNoeud(texte7, doc) {
    const contenu = texte7.data;
    MARQUEUR5.lastIndex = 0;
    if (!MARQUEUR5.test(contenu)) return;
    MARQUEUR5.lastIndex = 0;
    const morceaux2 = doc.createDocumentFragment();
    let curseur = 0;
    for (const trouve of contenu.matchAll(MARQUEUR5)) {
      const debut = trouve.index ?? 0;
      if (debut > curseur) {
        morceaux2.appendChild(doc.createTextNode(contenu.slice(curseur, debut)));
      }
      const cache = doc.createElement("span");
      cache.className = "wm-marqueur";
      cache.hidden = true;
      cache.textContent = trouve[0];
      morceaux2.appendChild(cache);
      curseur = debut + trouve[0].length;
    }
    if (curseur < contenu.length) {
      morceaux2.appendChild(doc.createTextNode(contenu.slice(curseur)));
    }
    texte7.replaceWith(morceaux2);
  }
  function masquerLesMarqueurs(doc) {
    let masques = 0;
    for (const corps of doc.querySelectorAll(CORPS5)) {
      const parcours = doc.createTreeWalker(corps, NodeFilter.SHOW_TEXT);
      const textes = [];
      while (parcours.nextNode()) textes.push(parcours.currentNode);
      for (const texte7 of textes) {
        MARQUEUR5.lastIndex = 0;
        const combien = (texte7.data.match(MARQUEUR5) ?? []).length;
        if (combien === 0) continue;
        masquerDansUnNoeud(texte7, doc);
        masques += combien;
      }
    }
    return masques;
  }

  // src/navigateur/recherche-annexes.ts
  function plier2(texte7) {
    let plat = "";
    const vers = [];
    for (let i = 0; i < texte7.length; i++) {
      const c = texte7[i].toLowerCase().replace("\u0153", "oe").replace("\xE6", "ae").normalize("NFD").replace(/\p{M}/gu, "");
      for (const l of c) {
        plat += /[a-z0-9]/.test(l) ? l : " ";
        vers.push(i);
      }
    }
    return {
      plat,
      vers
    };
  }
  function clefDuTitre(titre2) {
    return plier2(titre2).plat.replace(/ /g, "");
  }
  var VIDES = new Set("a au aux ce ces d dans de des du elle en est et il je l la le les leur m ma mes mon n ne ou par pas pour qu que qui s sa se ses son sur t ta te tes ton tu un une y".split(" "));
  function motsDe(texte7) {
    return [
      ...new Set(plier2(texte7).plat.split(/ +/).filter((m) => m !== ""))
    ];
  }
  function motsUtiles(texte7) {
    const tous = motsDe(texte7);
    const utiles = tous.filter((m) => !VIDES.has(m));
    return utiles.length > 0 ? utiles : tous;
  }
  function motif(mot5) {
    if (/^\d+$/.test(mot5)) return new RegExp(`(?<![a-z0-9])${mot5}(?![a-z0-9])`, "g");
    const racine = mot5.length > 3 ? mot5.replace(/[sx]$/, "") : mot5;
    return new RegExp(`(?<![a-z0-9])${racine}[a-z0-9]*`, "g");
  }
  function motifs(mots, mode) {
    if (mode !== "phrase") return motsUtiles(mots).map(motif);
    const suite = plier2(mots).plat.trim().split(/ +/).filter((m) => m !== "");
    return suite.length === 0 ? [] : [
      new RegExp(`(?<![a-z0-9])${suite.join(" +")}(?![a-z0-9])`, "g")
    ];
  }
  function places(p, ms) {
    const trouvees = [];
    for (const m of ms) {
      for (const t of p.plat.matchAll(m)) {
        trouvees.push([
          p.vers[t.index],
          p.vers[t.index + t[0].length - 1] + 1
        ]);
      }
    }
    return trouvees.sort((a, b) => a[0] - b[0]);
  }
  function placesDans(texte7, mots, mode) {
    return places(plier2(texte7), motifs(mots, mode));
  }
  function decouper2(texte7, ou, de = 0, a = texte7.length) {
    const sortie = [];
    let ici = de;
    for (const [debut, fin] of ou) {
      if (debut < ici || fin > a) continue;
      if (debut > ici) sortie.push({
        texte: texte7.slice(ici, debut),
        trouve: false
      });
      sortie.push({
        texte: texte7.slice(debut, fin),
        trouve: true
      });
      ici = fin;
    }
    if (ici < a) sortie.push({
      texte: texte7.slice(ici, a),
      trouve: false
    });
    return sortie;
  }
  var LARGEUR2 = 190;
  function extraire(texte7, ou) {
    if (texte7 === "") return [];
    let de = Math.max(0, (ou[0]?.[0] ?? 0) - 60);
    if (de > 0) de = texte7.indexOf(" ", de) + 1;
    let a = Math.min(texte7.length, de + LARGEUR2);
    if (a < texte7.length) {
      const espace = texte7.lastIndexOf(" ", a);
      if (espace > (ou[0]?.[1] ?? de)) a = espace;
    }
    const morceaux2 = decouper2(texte7, ou, de, a);
    if (de > 0) morceaux2.unshift({
      texte: "\u2026 ",
      trouve: false
    });
    if (a < texte7.length) morceaux2.push({
      texte: " \u2026",
      trouve: false
    });
    return morceaux2;
  }
  function chercherDansLeBloc(bloc2, ms, refus, r) {
    const titre2 = plier2(bloc2.titre);
    const chemin = plier2(bloc2.chemin.join(" "));
    const texte7 = plier2(bloc2.texte);
    const champs = r.titresSeuls ? [
      titre2
    ] : [
      titre2,
      chemin,
      texte7
    ];
    const dedans = (m, p) => p.plat.search(m) !== -1;
    const trouves = ms.filter((m) => champs.some((c) => dedans(m, c)));
    if (trouves.length === 0) return null;
    if (r.mode !== "un" && trouves.length < ms.length) return null;
    if (!trouves.some((m) => dedans(m, titre2) || !r.titresSeuls && dedans(m, texte7))) {
      return null;
    }
    if (refus.some((m) => [
      titre2,
      chemin,
      texte7
    ].some((c) => dedans(m, c)))) return null;
    const dansLeTitre = places(titre2, ms);
    const dansLeTexte = r.titresSeuls ? [] : places(texte7, ms);
    return {
      bloc: bloc2,
      titre: decouper2(bloc2.titre, dansLeTitre),
      extrait: extraire(bloc2.texte, dansLeTexte),
      points: trouves.length * 20 + ms.filter((m) => dedans(m, titre2)).length * 12 + Math.min(dansLeTexte.length, 8)
    };
  }
  function chercher(pages, sommaire, requete) {
    const ms = motifs(requete.mots, requete.mode);
    if (ms.length === 0) return [];
    const refus = motsDe(requete.sans).map(motif);
    const groupes = [];
    for (const s of sommaire.sections) {
      for (const e of s.entrees) {
        if (e.adresse === null) continue;
        const voulue = requete.dans === "" || requete.dans === `section:${s.titre}` || requete.dans === `page:${e.slug}`;
        const page = voulue ? pages.find((p) => p.slug === e.slug) : void 0;
        if (page === void 0) continue;
        const resultats = page.blocs.map((b) => chercherDansLeBloc(b, ms, refus, requete)).filter((x) => x !== null).sort((a, b) => b.points - a.points);
        if (resultats.length === 0) continue;
        const { slug: slug2, numero, titre: titre2, adresse: adresse2 } = e;
        const nom = plier2(titre2).plat;
        const sujet2 = ms.filter((m) => nom.search(m) !== -1).length;
        const points = resultats[0].points + sujet2 * 15;
        groupes.push({
          slug: slug2,
          numero,
          titre: titre2,
          adresse: adresse2,
          resultats,
          points
        });
      }
    }
    return groupes.sort((a, b) => b.points - a.points);
  }
  function ancreDe(bloc2, r) {
    const p = new URLSearchParams({
      trouve: clefDuTitre(bloc2.titre),
      rang: String(bloc2.rang),
      mots: r.mots.trim(),
      mode: r.mode
    });
    return `#${p}`;
  }
  function arriveeDepuis(ancre) {
    const p = new URLSearchParams(ancre.replace(/^#/, ""));
    const clef = p.get("trouve");
    if (clef === null || clef === "") return null;
    const rang = Number(p.get("rang"));
    const mode = p.get("mode");
    return {
      clef,
      rang: Number.isInteger(rang) && rang > 0 ? rang : 0,
      mots: p.get("mots") ?? "",
      mode: mode === "un" || mode === "phrase" ? mode : "tous"
    };
  }

  // src/adaptateurs/navigateur/module-recherche-annexes.ts
  var TITRES2 = "h1, h2, h3, h4";
  var MUETS = "script, style, svg, template, nav, noscript, button, [hidden], .wm-suivante, .wm-annexe__surtitre, .wm-rech-barre";
  var EXEMPLES = [
    "Pok\xE9 Ball",
    "palier 2",
    "pension",
    "chromatique"
  ];
  function loupe(doc, taille) {
    const ns = "http://www.w3.org/2000/svg";
    const svg2 = doc.createElementNS(ns, "svg");
    svg2.setAttribute("viewBox", "0 0 24 24");
    svg2.setAttribute("width", String(taille));
    svg2.setAttribute("height", String(taille));
    svg2.setAttribute("aria-hidden", "true");
    svg2.setAttribute("fill", "none");
    svg2.setAttribute("stroke", "currentColor");
    svg2.setAttribute("stroke-width", "2.4");
    svg2.setAttribute("stroke-linecap", "round");
    const rond = doc.createElementNS(ns, "circle");
    rond.setAttribute("cx", "11");
    rond.setAttribute("cy", "11");
    rond.setAttribute("r", "7");
    const manche = doc.createElementNS(ns, "path");
    manche.setAttribute("d", "m20 20-3.5-3.5");
    svg2.append(rond, manche);
    return svg2;
  }
  var EN_LIGNE = /* @__PURE__ */ new Set([
    "A",
    "EM",
    "STRONG",
    "B",
    "I",
    "U",
    "S",
    "SUP",
    "SUB",
    "SMALL"
  ]);
  function element4(doc, balise2, classe, texte7) {
    const e = doc.createElement(balise2);
    e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function lireLesBlocs(page) {
    const corps = page.querySelector(".wm-annexe__corps");
    if (corps === null) return [];
    const blocs = [];
    const parents = [];
    const rangs = /* @__PURE__ */ new Map();
    const visiter = (n) => {
      if (n.nodeType === Node.TEXT_NODE) {
        if (blocs.length > 0) blocs[blocs.length - 1].texte += n.textContent ?? "";
        return;
      }
      if (n.nodeType !== Node.ELEMENT_NODE) return;
      const e = n;
      if (e.matches(MUETS)) return;
      if (e.matches(TITRES2)) {
        const titre2 = (e.textContent ?? "").replace(/\s+/g, " ").trim();
        if (titre2 === "") return;
        const niveau = Number(e.tagName[1]);
        while (parents.length > 0 && parents[parents.length - 1].niveau >= niveau) parents.pop();
        const clef = clefDuTitre(titre2);
        const rang = rangs.get(clef) ?? 0;
        rangs.set(clef, rang + 1);
        blocs.push({
          titre: titre2,
          //  Le titre de la page est déjà celui du groupe de résultats.
          chemin: parents.filter((p) => p.niveau > 1).map((p) => p.titre),
          texte: "",
          rang
        });
        parents.push({
          niveau,
          titre: titre2
        });
        return;
      }
      const bord = EN_LIGNE.has(e.tagName) ? "" : " ";
      if (blocs.length > 0) blocs[blocs.length - 1].texte += bord;
      for (const enfant of Array.from(e.childNodes)) visiter(enfant);
      if (blocs.length > 0) blocs[blocs.length - 1].texte += bord;
    };
    for (const enfant of Array.from(corps.childNodes)) visiter(enfant);
    return blocs.map((b) => ({
      ...b,
      texte: b.texte.replace(/\s+/g, " ").replace(/ ([.,)])/g, "$1").trim()
    }));
  }
  async function lireLesAnnexes(sommaire, lire4) {
    const entrees = sommaire.sections.flatMap((s) => s.entrees);
    let manquantes = 0;
    const pages = await Promise.all(entrees.map(async (e) => {
      if (e.adresse === null) return {
        slug: e.slug,
        blocs: []
      };
      try {
        const page = new DOMParser().parseFromString(await lire4(e.adresse), "text/html");
        const blocs = lireLesBlocs(page);
        if (blocs.length === 0) manquantes++;
        return {
          slug: e.slug,
          blocs
        };
      } catch {
        manquantes++;
        return {
          slug: e.slug,
          blocs: []
        };
      }
    }));
    return {
      pages,
      manquantes
    };
  }
  var NOM = "wm-trouve";
  function surligner(doc, titre2, a) {
    const fenetre = doc.defaultView;
    if (fenetre?.CSS?.highlights === void 0 || fenetre.Highlight === void 0) return;
    fenetre.CSS.highlights.delete(NOM);
    const corps = titre2.closest(".wm-annexe__corps");
    if (corps === null || a.mots === "") return;
    const portees = [];
    let dedans = false;
    const marche = doc.createTreeWalker(corps, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = marche.nextNode(); n !== null; n = marche.nextNode()) {
      if (n.nodeType === Node.ELEMENT_NODE) {
        if (!n.matches(TITRES2)) continue;
        if (dedans) break;
        dedans = n === titre2;
        continue;
      }
      if (!dedans || n.parentElement?.closest("script, style, svg, button") !== null) continue;
      for (const [debut, fin] of placesDans(n.textContent ?? "", a.mots, a.mode)) {
        const portee = doc.createRange();
        portee.setStart(n, debut);
        portee.setEnd(n, fin);
        portees.push(portee);
        ouvrirLesReplisAutour(n.parentElement);
      }
    }
    if (portees.length > 0) fenetre.CSS.highlights.set(NOM, new fenetre.Highlight(...portees));
  }
  function allerAuPassage(doc, ancre) {
    const a = arriveeDepuis(ancre);
    if (a === null) return false;
    const memes = [
      ...doc.querySelectorAll(".wm-annexe__corps :is(h1, h2, h3, h4)")
    ].filter((t) => clefDuTitre(t.textContent ?? "") === a.clef);
    const titre2 = memes[a.rang] ?? memes[0];
    if (titre2 === void 0) return false;
    const onglets = [];
    for (let n = titre2; n !== null; n = n.parentElement) {
      if (n.hidden && n.dataset.wmSousOnglet !== void 0) onglets.unshift(n);
    }
    for (const o of onglets) {
      doc.getElementById(o.getAttribute("aria-labelledby") ?? "")?.click();
    }
    ouvrirLesReplisAutour(titre2);
    surligner(doc, titre2, a);
    const cible2 = titre2.getClientRects().length > 0 ? titre2 : titre2.closest("[data-wm-sous-onglet]") ?? titre2;
    cible2.classList.add("wm-passage");
    cible2.tabIndex = -1;
    cible2.focus({
      preventScroll: true
    });
    cible2.scrollIntoView({
      block: "start"
    });
    return true;
  }
  var VUS = 4;
  function morceaux(doc, hote, ms) {
    for (const m of ms) {
      hote.appendChild(m.trouve ? element4(doc, "mark", "wm-rech__mot", m.texte) : doc.createTextNode(m.texte));
    }
  }
  function resultatEnDOM(doc, g2, r, q) {
    const li = element4(doc, "li", "wm-rech__resultat");
    const a = element4(doc, "a", "wm-rech__lien");
    a.href = g2.adresse + ancreDe(r.bloc, q);
    if (r.bloc.chemin.length > 0) {
      a.appendChild(element4(doc, "span", "wm-rech__chemin", r.bloc.chemin.join(" \u203A ")));
    }
    const titre2 = element4(doc, "span", "wm-rech__titre");
    morceaux(doc, titre2, r.titre);
    a.appendChild(titre2);
    if (r.extrait.length > 0) {
      const extrait = element4(doc, "span", "wm-rech__extrait");
      morceaux(doc, extrait, r.extrait);
      a.appendChild(extrait);
    }
    li.appendChild(a);
    return li;
  }
  function groupeEnDOM(doc, g2, q) {
    const bloc2 = element4(doc, "section", "wm-rech__groupe");
    const tete = element4(doc, "h3", "wm-rech__annexe", `${g2.numero} \xB7 ${g2.titre}`);
    tete.appendChild(element4(doc, "span", "wm-rech__nombre", String(g2.resultats.length)));
    bloc2.appendChild(tete);
    const liste3 = element4(doc, "ul", "wm-rech__liste");
    for (const r of g2.resultats.slice(0, VUS)) liste3.appendChild(resultatEnDOM(doc, g2, r, q));
    bloc2.appendChild(liste3);
    const reste = g2.resultats.slice(VUS);
    if (reste.length > 0) {
      const mot5 = reste.length === 1 ? "Voir l'autre passage" : `Voir les ${reste.length} autres passages`;
      const plus = element4(doc, "button", "wm-rech__plus", mot5);
      plus.type = "button";
      plus.addEventListener("click", () => {
        const lignes = reste.map((r) => resultatEnDOM(doc, g2, r, q));
        liste3.append(...lignes);
        plus.remove();
        lignes[0].querySelector("a")?.focus();
      });
      bloc2.appendChild(plus);
    }
    return bloc2;
  }
  function choix3(doc, options) {
    return options.map(([valeur, texte7]) => {
      const o = doc.createElement("option");
      o.value = valeur;
      o.textContent = texte7;
      return o;
    });
  }
  function champ2(doc, nom, controle) {
    const l = element4(doc, "label", "wm-rech__champ");
    l.appendChild(element4(doc, "span", "wm-rech__etiquette", nom));
    controle.classList.add("wm-rech__controle");
    l.appendChild(controle);
    return l;
  }
  function poserLaRechercheDesAnnexes({ doc, donnees, lire: lire4 }) {
    const entete = doc.querySelector("[data-wm-sommaire] .wm-annexe__entete");
    if (entete === null || doc.querySelector(".wm-rech-ouvrir") !== null) return false;
    const sommaire = sommaireDepuis(donnees);
    let ouvrirLaFenetre = null;
    const ouvrir = (texte7) => {
      ouvrirLaFenetre ??= construire(doc, sommaire, lire4);
      ouvrirLaFenetre(texte7);
    };
    const bouton4 = element4(doc, "button", "wm-rech-ouvrir");
    bouton4.type = "button";
    bouton4.setAttribute("aria-haspopup", "dialog");
    bouton4.setAttribute("aria-label", "Rechercher dans les annexes");
    const touche = element4(doc, "kbd", "wm-rech-ouvrir__touche", "/");
    touche.setAttribute("aria-hidden", "true");
    bouton4.append(loupe(doc, 16), element4(doc, "span", "wm-rech-ouvrir__texte", "Rechercher\u2026"), touche);
    bouton4.addEventListener("click", () => ouvrir());
    entete.after(bouton4);
    const ancre = doc.querySelector(".wm-annexe__corps .wm-annexe__chapo") ?? doc.querySelector(".wm-annexe__corps .wm-annexe__titre");
    if (ancre !== null) {
      const bloc2 = element4(doc, "div", "wm-rech-barre");
      const barre = element4(doc, "button", "wm-rech-barre__champ");
      barre.type = "button";
      barre.setAttribute("aria-haspopup", "dialog");
      barre.setAttribute("aria-label", "Rechercher dans les annexes");
      const invite = element4(doc, "span", "wm-rech-barre__invite", "Une r\xE8gle, un objet, un lieu, un Pok\xE9mon\u2026");
      invite.setAttribute("aria-hidden", "true");
      const go = element4(doc, "span", "wm-rech-barre__go", "Rechercher");
      go.setAttribute("aria-hidden", "true");
      barre.append(loupe(doc, 20), invite, go);
      barre.addEventListener("click", () => ouvrir());
      const exemples = element4(doc, "div", "wm-rech-barre__exemples");
      exemples.setAttribute("role", "group");
      exemples.setAttribute("aria-label", "Exemples de recherche");
      exemples.appendChild(element4(doc, "span", "wm-rech-barre__essaie", "Essaie :"));
      for (const mot5 of EXEMPLES) {
        const puce = element4(doc, "button", "wm-rech-barre__exemple", mot5);
        puce.type = "button";
        puce.addEventListener("click", () => ouvrir(mot5));
        exemples.appendChild(puce);
      }
      bloc2.append(barre, exemples);
      ancre.after(bloc2);
    }
    doc.addEventListener("keydown", (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const cible2 = e.target;
      if (cible2 !== null && (cible2.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(cible2.tagName))) return;
      if (doc.querySelector("dialog[open]") !== null) return;
      e.preventDefault();
      ouvrir();
    });
    return true;
  }
  function construire(doc, sommaire, lire4) {
    const fenetre = element4(doc, "dialog", "wm-rech");
    fenetre.setAttribute("aria-labelledby", "wm-rech-titre");
    const tete = element4(doc, "div", "wm-rech__tete");
    const titre2 = element4(doc, "h2", "wm-rech__enseigne", "Rechercher dans les annexes");
    titre2.id = "wm-rech-titre";
    const fermer = element4(doc, "button", "wm-rech__fermer", "\u2715");
    fermer.type = "button";
    fermer.setAttribute("aria-label", "Fermer la recherche");
    fermer.addEventListener("click", () => fenetre.close());
    tete.append(titre2, fermer);
    const form = element4(doc, "form", "wm-rech__form");
    const mots = doc.createElement("input");
    mots.type = "text";
    mots.enterKeyHint = "search";
    mots.placeholder = "\u0153uf, pension, palier 2\u2026";
    mots.autocomplete = "off";
    mots.setAttribute("aria-label", "Mots \xE0 chercher");
    mots.className = "wm-rech__controle wm-rech__mots";
    const mode = doc.createElement("select");
    mode.append(...choix3(doc, [
      [
        "tous",
        "Tous les mots"
      ],
      [
        "un",
        "Au moins un mot"
      ],
      [
        "phrase",
        "L'expression exacte"
      ]
    ]));
    const ou = doc.createElement("select");
    ou.append(...choix3(doc, [
      [
        "",
        "Titres et textes"
      ],
      [
        "titres",
        "Titres seulement"
      ]
    ]));
    const dans = doc.createElement("select");
    dans.append(...choix3(doc, [
      [
        "",
        "Toutes"
      ]
    ]));
    for (const s of sommaire.sections) {
      const g2 = doc.createElement("optgroup");
      g2.label = s.titre;
      g2.append(...choix3(doc, [
        [
          `section:${s.titre}`,
          `Toute la partie \xAB ${s.titre} \xBB`
        ],
        ...s.entrees.filter((e) => e.adresse !== null).map((e) => [
          `page:${e.slug}`,
          `${e.numero} \xB7 ${e.titre}`
        ])
      ]));
      dans.append(g2);
    }
    const sans = doc.createElement("input");
    sans.type = "text";
    sans.autocomplete = "off";
    const filtres = element4(doc, "div", "wm-rech__filtres");
    filtres.append(champ2(doc, "Trouver", mode), champ2(doc, "Chercher dans", ou), champ2(doc, "Annexe", dans), champ2(doc, "Sans ces mots", sans));
    form.append(mots, filtres);
    const etat = element4(doc, "p", "wm-rech__etat");
    etat.setAttribute("role", "status");
    const sortie = element4(doc, "div", "wm-rech__resultats");
    fenetre.append(tete, form, etat, sortie);
    (doc.querySelector("#modernbb") ?? doc.body).appendChild(fenetre);
    let lecture = null;
    let enCours = false;
    const lancer = () => {
      if (enCours) return;
      enCours = true;
      lireLesAnnexes(sommaire, lire4).then((l) => {
        lecture = l;
        enCours = false;
        montrer();
      });
    };
    const montrer = () => {
      sortie.textContent = "";
      const q = {
        mots: mots.value,
        mode: mode.value,
        sans: sans.value,
        titresSeuls: ou.value === "titres",
        dans: dans.value
      };
      if (q.mots.trim() === "") {
        etat.textContent = "Tape un ou plusieurs mots. Les accents et les pluriels ne comptent pas.";
        return;
      }
      if (lecture === null) {
        etat.textContent = "Lecture des annexes\u2026";
        return;
      }
      const groupes = chercher(lecture.pages, sommaire, q);
      const total = groupes.reduce((n, g2) => n + g2.resultats.length, 0);
      const manque = lecture.manquantes === 0 ? "" : lecture.manquantes === 1 ? " Une annexe n'a pas pu \xEAtre lue." : ` ${lecture.manquantes} annexes n'ont pas pu \xEAtre lues.`;
      etat.textContent = (total === 0 ? "Aucun passage trouv\xE9. Essaie avec moins de mots, ou enl\xE8ve un filtre." : `${total} passage${total > 1 ? "s" : ""} dans ${groupes.length} annexe${groupes.length > 1 ? "s" : ""}.`) + manque;
      for (const g2 of groupes) sortie.appendChild(groupeEnDOM(doc, g2, q));
      sortie.scrollTop = 0;
    };
    form.addEventListener("input", montrer);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      montrer();
    });
    fenetre.addEventListener("click", (e) => {
      if (e.target === fenetre) fenetre.close();
    });
    sortie.addEventListener("click", (e) => {
      const lien3 = e.target.closest("a.wm-rech__lien");
      const souris = e;
      if (lien3 === null || souris.ctrlKey || souris.metaKey || souris.shiftKey) return;
      if (lien3.pathname !== doc.location.pathname) return;
      e.preventDefault();
      fenetre.close();
      const racine = doc.querySelector("#modernbb");
      if (racine?.classList.contains("wm-tiroir-ouvert")) {
        doc.querySelector('[data-wm-bas="sommaire"]')?.click();
      }
      allerAuPassage(doc, lien3.hash);
      doc.defaultView?.history.replaceState(null, "", lien3.hash);
    });
    return (texte7) => {
      if (texte7 !== void 0) mots.value = texte7;
      if (lecture === null || lecture.manquantes > 0) lancer();
      montrer();
      fenetre.showModal();
      mots.focus();
      mots.select();
    };
  }

  // src/navigateur/theme.ts
  var CHOIX_PAR_DEFAUT = "systeme";
  var CLASSE_SOMBRE = "wm-sombre";
  function estUnChoixDeTheme(valeur) {
    return valeur === "clair" || valeur === "sombre" || valeur === "systeme";
  }
  function themeApplique(choix4, systemeEstSombre2) {
    if (choix4 === "systeme") return systemeEstSombre2 ? "sombre" : "clair";
    return choix4;
  }
  function destination(applique) {
    return applique === "clair" ? "sombre" : "clair";
  }
  function choixApresClic(choix4, systemeEstSombre2) {
    return destination(themeApplique(choix4, systemeEstSombre2));
  }

  // src/adaptateurs/navigateur/coin-outils.ts
  var SVG3 = "http://www.w3.org/2000/svg";
  function svg(enfants, doc) {
    const racine = doc.createElementNS(SVG3, "svg");
    racine.setAttribute("viewBox", "0 0 16 16");
    racine.setAttribute("aria-hidden", "true");
    racine.setAttribute("focusable", "false");
    for (const e of enfants(doc)) racine.appendChild(e);
    return racine;
  }
  function lune(doc) {
    return svg((d) => {
      const p = d.createElementNS(SVG3, "path");
      p.setAttribute("d", "M13 9.3A5.6 5.6 0 0 1 6.2 2.6a5.8 5.8 0 1 0 6.8 6.7z");
      p.setAttribute("fill", "none");
      p.setAttribute("stroke", "currentColor");
      p.setAttribute("stroke-width", "1.7");
      p.setAttribute("stroke-linejoin", "round");
      return [
        p
      ];
    }, doc);
  }
  function soleil(doc) {
    return svg((d) => {
      const coeur = d.createElementNS(SVG3, "circle");
      coeur.setAttribute("cx", "8");
      coeur.setAttribute("cy", "8");
      coeur.setAttribute("r", "3.1");
      coeur.setAttribute("fill", "currentColor");
      const rayons = d.createElementNS(SVG3, "circle");
      rayons.setAttribute("cx", "8");
      rayons.setAttribute("cy", "8");
      rayons.setAttribute("r", "6.2");
      rayons.setAttribute("fill", "none");
      rayons.setAttribute("stroke", "currentColor");
      rayons.setAttribute("stroke-width", "1.7");
      rayons.setAttribute("stroke-linecap", "round");
      rayons.setAttribute("stroke-dasharray", "1.2 3.67");
      return [
        coeur,
        rayons
      ];
    }, doc);
  }

  // src/adaptateurs/navigateur/module-theme-annexe.ts
  var CLASSE_BOUTON = "wm-retour__theme";
  function systemeEstSombre() {
    return globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  }
  function appliquer(doc, theme) {
    doc.body?.classList.toggle(CLASSE_SOMBRE, theme === "sombre");
  }
  function libelle(applique) {
    return destination(applique) === "sombre" ? "Sombre" : "Clair";
  }
  function poserLeTheme(doc, prefs) {
    const barre = doc.querySelector(".wm-retour");
    if (barre === null) return false;
    if (barre.querySelector(`.${CLASSE_BOUTON}`) !== null) return false;
    const rendre = () => {
      const t = themeApplique(prefs.theme(), systemeEstSombre());
      appliquer(doc, t);
      return t;
    };
    const bouton4 = doc.createElement("button");
    bouton4.type = "button";
    bouton4.className = `wm-retour__lien ${CLASSE_BOUTON}`;
    const habiller = () => {
      const t = rendre();
      const mot5 = libelle(t);
      bouton4.textContent = "";
      bouton4.appendChild(destination(t) === "sombre" ? lune(doc) : soleil(doc));
      bouton4.appendChild(doc.createTextNode(mot5));
      bouton4.setAttribute("aria-label", `Passer en th\xE8me ${mot5.toLowerCase()}`);
    };
    habiller();
    bouton4.addEventListener("click", () => {
      prefs.poserTheme(choixApresClic(prefs.theme(), systemeEstSombre()));
      habiller();
    });
    barre.appendChild(bouton4);
    return true;
  }

  // src/adaptateurs/navigateur/module-tw.ts
  var SANS_LIBELLE = "contenu sensible";
  function libelleDe(balise2) {
    for (const nom of [
      "data-wm-tw",
      "data-mot",
      "title"
    ]) {
      const lu3 = balise2.getAttribute(nom);
      if (lu3 !== null && lu3.trim() !== "") return lu3.trim();
    }
    return null;
  }
  var INTERDITS = "a, button, input, select, textarea, iframe, p, div, ul, ol, table, blockquote, h1, h2, h3, h4, h5, h6";
  function tientEnLigne(balise2) {
    return balise2.querySelector(INTERDITS) === null;
  }
  function poserEnLigne(doc, balise2) {
    const bouton4 = doc.createElement("button");
    bouton4.type = "button";
    bouton4.className = "wm-tw-mot";
    bouton4.setAttribute("aria-expanded", "false");
    bouton4.setAttribute("aria-label", "Passage masqu\xE9, afficher");
    const texte7 = doc.createElement("span");
    texte7.className = "wm-tw-mot__texte";
    texte7.setAttribute("aria-hidden", "true");
    while (balise2.firstChild !== null) texte7.appendChild(balise2.firstChild);
    bouton4.appendChild(texte7);
    let epingle = false;
    const montrer = (ouvert) => {
      bouton4.classList.toggle("wm-tw-mot--ouvert", ouvert);
      bouton4.setAttribute("aria-expanded", ouvert ? "true" : "false");
      texte7.setAttribute("aria-hidden", ouvert ? "false" : "true");
      if (ouvert) bouton4.removeAttribute("aria-label");
      else bouton4.setAttribute("aria-label", "Passage masqu\xE9, afficher");
    };
    bouton4.addEventListener("pointerenter", () => montrer(true));
    bouton4.addEventListener("pointerleave", () => montrer(epingle));
    bouton4.addEventListener("focus", () => montrer(true));
    bouton4.addEventListener("blur", () => montrer(epingle));
    bouton4.addEventListener("click", () => {
      epingle = !epingle;
      montrer(true);
    });
    return bouton4;
  }
  function poserLesAvertissements(doc) {
    const balises = doc.querySelectorAll(".postbody .content tw, .postbody .content .wm-tw-source");
    let pose = 0;
    for (const balise2 of Array.from(balises)) {
      if (balise2.closest(".wm-tw") !== null) continue;
      const libelle2 = libelleDe(balise2);
      if (libelle2 === null && tientEnLigne(balise2)) {
        balise2.replaceWith(poserEnLigne(doc, balise2));
        pose += 1;
        continue;
      }
      const mot5 = libelle2 ?? SANS_LIBELLE;
      const numero = `wm-tw-${pose + 1}-${Math.random().toString(36).slice(2, 7)}`;
      const bloc2 = doc.createElement("div");
      bloc2.className = "wm-tw";
      const tete = doc.createElement("div");
      tete.className = "wm-tw__tete";
      const bouton4 = doc.createElement("button");
      bouton4.type = "button";
      bouton4.className = "wm-tw__bouton";
      bouton4.textContent = "Afficher ce passage";
      bouton4.setAttribute("aria-expanded", "false");
      bouton4.setAttribute("aria-controls", numero);
      const etiquette = doc.createElement("span");
      etiquette.className = "wm-tw__mot";
      etiquette.textContent = mot5;
      const passage = doc.createElement("div");
      passage.className = "wm-tw__passage";
      passage.id = numero;
      passage.setAttribute("aria-hidden", "true");
      while (balise2.firstChild !== null) passage.appendChild(balise2.firstChild);
      tete.appendChild(bouton4);
      tete.appendChild(etiquette);
      bloc2.appendChild(tete);
      bloc2.appendChild(passage);
      bouton4.addEventListener("click", () => {
        const ouvert = bloc2.classList.toggle("wm-tw--ouvert");
        bouton4.setAttribute("aria-expanded", ouvert ? "true" : "false");
        passage.setAttribute("aria-hidden", ouvert ? "false" : "true");
        bouton4.textContent = ouvert ? "Masquer ce passage" : "Afficher ce passage";
      });
      balise2.replaceWith(bloc2);
      pose += 1;
    }
    return pose;
  }

  // src/adaptateurs/navigateur/module-profil.ts
  function identifiantDuProfil(adresse2) {
    const trouve = /\/u(\d+)(?:[a-z]*)?(?:[/?#]|$)/.exec(adresse2);
    if (trouve === null) return null;
    const n = Number(trouve[1]);
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  function sansLeLibelle(texte7) {
    return texte7.replace(/^[^:]*:\s*/, "").trim();
  }
  function champ3(racine, libelle2) {
    for (const dl of Array.from(racine.querySelectorAll("dl"))) {
      const dt = dl.querySelector("dt");
      if (dt === null) continue;
      const mot5 = dt.textContent?.replace(/\s*:\s*$/, "").trim().toLowerCase() ?? "";
      if (mot5 === libelle2.toLowerCase()) return dl.querySelector("dd");
    }
    return null;
  }
  var VIDE2 = /^[\s\u00a0]*[-–—]?[\s\u00a0]*$/;
  function rangerUnChamp(dl) {
    const valeur = dl.querySelector(".field_uneditable");
    if (valeur !== null && valeur.children.length === 0 && VIDE2.test(valeur.textContent ?? "")) {
      valeur.textContent = "\u2014";
      valeur.classList.add("wm-profil-page__vide");
    }
    for (const forme of Array.from(dl.querySelectorAll(".field_editable"))) {
      forme.classList.add("wm-profil-page__forme");
    }
    const dt = dl.querySelector("dt");
    if (dt === null) return;
    for (const n of Array.from(dt.childNodes)) {
      if (n.nodeType !== 3) continue;
      const texte7 = n.textContent ?? "";
      if (!texte7.includes("*")) continue;
      const avant = texte7.slice(0, texte7.indexOf("*"));
      const apres = texte7.slice(texte7.indexOf("*") + 1);
      const etoile = dt.ownerDocument.createElement("span");
      etoile.className = "wm-profil-page__requis";
      etoile.textContent = "*";
      etoile.setAttribute("title", "Champ obligatoire");
      n.replaceWith(dt.ownerDocument.createTextNode(avant), etoile, dt.ownerDocument.createTextNode(apres));
    }
  }
  function chiffre(doc, nombre2, mot5) {
    const li = doc.createElement("li");
    li.className = "wm-profil-page__chiffre";
    const b = doc.createElement("b");
    b.className = "wm-profil-page__nombre";
    b.textContent = nombre2;
    const s = doc.createElement("span");
    s.className = "wm-profil-page__mot";
    s.textContent = mot5;
    li.appendChild(b);
    li.appendChild(s);
    return li;
  }
  function bouton3(doc, adresse2, mot5, calme = false) {
    const a = doc.createElement("a");
    a.href = adresse2;
    a.className = "wm-profil-page__bouton" + (calme ? " wm-profil-page__bouton--calme" : "");
    a.textContent = mot5;
    return a;
  }
  function estLOngletDuProfil(mot5) {
    if (mot5 === null) return true;
    return mot5.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() === "profil";
  }
  function poserLeProfil(doc) {
    const gauche = doc.querySelector("#profile-advanced-left");
    const droite = doc.querySelector("#profile-advanced-right");
    if (gauche === null) return false;
    if (doc.querySelector(".wm-profil-page") !== null) return false;
    const identifiant = identifiantDuProfil(doc.location?.pathname ?? "");
    const page = doc.createElement("div");
    page.className = "wm-profil-page";
    const carte2 = doc.createElement("section");
    carte2.className = "wm-profil-page__carte";
    const avatar = droite?.querySelector(".mod-login-avatar img") ?? null;
    if (avatar !== null) {
      avatar.removeAttribute("style");
      avatar.classList.add("wm-profil-page__avatar");
      carte2.appendChild(avatar);
    }
    const ident = doc.createElement("div");
    ident.className = "wm-profil-page__ident";
    const tete = doc.createElement("div");
    tete.className = "wm-profil-page__tete";
    const titre2 = gauche.querySelector("#cp-main h1");
    const nom = doc.createElement("h1");
    nom.className = "wm-profil-page__nom";
    const source = droite?.querySelector(".h3 .usr_grp_clr") ?? titre2?.querySelector(".usr_grp_clr") ?? null;
    const colore = source === null ? null : source.cloneNode(true);
    if (colore !== null) nom.appendChild(colore);
    else nom.textContent = titre2?.textContent?.trim() ?? "";
    tete.appendChild(nom);
    const bloc2 = droite?.querySelector(".mod-login-rank") ?? null;
    if (bloc2 !== null) {
      const mot5 = sansLeLibelle(bloc2.textContent ?? "");
      const image3 = bloc2.querySelector("img");
      if (image3 !== null) {
        image3.classList.add("wm-profil-page__rang-image");
        tete.appendChild(image3);
      }
      if (mot5 !== "") {
        const rang = doc.createElement("span");
        rang.className = "wm-profil-page__rang";
        rang.textContent = mot5;
        tete.appendChild(rang);
      }
    }
    ident.appendChild(tete);
    const chiffres = doc.createElement("ul");
    chiffres.className = "wm-profil-page__chiffres";
    const messages2 = champ3(gauche, "Messages post\xE9s");
    if (messages2 !== null) {
      chiffres.appendChild(chiffre(doc, messages2.textContent?.trim() ?? "", "messages"));
    }
    const inscription = champ3(gauche, "Date d'inscription");
    if (inscription !== null) {
      chiffres.appendChild(chiffre(doc, inscription.textContent?.trim() ?? "", "inscrit\xB7e le"));
    }
    const badges2 = droite?.querySelectorAll(".awards_module .award") ?? [];
    if (badges2.length > 0) {
      chiffres.appendChild(chiffre(doc, String(badges2.length), "badges"));
    }
    if (chiffres.children.length > 0) ident.appendChild(chiffres);
    if (badges2.length > 0) {
      const liste3 = doc.createElement("ul");
      liste3.className = "wm-profil-page__badges";
      for (const b of Array.from(badges2)) {
        const li = doc.createElement("li");
        li.appendChild(b);
        liste3.appendChild(li);
      }
      ident.appendChild(liste3);
    }
    const actions = doc.createElement("div");
    actions.className = "wm-profil-page__actions";
    if (identifiant !== null) {
      actions.appendChild(bouton3(doc, `/privmsg?mode=post&u=${identifiant}`, "Envoyer un message"));
    }
    const pseudo = colore?.textContent?.trim() ?? "";
    if (pseudo !== "") {
      actions.appendChild(bouton3(doc, `/spa/${encodeURIComponent(pseudo)}`, "Voir ses messages", true));
      actions.appendChild(bouton3(doc, `/sta/${encodeURIComponent(pseudo)}`, "Ses sujets", true));
    }
    if (actions.children.length > 0) ident.appendChild(actions);
    carte2.appendChild(ident);
    page.appendChild(carte2);
    const principal = doc.createElement("div");
    principal.className = "wm-profil-page__principal";
    const onglets = Array.from(gauche.querySelectorAll("#tabs li"));
    let ongletOuvert = onglets.length === 0 ? null : "";
    if (onglets.length > 0) {
      const barre = doc.createElement("nav");
      barre.setAttribute("aria-label", "Les pages de ce profil");
      const ul = doc.createElement("ul");
      ul.className = "wm-profil-page__onglets";
      for (const li of onglets) {
        const a = li.querySelector("a");
        if (a === null) continue;
        const courant = li.classList.contains("activetab");
        const lien3 = doc.createElement("a");
        const vise = a.getAttribute("href") ?? "#";
        lien3.href = courant && vise === "#" && identifiant !== null ? `/u${identifiant}` : vise;
        lien3.className = "wm-onglet" + (courant ? " wm-onglet--actif" : "");
        const mot5 = doc.createElement("span");
        mot5.className = "wm-onglet__mot";
        mot5.textContent = a.textContent?.trim() ?? "";
        lien3.appendChild(mot5);
        if (courant) {
          lien3.setAttribute("aria-current", "page");
          ongletOuvert = mot5.textContent;
        }
        const item = doc.createElement("li");
        item.appendChild(lien3);
        ul.appendChild(item);
      }
      barre.appendChild(ul);
      principal.appendChild(barre);
    }
    const panneau = doc.createElement("section");
    panneau.className = "wm-profil-page__panneau";
    const champs = gauche.querySelector("#profile-tab-field-profil");
    if (champs !== null) {
      const liste3 = doc.createElement("div");
      liste3.className = "wm-profil-page__champs";
      for (const dl of Array.from(champs.querySelectorAll("dl"))) {
        rangerUnChamp(dl);
        liste3.appendChild(dl);
      }
      panneau.appendChild(liste3);
    }
    const corps = gauche.querySelector("#cp-main");
    if (corps !== null) {
      if (titre2 !== null) {
        titre2.classList.add("wm-profil-page__titre");
        panneau.insertBefore(titre2, panneau.firstChild);
      }
      for (const enfant of Array.from(corps.children)) {
        if (enfant.tagName === "H1") continue;
        panneau.appendChild(enfant);
      }
      for (const faux of Array.from(panneau.querySelectorAll(".h3"))) {
        const vrai = doc.createElement("h2");
        vrai.className = "wm-profil-page__sous-titre";
        while (faux.firstChild !== null) vrai.appendChild(faux.firstChild);
        faux.replaceWith(vrai);
      }
    }
    principal.appendChild(panneau);
    page.appendChild(principal);
    if (identifiant !== null && estLOngletDuProfil(ongletOuvert)) {
      const jeu = doc.createElement("section");
      jeu.className = "wm-profil-page__jeu";
      jeu.dataset.wmMembre = String(identifiant);
      jeu.hidden = true;
      principal.appendChild(jeu);
    }
    gauche.replaceWith(page);
    return true;
  }

  // src/adaptateurs/navigateur/supabase.ts
  var RefusSupabase = class extends Error {
    code;
    statut;
    constructor(code, statut) {
      super(code), this.code = code, this.statut = statut;
      this.name = "RefusSupabase";
    }
  };
  function codeDuRefus(corps, statut) {
    if (typeof corps === "object" && corps !== null) {
      const m = corps.message;
      if (typeof m === "string") {
        const mot5 = m.match(/[A-Z_]{4,}/);
        if (mot5 !== null) return mot5[0];
      }
    }
    return `HTTP_${statut}`;
  }
  async function appeler(acces, fonction, p) {
    const reponse = await fetch(`${acces.url}/rest/v1/rpc/${fonction}`, {
      method: "POST",
      credentials: "omit",
      headers: {
        "apikey": acces.clePubliable,
        "Authorization": `Bearer ${acces.clePubliable}`,
        "Content-Type": "application/json",
        //  La réponse est une valeur, pas une collection : sans ça
        //  PostgREST l'enveloppe dans un tableau d'une ligne.
        "Accept": "application/json"
      },
      body: JSON.stringify({
        p
      })
    });
    const corps = await reponse.json().catch(() => null);
    if (!reponse.ok) throw new RefusSupabase(codeDuRefus(corps, reponse.status), reponse.status);
    return corps;
  }

  // src/navigateur/portes-du-profil.ts
  var sujet = (v) => typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;
  function portesDepuis(brut) {
    const o = brut;
    if (o === null || typeof o !== "object") return [];
    const portes = [];
    const pres = o.presentation;
    const p = sujet(pres?.sujet);
    if (p !== null) {
      portes.push({
        cle: "presentation",
        href: `/t${p}-`,
        nom: "Sa pr\xE9sentation",
        dit: pres?.validee === true ? "valid\xE9e" : "en cours de validation"
      });
    }
    const f = sujet(o.fiche);
    if (f !== null) {
      portes.push({
        cle: "fiche",
        href: `/t${f}-`,
        nom: "Sa fiche de liens",
        dit: "liens, RP, famille"
      });
    }
    const c = sujet(o.carte);
    if (c !== null) {
      portes.push({
        cle: "carte",
        href: `/t${c}-`,
        nom: "Sa carte dresseur",
        dit: "\xE9quipe, sac, badges"
      });
    }
    return portes;
  }

  // src/adaptateurs/navigateur/catalogue.ts
  function especesDepuis(donnees) {
    const vide = /* @__PURE__ */ new Map();
    if (typeof donnees !== "object" || donnees === null) return vide;
    const brut = donnees.especes;
    if (typeof brut !== "object" || brut === null) return vide;
    const index = /* @__PURE__ */ new Map();
    for (const [cle, valeur] of Object.entries(brut)) {
      const id = Number(cle);
      if (!Number.isInteger(id) || id <= 0) continue;
      if (typeof valeur !== "string" || valeur === "") continue;
      index.set(id, valeur);
    }
    return index;
  }

  // src/navigateur/surnom.ts
  var A_REMPLACER = new RegExp("[\\u0000-\\u001F\\u007F\\u00A0\\u2000-\\u200F\\u2028\\u2029\\u202F\\u205F\\u3000\\uFEFF]", "g");
  function surnomPropre(brut) {
    if (typeof brut !== "string") return null;
    const propre = brut.replace(A_REMPLACER, " ").replace(/\s+/g, " ").trim();
    return propre === "" ? null : propre;
  }
  function surnomAffiche(brut) {
    const propre = (surnomPropre(brut) ?? "").replace(/(?<!\.)\.$/, "").trim();
    const [premiere = "", ...reste] = [
      ...propre
    ];
    return premiere.toLocaleUpperCase("fr") + reste.join("");
  }

  // src/navigateur/carnet.ts
  function chiffre2(n) {
    const signe2 = n < 0 ? "-" : "";
    const entier8 = Math.abs(Math.trunc(n)).toString();
    let sortie = "";
    for (let i = 0; i < entier8.length; i += 1) {
      if (i > 0 && (entier8.length - i) % 3 === 0) sortie += "\u202F";
      sortie += entier8[i];
    }
    return signe2 + sortie;
  }

  // src/adaptateurs/navigateur/stockage.ts
  var StockageLocal = class {
    lire(cle) {
      return localStorage.getItem(cle);
    }
    ecrire(cle, valeur) {
      localStorage.setItem(cle, valeur);
    }
  };

  // src/adaptateurs/navigateur/plis.ts
  var stockage = new StockageLocal();

  // src/navigateur/carte-reglages.ts
  var FILTRES = [
    "tout",
    "ville",
    "palier1",
    "palier2",
    "palier3",
    "ligue"
  ];
  var VUES_DE_COLONNE = [
    "lieux",
    "activite"
  ];
  var TRIS = [
    "famille",
    "actifs"
  ];
  var REGLAGES_PAR_DEFAUT = {
    filtre: "tout",
    noms: true,
    nouveaux: true,
    activite: false,
    qui: false,
    monPalier: false,
    vue: "lieux",
    tri: "famille"
  };
  var parmi = (liste3, v) => typeof v === "string" && liste3.includes(v);
  function reglagesDepuis(brut) {
    if (brut === null) return REGLAGES_PAR_DEFAUT;
    let lu3;
    try {
      lu3 = JSON.parse(brut);
    } catch {
      return REGLAGES_PAR_DEFAUT;
    }
    if (typeof lu3 !== "object" || lu3 === null || Array.isArray(lu3)) return REGLAGES_PAR_DEFAUT;
    const o = lu3;
    const oui = (cle) => typeof o[cle] === "boolean" ? o[cle] : REGLAGES_PAR_DEFAUT[cle];
    return {
      filtre: parmi(FILTRES, o.filtre) ? o.filtre : REGLAGES_PAR_DEFAUT.filtre,
      noms: oui("noms"),
      nouveaux: oui("nouveaux"),
      activite: oui("activite"),
      qui: oui("qui"),
      monPalier: oui("monPalier"),
      vue: parmi(VUES_DE_COLONNE, o.vue) ? o.vue : REGLAGES_PAR_DEFAUT.vue,
      tri: parmi(TRIS, o.tri) ? o.tri : REGLAGES_PAR_DEFAUT.tri
    };
  }
  function texteDesReglages(r) {
    return JSON.stringify(r);
  }

  // src/navigateur/sprites.ts
  var STYLES_DE_SPRITE = [
    "forum",
    "retro",
    "gba-ds",
    "gen1",
    "gen2",
    "gen3",
    "gen4",
    "gen6",
    "gen9",
    "showdown"
  ];
  var STYLE_PAR_DEFAUT = "forum";
  var VARIANTE_CHROMATIQUE = "forum-chromatique";
  var BOUGE = /* @__PURE__ */ new Set([
    "rencontre",
    "fiche",
    "zone"
  ]);
  function estUnStyleDeSprite(valeur) {
    return STYLES_DE_SPRITE.includes(valeur);
  }
  var StyleInconnu = class extends Error {
    constructor(style) {
      super(`Style de sprite absent de la carte de couverture : \xAB ${style} \xBB.`);
      this.name = "StyleInconnu";
    }
  };
  var Sprites = class {
    carte;
    mouvementRefuse;
    constructor(carte2, mouvementRefuse = false) {
      this.carte = carte2;
      this.mouvementRefuse = mouvementRefuse;
    }
    /** Vrai si l'image doit être animée à cet endroit, dans ce style. */
    anime(style, ou) {
      if (this.mouvementRefuse) return false;
      const voulu = this.carte.styles[style];
      if (!voulu) throw new StyleInconnu(style);
      return voulu.anime && BOUGE.has(ou);
    }
    /** L'adresse complète, ou null si l'espèce n'est pas dans la carte —
     *  auquel cas l'appelant n'affiche rien plutôt qu'une image cassée. */
    /*  ── LE CHROMATIQUE N'EST PAS UN STYLE ──────────────────────────
    
          Il serait tentant d'ajouter « forum-chromatique » à
          `StyleDeSprite` : le dossier existe, la carte le connaît, une
          ligne suffirait.
    
          **CE SERAIT FAUX.** `StyleDeSprite` est ce que le JOUEUR CHOISIT
          dans ses préférences — `estUnStyleDeSprite` garde cette porte —
          et personne ne veut « tout le forum en chromatique ». L'éclat
          n'appartient pas au lecteur, il appartient à l'individu qu'on
          regarde.
    
          D'où un argument à part, et un seul style concerné : celui du
          forum. Les deux autres servent le Pokédex et la carte, où l'on
          montre l'espèce et pas l'individu. */
    adresse(especeId, style, ou, chromatique = false) {
      const voulu = this.carte.styles[chromatique && style === "forum" ? VARIANTE_CHROMATIQUE : style];
      if (!voulu) throw new StyleInconnu(chromatique ? VARIANTE_CHROMATIQUE : style);
      const entree = voulu.especes[String(especeId)];
      if (!entree) return null;
      const chemin = this.anime(style, ou) ? entree.source : entree.fige;
      return chemin.startsWith("assets/") ? chemin : `${this.carte.base}/${chemin}`;
    }
    /** L'illustration officielle, pour le SEUL endroit qui montre une
     *  espèce en grand : la fiche du Pokédex.
     *
     *  ── POURQUOI PAS LE SPRITE DE LA GRILLE ──────────────────────────
     *
     *  « comme l'image est bloquée, elle est pixellisée. Tu peux pas
     *  utiliser directement le png et pas le gif bloqué sur une
     *  image ? » — 3 décembre.
     *
     *  C'en EST un, de png : `outils/sprites.py` découpe la première
     *  image du gif d'Ultra-Soleil. Elle fait quatre-vingt-seize pixels
     *  de côté — juste ce qu'il faut dans une case de grille, trois
     *  fois trop peu dans un portrait.
     *
     *  ── CE QU'ON NE PROMET PAS ───────────────────────────────────────
     *
     *  `other/official-artwork` existe pour les espèces du dex
     *  national, formes régionales comprises (vérifié sur le commit
     *  épinglé). Il n'existe PAS pour les quatre fossiles de Galar que
     *  nous avons inventés, et c'est pour ça que l'appelant garde un
     *  repli : cette carte ne porte pas la liste de ce dossier, et la
     *  relever coûterait neuf cent cinquante-cinq requêtes pour quatre
     *  cas connus d'avance. */
    adresseEnGrand(especeId) {
      if (!Number.isSafeInteger(especeId) || especeId <= 0) return null;
      return `${this.carte.base}/other/official-artwork/${especeId}.png`;
    }
    /** L'adresse de la vignette d'un objet, ou `null`.
     *
     *  LES OBJETS SONT DÉJÀ DES PNG FIXES chez PokeAPI : rien à figer,
     *  rien à recopier chez nous. On ne garde que la carte de ce qui
     *  existe — `outils/sprites.py` la relève —, pour la même raison que
     *  pour les espèces : un repli `onerror` côté navigateur coûterait
     *  une requête ratée et un clignotement par vignette absente, chez
     *  chaque visiteur, à chaque page.
     *
     *  `sweet-apple` n'en a pas au commit épinglé, et c'est exactement le
     *  cas que cette carte permet de traiter sans le découvrir à l'écran. */
    adresseDObjet(slug2) {
      const base = this.carte.baseObjets;
      const connus = this.carte.objets?.slugs;
      if (base === void 0 || connus === void 0) return null;
      return connus.includes(slug2) ? `${base}/${slug2}.png` : null;
    }
    /** Le numéro d'espèce porté par une adresse déjà écrite — c'est ce qui
     *  permet de réécrire le sprite d'une fiche publiée, dont l'adresse est
     *  figée dans le message au moment où le joueur le poste. */
    especeDe(adresse2) {
      const m = /\/(\d+)\.(?:png|gif)(?:[?#].*)?$/.exec(adresse2);
      if (!m) return null;
      const id = Number(m[1]);
      return Number.isSafeInteger(id) && id > 0 ? id : null;
    }
  };

  // src/adaptateurs/navigateur/module-faune.ts
  function adresseDuSprite2(sprites, depot, especeId, style, ou = "pokedex") {
    if (sprites === null) return null;
    const chemin = sprites.adresse(especeId, style, ou);
    if (chemin === null) return null;
    return chemin.startsWith("http") ? chemin : `${depot}${chemin}`;
  }

  // src/adaptateurs/navigateur/module-tcard.ts
  var PLACES = 6;
  function caseDEquipe(doc, p, especes, types, decor) {
    const li = doc.createElement("li");
    li.className = "wm-tcard__pkmn";
    if (p === null) {
      li.classList.add("wm-tcard__pkmn--libre");
      const vide = doc.createElement("span");
      vide.className = "wm-tcard__sprite";
      const mot5 = doc.createElement("p");
      mot5.className = "wm-tcard__libre";
      mot5.textContent = "Place libre";
      li.append(vide, mot5);
      return li;
    }
    if (p.obscur) li.classList.add("wm-tcard__pkmn--obscur");
    const adresse2 = decor.depot === null || decor.sprites === null ? null : adresseDuSprite2(decor.sprites, decor.depot, p.especeId, decor.style, "trainer-card");
    if (adresse2 !== null) {
      const img = doc.createElement("img");
      img.className = "wm-tcard__sprite";
      img.src = adresse2;
      img.alt = "";
      img.loading = "lazy";
      li.append(img);
    } else {
      const vide = doc.createElement("span");
      vide.className = "wm-tcard__sprite";
      li.append(vide);
    }
    const nom = doc.createElement("p");
    nom.className = "wm-tcard__nom";
    const surnom = surnomAffiche(p.surnom);
    nom.textContent = surnom !== "" ? surnom : especes.get(p.especeId) ?? `N\xB0 ${p.especeId}`;
    const niveau = doc.createElement("p");
    niveau.className = "wm-tcard__niveau";
    niveau.textContent = p.enPension ? `niv. ${p.niveau} \xB7 en pension` : `niv. ${p.niveau}`;
    li.append(nom);
    if (surnom !== "") {
      const vrai = doc.createElement("p");
      vrai.className = "wm-tcard__espece";
      vrai.textContent = `(${especes.get(p.especeId) ?? `N\xB0 ${p.especeId}`})`;
      li.append(vrai);
    }
    li.append(niveau);
    if (p.obscur) {
      const marque = doc.createElement("p");
      marque.className = "wm-tcard__obscur";
      marque.textContent = "Obscur";
      li.append(marque);
    }
    const sesTypes = types.get(p.especeId) ?? [];
    if (sesTypes.length > 0) {
      const bloc2 = doc.createElement("p");
      bloc2.className = "wm-tcard__types";
      for (const t of sesTypes.slice(0, 2)) {
        const pastille2 = doc.createElement("span");
        pastille2.className = `wm-type wm-type--${t}`;
        pastille2.setAttribute("data-wm-type", t);
        pastille2.textContent = t.charAt(0).toUpperCase() + t.slice(1);
        bloc2.append(pastille2);
      }
      li.append(bloc2);
    }
    li.setAttribute("tabindex", "0");
    li.append(bulleDeLaCarte(doc, p, especes, sesTypes));
    return li;
  }
  function bulleDeLaCarte(doc, p, especes, sesTypes) {
    const espece = especes.get(p.especeId) ?? `N\xB0 ${p.especeId}`;
    const surnom = surnomAffiche(p.surnom);
    const bulle = doc.createElement("div");
    bulle.className = p.obscur ? "wm-infobulle wm-infobulle--obscur" : "wm-infobulle";
    bulle.setAttribute("role", "tooltip");
    const tete = doc.createElement("div");
    tete.className = "wm-infobulle__tete";
    const nom = doc.createElement("p");
    nom.className = "wm-infobulle__nom";
    nom.textContent = surnom === "" ? espece : surnom;
    const niveau = doc.createElement("span");
    niveau.className = "wm-infobulle__niveau";
    niveau.textContent = `Niv. ${p.niveau}`;
    tete.append(nom, niveau);
    bulle.append(tete);
    if (surnom !== "") {
      const dessous = doc.createElement("span");
      dessous.className = "wm-infobulle__espece";
      dessous.textContent = espece;
      bulle.append(dessous);
    }
    if (p.sexe === "m" || p.sexe === "f") {
      const signes = doc.createElement("div");
      signes.className = "wm-infobulle__signes";
      const signe2 = doc.createElement("span");
      signe2.className = "wm-infobulle__sexe";
      signe2.setAttribute("data-wm-sexe", p.sexe);
      signe2.title = p.sexe === "f" ? "Femelle" : "M\xE2le";
      signe2.textContent = p.sexe === "f" ? "\u2640" : "\u2642";
      signes.append(signe2);
      bulle.append(signes);
    }
    if (sesTypes.length > 0) {
      const liste3 = doc.createElement("ul");
      liste3.className = "wm-infobulle__types";
      for (const t of sesTypes.slice(0, 2)) {
        const li = doc.createElement("li");
        li.className = "wm-infobulle__type";
        li.setAttribute("data-wm-type", t);
        li.textContent = t.charAt(0).toUpperCase() + t.slice(1);
        liste3.append(li);
      }
      bulle.append(liste3);
    }
    if (nombre(p.pv) !== null && nombre(p.pvMax) !== null && p.pvMax > 0) {
      const pv = p.pv;
      const max = p.pvMax;
      const part = Math.max(0, Math.min(100, Math.round(pv / max * 100)));
      const ligne3 = doc.createElement("div");
      ligne3.className = "wm-infobulle__pv";
      const jauge2 = doc.createElement("span");
      jauge2.className = "wm-infobulle__jauge";
      const plein = doc.createElement("span");
      plein.style.width = `${part}%`;
      jauge2.append(plein);
      const chiffre3 = doc.createElement("span");
      chiffre3.className = "wm-infobulle__chiffre";
      chiffre3.textContent = p.auCombat === true ? `${pv}/${max} PV` : `${max} PV`;
      ligne3.append(jauge2, chiffre3);
      bulle.append(ligne3);
    }
    if (nombre(p.attaque) !== null && nombre(p.defense) !== null) {
      bulle.append(surtitre(doc, "Statistiques"), deuxStats(doc, [
        [
          "Attaque",
          p.attaque
        ],
        [
          "D\xE9fense",
          p.defense
        ]
      ]));
    }
    const attaques = (p.capacites ?? []).slice().sort((a, b) => a.position - b.position);
    if (attaques.length > 0) {
      const liste3 = doc.createElement("ul");
      liste3.className = "wm-infobulle__attaques";
      for (const c of attaques) {
        const li = doc.createElement("li");
        li.className = "wm-infobulle__attaque";
        const nomC = doc.createElement("span");
        nomC.textContent = c.nom;
        const droite = doc.createElement("span");
        const puissance = nombre(c.puissance);
        droite.textContent = puissance !== null && puissance > 0 ? String(puissance) : "Statut";
        li.append(nomC, droite);
        liste3.append(li);
      }
      bulle.append(surtitre(doc, "Attaques"), liste3);
    }
    const etoiles = nombre(p.etoiles);
    if (etoiles !== null) {
      const rang = doc.createElement("div");
      rang.className = "wm-infobulle__rang";
      const pastilles = doc.createElement("span");
      pastilles.className = "wm-infobulle__etoiles";
      const pleines = Math.max(0, Math.min(5, Math.round(etoiles)));
      pastilles.textContent = "\u2605".repeat(pleines) + "\u2606".repeat(5 - pleines);
      pastilles.setAttribute("role", "img");
      pastilles.setAttribute("aria-label", `${pleines} sur 5`);
      const mot5 = doc.createElement("span");
      mot5.className = "wm-infobulle__echelle";
      mot5.textContent = p.obscur ? "Purification" : "Bonheur";
      rang.append(pastilles, mot5);
      bulle.append(rang);
    }
    const etat = p.enPension ? "En pension" : p.obscur ? "Obscur" : "";
    if (etat !== "") {
      const mot5 = doc.createElement("span");
      mot5.className = "wm-infobulle__etat";
      mot5.textContent = etat;
      bulle.append(mot5);
    }
    return bulle;
  }
  function nombre(x) {
    if (typeof x === "number" && Number.isFinite(x)) return x;
    if (typeof x === "string" && x.trim() !== "" && Number.isFinite(Number(x))) {
      return Number(x);
    }
    return null;
  }
  function surtitre(doc, texte7) {
    const s = doc.createElement("span");
    s.className = "wm-infobulle__surtitre";
    s.textContent = texte7;
    return s;
  }
  function deuxStats(doc, lignes) {
    const bloc2 = doc.createElement("div");
    bloc2.className = "wm-infobulle__stats";
    for (const [nom, valeur] of lignes) {
      const ligne3 = doc.createElement("span");
      ligne3.className = "wm-infobulle__stat";
      const g2 = doc.createElement("span");
      g2.textContent = nom;
      const d = doc.createElement("span");
      d.textContent = String(valeur);
      ligne3.append(g2, d);
      bloc2.append(ligne3);
    }
    return bloc2;
  }
  function poserLEquipe(carte2, donnees, especes, types, decor) {
    const liste3 = carte2.querySelector("[data-wm-tcard-equipe]");
    if (liste3 === null) return;
    const doc = carte2.ownerDocument;
    const places2 = Array(PLACES).fill(null);
    for (const p of donnees.equipe) {
      const i = p.place !== null && p.place >= 1 && p.place <= PLACES ? p.place - 1 : places2.indexOf(null);
      if (i >= 0 && places2[i] === null) places2[i] = p;
    }
    liste3.replaceChildren(...places2.map((p) => caseDEquipe(doc, p, especes, types, decor)));
  }
  function typesDepuis(donnees) {
    const index = /* @__PURE__ */ new Map();
    if (typeof donnees !== "object" || donnees === null) return index;
    const fiches = donnees.fiches;
    if (typeof fiches !== "object" || fiches === null) return index;
    for (const [cle, v] of Object.entries(fiches)) {
      const id = Number(cle);
      const t = v.types;
      if (Number.isInteger(id) && Array.isArray(t)) {
        index.set(id, t.filter((x) => typeof x === "string"));
      }
    }
    return index;
  }
  async function lire2(racine, nom) {
    return await fetch(`${racine}${nom}`, {
      credentials: "omit"
    }).then((r) => r.ok ? r.json() : null).catch(() => null);
  }
  async function decorDesSprites(racineDesDonnees, depot, style) {
    const couverture = await lire2(racineDesDonnees, "sprites-couverture.json");
    return {
      depot,
      sprites: couverture === null ? null : new Sprites(couverture, false),
      style
    };
  }

  // src/navigateur/points-du-forum.ts
  function estLeCompteurDePoints(libelle2) {
    const mot5 = libelle2.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return /^\s*[p₽]?okedollars?\s*:?\s*$/.test(mot5);
  }

  // src/adaptateurs/navigateur/module-profil-jeu.ts
  var MARQUEUR6 = ".wm-profil-page__jeu[data-wm-membre]";
  async function lire3(racine, nom) {
    return await fetch(`${racine}${nom}`, {
      credentials: "omit"
    }).then((r) => r.ok ? r.json() : null).catch(() => null);
  }
  function chiffreDuJeu(doc, nombre2, mot5) {
    const li = doc.createElement("li");
    li.className = "wm-profil-page__chiffre";
    const b = doc.createElement("b");
    b.className = "wm-profil-page__nombre";
    b.textContent = nombre2;
    const s = doc.createElement("span");
    s.className = "wm-profil-page__mot";
    s.textContent = mot5;
    li.append(b, s);
    return li;
  }
  function direLeSolde(doc, solde) {
    for (const dl of doc.querySelectorAll(".wm-profil-page__champs dl")) {
      if (!estLeCompteurDePoints(dl.querySelector("dt")?.textContent ?? "")) continue;
      dl.classList.toggle("wm-profil-page__points", solde === null);
      const valeur = dl.querySelector(".field_uneditable") ?? dl.querySelector("dd");
      if (solde !== null && valeur !== null) valeur.textContent = pokedollars(solde);
    }
  }
  async function poserSonJeu(doc, acces, racineDesDonnees, decor) {
    direLeSolde(doc, null);
    const section = doc.querySelector(MARQUEUR6);
    if (section === null) return false;
    const forumUserId = Number(section.dataset.wmMembre);
    if (!Number.isInteger(forumUserId) || forumUserId <= 0) return false;
    const brut = await appeler(acces, "carte_dresseur", {
      forumUserId
    }).catch(() => null);
    if (brut === null || typeof brut !== "object") return false;
    const d = brut;
    direLeSolde(doc, d.pokedollars);
    const [especesBrut, typesBrut] = await Promise.all([
      lire3(racineDesDonnees, "especes.json"),
      lire3(racineDesDonnees, "especes-fiches.json")
    ]);
    const titre2 = doc.createElement("h2");
    titre2.className = "wm-profil-page__titre";
    titre2.textContent = "Son jeu";
    const chiffres = doc.createElement("ul");
    chiffres.className = "wm-profil-page__chiffres wm-profil-page__chiffres--jeu";
    chiffres.append(chiffreDuJeu(doc, d.palier === null ? "\u2014" : String(d.palier), "palier"), chiffreDuJeu(doc, chiffre2(d.pokedollars), "pok\xE9dollars"), chiffreDuJeu(doc, String(d.badges.length), "badges gagn\xE9s"));
    const mot5 = doc.createElement("p");
    mot5.className = "wm-profil-page__surtitre";
    mot5.textContent = "Son \xE9quipe";
    const liste3 = doc.createElement("ul");
    liste3.className = "wm-tcard__equipe";
    liste3.setAttribute("data-wm-tcard-equipe", "");
    section.replaceChildren(titre2, chiffres, mot5, liste3);
    poserLEquipe(
      section,
      d,
      especesDepuis(especesBrut),
      typesDepuis(typesBrut),
      //  18 novembre : « quand je vais voir le profil de Jake, Son jeu
      //  s'affiche, mais son Goupix, l'image ne s'affiche pas ». Les deux
      //  passent par `poserLEquipe`, donc par la même adresse de sprite —
      //  elle était fausse pour les deux.
      decor
    );
    section.hidden = false;
    return true;
  }
  async function poserLesPortes(doc, acces) {
    const section = doc.querySelector(MARQUEUR6);
    const actions = doc.querySelector(".wm-profil-page__actions");
    if (section === null || actions === null) return false;
    if (doc.querySelector(".wm-profil-page__portes") !== null) return false;
    const forumUserId = Number(section.dataset.wmMembre);
    if (!Number.isInteger(forumUserId) || forumUserId <= 0) return false;
    const portes = portesDepuis(await appeler(acces, "portes_du_profil", {
      forumUserId
    }).catch(() => null));
    if (portes.length === 0) return false;
    const bloc2 = doc.createElement("nav");
    bloc2.className = "wm-profil-page__portes";
    bloc2.setAttribute("aria-label", "Ses sujets");
    for (const p of portes) {
      const a = doc.createElement("a");
      a.className = `wm-profil-page__porte wm-profil-page__porte--${p.cle}`;
      a.href = p.href;
      const nom = doc.createElement("span");
      nom.className = "wm-profil-page__porte-nom";
      nom.textContent = p.nom;
      const dit = doc.createElement("span");
      dit.className = "wm-profil-page__porte-dit";
      dit.textContent = p.dit;
      a.append(nom, dit);
      bloc2.append(a);
    }
    actions.before(bloc2);
    return true;
  }

  // src/navigateur/infobulle.ts
  function comptesDeLaPage(hrefs) {
    const vus = /* @__PURE__ */ new Set();
    for (const href of hrefs) {
      const m = /^\/u(\d{1,9})(?:[a-z].*)?$/.exec(href);
      if (m === null) continue;
      const n = Number(m[1]);
      if (n > 0) vus.add(n);
    }
    return [
      ...vus
    ];
  }
  function faitsDepuis(brut) {
    const par = /* @__PURE__ */ new Map();
    if (!Array.isArray(brut)) return par;
    for (const ligne3 of brut) {
      if (typeof ligne3 !== "object" || ligne3 === null) continue;
      const o = ligne3;
      const id = o.forumUserId;
      const palier = o.palier;
      const badges2 = o.badges;
      if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) continue;
      if (typeof palier !== "number" || !Number.isInteger(palier)) continue;
      if (typeof badges2 !== "number" || !Number.isInteger(badges2) || badges2 < 0) continue;
      par.set(id, {
        forumUserId: id,
        palier,
        badges: badges2
      });
    }
    return par;
  }
  function badges(n) {
    if (n <= 0) return "aucun badge";
    return n === 1 ? "1 badge" : `${n} badges`;
  }
  function messages(n) {
    if (n <= 0) return "aucun message";
    return n === 1 ? "1 message" : `${n} messages`;
  }
  function ligneDuJeu(fait, nbMessages) {
    const bouts = [];
    if (fait !== void 0) {
      bouts.push(`palier ${fait.palier}`, badges(fait.badges));
    }
    if (nbMessages !== null && Number.isFinite(nbMessages)) {
      bouts.push(messages(nbMessages));
    }
    return bouts.join(" \xB7 ");
  }
  function messagesDepuis(texte7) {
    if (typeof texte7 !== "string") return null;
    const m = /(\d[\d   ]*)/.exec(texte7);
    if (m === null) return null;
    const n = Number(m[1].replace(/[  \s]/g, ""));
    return Number.isFinite(n) ? n : null;
  }

  // src/adaptateurs/navigateur/module-infobulle.ts
  var BULLE = "wm-bulle";
  var CHIFFRES = "wm-bulle__chiffres";
  var MESSAGES = "wm-bulle__messages";
  function compteDeLaBulle(bulle) {
    for (const a of bulle.querySelectorAll("a[href]")) {
      const href = a.getAttribute("href") ?? "";
      const [n] = comptesDeLaPage([
        href
      ]);
      if (n !== void 0) return n;
    }
    return null;
  }
  function remplir(bulle, faits) {
    const ou = bulle.querySelector(`.${CHIFFRES}`);
    if (ou === null) return false;
    const compte = compteDeLaBulle(bulle);
    const fait = compte === null ? void 0 : faits.get(compte);
    const nb = messagesDepuis(bulle.querySelector(`.${MESSAGES}`)?.textContent ?? null);
    const ligne3 = ligneDuJeu(fait, nb);
    ou.textContent = ligne3;
    ou.hidden = ligne3 === "";
    return ligne3 !== "";
  }
  function bullesOuvertes(doc) {
    return [
      ...doc.querySelectorAll(`.${BULLE}`)
    ];
  }
  function poserLInfobulle(r) {
    const { doc } = r;
    let faits = /* @__PURE__ */ new Map();
    const observateur = new MutationObserver((lots) => {
      for (const lot of lots) {
        for (const n\u0153ud of lot.addedNodes) {
          if (!(n\u0153ud instanceof Element)) continue;
          if (n\u0153ud.classList.contains(BULLE)) remplir(n\u0153ud, faits);
          for (const b of n\u0153ud.querySelectorAll(`.${BULLE}`)) remplir(b, faits);
        }
      }
    });
    observateur.observe(doc.body, {
      childList: true,
      subtree: true
    });
    const comptes = comptesDeLaPage([
      ...doc.querySelectorAll("a[href]")
    ].map((a) => a.getAttribute("href") ?? ""));
    if (comptes.length === 0) return () => observateur.disconnect();
    r.demander(comptes).then((brut) => {
      faits = faitsDepuis(brut);
      for (const b of bullesOuvertes(doc)) remplir(b, faits);
    }).catch(() => {
    });
    return () => observateur.disconnect();
  }

  // src/navigateur/smileys.ts
  var SMILEYS = [
    "\u{1F60A}",
    "\u{1F604}",
    "\u{1F601}",
    "\u{1F970}",
    "\u{1F60D}",
    "\u{1F609}",
    "\u{1F60E}",
    "\u{1F929}",
    "\u{1F973}",
    "\u{1F607}",
    "\u{1F917}",
    "\u{1F60C}",
    "\u{1F602}",
    "\u{1F605}",
    "\u{1F979}",
    "\u{1F622}",
    "\u{1F62E}",
    "\u{1F914}",
    "\u{1F60F}",
    "\u{1F608}",
    "\u2764\uFE0F",
    "\u{1F496}",
    "\u2728",
    "\u{1F31F}",
    "\u{1F389}",
    "\u{1F38A}",
    "\u{1F525}",
    "\u{1F319}",
    "\u{1F338}",
    "\u{1F340}",
    "\u{1F44B}",
    "\u{1F44F}",
    "\u{1F64C}",
    "\u{1F4AA}",
    "\u{1F64F}",
    "\u{1F440}",
    "\u26A1",
    "\u{1F30A}",
    "\u{1F342}",
    "\u2744\uFE0F"
  ];

  // src/adaptateurs/navigateur/barre-de-balises.ts
  var BALISES = [
    {
      mot: "Gras",
      dessin: `<text x="8" y="12.2" text-anchor="middle" font-size="12" font-family="Georgia, serif" font-weight="700">B</text>`,
      ouvre: "<b>",
      ferme: "</b>"
    },
    {
      mot: "Ital.",
      dessin: `<text x="8" y="12.2" text-anchor="middle" font-size="12" font-family="Georgia, serif" font-style="italic" font-weight="600">I</text>`,
      titre: "Italique",
      ouvre: "<i>",
      ferme: "</i>"
    },
    {
      mot: "Soulig.",
      dessin: `<text x="8" y="12.2" text-anchor="middle" font-size="12" font-family="Georgia, serif" font-weight="600">U</text><rect x="4" y="13.2" width="8" height="1.3" rx=".65"/>`,
      titre: "Soulign\xE9",
      ouvre: "<u>",
      ferme: "</u>"
    },
    {
      mot: "Barr\xE9",
      dessin: `<text x="8" y="12.2" text-anchor="middle" font-size="12" font-family="Georgia, serif" font-weight="600">S</text><rect x="3" y="8" width="10" height="1.3" rx=".65"/>`,
      ouvre: "<s>",
      ferme: "</s>"
    },
    {
      mot: "Indice",
      dessin: `<text x="6" y="11" text-anchor="middle" font-size="10" font-family="Georgia, serif">x</text><text x="12" y="14" text-anchor="middle" font-size="7" font-family="Georgia, serif">2</text>`,
      ouvre: "<sub>",
      ferme: "</sub>",
      groupe: true
    },
    {
      mot: "Exposant",
      dessin: `<text x="6" y="12" text-anchor="middle" font-size="10" font-family="Georgia, serif">x</text><text x="12" y="6" text-anchor="middle" font-size="7" font-family="Georgia, serif">2</text>`,
      ouvre: "<sup>",
      ferme: "</sup>"
    },
    {
      mot: "Gauche",
      dessin: `<rect x="2" y="3" width="12" height="1.8" rx=".9"/><rect x="2" y="7.1" width="8" height="1.8" rx=".9"/><rect x="2" y="11.2" width="11" height="1.8" rx=".9"/>`,
      titre: "Align\xE9 \xE0 gauche",
      ouvre: `<div style="text-align:left">`,
      ferme: "</div>",
      groupe: true
    },
    {
      mot: "Centr\xE9",
      dessin: `<rect x="2" y="3" width="12" height="1.8" rx=".9"/><rect x="4" y="7.1" width="8" height="1.8" rx=".9"/><rect x="2.5" y="11.2" width="11" height="1.8" rx=".9"/>`,
      ouvre: `<div style="text-align:center">`,
      ferme: "</div>"
    },
    {
      mot: "Droite",
      dessin: `<rect x="2" y="3" width="12" height="1.8" rx=".9"/><rect x="6" y="7.1" width="8" height="1.8" rx=".9"/><rect x="3" y="11.2" width="11" height="1.8" rx=".9"/>`,
      titre: "Align\xE9 \xE0 droite",
      ouvre: `<div style="text-align:right">`,
      ferme: "</div>"
    },
    {
      mot: "Justifi\xE9",
      dessin: `<rect x="2" y="3" width="12" height="1.8" rx=".9"/><rect x="2" y="7.1" width="12" height="1.8" rx=".9"/><rect x="2" y="11.2" width="12" height="1.8" rx=".9"/>`,
      ouvre: `<div style="text-align:justify">`,
      ferme: "</div>"
    },
    {
      mot: "Liste",
      dessin: `<circle cx="3" cy="4" r="1.3"/><circle cx="3" cy="8" r="1.3"/><circle cx="3" cy="12" r="1.3"/><rect x="6" y="3.1" width="8" height="1.8" rx=".9"/><rect x="6" y="7.1" width="8" height="1.8" rx=".9"/><rect x="6" y="11.1" width="8" height="1.8" rx=".9"/>`,
      ouvre: "<ul><li>",
      ferme: "</li></ul>",
      groupe: true
    },
    {
      mot: "Liste n\xB0",
      dessin: `<text x="2.6" y="5.6" font-size="5.4" font-family="Georgia, serif">1</text><text x="2.6" y="10" font-size="5.4" font-family="Georgia, serif">2</text><text x="2.6" y="14.4" font-size="5.4" font-family="Georgia, serif">3</text><rect x="6.5" y="3.1" width="7.5" height="1.8" rx=".9"/><rect x="6.5" y="7.1" width="7.5" height="1.8" rx=".9"/><rect x="6.5" y="11.1" width="7.5" height="1.8" rx=".9"/>`,
      titre: "Liste ordonn\xE9e",
      ouvre: "<ol><li>",
      ferme: "</li></ol>"
    },
    {
      mot: "Citation",
      dessin: `<path d="M6.4 3.2C4 4.3 2.6 6.2 2.6 8.6c0 2.3 1.2 3.9 3 3.9 1.5 0 2.6-1.1 2.6-2.5 0-1.4-1-2.4-2.3-2.4-.3 0-.5 0-.7.1.3-1.1 1.2-2.1 2.5-2.8zm7 0c-2.4 1.1-3.8 3-3.8 5.4 0 2.3 1.2 3.9 3 3.9 1.5 0 2.6-1.1 2.6-2.5 0-1.4-1-2.4-2.3-2.4-.3 0-.5 0-.7.1.3-1.1 1.2-2.1 2.5-2.8z"/>`,
      titre: "Citer",
      ouvre: "<blockquote>",
      ferme: "</blockquote>",
      groupe: true
    },
    {
      mot: "Code",
      dessin: `<path d="M5.6 3.6 1.8 8l3.8 4.4M10.4 3.6 14.2 8l-3.8 4.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
      ouvre: "<code>",
      ferme: "</code>"
    },
    {
      mot: "Ligne",
      dessin: `<rect x="1.5" y="7.2" width="13" height="1.6" rx=".8"/>`,
      titre: "Ins\xE9rer une ligne",
      ouvre: "<hr />",
      ferme: ""
    },
    {
      mot: "Tableau",
      dessin: `<rect x="1.8" y="3.2" width="12.4" height="9.6" rx="1.2" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M1.8 6.6h12.4M8 6.6v6.2" stroke="currentColor" stroke-width="1.2" fill="none"/>`,
      titre: "Ins\xE9rer un tableau",
      ouvre: "<table><tr><td>",
      ferme: "</td><td></td></tr><tr><td></td><td></td></tr></table>"
    },
    {
      mot: "Lien",
      dessin: `<path d="M6.6 9.4a2.8 2.8 0 0 0 4 0l2.2-2.2a2.8 2.8 0 1 0-4-4l-1 1M9.4 6.6a2.8 2.8 0 0 0-4 0L3.2 8.8a2.8 2.8 0 1 0 4 4l1-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/>`,
      titre: "Ins\xE9rer un lien",
      ouvre: `<a href="">`,
      ferme: "</a>",
      demande: "lien",
      groupe: true
    },
    {
      mot: "Image",
      dessin: `<rect x="1.8" y="3.2" width="12.4" height="9.6" rx="1.2" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="5.6" cy="6.4" r="1.1"/><path d="M2.6 11.6 6 8.6l2.4 2.1 2.3-2 2.7 2.4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
      titre: "Ins\xE9rer une image",
      ouvre: `<img src="`,
      ferme: `" />`,
      demande: "image"
    }
  ];
  var TAILLES = [
    "9",
    "10",
    "12",
    "14",
    "18",
    "24"
  ];
  var POLICES = [
    "Arial",
    "Comic Sans MS",
    "Courier New",
    "Georgia",
    "Impact",
    "Times New Roman",
    "Trebuchet MS",
    "Verdana"
  ];
  function adresseDeLien(brut) {
    const propre = brut.trim();
    if (propre === "") return "";
    if (/^(javascript|data|vbscript):/i.test(propre)) return "";
    const avec = /^(https?:\/\/|\/|#|mailto:)/i.test(propre) ? propre : `https://${propre}`;
    return avec.replace(/"/g, "&quot;");
  }
  function lu(z) {
    return (z.innerText ?? z.textContent ?? "").replace(/ /g, " ");
  }
  function zoneRiche(doc, z) {
    let gardee = null;
    const dedans = (sel) => sel !== null && sel.rangeCount > 0 && sel.anchorNode !== null && z.contains(sel.anchorNode);
    return {
      element: z,
      focus: () => z.focus(),
      entourer(ouvre, ferme) {
        z.focus();
        const sel = doc.getSelection();
        if (sel !== null && dedans(sel)) {
          const choisi = sel.toString();
          if (doc.execCommand("insertText", false, ouvre + choisi + ferme)) {
            if (choisi === "" && sel.rangeCount > 0) {
              const r = sel.getRangeAt(0);
              const ou = r.startOffset - ferme.length;
              if (ou >= 0) {
                r.setStart(r.startContainer, ou);
                r.collapse(true);
                sel.removeAllRanges();
                sel.addRange(r);
              }
            }
            return;
          }
        }
        z.textContent = lu(z) + ouvre + ferme;
        z.dispatchEvent(new InputEvent("input", {
          bubbles: true
        }));
      },
      garderLaSelection() {
        const sel = doc.getSelection();
        gardee = dedans(sel) ? sel.getRangeAt(0).cloneRange() : null;
      },
      rendreLaSelection() {
        z.focus();
        if (gardee === null) return;
        const sel = doc.getSelection();
        if (sel === null) return;
        sel.removeAllRanges();
        sel.addRange(gardee);
      },
      retirerLesBalises() {
        z.focus();
        const sel = doc.getSelection();
        if (!dedans(sel)) return;
        const choisi = sel.toString();
        if (choisi === "") return;
        doc.execCommand("insertText", false, choisi.replace(/<\/?[a-z][^>]*>/gi, ""));
      }
    };
  }
  function el8(doc, balise2, classe = "", texte7 = "") {
    const e = doc.createElement(balise2);
    if (classe !== "") e.className = classe;
    if (texte7 !== "") e.textContent = texte7;
    return e;
  }
  function icone2(doc, dessin) {
    const svg2 = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg2.setAttribute("viewBox", "0 0 16 16");
    svg2.setAttribute("aria-hidden", "true");
    svg2.setAttribute("focusable", "false");
    svg2.innerHTML = dessin;
    return svg2;
  }
  function petitBouton(doc, texte7, clic, classe) {
    const b = el8(doc, "button", classe, texte7);
    b.type = "button";
    b.addEventListener("click", clic);
    return b;
  }
  function menu(doc, zone, intitule, dessin, valeurs, balises, suffixePx = false) {
    const boite = el8(doc, "span", "wmf-form__outil");
    boite.appendChild(icone2(doc, dessin));
    const m = el8(doc, "select", "wmf-form__outil-menu");
    m.title = intitule;
    m.setAttribute("aria-label", intitule);
    m.appendChild(el8(doc, "option", "", intitule));
    for (const v of valeurs) {
      const o = el8(doc, "option", "", suffixePx ? `${v} px` : v);
      o.value = v;
      m.appendChild(o);
    }
    m.addEventListener("mousedown", () => zone.garderLaSelection());
    m.addEventListener("change", () => {
      if (m.value === "") return;
      zone.rendreLaSelection();
      const [ouvre, ferme] = balises(m.value);
      zone.entourer(ouvre, ferme);
      m.selectedIndex = 0;
    });
    boite.appendChild(m);
    return boite;
  }
  function ouvrirLAdresse(doc, zone, barre, b) {
    const existant = barre.nextElementSibling;
    if (existant !== null && existant.classList.contains("wmf-form__lien")) {
      existant.remove();
      return;
    }
    zone.garderLaSelection();
    const boite = el8(doc, "div", "wmf-form__lien");
    const champ4 = el8(doc, "input", "inputbox");
    champ4.type = "url";
    champ4.placeholder = "https://\u2026";
    const pourLImage = b.demande === "image";
    champ4.setAttribute("aria-label", pourLImage ? "L'adresse de l'image" : "L'adresse du lien");
    const fermer = () => {
      boite.remove();
      zone.focus();
    };
    const poser = () => {
      const ou = adresseDeLien(champ4.value);
      if (ou === "") {
        champ4.focus();
        return;
      }
      boite.remove();
      zone.rendreLaSelection();
      if (pourLImage) zone.entourer(`<img src="${ou}" />`, "");
      else zone.entourer(`<a href="${ou}">`, "</a>");
    };
    champ4.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        poser();
      } else if (e.key === "Escape") {
        e.preventDefault();
        fermer();
      }
    });
    boite.append(champ4, petitBouton(doc, pourLImage ? "Poser l'image" : "Poser le lien", poser, "button2 wmf-form__poser"), petitBouton(doc, "Annuler", fermer, "button2 wmf-form__annuler"));
    barre.after(boite);
    champ4.focus();
  }
  function boutonDesSmileys(doc, zone, barre) {
    const bouton4 = el8(doc, "button", "wmf-form__balise");
    bouton4.type = "button";
    bouton4.title = "Ins\xE9rer un smiley";
    bouton4.setAttribute("aria-label", "Ins\xE9rer un smiley");
    bouton4.setAttribute("aria-expanded", "false");
    bouton4.appendChild(icone2(doc, `<circle cx="8" cy="8" r="6.2" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="5.8" cy="6.6" r="1"/><circle cx="10.2" cy="6.6" r="1"/><path d="M5.2 9.8c.7 1.100 1.700 1.600 2.800 1.600s2.100-.5 2.800-1.600" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/>`));
    const fermer = () => {
      barre.querySelector(".wmf-form__smileys")?.remove();
      bouton4.setAttribute("aria-expanded", "false");
    };
    bouton4.addEventListener("mousedown", (e) => e.preventDefault());
    bouton4.addEventListener("click", () => {
      if (bouton4.getAttribute("aria-expanded") === "true") return fermer();
      const planche = el8(doc, "div", "wmf-form__smileys");
      planche.setAttribute("role", "group");
      planche.setAttribute("aria-label", "Les smileys");
      for (const s of SMILEYS) {
        const b = el8(doc, "button", "wmf-form__smiley", s);
        b.type = "button";
        b.setAttribute("aria-label", `Ajouter ${s}`);
        b.addEventListener("mousedown", (e) => e.preventDefault());
        b.addEventListener("click", () => zone.entourer(s, ""));
        planche.appendChild(b);
      }
      planche.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        fermer();
        bouton4.focus();
      });
      barre.appendChild(planche);
      bouton4.setAttribute("aria-expanded", "true");
    });
    return bouton4;
  }
  function poserLaBarreDeBalises(doc, zone) {
    const barre = el8(doc, "div", "wmf-form__balises");
    barre.setAttribute("role", "group");
    barre.setAttribute("aria-label", "Mettre en forme le texte");
    const separateur = () => {
      const trait = el8(doc, "span", "wmf-form__balises-trait");
      trait.setAttribute("aria-hidden", "true");
      barre.appendChild(trait);
    };
    for (const b of BALISES) {
      if (b.groupe === true) separateur();
      const nom = b.titre ?? b.mot;
      const bouton4 = el8(doc, "button", "wmf-form__balise");
      bouton4.type = "button";
      bouton4.title = nom;
      bouton4.setAttribute("aria-label", nom);
      bouton4.appendChild(icone2(doc, b.dessin));
      bouton4.addEventListener("mousedown", (e) => e.preventDefault());
      bouton4.addEventListener("click", b.demande === void 0 ? () => zone.entourer(b.ouvre, b.ferme) : () => ouvrirLAdresse(doc, zone, barre, b));
      barre.appendChild(bouton4);
    }
    barre.appendChild(boutonDesSmileys(doc, zone, barre));
    barre.appendChild(menu(
      doc,
      zone,
      "Taille",
      //  police dans tous les éditeurs, y compris celui de Forumactif.
      `<text x="1" y="13" font-size="8" font-family="Georgia, serif">A</text><text x="7" y="13" font-size="13" font-family="Georgia, serif">A</text>`,
      TAILLES,
      (v) => [
        `<span style="font-size:${v}px">`,
        "</span>"
      ],
      true
    ));
    barre.appendChild(menu(doc, zone, "Police", `<text x="8" y="13" text-anchor="middle" font-size="13" font-family="Georgia, serif">Aa</text>`, POLICES, (v) => [
      `<span style="font-family:${v}">`,
      "</span>"
    ]));
    const couleur = el8(doc, "input", "wmf-form__couleur");
    couleur.type = "color";
    couleur.value = "#275e7a";
    couleur.title = "Couleur";
    couleur.setAttribute("aria-label", "Couleur du texte");
    couleur.addEventListener("mousedown", () => zone.garderLaSelection());
    couleur.addEventListener("change", () => {
      zone.rendreLaSelection();
      zone.entourer(`<span style="color:${couleur.value}">`, "</span>");
    });
    barre.appendChild(couleur);
    separateur();
    const propre = el8(doc, "button", "wmf-form__balise");
    propre.type = "button";
    propre.title = "Supprimer le formatage du texte";
    propre.setAttribute("aria-label", "Supprimer le formatage du texte");
    propre.appendChild(icone2(doc, `<path d="M6.2 12.6 2.4 8.8a1.4 1.4 0 0 1 0-2l4.9-4.9a1.4 1.4 0 0 1 2 0l3.8 3.8a1.4 1.4 0 0 1 0 2l-5.6 5.6z" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M6.2 12.6h7.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/>`));
    propre.addEventListener("mousedown", (e) => e.preventDefault());
    propre.addEventListener("click", () => zone.retirerLesBalises());
    barre.appendChild(propre);
    return barre;
  }

  // src/adaptateurs/navigateur/module-pre-lien.ts
  var ID2 = "wm-prelien";
  var BALISEES = /* @__PURE__ */ new Set([
    "h-texte",
    "m-texte",
    "caractere",
    "attentes"
  ]);
  var ADRESSES = /* @__PURE__ */ new Set([
    "avatar",
    "p-image",
    "m-image"
  ]);
  function memePreLien(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  function el9(doc, balise2, classe, texte7) {
    const e = doc.createElement(balise2);
    if (classe !== "") e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  var HORS_APERCU = "script, iframe, object, embed, link, meta, base, form";
  function pourLApercu(doc, html) {
    const gabarit = doc.createElement("template");
    gabarit.innerHTML = html;
    for (const e of gabarit.content.querySelectorAll(HORS_APERCU)) e.remove();
    for (const e of gabarit.content.querySelectorAll("*")) {
      for (const a of [
        ...e.attributes
      ]) {
        if (/^on/i.test(a.name)) e.removeAttribute(a.name);
      }
    }
    return gabarit.content;
  }
  function lu2(z) {
    return (z.textContent ?? "").replace(/ /g, " ").trim() === "" ? "" : z.innerText ?? z.textContent ?? "";
  }
  function boutonPlat(doc, texte7, quoi) {
    const b = el9(doc, "button", "wmp-form__bouton", texte7);
    b.type = "button";
    b.addEventListener("click", quoi);
    return b;
  }
  function boutonChoix(doc, texte7, choisi, quoi) {
    const b = boutonPlat(doc, texte7, quoi);
    b.setAttribute("aria-pressed", String(choisi));
    return b;
  }
  function plusDessine(doc) {
    const svg2 = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg2.setAttribute("viewBox", "0 0 16 16");
    svg2.setAttribute("aria-hidden", "true");
    svg2.setAttribute("focusable", "false");
    for (const d of [
      "M8 3.5v9",
      "M3.5 8h9"
    ]) {
      const t = doc.createElementNS("http://www.w3.org/2000/svg", "path");
      t.setAttribute("d", d);
      t.setAttribute("stroke", "currentColor");
      t.setAttribute("stroke-width", "1.6");
      t.setAttribute("stroke-linecap", "round");
      svg2.append(t);
    }
    return svg2;
  }
  function croixDessinee(doc) {
    const svg2 = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg2.setAttribute("viewBox", "0 0 16 16");
    svg2.setAttribute("aria-hidden", "true");
    svg2.setAttribute("focusable", "false");
    for (const d of [
      "M4.5 4.5l7 7",
      "M11.5 4.5l-7 7"
    ]) {
      const t = doc.createElementNS("http://www.w3.org/2000/svg", "path");
      t.setAttribute("d", d);
      t.setAttribute("stroke", "currentColor");
      t.setAttribute("stroke-width", "1.6");
      t.setAttribute("stroke-linecap", "round");
      svg2.append(t);
    }
    return svg2;
  }
  function boutonAjouter(doc, texte7, quoi) {
    const b = el9(doc, "button", "wmp-form__ajouter");
    b.type = "button";
    b.append(plusDessine(doc), doc.createTextNode(texte7));
    b.addEventListener("click", quoi);
    return b;
  }
  function boutonCroix(doc, titre2, quoi) {
    const b = el9(doc, "button", "wmp-form__croix");
    b.type = "button";
    b.title = titre2;
    b.setAttribute("aria-label", titre2);
    b.append(croixDessinee(doc));
    b.addEventListener("click", quoi);
    return b;
  }
  function poserLaConfirmation(doc) {
    const boite = el9(doc, "dialog", "wmp-form__confirme");
    const texte7 = el9(doc, "p", "wmp-form__confirme-dit");
    const rangee = el9(doc, "div", "wmp-form__confirme-boutons");
    const non = el9(doc, "button", "wmp-form__bouton", "Annuler");
    non.type = "button";
    const oui = el9(doc, "button", "wmp-form__bouton wmp-form__bouton--danger");
    oui.type = "button";
    oui.textContent = "Supprimer";
    rangee.append(non, oui);
    boite.append(texte7, rangee);
    let fait = null;
    const fermer = () => {
      fait = null;
      const b = boite;
      if (typeof b.close === "function") b.close();
      else boite.removeAttribute("open");
    };
    non.addEventListener("click", fermer);
    oui.addEventListener("click", () => {
      const quoi = fait;
      fermer();
      quoi?.();
    });
    boite.addEventListener("cancel", () => {
      fait = null;
    });
    return {
      n\u0153ud: boite,
      demander(question, quoi) {
        fait = quoi;
        texte7.textContent = question;
        const b = boite;
        if (typeof b.showModal === "function") b.showModal();
        else boite.setAttribute("open", "");
        non.focus();
      }
    };
  }
  function poserLePreLien(d) {
    const { doc, brouillon } = d;
    const boite = doc.querySelector("#postingbox");
    if (boite === null || doc.getElementById(ID2) !== null) return false;
    const avant = brouillon.lire().trim();
    if (avant !== "" && !ressembleAUnPreLien(avant)) return false;
    const lue = avant === "" ? preLienVide() : lirePreLien(avant);
    let vue = lue;
    const garde2 = {
      pave: lue.histoire.mode === "pave" ? lue.histoire.texte : "",
      moments: lue.histoire.mode === "chronologie" ? lue.histoire.moments : []
    };
    let dernier = "";
    let arrete = false;
    const cadre3 = el9(doc, "div", "wmp-form");
    cadre3.id = ID2;
    const dit = el9(doc, "p", "wmp-form__dit");
    dit.setAttribute("role", "status");
    const leBloc = el9(doc, "div", "wmp-form__bloc");
    const rendre = () => brouillon.lire();
    const ecrire = () => {
      if (arrete) return;
      const actuel = rendre();
      if (dernier !== "" && actuel.trim() !== "" && !memePreLien(lirePreLien(actuel), lirePreLien(dernier))) {
        arrete = true;
        boite.hidden = false;
        dit.textContent = "Le message a \xE9t\xE9 modifi\xE9 \xE0 la main : le formulaire s'arr\xEAte et te rend le bloc d'\xE9dition.";
        return;
      }
      const html = publier(vue);
      dernier = html;
      brouillon.ecrire(html);
    };
    const poser = (clef, rang, valeur) => {
      if (clef === "titre") {
        vue = {
          ...vue,
          titre: valeur
        };
        suivreLeTitre(valeur);
      } else if (clef === "soustitre") vue = {
        ...vue,
        sousTitre: valeur
      };
      else if (clef === "avatar") vue = {
        ...vue,
        avatar: valeur
      };
      else if (clef === "caractere") vue = {
        ...vue,
        caractere: valeur
      };
      else if (clef === "attentes") vue = {
        ...vue,
        attentes: valeur
      };
      else if (clef === "h-texte") {
        garde2.pave = valeur;
        vue = {
          ...vue,
          histoire: {
            mode: "pave",
            texte: valeur
          }
        };
      } else if (clef.startsWith("m-")) {
        if (vue.histoire.mode !== "chronologie") return;
        const champ4 = clef.slice(2);
        const moments = vue.histoire.moments.map((m, i) => i === rang ? {
          ...m,
          [champ4]: valeur
        } : m);
        garde2.moments = moments;
        vue = {
          ...vue,
          histoire: {
            mode: "chronologie",
            moments
          }
        };
      } else if (clef === "avatar-credit") vue = {
        ...vue,
        avatarCredit: valeur
      };
      else if (clef.startsWith("p-")) {
        const champ4 = {
          "p-image": "image",
          "p-nom": "nom",
          "p-intitule": "intitule",
          "p-description": "description",
          "p-credit": "credit"
        }[clef];
        if (champ4 === void 0) return;
        vue = {
          ...vue,
          personnes: vue.personnes.map((x, i) => i === rang ? {
            ...x,
            [champ4]: valeur
          } : x)
        };
      } else if (IDENTITE.some((c) => c.clef === clef)) {
        vue = {
          ...vue,
          identite: {
            ...vue.identite,
            [clef]: valeur
          }
        };
      }
    };
    const brancher = (z, clef, rang, invite) => {
      z.dataset.wmpZone = clef;
      z.dataset.wmpVide = invite;
      z.contentEditable = "plaintext-only";
      z.setAttribute("role", "textbox");
      z.setAttribute("aria-label", invite);
      if (BALISEES.has(clef)) {
        const moment = clef === "m-texte" ? z.closest(".wmp__moment") : null;
        const barre = poserLaBarreDeBalises(doc, zoneRiche(doc, z));
        if (moment !== null) moment.prepend(barre);
        else z.before(barre);
      }
      z.addEventListener("input", () => {
        if (lu2(z) === "") z.replaceChildren();
        poser(clef, rang, lu2(z));
        if (ADRESSES.has(clef)) montrerLImage(z, lu2(z));
        ecrire();
      });
      if (ADRESSES.has(clef)) {
        const recaler = () => {
          z.scrollLeft = 0;
          const valeur = lu2(z).trim();
          if (valeur === "") z.removeAttribute("title");
          else z.title = valeur;
        };
        z.addEventListener("blur", recaler);
      }
    };
    const montrerLImage = (z, adresse2) => {
      const leCadre = z.closest(".wmp__cadre");
      if (leCadre === null) return;
      const deja = leCadre.querySelector("img.wmp__cadre-image");
      const propre = adresse2.trim();
      if (propre === "") {
        deja?.remove();
        return;
      }
      if (deja !== null) {
        if (deja.getAttribute("src") !== propre) deja.src = propre;
        return;
      }
      const img = doc.createElement("img");
      img.className = "wmp__cadre-image";
      img.alt = "";
      img.src = propre;
      leCadre.prepend(img);
    };
    const choisirLeModele = (m) => {
      if (vue.modele === m) return;
      vue = {
        ...vue,
        modele: m
      };
      marquerLOnglet();
      peindre();
      ecrire();
    };
    const choisirLesColonnes = (n) => {
      if (vue.colonnes === n) return;
      vue = {
        ...vue,
        colonnes: n
      };
      peindre();
      ecrire();
    };
    const choisirLHistoire = (mode) => {
      if (vue.histoire.mode === mode) return;
      vue = {
        ...vue,
        histoire: mode === "pave" ? {
          mode: "pave",
          texte: garde2.pave
        } : {
          mode: "chronologie",
          //  UN MOMENT DE DÉPART : une chronologie vide n'a rien à
          //  cliquer, et on ne devine pas à quoi ressemble ce qu'on
          //  ajoute.
          moments: garde2.moments.length === 0 ? [
            {
              date: "",
              texte: "",
              image: "",
              credit: ""
            }
          ] : garde2.moments
        }
      };
      peindre();
      ecrire();
    };
    const ecrireDans = (clef) => {
      const zones = leBloc.querySelectorAll(`[data-wmp-zone="${clef}"]`);
      zones[zones.length - 1]?.focus();
    };
    const ajouterUnMoment = () => {
      if (vue.histoire.mode !== "chronologie") return;
      const moments = [
        ...vue.histoire.moments,
        {
          date: "",
          texte: "",
          image: "",
          credit: ""
        }
      ];
      garde2.moments = moments;
      vue = {
        ...vue,
        histoire: {
          mode: "chronologie",
          moments
        }
      };
      peindre();
      ecrire();
      ecrireDans("m-date");
    };
    const retirerUnMoment = (rang) => {
      if (vue.histoire.mode !== "chronologie") return;
      const moments = vue.histoire.moments.filter((_, i) => i !== rang);
      garde2.moments = moments;
      vue = {
        ...vue,
        histoire: {
          mode: "chronologie",
          moments: moments.length === 0 ? [
            {
              date: "",
              texte: "",
              image: "",
              credit: ""
            }
          ] : moments
        }
      };
      peindre();
      ecrire();
    };
    const ajouterUnLien = () => {
      vue = {
        ...vue,
        personnes: [
          ...vue.personnes,
          {
            ...personneVide(),
            ronde: rondes()
          }
        ]
      };
      peindre();
      ecrire();
      ecrireDans("p-nom");
    };
    const retirerUnLien = (rang) => {
      const restants = vue.personnes.filter((_, i) => i !== rang);
      vue = {
        ...vue,
        personnes: restants.length === 0 ? [
          personneVide()
        ] : restants
      };
      peindre();
      ecrire();
    };
    const rondes = () => vue.personnes.every((x) => x.ronde);
    const choisirLaForme = (ronde) => {
      vue = {
        ...vue,
        personnes: vue.personnes.map((x) => ({
          ...x,
          ronde
        }))
      };
      peindre();
      ecrire();
    };
    const groupeDeChoix = (nom, choix5) => {
      const g2 = el9(doc, "div", "wmp-form__choix");
      g2.setAttribute("role", "group");
      g2.setAttribute("aria-label", nom);
      for (const [mot5, choisi, quoi] of choix5) g2.append(boutonChoix(doc, mot5, choisi, quoi));
      return g2;
    };
    const poserLEntete = (bloc2, ...reglages) => {
      const entete = el9(doc, "div", "wmp-form__entete");
      const bandeau = bloc2.querySelector(".wmp__bandeau");
      if (bandeau !== null) entete.append(bandeau);
      const outils = el9(doc, "div", "wmp-form__outils");
      outils.append(...reglages);
      entete.append(outils);
      bloc2.prepend(entete);
    };
    const equiperLesBlocs = () => {
      const groupe = vue.modele === "groupe";
      leBloc.querySelectorAll(".wmp__lien").forEach((bloc2, rang) => {
        bloc2.append(boutonCroix(doc, groupe ? "Retirer ce personnage" : "Retirer ce lien", () => confirmation.demander(groupe ? "Es-tu s\xFBre de vouloir supprimer ce personnage ?" : "Es-tu s\xFBre de vouloir supprimer ce lien ?", () => retirerUnLien(rang))));
      });
      const liens = leBloc.querySelector(".wmp__liens");
      if (liens === null) return;
      poserLEntete(liens, groupeDeChoix("La forme des images", [
        [
          "images carr\xE9es",
          !rondes(),
          () => choisirLaForme(false)
        ],
        [
          "images rondes",
          rondes(),
          () => choisirLaForme(true)
        ]
      ]), groupeDeChoix("Le nombre de colonnes", COLONNES.map((n) => [
        n === 1 ? "1 colonne" : `${n} colonnes`,
        vue.colonnes === n,
        () => choisirLesColonnes(n)
      ])));
      liens.append(boutonAjouter(doc, groupe ? "Ajouter un personnage" : "Ajouter un lien", ajouterUnLien));
    };
    const equiperLHistoire = () => {
      const bloc2 = leBloc.querySelector(".wmp__histoire");
      if (bloc2 === null) return;
      const chrono = vue.histoire.mode === "chronologie";
      poserLEntete(bloc2, groupeDeChoix("La forme du texte", [
        [
          "en bloc",
          !chrono,
          () => choisirLHistoire("pave")
        ],
        [
          "en chronologie",
          chrono,
          () => choisirLHistoire("chronologie")
        ]
      ]));
      if (!chrono) return;
      bloc2.querySelectorAll(".wmp__moment").forEach((m, rang) => {
        m.append(boutonCroix(doc, "Retirer cette date", () => confirmation.demander("Es-tu s\xFBre de vouloir supprimer cette date ?", () => retirerUnMoment(rang))));
      });
      bloc2.append(boutonAjouter(doc, "Ajouter une date", ajouterUnMoment));
    };
    const equiper = () => {
      for (const clef of Object.keys(INVITES)) {
        leBloc.querySelectorAll(`wmp-${clef}`).forEach((z, rang) => brancher(z, clef, rang, inviteDe(clef, vue.modele)));
      }
      equiperLHistoire();
      equiperLesBlocs();
    };
    const onglets = [];
    const marquerLOnglet = () => {
      for (const b of onglets) {
        b.setAttribute("aria-pressed", String(b.dataset.wmpModele === vue.modele));
      }
    };
    function peindre() {
      leBloc.textContent = "";
      leBloc.appendChild(pourLApercu(doc, publier(vue, {
        pourEcrire: true
      })));
      equiper();
    }
    const tete = el9(doc, "div", "wmp-form__tete");
    tete.appendChild(el9(doc, "div", "wmp-form__titre", "Ton pr\xE9-lien"));
    const choix4 = el9(doc, "div", "wmp-form__onglets");
    choix4.setAttribute("role", "group");
    choix4.setAttribute("aria-label", "Le mod\xE8le du pr\xE9-lien");
    for (const [m, mot5] of [
      [
        "classique",
        "Pr\xE9-lien classique"
      ],
      [
        "groupe",
        "Pr\xE9-lien de groupe"
      ]
    ]) {
      const b = el9(doc, "button", "wmp-form__onglet", mot5);
      b.type = "button";
      b.dataset.wmpModele = m;
      b.addEventListener("click", () => choisirLeModele(m));
      onglets.push(b);
      choix4.append(b);
    }
    tete.appendChild(choix4);
    const sujetNatif = doc.querySelector('input[name="subject"]');
    let titreSuitLeNom = (sujetNatif?.value ?? "").trim() === "";
    const ligneDuTitre = el9(doc, "div", "wmp-form__sujet");
    const etiquette = el9(doc, "label", "wmp-form__sujet-mot", "Titre du sujet");
    etiquette.htmlFor = "wmp-titre-du-sujet";
    const champDuTitre = el9(doc, "input", "inputbox");
    champDuTitre.id = "wmp-titre-du-sujet";
    champDuTitre.type = "text";
    champDuTitre.value = sujetNatif?.value ?? "";
    champDuTitre.placeholder = "le titre du sujet, tel qu'il appara\xEEtra dans la liste";
    champDuTitre.addEventListener("input", () => {
      titreSuitLeNom = false;
      if (sujetNatif !== null) sujetNatif.value = champDuTitre.value;
    });
    ligneDuTitre.append(etiquette, champDuTitre);
    const suivreLeTitre = (titre2) => {
      if (!titreSuitLeNom) return;
      champDuTitre.value = titre2;
      if (sujetNatif !== null) sujetNatif.value = titre2;
    };
    const confirmation = poserLaConfirmation(doc);
    cadre3.append(tete, ligneDuTitre, dit, leBloc, confirmation.n\u0153ud);
    boite.before(cadre3);
    boite.hidden = true;
    marquerLOnglet();
    peindre();
    if (avant !== "") dernier = publier(vue);
    if (/&lt;\/?[a-z]/i.test(avant) && dernier !== avant) brouillon.ecrire(dernier);
    return true;
  }

  // src/navigateur/confort.ts
  var CONFORTS = [
    "espacement",
    "dyslexie",
    "gauche",
    "contraste",
    "liens",
    "focus",
    "animations"
  ];
  function estUnConfort(v) {
    return typeof v === "string" && CONFORTS.includes(v);
  }
  function confortsDepuis(brut) {
    if (typeof brut !== "string") return [];
    const vus = /* @__PURE__ */ new Set();
    for (const morceau of brut.split(",")) {
      const m = morceau.trim();
      if (estUnConfort(m)) vus.add(m);
    }
    return CONFORTS.filter((c) => vus.has(c));
  }
  function texteDesConforts(actifs) {
    return CONFORTS.filter((c) => actifs.includes(c)).join(",");
  }
  var TAILLES2 = [
    1,
    1.15,
    1.3,
    1.5
  ];
  var TAILLE_PAR_DEFAUT = 1;
  function estUneTaille(v) {
    return typeof v === "number" && TAILLES2.includes(v);
  }
  function tailleDepuis(brut, ancienConfort = null) {
    if (typeof brut === "string" && brut.trim() !== "") {
      const n = Number(brut.trim());
      return estUneTaille(n) ? n : TAILLE_PAR_DEFAUT;
    }
    if (typeof ancienConfort === "string" && ancienConfort.split(",").some((m) => m.trim() === "texte")) {
      return 1.15;
    }
    return TAILLE_PAR_DEFAUT;
  }
  function texteDeLaTaille(t) {
    return String(t);
  }

  // src/navigateur/preferences.ts
  var CLE_THEME = "wm.theme";
  var CLE_SPRITES = "wm.sprites";
  var CLE_CONFORT = "wm.confort";
  var CLE_CARTE = "wm.carte";
  var CLE_TAILLE = "wm.taille";
  var Preferences = class {
    stockage;
    constructor(stockage2) {
      this.stockage = stockage2;
    }
    /** Lit, valide, et rend le défaut plutôt que de faire confiance. */
    lire(cle, estValide, defaut) {
      let brut;
      try {
        brut = this.stockage.lire(cle);
      } catch {
        return defaut;
      }
      return estValide(brut) ? brut : defaut;
    }
    ecrire(cle, valeur) {
      try {
        this.stockage.ecrire(cle, valeur);
      } catch {
      }
    }
    theme() {
      return this.lire(CLE_THEME, estUnChoixDeTheme, CHOIX_PAR_DEFAUT);
    }
    poserTheme(choix4) {
      this.ecrire(CLE_THEME, choix4);
    }
    styleDeSprite() {
      return this.lire(CLE_SPRITES, estUnStyleDeSprite, STYLE_PAR_DEFAUT);
    }
    poserStyleDeSprite(style) {
      this.ecrire(CLE_SPRITES, style);
    }
    /** Les réglages d'accessibilité cochés.
     *
     *  Ils ne passent pas par `lire` : celui-ci valide une valeur entière
     *  et rend un défaut, alors qu'une liste se nettoie morceau par
     *  morceau. Un nom inconnu coûte un réglage, pas les trois. */
    conforts() {
      try {
        return confortsDepuis(this.stockage.lire(CLE_CONFORT));
      } catch {
        return [];
      }
    }
    poserConforts(actifs) {
      this.ecrire(CLE_CONFORT, texteDesConforts(actifs));
    }
    /** La taille du texte. Qui avait coché l'ancien « grossir le texte »
     *  le retrouve au premier palier (voir `tailleDepuis`). */
    taille() {
      try {
        return tailleDepuis(this.stockage.lire(CLE_TAILLE), this.stockage.lire(CLE_CONFORT));
      } catch {
        return TAILLE_PAR_DEFAUT;
      }
    }
    poserTaille(t) {
      this.ecrire(CLE_TAILLE, texteDeLaTaille(t));
    }
    /** Ce qu'on a choisi sur la carte des territoires : filtre, options,
     *  vue de la colonne et tri. Champ par champ, comme les conforts. */
    reglagesDeCarte() {
      try {
        return reglagesDepuis(this.stockage.lire(CLE_CARTE));
      } catch {
        return reglagesDepuis(null);
      }
    }
    poserReglagesDeCarte(r) {
      this.ecrire(CLE_CARTE, texteDesReglages(r));
    }
  };

  // src/adaptateurs/navigateur/module-messenger.ts
  var CLASSE_BULLE = "wm-messenger-bulle";
  var ETIQUETTE = "Tchat";
  var SELECTEURS_BOUTON = "#FAM-button, #FAM-button-open";
  function habillerLeBouton(doc) {
    const bouton4 = doc.querySelector(SELECTEURS_BOUTON);
    if (bouton4 === null) return false;
    if (bouton4.classList.contains(CLASSE_BULLE)) return false;
    bouton4.classList.add(CLASSE_BULLE);
    bouton4.querySelector(`.${CLASSE_BULLE}__texte, .wm-messenger-range__texte`)?.remove();
    bouton4.setAttribute("aria-label", ETIQUETTE);
    bouton4.setAttribute("title", ETIQUETTE);
    bouton4.setAttribute("role", "button");
    if (!bouton4.hasAttribute("tabindex")) bouton4.setAttribute("tabindex", "0");
    return true;
  }
  var SELECTEUR_LOGO = ".wm-nav__logo";
  function messengerOuvert(doc) {
    return doc.querySelector("#FAM")?.getAttribute("data-hidden") === "false";
  }
  function panneauOuvert(doc) {
    return doc.querySelector(SELECTEUR_LOGO)?.getAttribute("aria-expanded") === "true";
  }
  function exclureLesDeuxPanneaux(doc) {
    doc.addEventListener("click", (e) => {
      const cible2 = e.target;
      if (!(cible2 instanceof Element)) return;
      if (cible2.closest(SELECTEURS_BOUTON) !== null && !messengerOuvert(doc)) {
        if (panneauOuvert(doc)) doc.querySelector(SELECTEUR_LOGO)?.click();
        return;
      }
      if (cible2.closest(SELECTEUR_LOGO) !== null && !panneauOuvert(doc)) {
        if (messengerOuvert(doc)) {
          doc.querySelector(SELECTEURS_BOUTON)?.click();
        }
      }
    }, true);
  }
  var MARQUE_MIEN = "data-wm-mien";
  function marquerMesMessages(doc, numero) {
    if (numero === null) return 0;
    const fin = new RegExp(`/u${numero}(?:[^0-9]|$)`);
    let poses = 0;
    for (const msg of doc.querySelectorAll(".FAM-msg")) {
      const lien3 = msg.querySelector(".FAM-msg-avatar a[href]");
      const ou = lien3?.getAttribute("href") ?? "";
      if (ou === "" || !fin.test(ou)) {
        msg.removeAttribute(MARQUE_MIEN);
        continue;
      }
      msg.setAttribute(MARQUE_MIEN, "");
      poses += 1;
    }
    return poses;
  }
  function suivreMesMessages(doc, numero) {
    if (numero === null) return;
    marquerMesMessages(doc, numero);
    const guetteur = new MutationObserver(() => {
      marquerMesMessages(doc, numero);
    });
    const corps = doc.body;
    if (corps !== null) guetteur.observe(corps, {
      childList: true,
      subtree: true
    });
  }
  function marquerLesPiecesJointes(doc) {
    const compteur = doc.querySelector("#FAM-attachment-total");
    if (compteur === null) return;
    const n = (compteur.textContent ?? "").trim();
    compteur.setAttribute("data-wm-vide", n === "" || n === "0" ? "oui" : "non");
  }
  function suivreLEtatDuBouton(doc) {
    const poser = () => {
      const ouvert = messengerOuvert(doc);
      for (const b of doc.querySelectorAll(SELECTEURS_BOUTON)) {
        b.setAttribute("data-wm-ouvert", ouvert ? "oui" : "non");
        b.setAttribute("aria-label", ouvert ? "Fermer le tchat" : ETIQUETTE);
        b.setAttribute("title", ouvert ? "Fermer le tchat" : ETIQUETTE);
      }
      marquerLesPiecesJointes(doc);
    };
    poser();
    const corps = doc.body;
    if (corps === null) return;
    new MutationObserver(poser).observe(corps, {
      attributes: true,
      attributeFilter: [
        "data-hidden"
      ],
      childList: true,
      subtree: true
    });
  }
  var SELECTEUR_NOUVEAU_SUJET = 'a[href$="mode=newtopic"]';
  function brancherLeNouveauSujet(fenetre, limiteMs = 3e4, pasMs = 250) {
    if (fenetre === null) return false;
    const poser = () => {
      const select = fenetre.FAM?.select;
      if (select === void 0) return false;
      select.new_topic = SELECTEUR_NOUVEAU_SUJET;
      return true;
    };
    if (poser()) return true;
    let restant = Math.ceil(limiteMs / pasMs);
    const minuteur = fenetre.setInterval(() => {
      restant -= 1;
      if (poser() || restant <= 0) fenetre.clearInterval(minuteur);
    }, pasMs);
    return false;
  }
  function habillerLeMessenger(doc, numeroDuCompte = null, limiteMs = 3e4) {
    brancherLeNouveauSujet(doc.defaultView, limiteMs);
    suivreMesMessages(doc, numeroDuCompte);
    exclureLesDeuxPanneaux(doc);
    suivreLEtatDuBouton(doc);
    if (habillerLeBouton(doc)) return;
    const corps = doc.body;
    if (corps === null) return;
    const guetteur = new MutationObserver(() => {
      if (habillerLeBouton(doc)) guetteur.disconnect();
    });
    guetteur.observe(corps, {
      childList: true,
      subtree: true
    });
    doc.defaultView?.setTimeout(() => guetteur.disconnect(), limiteMs);
  }

  // src/navigateur/fossiles.ts
  function lireLesFossiles(brut) {
    const vide = {
      morceauxParFossile: 3,
      fossiles: [],
      paires: []
    };
    if (typeof brut !== "object" || brut === null) return vide;
    const o = brut;
    if (!Array.isArray(o.fossiles)) return vide;
    const mot5 = (x) => typeof x === "string" ? x.trim() : "";
    const nombre2 = (x) => typeof x === "number" && Number.isInteger(x) ? x : 0;
    const fossiles = [];
    for (const f of o.fossiles) {
      if (typeof f !== "object" || f === null) continue;
      const r = f;
      const id = nombre2(r.id);
      const morceauId = nombre2(r.morceauId);
      const objet3 = mot5(r.objet);
      if (id <= 0 || morceauId <= 0 || objet3 === "") continue;
      fossiles.push({
        clef: mot5(r.clef),
        id,
        slug: mot5(r.slug),
        objet: objet3,
        morceauId,
        especeId: nombre2(r.especeId),
        espece: mot5(r.espece),
        moitie: r.moitie === "haut" || r.moitie === "bas" ? r.moitie : null
      });
    }
    const connu = new Set(fossiles.map((f) => f.clef));
    const paires = [];
    for (const p of Array.isArray(o.paires) ? o.paires : []) {
      if (typeof p !== "object" || p === null) continue;
      const r = p;
      const haut = mot5(r.haut);
      const bas = mot5(r.bas);
      const espece = mot5(r.espece);
      if (!connu.has(haut) || !connu.has(bas) || espece === "") continue;
      paires.push({
        haut,
        bas,
        especeId: nombre2(r.especeId),
        espece
      });
    }
    const parFossile = nombre2(o.morceauxParFossile);
    return {
      morceauxParFossile: parFossile > 0 ? parFossile : 3,
      fossiles,
      paires
    };
  }
  function plancheDesFossiles(lus, sac) {
    const combien = /* @__PURE__ */ new Map();
    for (const l of sac) {
      if (!Number.isInteger(l.objetId) || l.quantite <= 0) continue;
      combien.set(l.objetId, (combien.get(l.objetId) ?? 0) + l.quantite);
    }
    return lus.fossiles.map((fossile) => {
      const entiers = combien.get(fossile.id) ?? 0;
      const morceaux2 = combien.get(fossile.morceauId) ?? 0;
      const avecQuoi = entiers > 0 ? "entier" : morceaux2 >= lus.morceauxParFossile ? "morceaux" : null;
      return {
        fossile,
        entiers,
        morceaux: morceaux2,
        requis: lus.morceauxParFossile,
        avecQuoi
      };
    });
  }
  function pairesDesFossiles(lus, sac) {
    const par = new Map(plancheDesFossiles(lus, sac).map((c) => [
      c.fossile.clef,
      c
    ]));
    const cases = [];
    for (const paire of lus.paires) {
      const haut = par.get(paire.haut);
      const bas = par.get(paire.bas);
      if (haut === void 0 || bas === void 0) continue;
      cases.push({
        paire,
        haut,
        bas,
        prete: haut.avecQuoi !== null && bas.avecQuoi !== null
      });
    }
    return cases;
  }
  function compteDeLaCase(c) {
    return {
      entiers: c.entiers > 0 ? c.entiers : null,
      morceaux: c.morceaux > 0 || c.entiers === 0 ? {
        a: c.morceaux,
        requis: c.requis
      } : null
    };
  }
  function texteDuCompte(n) {
    const f = n.morceaux === null ? null : `${n.morceaux.a}/${n.morceaux.requis}`;
    const e = n.entiers === null ? null : `\xD7${n.entiers}`;
    if (f !== null && e !== null) return `${f} + ${e}`;
    return f ?? e;
  }
  function cequOnADeLaCase(c) {
    if (c.entiers > 0) return "entier";
    if (c.morceaux > 0) return "morceaux";
    return "rien";
  }
  var SUJET_FOSSILES = 99;
  var MARQUE = "#wm-fossile=";
  function chargeDuFragment(hash) {
    if (!hash.startsWith(MARQUE)) return null;
    let brut;
    try {
      brut = JSON.parse(decodeURIComponent(hash.slice(MARQUE.length)));
    } catch {
      return null;
    }
    if (typeof brut !== "object" || brut === null) return null;
    return brut;
  }
  function lireLesDemandes(hash, lus) {
    const o = chargeDuFragment(hash);
    if (o === null) return null;
    const brutes = Array.isArray(o.d) ? o.d : [
      o
    ];
    const lues = [];
    for (const x of brutes.slice(0, DEMANDES_MAX)) {
      if (typeof x !== "object" || x === null) continue;
      const u = uneDuFragment(x, lus);
      if (u !== null) lues.push(u);
    }
    return lues.length === 0 ? null : lues;
  }
  function uneDuFragment(o, lus) {
    const avec = (x) => x === "entier" || x === "morceaux" ? x : null;
    const avecQuoi = avec(o.q);
    const fossile = lus.fossiles.find((f) => f.clef === o.f) ?? null;
    if (avecQuoi === null || fossile === null) return null;
    if (o.g === void 0) return {
      fossile,
      avecQuoi,
      seconde: null
    };
    const autre = lus.fossiles.find((f) => f.clef === o.g) ?? null;
    const r = avec(o.r);
    if (autre === null || r === null) return null;
    const vraie = lus.paires.some((p) => p.haut === fossile.clef && p.bas === autre.clef || p.haut === autre.clef && p.bas === fossile.clef);
    if (!vraie) return null;
    return {
      fossile,
      avecQuoi,
      seconde: {
        fossile: autre,
        avecQuoi: r
      }
    };
  }
  function especeDeLaPaire(lus, a, b) {
    const p = lus.paires.find((x) => x.haut === a && x.bas === b || x.haut === b && x.bas === a);
    return p?.espece ?? "";
  }
  var DEMANDES_MAX = 15;
  function marqueurDesDemandes(demandes) {
    const un = (d) => d.seconde === null ? `${d.fossile.clef}:${d.avecQuoi}` : `${d.fossile.clef}:${d.avecQuoi};${d.seconde.fossile.clef}:${d.seconde.avecQuoi}`;
    return `[[WM-FOSSILE:${demandes.map(un).join("|")}]]`;
  }
  function messageDesDemandes(demandes, morceauxParFossile) {
    if (demandes.length === 0) return "";
    const dit = (f, q) => q === "entier" ? `mon ${f.objet}` : `mes ${morceauxParFossile} Morceau${morceauxParFossile > 1 ? "x" : ""} de ${f.objet}`;
    const avec = (d) => d.seconde === null ? dit(d.fossile, d.avecQuoi) : `${dit(d.fossile, d.avecQuoi)} et ${dit(d.seconde.fossile, d.seconde.avecQuoi)}`;
    if (demandes.length === 1) {
      const d = demandes[0];
      return [
        `Je souhaite ramener ${d.espece} \xE0 la vie avec ${avec(d)}.`,
        "",
        marqueurDesDemandes(demandes)
      ].join("\n");
    }
    return [
      `Je souhaite ramener ${demandes.length} Pok\xE9mon \xE0 la vie :`,
      ...demandes.map((d) => `\u2014 ${d.espece}, avec ${avec(d)}.`),
      "",
      marqueurDesDemandes(demandes)
    ].join("\n");
  }
  function adresseDesDemandes(demandes) {
    const charge = {
      d: demandes.slice(0, DEMANDES_MAX).map((x) => x.seconde === void 0 ? {
        f: x.clef,
        q: x.avecQuoi
      } : {
        f: x.clef,
        q: x.avecQuoi,
        g: x.seconde.clef,
        r: x.seconde.avecQuoi
      })
    };
    return `/post?t=${SUJET_FOSSILES}&mode=reply${MARQUE}` + encodeURIComponent(JSON.stringify(charge));
  }

  // src/adaptateurs/navigateur/module-fossiles.ts
  var CIBLE = "[data-wm-fossiles]";
  function el10(doc, balise2, classe, texte7) {
    const e = doc.createElement(balise2);
    if (classe !== "") e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function cadreDuFossile(doc, c, decor) {
    const cadre3 = el10(doc, "div", "wm-fossiles__cadre");
    cadre3.dataset.wmA = cequOnADeLaCase(c);
    const pose = (adresse2, classe) => {
      if (adresse2 === null) return false;
      const img = doc.createElement("img");
      img.src = adresse2;
      img.alt = "";
      img.loading = "lazy";
      img.className = classe;
      cadre3.append(img);
      return true;
    };
    const poserLeCompte = () => {
      const n = compteDeLaCase(c);
      if (n.entiers !== null && n.morceaux !== null) {
        const pastille2 = el10(doc, "span", "wm-fossiles__compte wm-fossiles__compte--deux");
        pastille2.append(el10(doc, "span", "wm-fossiles__part", `${n.morceaux.a}/${n.morceaux.requis}`), doc.createTextNode(` + \xD7${n.entiers}`));
        cadre3.append(pastille2);
        return;
      }
      const classe = n.morceaux !== null ? "wm-fossiles__compte wm-fossiles__compte--morceaux" : "wm-fossiles__compte";
      cadre3.append(el10(doc, "span", classe, texteDuCompte(n)));
    };
    if (c.entiers === 0) {
      const pile = el10(doc, "div", "wm-fossiles__pile");
      for (let n = 1; n <= c.requis; n++) {
        const a = decor.adresseDeFossile(c.fossile.clef, n);
        if (a === null) continue;
        const img = doc.createElement("img");
        img.src = a;
        img.alt = "";
        img.loading = "lazy";
        img.className = n <= c.morceaux ? "wm-fossiles__morceau" : "wm-fossiles__morceau wm-fossiles__morceau--absent";
        pile.append(img);
      }
      if (pile.childElementCount > 0) {
        cadre3.append(pile);
        poserLeCompte();
        return cadre3;
      }
    }
    pose(decor.adresseDeFossile(c.fossile.clef, "entier"), "wm-fossiles__image");
    poserLeCompte();
    return cadre3;
  }
  function caseDuFossile(doc, c, decor) {
    const li = el10(doc, "li", "wm-fossiles__case");
    li.dataset.wmA = cequOnADeLaCase(c);
    li.dataset.wmFossile = c.fossile.clef;
    li.append(cadreDuFossile(doc, c, decor));
    li.append(el10(doc, "p", "wm-fossiles__nom", c.fossile.objet));
    if (c.fossile.espece !== "") {
      li.append(el10(doc, "p", "wm-fossiles__espece", c.fossile.espece));
    }
    if (c.fossile.moitie !== null) {
      li.dataset.wmMoitie = c.fossile.moitie;
      if (c.avecQuoi !== null) {
        li.append(el10(doc, "p", "wm-fossiles__manque", "pr\xEAt \u2014 il lui faut son autre moiti\xE9"));
      }
      return li;
    }
    if (c.avecQuoi === null) return li;
    li.dataset.wmPret = "oui";
    li.append(boutonDeChoix(doc, {
      clef: c.fossile.clef,
      avecQuoi: c.avecQuoi
    }));
    return li;
  }
  function cleDuChoix(x) {
    return x.seconde === void 0 ? x.clef : `${x.clef}+${x.seconde.clef}`;
  }
  function boutonDeChoix(doc, x) {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "wm-fossiles__bouton";
    b.dataset.wmChoix = cleDuChoix(x);
    b.dataset.wmAvec = x.avecQuoi;
    if (x.seconde !== void 0) b.dataset.wmSecondAvec = x.seconde.avecQuoi;
    b.setAttribute("aria-pressed", "false");
    b.textContent = x.seconde === void 0 ? "Ajouter \xE0 la demande" : "Combiner les deux";
    return b;
  }
  function rangeeDeLaPaire(doc, c, decor) {
    const li = el10(doc, "li", "wm-paires__ligne");
    li.dataset.wmPaire = `${c.paire.haut}+${c.paire.bas}`;
    if (c.prete) li.dataset.wmPret = "oui";
    const deux = el10(doc, "div", "wm-paires__deux");
    deux.append(cadreDuFossile(doc, c.haut, decor));
    deux.append(el10(doc, "span", "wm-paires__plus", "+"));
    deux.append(cadreDuFossile(doc, c.bas, decor));
    li.append(deux);
    const dit = el10(doc, "div", "wm-paires__dit");
    dit.append(el10(doc, "p", "wm-fossiles__nom", `${c.haut.fossile.objet} + ${c.bas.fossile.objet}`));
    dit.append(el10(doc, "p", "wm-fossiles__espece", c.paire.espece));
    if (!c.prete) {
      const manque = [
        c.haut,
        c.bas
      ].filter((x) => x.avecQuoi === null).map((x) => x.fossile.objet).join(" et ");
      dit.append(el10(doc, "p", "wm-fossiles__manque", `il te manque ${manque}`));
    }
    li.append(dit);
    if (c.prete && c.haut.avecQuoi !== null && c.bas.avecQuoi !== null) {
      li.append(boutonDeChoix(doc, {
        clef: c.haut.fossile.clef,
        avecQuoi: c.haut.avecQuoi,
        seconde: {
          clef: c.bas.fossile.clef,
          avecQuoi: c.bas.avecQuoi
        }
      }));
    }
    return li;
  }
  function poserLaPlanche(doc, lus, sac, decor) {
    const hote = doc.querySelector(CIBLE);
    if (hote === null) return 0;
    if (lus.fossiles.length === 0) {
      hote.replaceChildren(el10(doc, "p", "wm-fossiles__mot", "La liste des fossiles n'a pas pu \xEAtre lue."));
      return 0;
    }
    const liste3 = el10(doc, "ul", "wm-fossiles");
    const planche = plancheDesFossiles(lus, sac ?? []);
    for (const c of planche) liste3.append(caseDuFossile(doc, c, decor));
    const mot5 = el10(doc, "p", "wm-fossiles__mot", sac === null ? "Connecte-toi pour voir ce que tu as dans ton sac." : planche.some((c) => c.avecQuoi !== null) ? "En couleur, ce que tu as. Clique sur un fossile que tu peux r\xE9veiller." : "En couleur, ce que tu as. Il te faut trois morceaux, ou un fossile entier.");
    hote.replaceChildren(mot5, liste3);
    const paires = pairesDesFossiles(lus, sac ?? []);
    if (paires.length > 0) {
      hote.append(el10(doc, "h3", "wm-paires__titre", "Ceux qui vont par deux"), el10(doc, "p", "wm-fossiles__mot", "Ces quatre-l\xE0 ne r\xE9veillent rien tout seuls. Il en faut un de chaque c\xF4t\xE9, et les deux partent ensemble."));
      const l = el10(doc, "ul", "wm-paires");
      for (const c of paires) l.append(rangeeDeLaPaire(doc, c, decor));
      hote.append(l);
    }
    brancherLePanier(doc, hote);
    return planche.length;
  }
  function brancherLePanier(doc, hote) {
    const boutons = Array.from(hote.querySelectorAll("button[data-wm-choix]"));
    if (boutons.length === 0) return false;
    const choisis = /* @__PURE__ */ new Map();
    const barre = el10(doc, "div", "wm-fossiles__panier");
    barre.hidden = true;
    const compte = el10(doc, "p", "wm-fossiles__combien");
    const partir = doc.createElement("a");
    partir.className = "wm-fossiles__partir";
    barre.append(compte, partir);
    hote.append(barre);
    const nomDe2 = (b) => {
      const li = b.closest("li");
      return li?.querySelector(".wm-fossiles__espece")?.textContent ?? li?.querySelector(".wm-fossiles__nom")?.textContent ?? "ce fossile";
    };
    const redire = () => {
      const n = choisis.size;
      barre.hidden = n === 0;
      compte.textContent = n === 1 ? "1 Pok\xE9mon \xE0 r\xE9veiller" : `${n} Pok\xE9mon \xE0 r\xE9veiller`;
      partir.textContent = n === 1 ? "Faire la demande" : `Faire la demande (${n})`;
      partir.href = adresseDesDemandes([
        ...choisis.values()
      ]);
    };
    for (const b of boutons) {
      const lu3 = choixDuBouton(b);
      if (lu3 === null) continue;
      const motDeDepart = b.textContent ?? "";
      b.addEventListener("click", () => {
        const cle = cleDuChoix(lu3);
        if (choisis.delete(cle)) {
          b.setAttribute("aria-pressed", "false");
          b.textContent = motDeDepart;
        } else if (choisis.size >= DEMANDES_MAX) {
          compte.textContent = `${DEMANDES_MAX} \xE0 la fois, pas plus`;
          return;
        } else {
          choisis.set(cle, lu3);
          b.setAttribute("aria-pressed", "true");
          b.textContent = `${nomDe2(b)} est dans la demande \u2014 retirer`;
        }
        redire();
      });
    }
    redire();
    return true;
  }
  function choixDuBouton(b) {
    const cle = b.dataset.wmChoix ?? "";
    const avec = b.dataset.wmAvec;
    if (cle === "" || avec !== "entier" && avec !== "morceaux") return null;
    const [un, deux] = cle.split("+");
    if (deux === void 0) return {
      clef: un,
      avecQuoi: avec
    };
    const second = b.dataset.wmSecondAvec;
    if (second !== "entier" && second !== "morceaux") return null;
    return {
      clef: un,
      avecQuoi: avec,
      seconde: {
        clef: deux,
        avecQuoi: second
      }
    };
  }
  function remplirLaReponse(doc, lus, ecrire) {
    const vue = doc.defaultView;
    if (vue === null) return false;
    const p = new URLSearchParams(vue.location.search);
    if (p.get("mode") !== "reply" || p.get("t") !== String(SUJET_FOSSILES)) return false;
    const lues = lireLesDemandes(vue.location.hash, lus);
    if (lues === null) return false;
    vue.history.replaceState(null, "", vue.location.pathname + vue.location.search);
    return ecrire(messageDesDemandes(lues.map((lu3) => ({
      fossile: lu3.fossile,
      avecQuoi: lu3.avecQuoi,
      seconde: lu3.seconde,
      espece: lu3.seconde === null ? lu3.fossile.espece : especeDeLaPaire(lus, lu3.fossile.clef, lu3.seconde.fossile.clef)
    })), lus.morceauxParFossile));
  }

  // src/navigateur/pension.ts
  function jaugeDuSejour(rythme, niveauxGagnes, auPlafond, enAttente, joursAvantLeProchain) {
    if (enAttente) return null;
    if (auPlafond) {
      return {
        quoi: "niveaux",
        fait: rythme.plafond,
        sur: rythme.plafond
      };
    }
    if (niveauxGagnes > 0) {
      return {
        quoi: "niveaux",
        fait: niveauxGagnes,
        sur: rythme.plafond
      };
    }
    const pas = rythme.joursParNiveau;
    if (pas <= 0 || joursAvantLeProchain === null) return null;
    return {
      quoi: "jours",
      fait: pas - joursAvantLeProchain,
      sur: pas
    };
  }
  var NIVEAU_MAX2 = 100;
  function entier6(x) {
    return typeof x === "number" && Number.isFinite(x) ? Math.trunc(x) : 0;
  }
  function mot4(x) {
    return typeof x === "string" ? x.trim() : "";
  }
  function pensionnairesDepuis(brut) {
    if (!Array.isArray(brut)) return [];
    const out = [];
    for (const l of brut) {
      if (typeof l !== "object" || l === null) continue;
      const r = l;
      const pensionId = mot4(r.pensionId);
      const pseudo = mot4(r.pseudo);
      if (pensionId === "" || pseudo === "") continue;
      out.push({
        pensionId,
        pseudo,
        especeId: entier6(r.especeId),
        espece: mot4(r.espece),
        surnom: mot4(r.surnom),
        niveauAuDepot: entier6(r.niveauAuDepot),
        deposeLe: mot4(r.deposeLe),
        acceptePar: typeof r.acceptePar === "string" ? r.acceptePar : null,
        jours: entier6(r.jours),
        niveauxGagnes: entier6(r.niveauxGagnes),
        tarif: entier6(r.tarif)
      });
    }
    return out;
  }
  function jourOuJours(n) {
    return n <= 1 ? `${n} jour` : `${n} jours`;
  }
  function ligneDePensionnaire(p, rythme) {
    const enAttente = p.acceptePar === null;
    const niveau = Math.min(NIVEAU_MAX2, p.niveauAuDepot + p.niveauxGagnes);
    const auPlafond = p.niveauxGagnes >= rythme.plafond || niveau >= NIVEAU_MAX2;
    const pas = rythme.joursParNiveau;
    const joursAvantLeProchain = enAttente || auPlafond || pas <= 0 ? null : pas - p.jours % pas;
    return {
      pensionId: p.pensionId,
      pseudo: p.pseudo,
      especeId: p.especeId,
      //  LE SURNOM D'ABORD : c'est le nom que son dresseur lui donne, et
      //  c'est sous ce nom qu'il le cherche dans le tableau.
      nom: p.surnom === "" ? p.espece : p.surnom,
      espece: p.espece,
      niveauAuDepot: p.niveauAuDepot,
      niveau,
      niveauxGagnes: p.niveauxGagnes,
      sejour: enAttente ? "en attente" : jourOuJours(p.jours),
      joursAvantLeProchain,
      auPlafond,
      enAttente,
      tarif: p.tarif,
      jauge: jaugeDuSejour(rythme, p.niveauxGagnes, auPlafond, enAttente, joursAvantLeProchain)
    };
  }
  function compteurDuSejour(l) {
    if (l.jauge === null) return "en attente";
    const unite = l.jauge.quoi === "jours" ? "j" : "niv.";
    return `${l.jauge.fait} / ${l.jauge.sur} ${unite}`;
  }
  function prochainEnClair(l) {
    if (l.enAttente) return "pas encore pris";
    if (l.auPlafond) return "plafond atteint, le temps ne compte plus";
    const reste = l.joursAvantLeProchain;
    if (reste === null) return "aucun niveau pour l'instant";
    return l.niveauxGagnes === 0 ? `premier niveau dans ${jourOuJours(reste)}` : `le prochain dans ${jourOuJours(reste)}`;
  }
  function tableauDesPensionnaires(pensionnaires2, rythme) {
    return pensionnaires2.map((p) => ligneDePensionnaire(p, rythme));
  }

  // src/adaptateurs/navigateur/carte-d-oeuf.ts
  var SVG4 = "http://www.w3.org/2000/svg";
  function dessinDOeuf(doc) {
    const svg2 = doc.createElementNS(SVG4, "svg");
    svg2.setAttribute("viewBox", "0 0 40 48");
    svg2.setAttribute("class", "wm-oeuf__dessin");
    svg2.setAttribute("aria-hidden", "true");
    const coque = doc.createElementNS(SVG4, "path");
    coque.setAttribute("class", "wm-oeuf__coque");
    coque.setAttribute("d", "M20 2C10 2 3 19 3 30c0 10 7.5 16 17 16s17-6 17-16C37 19 30 2 20 2z");
    svg2.append(coque);
    for (const [cx, cy, r] of [
      [
        14,
        18,
        3.5
      ],
      [
        26,
        27,
        4.5
      ],
      [
        15,
        35,
        2.8
      ]
    ]) {
      const tache = doc.createElementNS(SVG4, "circle");
      tache.setAttribute("class", "wm-oeuf__tache");
      tache.setAttribute("cx", String(cx));
      tache.setAttribute("cy", String(cy));
      tache.setAttribute("r", String(r));
      svg2.append(tache);
    }
    return svg2;
  }
  function texte5(doc, tag, classe, contenu) {
    const e = doc.createElement(tag);
    e.className = classe;
    e.textContent = contenu;
    return e;
  }
  function carteDOeuf(doc, o, noms) {
    const carte2 = doc.createElement("div");
    carte2.className = `wm-oeuf wm-oeuf--${o.origine}`;
    carte2.dataset.wmOeuf = o.id;
    carte2.append(dessinDOeuf(doc));
    const mots = doc.createElement("div");
    mots.className = "wm-oeuf__mots";
    mots.append(texte5(doc, "span", "wm-oeuf__titre", titreDeLOeuf(o)));
    const d = provenanceDeLOeuf(o, noms);
    if (d !== null) mots.append(texte5(doc, "span", "wm-oeuf__sous", d));
    const quand = trouveLe(o);
    if (quand !== null) mots.append(texte5(doc, "span", "wm-oeuf__sous", quand));
    carte2.append(mots);
    return carte2;
  }

  // src/navigateur/pension-planche.ts
  var VIDE3 = {
    aConfier: [],
    sejours: [],
    joursParNiveau: null,
    tarif: null,
    plafond: null,
    depotsMax: null
  };
  function texteOuNul(x) {
    return typeof x === "string" && x.trim() !== "" ? x : null;
  }
  function entier7(x, defaut = 0) {
    return typeof x === "number" && Number.isFinite(x) ? Math.trunc(x) : defaut;
  }
  function lireMaPension(brut) {
    if (brut === null || typeof brut !== "object") return VIDE3;
    const o = brut;
    const aConfier = [];
    if (Array.isArray(o.aConfier)) {
      for (const x of o.aConfier) {
        if (x === null || typeof x !== "object") continue;
        const p = x;
        const id = texteOuNul(p.id);
        const ou = p.ou === "equipe" || p.ou === "boite" ? p.ou : null;
        if (id === null || ou === null) continue;
        aConfier.push({
          id,
          especeId: entier7(p.especeId),
          surnom: texteOuNul(p.surnom),
          niveau: entier7(p.niveau),
          sexe: sexeOuNul(p.sexe),
          ou,
          boite: entier7(p.boite),
          place: typeof p.place === "number" ? Math.trunc(p.place) : null,
          empeche: texteOuNul(p.empeche)
        });
      }
    }
    const sejours = [];
    if (Array.isArray(o.sejours)) {
      for (const x of o.sejours) {
        if (x === null || typeof x !== "object") continue;
        const s = x;
        const pensionId = texteOuNul(s.pensionId);
        if (pensionId === null) continue;
        sejours.push({
          pensionId,
          pokemonId: texteOuNul(s.pokemonId) ?? "",
          especeId: entier7(s.especeId),
          surnom: texteOuNul(s.surnom),
          niveau: entier7(s.niveau),
          tarif: entier7(s.tarif),
          publique: s.publique === true,
          gerant: texteOuNul(s.gerant),
          accepte: s.accepte === true,
          jours: entier7(s.jours),
          niveaux: entier7(s.niveaux),
          reprenableIci: s.reprenableIci === true
        });
      }
    }
    return {
      aConfier,
      sejours,
      joursParNiveau: typeof o.joursParNiveau === "number" ? o.joursParNiveau : null,
      tarif: typeof o.tarif === "number" ? o.tarif : null,
      plafond: typeof o.plafond === "number" ? o.plafond : null,
      //  ABSENT D'UNE BASE PAS ENCORE MIGRÉE, et c'est pour ça que
      //  `placesRestantes` rend `null` plutôt que zéro dans ce cas : une
      //  planche qui bloquerait tout parce qu'une clef manque serait pire
      //  qu'une planche qui laisse la base refuser.
      depotsMax: typeof o.depotsMax === "number" ? o.depotsMax : null
    };
  }
  function groupesAConfier(liste3) {
    const equipe = liste3.filter((p) => p.ou === "equipe");
    const groupes = [];
    if (equipe.length > 0) {
      groupes.push({
        titre: "Ton \xE9quipe",
        ou: "equipe",
        boite: 0,
        pokemon: equipe
      });
    }
    const parBoite = /* @__PURE__ */ new Map();
    for (const p of liste3) {
      if (p.ou !== "boite") continue;
      const deja = parBoite.get(p.boite);
      if (deja === void 0) parBoite.set(p.boite, [
        p
      ]);
      else deja.push(p);
    }
    for (const no of [
      ...parBoite.keys()
    ].sort((a, b) => a - b)) {
      groupes.push({
        titre: `Bo\xEEte ${no}`,
        ou: "boite",
        boite: no,
        pokemon: parBoite.get(no) ?? []
      });
    }
    return groupes;
  }
  var CONFIER = "wm-confier=";
  var REPRENDRE = "wm-reprendre=";
  var SEPARE = ",";
  function fragmentDesConfies(pokemonIds) {
    return `#${CONFIER}${pokemonIds.join(SEPARE)}`;
  }
  function fragmentDeReprendre(pensionId) {
    return `#${REPRENDRE}${pensionId}`;
  }
  var ENTRE_CLES = "&";
  var ECLORE = "wm-eclore=";
  function fragmentDeLaDemande(d) {
    const cles = [];
    if (d.reprendre !== null && d.reprendre !== void 0 && d.reprendre !== "") {
      cles.push(`${REPRENDRE}${d.reprendre}`);
    }
    if (d.confier !== void 0 && d.confier.length > 0) {
      cles.push(`${CONFIER}${d.confier.join(SEPARE)}`);
    }
    if (d.eclore !== null && d.eclore !== void 0 && d.eclore !== "") {
      cles.push(`${ECLORE}${d.eclore}`);
    }
    return cles.length === 0 ? "" : `#${cles.join(ENTRE_CLES)}`;
  }
  function fragmentDEclore(oeufId) {
    return `#${ECLORE}${oeufId}`;
  }
  function placesRestantes(p) {
    if (p.depotsMax === null) return null;
    return Math.max(0, p.depotsMax - p.sejours.length);
  }
  function phraseDesPlaces(p) {
    const reste = placesRestantes(p);
    if (reste === null || reste > 0) return null;
    const n = p.sejours.length;
    return `Tu as d\xE9j\xE0 ${n} Pok\xE9mon en pension, c'est le maximum. Reprends-en au moins un pour en d\xE9poser un autre.`;
  }
  function joursFactures(s, joursParNiveau, plafond) {
    if (!s.accepte || s.niveaux === 0) return 0;
    if (joursParNiveau === null || plafond === null) return s.jours;
    if (joursParNiveau <= 0 || plafond <= 0) return s.jours;
    return Math.min(s.jours, joursParNiveau * plafond);
  }
  function prixDeLaReprise(s, joursParNiveau = null, plafond = null) {
    if (!s.accepte || s.niveaux === 0) return "Gratuit : il n'a encore rien gagn\xE9.";
    const du = s.tarif * joursFactures(s, joursParNiveau, plafond);
    return `${du.toLocaleString("fr-FR").replace(/ | /g, " ")} \u20BD`;
  }
  function sexeOuNul(brut) {
    return brut === "m" || brut === "f" || brut === "inconnu" ? brut : null;
  }

  // src/adaptateurs/navigateur/module-pension.ts
  var CIBLE2 = "[data-wm-pension]";
  function el11(doc, balise2, classe, texte7) {
    const e = doc.createElement(balise2);
    if (classe !== "") e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  function ligneDuTableau(doc, l, decor, reprise = null) {
    const li = el11(doc, "li", "wm-pension__ligne");
    li.dataset.wmA = l.enAttente ? "attente" : l.auPlafond ? "plafond" : "en-cours";
    const cadre3 = el11(doc, "div", "wm-pension__cadre");
    const adresse2 = decor.spriteDEspece(l.especeId);
    if (adresse2 !== null) {
      const img = doc.createElement("img");
      img.src = adresse2;
      img.alt = "";
      img.loading = "lazy";
      img.className = "wm-pension__sprite";
      cadre3.append(img);
    }
    li.append(cadre3);
    const corps = el11(doc, "div", "wm-pension__corps");
    const titre2 = el11(doc, "p", "wm-pension__nom", l.nom);
    titre2.append(el11(doc, "span", "wm-pension__pastille", l.niveauxGagnes === 0 ? `Niv. ${l.niveauAuDepot}` : `Niv. ${l.niveauAuDepot} \u2192 ${l.niveau}`));
    corps.append(titre2);
    if (l.espece !== l.nom && l.espece !== "") {
      corps.append(el11(doc, "p", "wm-pension__espece", l.espece));
    }
    corps.append(el11(doc, "p", "wm-pension__dresseur", l.pseudo));
    if (l.jauge !== null) {
      const barre = el11(doc, "div", "wm-pension__jauge");
      if (l.jauge.quoi === "niveaux") {
        barre.classList.add("wm-pension__jauge--niveaux");
      }
      const part = l.jauge.sur <= 0 ? 0 : l.jauge.fait / l.jauge.sur * 100;
      const dedans = doc.createElement("i");
      dedans.style.width = `${Math.max(0, Math.min(100, part))}%`;
      barre.append(dedans);
      barre.setAttribute("role", "img");
      barre.setAttribute("aria-label", prochainEnClair(l));
      corps.append(barre);
    }
    li.append(corps);
    const etat = el11(doc, "div", "wm-pension__etat");
    etat.append(el11(doc, "p", "wm-pension__compteur", compteurDuSejour(l)));
    etat.append(el11(doc, "p", "wm-pension__gain", prochainEnClair(l)));
    li.append(etat);
    if (reprise !== null) {
      li.classList.add("wm-pension__ligne--mienne");
      const coin = el11(doc, "div", "wm-pension__reprendre");
      if (reprise.adresse === null) {
        coin.append(el11(doc, "span", "wm-pension__bouton wm-pension__bouton--bloque", "Reprendre"));
      } else {
        const lien3 = doc.createElement("a");
        lien3.className = "wm-pension__bouton";
        lien3.href = reprise.adresse;
        lien3.textContent = "Reprendre";
        lien3.dataset.wmPension = reprise.pensionId;
        coin.append(lien3);
      }
      const sous = el11(doc, "p", "wm-pension__sous-bouton", reprise.empeche ?? reprise.prix);
      sous.dataset.wmSeul = reprise.empeche ?? reprise.prix;
      coin.append(sous);
      li.append(coin);
    }
    return li;
  }
  function poserLeTableau(doc, pensionnaires2, rythme, decor, miens = null) {
    const cible2 = doc.querySelector(CIBLE2);
    if (cible2 === null) return;
    cible2.textContent = "";
    cible2.classList.add("wm-pension");
    if (pensionnaires2 === null) {
      cible2.append(el11(doc, "p", "wm-pension__mot", "La liste des pensionnaires n'a pas pu \xEAtre lue. R\xE9essaie dans un moment."));
      return;
    }
    const lignes = tableauDesPensionnaires(pensionnaires2, rythme);
    if (lignes.length === 0) {
      cible2.append(el11(doc, "p", "wm-pension__mot", "Personne en pension pour l'instant."));
      return;
    }
    const combien = lignes.length;
    const attente = lignes.filter((l) => l.enAttente).length;
    cible2.append(el11(doc, "p", "wm-pension__compte", attente === 0 ? `${combien} Pok\xE9mon en pension` : `${combien} Pok\xE9mon en pension, dont ${attente} qui ${attente > 1 ? "attendent" : "attend"} d'\xEAtre pris`));
    const ul = el11(doc, "ul", "wm-pension__liste");
    for (const l of lignes) {
      ul.append(ligneDuTableau(doc, l, decor, miens?.get(l.pensionId) ?? null));
    }
    cible2.append(ul);
    cible2.append(el11(doc, "p", "wm-pension__pied", `Un niveau tous les ${rythme.joursParNiveau} jours, ${rythme.plafond} au plus. Le s\xE9jour commence quand la pension prend le Pok\xE9mon, pas au d\xE9p\xF4t.`));
  }
  var CIBLE_CONFIER = "[data-wm-pension-confier]";
  var CIBLE_REPRENDRE = "[data-wm-pension-reprendre]";
  function pourquoiPasLui(code) {
    if (code === "EN_COMBAT") return "il est au combat";
    if (code === "AU_MARCHE") return "il est au march\xE9";
    if (code === "DEJA_EN_PENSION") return "il est d\xE9j\xE0 en pension";
    return "il ne peut pas partir pour l'instant";
  }
  function vignette(doc, decor, especeId, nom) {
    const adresse2 = decor.spriteDEspece(especeId);
    if (adresse2 === null) return null;
    const img = doc.createElement("img");
    img.className = "wm-pension__sprite";
    img.src = adresse2;
    img.alt = nom;
    img.loading = "lazy";
    img.width = 64;
    img.height = 64;
    return img;
  }
  function nomDuPokemon(surnom, espece) {
    const propre = surnom?.trim();
    if (propre === void 0 || propre === "") return espece ?? "Pok\xE9mon";
    return espece === null ? propre : `${propre} (${espece})`;
  }
  function poserLaPlancheDeDepot(doc, ma, decor, nomDEspece, connecte) {
    const cible2 = doc.querySelector(CIBLE_CONFIER);
    if (cible2 === null) return;
    cible2.textContent = "";
    cible2.classList.add("wm-pension__planche");
    if (!connecte) {
      cible2.append(el11(doc, "p", "wm-pension__mot", "Connecte ton carnet de bord pour d\xE9poser un Pok\xE9mon d'ici."));
      return;
    }
    const groupes = groupesAConfier(ma.aConfier);
    if (groupes.length === 0) {
      cible2.append(el11(doc, "p", "wm-pension__mot", "Tu n'as aucun Pok\xE9mon \xE0 confier pour l'instant."));
      return;
    }
    const restantes = placesRestantes(ma) ?? 1;
    const plein = phraseDesPlaces(ma);
    if (plein !== null) {
      cible2.append(el11(doc, "p", "wm-pension__mot wm-pension__mot--fort", plein));
    }
    const choisis = /* @__PURE__ */ new Set();
    const barre = el11(doc, "div", "wm-pension__barre");
    const compte = el11(doc, "span", "wm-pension__compte", "");
    const partir = el11(doc, "button", "wm-pension__deposer", "D\xE9poser");
    partir.type = "button";
    const cartes = [];
    const rafraichir = () => {
      const n = choisis.size;
      partir.disabled = n === 0;
      partir.textContent = n === 0 ? "D\xE9poser" : n === 1 ? "D\xE9poser ce Pok\xE9mon" : `D\xE9poser ces ${n} Pok\xE9mon`;
      compte.textContent = restantes === 0 ? "" : n >= restantes ? `Tu as choisi le maximum : ${restantes} ${restantes > 1 ? "places" : "place"}.` : `Tu peux en choisir ${restantes - n} de plus.`;
      for (const c of cartes) {
        const pris = choisis.has(c.id);
        c.bouton.setAttribute("aria-pressed", pris ? "true" : "false");
        c.bouton.classList.toggle("wm-pension__carte--choisie", pris);
        c.bouton.disabled = !pris && n >= restantes;
      }
      joindreAuxReprises();
    };
    const joindreAuxReprises = () => {
      const pris = [
        ...choisis
      ];
      for (const lien3 of doc.querySelectorAll("a.wm-pension__bouton[data-wm-pension]")) {
        const a = lien3;
        const pensionId = a.dataset.wmPension;
        if (pensionId === void 0) continue;
        a.href = decor.adresseDeReponse + fragmentDeLaDemande({
          reprendre: pensionId,
          confier: pris
        });
        const sous = a.closest(".wm-pension__reprendre")?.querySelector(".wm-pension__sous-bouton");
        if (sous === null || sous === void 0) continue;
        const seul4 = sous.dataset.wmSeul ?? sous.textContent ?? "";
        sous.textContent = pris.length === 0 ? seul4 : `${seul4} \u2014 et d\xE9pose ${pris.length === 1 ? "le Pok\xE9mon choisi" : `les ${pris.length} choisis`}`;
      }
    };
    partir.addEventListener("click", () => {
      if (choisis.size === 0) return;
      location.href = decor.adresseDeReponse + fragmentDesConfies([
        ...choisis
      ]);
    });
    const onglets = el11(doc, "div", "wm-pension__onglets");
    const chercher2 = doc.createElement("input");
    chercher2.type = "search";
    chercher2.className = "wm-pension__chercher";
    chercher2.placeholder = "Chercher un Pok\xE9mon";
    chercher2.setAttribute("aria-label", "Chercher un Pok\xE9mon \xE0 confier");
    let ongletOuvert = groupes[0].titre;
    let filtre = "";
    const rangees = [];
    const boutonsDOnglet = [];
    const blocs = [];
    const bredouille = el11(doc, "p", "wm-pension__mot wm-pension__mot--vide", "Aucun Pok\xE9mon de ce nom.");
    bredouille.hidden = true;
    const montrer = () => {
      const cherche = filtre.trim().toLowerCase();
      let vus = 0;
      for (const r of rangees) {
        const pris = cherche === "" ? r.titre === ongletOuvert : r.nom.toLowerCase().includes(cherche);
        r.li.hidden = !pris;
        if (pris) vus += 1;
      }
      for (const g2 of blocs) {
        const dedans = rangees.some((r) => r.groupe === g2.bloc && !r.li.hidden);
        g2.bloc.hidden = !dedans;
      }
      for (const o of boutonsDOnglet) {
        o.b.setAttribute("aria-pressed", cherche === "" && o.titre === ongletOuvert ? "true" : "false");
      }
      bredouille.hidden = vus > 0;
    };
    for (const g2 of groupes) {
      const b = el11(doc, "button", "wm-pension__onglet");
      b.type = "button";
      b.append(el11(doc, "span", "wm-pension__onglet-nom", g2.titre));
      b.append(el11(doc, "span", "wm-pension__onglet-compte", String(g2.pokemon.length)));
      b.addEventListener("click", () => {
        ongletOuvert = g2.titre;
        if (chercher2.value !== "") chercher2.value = "";
        filtre = "";
        montrer();
      });
      boutonsDOnglet.push({
        titre: g2.titre,
        b
      });
      onglets.append(b);
    }
    chercher2.addEventListener("input", () => {
      filtre = chercher2.value;
      montrer();
    });
    const tete = el11(doc, "div", "wm-pension__entete");
    if (groupes.length > 1) tete.append(onglets);
    if (ma.aConfier.length > 12) tete.append(chercher2);
    if (tete.children.length > 0) cible2.append(tete);
    for (const g2 of groupes) {
      const bloc2 = el11(doc, "div", "wm-pension__groupe");
      bloc2.append(el11(doc, "p", "wm-pension__titre", g2.titre));
      const ul = el11(doc, "ul", "wm-pension__choix");
      for (const p of g2.pokemon) {
        const li = el11(doc, "li", "");
        const nom = nomDuPokemon(p.surnom, nomDEspece(p.especeId));
        const bloque = p.empeche !== null || restantes === 0;
        const carte2 = el11(doc, bloque ? "span" : "button", "wm-pension__carte");
        if (bloque) carte2.classList.add("wm-pension__carte--bloquee");
        else {
          const b = carte2;
          b.type = "button";
          b.setAttribute("aria-pressed", "false");
          b.addEventListener("click", () => {
            if (choisis.has(p.id)) choisis.delete(p.id);
            else if (choisis.size < restantes) choisis.add(p.id);
            rafraichir();
          });
          cartes.push({
            id: p.id,
            bouton: b
          });
        }
        const img = vignette(doc, decor, p.especeId, nom);
        if (img !== null) carte2.append(img);
        carte2.append(el11(doc, "span", "wm-pension__nom", nom));
        carte2.append(el11(doc, "span", "wm-pension__sous", `niv. ${p.niveau}`));
        if (p.empeche !== null) {
          carte2.append(el11(doc, "span", "wm-pension__sous wm-pension__sous--bloque", pourquoiPasLui(p.empeche)));
        }
        li.append(carte2);
        ul.append(li);
        rangees.push({
          titre: g2.titre,
          nom,
          li,
          groupe: bloc2
        });
      }
      bloc2.append(ul);
      blocs.push({
        titre: g2.titre,
        bloc: bloc2
      });
      cible2.append(bloc2);
    }
    cible2.append(bredouille);
    montrer();
    if (restantes > 0) {
      barre.append(compte, partir);
      cible2.append(barre);
      rafraichir();
    }
  }
  function reprisesDuLecteur(ma, decor) {
    const par = /* @__PURE__ */ new Map();
    for (const s of ma.sejours) {
      const ici = s.reprenableIci && s.accepte;
      par.set(s.pensionId, {
        pensionId: s.pensionId,
        adresse: ici ? decor.adresseDeReponse + fragmentDeReprendre(s.pensionId) : null,
        //  LE RYTHME ET LE PLAFOND VIENNENT DE `ma_pension` : le prix
        //  dépend des jours facturés, qui s'arrêtent au plafond.
        prix: prixDeLaReprise(s, ma.joursParNiveau, ma.plafond),
        empeche: ici ? null : !s.accepte ? "pas encore pris par la pension" : s.gerant === null ? "d\xE9pos\xE9 dans une autre pension" : `chez ${s.gerant}`
      });
    }
    return par;
  }
  function poserLaReprise(doc, ma, connecte) {
    const cible2 = doc.querySelector(CIBLE_REPRENDRE);
    if (cible2 === null) return;
    cible2.textContent = "";
    cible2.classList.add("wm-pension__reprises");
    if (!connecte) {
      cible2.append(el11(doc, "p", "wm-pension__mot", "Connecte ton carnet de bord pour reprendre un Pok\xE9mon d'ici."));
      return;
    }
    if (ma.sejours.length === 0) {
      cible2.append(el11(doc, "p", "wm-pension__mot", "Tu n'as aucun Pok\xE9mon en pension."));
      return;
    }
    cible2.append(el11(doc, "p", "wm-pension__mot", ma.sejours.length === 1 ? "Ton Pok\xE9mon en pension est dans la liste en haut de ce sujet, avec son bouton de reprise." : `Tes ${ma.sejours.length} Pok\xE9mon en pension sont dans la liste en haut de ce sujet, chacun avec son bouton de reprise.`));
  }
  function poserLesOeufsALaPension(doc, mes, noms, decor, connecte) {
    const cible2 = doc.querySelector(CIBLE_CONFIER);
    if (cible2 === null || !connecte || mes.oeufs.length === 0) return;
    const bloc2 = el11(doc, "div", "wm-pension__oeufs");
    bloc2.append(el11(doc, "p", "wm-pension__titre", "Tes \u0153ufs"));
    const ul = el11(doc, "ul", "wm-pension__oeufs-liste");
    for (const o of mes.oeufs) {
      const li = el11(doc, "li", "");
      li.append(carteDOeuf(doc, o, noms));
      const pas = pourquoiPasEncore(o, mes);
      if (pas === null) {
        const lien3 = doc.createElement("a");
        lien3.className = "wm-pension__bouton";
        lien3.dataset.wmEclore = o.id;
        lien3.href = decor.adresseDeReponse + fragmentDEclore(o.id);
        lien3.textContent = "Faire \xE9clore";
        li.append(lien3);
      } else {
        li.append(el11(doc, "span", "wm-pension__sous wm-pension__sous--bloque", pas));
      }
      ul.append(li);
    }
    bloc2.append(ul);
    cible2.append(bloc2);
  }

  // src/navigateur/engagements.ts
  var entierPositif2 = (v) => Number.isInteger(v) && v > 0;
  var entierOuZero = (v) => Number.isInteger(v) && v >= 0;
  var texte6 = (v) => typeof v === "string" ? v.trim() : "";
  function engagementsDepuis(brut) {
    if (typeof brut !== "object" || brut === null) return null;
    const objets = brut.objets;
    if (!Array.isArray(objets)) return null;
    const sortie = /* @__PURE__ */ new Map();
    for (const o of objets) {
      if (typeof o !== "object" || o === null) continue;
      const r = o;
      if (!entierPositif2(r.objetId) || !entierOuZero(r.enSac) || !entierPositif2(r.engage)) {
        continue;
      }
      const sujets = [];
      for (const s of Array.isArray(r.sujets) ? r.sujets : []) {
        if (typeof s !== "object" || s === null) continue;
        const x = s;
        if (!entierPositif2(x.sujetId) || !entierPositif2(x.quantite)) continue;
        sujets.push({
          sujetId: x.sujetId,
          quantite: x.quantite,
          titre: texte6(x.titre),
          zone: texte6(x.zone)
        });
      }
      if (sujets.length === 0) continue;
      sortie.set(r.objetId, {
        objetId: r.objetId,
        enSac: r.enSac,
        engage: r.engage,
        sujets
      });
    }
    return sortie;
  }
  function manquera(e) {
    return Math.max(0, e.engage - e.enSac);
  }
  function nomDuSujet(s) {
    if (s.titre !== "") return s.titre;
    if (s.zone !== "") return s.zone;
    return `sujet n\xB0 ${s.sujetId}`;
  }
  function listeDesSujets(sujets) {
    return sujets.map((s) => `${nomDuSujet(s)} \xD7${s.quantite}`).join(" \xB7 ");
  }
  function lignesDuSujet(engagements, sujetId) {
    const sortie = [];
    for (const e of engagements.values()) {
      const ici = e.sujets.find((s) => s.sujetId === sujetId);
      if (ici === void 0) continue;
      const ailleurs = e.sujets.filter((s) => s.sujetId !== sujetId);
      const manque = manquera(e);
      if (ailleurs.length === 0 && manque === 0) continue;
      sortie.push({
        objetId: e.objetId,
        ici: ici.quantite,
        ailleurs,
        enSac: e.enSac,
        manquera: manque
      });
    }
    return sortie.sort((a, b) => b.manquera - a.manquera || a.objetId - b.objetId);
  }
  function phraseDuSujet(l, nom) {
    const morceaux2 = [
      `${nom} : ${l.ici} ici`
    ];
    if (l.ailleurs.length > 0) morceaux2.push(`${listeDesSujets(l.ailleurs)} ailleurs`);
    morceaux2.push(`${l.enSac} dans ton sac`);
    const debut = morceaux2.join(" \xB7 ");
    return l.manquera > 0 ? `${debut}. Il en manquera ${l.manquera} : la premi\xE8re cl\xF4ture prendra ce qu'il y a, les suivantes attendront un rachat.` : `${debut}.`;
  }

  // src/adaptateurs/navigateur/module-engagements.ts
  function element5(doc, balise2, classe, texte7) {
    const e = doc.createElement(balise2);
    if (classe !== "") e.className = classe;
    if (texte7 !== void 0) e.textContent = texte7;
    return e;
  }
  async function poserLesEngagements(x) {
    const bilan = x.doc.querySelector(".wm-bilan");
    if (bilan === null) return null;
    const engagements = engagementsDepuis(await x.lire().catch(() => void 0));
    if (engagements === null) return null;
    const lignes = lignesDuSujet(engagements, x.sujetId);
    if (lignes.length === 0) return null;
    const noms = await x.nomsDObjets(lignes.map((l) => l.objetId)).catch(() => /* @__PURE__ */ new Map());
    x.doc.querySelector(".wm-engagements")?.remove();
    const encart = element5(x.doc, "aside", "wm-engagements");
    const titre2 = element5(x.doc, "p", "wm-engagements__titre", "Ton sac et tes autres sujets");
    titre2.id = "wm-engagements-titre";
    encart.setAttribute("aria-labelledby", titre2.id);
    const manque = lignes.some((l) => l.manquera > 0);
    if (manque) encart.classList.add("wm-engagements--manque");
    const liste3 = element5(x.doc, "ul", "wm-engagements__liste");
    for (const l of lignes) {
      liste3.appendChild(ligne2(x.doc, l, noms.get(l.objetId) ?? `objet n\xB0 ${l.objetId}`));
    }
    const regle = element5(x.doc, "p", "wm-engagements__regle", "Rien n'est r\xE9serv\xE9 : un objet reste dans ton sac jusqu'\xE0 la cl\xF4ture du sujet qui l'utilise.");
    encart.append(titre2, liste3, regle);
    bilan.after(encart);
    return encart;
  }
  function ligne2(doc, l, nom) {
    const li = element5(doc, "li", l.manquera > 0 ? "wm-engagements__ligne wm-engagements__ligne--manque" : "wm-engagements__ligne");
    li.appendChild(element5(doc, "span", "", phraseDuSujet(l, nom)));
    if (l.ailleurs.length > 0) {
      const ou = element5(doc, "span", "wm-engagements__ou");
      ou.append(doc.createTextNode(" Voir : "));
      l.ailleurs.forEach((s, i) => {
        if (i > 0) ou.append(doc.createTextNode(", "));
        const a = element5(doc, "a", "", nomDuSujet(s));
        a.href = adresseDuSujet(s.sujetId);
        ou.append(a);
      });
      ou.append(doc.createTextNode("."));
      li.appendChild(ou);
    }
    return li;
  }

  // js/harnais-sommaire.ts
  var g = globalThis;
  g.wmPoserLesEngagements = async (sujetId, reponse, noms) => await poserLesEngagements({
    doc: document,
    sujetId,
    lire: () => Promise.resolve(reponse),
    nomsDObjets: (ids) => Promise.resolve(new Map(ids.filter((i) => noms[i] !== void 0).map((i) => [
      i,
      noms[i]
    ])))
  }) !== null;
  g.wmPoserLeSommaire = (donnees) => {
    const pose = poserLeSommaire({
      doc: document,
      donnees
    });
    poserLaSuivante({
      doc: document,
      donnees
    });
    return pose;
  };
  g.wmPoserLeTheme = () => poserLeTheme(document, new Preferences(new StockageLocal()));
  g.wmPoserLesAvertissements = () => poserLesAvertissements(document);
  g.wmPoserLeProfil = () => poserLeProfil(document);
  g.wmPoserLeRecap = (decor, reponse) => poserLeRecap({
    doc: document,
    decor: decorDuDepot(decor),
    lire: () => Promise.resolve(reponse)
  });
  function decorDuDepot(d) {
    return {
      depot: d.depot,
      vignettes: lireLaCarteDesVignettes(d.vignettes ?? null)
    };
  }
  g.wmMarquerMesMessages = (numero) => marquerMesMessages(document, numero);
  g.wmBrancherLeNouveauSujet = () => brancherLeNouveauSujet(globalThis);
  g.wmHabillerLeMessenger = (numero) => habillerLeMessenger(document, numero ?? null);
  g.wmPoserLaPlanche = (fossiles, sac) => poserLaPlanche(document, lireLesFossiles(fossiles), sac, {
    //  LE HARNAIS SERT LES VRAIES IMAGES depuis le 7 décembre. Il
    //  servait une vignette de 1 × 1 à tout ce qui finit par `.png`,
    //  « c'est la boîte qu'on mesure, pas le dessin » — et c'est
    //  exactement ce qui a caché pendant une semaine que la planche
    //  n'avait AUCUNE image à poser.
    adresseDeFossile: (clef, quoi) => `/img/fossiles/${clef}/${quoi}.png`
  });
  g.wmPoserLaPension = (liste3, rythme, mien = null) => {
    const decor = {
      spriteDEspece: (id) => `/sprites/${id}.png`,
      adresseDeReponse: "/post?t=1028&mode=reply"
    };
    poserLeTableau(document, liste3 === null ? null : pensionnairesDepuis(liste3), rythme, decor, mien === null ? null : reprisesDuLecteur(lireMaPension(mien), decor));
  };
  g.wmPoserLaPlancheDePension = (brut, connecte) => {
    const ma = lireMaPension(brut);
    const decor = {
      spriteDEspece: (id) => `/sprites/${id}.png`,
      adresseDeReponse: "/post?t=1028&mode=reply"
    };
    const noms = {
      25: "Pikachu",
      359: "Absol",
      345: "Lilia"
    };
    const nom = (id) => noms[id] ?? null;
    poserLaPlancheDeDepot(document, ma, decor, nom, connecte);
    poserLaReprise(document, ma, connecte);
  };
  g.wmPoserLesOeufsALaPension = (brut, connecte) => {
    const decor = {
      spriteDEspece: (id) => `/sprites/${id}.png`,
      adresseDeReponse: "/post?t=1028&mode=reply"
    };
    const especes = {
      25: "Pikachu"
    };
    const zones = {
      9: "For\xEAt Mar\xE9cageuse"
    };
    poserLesOeufsALaPension(document, lireMesOeufs(brut), {
      zone: (id) => zones[id] ?? null,
      espece: (id) => especes[id] ?? null
    }, decor, connecte);
  };
  g.wmDessinerLesDepots = () => dessinerLesDepots(dependancesDePension());
  g.wmDessinerLesReprises = () => dessinerLesReprises(dependancesDePension());
  function dependancesDePension() {
    masquerLesMarqueurs(document);
    const noms = {
      359: "Absol",
      408: "Kranidos"
    };
    return {
      doc: document,
      nomDEspece: (id) => noms[id] ?? null,
      spriteDe: (id) => `/sprites/${id}.png`
    };
  }
  g.wmRemplirLaReponse = (fossiles) => remplirLaReponse(document, lireLesFossiles(fossiles), (texte7) => {
    const zone = document.querySelector("#text_editor_textarea");
    if (zone === null) return false;
    const dedans = zone.value.trim();
    zone.value = dedans === "" ? texte7 : `${dedans}

${texte7}`;
    return true;
  });
  g.wmPoserLeBilan = (decor, lignes, especes, objets) => poserLeBilan({
    doc: document,
    decor: decorDuDepot(decor),
    registre: {
      lignesDuSujet: () => Promise.resolve(lignes),
      nomsDObjets: () => Promise.resolve(new Map(Object.entries(objets).map(([k, v]) => [
        Number(k),
        v
      ])))
    },
    catalogue: {
      zones: () => Promise.resolve([]),
      nomEspece: (id) => Promise.resolve(especes[String(id)] ?? null)
    }
  });
  g.wmPoserSonJeu = async (url, cle) => poserSonJeu(document, {
    url,
    clePubliable: cle
  }, "/data/", await decorDesSprites("/data/", "/", STYLE_PAR_DEFAUT));
  g.wmPoserLesPortes = (url, cle) => poserLesPortes(document, {
    url,
    clePubliable: cle
  });
  g.poserLInfobulle = (r) => poserLInfobulle(r);
  g.poserLePreLien = (r) => poserLePreLien(r);
  g.wmPoserLesPreLiens = async (donnees) => {
    const forumId = forumDuRepertoire(document);
    if (forumId === null) return null;
    const lues = [];
    const membres = await lireLesPreLiens(forumId, async (adresse2) => {
      lues.push(adresse2);
      const r = await fetch(adresse2);
      if (!r.ok) throw new Error(String(r.status));
      return await r.text();
    }, memoireDeSession(sessionStorage, Date.now)).catch(() => null);
    poserLeRepertoireDesPreLiens({
      doc: document,
      membres,
      //  `donnees.roles` : la réponse brute de `les_roles()` (0201).
      staff: avecLesRoles(preLiensDuStaff(donnees), rolesDepuis(donnees.roles)),
      photo: (slug2) => `/img/arenes/${slug2}.jpg`
    });
    return lues;
  };
  g.wmPoserLesPostes = (brut, arenes) => poserLesPostesDesRoles(document, rolesDepuis(brut), arenesDepuis(arenes));
  g.wmPoserLesDemandes = (brut, moi, maintenant, avatar) => {
    masquerLesMarqueurs(document);
    const brouillon = BrouillonForumactif.surLaPage(document);
    const formulaire2 = brouillon !== null && moi !== null && poserLeFormulaireDeDemande({
      doc: document,
      brouillon,
      avatar,
      lireLeSujet: (id) => g.wmLireLeSujet(id)
    });
    return poserLeTableauDesDemandes({
      doc: document,
      cartes: lireLeTableau(brut),
      moi,
      maintenant,
      formulaire: formulaire2,
      geste: (messageId, geste) => g.wmGeste(messageId, geste)
    });
  };
  g.wmPoserLeMiracle = (mien, moi, especes) => {
    masquerLesMarqueurs(document);
    const d = {
      doc: document,
      mien: lireMonMiracle(mien),
      moi,
      brouillon: BrouillonForumactif.surLaPage(document),
      especes: new Map(especes),
      spriteDe: (id) => `/sprites/${id}.png`
    };
    poserLeGuichetDuMiracle(d);
    return dessinerLesDemandesDeMiracle(d);
  };
  g.wmPoserLeRefuge = (refuge, mien, moi, especes) => {
    masquerLesMarqueurs(document);
    const d = {
      doc: document,
      refuge: lireLeRefuge(refuge),
      mien: lireMonRefuge(mien),
      moi,
      brouillon: BrouillonForumactif.surLaPage(document),
      especes: new Map(especes),
      spriteDe: (id) => `/sprites/${id}.png`
    };
    poserLeGuichetDuRefuge(d);
    return dessinerLesDemandesDuRefuge(d);
  };
  g.wmPoserLeMarche = (brut, mien, moi, especes) => {
    masquerLesMarqueurs(document);
    const d = {
      doc: document,
      etat: lireLeMarche(brut),
      mien: lireMonMarche(mien),
      moi,
      brouillon: BrouillonForumactif.surLaPage(document),
      especes: new Map(especes),
      spriteDe: (id) => `/sprites/${id}.png`
    };
    poserLeTableauDuMarche(d);
    return dessinerLesTrocs(d);
  };
  g.wmPoserLeTelephone = (lieu) => ({
    barre: poserLaBarreDuBas(document, lieu),
    replis: poserLesReplis(document),
    listes: poserLaRechercheDeBoutique(document)
  });
  g.wmPoserLesCopies = () => poserLesCopies(document);
  g.wmPoserLaRechercheDesAnnexes = (donnees) => {
    poserLesSousOnglets(document);
    return poserLaRechercheDesAnnexes({
      doc: document,
      donnees,
      lire: async (adresse2) => {
        const r = await fetch(adresse2);
        if (!r.ok) throw new Error(String(r.status));
        return await r.text();
      }
    });
  };
  g.wmAllerAuPassage = (ancre) => allerAuPassage(document, ancre);
  g.wmBlocsPerdus = async () => {
    const servie = new DOMParser().parseFromString(await (await fetch(location.pathname)).text(), "text/html");
    const blocs = lireLesBlocs(servie);
    const perdus = blocs.filter((b) => {
      const ok = allerAuPassage(document, ancreDe(b, {
        mots: "",
        mode: "tous",
        sans: "",
        titresSeuls: false,
        dans: ""
      }));
      const cible2 = document.activeElement;
      const y = cible2?.getBoundingClientRect().top ?? -1;
      return !ok || cible2?.classList.contains("wm-passage") !== true || y < 0 || y > innerHeight;
    });
    return [
      `${blocs.length}`,
      ...perdus.map((b) => b.titre)
    ];
  };
})();
