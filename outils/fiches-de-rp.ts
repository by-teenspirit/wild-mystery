// outils/fiches-de-rp.ts — écrit data/fiches-de-rp.json, lu par outils/balises.py.
//
//     deno run -A outils/fiches-de-rp.ts && python3 outils/balises.py
import { lesFichesDuSujet } from "../src/navigateur/fiches-de-rp.ts";

const sortie = new URL("../data/fiches-de-rp.json", import.meta.url);
await Deno.writeTextFile(sortie, JSON.stringify(lesFichesDuSujet(), null, 2) + "\n");
console.log(`fiches de RP : ${lesFichesDuSujet().length} écrites`);
