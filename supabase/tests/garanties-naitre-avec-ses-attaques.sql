--  0151 : personne n'arrive sans attaque.
begin;
select plan(6);

insert into joueur (id, forum_user_id, pseudo, groupe, courriel, lie_le)
values ('dddd0151-0000-0000-0000-000000000001', 9511, 'Couveuse', 'hardi', 'c@exemple.fr', now());
insert into oeuf (id, joueur_id, origine)
values ('dddd0151-0000-0000-0000-00000000000e', 'dddd0151-0000-0000-0000-000000000001', 'mystere');

select is(
  faire_eclore(jsonb_build_object(
    'oeufId', 'dddd0151-0000-0000-0000-00000000000e',
    'joueurId', 'dddd0151-0000-0000-0000-000000000001',
    'messageId', 915101, 'sujetId', 1028, 'especeId', 191,
    'sexe', 'f', 'nature', 'hardi')) ->> 'eclos',
  'true', 'l''œuf éclot');
select is(
  (select array_agg(c.capacite_id order by c.position) from pokemon_capacite c
     join pokemon k on k.id = c.pokemon_id
    where k.joueur_id = 'dddd0151-0000-0000-0000-000000000001'),
  capacites_de_depart(191, 1::smallint),
  'UN POKÉMON ÉCLOS NAÎT AVEC SES ATTAQUES DE DÉPART');
select cmp_ok(array_length(capacites_de_depart(191, 1::smallint), 1), '>=', 1,
  'et il y en a au moins une');

--  0152 : le Maître du Jeu sait qui il annonce.
select is(
  (select (charge->>'pokemon') || ' ' || (charge->>'niveau') from pension_annonce
    where message_id = 915101),
  (select nom_fr || ' 1' from espece where id = 191),
  'L''ANNONCE PORTE LE NOM ET LE NIVEAU DU NOUVEAU-NÉ');

--  LES DEUX AUTRES PORTES : leur corps pose les attaques.
select ok(prosrc like '%poser_les_capacites%', 'LA CAPTURE AUSSI')
  from pg_proc where proname = 'appliquer_cloture';
select is(
  (select string_agg(proname, ', ') from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and prosrc ~* 'insert into pokemon\s*\('
      and prosrc !~ 'poser_les_capacites'),
  null, 'AUCUNE FONCTION NE CRÉE UN POKÉMON SANS LUI POSER SES ATTAQUES');

select * from finish();
rollback;
