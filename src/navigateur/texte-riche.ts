// ════════════════════════════════════════════════════════════════════
//  src/navigateur/texte-riche.ts
//
//  « Souvent, on écrit sur un équivalent de Google Docs parce que c'est
//  agréable. » — 27 décembre.
//
//  L'onglet Écrire montre le texte MIS EN FORME (gras en gras, couleur
//  en couleur), mais ce qui est gardé, compté et envoyé reste le code
//  que le forum lit : du HTML, avec des retours à la ligne que
//  Forumactif change lui-même en `<br>`.
//
//  Ce fichier passe de l'un à l'autre, sans DOM, pour être mesuré à
//  part :
//
//    · `versLaPage(code)` : ce qu'on pose dans la zone `contenteditable`.
//      Rend aussi `propre` : faux quand le code contient des balises ou
//      des attributs que la zone ne sait pas garder. Ce texte-là s'ouvre
//      en mode code, pour ne rien abîmer : un modèle collé avec ses
//      classes et ses tableaux ne doit pas perdre sa forme parce qu'on
//      a ouvert le brouillon.
//
//    · `versLeForum(html)` : ce que la zone contient, rendu en code.
//      Les `<div>` que le navigateur crée à chaque Entrée deviennent des
//      retours à la ligne ; ce qui n'est pas permis est retiré, son
//      texte gardé.
// ════════════════════════════════════════════════════════════════════

/** Les balises gardées, sous le nom qu'on écrit. */
const NOM: Readonly<Record<string, string>> = {
  b: "b",
  strong: "b",
  i: "i",
  em: "i",
  u: "u",
  s: "s",
  strike: "s",
  del: "s",
  span: "span",
  a: "a",
  img: "img",
  div: "div",
  p: "div",
  center: "center",
  br: "br",
  ul: "ul",
  ol: "ol",
  li: "li",
  blockquote: "blockquote",
  h3: "h3",
  h4: "h4",
  sup: "sup",
  sub: "sub",
  hr: "hr",
};

const VIDES = new Set(["br", "img", "hr"]);

/** Les balises qui font un bloc sur le forum : pas de retour à la ligne
 *  à écrire autour, sinon Forumactif ajoute un `<br>` de trop. */
const BLOCS = new Set(["h3", "h4", "ul", "ol", "li", "blockquote", "hr", "center"]);

/** Les propriétés de style qu'on garde. Les autres (position, marges,
 *  `url(…)`) n'ont rien à faire dans un message. */
const STYLES = new Set([
  "color",
  "background-color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-decoration",
  "text-decoration-line",
  "text-align",
]);

const VALEUR_SURE = /^[#\w\s,.'"%()+-]{1,80}$/;
const VOIX = /^[a-z0-9:_-]{1,40}$/;
const ALIGNS = new Set(["left", "center", "right", "justify"]);

type Jeton =
  | { readonly t: "texte"; readonly v: string }
  | {
    readonly t: "ouvre" | "ferme";
    readonly nom: string;
    readonly attrs: ReadonlyArray<readonly [string, string]>;
    readonly brut: string;
  }
  | { readonly t: "autre"; readonly v: string };

/** Découpe un code en balises et en texte. Tolérant : un `<` qui
 *  n'ouvre pas de balise reste du texte. */
export function decouper(code: string): Jeton[] {
  const sortie: Jeton[] = [];
  const motif =
    /<!--[\s\S]*?-->|<!\w[^>]*>|<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>|<|[^<]+/g;
  for (const m of code.matchAll(motif)) {
    const tout = m[0];
    if (m[2] !== undefined) {
      const nom = m[2].toLowerCase();
      const attrs: Array<readonly [string, string]> = [];
      const motifAttr = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;
      const reste = (m[3] ?? "").replace(/\/\s*$/, "");
      for (const a of reste.matchAll(motifAttr)) {
        let v = a[2] ?? "";
        if (v.startsWith('"') || v.startsWith("'")) v = v.slice(1, -1);
        attrs.push([a[1].toLowerCase(), v]);
      }
      sortie.push({ t: m[1] === "/" ? "ferme" : "ouvre", nom, attrs, brut: tout });
    } else if (tout.startsWith("<!--") || tout.startsWith("<!")) {
      sortie.push({ t: "autre", v: tout });
    } else if (tout === "<") {
      sortie.push({ t: "texte", v: "&lt;" });
    } else {
      sortie.push({ t: "texte", v: tout });
    }
  }
  return sortie;
}

/** Le style gardé, dans un ordre stable. Rend aussi ce qui a été jeté. */
function trierLeStyle(style: string, permis: ReadonlySet<string>): {
  garde: string;
  jete: boolean;
} {
  const gardes: string[] = [];
  let jete = false;
  for (const decl of style.split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) {
      if (decl.trim() !== "") jete = true;
      continue;
    }
    const prop = decl.slice(0, i).trim().toLowerCase();
    const val = decl.slice(i + 1).trim();
    if (
      !permis.has(prop) || !VALEUR_SURE.test(val) || /url\s*\(|expression/i.test(val)
    ) {
      jete = true;
      continue;
    }
    gardes.push(`${prop}:${val.replace(/\s+/g, " ")}`);
  }
  return { garde: gardes.join(";"), jete };
}

function adresseSure(v: string): boolean {
  return /^(https?:\/\/|\/(?!\/))[^\s"'<>]*$/i.test(v.trim());
}

/** Les attributs gardés d'une balise, et s'il en a été jeté. */
function trierLesAttributs(
  nom: string,
  attrs: ReadonlyArray<readonly [string, string]>,
): { texte: string; jete: boolean } {
  const gardes: string[] = [];
  let jete = false;
  for (const [cle, val] of attrs) {
    if (cle === "style" && (nom === "span" || nom === "div" || nom === "center")) {
      const permis = nom === "span"
        ? new Set([...STYLES].filter((s) => s !== "text-align"))
        : new Set(["text-align", "color", "font-family"]);
      const { garde, jete: j } = trierLeStyle(val, permis);
      if (j) jete = true;
      if (garde !== "") gardes.push(`style="${garde}"`);
    } else if (cle === "href" && nom === "a" && adresseSure(val)) {
      gardes.push(`href="${val.trim()}"`);
    } else if (cle === "src" && nom === "img" && adresseSure(val)) {
      gardes.push(`src="${val.trim()}"`);
    } else if (cle === "alt" && nom === "img") {
      gardes.push(`alt="${val.replace(/"/g, "&quot;")}"`);
    } else if (
      (cle === "width" || cle === "height") && nom === "img" && /^\d{1,4}$/.test(val)
    ) {
      gardes.push(`${cle}="${val}"`);
    } else if (cle === "align" && nom === "div" && ALIGNS.has(val.toLowerCase())) {
      gardes.push(`style="text-align:${val.toLowerCase()}"`);
    } else if (cle === "data-wm-voix" && nom === "span" && VOIX.test(val)) {
      gardes.push(`data-wm-voix="${val}"`);
    } else if ((cle === "data-wm-hrp" || cle === "data-wm-pensee") && nom === "span") {
      gardes.push(`${cle}=""`);
    } else if (cle === "data-wm-scene" && nom === "div") {
      gardes.push(`data-wm-scene=""`);
    } else if (cle === "dir" || cle === "class" && val.trim() === "") {
      //  Des restes du navigateur, sans effet : jetés sans le dire.
    } else {
      jete = true;
    }
  }
  return { texte: gardes.length === 0 ? "" : " " + gardes.join(" "), jete };
}

/** Ce que la zone d'écriture reçoit pour un code donné. */
export function versLaPage(code: string): { html: string; propre: boolean } {
  let propre = true;
  let html = "";
  for (const j of decouper(code)) {
    if (j.t === "texte") {
      html += j.v.replace(/\r\n?/g, "\n").replace(/\n/g, "<br>");
      continue;
    }
    if (j.t === "autre") {
      propre = false;
      continue;
    }
    const nom = NOM[j.nom];
    if (nom === undefined) {
      propre = false;
      continue;
    }
    if (j.t === "ferme") {
      if (!VIDES.has(nom)) html += `</${nom}>`;
      continue;
    }
    const { texte, jete } = trierLesAttributs(nom, j.attrs);
    if (jete) propre = false;
    html += `<${nom}${texte}>`;
  }
  return { html, propre };
}

/** Le code à garder et à envoyer, pour ce que la zone contient. */
export function versLeForum(html: string): string {
  let sortie = "";
  /** La balise ouverte qui avait du sens, ou `null` pour celle qu'on
   *  a sautée : il faut savoir quoi fermer. */
  const pile: Array<string | null> = [];
  /** Vrai juste après la fin d'un bloc : le saut de ligne qui suivrait
   *  ferait un vide de trop sur le forum. */
  let apresBloc = false;

  const finDeLigne = () => {
    if (apresBloc) return;
    if (sortie !== "" && !sortie.endsWith("\n")) sortie += "\n";
  };
  const avantBloc = () => {
    if (sortie.endsWith("\n")) sortie = sortie.slice(0, -1);
  };

  for (const j of decouper(html)) {
    if (j.t === "autre") continue;
    if (j.t === "texte") {
      const v = j.v.replace(/&nbsp;|\u00a0/g, " ").replace(/\n/g, " ");
      if (v === "") continue;
      sortie += v;
      apresBloc = false;
      continue;
    }
    const nom = NOM[j.nom];
    if (j.t === "ouvre") {
      if (nom === "br") {
        sortie += "\n";
        apresBloc = false;
        continue;
      }
      if (
        nom === undefined ||
        nom === "img" && !j.attrs.some(([c, v]) => c === "src" && adresseSure(v))
      ) {
        if (nom === undefined && !VIDES.has(j.nom)) pile.push(null);
        continue;
      }
      const { texte } = trierLesAttributs(nom, j.attrs);
      if (nom === "div") {
        if (texte === "") {
          //  UNE LIGNE NUE : le navigateur l'a créée à l'Entrée.
          finDeLigne();
          pile.push("ligne");
          continue;
        }
        avantBloc();
        sortie += `<div${texte}>`;
        pile.push("div");
        apresBloc = false;
        continue;
      }
      if (BLOCS.has(nom)) avantBloc();
      sortie += `<${nom}${texte}>`;
      apresBloc = false;
      if (!VIDES.has(nom)) pile.push(nom);
      else if (BLOCS.has(nom)) apresBloc = true;
      continue;
    }
    // fermeture
    if (nom === undefined || VIDES.has(nom)) {
      if (nom === undefined && pile[pile.length - 1] === null) pile.pop();
      continue;
    }
    //  ON FERME CE QU'ON A OUVERT, dans l'ordre de la pile : un code mal
    //  imbriqué venu de la zone ne doit pas en sortir mal imbriqué.
    let i = -1;
    for (let k = pile.length - 1; k >= 0; k--) {
      const x = pile[k];
      if (x === null) continue;
      if (nom === "div" ? x === "div" || x === "ligne" : x === nom) {
        i = k;
        break;
      }
    }
    if (i < 0) continue;
    const ferme = pile.splice(i);
    for (const f of ferme.reverse()) {
      if (f === null) continue;
      if (f === "ligne") {
        if (!sortie.endsWith("\n") && !apresBloc) sortie += "\n";
        continue;
      }
      if (sortie.endsWith("\n") && (f === "div" || BLOCS.has(f))) sortie = sortie.slice(0, -1);
      sortie += `</${f}>`;
      apresBloc = f === "div" || BLOCS.has(f);
    }
  }
  for (const f of pile.reverse()) {
    if (f !== null && f !== "ligne") sortie += `</${f}>`;
  }
  return sortie.replace(/\n+$/, "");
}

/** Les mots du texte tel qu'on le lit : sans balises, sans entités. */
export function texteNu(code: string): string {
  return code
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}
