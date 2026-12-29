//  Écrit les six messages de validation prêts à coller à la main, un par
//  groupe : `deno run -RW outils/messages-de-validation.ts`.
//  Le chemin normal reste « Valider et lier », qui remplit tout seul.
import {
  ACCUEIL_DU_GROUPE,
  messageAPoster,
} from "../src/navigateur/message-de-bienvenue.ts";

const ici = new URL("../templates/messages-de-validation/", import.meta.url);
Deno.mkdirSync(ici, { recursive: true });
for (const groupe of Object.keys(ACCUEIL_DU_GROUPE) as (keyof typeof ACCUEIL_DU_GROUPE)[]) {
  Deno.writeTextFileSync(
    new URL(`${groupe}.html`, ici),
    messageAPoster({ groupe, nom: "PRÉNOM", mot: "TON MOT ICI" }) + "\n",
  );
}
