-- ════════════════════════════════════════════════════════════════════
--  garanties-les-formes.sql — la 0200
--
--  Une apparence se tire à l'arrivée et suit l'évolution ; le Pokédex
--  des formes retient espèce, apparence et sexe, et ne les oublie pas
--  quand le Pokémon s'en va. La forme, la nature et l'objet tenu ouvrent
--  ou ferment un chemin, et la note des évolutions est en base.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(27);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, pokedollars)
values ('19919919-0000-0000-0000-000000000001', 919901, 'Formeuse', 'doux',
        '19919919-aaaa-0000-0000-000000000001', 1000);

create function pg_temp.pk(n int, espece int, sexe text default 'm', niveau int default 30)
returns uuid as $$
  insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, boite_no, position, sexe)
  values (('19919919-bbbb-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
          '19919919-0000-0000-0000-000000000001', espece, niveau, 'boite', 3, n, sexe)
  returning id
$$ language sql;

create function pg_temp.forme(n int) returns text as $$
  select forme from pokemon where id = ('19919919-bbbb-0000-0000-' || lpad(n::text, 12, '0'))::uuid
$$ language sql;

create function pg_temp.espece(n int) returns int as $$
  select espece_id from pokemon where id = ('19919919-bbbb-0000-0000-' || lpad(n::text, 12, '0'))::uuid
$$ language sql;

create function pg_temp.manque(n int, vers int) returns text as $$
  select evolution_manque(k.id, e.id) from pokemon k
    join evolution_possible e on e.de_espece = k.espece_id and e.vers_espece = vers
   where k.id = ('19919919-bbbb-0000-0000-' || lpad(n::text, 12, '0'))::uuid
   order by e.id limit 1
$$ language sql;

create function pg_temp.evoluer(n int, vers int) returns void as $$
  update pokemon set espece_id = vers
   where id = ('19919919-bbbb-0000-0000-' || lpad(n::text, 12, '0'))::uuid
$$ language sql;

-- ── l'apparence à l'arrivée ─────────────────────────────────────────
select pg_temp.pk(1, 201, 'inconnu');
select ok(pg_temp.forme(1) in (select forme from forme_possible where espece_id = 201),
          'UN ZARBI ARRIVE AVEC SA LETTRE');
select pg_temp.pk(2, 585, 'f');
select is(pg_temp.forme(2), saison_de_rhode(), 'UN VIVALDAIM PREND LA SAISON DE RHODE');
select pg_temp.pk(3, 19, 'f');
select is(pg_temp.forme(3), null, 'un Rattata n''a pas d''apparence à tirer');

-- ── elle suit l'évolution, ou se retire ─────────────────────────────
select pg_temp.pk(4, 422, 'm');
update pokemon set forme = 'east' where id = '19919919-bbbb-0000-0000-000000000004';
select pg_temp.evoluer(4, 423);
select is(pg_temp.forme(4), 'east', 'SANCOKI ORIENT DEVIENT TRITOSOR ORIENT');
select pg_temp.pk(5, 868, 'f');
select is(pg_temp.forme(5), null, 'Crèmy n''a pas d''apparence');
select pg_temp.evoluer(5, 869);
select ok(pg_temp.forme(5) in (select forme from forme_possible where espece_id = 869),
          'CRÈMY DEVIENT UNE CHARMILLY D''UNE DES 63 SAVEURS');
select pg_temp.evoluer(4, 422);
select is(pg_temp.forme(4), 'east', '… et un changement d''espèce qui la connaît la garde');

-- ── le Pokédex des formes ───────────────────────────────────────────
select ok(exists (select 1 from pokedex_forme where joueur_id = '19919919-0000-0000-0000-000000000001'
                    and espece_id = 19 and forme = '' and sexe = 'f'),
          'UN RATTATA FEMELLE SE NOTE EN FEMELLE');
select ok(not exists (select 1 from pokedex_forme where joueur_id = '19919919-0000-0000-0000-000000000001'
                        and espece_id = 19 and sexe = 'm'),
          '… et le mâle reste à trouver');
select ok(exists (select 1 from pokedex_forme where joueur_id = '19919919-0000-0000-0000-000000000001'
                    and espece_id = 201 and sexe = ''),
          'un sexe « inconnu » se note sans sexe');
select ok(exists (select 1 from pokedex_forme where espece_id = 423 and forme = 'east'),
          'L''ÉVOLUTION NOTE LA NOUVELLE FORME');
delete from pokemon where id = '19919919-bbbb-0000-0000-000000000003';
select ok(exists (select 1 from pokedex_forme where espece_id = 19 and sexe = 'f'
                    and joueur_id = '19919919-0000-0000-0000-000000000001'),
          'RELÂCHÉ, IL RESTE AU POKÉDEX DES FORMES');

select set_config('request.jwt.claims', '{"sub":"19919919-aaaa-0000-0000-000000000001"}', true);
set local role authenticated;
select ok(jsonb_array_length(mon_pokedex_des_formes('{"forumUserId":919901}')) >= 5,
          'LE CARNET LE LIT');
select is((select count(*)::int from jsonb_array_elements(mon_pokedex_des_formes('{"forumUserId":919901}')) x
            where x->>'especeId' = '19' and x->>'sexe' = 'f'), 1,
          '… espèce, apparence et sexe');
reset role;
select ok(not has_function_privilege('anon', 'mon_pokedex_des_formes(jsonb)', 'execute'),
          'un invité n''y a pas accès');

-- ── la forme, la nature, l'objet tenu ouvrent un chemin ────────────
select pg_temp.pk(6, 412, 'f', 20);
update pokemon set forme = 'sandy' where id = '19919919-bbbb-0000-0000-000000000006';
select is(pg_temp.manque(6, 10004), null, 'CHENITI CAPE SABLE PEUT DEVENIR CHENISELLE CAPE SABLE');
select is(pg_temp.manque(6, 413), 'FORME', '… pas Cheniselle Cape Plante');

select pg_temp.pk(7, 848, 'm', 30);
update pokemon set nature = 'Timide' where id = '19919919-bbbb-0000-0000-000000000007';
select is(pg_temp.manque(7, 10184), null, 'UN TOXIZAP TIMIDE DEVIENT SALARSEN GRAVE');
select is(pg_temp.manque(7, 849), 'NATURE', '… pas Aigüe');

select pg_temp.pk(8, 625, 'm', 25);
select is(pg_temp.manque(8, 983), 'OBJET_TENU', 'SCALPROIE SANS EMBLÈME ATTEND');
update pokemon set objet_tenu = 990144 where id = '19919919-bbbb-0000-0000-000000000008';
select is(pg_temp.manque(8, 983), null, '… avec l''Emblème du Général, au niveau 25, il peut');
select pg_temp.evoluer(8, 983);
select is((select objet_tenu from pokemon where id = '19919919-bbbb-0000-0000-000000000008'), null,
          'L''EMBLÈME EST CONSOMMÉ');

select pg_temp.pk(9, 924, 'inconnu', 25);
select pg_temp.evoluer(9, 925);
select ok(pg_temp.espece(9) in (925, 10257), 'COMPAGNOL DEVIENT UNE FAMILLE DE QUATRE, OU DE TROIS');

-- ── la note des évolutions est en base ─────────────────────────────
select ok(not exists (select 1 from evolution_possible where de_espece = 194 and vers_espece = 980)
          and exists (select 1 from evolution_possible where de_espece = 10253 and vers_espece = 980),
          'TERRAISTE NE VIENT QUE DE L''AXOLOTO DE PALDEA');
select ok(exists (select 1 from evolution_possible where de_espece = 10247 and vers_espece = 902 and niveau = 30)
          and not exists (select 1 from evolution_possible where de_espece = 550),
          'PARAGRUEL VIENT DU MOTIF BLANC, AU NIVEAU 30');
select is((select string_agg(vers_espece || coalesce(moment, ''), ',' order by vers_espece)
             from evolution_possible where de_espece = 744), '745jour,10126nuit',
          'ROCABOT : DIURNE LE JOUR, NOCTURNE LA NUIT');
select is((select count(*)::int from evolution_possible where par = 'special'), 3,
          'restent au staff : Colossinge, Cerfrousse, Ningale');

select * from finish();
rollback;
