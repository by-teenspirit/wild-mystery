(() => {
  // src/navigateur/annexes.ts
  var VIDE = {
    sections: []
  };
  function texte(v) {
    return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  }
  function adresse(v) {
    const a = texte(v);
    return /^\/(?!\/)[^\s]*$/.test(a) ? a : null;
  }
  function entreeDepuis(brute) {
    if (typeof brute !== "object" || brute === null) return null;
    const r = brute;
    const titre = texte(r.titre);
    const slug2 = texte(r.slug);
    if (titre === "" || slug2 === "") return null;
    return {
      numero: texte(r.numero),
      slug: slug2,
      titre,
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
        titre: texte(s.titre),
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

  // src/adaptateurs/navigateur/module-annexes.ts
  function element(doc, balise, classe, texte2) {
    const e = doc.createElement(balise);
    e.className = classe;
    if (texte2 !== void 0) e.textContent = texte2;
    return e;
  }
  function entreeEnDOM(doc, e) {
    const li = element(doc, "li", "wm-annexe__entree");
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
    const bloc = element(doc, "div", "wm-annexe__section");
    if (s.titre !== "" && !premiere) {
      bloc.appendChild(element(doc, "p", "wm-annexe__intertitre", s.titre));
    }
    const liste = element(doc, "ul", "wm-annexe__liste");
    for (const e of s.entrees) liste.appendChild(entreeEnDOM(doc, e));
    bloc.appendChild(liste);
    return bloc;
  }
  function poserLeSommaire({ doc, donnees }) {
    const trou = doc.querySelector("[data-wm-sommaire]");
    if (trou === null) return false;
    const sections = sommaireAffiche(sommaireDepuis(donnees), slugDepuisAdresse(doc.location?.pathname ?? ""), pageDeLAdresse(doc.location?.pathname ?? ""));
    if (sections.length === 0) return false;
    trou.textContent = "";
    const entete = element(doc, "div", "wm-annexe__entete");
    const logo = element(doc, "div", "wm-annexe__logo");
    logo.setAttribute("aria-hidden", "true");
    entete.appendChild(logo);
    entete.appendChild(element(doc, "p", "wm-annexe__enseigne", "Les annexes"));
    trou.appendChild(entete);
    sections.forEach((s, i) => trou.appendChild(sectionEnDOM(doc, s, i === 0)));
    amenerLActive(trou);
    return true;
  }
  function amenerLActive(sommaire) {
    if (sommaire.scrollHeight <= sommaire.clientHeight) return;
    const active = sommaire.querySelector('[aria-current="page"]');
    if (active === null) return;
    const liste = sommaire.getBoundingClientRect();
    const cible = active.getBoundingClientRect();
    if (cible.top >= liste.top && cible.bottom <= liste.bottom) return;
    sommaire.scrollTop += cible.top - liste.top - (sommaire.clientHeight - cible.height) / 2;
  }
  function poserLaSuivante({ doc, donnees }) {
    const bouton2 = doc.querySelector("a.wm-suivante__bouton");
    if (bouton2 === null) return false;
    const sections = sommaireAffiche(sommaireDepuis(donnees), slugDepuisAdresse(doc.location?.pathname ?? ""), pageDeLAdresse(doc.location?.pathname ?? ""));
    const toutes = sections.flatMap((s) => s.entrees);
    const ici = toutes.findIndex((e) => e.active);
    if (ici === -1) return false;
    const suite = toutes.slice(ici + 1).concat(toutes.slice(0, ici)).find((e) => e.adresse !== null && !e.aVenir);
    if (suite === void 0 || suite.adresse === null) {
      bouton2.remove();
      return false;
    }
    bouton2.setAttribute("href", suite.adresse);
    const etiquette = bouton2.querySelector(".wm-suivante__etiquette");
    bouton2.textContent = "";
    if (etiquette !== null) bouton2.appendChild(etiquette);
    bouton2.appendChild(doc.createTextNode(` ${suite.titre} \u2192`));
    return true;
  }

  // src/navigateur/theme.ts
  var CHOIX_PAR_DEFAUT = "systeme";
  var CLASSE_SOMBRE = "wm-sombre";
  function estUnChoixDeTheme(valeur) {
    return valeur === "clair" || valeur === "sombre" || valeur === "systeme";
  }
  function themeApplique(choix, systemeEstSombre2) {
    if (choix === "systeme") return systemeEstSombre2 ? "sombre" : "clair";
    return choix;
  }
  function destination(applique) {
    return applique === "clair" ? "sombre" : "clair";
  }
  function choixApresClic(choix, systemeEstSombre2) {
    return destination(themeApplique(choix, systemeEstSombre2));
  }

  // src/adaptateurs/navigateur/coin-outils.ts
  var SVG = "http://www.w3.org/2000/svg";
  function svg(enfants, doc) {
    const racine = doc.createElementNS(SVG, "svg");
    racine.setAttribute("viewBox", "0 0 16 16");
    racine.setAttribute("aria-hidden", "true");
    racine.setAttribute("focusable", "false");
    for (const e of enfants(doc)) racine.appendChild(e);
    return racine;
  }
  function lune(doc) {
    return svg((d) => {
      const p = d.createElementNS(SVG, "path");
      p.setAttribute("d", "M13 9.3A5.6 5.6 0 0 1 6.2 2.6a5.8 5.8 0 1 0 6.8 6.7z");
      p.setAttribute("fill", "currentColor");
      return [
        p
      ];
    }, doc);
  }
  function soleil(doc) {
    return svg((d) => {
      const coeur = d.createElementNS(SVG, "circle");
      coeur.setAttribute("cx", "8");
      coeur.setAttribute("cy", "8");
      coeur.setAttribute("r", "3.1");
      coeur.setAttribute("fill", "currentColor");
      const rayons = d.createElementNS(SVG, "circle");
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
    const bouton2 = doc.createElement("button");
    bouton2.type = "button";
    bouton2.className = `wm-retour__lien ${CLASSE_BOUTON}`;
    const habiller = () => {
      const t = rendre();
      const mot = libelle(t);
      bouton2.textContent = "";
      bouton2.appendChild(destination(t) === "sombre" ? lune(doc) : soleil(doc));
      bouton2.appendChild(doc.createTextNode(mot));
      bouton2.setAttribute("aria-label", `Passer en th\xE8me ${mot.toLowerCase()}`);
    };
    habiller();
    bouton2.addEventListener("click", () => {
      prefs.poserTheme(choixApresClic(prefs.theme(), systemeEstSombre()));
      habiller();
    });
    barre.appendChild(bouton2);
    return true;
  }

  // src/adaptateurs/navigateur/module-tw.ts
  var SANS_LIBELLE = "contenu sensible";
  function libelleDe(balise) {
    for (const nom of [
      "data-wm-tw",
      "data-mot",
      "title"
    ]) {
      const lu = balise.getAttribute(nom);
      if (lu !== null && lu.trim() !== "") return lu.trim();
    }
    return null;
  }
  var INTERDITS = "a, button, input, select, textarea, iframe, p, div, ul, ol, table, blockquote, h1, h2, h3, h4, h5, h6";
  function tientEnLigne(balise) {
    return balise.querySelector(INTERDITS) === null;
  }
  function poserEnLigne(doc, balise) {
    const bouton2 = doc.createElement("button");
    bouton2.type = "button";
    bouton2.className = "wm-tw-mot";
    bouton2.setAttribute("aria-expanded", "false");
    bouton2.setAttribute("aria-label", "Passage masqu\xE9, afficher");
    const texte2 = doc.createElement("span");
    texte2.className = "wm-tw-mot__texte";
    texte2.setAttribute("aria-hidden", "true");
    while (balise.firstChild !== null) texte2.appendChild(balise.firstChild);
    bouton2.appendChild(texte2);
    let epingle = false;
    const montrer = (ouvert) => {
      bouton2.classList.toggle("wm-tw-mot--ouvert", ouvert);
      bouton2.setAttribute("aria-expanded", ouvert ? "true" : "false");
      texte2.setAttribute("aria-hidden", ouvert ? "false" : "true");
      if (ouvert) bouton2.removeAttribute("aria-label");
      else bouton2.setAttribute("aria-label", "Passage masqu\xE9, afficher");
    };
    bouton2.addEventListener("pointerenter", () => montrer(true));
    bouton2.addEventListener("pointerleave", () => montrer(epingle));
    bouton2.addEventListener("focus", () => montrer(true));
    bouton2.addEventListener("blur", () => montrer(epingle));
    bouton2.addEventListener("click", () => {
      epingle = !epingle;
      montrer(true);
    });
    return bouton2;
  }
  function poserLesAvertissements(doc) {
    const balises = doc.querySelectorAll(".postbody .content tw, .postbody .content .wm-tw-source");
    let pose = 0;
    for (const balise of Array.from(balises)) {
      if (balise.closest(".wm-tw") !== null) continue;
      const libelle2 = libelleDe(balise);
      if (libelle2 === null && tientEnLigne(balise)) {
        balise.replaceWith(poserEnLigne(doc, balise));
        pose += 1;
        continue;
      }
      const mot = libelle2 ?? SANS_LIBELLE;
      const numero = `wm-tw-${pose + 1}-${Math.random().toString(36).slice(2, 7)}`;
      const bloc = doc.createElement("div");
      bloc.className = "wm-tw";
      const tete = doc.createElement("div");
      tete.className = "wm-tw__tete";
      const bouton2 = doc.createElement("button");
      bouton2.type = "button";
      bouton2.className = "wm-tw__bouton";
      bouton2.textContent = "Afficher ce passage";
      bouton2.setAttribute("aria-expanded", "false");
      bouton2.setAttribute("aria-controls", numero);
      const etiquette = doc.createElement("span");
      etiquette.className = "wm-tw__mot";
      etiquette.textContent = mot;
      const passage = doc.createElement("div");
      passage.className = "wm-tw__passage";
      passage.id = numero;
      passage.setAttribute("aria-hidden", "true");
      while (balise.firstChild !== null) passage.appendChild(balise.firstChild);
      tete.appendChild(bouton2);
      tete.appendChild(etiquette);
      bloc.appendChild(tete);
      bloc.appendChild(passage);
      bouton2.addEventListener("click", () => {
        const ouvert = bloc.classList.toggle("wm-tw--ouvert");
        bouton2.setAttribute("aria-expanded", ouvert ? "true" : "false");
        passage.setAttribute("aria-hidden", ouvert ? "false" : "true");
        bouton2.textContent = ouvert ? "Masquer ce passage" : "Afficher ce passage";
      });
      balise.replaceWith(bloc);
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
  function sansLeLibelle(texte2) {
    return texte2.replace(/^[^:]*:\s*/, "").trim();
  }
  function champ(racine, libelle2) {
    for (const dl of Array.from(racine.querySelectorAll("dl"))) {
      const dt = dl.querySelector("dt");
      if (dt === null) continue;
      const mot = dt.textContent?.replace(/\s*:\s*$/, "").trim().toLowerCase() ?? "";
      if (mot === libelle2.toLowerCase()) return dl.querySelector("dd");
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
      const texte2 = n.textContent ?? "";
      if (!texte2.includes("*")) continue;
      const avant = texte2.slice(0, texte2.indexOf("*"));
      const apres = texte2.slice(texte2.indexOf("*") + 1);
      const etoile = dt.ownerDocument.createElement("span");
      etoile.className = "wm-profil-page__requis";
      etoile.textContent = "*";
      etoile.setAttribute("title", "Champ obligatoire");
      n.replaceWith(dt.ownerDocument.createTextNode(avant), etoile, dt.ownerDocument.createTextNode(apres));
    }
  }
  function chiffre(doc, nombre, mot) {
    const li = doc.createElement("li");
    li.className = "wm-profil-page__chiffre";
    const b = doc.createElement("b");
    b.className = "wm-profil-page__nombre";
    b.textContent = nombre;
    const s = doc.createElement("span");
    s.className = "wm-profil-page__mot";
    s.textContent = mot;
    li.appendChild(b);
    li.appendChild(s);
    return li;
  }
  function bouton(doc, adresse2, mot, calme = false) {
    const a = doc.createElement("a");
    a.href = adresse2;
    a.className = "wm-profil-page__bouton" + (calme ? " wm-profil-page__bouton--calme" : "");
    a.textContent = mot;
    return a;
  }
  function estLOngletDuProfil(mot) {
    if (mot === null) return true;
    return mot.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() === "profil";
  }
  function poserLeProfil(doc) {
    const gauche = doc.querySelector("#profile-advanced-left");
    const droite = doc.querySelector("#profile-advanced-right");
    if (gauche === null) return false;
    if (doc.querySelector(".wm-profil-page") !== null) return false;
    const identifiant = identifiantDuProfil(doc.location?.pathname ?? "");
    const page = doc.createElement("div");
    page.className = "wm-profil-page";
    const carte = doc.createElement("section");
    carte.className = "wm-profil-page__carte";
    const avatar = droite?.querySelector(".mod-login-avatar img") ?? null;
    if (avatar !== null) {
      avatar.removeAttribute("style");
      avatar.classList.add("wm-profil-page__avatar");
      carte.appendChild(avatar);
    }
    const ident = doc.createElement("div");
    ident.className = "wm-profil-page__ident";
    const tete = doc.createElement("div");
    tete.className = "wm-profil-page__tete";
    const titre = gauche.querySelector("#cp-main h1");
    const nom = doc.createElement("h1");
    nom.className = "wm-profil-page__nom";
    const source = droite?.querySelector(".h3 .usr_grp_clr") ?? titre?.querySelector(".usr_grp_clr") ?? null;
    const colore = source === null ? null : source.cloneNode(true);
    if (colore !== null) nom.appendChild(colore);
    else nom.textContent = titre?.textContent?.trim() ?? "";
    tete.appendChild(nom);
    const bloc = droite?.querySelector(".mod-login-rank") ?? null;
    if (bloc !== null) {
      const mot = sansLeLibelle(bloc.textContent ?? "");
      const image = bloc.querySelector("img");
      if (image !== null) {
        image.classList.add("wm-profil-page__rang-image");
        tete.appendChild(image);
      }
      if (mot !== "") {
        const rang = doc.createElement("span");
        rang.className = "wm-profil-page__rang";
        rang.textContent = mot;
        tete.appendChild(rang);
      }
    }
    ident.appendChild(tete);
    const chiffres = doc.createElement("ul");
    chiffres.className = "wm-profil-page__chiffres";
    const messages2 = champ(gauche, "Messages post\xE9s");
    if (messages2 !== null) {
      chiffres.appendChild(chiffre(doc, messages2.textContent?.trim() ?? "", "messages"));
    }
    const inscription = champ(gauche, "Date d'inscription");
    if (inscription !== null) {
      chiffres.appendChild(chiffre(doc, inscription.textContent?.trim() ?? "", "inscrit\xB7e le"));
    }
    const badges2 = droite?.querySelectorAll(".awards_module .award") ?? [];
    if (badges2.length > 0) {
      chiffres.appendChild(chiffre(doc, String(badges2.length), "badges"));
    }
    if (chiffres.children.length > 0) ident.appendChild(chiffres);
    if (badges2.length > 0) {
      const liste = doc.createElement("ul");
      liste.className = "wm-profil-page__badges";
      for (const b of Array.from(badges2)) {
        const li = doc.createElement("li");
        li.appendChild(b);
        liste.appendChild(li);
      }
      ident.appendChild(liste);
    }
    const actions = doc.createElement("div");
    actions.className = "wm-profil-page__actions";
    if (identifiant !== null) {
      actions.appendChild(bouton(doc, `/privmsg?mode=post&u=${identifiant}`, "Envoyer un message"));
    }
    const pseudo = colore?.textContent?.trim() ?? "";
    if (pseudo !== "") {
      actions.appendChild(bouton(doc, `/spa/${encodeURIComponent(pseudo)}`, "Voir ses messages", true));
      actions.appendChild(bouton(doc, `/sta/${encodeURIComponent(pseudo)}`, "Ses sujets", true));
    }
    if (actions.children.length > 0) ident.appendChild(actions);
    carte.appendChild(ident);
    page.appendChild(carte);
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
        const lien = doc.createElement("a");
        const vise = a.getAttribute("href") ?? "#";
        lien.href = courant && vise === "#" && identifiant !== null ? `/u${identifiant}` : vise;
        lien.className = "wm-onglet" + (courant ? " wm-onglet--actif" : "");
        const mot = doc.createElement("span");
        mot.className = "wm-onglet__mot";
        mot.textContent = a.textContent?.trim() ?? "";
        lien.appendChild(mot);
        if (courant) {
          lien.setAttribute("aria-current", "page");
          ongletOuvert = mot.textContent;
        }
        const item = doc.createElement("li");
        item.appendChild(lien);
        ul.appendChild(item);
      }
      barre.appendChild(ul);
      principal.appendChild(barre);
    }
    const panneau = doc.createElement("section");
    panneau.className = "wm-profil-page__panneau";
    const champs = gauche.querySelector("#profile-tab-field-profil");
    if (champs !== null) {
      const liste = doc.createElement("div");
      liste.className = "wm-profil-page__champs";
      for (const dl of Array.from(champs.querySelectorAll("dl"))) {
        rangerUnChamp(dl);
        liste.appendChild(dl);
      }
      panneau.appendChild(liste);
    }
    const corps = gauche.querySelector("#cp-main");
    if (corps !== null) {
      if (titre !== null) {
        titre.classList.add("wm-profil-page__titre");
        panneau.insertBefore(titre, panneau.firstChild);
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
        const mot = m.match(/[A-Z_]{4,}/);
        if (mot !== null) return mot[0];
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

  // src/navigateur/carnet.ts
  function chiffre2(n) {
    const signe = n < 0 ? "-" : "";
    const entier = Math.abs(Math.trunc(n)).toString();
    let sortie = "";
    for (let i = 0; i < entier.length; i += 1) {
      if (i > 0 && (entier.length - i) % 3 === 0) sortie += "\u202F";
      sortie += entier[i];
    }
    return signe + sortie;
  }

  // src/navigateur/sprites.ts
  var STYLE_PAR_DEFAUT = "forum";
  var VARIANTE_CHROMATIQUE = "forum-chromatique";
  var BOUGE = /* @__PURE__ */ new Set([
    "rencontre",
    "fiche",
    "zone"
  ]);
  function estUnStyleDeSprite(valeur) {
    return valeur === "forum" || valeur === "retro" || valeur === "gba-ds";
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
    constructor(carte, mouvementRefuse = false) {
      this.carte = carte;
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
  function adresseDuSprite(sprites, depot, especeId, style, ou = "pokedex") {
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
      const mot = doc.createElement("p");
      mot.className = "wm-tcard__libre";
      mot.textContent = "Place libre";
      li.append(vide, mot);
      return li;
    }
    if (p.obscur) li.classList.add("wm-tcard__pkmn--obscur");
    const adresse2 = decor.depot === null || decor.sprites === null ? null : adresseDuSprite(decor.sprites, decor.depot, p.especeId, decor.style, "trainer-card");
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
    const surnom = p.surnom?.trim() ?? "";
    nom.textContent = surnom !== "" ? surnom : especes.get(p.especeId) ?? `N\xB0 ${p.especeId}`;
    const niveau = doc.createElement("p");
    niveau.className = "wm-tcard__niveau";
    niveau.textContent = p.enPension ? `niv. ${p.niveau} \xB7 en pension` : `niv. ${p.niveau}`;
    li.append(nom, niveau);
    if (p.obscur) {
      const marque = doc.createElement("p");
      marque.className = "wm-tcard__obscur";
      marque.textContent = "Obscur";
      li.append(marque);
    }
    const sesTypes = types.get(p.especeId) ?? [];
    if (sesTypes.length > 0) {
      const bloc = doc.createElement("p");
      bloc.className = "wm-tcard__types";
      for (const t of sesTypes.slice(0, 2)) {
        const pastille = doc.createElement("span");
        pastille.className = `wm-type wm-type--${t}`;
        pastille.setAttribute("data-wm-type", t);
        pastille.textContent = t.charAt(0).toUpperCase() + t.slice(1);
        bloc.append(pastille);
      }
      li.append(bloc);
    }
    li.setAttribute("tabindex", "0");
    li.append(bulleDeLaCarte(doc, p, especes, sesTypes));
    return li;
  }
  function bulleDeLaCarte(doc, p, especes, sesTypes) {
    const espece = especes.get(p.especeId) ?? `N\xB0 ${p.especeId}`;
    const surnom = p.surnom?.trim() ?? "";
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
      const signe = doc.createElement("span");
      signe.className = "wm-infobulle__sexe";
      signe.setAttribute("data-wm-sexe", p.sexe);
      signe.title = p.sexe === "f" ? "Femelle" : "M\xE2le";
      signe.textContent = p.sexe === "f" ? "\u2640" : "\u2642";
      signes.append(signe);
      bulle.append(signes);
    }
    if (sesTypes.length > 0) {
      const liste = doc.createElement("ul");
      liste.className = "wm-infobulle__types";
      for (const t of sesTypes.slice(0, 2)) {
        const li = doc.createElement("li");
        li.className = "wm-infobulle__type";
        li.setAttribute("data-wm-type", t);
        li.textContent = t.charAt(0).toUpperCase() + t.slice(1);
        liste.append(li);
      }
      bulle.append(liste);
    }
    const etat = p.enPension ? "En pension" : p.obscur ? "Obscur" : "";
    if (etat !== "") {
      const mot = doc.createElement("span");
      mot.className = "wm-infobulle__etat";
      mot.textContent = etat;
      bulle.append(mot);
    }
    return bulle;
  }
  function poserLEquipe(carte, donnees, especes, types, decor) {
    const liste = carte.querySelector("[data-wm-tcard-equipe]");
    if (liste === null) return;
    const doc = carte.ownerDocument;
    const places = Array(PLACES).fill(null);
    for (const p of donnees.equipe) {
      const i = p.place !== null && p.place >= 1 && p.place <= PLACES ? p.place - 1 : places.indexOf(null);
      if (i >= 0 && places[i] === null) places[i] = p;
    }
    liste.replaceChildren(...places.map((p) => caseDEquipe(doc, p, especes, types, decor)));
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
  async function lire(racine, nom) {
    return await fetch(`${racine}${nom}`, {
      credentials: "omit"
    }).then((r) => r.ok ? r.json() : null).catch(() => null);
  }
  async function decorDesSprites(racineDesDonnees, depot, style) {
    const couverture = await lire(racineDesDonnees, "sprites-couverture.json");
    return {
      depot,
      sprites: couverture === null ? null : new Sprites(couverture, false),
      style
    };
  }

  // src/adaptateurs/navigateur/module-profil-jeu.ts
  var MARQUEUR = ".wm-profil-page__jeu[data-wm-membre]";
  async function lire2(racine, nom) {
    return await fetch(`${racine}${nom}`, {
      credentials: "omit"
    }).then((r) => r.ok ? r.json() : null).catch(() => null);
  }
  function chiffreDuJeu(doc, nombre, mot) {
    const li = doc.createElement("li");
    li.className = "wm-profil-page__chiffre";
    const b = doc.createElement("b");
    b.className = "wm-profil-page__nombre";
    b.textContent = nombre;
    const s = doc.createElement("span");
    s.className = "wm-profil-page__mot";
    s.textContent = mot;
    li.append(b, s);
    return li;
  }
  async function poserSonJeu(doc, acces, racineDesDonnees, decor) {
    const section = doc.querySelector(MARQUEUR);
    if (section === null) return false;
    const forumUserId = Number(section.dataset.wmMembre);
    if (!Number.isInteger(forumUserId) || forumUserId <= 0) return false;
    const brut = await appeler(acces, "carte_dresseur", {
      forumUserId
    }).catch(() => null);
    if (brut === null || typeof brut !== "object") return false;
    const d = brut;
    const [especesBrut, typesBrut] = await Promise.all([
      lire2(racineDesDonnees, "especes.json"),
      lire2(racineDesDonnees, "especes-fiches.json")
    ]);
    const titre = doc.createElement("h2");
    titre.className = "wm-profil-page__titre";
    titre.textContent = "Son jeu";
    const chiffres = doc.createElement("ul");
    chiffres.className = "wm-profil-page__chiffres wm-profil-page__chiffres--jeu";
    chiffres.append(chiffreDuJeu(doc, d.palier === null ? "\u2014" : String(d.palier), "palier"), chiffreDuJeu(doc, chiffre2(d.pokedollars), "pok\xE9dollars"), chiffreDuJeu(doc, String(d.badges.length), "badges gagn\xE9s"));
    const mot = doc.createElement("p");
    mot.className = "wm-profil-page__surtitre";
    mot.textContent = "Son \xE9quipe";
    const liste = doc.createElement("ul");
    liste.className = "wm-tcard__equipe";
    liste.setAttribute("data-wm-tcard-equipe", "");
    section.replaceChildren(titre, chiffres, mot, liste);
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
    for (const ligne of brut) {
      if (typeof ligne !== "object" || ligne === null) continue;
      const o = ligne;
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
  function messagesDepuis(texte2) {
    if (typeof texte2 !== "string") return null;
    const m = /(\d[\d   ]*)/.exec(texte2);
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
    const ligne = ligneDuJeu(fait, nb);
    ou.textContent = ligne;
    ou.hidden = ligne === "";
    return ligne !== "";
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

  // src/navigateur/confort.ts
  var CONFORTS = [
    "animations",
    "texte",
    "espacement",
    "liens",
    "dyslexie"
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

  // src/navigateur/preferences.ts
  var CLE_THEME = "wm.theme";
  var CLE_SPRITES = "wm.sprites";
  var CLE_CONFORT = "wm.confort";
  var Preferences = class {
    stockage;
    constructor(stockage) {
      this.stockage = stockage;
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
    poserTheme(choix) {
      this.ecrire(CLE_THEME, choix);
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
  };

  // src/adaptateurs/navigateur/stockage.ts
  var StockageLocal = class {
    lire(cle) {
      return localStorage.getItem(cle);
    }
    ecrire(cle, valeur) {
      localStorage.setItem(cle, valeur);
    }
  };

  // js/harnais-sommaire.ts
  var g = globalThis;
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
  g.wmPoserSonJeu = async (url, cle) => poserSonJeu(document, {
    url,
    clePubliable: cle
  }, "/data/", await decorDesSprites("/data/", "/", STYLE_PAR_DEFAUT));
  g.poserLInfobulle = (r) => poserLInfobulle(r);
})();
