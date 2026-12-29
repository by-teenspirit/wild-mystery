-- ════════════════════════════════════════════════════════════════════
--  garanties-gestes-et-evolutions.sql — les 0188, 0189 et 0190
--
--  Le staff accorde un badge, un palier, une médaille comptée et un
--  Pokémon ; la vie de Rhode les dit. Un joueur fait évoluer son Pokémon
--  depuis ses boîtes, et la base refuse ce que le fichier n'ouvre pas.
--  Une défaite coûte 5 %, 200 ₽ au plus. Le kit d'arrivée est de dix.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(45);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, pokedollars)
values ('18618618-0000-0000-0000-000000000001', 918601, 'Staffeuse', 'hardi',
        '18618618-aaaa-0000-0000-000000000001', 0),
       ('18618618-0000-0000-0000-000000000002', 918602, 'Joueuse', 'doux',
        '18618618-aaaa-0000-0000-000000000002', 1000),
       ('18618618-0000-0000-0000-000000000003', 918603, 'Autre', 'brave',
        '18618618-aaaa-0000-0000-000000000003', 10000);
insert into staff (forum_user_id, pseudo) values (918601, 'Staffeuse');
insert into medaille (slug, nom, categorie, exigence, recompense, mesure, seuil, rang)
values ('essai-comptee', 'Médaille d''essai', 'capture', 'compter', 'rien', 'essai_mesure', 1, 9999);

--  Trois Pokémon de la joueuse : un Bulbizarre (1) niveau 10, un
--  Pikachu (25) niveau 5, un Nosferalto (42) niveau 20 à quatre étoiles.
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position, etoiles) values
  ('18618618-bbbb-0000-0000-000000000001', '18618618-0000-0000-0000-000000000002', 1, 10, 'equipe', 1, 0),
  ('18618618-bbbb-0000-0000-000000000002', '18618618-0000-0000-0000-000000000002', 25, 5, 'equipe', 2, 0),
  ('18618618-bbbb-0000-0000-000000000003', '18618618-0000-0000-0000-000000000002', 42, 20, 'equipe', 3, 4);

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

create function pg_temp.dit(q text) returns text as $$
  select valeur #>> '{}' from vu where quoi = q $$ language sql;

-- ── les gestes du staff ─────────────────────────────────────────────
do $$
declare
  staffeuse text := '18618618-aaaa-0000-0000-000000000001';
  joueuse   text := '18618618-aaaa-0000-0000-000000000002';
begin
  set local role authenticated;
  perform pg_temp.essai('j-badge', joueuse, 'accorder_un_badge',
    '{"forumUserId":918602,"arene":"Arène Feu","motif":"triche"}');
  perform pg_temp.essai('j-palier', joueuse, 'accorder_un_palier',
    '{"forumUserId":918602,"palier":3,"motif":"triche"}');
  perform pg_temp.essai('j-pokemon', joueuse, 'donner_un_pokemon',
    '{"forumUserId":918602,"especeId":25,"motif":"triche"}');
  perform pg_temp.essai('badge', staffeuse, 'accorder_un_badge',
    '{"forumUserId":918602,"arene":"Arène Feu","motif":"combat joué à la main"}');
  perform pg_temp.essai('badge-2', staffeuse, 'accorder_un_badge',
    '{"forumUserId":918602,"arene":"Arène Feu","motif":"encore"}');
  perform pg_temp.essai('badge-faux', staffeuse, 'accorder_un_badge',
    '{"forumUserId":918602,"arene":"Arène Lave","motif":"x"}');
  perform pg_temp.essai('badge-sans-motif', staffeuse, 'accorder_un_badge',
    '{"forumUserId":918602,"arene":"Arène Eau","motif":"  "}');
  perform pg_temp.essai('badge-eau', staffeuse, 'accorder_un_badge',
    '{"forumUserId":918602,"arene":"Arène Eau","motif":"x"}');
  perform pg_temp.essai('badge-retire', staffeuse, 'retirer_un_badge',
    '{"forumUserId":918602,"arene":"Arène Eau","motif":"erreur"}');
  perform pg_temp.essai('palier', staffeuse, 'accorder_un_palier',
    '{"forumUserId":918602,"palier":2,"motif":"cas particulier"}');
  perform pg_temp.essai('palier-4', staffeuse, 'accorder_un_palier',
    '{"forumUserId":918602,"palier":4,"motif":"x"}');
  perform pg_temp.essai('med-auto', staffeuse, 'decerner_depuis_le_staff',
    '{"forumUserId":918602,"medaille":"essai-comptee"}');
  perform pg_temp.essai('med-force', staffeuse, 'decerner_depuis_le_staff',
    '{"forumUserId":918602,"medaille":"essai-comptee","forcer":true,"motif":"la relève l''a ratée"}');
  perform pg_temp.essai('a-decerner', staffeuse, 'medailles_a_decerner', '{"forumUserId":918602}');
  perform pg_temp.essai('pokemon', staffeuse, 'donner_un_pokemon',
    '{"forumUserId":918602,"especeId":25,"niveau":12,"sexe":"f","nature":"Timide","talentId":9,"ancienneEquipe":true,"motif":"ancienne équipe"}');
  perform pg_temp.essai('pokemon-nature', staffeuse, 'donner_un_pokemon',
    '{"forumUserId":918602,"especeId":25,"nature":"Grincheux","motif":"x"}');
  perform pg_temp.essai('pokemon-niveau', staffeuse, 'donner_un_pokemon',
    '{"forumUserId":918602,"especeId":25,"niveau":101,"motif":"x"}');
  perform pg_temp.essai('vie', staffeuse, 'vie_de_rhode', '{}');
end $$;
reset role;

select is(pg_temp.dit('j-badge'), 'PAS_STAFF', 'UNE JOUEUSE N''ACCORDE PAS DE BADGE');
select is(pg_temp.dit('j-palier'), 'PAS_STAFF', 'ni de palier');
select is(pg_temp.dit('j-pokemon'), 'PAS_STAFF', 'ni de Pokémon');
select ok(exists (select 1 from badge where joueur_id = '18618618-0000-0000-0000-000000000002'
                   and arene = 'Arène Feu'), 'LE STAFF ACCORDE LE BADGE de l''Arène Feu');
select is(pg_temp.dit('badge-2'), 'BADGE_DEJA_LA', 'deux fois le même badge : refusé');
select is(pg_temp.dit('badge-faux'), 'ARENE_INCONNUE', 'un douzième badge n''existe pas');
select is(pg_temp.dit('badge-sans-motif'), 'MOTIF_MANQUANT', 'sans motif, rien');
select ok(not exists (select 1 from badge where joueur_id = '18618618-0000-0000-0000-000000000002'
                       and arene = 'Arène Eau'), 'UN BADGE SE RETIRE');
select is((select palier from joueur where forum_user_id = 918602)::int, 2, 'LE STAFF POSE LE PALIER');
select is(pg_temp.dit('palier-4'), 'PALIER_ILLISIBLE', 'il n''y a que trois paliers');
select ok(pg_temp.dit('med-auto') like 'MEDAILLE_AUTOMATIQUE%',
          'UNE MÉDAILLE COMPTÉE RESTE À LA RELÈVE par défaut');
select ok(exists (select 1 from medaille_obtenue where joueur_id = '18618618-0000-0000-0000-000000000002'
                   and medaille = 'essai-comptee'), '… et le staff la force si besoin');
select ok((select valeur->'automatiques' from vu where quoi = 'a-decerner') is not null,
          'le panneau reçoit la liste des automatiques');
select is((select count(*)::int from geste_du_staff
            where joueur_id = '18618618-0000-0000-0000-000000000002'), 6,
          'CHAQUE GESTE EST AU REGISTRE : badge, badge, retrait, palier, médaille, Pokémon');
select is((select jsonb_build_array(k.niveau, k.sexe, k.nature, k.talent_id, k.origine, k.position)
             from pokemon k where k.id = (select (valeur->>'pokemonId')::uuid from vu where quoi = 'pokemon')),
          '[12, "f", "Timide", 9, "ancienne_equipe", 4]'::jsonb,
          'LE POKÉMON DONNÉ a son niveau, son sexe, sa nature, son talent, et la 4ᵉ place');
select ok((select (valeur->>'attaques')::int from vu where quoi = 'pokemon') > 0,
          'SES ATTAQUES SONT POSÉES TOUTES SEULES');
select is(pg_temp.dit('pokemon-nature'), 'NATURE_INCONNUE', 'une nature inventée est refusée');
select is(pg_temp.dit('pokemon-niveau'), 'NIVEAU_HORS_BORNES', 'un niveau 101 aussi');
select ok((select count(*) from jsonb_array_elements((select valeur->'lignes' from vu where quoi = 'vie')) l
            where l->>'pseudo' = 'Joueuse' and l->>'quoi' in ('badge', 'palier', 'medaille')) = 3,
          'LA VIE DE RHODE dit le badge, le palier et la médaille');

-- ── les évolutions ──────────────────────────────────────────────────
insert into sac (joueur_id, objet_id, quantite)
values ('18618618-0000-0000-0000-000000000002', 990082, 1);

do $$
declare
  joueuse text := '18618618-aaaa-0000-0000-000000000002';
  autre   text := '18618618-aaaa-0000-0000-000000000003';
begin
  set local role authenticated;
  perform pg_temp.essai('evo-tot', joueuse, 'faire_evoluer',
    '{"pokemonId":"18618618-bbbb-0000-0000-000000000001","versEspeceId":2}');
  perform pg_temp.essai('evo-autre', autre, 'faire_evoluer',
    '{"pokemonId":"18618618-bbbb-0000-0000-000000000002","versEspeceId":26}');
  perform pg_temp.essai('evo-faux', joueuse, 'faire_evoluer',
    '{"pokemonId":"18618618-bbbb-0000-0000-000000000002","versEspeceId":150}');
  perform pg_temp.essai('evo-pierre', joueuse, 'faire_evoluer',
    '{"pokemonId":"18618618-bbbb-0000-0000-000000000002","versEspeceId":26}');
  perform pg_temp.essai('liste', joueuse, 'evolutions_du_pokemon',
    '{"pokemonId":"18618618-bbbb-0000-0000-000000000001"}');
end $$;
reset role;

select is((select valeur->>'raison' from vu where quoi = 'evo-tot'), 'NIVEAU',
          'BULBIZARRE NIVEAU 10 N''ÉVOLUE PAS : il faut le 16');
select is(pg_temp.dit('evo-autre'), 'POKEMON_PAS_A_MOI', 'on ne fait pas évoluer le Pokémon d''un autre');
select is((select valeur->>'raison' from vu where quoi = 'evo-faux'), 'PAS_CE_CHEMIN',
          'Pikachu ne devient pas Mewtwo');
select is((select espece_id from pokemon where id = '18618618-bbbb-0000-0000-000000000002'), 26,
          'LA PIERRE FOUDRE FAIT UN RAICHU');
select ok(not exists (select 1 from sac where joueur_id = '18618618-0000-0000-0000-000000000002'
                       and objet_id = 990082), '… et la pierre est consommée');
select is((select valeur->'chemins'->0->>'manque' from vu where quoi = 'liste'), 'NIVEAU',
          'la liste dit ce qui manque');

update pokemon set niveau = 16 where id = '18618618-bbbb-0000-0000-000000000001';
update pokemon set etoiles = 5 where id = '18618618-bbbb-0000-0000-000000000003';

do $$
declare joueuse text := '18618618-aaaa-0000-0000-000000000002';
begin
  set local role authenticated;
  perform pg_temp.essai('evo-niveau', joueuse, 'faire_evoluer',
    '{"pokemonId":"18618618-bbbb-0000-0000-000000000001","versEspeceId":2}');
  perform pg_temp.essai('bonheur-tot', joueuse, 'faire_evoluer',
    '{"pokemonId":"18618618-bbbb-0000-0000-000000000003","versEspeceId":169}');
  perform pg_temp.essai('pretes', joueuse, 'mes_evolutions_pretes', '{"forumUserId":918602}');
end $$;
reset role;

select is((select espece_id from pokemon where id = '18618618-bbbb-0000-0000-000000000001'), 2,
          'AU NIVEAU 16, IL ÉVOLUE');
select is((select bonheur_au_niveau from pokemon where id = '18618618-bbbb-0000-0000-000000000003')::int, 20,
          'LA CINQUIÈME ÉTOILE RETIENT LE NIVEAU');
select is((select valeur->>'raison' from vu where quoi = 'bonheur-tot'), 'NIVEAU_DE_PLUS',
          'CINQ ÉTOILES NE SUFFISENT PAS : il faut un niveau de plus');
select ok(not exists (select 1 from jsonb_array_elements((select valeur from vu where quoi = 'pretes')) x
                       where x->>'pokemonId' = '18618618-bbbb-0000-0000-000000000003'),
          'le Dashboard ne l''annonce pas encore');

update pokemon set niveau = 21 where id = '18618618-bbbb-0000-0000-000000000003';
do $$
declare joueuse text := '18618618-aaaa-0000-0000-000000000002';
begin
  set local role authenticated;
  perform pg_temp.essai('pretes-2', joueuse, 'mes_evolutions_pretes', '{"forumUserId":918602}');
  perform pg_temp.essai('bonheur', joueuse, 'faire_evoluer',
    '{"pokemonId":"18618618-bbbb-0000-0000-000000000003","versEspeceId":169}');
end $$;
reset role;

select ok(exists (select 1 from jsonb_array_elements((select valeur from vu where quoi = 'pretes-2')) x
                   where x->>'pokemonId' = '18618618-bbbb-0000-0000-000000000003'),
          'UN NIVEAU PLUS TARD, le Dashboard l''annonce');
select is((select espece_id from pokemon where id = '18618618-bbbb-0000-0000-000000000003'), 169,
          '… et Nosferalto devient Nostenfer');
select ok(exists (select 1 from evolution_faite where pokemon_id = '18618618-bbbb-0000-0000-000000000003'
                   and message_id is null), 'L''ÉVOLUTION DU CARNET EST AU REGISTRE, sans message');

-- ── le vrai échange ─────────────────────────────────────────────────
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, boite_no, position) values
  ('18618618-bbbb-0000-0000-000000000004', '18618618-0000-0000-0000-000000000002', 67, 30, 'boite', 1, 1),
  ('18618618-bbbb-0000-0000-000000000005', '18618618-0000-0000-0000-000000000002', 95, 30, 'boite', 1, 2),
  ('18618618-bbbb-0000-0000-000000000006', '18618618-0000-0000-0000-000000000002', 95, 30, 'boite', 1, 3);
--  0197 : L'OBJET EST TENU, plus pris dans le sac. Le premier Onix
--  tient la Peau Métal (donnée par `tenir_un_objet`, comme dans Mes
--  boîtes) ; le second a une Peau Métal DANS LE SAC de son dresseur, et
--  ne la tient pas.
insert into sac (joueur_id, objet_id, quantite)
values ('18618618-0000-0000-0000-000000000002', 990100, 2);
update pokemon set objet_tenu = 990100 where id = '18618618-bbbb-0000-0000-000000000005';
update sac set quantite = 1 where joueur_id = '18618618-0000-0000-0000-000000000002' and objet_id = 990100;
update pokemon set joueur_id = '18618618-0000-0000-0000-000000000003', position = 11
 where id = '18618618-bbbb-0000-0000-000000000004';
update pokemon set joueur_id = '18618618-0000-0000-0000-000000000003', position = 12
 where id = '18618618-bbbb-0000-0000-000000000005';
update pokemon set joueur_id = '18618618-0000-0000-0000-000000000003', position = 13
 where id = '18618618-bbbb-0000-0000-000000000006';

select is((select espece_id from pokemon where id = '18618618-bbbb-0000-0000-000000000004'), 68,
          'MACHOPEUR ÉCHANGÉ DEVIENT MACKOGNEUR');
select is((select espece_id from pokemon where id = '18618618-bbbb-0000-0000-000000000005'), 208,
          'ONIX ÉCHANGÉ EN TENANT LA PEAU MÉTAL devient Steelix');
select is((select objet_tenu from pokemon where id = '18618618-bbbb-0000-0000-000000000005'), null,
          '… et la Peau Métal est consommée');
select is((select espece_id from pokemon where id = '18618618-bbbb-0000-0000-000000000006'), 95,
          'UN ONIX QUI NE LA TIENT PAS arrive tel quel, même si elle est dans le sac');
select is((select quantite from sac where joueur_id = '18618618-0000-0000-0000-000000000002' and objet_id = 990100), 1,
          '… et le sac de l''ancien dresseur n''a rien perdu');
select ok(exists (select 1 from pokedex where joueur_id = '18618618-0000-0000-0000-000000000003'
                   and espece_id = 208), 'le Pokédex du nouveau dresseur enregistre Steelix');

-- ── la défaite ──────────────────────────────────────────────────────
insert into combat (id, sujet_id, message_id, joueur_id, espece_id, niveau_sauvage, pv_sauvage, pv_sauvage_max,
                    pv_pokemon, pv_pokemon_max, tour)
values ('18618618-cccc-0000-0000-000000000001', 918690, 918691, '18618618-0000-0000-0000-000000000002',
        1, 5, 10, 20, 5, 20, 1),
       ('18618618-cccc-0000-0000-000000000002', 918692, 918693, '18618618-0000-0000-0000-000000000003',
        1, 5, 10, 20, 5, 20, 1);
update combat set etat = 'defaite', clos_le = now() where id in
  ('18618618-cccc-0000-0000-000000000001', '18618618-cccc-0000-0000-000000000002');

select is((select pokedollars from joueur where forum_user_id = 918602), 950,
          'UNE DÉFAITE COÛTE 5 % : 1000 → 950');
select is((select pokedollars from joueur where forum_user_id = 918603), 9800,
          'ET 200 ₽ AU PLUS : 10000 → 9800');
update combat set etat = 'defaite' where id = '18618618-cccc-0000-0000-000000000001';
select is((select count(*)::int from defaite_payee where combat_id = '18618618-cccc-0000-0000-000000000001'), 1,
          'une défaite ne se paie qu''une fois');

-- ── le kit ──────────────────────────────────────────────────────────
select ok((select prosrc from pg_proc where proname = 'valider_le_personnage') like '%(v_id, 990001, 10), (v_id, 990020, 10)%',
          'LE KIT D''ARRIVÉE EST DE DIX POKÉ BALLS ET DIX POTIONS');

-- ── CHAQUE FORME DANS SA LIGNÉE (0193) ──────────────────────────────
select is((select array_agg(distinct vers_espece) from evolution_possible where de_espece = 58),
          array[59], 'un Caninos ordinaire ne devient plus un Arcanin de Hisui');
select is((select array_agg(distinct vers_espece) from evolution_possible where de_espece = 10229),
          array[10230], 'un Caninos de Hisui évolue');
select is((select array_agg(distinct vers_espece order by vers_espece) from evolution_possible where de_espece = 156),
          array[157], 'Feurisson ne donne pas une forme de Hisui');

select * from finish();
rollback;
