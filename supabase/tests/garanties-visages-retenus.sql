-- ════════════════════════════════════════════════════════════════════
--  garanties-visages-retenus.sql — la 0139
--
--  « Si la personne change de faceclaim en cours de route ? » « Si la
--  fiche est supprimée, tu retires le faceclaim. » « 7 jours, il se
--  libère. » — 23 décembre 2026.
--
--  UN PASSAGE DE RELÈVE PAR ÉTAPE, dans l'ordre où ça arrive sur le
--  forum : on poste, on change d'avis, on se fait doubler, on supprime.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(30);

create function pg_temp.passage(en_cours jsonb, validees text default '[]', illisibles text default '[]')
returns jsonb as $$
  select suivre_les_presentations(jsonb_build_object(
    'enCours', en_cours, 'validees', validees::jsonb, 'illisibles', illisibles::jsonb));
$$ language sql;

create function pg_temp.fiche(sujet int, compte int, nom text, visage text, numero int default null)
returns jsonb as $$
  select jsonb_build_object('sujetId', sujet, 'forumUserId', compte, 'personnage', nom,
    'faceclaim', visage, 'ville', case when numero is null then '' else 'Port-Amarée' end,
    'typeDeLogement', case when numero is null then '' else 'Maison' end,
    'numeroDeLogement', numero);
$$ language sql;

create function pg_temp.retenus() returns text as $$
  select coalesce(string_agg(e->>'faceclaim' || ' / ' || (e->>'personnage'), ', '
           order by e->>'faceclaim'), '')
    from jsonb_array_elements(visages_retenus()) e;
$$ language sql;

select is(cle_de_visage('  Timothée   CHALAMET '), cle_de_visage('timothee chalamet'),
  'LES ACCENTS, LES CAPITALES ET LES ESPACES NE FONT PAS UN AUTRE VISAGE');
select is(cle_de_visage('Lupita Nyong''o'), cle_de_visage('Lupita Nyong’o'),
  'NI LA FORME DE L''APOSTROPHE');
select is(cle_de_visage(null), '', 'UN CHAMP VIDE N''EST LE VISAGE DE PERSONNE');

-- ── on poste ───────────────────────────────────────────────────────
select is(
  pg_temp.passage(jsonb_build_array(
    pg_temp.fiche(9139001, 913901, 'Lou Ferreri', 'Ruaridh Mollica', 7),
    pg_temp.fiche(9139002, 913902, 'Ilan Morel', 'ruaridh mollicà'))),
  '{"retenus": ["Ruaridh Mollica"], "liberes": [], "refuses": ["ruaridh mollicà"]}'::jsonb,
  'LA PREMIÈRE PRÉSENTATION POSTÉE GARDE LE VISAGE, la seconde est refusée');
select is(pg_temp.retenus(), 'Ruaridh Mollica / Lou Ferreri', 'et la page n''en montre qu''une');
select ok(
  (select (e->>'jusquAu')::timestamptz = now() + interval '7 days'
     from jsonb_array_elements(visages_retenus()) e),
  'IL EST RETENU SEPT JOURS, et la page connaît la date');
select is(
  (select string_agg(k, ',' order by k)
     from jsonb_array_elements(visages_retenus()) e, jsonb_object_keys(e) k),
  'faceclaim,jusquAu,personnage',
  'LA PAGE PUBLIQUE NE REND NI LE COMPTE, NI L''ADRESSE, NI LE VISAGE REFUSÉ');

-- ── rien ne change : rien ne bouge ─────────────────────────────────
update presentation_suivie set retenu_le = now() - interval '3 days' where sujet_id = 9139001;
select is(
  pg_temp.passage(jsonb_build_array(
    pg_temp.fiche(9139001, 913901, 'Lou Ferreri', 'Ruaridh Mollica', 7),
    pg_temp.fiche(9139002, 913902, 'Ilan Morel', 'ruaridh mollicà'))),
  '{"retenus": [], "liberes": [], "refuses": []}'::jsonb,
  'UN PASSAGE SANS CHANGEMENT NE DIT RIEN, pas même le refus déjà dit');
select is(
  (select retenu_le from presentation_suivie where sujet_id = 9139001),
  now() - interval '3 days',
  'ET LE DÉLAI NE REPART PAS à chaque relecture : il ne finirait jamais');

-- ── on change pour un visage pris ──────────────────────────────────
insert into joueur (forum_user_id, pseudo, groupe, faceclaim)
values (913909, 'Jeanne Essai', 'doux', 'Boyd Holbrook Essai');
select is(
  pg_temp.passage(jsonb_build_array(
    pg_temp.fiche(9139001, 913901, 'Lou Ferreri', 'boyd holbrook essai', 7),
    pg_temp.fiche(9139002, 913902, 'Ilan Morel', 'Casey Deidrick')))->'refuses',
  '["boyd holbrook essai"]'::jsonb,
  'LE VISAGE D''UN PERSONNAGE VALIDÉ EST PRIS');
select is(pg_temp.retenus(), 'Casey Deidrick / Ilan Morel, Ruaridh Mollica / Lou Ferreri',
  'ET L''ANCIEN RESTE RETENU : on ne perd pas les deux');

-- ── on change pour un visage libre ─────────────────────────────────
select is(
  pg_temp.passage(jsonb_build_array(
    pg_temp.fiche(9139001, 913901, 'Lou Ferreri', 'Barry Keoghan', 7),
    pg_temp.fiche(9139002, 913902, 'Ilan Morel', 'Casey Deidrick'))),
  '{"retenus": ["Barry Keoghan"], "liberes": ["Ruaridh Mollica"], "refuses": []}'::jsonb,
  'CHANGER RETIENT LE NOUVEAU ET LIBÈRE L''ANCIEN');
select is(
  (select retenu_le from presentation_suivie where sujet_id = 9139001), now(),
  'le délai repart avec le nouveau visage');

-- ── une page qui ne se lit pas n'est pas une page supprimée ────────
select is(
  pg_temp.passage(jsonb_build_array(
    pg_temp.fiche(9139002, 913902, 'Ilan Morel', 'Casey Deidrick')), '[]', '[9139001]')->'liberes',
  '[]'::jsonb, 'UN SUJET ILLISIBLE NE LIBÈRE RIEN');

-- ── sept jours ─────────────────────────────────────────────────────
update presentation_suivie set retenu_le = now() - interval '7 days' where sujet_id = 9139001;
select is(pg_temp.retenus(), 'Casey Deidrick / Ilan Morel', 'AU BOUT DE SEPT JOURS, IL SE LIBÈRE');
select is(
  pg_temp.passage(jsonb_build_array(
    pg_temp.fiche(9139001, 913901, 'Lou Ferreri', 'Barry Keoghan', 7),
    pg_temp.fiche(9139002, 913902, 'Ilan Morel', 'Barry Keoghan')))->'retenus',
  '["Barry Keoghan"]'::jsonb, 'et quelqu''un d''autre peut le prendre');
select is(pg_temp.retenus(), 'Barry Keoghan / Ilan Morel',
  'sans que la fiche périmée le reprenne en étant relue');

-- ── on vide le champ, on supprime ──────────────────────────────────
select is(
  pg_temp.passage(jsonb_build_array(
    pg_temp.fiche(9139001, 913901, 'Lou Ferreri', 'Ruaridh Mollica', 7),
    pg_temp.fiche(9139002, 913902, 'Ilan Morel', '')))->'liberes' ? 'Barry Keoghan',
  true, 'UN CHAMP VIDÉ LIBÈRE LE VISAGE');
select is(
  pg_temp.passage(jsonb_build_array(
    pg_temp.fiche(9139001, 913901, 'Lou Ferreri', 'Ruaridh Mollica', 7)))->'liberes',
  '[]'::jsonb, 'une fiche sans visage part sans bruit');
select is((select count(*)::int from presentation_suivie where sujet_id = 9139002), 0,
  'UNE PRÉSENTATION SUPPRIMÉE DISPARAÎT');

-- ── validée ────────────────────────────────────────────────────────
update presentation_suivie set retenu_le = now() - interval '30 days' where sujet_id = 9139001;
select pg_temp.passage('[]', '[9139001]');
select is(
  (select e->>'jusquAu' from jsonb_array_elements(visages_retenus()) e
    where e->>'personnage' = 'Lou Ferreri'), null,
  'DÉPLACÉE DANS LES VALIDÉES, ELLE N''A PLUS DE DATE DE FIN');

select valider_le_personnage('{"forumUserId": 913901, "pseudo": "Lou Ferreri", "groupe": "doux"}');
select pg_temp.passage('[]', '[9139001]');
select is(
  (select jsonb_build_object('f', e->'faceclaim', 'v', e->'lieuDeVie', 't', e->'typeDeLogement',
                             'n', e->'numeroDeLogement')
     from jsonb_array_elements(repertoire()) e where e->>'nom' = 'Lou Ferreri'),
  '{"f": "Ruaridh Mollica", "v": "Port-Amarée", "t": "Maison", "n": 7}'::jsonb,
  'LE VISAGE ET L''ADRESSE DE LA FICHE PASSENT AU PERSONNAGE VALIDÉ');
select is(pg_temp.retenus(), '', 'ET LE VISAGE N''EST PLUS « EN COURS » : il est joué');

select valider_le_personnage('{"forumUserId": 913901, "typeDeLogement": "Ferme", "numeroDeLogement": 3}');
select pg_temp.passage('[]', '[9139001]');
select is(
  (select type_de_logement || ' ' || numero_de_logement || ', ' || lieu_de_vie
     from joueur where forum_user_id = 913901), 'Ferme 3, Port-Amarée',
  'CE QUE LE STAFF A CORRIGÉ N''EST PAS REPRIS PAR LA FICHE');
select throws_ok(
  $$ select valider_le_personnage('{"forumUserId": 913901, "numeroDeLogement": 0}') $$,
  'NUMERO_HORS_BORNES', 'un numéro zéro se refuse en le disant');

select throws_ok($$ select suivre_les_presentations('{}') $$, 'LISTE_ABSENTE',
  'UN APPEL SANS LISTE EST REFUSÉ : il effacerait tout');


--  ── 0171 : LES VALIDÉES ONT LEUR AUTEUR ────────────────────────────
--  « Je ne trouve pas ta présentation » (26 décembre, sur Jake).
delete from presentation_suivie;
select suivre_les_presentations(jsonb_build_object(
  'enCours', '[]'::jsonb, 'validees', '[9001, 9002]'::jsonb, 'illisibles', '[]'::jsonb,
  'auteursDesValidees', '[{"sujetId": 9001, "forumUserId": 4}, {"sujetId": 9099, "forumUserId": 8}]'::jsonb));
select is((select forum_user_id from presentation_suivie where sujet_id = 9001), 4,
  'UNE VALIDÉE INCONNUE REÇOIT SA LIGNE, avec son auteur');
select ok((select validee from presentation_suivie where sujet_id = 9001),
  'et elle est marquée validée');
select ok(not exists (select 1 from presentation_suivie where sujet_id in (9002, 9099)),
  'ni une validée sans auteur, ni un auteur hors des validées n''inventent de ligne');
select suivre_les_presentations(jsonb_build_object(
  'enCours', '[]'::jsonb, 'validees', '[9001]'::jsonb, 'illisibles', '[]'::jsonb));
select is((select count(*)::int from presentation_suivie where sujet_id = 9001), 1,
  'UNE RELÈVE D''AVANT LA 0171 (sans auteurs) ne casse rien');

select * from finish();
rollback;
