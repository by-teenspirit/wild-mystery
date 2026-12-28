-- ════════════════════════════════════════════════════════════════════
--  garanties-fiche-du-membre.sql — la 0191
--
--  Le staff voit ce qu'a un membre et ce qu'on lui a donné. Personne
--  d'autre, et jamais son courriel.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(14);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, pokedollars, courriel,
                    pseudo_de_la_joueuse)
values ('19119119-0000-0000-0000-000000000001', 919101, 'Staffeuse', 'hardi',
        '19119119-aaaa-0000-0000-000000000001', 0, 'staff@essai.test', null),
       ('19119119-0000-0000-0000-000000000002', 919102, 'Joueuse', 'doux',
        '19119119-aaaa-0000-0000-000000000002', 750, 'secret@essai.test', 'Mina'),
       ('19119119-0000-0000-0000-000000000003', 919103, 'Double', 'malin',
        '19119119-aaaa-0000-0000-000000000003', 0, null, ' mina ');
insert into staff (forum_user_id, pseudo) values (919101, 'Staffeuse');
insert into objet (slug, nom, famille) values ('essai-fiche', 'Bonbon de fiche', 'divers');
insert into espece (id, nom_fr, types) values (25, 'Pikachu', '{electrik}') on conflict (id) do nothing;
insert into medaille (slug, nom, categorie, exigence, recompense, rang)
values ('essai-main', 'À la main', 'rp', 'x', 'x', 99901), ('essai-releve', 'Comptée', 'rp', 'x', 'x', 99902);
insert into sac (joueur_id, objet_id, quantite)
select '19119119-0000-0000-0000-000000000002', id, 3 from objet where slug = 'essai-fiche';
insert into pokemon (joueur_id, espece_id, niveau, emplacement, position)
values ('19119119-0000-0000-0000-000000000002', 25, 12, 'equipe', 1),
       ('19119119-0000-0000-0000-000000000002', 25, 4, 'boite', 1);
insert into cadeau_du_staff (joueur_id, pokedollars, motif, par, offert_le)
values ('19119119-0000-0000-0000-000000000002', 500, 'Noël', 'staff:Staffeuse', now() - interval '3 days'),
       ('19119119-0000-0000-0000-000000000002', -200, 'erreur', 'staff:Staffeuse', now() - interval '2 days');
insert into geste_du_staff (joueur_id, quoi, detail, motif, par, fait_le)
values ('19119119-0000-0000-0000-000000000002', 'pokemon', '{"especeId":25,"niveau":12}',
        'ancienne équipe', 'staff:Staffeuse', now() - interval '1 day');
insert into medaille_obtenue (joueur_id, medaille, decernee_par, obtenue_le)
values ('19119119-0000-0000-0000-000000000002', 'essai-main', 'staff:Staffeuse', now() - interval '5 days'),
       ('19119119-0000-0000-0000-000000000002', 'essai-releve', 'releve', now() - interval '5 days');

create temp table vu (quoi text primary key, valeur jsonb);
grant all on vu to authenticated;
create function pg_temp.essai(quoi text, qui text, arg jsonb) returns void as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', qui)::text, true);
  begin
    insert into vu values (quoi, fiche_du_membre(arg));
  exception when others then
    insert into vu values (quoi, to_jsonb(sqlerrm));
  end;
end $$ language plpgsql;
grant execute on function pg_temp.essai(text, text, jsonb) to authenticated;

do $$
begin
  set local role authenticated;
  perform pg_temp.essai('joueuse', '19119119-aaaa-0000-0000-000000000002', '{"forumUserId":919102}');
  perform pg_temp.essai('fiche', '19119119-aaaa-0000-0000-000000000001', '{"forumUserId":919102}');
  perform pg_temp.essai('neuve', '19119119-aaaa-0000-0000-000000000001', '{"forumUserId":919101}');
  perform pg_temp.essai('inconnu', '19119119-aaaa-0000-0000-000000000001', '{"forumUserId":919199}');
  perform pg_temp.essai('abime', '19119119-aaaa-0000-0000-000000000001', '{"forumUserId":"x"}');
  reset role;
end $$;

select is((select valeur #>> '{}' from vu where quoi = 'joueuse'), 'PAS_STAFF',
          'une joueuse n''ouvre pas la fiche, même la sienne');
select is((select valeur #>> '{}' from vu where quoi = 'inconnu'), 'JOUEUR_INCONNU', 'un numéro inconnu');
select is((select valeur #>> '{}' from vu where quoi = 'abime'), 'JOUEUR_INCONNU', 'un numéro illisible');
select is((select (valeur->>'pokedollars')::int from vu where quoi = 'fiche'), 750, 'le solde');
select is((select valeur->'equipe'->0->>'nom' from vu where quoi = 'fiche'), 'Pikachu', 'l''équipe, nommée');
select is((select jsonb_array_length(valeur->'equipe') from vu where quoi = 'fiche'), 1,
          'la boîte n''est pas l''équipe');
select is((select (valeur->>'enBoite')::int from vu where quoi = 'fiche'), 1, 'elle est comptée à part');
select is((select valeur->'sac'->0->>'quantite' from vu where quoi = 'fiche'), '3', 'le sac');
select is((select valeur->'autres'->0->>'pseudo' from vu where quoi = 'fiche'), 'Double',
          'l''autre personnage de la même joueuse, à une espace près');
select is((select jsonb_agg(h->>'quoi') from vu, jsonb_array_elements(valeur->'historique') h
            where quoi = 'fiche'),
          '["pokemon", "retrait", "argent", "medaille"]'::jsonb,
          'l''historique, le plus récent d''abord, sans la médaille de la relève');
select is((select valeur->'historique'->1->'detail'->>'pokedollars' from vu where quoi = 'fiche'), '200',
          'un retrait se lit en positif');
select is((select valeur->'autres' from vu where quoi = 'neuve'), '[]'::jsonb,
          'sans pseudo de joueuse, personne n''est rapproché');
select ok((select valeur::text not like '%essai.test%' from vu where quoi = 'fiche'),
          'JAMAIS LE COURRIEL');
select is(has_function_privilege('anon', 'fiche_du_membre(jsonb)', 'execute'), false,
          'un invité ne peut pas l''appeler');

select * from finish();
rollback;
