import { assertEquals } from "@std/assert";
import { avatarsDepuisLignes, avecLesAvatarsPortes, compteDuLien } from "./avatars-du-forum.ts";

Deno.test("le numéro de compte se lit dans le lien du profil", () => {
  assertEquals(compteDuLien("/u4"), 4);
  assertEquals(compteDuLien("https://mysteryinrhode.forumactif.com/u12"), 12);
  assertEquals(compteDuLien("/u4groups"), 0);
  assertEquals(compteDuLien("/t12-contexte"), 0);
});

Deno.test("les avatars portés : https seulement, le premier vu gagne", () => {
  const m = avatarsDepuisLignes([
    { lien: "/u4", image: "https://i.postimg.cc/nrShF5MF/jake.jpg" },
    { lien: "/u4", image: "https://ailleurs.test/autre.jpg" },
    { lien: "/u5", image: "http://non-securise.test/erin.jpg" },
    { lien: "/u6", image: "/images/avatars/defaut.png" },
    { lien: "/u7", image: null },
    { lien: "/u8", image: " https://tinyurl.com/mudvvj7s " },
  ]);
  assertEquals([...m], [
    [4, "https://i.postimg.cc/nrShF5MF/jake.jpg"],
    [8, "https://tinyurl.com/mudvvj7s"],
  ]);
});

Deno.test("le forum gagne sur la base, la base reste pour qui n'est pas dans la liste", () => {
  const gens = [
    { forumUserId: 4, avatar: "https://64.media.tumblr.com/ancien.jpg", nom: "Jake" },
    { forumUserId: 5, avatar: "", nom: "Erin" },
    { forumUserId: 9, avatar: "https://base.test/zed.jpg", nom: "Zed" },
  ];
  const portes = new Map([[4, "https://i.postimg.cc/jake.jpg"], [
    5,
    "https://tinyurl.com/erin",
  ]]);
  assertEquals(avecLesAvatarsPortes(gens, portes).map((p) => p.avatar), [
    "https://i.postimg.cc/jake.jpg",
    "https://tinyurl.com/erin",
    "https://base.test/zed.jpg",
  ]);
});
