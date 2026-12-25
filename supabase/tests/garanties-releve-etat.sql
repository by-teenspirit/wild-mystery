-- ════════════════════════════════════════════════════════════════════
--  garanties-releve-etat.sql — la 0157
--
--  « si le MJ est bien passé » — le panneau du staff lit le dernier
--  passage de CHAQUE tâche de la relève, et personne d'autre ne le lit.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(7);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id)
values ('16161616-0000-0000-0000-000000000001', 916101, 'Staffeuse', 'hardi',
        '16161616-aaaa-0000-0000-000000000001'),
       ('16161616-0000-0000-0000-000000000002', 916102, 'Joueuse', 'doux',
        '16161616-aaaa-0000-0000-000000000002');
insert into staff (forum_user_id, pseudo) values (916101, 'Staffeuse');

--  Les vraies lignes du 23 décembre, rapprochées d'aujourd'hui : le
--  cycle s'arrête après `refus`, `visages` garde le cycle d'avant, et
--  `pensions` a deux passages — seul le dernier doit sortir.
delete from releve_journal where tache in ('essai-refus', 'essai-pensions', 'essai-visages', 'essai-vieux');
insert into releve_journal (tache, passe_le, traites, erreurs) values
  ('essai-pensions', now() - interval '10 minutes', 1, null),
  ('essai-pensions', now() - interval '2 minutes', 3, '["une erreur"]'),
  ('essai-refus',    now() - interval '2 minutes', 0, null),
  ('essai-visages',  now() - interval '7 minutes', 2, null),
  ('essai-vieux',    now() - interval '5 days', 0, null);

create temp table vu (quoi text primary key, valeur jsonb);
grant all on vu to authenticated;

do $$
begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"16161616-aaaa-0000-0000-000000000002"}', true);
  begin
    perform releve_etat('{}');
    insert into vu values ('joueuse', '"lu"');
  exception when others then
    insert into vu values ('joueuse', to_jsonb(sqlerrm));
  end;
  perform set_config('request.jwt.claims', '{"sub":"16161616-aaaa-0000-0000-000000000001"}', true);
  insert into vu values ('staff', releve_etat('{}'));
end $$;
reset role;

select is((select valeur #>> '{}' from vu where quoi = 'joueuse'), 'PAS_STAFF',
          'UNE JOUEUSE NE LIT PAS LE JOURNAL DE LA RELÈVE');

create function pg_temp.tache(nom text) returns jsonb as $$
  select t from vu, jsonb_array_elements(valeur->'taches') t
   where quoi = 'staff' and t->>'tache' = nom $$ language sql;

select is((select count(*)::int from vu, jsonb_array_elements(valeur->'taches') t
            where quoi = 'staff' and t->>'tache' = 'essai-pensions'), 1,
          'UNE LIGNE PAR TÂCHE, même quand elle est passée deux fois');
select is((pg_temp.tache('essai-pensions')->>'traites')::int, 3, 'et c''est son DERNIER passage');
select is(pg_temp.tache('essai-pensions')->'erreurs', '["une erreur"]'::jsonb, 'avec ses erreurs');
select is(pg_temp.tache('essai-refus')->'erreurs', '[]'::jsonb, 'une tâche sans erreur rend une liste vide');
select ok(pg_temp.tache('essai-visages') is not null,
          'UNE TÂCHE EN RETARD RESTE DANS LE TABLEAU : c''est son retard qui dit où ça casse');
select ok(pg_temp.tache('essai-vieux') is null, 'un passage d''il y a cinq jours sort de la fenêtre de deux jours');

select * from finish();
rollback;
