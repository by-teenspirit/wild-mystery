# La recette de Wild Mystery

**À dérouler après chaque livraison complète**, c'est-à-dire après un
`git push` suivi d'un tag `v*`. Compter **un quart d'heure**.

Elle ne vérifie **pas** le code : le CI le fait déjà, et mieux — 318
essais de domaine, 481 d'usage, 557 d'adaptateurs, 877 de navigateur,
294 de contrat sur un vrai PostgreSQL, 534 garanties pgTAP, quarante-huit
règles de garde-fou, les harnais et le contraste des pages.

Elle vérifie **le chemin entre un CI vert et un forum qui marche**.
C'est là que vivent les pannes qui ont coûté le plus cher : au 10
décembre, le CI était vert depuis le passage 84 et la production a mis
**cinq pannes de plus** à fonctionner, dont aucune n'était du code. Ce
chemin n'était pas emprunté depuis deux mois, et il en portait cinq
empilées.

> **Tout se lit en lecture seule.** Aucun point de cette recette ne
> publie, ne supprime ni ne modifie quoi que ce soit.

---

## Avant de commencer

| | |
|---|---|
| Le CI du commit poussé | vert, les huit travaux |
| Le tag | poussé, et le travail *Déploiement* vert |
| Le compte | **un compte de joueur**, pas le tien de fondatrice |

Le dernier point est le plus souvent oublié et le plus coûteux : une
fondatrice voit tout, un joueur voit ce que les droits lui laissent, et
c'est la moitié des surprises. Garde ta session de fondatrice dans une
fenêtre, et ouvre le reste dans une fenêtre privée.

---

## Passage 1 · Le code est-il arrivé ?

Ouvre **n'importe quel sujet du forum**, connectée, puis la console
(F12) et colle **`outils/recette.js`**. Elle ne modifie rien : des
lectures et un tableau.

Elle répond en une seconde sur six points, et chacun porte une panne
réelle :

| ligne | ce qu'elle attrape |
|---|---|
| **le script** | `overall_header` pointant jsDelivr au lieu de `github.io`. jsDelivr résout une branche vers un commit **et garde cette résolution** : le forum sert alors un JS figé, et aucune purge n'y change rien. C'est la panne du 4 décembre, trois tours de « je ne vois pas les modifications » sur un dépôt parfaitement à jour. |
| **un seul script** | deux `wild-mystery.js` chargés, ce qui pose tout en double. |
| **la feuille** | la même chose pour le CSS. |
| **les trois fichiers de données** | un `data/` oublié dans un chemin collé à la main. Celui de `carte-a-coller.html` a tourné **deux mois en production** en rendant 404 toutes les cinq minutes sans que rien ne le voie. |
| **la base** | la base injoignable, auquel cas carnet, sac et pokédex sont vides sans rien dire. |
| **les sprites** | un sprite rééchantillonné pendant que `image-rendering: pixelated` est posé — hachures garanties, dans un sens comme dans l'autre. |
| **le compte** | **lis cette ligne.** Elle dit avec quels yeux tu regardes tout le reste. |

**Tout doit dire `ok`.** Si le script ou la feuille sont faux, arrête-toi
là : rien de ce qui suit ne voudra dire quoi que ce soit.

---

## Passage 2 · La base est-elle à jour ?

Colle **`outils/sonde-des-migrations.sql`** dans l'éditeur SQL de
Supabase, sans rien sélectionner. Elle lit le catalogue, ne modifie
rien, et ne rend **que ce qui manque**.

- Attendu : `la base porte les 0001 à 0124 — rien ne manque`.
- Sinon : une ligne par objet absent, avec le numéro de sa migration.

> Cette sonde s'engendre depuis `supabase/migrations/` et la règle 48
> du garde-fou refuse qu'elle prenne du retard. Celle d'avant, écrite à
> la main, s'était arrêtée à la **0025 sur 124** : elle a passé
> quatre-vingt-dix-neuf migrations à répondre « tout va bien » à une
> question qu'elle ne posait plus.

**Ce qu'elle ne dit pas** : si le *corps* des fonctions est à jour. Une
fonction peut porter son nom et le code d'il y a vingt migrations —
c'est précisément ce qui est arrivé le 10 décembre. Seul le rejeu des
migrations le dit, et c'est le travail *base* du CI.

---

## Passage 3 · La relève tourne-t-elle, et avec le bon code ?

La fonction Edge **ne se sonde pas depuis un navigateur** : elle est
appelée par une tâche planifiée, jamais par une page, donc elle
n'autorise aucune origine et un `fetch` depuis le forum meurt au
préflight. Essayé le 16 décembre, sans et avec clé.

Son signe est meilleur que son numéro de version — c'est **la forme de
ce qu'elle publie** :

1. Ouvre le dernier message du **Maître du Jeu** dans le sujet de
   service concerné par la livraison.
2. Vérifie qu'il porte **la forme que la livraison vient d'introduire**.

Un message à l'ancienne forme veut dire que la fonction n'a pas été
déployée — presque toujours parce qu'on a **poussé sans taguer** : le
déploiement ne part que sur un tag `v*`.

> **Piège connu** : la fonction importe du code hors de
> `supabase/functions/`, et le CLI ne regarde que ce dossier pour
> décider s'il y a quelque chose à envoyer. Sans toucher à
> `index.ts`, il répond « No change found » et **laisse l'ancien code en
> ligne**. C'est pour ça que `VERSION` doit changer à chaque envoi.

---

## Passage 4 · Les pages collées sont-elles à jour ?

Le JS et le CSS partent en ligne tout seuls au push. **Les pages
collées, non** : leur corps vit dans le panneau d'administration, et une
page collée il y a trois semaines porte ce qu'elle portait ce jour-là.

Si la livraison a touché un fichier `pages/*.html`, recolle le
`.a-publier.html` correspondant. Les six :

```
pages/annexe-arenes-colosseums-ligues.a-publier.html
pages/annexe-celebrites-de-rhode.a-publier.html
pages/annexe-groupes.a-publier.html
pages/annexe-guide-du-dresseur.a-publier.html
pages/annexe-la-region-et-ses-zones.a-publier.html
pages/carnet.a-publier.html
```

Pour savoir si une page a bougé sans ouvrir le panneau : le répertoire
porte une **empreinte** (`data-wm-empreinte`), et le cadre servi par
Pages la remplace tout seul quand elle diffère. Les autres pages n'ont
pas ce filet — il faut regarder le commit.

Même chose pour les **templates** : `simple_header`, `overall_header` et
les autres sont à recoller à la main, et le CI ne peut pas le savoir.

---

## Passage 5 · Le parcours d'un joueur

Avec le **compte de joueur**, dans l'ordre. C'est ici que les yeux
servent : tout ce qui précède est mécanique.

- [ ] **Le carnet s'ouvre** et montre les bonnes places.
- [ ] **Les quinze boîtes** s'affichent, chacune avec son remplissage.
- [ ] **Un Pokémon se déplace** par glisser-déposer, et l'écran dit
      « Enregistré ». Recharge : il est toujours à sa nouvelle place.
      *La sauvegarde est immédiate et sans bouton — c'est écrit sur la
      page, et c'est ce que cette ligne vérifie.*
- [ ] **Un surnom se change**, et il tient après rechargement.
- [ ] **Une capacité s'oublie**, une autre se déplace entre les quatre
      cases, et le plan des capacités à venir est dans le bon ordre
      **numérique** — 1, 3, 5, 10, 15, 40 et non 1, 10, 15, 3, 40, 5.
      *Le tri s'est fait sur du texte jusqu'au 15 décembre.*
- [ ] **Le sac** montre les fossiles et les morceaux **avec leur image
      et leur nom**.
- [ ] **Le pokédex** se remplit.
- [ ] **La carte de Rhode** se dessine sur l'index, avec ses comptages.
- [ ] **La barre de navigation** est la nôtre, et le menu du compte
      fonctionne. *Sans liens, elle rend la main à Forumactif en
      silence — le forum garde sa barre d'en haut et rien ne crie.*

---

## Passage 6 · Ce qu'un visiteur déconnecté voit

En fenêtre privée, **sans se connecter** :

- [ ] L'index s'affiche, carte comprise.
- [ ] Le carnet dit **pourquoi** il est vide — « Connecte ton carnet de
      bord pour déposer un Pokémon d'ici » — et ne montre pas une liste
      vide sans explication.
- [ ] Aucune page ne montre de donnée d'un autre joueur.
- [ ] La console ne porte pas d'erreur rouge.

Le dernier point n'est pas cosmétique : les droits de la base sont
rendus par RLS, et un droit `execute` perdu sur `anon` ne se voit nulle
part ailleurs. Il s'est perdu une fois, sur `journal_dernieres`, parce
qu'une révocation de la 0008 atteignait au **second** montage des
fonctions écrites après elle.

---

## Passage 7 · Le sombre et le téléphone

- [ ] Bascule le thème sombre : **les textes restent lisibles** sur les
      cartes, les encadrés et les bandeaux.
- [ ] Ouvre le forum **sur ton téléphone** : l'index, un sujet, le
      carnet. Rien ne déborde de l'écran.

Le CI mesure le contraste de vingt-neuf pages, mais il mesure les
**pages du dépôt** — pas un sujet réel avec ses messages, ses citations
et ses signatures.

---

## Quand quelque chose tombe

1. **Note ce que tu vois, pas ce que tu en déduis.** « Le sprite est
   haché » et « le sprite est agrandi » mènent à deux correctifs
   différents, et le 16 décembre j'ai corrigé le second en croyant
   traiter le premier.
2. **Dis à quel passage ça tombe.** Un échec au passage 1 rend tous les
   suivants illisibles.
3. **`outils/pourquoi-rien.js`** dit laquelle des portes s'est refermée
   quand un bouton de combat, un récapitulatif ou un bilan ne s'affiche
   pas. Elles se referment toutes **en silence**, exprès : un bonus
   manquant ne doit pas crier sur une page publique.

---

## Ce que cette recette ne couvrira jamais

Les trois choses qui demandent de **modifier** quelque chose : publier
un message, valider un membre, lancer un combat. Elles sont couvertes
par les harnais et par les essais de contrat, et les mettre ici
obligerait à salir le forum à chaque livraison.

Si l'une d'elles casse en production, elle casse pour un joueur avant de
casser pour toi — et c'est la limite qu'il faut connaître.
