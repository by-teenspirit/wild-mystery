-- ════════════════════════════════════════════════════════════════════
--  garanties-fiche-retrouvee.sql — la 0147
--
--  « il ne détecte pas que ma fiche de liens est publiée et ne
--  l'actualise pas » — 23 décembre 2026, /t1039.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(9);

insert into joueur (id, forum_user_id, pseudo, auth_id, courriel, lie_le) values
  ('dddd0147-0000-0000-0000-000000000001', 914701, 'Auteur',
   'dddd0147-0000-0000-0000-0000000000f1', 'auteur@exemple.fr', now()),
  ('dddd0147-0000-0000-0000-000000000002', 914702, 'Autre',
   'dddd0147-0000-0000-0000-0000000000f2', 'autre@exemple.fr', now());

create temporary table vu (quoi text primary key, valeur text);
grant insert, select on vu to authenticated;

create function pg_temp.en_tant_que(sub text) returns void as $$
  select set_config('request.jwt.claims',
    jsonb_build_object('sub', sub, 'email', 'x@exemple.fr')::text, true);
$$ language sql;

do $$
declare v jsonb;
begin
  set local role authenticated;
  perform pg_temp.en_tant_que('dddd0147-0000-0000-0000-0000000000f1');

  perform fiche_retrouvee('{"forumUserId": 914701, "sujetId": 1039, "messageId": 15876}');
  v := fiche_a_publier('{"forumUserId": 914701}');
  insert into vu values
    ('sujet', v ->> 'sujetId'), ('message', v ->> 'messageId'),
    ('change_apres_retrouvee', v ->> 'aChange');

  perform fiche_est_publiee('{"forumUserId": 914701, "sujetId": 1039, "messageId": 15876}');
  v := fiche_a_publier('{"forumUserId": 914701}');
  insert into vu values ('change_apres_envoi', v ->> 'aChange');

  --  Retrouvée une seconde fois : elle reste à jour.
  perform fiche_retrouvee('{"forumUserId": 914701, "sujetId": 1039, "messageId": 15876}');
  v := fiche_a_publier('{"forumUserId": 914701}');
  insert into vu values ('change_apres_seconde', v ->> 'aChange');

  begin
    perform fiche_retrouvee('{"forumUserId": 914702, "sujetId": 1040, "messageId": 15877}');
    insert into vu values ('autre', 'accepte');
  exception when others then
    insert into vu values ('autre', sqlerrm);
  end;

  begin
    perform fiche_retrouvee('{"forumUserId": 914701, "sujetId": 1039}');
    insert into vu values ('sans_message', 'accepte');
  exception when others then
    insert into vu values ('sans_message', sqlerrm);
  end;

  reset role;
end $$;

select is((select valeur from vu where quoi = 'sujet'), '1039', 'LA FICHE RETROUVÉE DONNE SON SUJET AU CARNET');
select is((select valeur from vu where quoi = 'message'), '15876', 'et son message, pour la rouvrir');
select is((select valeur from vu where quoi = 'change_apres_retrouvee'), 'true',
  'MAIS ELLE N''EST PAS DITE À JOUR : le carnet ne sait pas quelle version a été postée');
select is((select valeur from vu where quoi = 'change_apres_envoi'), 'false',
  'c''est l''envoi depuis « Actualiser » qui la dit à jour');
select is((select valeur from vu where quoi = 'change_apres_seconde'), 'false',
  'ET LA RETROUVER ENSUITE NE LA REDIT PAS EN RETARD');
select is((select valeur from vu where quoi = 'autre'), 'PAS_TON_PERSONNAGE',
  'ON NE DÉCLARE PAS LA FICHE DE QUELQU''UN D''AUTRE');
select is((select valeur from vu where quoi = 'sans_message'), 'SUJET_OU_MESSAGE_MANQUANT',
  'ni une fiche sans son message');
select ok(not has_function_privilege('anon', 'fiche_retrouvee(jsonb)', 'execute'),
  'un visiteur ne l''appelle pas');

--  LES BADGES SUR ONZE (0181) : quatre arènes et un colosseum font cinq.
insert into badge (joueur_id, arene)
select 'dddd0147-0000-0000-0000-000000000002', a
  from unnest(array['Arène Eau', 'Arène Feu', 'Arène Plante', 'Arène Roche',
                    'Colosseum de Targare']) a;
select ok(
  position('5/11</span><span class="wm-fdl__chiffre-mot">badges' in
    fiche_rendue('dddd0147-0000-0000-0000-000000000002', '{}'::jsonb)) > 0,
  'la fiche compte les badges sur onze, colosseums compris');

select * from finish();
rollback;
