-- ════════════════════════════════════════════════════════════════════
--  garanties-offrir.sql — la 0164
--
--  Le staff offre des Pokédollars ou un objet, avec un motif, et
--  cherche un membre par son nom. Personne d'autre ne le peut.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(18);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, pokedollars)
values ('16416416-0000-0000-0000-000000000001', 916401, 'Staffeuse', 'hardi',
        '16416416-aaaa-0000-0000-000000000001', 0),
       ('16416416-0000-0000-0000-000000000002', 916402, 'Joueuse', 'doux',
        '16416416-aaaa-0000-0000-000000000002', 100),
       --  Un compte de service sur la même boîte que la staffeuse.
       ('16416416-0000-0000-0000-000000000003', 916403, 'Maître essai', null,
        '16416416-aaaa-0000-0000-000000000001', 0);
insert into staff (forum_user_id, pseudo) values (916401, 'Staffeuse');
insert into objet (slug, nom, famille) values ('essai-bonbon', 'Bonbon d''essai', 'divers');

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

do $$
declare
  staffeuse text := '16416416-aaaa-0000-0000-000000000001';
  joueuse   text := '16416416-aaaa-0000-0000-000000000002';
begin
  set local role authenticated;
  perform pg_temp.essai('j-offre', joueuse, 'offrir',
    '{"forumUserId":916402,"pokedollars":500,"motif":"triche"}');
  perform pg_temp.essai('j-membres', joueuse, 'membres_pour_le_staff', '{}');
  perform pg_temp.essai('argent', staffeuse, 'offrir',
    '{"forumUserId":916402,"pokedollars":500,"motif":"  Gagnante de Noël  "}');
  perform pg_temp.essai('objet', staffeuse, 'offrir',
    '{"forumUserId":916402,"objet":"essai-bonbon","quantite":2,"motif":"lot"}');
  perform pg_temp.essai('objet2', staffeuse, 'offrir',
    '{"forumUserId":916402,"objet":"essai-bonbon","quantite":1,"motif":"encore"}');
  perform pg_temp.essai('sans-motif', staffeuse, 'offrir',
    '{"forumUserId":916402,"pokedollars":5,"motif":"   "}');
  perform pg_temp.essai('les-deux', staffeuse, 'offrir',
    '{"forumUserId":916402,"pokedollars":5,"objet":"essai-bonbon","motif":"x"}');
  perform pg_temp.essai('rien', staffeuse, 'offrir', '{"forumUserId":916402,"motif":"x"}');
  perform pg_temp.essai('negatif', staffeuse, 'offrir',
    '{"forumUserId":916402,"pokedollars":-50,"motif":"x"}');
  perform pg_temp.essai('quantite0', staffeuse, 'offrir',
    '{"forumUserId":916402,"objet":"essai-bonbon","quantite":0,"motif":"x"}');
  perform pg_temp.essai('inconnu', staffeuse, 'offrir',
    '{"forumUserId":999999,"pokedollars":5,"motif":"x"}');
  perform pg_temp.essai('objet-inconnu', staffeuse, 'offrir',
    '{"forumUserId":916402,"objet":"n-existe-pas","motif":"x"}');
  perform pg_temp.essai('membres', staffeuse, 'membres_pour_le_staff', '{}');
end $$;
reset role;

create function pg_temp.dit(q text) returns text as $$
  select valeur #>> '{}' from vu where quoi = q $$ language sql;

select is(pg_temp.dit('j-offre'), 'PAS_STAFF', 'UNE JOUEUSE N''OFFRE RIEN');
select is(pg_temp.dit('j-membres'), 'PAS_STAFF', 'ni ne lit la liste des membres');
select is((select valeur->>'solde' from vu where quoi = 'argent')::int, 600,
          'LES POKÉDOLLARS ARRIVENT : 100 + 500');
select is((select valeur->>'dansLeSac' from vu where quoi = 'objet2')::int, 3,
          'L''OBJET S''AJOUTE à ce qu''elle avait déjà : 2 puis 1');
select is((select count(*)::int from cadeau_du_staff
            where joueur_id = '16416416-0000-0000-0000-000000000002'), 3,
          'CHAQUE CADEAU EST AU REGISTRE');
select is((select motif from cadeau_du_staff
            where joueur_id = '16416416-0000-0000-0000-000000000002' and pokedollars = 500),
          'Gagnante de Noël', 'le motif est gardé, sans les espaces autour');
select is((select distinct par from cadeau_du_staff
            where joueur_id = '16416416-0000-0000-0000-000000000002'),
          'staff:Staffeuse', 'la signature vient de la session, pas de la page');
select is(pg_temp.dit('sans-motif'), 'MOTIF_MANQUANT', 'PAS DE CADEAU SANS MOTIF');
select is(pg_temp.dit('les-deux'), 'UNE_CHOSE_A_LA_FOIS', 'pas d''argent ET d''objet dans le même appel');
select is(pg_temp.dit('rien'), 'UNE_CHOSE_A_LA_FOIS', 'ni un appel qui n''offre rien');
select is(pg_temp.dit('negatif'), 'MONTANT_HORS_BORNES', 'ON NE RETIRE PAS d''argent par là');
select is(pg_temp.dit('quantite0'), 'QUANTITE_HORS_BORNES', 'ni zéro objet');
select is(pg_temp.dit('inconnu'), 'JOUEUR_INCONNU', 'un numéro inconnu est refusé');
select is(pg_temp.dit('objet-inconnu'), 'OBJET_INCONNU', 'un objet inconnu aussi');
select is((select pokedollars from joueur where forum_user_id = 916402), 600,
          'LES REFUS N''ONT RIEN VERSÉ');
select ok((select valeur->'membres' @> '[{"forumUserId":916402,"pseudo":"Joueuse"}]'
             from vu where quoi = 'membres'), 'LA LISTE DONNE LE NUMÉRO ET LE NOM');
select ok((select valeur->'staff' @> '[916401, 916403]' from vu where quoi = 'membres'),
          'LE STAFF ET LES COMPTES DE SERVICE DE SA BOÎTE comptent comme le staff');
select ok((select not (valeur->'staff' @> '[916402]') from vu where quoi = 'membres'),
          'une joueuse n''y est pas');

select * from finish();
rollback;
