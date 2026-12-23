--  ═══════════════════════════════════════════════════════════════════
--  garanties-verrous.sql — la 0143, un sujet clos se verrouille
--
--  « Faudra verrouiller le sujet quand il est clôturé, et au mieux
--  ajouter un tag pour qu'on le déplace nous-mêmes, et afficher ça dans
--  le panneau staff. » — 23 décembre.
--
--  Ce qui se garantit ici : la file des verrous ne prend un sujet
--  qu'APRÈS son bilan, le rend une fois verrouillé, s'arrête au dixième
--  échec ; la liste du staff est fermée aux autres et se vide quand on
--  range.
--  ═══════════════════════════════════════════════════════════════════

begin;
select plan(14);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id)
values ('14141414-0000-0000-0000-000000000001', 914101, 'Staffeuse', 'hardi',
        '14141414-aaaa-0000-0000-000000000001'),
       ('14141414-0000-0000-0000-000000000002', 914102, 'Joueuse', 'doux',
        '14141414-aaaa-0000-0000-000000000002');
insert into staff (forum_user_id, pseudo) values (914101, 'Staffeuse');

insert into cloture (sujet_id, clos_par, resultat, code, bilan, mentionne, clos_le)
values (9141001, '14141414-0000-0000-0000-000000000002', '[]', 'WM-AAAA-AAA',
        '<p>bilan</p>', 'Joueuse', now() - interval '2 hours'),
       (9141002, '14141414-0000-0000-0000-000000000002', '[]', 'WM-BBBB-BBB',
        '<p>bilan</p>', 'Joueuse', now() - interval '1 hour');
insert into rp (joueur_id, sujet_id, titre)
values ('14141414-0000-0000-0000-000000000002', 9141001, 'La forêt du matin');

create function pg_temp.file() returns text as $$
  select coalesce(string_agg(e->>'sujetId', ',' order by e->>'sujetId'), '')
    from jsonb_array_elements(clotures_a_verrouiller('{"combien": 10}')) e
   where (e->>'sujetId')::bigint between 9141000 and 9141999;
$$ language sql;

select is(pg_temp.file(), '',
  'UN SUJET SANS BILAN POSTÉ N''ENTRE PAS DANS LA FILE : verrouillé, il ne le recevrait plus');

select cloture_bilan_poste('{"sujetId": 9141001, "messageId": 777001}');
select is(pg_temp.file(), '9141001', 'LE BILAN POSTÉ, IL Y ENTRE');
select is(
  (select e->>'messageId' from jsonb_array_elements(clotures_a_verrouiller('{}')) e
    where (e->>'sujetId')::bigint = 9141001),
  '777001',
  'AVEC LE MESSAGE DU BILAN, que le Maître du Jeu modifie pour changer le titre');

select is(cloture_verrou_echoue('{"sujetId": 9141001, "erreur": "forum injoignable"}'), 1,
  'UN ÉCHEC SE COMPTE');
select is(pg_temp.file(), '9141001', 'et le sujet reste dans la file');
update cloture set verrou_essais = 9 where sujet_id = 9141001;
select is(cloture_verrou_echoue('{"sujetId": 9141001, "erreur": "droit refusé"}'), 10,
  'LE DIXIÈME ÉCHEC SE COMPTE AUSSI');
select is(pg_temp.file(), '', 'ET LA RELÈVE S''ARRÊTE LÀ : le staff prend la suite');

select cloture_bilan_poste('{"sujetId": 9141002, "messageId": 777002}');
select ok(cloture_verrouillee('{"sujetId": 9141002}'), 'UN VERROU POSÉ SE NOTE');
select ok(not cloture_verrouillee('{"sujetId": 9141002}'), 'une seule fois');
select is(pg_temp.file(), '', 'ET LE SUJET SORT DE LA FILE');

--  ── le panneau du staff ──────────────────────────────────────────────

create temp table vu (quoi text primary key, valeur text);
grant all on vu to authenticated;

do $$
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"14141414-aaaa-0000-0000-000000000002"}', true);
  begin
    perform sujets_clos_a_ranger('{}');
    insert into vu values ('joueuse', 'lu');
  exception when others then
    insert into vu values ('joueuse', sqlerrm);
  end;
  perform set_config('request.jwt.claims', '{"sub":"14141414-aaaa-0000-0000-000000000001"}', true);
  insert into vu values ('liste', (
    select string_agg((e->>'sujetId') || ':' || coalesce(e->>'titre', '—') || ':' ||
                      coalesce(e->>'erreur', '') || ':' || (e->>'verrouilleLe' is not null)::text,
                      ' | ' order by e->>'sujetId')
      from jsonb_array_elements(sujets_clos_a_ranger('{}')) e
     where (e->>'sujetId')::bigint between 9141000 and 9141999));
  perform ranger_un_sujet('{"sujetId": 9141001, "par": "Quelqu''un d''autre"}');
  insert into vu values ('apres', (
    select string_agg(e->>'sujetId', ',' order by e->>'sujetId')
      from jsonb_array_elements(sujets_clos_a_ranger('{}')) e
     where (e->>'sujetId')::bigint between 9141000 and 9141999));
  reset role;
end $$;

select is((select valeur from vu where quoi = 'joueuse'), 'PAS_STAFF',
  'LA LISTE EST FERMÉE À QUI N''EST PAS DU STAFF');
select is((select valeur from vu where quoi = 'liste'),
  '9141001:La forêt du matin:droit refusé:false | 9141002:—::true',
  'LE STAFF VOIT CHAQUE SUJET CLOS : son titre, l''erreur du verrou, et s''il tient');
select is((select valeur from vu where quoi = 'apres'), '9141002',
  'UN SUJET RANGÉ QUITTE LA LISTE');
select is((select range_par from cloture where sujet_id = 9141001), 'Staffeuse',
  'et on sait qui l''a rangé : la session, pas ce que dit la demande');

select * from finish();
rollback;
