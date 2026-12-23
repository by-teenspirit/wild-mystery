-- ════════════════════════════════════════════════════════════════════
--  garanties-reponses-aux-demandes.sql — la 0154
--
--  Le Maître du Jeu dit « c'est au tableau » puis « c'est retiré », une
--  fois chacun, et jamais « au tableau » d'une demande déjà retirée.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(9);

insert into rp_demande (message_id, sujet_id, forum_user_id, pseudo, quoi, type, depose_le)
values (915401, 311, 4, 'Jake', 'partenaire', 'capture', now() - interval '2 hours'),
       (915402, 311, 5, 'Erin', 'partenaire', 'combat',  now() - interval '1 hour');
insert into rp_demande (message_id, sujet_id, forum_user_id, pseudo, quoi, type,
                        rp_sujet_id, rp_titre, retire_le)
values (915403, 311, 6, 'Ozias', 'libre', 'normal', 1040, 'Au sommet du Mont', now());

create function pg_temp.a_dire() returns text as $$
  select coalesce(string_agg((x->>'messageId') || ':' || (x->>'quand'), ' ' order by x->>'deposeLe'), '')
    from jsonb_array_elements(rp_demandes_a_dire('{}')) x
   where (x->>'messageId')::bigint between 915401 and 915499;
$$ language sql;

select is(pg_temp.a_dire(), '915401:depot 915402:depot 915403:retrait',
  'CE QUI RESTE À DIRE, le plus ancien d''abord ; la demande déjà retirée n''a que son retrait');
select is((select x->>'rpTitre' from jsonb_array_elements(rp_demandes_a_dire('{}')) x
            where x->>'messageId' = '915403'), 'Au sommet du Mont', 'un RP libre dit son titre');

select ok((rp_demande_dite('{"messageId":915401,"quand":"depot"}')->>'ok')::boolean, '(dit pour Jake)');
select is(pg_temp.a_dire(), '915402:depot 915403:retrait', 'DIT UNE FOIS, PLUS REDEMANDÉ');

select ok((rp_demande_dite('{"messageId":915403,"quand":"retrait"}')->>'ok')::boolean, '(retrait d''Ozias dit)');
select is(pg_temp.a_dire(), '915402:depot', 'le retrait dit couvre aussi le dépôt jamais annoncé');

update rp_demande set retire_le = now() where message_id = 915401;
select is(pg_temp.a_dire(), '915401:retrait 915402:depot', 'JAKE RETIRE : IL Y A UN RETRAIT À DIRE');

select ok(not (rp_demande_dite('{"messageId":915402,"quand":"retrait"}')->>'ok')::boolean,
  'on ne note pas un retrait qui n''a pas eu lieu');
select throws_like($$select rp_demande_dite('{"messageId":915402,"quand":"bientot"}')$$,
  'QUAND_INCONNU%', 'un « quand » inconnu lève');

select * from finish();
rollback;
