begin;
select plan(32);


insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lieu_de_vie, type_de_logement, numero_de_logement, appartement_de_logement) values
  ('19600000-0000-0000-0000-000000000001', 19601, 'Staffeuse', 'hardi', '19600000-0000-0000-0000-0000000000f1', null, null, null, null, null),
  ('19600000-0000-0000-0000-000000000002', 19602, 'Ozias', 'doux', '19600000-0000-0000-0000-0000000000f2', 'joueuse@exemple.fr', 'Port-Amarée', 'Loft', 1007, 7),
  ('19600000-0000-0000-0000-000000000003', 19603, 'Zed', 'doux', null, 'autre@exemple.fr', 'Samaragd', 'Chalet', 3, null);
insert into staff (forum_user_id, pseudo) values (19601, 'Staffeuse') on conflict do nothing;

select set_config('request.jwt.claims', '{"sub":"19600000-0000-0000-0000-0000000000f2"}', true);
set local role authenticated;
select throws_ok($$ select valider_depuis_le_staff('{"forumUserId":19610,"pseudo":"X"}') $$, 'P0001', 'PAS_STAFF', 'SEUL LE STAFF VALIDE');
select throws_ok($$ select evenement_enregistrer('{"titre":"x","du":"2027-01-12"}') $$, 'P0001', 'PAS_STAFF', 'SEUL LE STAFF ÉCRIT LE CALENDRIER');
select throws_ok($$ select missions_du_staff() $$, 'P0001', 'PAS_STAFF', 'LES MISSIONS SONT AU STAFF');
select throws_ok($$ select * from mission $$, '42501', NULL, 'LA TABLE NE SE LIT PAS EN DIRECT');

select set_config('request.jwt.claims', '{"sub":"19600000-0000-0000-0000-0000000000f1"}', true);
select is((staff_avant_validation('{"forumUserId":19610,"comptes":["ozias"],"ville":"port-amarée","numero":1007,"appartement":7}')->'occupants')::text, '["Ozias"]', 'qui habite déjà la porte');
select is((staff_avant_validation('{"forumUserId":19610,"comptes":["Ozias"]}')->'comptes'->0->>'aUneAdresse'), 'true', 'L''AUTRE COMPTE A UNE ADRESSE, sans la montrer');
select ok(position('joueuse@' in staff_avant_validation('{"forumUserId":19610,"comptes":["Ozias"]}')::text) = 0, 'L''ADRESSE NE SORT JAMAIS');
select is((staff_avant_validation('{"ville":"Port-Amarée","numero":1007,"appartement":8}')->'occupants')::text, '[]', 'la porte d''à côté est libre');
select throws_like($$ select valider_depuis_le_staff('{"forumUserId":19610,"pseudo":"Nouveau","groupe":"doux","lieuDeVie":"Port-Amarée","typeDeLogement":"Appartement","numeroDeLogement":1007,"appartement":7}') $$, 'LOGEMENT_PRIS%', 'UN NUMÉRO PRIS EST REFUSÉ');
select throws_ok($$ select valider_depuis_le_staff('{"forumUserId":19610,"pseudo":"Nouveau","autresComptes":[19602,19603]}') $$, 'P0001', 'ADRESSES_DIFFERENTES', 'DEUX ADRESSES, ON NE CHOISIT PAS');
select throws_ok($$ select valider_depuis_le_staff('{"forumUserId":19610,"pseudo":"Nouveau","autresComptes":[99999]}') $$, 'P0001', 'COMPTES_INCONNUS', 'UN COMPTE INCONNU EST REFUSÉ');
select is((valider_depuis_le_staff('{"forumUserId":19610,"pseudo":"Nouveau","groupe":"doux","autresComptes":[19602],"lieuDeVie":"Port-Amarée","typeDeLogement":"Appartement","numeroDeLogement":1007,"appartement":7,"viventEnsemble":true,"pseudoDeLaJoueuse":"Eli","direLaJoueuse":false}')->>'courrielRepris'), 'true', 'L''ADRESSE DES AUTRES COMPTES EST REPRISE');
reset role;
select is((select courriel from joueur where forum_user_id = 19610), 'joueuse@exemple.fr', 'le nouveau compte a la même adresse');
select is((select appartement_de_logement from joueur where forum_user_id = 19610), 7, 'la porte est posée');
select is((select pseudo_de_la_joueuse from joueur where forum_user_id = 19610), null::text, 'RIEN DE PUBLIÉ quand on ne veut pas le dire');
select is((select r->>'appartementDeLogement' from jsonb_array_elements(repertoire()) r where r->>'nom'='Nouveau'), '7', 'le répertoire dit la porte');
set local role authenticated;

select ok((mission_enregistrer('{"pour":19602,"titre":"Le phare","pnj":"Gardien"}') ? 'id'), 'une mission en brouillon');
select is((missions_du_staff()->'missions'->0->>'etat'), 'brouillon', 'sans sujet, c''est un brouillon');
select ok(mission_enregistrer(jsonb_build_object('id', (missions_du_staff()->'missions'->0->>'id'), 'pour', 19602, 'titre', 'Le phare', 'sujet', 'https://x.forumactif.com/t1234-mission-le-phare')) ? 'id', 'son sujet posé');
select is((missions_du_staff()->'missions'->0->>'sujet'), '/t1234-mission-le-phare', 'on garde l''adresse du forum seule');
select is((missions_du_staff()->'missions'->0->>'etat'), 'postee', 'avec un sujet, elle est postée');
select ok(mission_finie(jsonb_build_object('id', missions_du_staff()->'missions'->0->>'id')), 'confirmée finie');
select is((select c->>'finies' from jsonb_array_elements(missions_du_staff()->'comptes') c where c->>'pseudo'='Ozias'), '1', 'qui en a fait combien');

select ok(evenement_enregistrer('{"titre":"Concours","du":"2099-01-12","au":"2099-01-14","sorte":"concours","sujet":"/t99-concours","visible":true}') ? 'id', 'un évent visible');
select ok(evenement_enregistrer('{"titre":"Brouillon","du":"2099-01-28","visible":false}') ? 'id', 'un évent caché');
select is(jsonb_array_length(les_evenements('{"de":"2099-01-01","a":"2099-01-31"}')), 2, 'le staff voit les deux');
select is(jsonb_array_length(le_salon('{"forumUserId":19601}')->'annonces'), 0, 'L''ANNONCE D''AVANCE NE SE VOIT PAS AVANT SON JOUR');
reset role;
select is((select count(*)::int from salon_annonce where texte like 'Concours : Concours%'), 1, 'son annonce est écrite d''avance');
select is((select to_char(le at time zone 'Europe/Paris','YYYY-MM-DD HH24') from salon_annonce where texte like 'Concours : Concours%'), '2099-01-12 09', 'datée du premier jour, 9 h');
set local role anon;
select set_config('request.jwt.claims', '', true);
select is(jsonb_array_length(les_evenements('{"de":"2099-01-01","a":"2099-01-31"}')), 1, 'LES MEMBRES NE VOIENT PAS LES BROUILLONS');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"19600000-0000-0000-0000-0000000000f1"}', true);
select ok(evenement_supprimer(jsonb_build_object('id', les_evenements('{"de":"2099-01-01","a":"2099-01-31"}')->0->>'id')), 'un évent se supprime');
reset role;
select is((select count(*)::int from salon_annonce where texte like 'Concours : Concours%'), 0, 'et son annonce avec');

reset role;
select * from finish();
rollback;
