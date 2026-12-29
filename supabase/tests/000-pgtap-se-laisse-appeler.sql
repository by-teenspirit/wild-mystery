-- Passe en premier (pg_prove suit l'ordre des noms), et N'EST PAS annulé.
--
-- La 0008 retire `execute` à tout le monde sur les fonctions du schéma
-- public, donc aussi sur celles de pgTAP quand il est installé avant les
-- migrations, comme dans la CI. Un fichier qui fait `set local role
-- authenticated` ne pouvait plus appeler `ok()` : six suites y tombaient.
--
-- On rouvre pgTAP et rien d'autre : les fonctions du jeu ne commencent
-- jamais par un trait bas, et les noms publics sont listés un par un.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as qui from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and (p.proname like '\_%' or p.proname in (
         'ok', 'is', 'isnt', 'pass', 'fail', 'diag', 'todo', 'finish', 'plan', 'no_plan',
         'matches', 'alike', 'unalike', 'imatches', 'cmp_ok', 'isa_ok',
         'throws_ok', 'throws_like', 'throws_matching', 'lives_ok',
         'results_eq', 'set_eq', 'bag_eq', 'is_empty', 'isnt_empty',
         'add_result', 'num_failed', 'pg_version', 'pg_version_num', 'os_name', 'pgtap_version'))
  loop
    execute format('grant execute on function %s to anon, authenticated', f.qui);
  end loop;
end $$;

begin;
select plan(1);
set local role authenticated;
select ok(true, 'un joueur connecté peut appeler pgTAP');
reset role;
select * from finish();
rollback;
