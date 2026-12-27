--  LES CENT DIX MÉDAILLES (0179) : ce qu'elles comptent, l'entraide, les
--  lieux, les événements, et ce que le carnet lit.
begin;
select plan(35);

insert into joueur (id, forum_user_id, pseudo, groupe, palier, pokedollars, auth_id) values
  ('17900000-0000-0000-0000-000000000001', 17901, 'Ana du 179',  'hardi', 1, 0, '17900000-0000-0000-0000-0000000000f1'),
  ('17900000-0000-0000-0000-000000000002', 17902, 'Basile 179',  'doux',  1, 0, '17900000-0000-0000-0000-0000000000f2'),
  ('17900000-0000-0000-0000-000000000003', 17903, 'Cléo staff',  'brave', 1, 0, '17900000-0000-0000-0000-0000000000f3');
insert into staff (forum_user_id, pseudo) values (17903, 'Cléo staff') on conflict do nothing;

create temp view a as select mesures_du_joueur('17900000-0000-0000-0000-000000000001') as m;
grant select on a to public;

-- ── le catalogue ─────────────────────────────────────────────────────
select is((select count(*)::int from medaille), 110, 'cent dix médailles');
select is((select count(*)::int from medaille where mesure is null), 6, 'six restent au staff');
select is(medailles_sans_compteur(), array[]::text[] , 'TOUTES LES MESURES DU CATALOGUE SAVENT SE CALCULER');
select is((select pokedollars from medaille where slug = 'maitre-collectionneur'), 2000, 'Maître collectionneur : 2 000');
select is((select seuil from medaille where slug = 'top-dresseur'), 11, 'Top dresseur : onze badges');
select is((select count(*)::int from medaille m, jsonb_array_elements(m.objets) o
            where not exists (select 1 from objet where slug = o->>'slug')), 0, 'aucun objet inconnu');

-- ── le pokédex, et les formes ────────────────────────────────────────
insert into espece (id, nom_fr, types) select x, 'Espèce ' || x, array['normal'] from unnest(array[10,10103,10162,10229,10126]) x
  on conflict do nothing;
insert into pokedex (joueur_id, espece_id, croise_le, attrape_le) values
  ('17900000-0000-0000-0000-000000000001', 10,    now(), now()),
  ('17900000-0000-0000-0000-000000000001', 10126, now(), now()),
  ('17900000-0000-0000-0000-000000000001', 10103, now(), now()),
  ('17900000-0000-0000-0000-000000000001', 10162, now(), now()),
  ('17900000-0000-0000-0000-000000000001', 10229, now(), null);
select is((select (m->>'especes_attrapees')::int from a), 2, 'les espèces, sans les formes ; Lougaroc en est une');
select is((select (m->>'formes_ailleurs')::int from a), 2, 'les formes attrapées, pas croisées');
select is((select (m->>'formes_alola')::int from a), 1, 'une forme d''Alola');
select is((select (m->>'formes_hisui')::int from a), 0, 'croisée n''est pas attrapée');

-- ── les lieux ────────────────────────────────────────────────────────
insert into rp (joueur_id, sujet_id, forum_id) values ('17900000-0000-0000-0000-000000000001', 179001, 19);
select is((select (m->>'villes')::int from a), 1, 'l''arène Feu compte pour la Station Service');
update rp set forum_id = 999 where sujet_id = 179001;
select is((select (m->>'villes')::int from a), 1, 'UN SUJET ARCHIVÉ NE FAIT PAS PERDRE LA VILLE');
insert into rp (joueur_id, sujet_id, forum_id, etat) values ('17900000-0000-0000-0000-000000000001', 179002, 12, 'prevu');
select is((select (m->>'villes')::int from a), 1, 'un RP prévu n''est pas une visite');
select is((select count(*)::int from lieux_du_joueur('17900000-0000-0000-0000-000000000001') where groupe = 'ville'), 8, 'huit villes');

-- ── les messages ─────────────────────────────────────────────────────
select ok(not (select m ? 'messages_forum' from a), 'jamais lus, les messages ne valent pas zéro');
select is(noter_les_messages('{"membres":[{"forumUserId":17901,"messages":120},{"forumUserId":1,"messages":"x"}]}'), 1, 'un compte noté, l''illisible ignoré');
select is((select (m->>'messages_forum')::int from a), 120, 'et la mesure le dit');

-- ── l'entraide ───────────────────────────────────────────────────────
select is(noter_les_bienvenues('{"joueurId":"17900000-0000-0000-0000-000000000001","sujets":[50,51,50]}'), 2, 'deux présentations accueillies');
select is(noter_les_bienvenues('{"joueurId":"17900000-0000-0000-0000-000000000001","sujets":[50]}'), 0, 'la même ne compte pas deux fois');
select is(noter_l_aide('{"messages":[
  {"id":10,"auteurId":-1,"pseudo":"Noor","demande":false,"assezLong":true},
  {"id":11,"auteurId":17901,"pseudo":"Ana du 179","demande":false,"assezLong":true},
  {"id":12,"auteurId":17901,"pseudo":"Ana du 179","demande":false,"assezLong":true},
  {"id":13,"auteurId":17902,"pseudo":"Basile 179","demande":true,"assezLong":true},
  {"id":14,"auteurId":17901,"pseudo":"Ana du 179","demande":false,"assezLong":false},
  {"id":15,"auteurId":17901,"pseudo":"Ana du 179","demande":false,"assezLong":true,"cite":["Noor"]}
]}'), 1, 'DIX RÉPONSES À LA MÊME PERSONNE COMPTENT UNE FOIS, une réponse trop courte zéro');
select is(noter_l_aide('{"messages":[{"id":16,"auteurId":17901,"pseudo":"Ana du 179","assezLong":true}]}'), 1, 'la dernière personne qui a demandé, même lue au passage d''avant');
select is(noter_l_aide('{"messages":[{"id":17,"auteurId":17902,"pseudo":"Basile 179","assezLong":true}]}'), 1, 'et on n''est pas aidé par soi-même : Basile a aidé Noor');
select is(noter_les_idees('{"messages":[{"auteurId":17901,"jour":"2026-12-27"},{"auteurId":17901,"jour":"2026-12-27"},{"auteurId":17903,"jour":"2026-12-27"}]}'), 1, 'une idée par jour, et le staff n''y compte pas');
insert into rp_demande (message_id, sujet_id, forum_user_id, quoi, type, rp_sujet_id, rejoint_le) values
  (179100, 311, 17901, 'libre', 'normal', 179200, now()), (179101, 311, 17901, 'libre', 'normal', 179201, null);
select is((select (m->>'entraide_libres')::int from a), 1, 'un RP libre compte quand quelqu''un le rejoint');
select is((select (m->>'entraide_familles')::int from a), 4, 'les quatre séries d''entraide sont ouvertes');

-- ── le balayage verse ────────────────────────────────────────────────
select ok((balayer_les_medailles('{"joueurId":"17900000-0000-0000-0000-000000000001"}')->'detail') @>
  '[{"medaille":"ame-de-rhode"},{"medaille":"premier-bonjour"},{"medaille":"moulin-a-paroles"},{"medaille":"drole-de-forme"}]',
  'les nouvelles médailles tombent');

-- ── les événements, et ce que le carnet lit ──────────────────────────
create temp table vu (quoi text primary key, valeur jsonb);
grant all on vu to authenticated;

/** Joue une requête sous le compte de quelqu'un, et garde la réponse ou
 *  le motif du refus. */
create function pg_temp.sous(quoi text, qui uuid, requete text) returns void as $f$
declare v jsonb;
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', qui)::text, true);
  set local role authenticated;
  begin
    execute requete into v;
  exception when others then v := to_jsonb(sqlerrm);
  end;
  reset role;
  insert into vu values (quoi, v);
end $f$ language plpgsql;

select pg_temp.sous(q, u::uuid, r) from (values
  ('j-note',  '17900000-0000-0000-0000-0000000000f1', $$select noter_une_participation('{"forumUserId":17901,"nom":"Fête","jour":"2026-10-31"}')$$),
  ('s-note',  '17900000-0000-0000-0000-0000000000f3', $$select noter_une_participation('{"forumUserId":17901,"nom":"Fête","jour":"2026-10-31"}')$$),
  ('s-jour',  '17900000-0000-0000-0000-0000000000f3', $$select noter_une_participation('{"forumUserId":17901,"nom":"Fête","jour":"hier matin"}')$$),
  ('j-lit',   '17900000-0000-0000-0000-0000000000f1', $$select mon_avancement()$$),
  ('j-autre', '17900000-0000-0000-0000-0000000000f1', $$select coalesce(mon_avancement('{"forumUserId":17902}'), '"rien"')$$),
  ('j-brut',  '17900000-0000-0000-0000-0000000000f1', $$select mesures_du_joueur('17900000-0000-0000-0000-000000000002')$$),
  ('s-ote',   '17900000-0000-0000-0000-0000000000f3', $$select noter_une_participation('{"forumUserId":17901,"nom":"Fête","jour":"2026-10-31","present":false}')$$)
) as t(q, u, r);

create function pg_temp.dit(q text) returns jsonb as $$ select valeur from vu where quoi = q $$ language sql;

select is(pg_temp.dit('j-note') #>> '{}', 'PAS_STAFF', 'UN JOUEUR NE SE NOTE PAS LUI-MÊME');
select is(pg_temp.dit('s-note')->0->>'present', 'true', 'le staff note une présence');
select is(pg_temp.dit('s-jour') #>> '{}', 'JOUR_ILLISIBLE', 'un jour illisible se refuse');
select is((pg_temp.dit('j-lit')->'mesures'->>'evenements')::int, 1, 'le carnet voit l''événement');
select is(pg_temp.dit('j-lit')->'evenements'->0->>'nom', 'Fête', 'avec son nom');
select ok(jsonb_array_length(pg_temp.dit('j-lit')->'obtenues') >= 4, 'et les médailles obtenues');
select is(pg_temp.dit('j-autre') #>> '{}', 'rien', 'LE CARNET D''UN AUTRE NE S''OUVRE PAS');
select ok(pg_temp.dit('j-brut') #>> '{}' like '%permission denied%', 'les mesures brutes restent fermées');
select is(pg_temp.dit('s-ote'), '[]'::jsonb, 'une présence notée par erreur se retire, et l''événement vide avec');

select * from finish();
rollback;
