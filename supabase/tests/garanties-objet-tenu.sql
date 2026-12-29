-- ════════════════════════════════════════════════════════════════════
--  garanties-objet-tenu.sql — la 0198
--
--  Un Pokémon tient un objet pris dans le sac, et le rend. Les chemins
--  qui demandent un sexe, un compagnon d'une espèce ou d'un type, se
--  vérifient ; Debugant a le choix ; Colimucus évolue au niveau 50 ; les
--  vingt-huit objets d'évolution sont en vente, très chers.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(22);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, pokedollars)
values ('19719719-0000-0000-0000-000000000001', 919701, 'Tenante', 'doux',
        '19719719-aaaa-0000-0000-000000000001', 1000),
       ('19719719-0000-0000-0000-000000000002', 919702, 'Voisine', 'doux',
        '19719719-aaaa-0000-0000-000000000002', 1000);

insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position, sexe) values
  --  un Onix à qui donner la Peau Métal
  ('19719719-bbbb-0000-0000-000000000001', '19719719-0000-0000-0000-000000000001', 95, 30, 'equipe', 1, 'm'),
  --  deux Cheniti niveau 20 : une femelle, un mâle
  ('19719719-bbbb-0000-0000-000000000002', '19719719-0000-0000-0000-000000000001', 412, 20, 'equipe', 2, 'f'),
  ('19719719-bbbb-0000-0000-000000000003', '19719719-0000-0000-0000-000000000001', 412, 20, 'equipe', 3, 'm'),
  --  Babimanta, sans Rémoraid pour l'instant
  ('19719719-bbbb-0000-0000-000000000004', '19719719-0000-0000-0000-000000000001', 458, 5, 'equipe', 4, 'f'),
  --  Pandespiègle niveau 32
  ('19719719-bbbb-0000-0000-000000000005', '19719719-0000-0000-0000-000000000001', 674, 32, 'equipe', 5, 'm'),
  --  Debugant niveau 20, Colimucus niveau 50
  ('19719719-bbbb-0000-0000-000000000006', '19719719-0000-0000-0000-000000000001', 236, 20, 'equipe', 6, 'm'),
  ('19719719-bbbb-0000-0000-000000000007', '19719719-0000-0000-0000-000000000001', 705, 50, 'boite', 1, 'f');
insert into sac (joueur_id, objet_id, quantite)
values ('19719719-0000-0000-0000-000000000001', 990100, 1);
--  Depuis la 0200, la cape de Cheniti se tire à l'arrivée et décide de
--  celle de Cheniselle : on leur donne la Cape Plante.
update pokemon set forme = 'plant'
 where id in ('19719719-bbbb-0000-0000-000000000002', '19719719-bbbb-0000-0000-000000000003');

create temp table vu (quoi text primary key, valeur jsonb);
grant all on vu to authenticated;
create function pg_temp.essai(quoi text, qui text, fn text, arg jsonb) returns void as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', qui)::text, true);
  begin
    execute format('insert into vu values (%L, %I(%L::jsonb))', quoi, fn, arg);
  exception when others then
    insert into vu values (quoi, to_jsonb(sqlerrm));
  end;
end $$ language plpgsql;
grant execute on function pg_temp.essai(text, text, text, jsonb) to authenticated;

create function pg_temp.manque(pk text, vers integer) returns text as $$
  select evolution_manque(pk::uuid, e.id) from evolution_possible e
   where e.de_espece = (select espece_id from pokemon where id = pk::uuid) and e.vers_espece = vers
   order by e.id limit 1 $$ language sql;

-- ── l'objet tenu ────────────────────────────────────────────────────
do $$
declare
  moi   text := '19719719-aaaa-0000-0000-000000000001';
  autre text := '19719719-aaaa-0000-0000-000000000002';
begin
  set local role authenticated;
  perform pg_temp.essai('autre-tient', autre, 'tenir_un_objet',
    '{"pokemonId":"19719719-bbbb-0000-0000-000000000001","objetId":990100}');
  perform pg_temp.essai('sans-objet', moi, 'tenir_un_objet',
    '{"pokemonId":"19719719-bbbb-0000-0000-000000000001","objetId":990080}');
  perform pg_temp.essai('tient', moi, 'tenir_un_objet',
    '{"pokemonId":"19719719-bbbb-0000-0000-000000000001","objetId":990100}');
  reset role;
end $$;

select ok((select valeur #>> '{}' from vu where quoi = 'autre-tient') like '%POKEMON_PAS_A_MOI%',
          'ON NE DONNE PAS D''OBJET AU POKÉMON D''UNE AUTRE');
select is((select valeur->>'raison' from vu where quoi = 'sans-objet'), 'PAS_DANS_LE_SAC',
          'ni un objet qu''on n''a pas');
select is((select valeur->>'fait' from vu where quoi = 'tient'), 'true', 'ONIX TIENT LA PEAU MÉTAL');
select is((select objet_tenu from pokemon where id = '19719719-bbbb-0000-0000-000000000001'), 990100,
          '… elle est sur lui');
select ok(not exists (select 1 from sac where joueur_id = '19719719-0000-0000-0000-000000000001' and objet_id = 990100),
          '… et plus dans le sac');

do $$
begin
  set local role authenticated;
  perform pg_temp.essai('rend', '19719719-aaaa-0000-0000-000000000001', 'reprendre_l_objet',
    '{"pokemonId":"19719719-bbbb-0000-0000-000000000001"}');
  reset role;
end $$;
select is((select objet_tenu from pokemon where id = '19719719-bbbb-0000-0000-000000000001'), null,
          'REPRENDRE L''OBJET le lui retire');
select is((select quantite from sac where joueur_id = '19719719-0000-0000-0000-000000000001' and objet_id = 990100), 1,
          '… et le remet au sac');

--  On le lui redonne, et il part au marché : Steelix à l'arrivée.
update sac set quantite = 0 where joueur_id = '19719719-0000-0000-0000-000000000001' and objet_id = 990100;
update pokemon set objet_tenu = 990100 where id = '19719719-bbbb-0000-0000-000000000001';
update pokemon set joueur_id = '19719719-0000-0000-0000-000000000002'
 where id = '19719719-bbbb-0000-0000-000000000001';
select is((select espece_id from pokemon where id = '19719719-bbbb-0000-0000-000000000001'), 208,
          'L''ÉCHANGE EN TENANT L''OBJET fait évoluer tout de suite');
select is((select objet_tenu from pokemon where id = '19719719-bbbb-0000-0000-000000000001'), null,
          '… et l''objet est consommé');

-- ── le sexe ─────────────────────────────────────────────────────────
select is(pg_temp.manque('19719719-bbbb-0000-0000-000000000002', 413), null,
          'CHENITI FEMELLE peut devenir Cheniselle');
select is(pg_temp.manque('19719719-bbbb-0000-0000-000000000002', 414), 'SEXE', '… pas Papilord');
select is(pg_temp.manque('19719719-bbbb-0000-0000-000000000003', 414), null, 'CHENITI MÂLE devient Papilord');
select is(pg_temp.manque('19719719-bbbb-0000-0000-000000000003', 413), 'SEXE', '… pas Cheniselle');

-- ── le compagnon ────────────────────────────────────────────────────
select is(pg_temp.manque('19719719-bbbb-0000-0000-000000000004', 226), 'COMPAGNON',
          'BABIMANTA SANS RÉMORAID attend');
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, boite_no, position) values
  ('19719719-bbbb-0000-0000-000000000008', '19719719-0000-0000-0000-000000000001', 223, 5, 'boite', 1, 2);
select is(pg_temp.manque('19719719-bbbb-0000-0000-000000000004', 226), null,
          'UN RÉMORAID DANS LES BOÎTES suffit, à n''importe quel niveau');
select is(pg_temp.manque('19719719-bbbb-0000-0000-000000000005', 675), 'COMPAGNON_DE_TYPE',
          'PANDESPIÈGLE SANS TÉNÈBRES attend');
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, boite_no, position) values
  ('19719719-bbbb-0000-0000-000000000009', '19719719-0000-0000-0000-000000000001', 197, 5, 'boite', 1, 3);
select is(pg_temp.manque('19719719-bbbb-0000-0000-000000000005', 675), null,
          'un Noctali dans les boîtes, et Pandespiègle peut devenir Pandarbare');

-- ── le choix, et le niveau ──────────────────────────────────────────
select is((select count(*)::integer from evolution_possible where de_espece = 236 and par = 'niveau' and niveau = 20), 3,
          'DEBUGANT A TROIS VOIES au niveau 20');
select ok(pg_temp.manque('19719719-bbbb-0000-0000-000000000006', 106) is null
          and pg_temp.manque('19719719-bbbb-0000-0000-000000000006', 107) is null
          and pg_temp.manque('19719719-bbbb-0000-0000-000000000006', 237) is null, '… toutes ouvertes : au choix');
select is(pg_temp.manque('19719719-bbbb-0000-0000-000000000007', 706), null,
          'COLIMUCUS AU NIVEAU 50 devient Muplodocus, sans pluie');

-- ── les objets ──────────────────────────────────────────────────────
select is((select count(*)::integer from objet where prix = 15000 and en_vente), 28,
          'LES OBJETS D''ÉVOLUTION SONT EN VENTE À 15 000 ₽ : l''Emblème du Général arrive, la Météorite part (0200)');
select ok(not exists (select 1 from evolution_possible where par in ('objet', 'echange')
                                                       and objet_id is not null
                                                       and objet_id not in (select id from objet)),
          'aucun chemin ne demande un objet inconnu');

select * from finish();
rollback;
