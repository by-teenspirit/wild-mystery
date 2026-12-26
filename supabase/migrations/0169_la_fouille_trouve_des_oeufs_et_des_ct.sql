--  ════════════════════════════════════════════════════════════════
--  0169 · LA FOUILLE TROUVE DES ŒUFS, ET DES CT
--  ════════════════════════════════════════════════════════════════
--
--  « est-ce qu'on peut trouver des CT en fouillant ? » — 26 décembre.
--
--  Une CT est un objet (0090) : elle passe par l'issue « objet », et
--  cette table n'a rien à apprendre pour elle.
--
--  EN CHERCHANT, L'ŒUF. Sa part est de 5 % dans `data/butin.json`
--  depuis le 22 décembre, la clôture sait le poser (0132, 0136), le
--  message sait le dire — et aucun n'est jamais tombé : la relève ne
--  lisait pas cette part. Et si elle l'avait lue, CETTE CONTRAINTE
--  aurait refusé la fouille : écrite le 3 décembre (0095), elle ne
--  connaissait que cinq issues.
--
--  LE REGISTRE NON PLUS ne connaissait pas `oeuf_trouve` : son type est
--  un enum, et la 0132 ne l'avait pas élargi. Seul `add value` est ici,
--  aucune ligne ne s'en sert dans la même transaction.
--
--  À PASSER AVANT de redéployer la relève, sinon une fouille sur vingt
--  serait refusée ici.

alter type evenement add value if not exists 'oeuf_trouve';

alter table fouille drop constraint if exists fouille_issue_check;
alter table fouille add constraint fouille_issue_check
  check (issue in ('bredouille', 'pokedollars', 'objet', 'morceau', 'fossile', 'oeuf'));
