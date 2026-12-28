begin;
select plan(14);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('19300000-0000-0000-0000-000000000001', 19301, 'Eliott', 'hardi', '19300000-0000-0000-0000-0000000000f1'),
  ('19300000-0000-0000-0000-000000000002', 19302, 'Noor', 'hardi', '19300000-0000-0000-0000-0000000000f2'),
  ('19300000-0000-0000-0000-000000000003', 19303, 'Erin', 'hardi', '19300000-0000-0000-0000-0000000000f3');

select set_config('request.jwt.claims', '{"sub":"19300000-0000-0000-0000-0000000000f1"}', true);
set local role authenticated;

select ok(jsonb_array_length(le_salon('{"forumUserId":19301}')->'salons') >= 1, 'les salons de départ existent');
select is(le_salon('{"forumUserId":19302}')->>'erreur', 'pas-de-personnage', 'ON NE LIT PAS AU NOM D''UN AUTRE');
select ok(salon_dire(jsonb_build_object('forumUserId', 19301,
  'ou', 'salon:' || (le_salon('{"forumUserId":19301}')->'salons'->0->>'id'),
  'texte', 'Bonjour @Noor', 'mentions', '["19300000-0000-0000-0000-000000000002"]'::jsonb)) ? 'id',
  'un message part dans un salon');
select ok(salon_dire('{"forumUserId":19301,"ou":"deux:19300000-0000-0000-0000-000000000002","texte":"Rien que nous"}') ? 'id',
  'une conversation à deux');
select is(salon_dire('{"forumUserId":19301,"ou":"salon:1","texte":"   "}')->>'erreur', 'texte', 'UN MESSAGE VIDE EST REFUSÉ');
select throws_ok($$ select * from salon_message $$, '42501', null, 'LES MESSAGES NE SE LISENT QUE PAR LES FONCTIONS');
select is(salon_reagir('{"forumUserId":19301,"cible":"vie:capture:1:0:2026-12-28T10:00:00Z","mot":"bravo"}')->>'moi',
  'true', 'on réagit à une ligne de la vie de Rhode');
select is(salon_reagir('{"forumUserId":19301,"cible":"vie:capture:1:0:2026-12-28T10:00:00Z","mot":"bravo"}')->>'moi',
  'false', 'le même clic retire la réaction');
select is(salon_reagir('{"forumUserId":19301,"cible":"<script>","mot":"bravo"}')->>'erreur', 'reaction',
  'UNE CIBLE INVENTÉE EST REFUSÉE');
select throws_ok($$ select salon_annoncer('{"forumUserId":19301,"texte":"x"}') $$, 'P0001', 'PAS_STAFF',
  'SEUL LE STAFF ANNONCE');
select throws_ok($$ select salon_enregistrer('{"nom":"Le mien"}') $$, 'P0001', 'PAS_STAFF',
  'SEUL LE STAFF CRÉE UN SALON');

select set_config('request.jwt.claims', '{"sub":"19300000-0000-0000-0000-0000000000f2"}', true);
select is((select n->>'genre' from jsonb_array_elements(
  salon_nouvelles('{"forumUserId":19302,"depuis":"2026-01-01"}')->'nouvelles') n
  where n->>'genre' = 'mention' limit 1), 'mention', 'LA PERSONNE TAGUÉE EST PRÉVENUE');

select set_config('request.jwt.claims', '{"sub":"19300000-0000-0000-0000-0000000000f3"}', true);
select is(jsonb_array_length(le_salon('{"forumUserId":19303}')->'deux'), 0,
  'UNE CONVERSATION À DEUX NE SE VOIT PAS D''UN TROISIÈME');
select is(le_salon('{"forumUserId":19303,"ou":"deux:19300000-0000-0000-0000-000000000001"}')->'messages',
  '[]'::jsonb, 'ON N''OUVRE QUE SES PROPRES CONVERSATIONS');

reset role;
select * from finish();
rollback;
