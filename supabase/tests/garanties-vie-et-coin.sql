--  0160 : la vie du jour lit les vraies tables, et mon coin n'est qu'à moi.
begin;
select plan(22);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, avatar, pokedollars)
values
 ('dddd0160-0000-0000-0000-000000000001', 9571, 'Lyra 0160', 'doux',
  'dddd0160-0000-0000-0000-0000000000f1', 'lyra@exemple.fr', 'https://exemple.fr/lyra.png', 4242),
 ('dddd0160-0000-0000-0000-000000000002', 9572, 'Nael 0160', 'brave',
  'dddd0160-0000-0000-0000-0000000000f2', 'nael@exemple.fr', null, 10);

create temporary table vu as
  select e from jsonb_array_elements(vie_de_rhode() -> 'lignes') e;
select is((select e->>'avatar' from vu where e->>'pseudo' = 'Lyra 0160'),
  'https://exemple.fr/lyra.png', 'L''AVATAR DU PERSONNAGE EST RENDU');
select is((select e->>'quoi' || '/' || (e->>'detail') from vu where e->>'pseudo' = 'Lyra 0160'),
  'bienvenue/doux', 'une personne validée est annoncée, avec son groupe');

--  une éclosion, un achat, une capture, une demande de RP
insert into oeuf (id, joueur_id, origine)
values ('dddd0160-0000-0000-0000-00000000000e', 'dddd0160-0000-0000-0000-000000000001', 'mystere');
do $$ begin perform faire_eclore(jsonb_build_object(
  'oeufId', 'dddd0160-0000-0000-0000-00000000000e',
  'joueurId', 'dddd0160-0000-0000-0000-000000000001',
  'messageId', 915701, 'sujetId', 1028, 'especeId', 191, 'sexe', 'f', 'nature', 'hardi')); end $$;
insert into commande (joueur_id, message_id, lignes, total, etat, code)
values ('dddd0160-0000-0000-0000-000000000001', 915702,
  '[{"objetId":1,"quantite":2,"nom":"Secret","prix":999},{"objetId":2,"quantite":1}]', 999,
  'servie', 'WM-0160');
insert into registre (sujet_id, joueur_id, message_id, type, charge, code)
values (915700, 'dddd0160-0000-0000-0000-000000000001', 915703, 'capture',
  '{"type":"capture","especeId":191,"niveau":5}', 'WM-0160b');
insert into rp_demande (message_id, sujet_id, forum_user_id, pseudo, quoi, type, contexte, idee,
                        depose_le, trouve_le)
values (915704, 311, 9572, 'Nael 0160', 'partenaire', 'combat', false, '', now(), null),
       (915705, 311, 9572, 'Nael 0160', 'partenaire', 'capture', false, '', now(), now());

truncate vu;
insert into vu select e from jsonb_array_elements(vie_de_rhode() -> 'lignes') e;
select is((select e->>'especeId' || '/' || (e->>'sujetId') from vu where e->>'quoi' = 'eclosion'
            and e->>'pseudo' = 'Lyra 0160'), '191/1028', 'UNE ÉCLOSION, SANS QUE PERSONNE L''ÉCRIVE');
select is((select e->>'nombre' from vu where e->>'quoi' = 'achat' and e->>'pseudo' = 'Lyra 0160'),
  '3', 'un achat dit le nombre d''objets');
select ok(not exists (select 1 from vu where e::text ~ 'Secret|999|4242|exemple\.fr"|@'
                        and e->>'avatar' is null),
  'NI LISTE, NI PRIX, NI SOLDE, NI COURRIEL');
select ok(not exists (select 1 from vu where e::text ~ 'dddd0160'), 'ni identifiant de joueur');
select is((select count(*)::int from vu where e->>'quoi' = 'capture' and e->>'pseudo' = 'Lyra 0160'),
  1, 'une capture');
select is((select string_agg(e->>'detail', ',') from vu where e->>'quoi' = 'rp_demande'
            and e->>'pseudo' = 'Nael 0160'), 'combat',
  'UNE DEMANDE DE RP DÉJÀ PRISE NE S''ANNONCE PLUS');

--  ── les vieux jours ────────────────────────────────────────────────
update joueur set cree_le = now() - interval '40 days', valide_le = now() - interval '40 days' where forum_user_id = 9571;
select ok(not exists (select 1 from jsonb_array_elements(vie_de_rhode() -> 'lignes') e
                       where e->>'quoi' = 'bienvenue' and e->>'pseudo' = 'Lyra 0160'),
  'au-delà des derniers jours, une activité sort de l''encart');

select ok(has_function_privilege('anon', 'vie_de_rhode(jsonb)', 'execute'),
  'un invité lit la vie de Rhode');
select ok(not has_function_privilege('anon', 'mon_coin(jsonb)', 'execute')
      and not has_function_privilege('anon', 'coin_noter(jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'coin_de_qui(jsonb)', 'execute'),
  'UN INVITÉ N''A PAS DE COIN');

--  ── mon coin ───────────────────────────────────────────────────────
select set_config('request.jwt.claims',
  '{"sub":"dddd0160-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
select is(mon_coin('{"forumUserId":9571}'),
  '{"note":"","version":0,"favoris":[]}'::jsonb, 'un coin neuf est vide');
select is(coin_noter('{"forumUserId":9571,"corps":"Un","version":0}'),
  '{"garde":true,"version":1}'::jsonb, 'la note se garde');
select is(coin_noter('{"forumUserId":9571,"corps":"Deux","version":1}') ->> 'version', '2',
  'puis change');
select is(coin_noter('{"forumUserId":9571,"corps":"Trois","version":1}'),
  '{"garde":false,"version":2,"note":"Deux"}'::jsonb,
  'UN ONGLET EN RETARD N''ÉCRASE RIEN, IL REÇOIT L''AUTRE TEXTE');
select is(jsonb_array_length(
  coin_garder('{"forumUserId":9571,"nom":" Mon  RP ","adresse":"/t40-"}') -> 'favoris'), 1,
  'un favori se garde');
select is(coin_garder('{"forumUserId":9571,"nom":"Le même","adresse":"/t40-"}') -> 'favoris' -> 0 ->> 'nom',
  'Le même', 'la même adresse n''en fait pas deux');
select throws_ok(
  $$ select coin_garder('{"forumUserId":9571,"nom":"x","adresse":"javascript:alert(1)"}') $$,
  '23514', null, 'LA BASE AUSSI REFUSE UNE ADRESSE PIÉGÉE');
select is(mon_coin('{"forumUserId":9572}'), null, 'LE COIN D''UNE AUTRE NE SE LIT PAS');
select throws_ok(
  $$ select coin_noter('{"forumUserId":9572,"corps":"x","version":0}') $$,
  'P0001', 'PAS_DE_PERSONNAGE', 'ET NE S''ÉCRIT PAS');
select ok(not has_table_privilege('authenticated', 'coin_note', 'select')
      and not has_table_privilege('authenticated', 'coin_favori', 'select')
      and not has_table_privilege('anon', 'coin_note', 'select'), 'les tables sont fermées');
select is((select count(*)::int from coin_note), 1, 'une seule note a été écrite');

select * from finish();
rollback;
