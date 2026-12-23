-- ════════════════════════════════════════════════════════════════════
--  garanties-demandes-de-rp.sql — la 0150
--
--  « J'ai trouvé » et « Retirer », 30 jours, un RP libre qui part dès
--  qu'on y répond ou qu'il est clôturé — 23 décembre 2026.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(20);

insert into joueur (id, forum_user_id, pseudo, auth_id, courriel, lie_le) values
  ('dddd0150-0000-0000-0000-000000000001', 915001, 'Jake',
   'dddd0150-0000-0000-0000-0000000000f1', 'jake@exemple.fr', now()),
  ('dddd0150-0000-0000-0000-000000000002', 915002, 'Erin',
   'dddd0150-0000-0000-0000-0000000000f2', 'erin@exemple.fr', now()),
  ('dddd0150-0000-0000-0000-000000000003', 915003, 'Staff',
   'dddd0150-0000-0000-0000-0000000000f3', 'staff@exemple.fr', now());
insert into staff (forum_user_id, pseudo) values (915003, 'Staff');

create function pg_temp.deposer(msg bigint, quoi text, extra jsonb default '{}') returns jsonb as $$
  select rp_demande_deposer(jsonb_build_object(
    'messageId', msg, 'sujetId', 311, 'forumUserId', 915001, 'pseudo', 'Jake',
    'quoi', quoi, 'type', 'capture') || extra);
$$ language sql;

create function pg_temp.tableau() returns text as $$
  select coalesce(string_agg(e->>'messageId', ',' order by (e->>'messageId')::bigint), '')
    from jsonb_array_elements(rp_demandes_du_sujet('{"sujetId": 311}')) e;
$$ language sql;

create temporary table vu (quoi text primary key, valeur text);
grant insert, select on vu to authenticated;

create function pg_temp.geste_de(sub text, msg bigint, geste text) returns text as $$
declare r text;
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', sub)::text, true);
  set local role authenticated;
  begin
    perform rp_demande_geste(jsonb_build_object('messageId', msg, 'geste', geste));
    r := 'ok';
  exception when others then
    r := sqlerrm;
  end;
  reset role;
  return r;
end $$ language plpgsql;

-- ── déposer ─────────────────────────────────────────────────────────
select is(pg_temp.deposer(9150001, 'partenaire',
  '{"contexte": true, "idee": "Un Lokhlass blessé", "avatar": "https://i.servimg.com/a.jpg"}') ->> 'nouvelle',
  'true', 'LA RELÈVE DÉPOSE UNE DEMANDE');
select is(pg_temp.deposer(9150001, 'partenaire', '{"contexte": true, "idee": "autre"}') ->> 'nouvelle',
  'false', 'ET RELIRE LE MÊME MESSAGE NE LA REDÉPOSE PAS');
select is((select idee from rp_demande where message_id = 9150001), 'Un Lokhlass blessé',
  'la première version reste');
select pg_temp.deposer(9150002, 'partenaire', '{"contexte": false, "idee": "ignorée"}');
select is((select idee from rp_demande where message_id = 9150002), '',
  'SANS IDÉE DE CONTEXTE, LE TEXTE N''EST PAS GARDÉ');
select throws_ok($$select pg_temp.deposer(9150003, 'partenaire', '{"avatar": "javascript:alert(1)"}')$$,
  '23514', null, 'UN AVATAR QUI N''EST PAS UNE IMAGE EST REFUSÉ');
select throws_ok($$select pg_temp.deposer(9150004, 'libre')$$,
  '23514', null, 'un RP libre sans son sujet est refusé');
select pg_temp.deposer(9150010, 'libre', '{"rpSujetId": 1050, "titre": "La foire", "lieu": "Samaragd"}');
select pg_temp.deposer(9150011, 'libre', '{"rpSujetId": 1051, "titre": "La brume", "lieu": "Montagnes"}');

select is(pg_temp.tableau(), '9150001,9150002,9150010,9150011', 'LE TABLEAU MONTRE LES QUATRE');
select is(
  (select string_agg(k, ',' order by k)
     from jsonb_array_elements(rp_demandes_du_sujet('{"sujetId": 311}')) e,
          jsonb_object_keys(e) k where e->>'messageId' = '9150001'),
  'avatar,contexte,deposeLe,forumUserId,idee,messageId,pseudo,quoi,rpLieu,rpSujetId,rpTitre,trouve,type',
  'IL NE REND NI LES DATES DE RETRAIT, NI RIEN DE PRIVÉ');

-- ── trouvé, retiré ──────────────────────────────────────────────────
select is(pg_temp.geste_de('dddd0150-0000-0000-0000-0000000000f2', 9150001, 'retire'), 'PAS_LA_TIENNE',
  'ON NE RETIRE PAS LA DEMANDE DE QUELQU''UN D''AUTRE');
select is(pg_temp.geste_de('dddd0150-0000-0000-0000-0000000000f1', 9150001, 'trouve'), 'ok',
  'L''AUTEUR DIT QU''IL A TROUVÉ');
select is((select e->>'trouve' from jsonb_array_elements(rp_demandes_du_sujet('{"sujetId": 311}')) e
            where e->>'messageId' = '9150001'), 'true',
  'ET LA DEMANDE RESTE, MARQUÉE TROUVÉE');
update rp_demande set trouve_le = now() - interval '25 hours' where message_id = 9150001;
select is(pg_temp.tableau(), '9150002,9150010,9150011', 'UN JOUR PLUS TARD, ELLE EST PARTIE');
select is(pg_temp.geste_de('dddd0150-0000-0000-0000-0000000000f3', 9150002, 'retire'), 'ok',
  'LE STAFF PEUT RETIRER');
select is(pg_temp.tableau(), '9150010,9150011', 'et elle part tout de suite');
select is(pg_temp.geste_de('dddd0150-0000-0000-0000-0000000000f1', 9150010, 'trouve'), 'GESTE_INCONNU',
  'un RP libre ne se dit pas « trouvé », il se retire');

-- ── trente jours ────────────────────────────────────────────────────
select pg_temp.deposer(9150020, 'partenaire');
update rp_demande set depose_le = now() - interval '31 days' where message_id = 9150020;
select ok(position('9150020' in pg_temp.tableau()) = 0, 'UNE DEMANDE DE PLUS DE 30 JOURS PART');

-- ── un RP libre rejoint, ou clôturé ─────────────────────────────────
select is(
  (select string_agg(e->>'messageId', ',') from jsonb_array_elements(rp_demandes_libres_ouvertes('{}')) e),
  '9150010,9150011', 'la relève sait quels RP libres aller voir');
select rp_demande_rejointe('{"messageId": 9150010}');
select is(pg_temp.tableau(), '9150011', 'UN RP LIBRE OÙ QUELQU''UN A RÉPONDU PART');
insert into cloture (sujet_id, resultat, code) values (1051, '{}', 'ESSAI-0150');
select is(pg_temp.tableau(), '', 'ET UN RP LIBRE CLÔTURÉ AUSSI');

select ok(not has_function_privilege('anon', 'rp_demande_deposer(jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'rp_demande_deposer(jsonb)', 'execute')
      and has_function_privilege('anon', 'rp_demandes_du_sujet(jsonb)', 'execute')
      and not has_function_privilege('anon', 'rp_demande_geste(jsonb)', 'execute'),
  'SEULE LA RELÈVE DÉPOSE, TOUT LE MONDE LIT, UNE SESSION RETIRE');

select * from finish();
rollback;
