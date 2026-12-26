-- ════════════════════════════════════════════════════════════════════
--  garanties-corriger.sql — la 0165
--
--  Le staff retire de l'argent, ou une médaille qu'il a décernée à la
--  main, en cas d'erreur. Personne d'autre ne le peut, et la relève
--  garde les siennes.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(19);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, pokedollars)
values ('16516516-0000-0000-0000-000000000001', 916501, 'Staffeuse', 'hardi',
        '16516516-aaaa-0000-0000-000000000001', 0),
       ('16516516-0000-0000-0000-000000000002', 916502, 'Joueuse', 'doux',
        '16516516-aaaa-0000-0000-000000000002', 1000),
       ('16516516-0000-0000-0000-000000000003', 916503, 'Dépensière', 'doux',
        '16516516-aaaa-0000-0000-000000000003', 0);
insert into staff (forum_user_id, pseudo) values (916501, 'Staffeuse');
insert into objet (slug, nom, famille) values ('essai-ball', 'Ball d''essai', 'ball');
insert into medaille (slug, nom, categorie, exigence, recompense, pokedollars, objets, mesure, seuil, rang)
values ('essai-main', 'Médaille d''essai', 'rp', 'à la main', '300 + 2 balls', 300,
        '[{"slug":"essai-ball","quantite":2}]', null, null, 999),
       ('essai-auto', 'Médaille comptée', 'rp', 'comptée', '0', 0, '[]', 'messages_forum', 1, 1000);

--  La joueuse a reçu la médaille à la main (récompense versée), et une
--  médaille de la relève. La dépensière a reçu la médaille puis tout
--  dépensé.
select decerner('{"forumUserId":916502,"medaille":"essai-main","par":"staff:Staffeuse"}');
select decerner('{"forumUserId":916502,"medaille":"essai-auto","par":"releve"}');
select decerner('{"forumUserId":916503,"medaille":"essai-main","par":"staff:Staffeuse"}');
update joueur set pokedollars = 100 where forum_user_id = 916503;
update sac set quantite = 0
 where joueur_id = '16516516-0000-0000-0000-000000000003';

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
  staffeuse text := '16516516-aaaa-0000-0000-000000000001';
  joueuse   text := '16516516-aaaa-0000-0000-000000000002';
begin
  set local role authenticated;
  perform pg_temp.essai('j-retire', joueuse, 'retirer_des_pokedollars',
    '{"forumUserId":916503,"pokedollars":10,"motif":"x"}');
  perform pg_temp.essai('j-medaille', joueuse, 'retirer_une_medaille',
    '{"forumUserId":916502,"medaille":"essai-main"}');
  perform pg_temp.essai('retire', staffeuse, 'retirer_des_pokedollars',
    '{"forumUserId":916502,"pokedollars":200,"motif":"erreur de frappe"}');
  perform pg_temp.essai('trop', staffeuse, 'retirer_des_pokedollars',
    '{"forumUserId":916503,"pokedollars":5000,"motif":"x"}');
  perform pg_temp.essai('sans-motif', staffeuse, 'retirer_des_pokedollars',
    '{"forumUserId":916502,"pokedollars":5,"motif":""}');
  perform pg_temp.essai('negatif', staffeuse, 'retirer_des_pokedollars',
    '{"forumUserId":916502,"pokedollars":-5,"motif":"x"}');
  perform pg_temp.essai('auto', staffeuse, 'retirer_une_medaille',
    '{"forumUserId":916502,"medaille":"essai-auto"}');
  perform pg_temp.essai('medaille', staffeuse, 'retirer_une_medaille',
    '{"forumUserId":916502,"medaille":"essai-main"}');
  perform pg_temp.essai('encore', staffeuse, 'retirer_une_medaille',
    '{"forumUserId":916502,"medaille":"essai-main"}');
  perform pg_temp.essai('depensiere', staffeuse, 'retirer_une_medaille',
    '{"forumUserId":916503,"medaille":"essai-main"}');
end $$;
reset role;

create function pg_temp.dit(q text) returns text as $$
  select valeur #>> '{}' from vu where quoi = q $$ language sql;

select is(pg_temp.dit('j-retire'), 'PAS_STAFF', 'UNE JOUEUSE NE RETIRE PAS D''ARGENT');
select is(pg_temp.dit('j-medaille'), 'PAS_STAFF', 'ni de médaille');

select is((select valeur->>'solde' from vu where quoi = 'retire')::int, 1100,
          'LE RETRAIT S''APPLIQUE : 1000 + 300 de la médaille − 200');
select is((select pokedollars from cadeau_du_staff
            where joueur_id = '16516516-0000-0000-0000-000000000002'), -200,
          'et va au registre, en négatif');
select is(pg_temp.dit('trop'), 'SOLDE_INSUFFISANT: 100', 'JAMAIS SOUS ZÉRO : un retrait trop gros est refusé, pas rogné');
select is(pg_temp.dit('sans-motif'), 'MOTIF_MANQUANT', 'pas de retrait sans motif');
select is(pg_temp.dit('negatif'), 'MONTANT_HORS_BORNES', 'un montant négatif est refusé');

select is(pg_temp.dit('auto'), 'MEDAILLE_DE_LA_RELEVE', 'UNE MÉDAILLE DE LA RELÈVE NE SE RETIRE PAS : elle reviendrait');
select ok(exists (select 1 from medaille_obtenue
                   where joueur_id = '16516516-0000-0000-0000-000000000002' and medaille = 'essai-auto'),
          'et elle est toujours là');

select ok((select (valeur->>'retiree')::boolean from vu where quoi = 'medaille'), 'LA MÉDAILLE À LA MAIN SE RETIRE');
select ok(not exists (select 1 from medaille_obtenue
                       where joueur_id = '16516516-0000-0000-0000-000000000002' and medaille = 'essai-main'),
          'elle n''est plus obtenue');
select is((select pokedollars from joueur where forum_user_id = 916502), 800,
          'SA RÉCOMPENSE EST REPRISE : 1100 − 300');
select is((select quantite from sac s join objet o on o.id = s.objet_id
            where s.joueur_id = '16516516-0000-0000-0000-000000000002' and o.slug = 'essai-ball'), 0,
          'objets compris');
select ok(not exists (select 1 from journal
                       where type = 'medaille' and pseudo = 'Joueuse' and detail->>'medaille' = 'essai-main'),
          'LA NOUVELLE QUITTE LA VIE DE RHODE');
select ok(exists (select 1 from medaille_retiree
                   where joueur_id = '16516516-0000-0000-0000-000000000002' and retiree_par = 'staff:Staffeuse'),
          'le retrait est noté, avec qui l''a fait');
select is(pg_temp.dit('encore'), 'MEDAILLE_PAS_OBTENUE', 'on ne retire pas deux fois');

select is((select valeur->>'pokedollarsNonRepris' from vu where quoi = 'depensiere')::int, 200,
          'CE QUI A ÉTÉ DÉPENSÉ NE SE REPREND PAS : 300 voulus, 100 en poche');
select is((select pokedollars from joueur where forum_user_id = 916503), 0,
          'et le solde s''arrête à zéro');
select is((select valeur->'objetsNonRepris'->0->>'quantite' from vu where quoi = 'depensiere')::int, 2,
          'les objets utilisés le disent aussi');

select * from finish();
rollback;
