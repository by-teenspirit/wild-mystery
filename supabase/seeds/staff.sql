--  DÉRIVÉ DE data/staff.json — NE PAS MODIFIER À LA MAIN.
--  Régénérer avec : python3 outils/staff.py --sql > supabase/seeds/staff.sql
--
--  CE FICHIER DONNE DES DROITS. Une ligne ici, et la personne
--  peut décerner une médaille et valider un personnage. Il se
--  relit donc comme une liste d'accès, pas comme une page de
--  présentation — même si les deux viennent du même fichier.
--
--  `delete` AVANT `insert`, et c'est la différence avec les
--  autres seeds : retirer quelqu'un de data/staff.json doit lui
--  retirer ses droits. Un `on conflict do update` seul laisserait
--  en base une administratrice partie il y a six mois.

delete from staff where forum_user_id not in (4, 5, 6, 7);

insert into staff (forum_user_id, pseudo) values
  (4, 'teenspirit'),
  (5, 'Plumyts'),
  (6, 'Ekko'),
  (7, 'mangue.')
on conflict (forum_user_id) do update set
  pseudo = excluded.pseudo;
