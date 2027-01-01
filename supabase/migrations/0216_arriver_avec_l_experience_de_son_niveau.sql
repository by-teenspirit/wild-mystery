-- ════════════════════════════════════════════════════════════════════
--  0216 · Un Pokémon arrive avec l'expérience de son niveau
--
--  « Son malosse a gagné 212 xp. Il est lvl 22. Ça m'annonce qu'il doit
--  encore faire plus ou moins 28000 points d'xp pour gagner le lvl 23 » —
--  1er janvier 2027.
--
--  LE COMPTE EST CUMULÉ : être au niveau 22, c'est avoir 25 300 points, et
--  il en faut 2 300 de plus pour le 23. Mais le premier Pokémon, la
--  capture, le refuge, l'échange miracle et le don du staff écrivaient
--  `xp = 0` quel que soit le niveau : il fallait refaire tout le chemin.
--  Seuls le fossile et la pension comptaient juste.
--
--  UN DÉCLENCHEUR, PAS CINQ FONCTIONS : la prochaine façon d'obtenir un
--  Pokémon en profite sans qu'on y pense. Il ne fait que relever un compte
--  trop bas, et seulement à l'arrivée.
-- ════════════════════════════════════════════════════════════════════

create or replace function l_experience_de_son_niveau() returns trigger as $$
begin
  --  AU NIVEAU 1, RIEN N'EST EXIGÉ : un nouveau-né commence à zéro, comme
  --  dans `src/domaine/experience.ts`.
  if new.niveau > 1 then
    new.xp := greatest(new.xp, seuil(new.niveau));
  end if;
  return new;
end $$ language plpgsql set search_path = public, pg_temp;

drop trigger if exists pokemon_arrive_avec_son_experience on pokemon;
create trigger pokemon_arrive_avec_son_experience
  before insert on pokemon
  for each row execute function l_experience_de_son_niveau();

--  ── LE RATTRAPAGE ─────────────────────────────────────────────────
--
--  Un compte sous le seuil de son niveau ne peut venir que de là. CE QUI A
--  ÉTÉ GAGNÉ DEPUIS SE GARDE, par-dessus le seuil, et fait monter de
--  niveau si ça suffit. Rejouable : une fois relevé, il n'est plus sous
--  son seuil.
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
