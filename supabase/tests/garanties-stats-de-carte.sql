-- ════════════════════════════════════════════════════════════════════
--  garanties-stats-de-carte.sql — la 0148
--
--  « Afficher les stats importantes dans la trainer card » — 23 décembre.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(8);

insert into joueur (id, forum_user_id, pseudo, groupe) values
  ('dddd0148-0000-0000-0000-000000000001', 914801, 'Compteuse', 'hardi'),
  ('dddd0148-0000-0000-0000-000000000002', 914702, 'Partenaire', 'doux');

--  Quatre RP : deux clos (un à deux, un seul), un ouvert, un prévu.
insert into rp (joueur_id, sujet_id, titre, forum_id, etat) values
  ('dddd0148-0000-0000-0000-000000000001', 914751, 'À deux',  9,  'cloture'),
  ('dddd0148-0000-0000-0000-000000000001', 914752, 'Seule',   9,  'cloture'),
  ('dddd0148-0000-0000-0000-000000000001', 914753, 'Ouvert',  34, 'en-cours'),
  ('dddd0148-0000-0000-0000-000000000001', 914754, 'Prévu',   38, 'prevu');
insert into rp_participant (sujet_id, forum_user_id, pseudo) values
  (914751, 914801, 'Compteuse'), (914751, 914702, 'Partenaire'),
  (914752, 914801, 'Compteuse');

--  Une capture acquise, une autre dans un sujet encore ouvert.
insert into registre (sujet_id, zone_id, joueur_id, message_id, type, charge, code) values
  (914751, 9,  'dddd0148-0000-0000-0000-000000000001', 914761, 'capture', '{"especeId":25}', 'g1'),
  (914753, 34, 'dddd0148-0000-0000-0000-000000000001', 914762, 'capture', '{"especeId":25}', 'g2');

--  La clôture après le registre : un sujet clos le fige.
insert into cloture (sujet_id, clos_par, resultat, code) values
  (914751, 'dddd0148-0000-0000-0000-000000000001', '{}'::jsonb, 'x'),
  (914752, 'dddd0148-0000-0000-0000-000000000001', '{}'::jsonb, 'x');

insert into combat (sujet_id, message_id, joueur_id, espece_id, niveau_sauvage, pv_sauvage,
                    pv_sauvage_max, etat, clos_le, genre, adverse_joueur_id, a_qui) values
  (914751, 914771, 'dddd0148-0000-0000-0000-000000000001', 25, 5, 0, 20, 'victoire', now(),
   'sauvage', null, null),
  --  L'AUTRE A OUVERT LE DUEL ET L'A PERDU : c'est une victoire d'ici.
  (914753, 914772, 'dddd0148-0000-0000-0000-000000000002', 25, 5, 0, 20, 'defaite', now(),
   'duel', 'dddd0148-0000-0000-0000-000000000001', 'dddd0148-0000-0000-0000-000000000001');

create temp table lu on commit drop as
  select carte_dresseur('{"forumUserId":914801}'::jsonb)->'stats' as s;

select is((select s->>'rpClotures' from lu), '2', 'deux RP clôturés, pas les ouverts');
select is((select s->>'rpAPlusieurs' from lu), '1', 'un seul l''était à plusieurs');
select is((select s->>'partenaires' from lu), '1', 'soi-même n''est pas un partenaire');
select is((select s->>'zones' from lu), '2', 'deux zones : un RP prévu n''est pas une visite');
select is((select s->>'memeZone' from lu), '2',
  'deux RP dans la même zone, et un sujet lu deux fois ne compte qu''une');
select is((select s->>'captures' from lu), '1',
  'UNE CAPTURE N''EST COMPTÉE QU''UNE FOIS SON SUJET CLOS');
select is((select (s->>'combatsGagnes') || '/' || (s->>'duelsGagnes') || '/' || (s->>'koEncaisses')
             from lu), '2/1/0',
  'LE DUEL COMPTE DES DEUX CÔTÉS : le perdu de l''autre est gagné ici');
select ok(not has_function_privilege('anon', 'stats_du_joueur(uuid)', 'execute')
      and not has_function_privilege('authenticated', 'stats_du_joueur(uuid)', 'execute'),
  'la fonction des comptes n''est ouverte à personne : la carte seule la lit');

select * from finish();
rollback;
