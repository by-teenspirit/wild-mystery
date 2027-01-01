--  0216 : un Pokémon arrive avec l'expérience de son niveau.
begin;
select plan(8);

insert into joueur (id, forum_user_id, pseudo, groupe, courriel, lie_le)
values ('dddd0216-0000-0000-0000-000000000001', 9616, 'Meneuse', 'hardi', 'm@exemple.fr', now());

--  228 : Malosse, comme celui par qui c'est arrivé.
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position)
values ('dddd0216-0000-0000-0000-00000000000a', 'dddd0216-0000-0000-0000-000000000001', 228, 22, 'equipe', 1);
select is((select xp from pokemon where id = 'dddd0216-0000-0000-0000-00000000000a'), 25300,
  'AU NIVEAU 22, IL ARRIVE AVEC 25 300 POINTS, pas zéro');
select is(seuil(23::smallint) - 25300, 2300, 'il lui en reste 2 300 avant le 23');

update pokemon set xp = xp + 2299 where id = 'dddd0216-0000-0000-0000-00000000000a';
select is(monter_niveaux('dddd0216-0000-0000-0000-00000000000a'), 0::smallint, 'un point de moins : il ne monte pas');
update pokemon set xp = xp + 1 where id = 'dddd0216-0000-0000-0000-00000000000a';
select is(monter_niveaux('dddd0216-0000-0000-0000-00000000000a'), 1::smallint, 'le compte y est : il passe au 23');

insert into pokemon (id, joueur_id, espece_id, niveau, xp, emplacement, position, boite_no)
values ('dddd0216-0000-0000-0000-00000000000b', 'dddd0216-0000-0000-0000-000000000001', 191, 1, 0, 'boite', 1, 1),
       ('dddd0216-0000-0000-0000-00000000000c', 'dddd0216-0000-0000-0000-000000000001', 191, 5, 1900, 'boite', 2, 1);
select is((select xp from pokemon where id = 'dddd0216-0000-0000-0000-00000000000b'), 0,
  'un nouveau-né commence à zéro');
select is((select xp from pokemon where id = 'dddd0216-0000-0000-0000-00000000000c'), 1900,
  'un compte déjà plus haut que le seuil ne bouge pas');

--  LE RATTRAPAGE, rejoué sur un Pokémon d'avant : 212 points gagnés.
--  Le bloc est celui de la 0216, recopié : l'essai ne lit pas la migration.
update pokemon set niveau = 22, xp = 212 where id = 'dddd0216-0000-0000-0000-00000000000a';
do $$
declare
  v_id uuid;
begin
  for v_id in
    update pokemon set xp = seuil(niveau) + xp
     where niveau > 1 and xp < seuil(niveau)
    returning id
  loop
    perform monter_niveaux(v_id);
  end loop;
end $$;
select is((select xp from pokemon where id = 'dddd0216-0000-0000-0000-00000000000a'), 25512,
  'LE RATTRAPAGE GARDE CE QU''IL AVAIT GAGNÉ, par-dessus son niveau');
do $$
declare
  v_id uuid;
begin
  for v_id in
    update pokemon set xp = seuil(niveau) + xp
     where niveau > 1 and xp < seuil(niveau)
    returning id
  loop
    perform monter_niveaux(v_id);
  end loop;
end $$;
select is((select xp from pokemon where id = 'dddd0216-0000-0000-0000-00000000000a'), 25512,
  'et le rejouer ne donne rien de plus');

select * from finish();
rollback;
