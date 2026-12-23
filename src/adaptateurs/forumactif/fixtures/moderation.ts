// Pages de modération relevées le 23 décembre sur /t1033 (jetons faux).

/** Les champs relevés le 23 décembre sur `/post?p=15869&mode=editpost`,
 *  dans leur ordre ; les jetons sont faux. */
export function formulaireDEdition(
  {
    titre = "test fouille new",
    message =
      "&lt;div class=&quot;wm-bilanp&quot;&gt;Bilan &amp; butin&lt;/div&gt;\n[[WM:eyJzIjoxMDMzfQ:WM-7K4P-9QX]]",
    moderateur = true,
    html = false,
  } = {},
): string {
  return `<html><body><form action="/search" name="recherche"><input type="text" name="search_keywords" value="x" /></form>
<form action="/post" method="post" name="post" enctype="multipart/form-data">
<input class="inputbox medium" type="text" name="subject" value="" maxlength="255" title="La longueur du titre" onkeypress="if (event.keyCode==13){return false}" />
<textarea id="text_editor_textarea" name="message">${message}</textarea>
<input class="inputbox medium" style="width:63%" type="text" name="edit_reason" value="" maxlength="255" />
<input type="hidden" name="auth[]" value="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" />
<input type="hidden" name="auth[]" value="bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" />
<input type="hidden" name="mode" value="editpost" />
<input type="hidden" name="p" value="15869" />
<input type="hidden" name="lt" value="15872" />
<input class="button2" type="submit" name="preview" value="Prévisualiser" tabindex="5" />
<input class="button1" type="submit" name="post" value="Envoyer" title="Envoyer" tabindex="6" accesskey="s"  />
${
    moderateur
      ? `<input type="text" class="inputbox medium" name="modif_topic_title" id="modif_topic_title" value="${titre}" maxlength="255" onkeypress="if (event.keyCode==13){return false}" />`
      : ""
  }
<input type="checkbox" name="disable_html" ${html ? 'checked="checked"' : ""}/>
<input type="checkbox" name="disable_bbcode" />
<input type="checkbox" name="disable_smilies" />
<input type="checkbox" name="notify"checked="checked" />
<input type="checkbox" name="delete" />
</form></body></html>`;
}

/** Les boutons de modération relevés sur /t1033, jeton faux. */
export function pageDuSujet(sujetId: number, verrou: "lock" | "unlock" | null): string {
  const tid = "0123456789abcdef0123456789abcdef";
  const bouton = (mode: string, alt: string) =>
    `<a href="/modcp?mode=${mode}&amp;t=${sujetId}&amp;tid=${tid}" class="btn btn-flat"><img src="x.png" alt="${alt}" /></a>`;
  return `<div>
<a href="/modcp?mode=ip&amp;p=15869&amp;t=${sujetId}&amp;tid=${tid}"></a>
${bouton("delete", "Supprimer le sujet")}${bouton("move", "Déplacer le sujet")}
${
    verrou === null
      ? ""
      : bouton(verrou, verrou === "lock" ? "Verrouiller le sujet" : "Déverrouiller")
  }
<a href="/modcp?mode=lock&amp;t=999&amp;tid=${tid}">un autre sujet</a>
<a href="/modcp?f=3&amp;tid=${tid}">modérer ce forum</a></div>`;
}

