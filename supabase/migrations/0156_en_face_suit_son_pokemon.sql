-- ════════════════════════════════════════════════════════════════════
--  0156 — en face, c'est le Pokémon qui est sur le terrain
--
--  « je peux pas tester les combats entre dresseurs, est-ce que tu peux
--  vérifier ? » — 24 décembre 2026.
--
--  ── CE QUE L'ESSAI A TROUVÉ ─────────────────────────────────────────
--
--  Dans un duel, la ligne `combat` décrit le camp de celui qui a
--  ACCEPTÉ par deux sortes de colonnes :
--
--    · `adverse_pokemon_id`, `pv_sauvage`, `pv_sauvage_max` ;
--    · `espece_id`, `niveau_sauvage`, `sexe_sauvage`, `talent_sauvage`,
--      `chromatique` — celles d'un sauvage, que la 0060 a gardées.
--
--  Quand ce joueur-là CHANGE DE POKÉMON, `jouer_un_tour` (0061) pose le
--  nouvel identifiant et ses PV, mais rien dans la seconde liste. Erin
--  envoie Roucool : la base dit « Carapuce niveau 11 », avec les PV et
--  les capacités de Roucool. Jake tape alors sur les types et la défense
--  d'un Pokémon qui n'est plus là, et le Maître du Jeu le nomme.
--
--  ── LA RÈGLE, À UN SEUL ENDROIT ─────────────────────────────────────
--
--  Dans un duel, l'espèce, le niveau, le sexe, le talent et l'éclat
--  d'en face sont CEUX DE `adverse_pokemon_id`. Un déclencheur la tient,
--  à l'ouverture comme à chaque changement : aucune fonction ne peut
--  plus poser l'un sans l'autre, et l'acceptation (0098) gagne au
--  passage ce qu'elle ne posait pas — le sexe, le talent et l'éclat du
--  premier Pokémon d'en face.
--
--  Un combat sauvage n'a pas d'`adverse_pokemon_id` : le déclencheur
--  ne le touche pas.
-- ════════════════════════════════════════════════════════════════════

create or replace function combat_en_face_suit_son_pokemon()
  returns trigger as $$
begin
  if new.genre = 'duel' and new.adverse_pokemon_id is not null then
    --  UN POKÉMON SANS SEXE NI ÉCLAT CONNUS (un starter d'avant la 0086)
    --  garde les valeurs de départ de la table : la colonne les refuse
    --  nulles.
    select pk.espece_id, pk.niveau, coalesce(pk.sexe, 'inconnu'),
           pk.talent_id, coalesce(pk.chromatique, false)
      into new.espece_id, new.niveau_sauvage, new.sexe_sauvage,
           new.talent_sauvage, new.chromatique
      from pokemon pk
     where pk.id = new.adverse_pokemon_id;
  end if;
  return new;
end $$ language plpgsql set search_path = public, extensions;

revoke all on function combat_en_face_suit_son_pokemon() from public, anon, authenticated;

--  REJOUABLE : la migration peut repasser sur une base qui l'a déjà.
drop trigger if exists combat_en_face_suit_son_pokemon on combat;
create trigger combat_en_face_suit_son_pokemon
  before insert or update of adverse_pokemon_id on combat
  for each row execute function combat_en_face_suit_son_pokemon();

--  LES DUELS DÉJÀ OUVERTS se remettent d'aplomb tout de suite : un
--  changement fait avant cette migration resterait sinon faux jusqu'au
--  prochain.
update combat set adverse_pokemon_id = adverse_pokemon_id
 where genre = 'duel' and etat = 'ouvert' and adverse_pokemon_id is not null;
