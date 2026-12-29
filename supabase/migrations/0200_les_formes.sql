-- ════════════════════════════════════════════════════════════════════
--  0200 · Les formes
--
--  « Ajoute toutes les formes […] et ajoute-les au pokédex : pour chaque
--  pokémon, y'a le pokedex classique et le pokedex où on a toutes les
--  formes […] si on a un Caninos mâle mais pas femelle, ne pas afficher
--  le Caninos femelle comme obtenu » — Callista, 29 décembre 2026.
--
--  ── DEUX SORTES DE FORMES ───────────────────────────────────────────
--
--  · UNE ESPÈCE À PART (Motisma Chaleur, Météno Noyau Rouge) a son
--    identifiant d'espèce, comme les formes régionales depuis le 5
--    octobre. Rien à faire ici : `pokemon.espece_id` la porte, et le
--    seed des espèces la pose (`bash outils/semer.sh`).
--  · UNE APPARENCE (Zarbi B, Vivaldaim Été, Charmilly…) garde l'espèce
--    et ses chiffres. Elle se tire à l'arrivée du Pokémon et se garde
--    dans `pokemon.forme`. `forme_possible` dit lesquelles existent ;
--    `outils/formes.py` en écrit les lignes.
--
--  ── LE POKÉDEX DES FORMES ───────────────────────────────────────────
--
--  `pokedex_forme` retient chaque (espèce, apparence, sexe) qu'un
--  personnage a EU, une fois pour toutes : relâcher ou échanger ne
--  l'efface pas, comme `pokedex.attrape_le`. Il se remplit tout seul,
--  par un déclencheur sur `pokemon`, quel que soit le chemin d'arrivée —
--  capture, œuf, échange, évolution, don du staff.
--
--  CE QU'ON NE PEUT PAS RETROUVER : le sexe des Pokémon partis avant
--  aujourd'hui. Le remplissage part de ce qui est encore dans les boîtes,
--  le seul endroit où le sexe est gardé.
--
--  ── ET LA NOTE DES ÉVOLUTIONS ───────────────────────────────────────
--
--  La forme et la nature ouvrent un chemin (Cheniti Cape Sable → Cheniselle
--  Cape Sable ; Toxizap Grave → Salarsen Forme Grave), un niveau peut
--  demander un objet tenu (Scalproie et l'Emblème du Général), et
--  Compagnol et Insolourdo ont une chance sur cent de donner leur forme
--  rare.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · l'apparence d'un Pokémon ────────────────────────────────────
alter table pokemon add column if not exists forme text;
comment on column pokemon.forme is
  'L''apparence (Zarbi B, Vivaldaim Été…), tirée à l''arrivée — null = la forme habituelle (0200).';

-- ── 2 · les apparences possibles ────────────────────────────────────
create table if not exists forme_possible (
  espece_id integer not null,
  forme     text    not null,
  nom       text    not null,
  poids     integer not null default 10 check (poids > 0),
  saison    text    check (saison is null or saison in ('spring', 'summer', 'autumn', 'winter')),
  primary key (espece_id, forme)
);
alter table forme_possible enable row level security;
drop policy if exists "tout le monde lit les formes" on forme_possible;
create policy "tout le monde lit les formes" on forme_possible for select using (true);
grant select on forme_possible to anon, authenticated;

--  ▼▼▼ LIGNES ÉCRITES PAR outils/formes.py ▼▼▼
insert into forme_possible (espece_id, forme, nom, poids, saison)
values
  (172, '', 'Normale', 99, null),
  (172, 'spiky-eared', 'Troizépi', 1, null),
  (201, 'a', 'A', 10, null),
  (201, 'b', 'B', 10, null),
  (201, 'c', 'C', 10, null),
  (201, 'd', 'D', 10, null),
  (201, 'e', 'E', 10, null),
  (201, 'f', 'F', 10, null),
  (201, 'g', 'G', 10, null),
  (201, 'h', 'H', 10, null),
  (201, 'i', 'I', 10, null),
  (201, 'j', 'J', 10, null),
  (201, 'k', 'K', 10, null),
  (201, 'l', 'L', 10, null),
  (201, 'm', 'M', 10, null),
  (201, 'n', 'N', 10, null),
  (201, 'o', 'O', 10, null),
  (201, 'p', 'P', 10, null),
  (201, 'q', 'Q', 10, null),
  (201, 'r', 'R', 10, null),
  (201, 's', 'S', 10, null),
  (201, 't', 'T', 10, null),
  (201, 'u', 'U', 10, null),
  (201, 'v', 'V', 10, null),
  (201, 'w', 'W', 10, null),
  (201, 'x', 'X', 10, null),
  (201, 'y', 'Y', 10, null),
  (201, 'z', 'Z', 10, null),
  (201, 'exclamation', '!', 10, null),
  (201, 'question', '?', 10, null),
  (412, 'plant', 'Cape Plante', 10, null),
  (412, 'sandy', 'Cape Sable', 10, null),
  (412, 'trash', 'Cape Déchet', 10, null),
  (414, 'plant', 'Cape Plante', 10, null),
  (414, 'sandy', 'Cape Sable', 10, null),
  (414, 'trash', 'Cape Déchet', 10, null),
  (422, 'west', 'Mer Occident', 10, null),
  (422, 'east', 'Mer Orient', 10, null),
  (423, 'west', 'Mer Occident', 10, null),
  (423, 'east', 'Mer Orient', 10, null),
  (585, 'spring', 'Forme Printemps', 10, 'spring'),
  (585, 'summer', 'Forme Été', 10, 'summer'),
  (585, 'autumn', 'Forme Automne', 10, 'autumn'),
  (585, 'winter', 'Forme Hiver', 10, 'winter'),
  (586, 'spring', 'Forme Printemps', 10, 'spring'),
  (586, 'summer', 'Forme Été', 10, 'summer'),
  (586, 'autumn', 'Forme Automne', 10, 'autumn'),
  (586, 'winter', 'Forme Hiver', 10, 'winter'),
  (664, 'icy-snow', 'Motif Blizzard', 10, null),
  (664, 'polar', 'Motif Banquise', 10, null),
  (664, 'tundra', 'Motif Glace', 10, null),
  (664, 'continental', 'Motif Continent', 10, null),
  (664, 'garden', 'Motif Verdure', 10, null),
  (664, 'elegant', 'Motif Monarchie', 10, null),
  (664, 'meadow', 'Motif Floraison', 10, null),
  (664, 'modern', 'Motif Métropole', 10, null),
  (664, 'marine', 'Motif Rivage', 10, null),
  (664, 'archipelago', 'Motif Archipel', 10, null),
  (664, 'high-plains', 'Motif Sécheresse', 10, null),
  (664, 'sandstorm', 'Motif Sable', 10, null),
  (664, 'river', 'Motif Delta', 10, null),
  (664, 'monsoon', 'Motif Cyclone', 10, null),
  (664, 'savanna', 'Motif Mangrove', 10, null),
  (664, 'sun', 'Motif Zénith', 10, null),
  (664, 'ocean', 'Motif Soleil Levant', 10, null),
  (664, 'jungle', 'Motif Jungle', 10, null),
  (664, 'fancy', 'Motif Fantaisie', 1, null),
  (664, 'poke-ball', 'Motif Poké Ball', 1, null),
  (665, 'icy-snow', 'Motif Blizzard', 10, null),
  (665, 'polar', 'Motif Banquise', 10, null),
  (665, 'tundra', 'Motif Glace', 10, null),
  (665, 'continental', 'Motif Continent', 10, null),
  (665, 'garden', 'Motif Verdure', 10, null),
  (665, 'elegant', 'Motif Monarchie', 10, null),
  (665, 'meadow', 'Motif Floraison', 10, null),
  (665, 'modern', 'Motif Métropole', 10, null),
  (665, 'marine', 'Motif Rivage', 10, null),
  (665, 'archipelago', 'Motif Archipel', 10, null),
  (665, 'high-plains', 'Motif Sécheresse', 10, null),
  (665, 'sandstorm', 'Motif Sable', 10, null),
  (665, 'river', 'Motif Delta', 10, null),
  (665, 'monsoon', 'Motif Cyclone', 10, null),
  (665, 'savanna', 'Motif Mangrove', 10, null),
  (665, 'sun', 'Motif Zénith', 10, null),
  (665, 'ocean', 'Motif Soleil Levant', 10, null),
  (665, 'jungle', 'Motif Jungle', 10, null),
  (665, 'fancy', 'Motif Fantaisie', 1, null),
  (665, 'poke-ball', 'Motif Poké Ball', 1, null),
  (666, 'meadow', 'Motif Floraison', 10, null),
  (666, 'icy-snow', 'Motif Blizzard', 10, null),
  (666, 'polar', 'Motif Banquise', 10, null),
  (666, 'tundra', 'Motif Glace', 10, null),
  (666, 'continental', 'Motif Continent', 10, null),
  (666, 'garden', 'Motif Verdure', 10, null),
  (666, 'elegant', 'Motif Monarchie', 10, null),
  (666, 'modern', 'Motif Métropole', 10, null),
  (666, 'marine', 'Motif Rivage', 10, null),
  (666, 'archipelago', 'Motif Archipel', 10, null),
  (666, 'high-plains', 'Motif Sécheresse', 10, null),
  (666, 'sandstorm', 'Motif Sable', 10, null),
  (666, 'river', 'Motif Delta', 10, null),
  (666, 'monsoon', 'Motif Cyclone', 10, null),
  (666, 'savanna', 'Motif Mangrove', 10, null),
  (666, 'sun', 'Motif Zénith', 10, null),
  (666, 'ocean', 'Motif Soleil Levant', 10, null),
  (666, 'jungle', 'Motif Jungle', 10, null),
  (666, 'fancy', 'Motif Fantaisie', 1, null),
  (666, 'poke-ball', 'Motif Poké Ball', 1, null),
  (669, 'red', 'Fleur Rouge', 10, null),
  (669, 'yellow', 'Fleur Jaune', 10, null),
  (669, 'orange', 'Fleur Orange', 10, null),
  (669, 'blue', 'Fleur Bleue', 10, null),
  (669, 'white', 'Fleur Blanche', 10, null),
  (670, 'red', 'Fleur Rouge', 10, null),
  (670, 'yellow', 'Fleur Jaune', 10, null),
  (670, 'orange', 'Fleur Orange', 10, null),
  (670, 'blue', 'Fleur Bleue', 10, null),
  (670, 'white', 'Fleur Blanche', 10, null),
  (671, 'red', 'Fleur Rouge', 10, null),
  (671, 'yellow', 'Fleur Jaune', 10, null),
  (671, 'orange', 'Fleur Orange', 10, null),
  (671, 'blue', 'Fleur Bleue', 10, null),
  (671, 'white', 'Fleur Blanche', 10, null),
  (676, 'natural', 'Forme Sauvage', 90, null),
  (676, 'heart', 'Coupe Cœur', 10, null),
  (676, 'star', 'Coupe Étoile', 10, null),
  (676, 'diamond', 'Coupe Diamant', 10, null),
  (676, 'debutante', 'Coupe Demoiselle', 10, null),
  (676, 'matron', 'Coupe Madame', 10, null),
  (676, 'dandy', 'Coupe Monsieur', 10, null),
  (676, 'la-reine', 'Coupe Reine', 10, null),
  (676, 'kabuki', 'Coupe Kabuki', 10, null),
  (676, 'pharaoh', 'Coupe Pharaon', 10, null),
  (854, 'phony', 'Forme Contrefaçon', 10, null),
  (854, 'antique', 'Forme Authentique', 10, null),
  (855, 'phony', 'Forme Contrefaçon', 10, null),
  (855, 'antique', 'Forme Authentique', 10, null),
  (869, 'vanilla-cream-strawberry-sweet', 'Lait Vanille Fraise en Sucre', 10, null),
  (869, 'ruby-cream-strawberry-sweet', 'Lait Ruby Fraise en Sucre', 10, null),
  (869, 'matcha-cream-strawberry-sweet', 'Lait Matcha Fraise en Sucre', 10, null),
  (869, 'mint-cream-strawberry-sweet', 'Lait Menthe Fraise en Sucre', 10, null),
  (869, 'lemon-cream-strawberry-sweet', 'Lait Citron Fraise en Sucre', 10, null),
  (869, 'salted-cream-strawberry-sweet', 'Lait Salé Fraise en Sucre', 10, null),
  (869, 'ruby-swirl-strawberry-sweet', 'Mélange Ruby Fraise en Sucre', 10, null),
  (869, 'caramel-swirl-strawberry-sweet', 'Mélange Caramel Fraise en Sucre', 10, null),
  (869, 'rainbow-swirl-strawberry-sweet', 'Mélange Tricolore Fraise en Sucre', 10, null),
  (869, 'vanilla-cream-berry-sweet', 'Lait Vanille Baie en Sucre', 10, null),
  (869, 'ruby-cream-berry-sweet', 'Lait Ruby Baie en Sucre', 10, null),
  (869, 'matcha-cream-berry-sweet', 'Lait Matcha Baie en Sucre', 10, null),
  (869, 'mint-cream-berry-sweet', 'Lait Menthe Baie en Sucre', 10, null),
  (869, 'lemon-cream-berry-sweet', 'Lait Citron Baie en Sucre', 10, null),
  (869, 'salted-cream-berry-sweet', 'Lait Salé Baie en Sucre', 10, null),
  (869, 'ruby-swirl-berry-sweet', 'Mélange Ruby Baie en Sucre', 10, null),
  (869, 'caramel-swirl-berry-sweet', 'Mélange Caramel Baie en Sucre', 10, null),
  (869, 'rainbow-swirl-berry-sweet', 'Mélange Tricolore Baie en Sucre', 10, null),
  (869, 'vanilla-cream-love-sweet', 'Lait Vanille Cœur en Sucre', 10, null),
  (869, 'ruby-cream-love-sweet', 'Lait Ruby Cœur en Sucre', 10, null),
  (869, 'matcha-cream-love-sweet', 'Lait Matcha Cœur en Sucre', 10, null),
  (869, 'mint-cream-love-sweet', 'Lait Menthe Cœur en Sucre', 10, null),
  (869, 'lemon-cream-love-sweet', 'Lait Citron Cœur en Sucre', 10, null),
  (869, 'salted-cream-love-sweet', 'Lait Salé Cœur en Sucre', 10, null),
  (869, 'ruby-swirl-love-sweet', 'Mélange Ruby Cœur en Sucre', 10, null),
  (869, 'caramel-swirl-love-sweet', 'Mélange Caramel Cœur en Sucre', 10, null),
  (869, 'rainbow-swirl-love-sweet', 'Mélange Tricolore Cœur en Sucre', 10, null),
  (869, 'vanilla-cream-star-sweet', 'Lait Vanille Étoile en Sucre', 10, null),
  (869, 'ruby-cream-star-sweet', 'Lait Ruby Étoile en Sucre', 10, null),
  (869, 'matcha-cream-star-sweet', 'Lait Matcha Étoile en Sucre', 10, null),
  (869, 'mint-cream-star-sweet', 'Lait Menthe Étoile en Sucre', 10, null),
  (869, 'lemon-cream-star-sweet', 'Lait Citron Étoile en Sucre', 10, null),
  (869, 'salted-cream-star-sweet', 'Lait Salé Étoile en Sucre', 10, null),
  (869, 'ruby-swirl-star-sweet', 'Mélange Ruby Étoile en Sucre', 10, null),
  (869, 'caramel-swirl-star-sweet', 'Mélange Caramel Étoile en Sucre', 10, null),
  (869, 'rainbow-swirl-star-sweet', 'Mélange Tricolore Étoile en Sucre', 10, null),
  (869, 'vanilla-cream-clover-sweet', 'Lait Vanille Trèfle en Sucre', 10, null),
  (869, 'ruby-cream-clover-sweet', 'Lait Ruby Trèfle en Sucre', 10, null),
  (869, 'matcha-cream-clover-sweet', 'Lait Matcha Trèfle en Sucre', 10, null),
  (869, 'mint-cream-clover-sweet', 'Lait Menthe Trèfle en Sucre', 10, null),
  (869, 'lemon-cream-clover-sweet', 'Lait Citron Trèfle en Sucre', 10, null),
  (869, 'salted-cream-clover-sweet', 'Lait Salé Trèfle en Sucre', 10, null),
  (869, 'ruby-swirl-clover-sweet', 'Mélange Ruby Trèfle en Sucre', 10, null),
  (869, 'caramel-swirl-clover-sweet', 'Mélange Caramel Trèfle en Sucre', 10, null),
  (869, 'rainbow-swirl-clover-sweet', 'Mélange Tricolore Trèfle en Sucre', 10, null),
  (869, 'vanilla-cream-flower-sweet', 'Lait Vanille Fleur en Sucre', 10, null),
  (869, 'ruby-cream-flower-sweet', 'Lait Ruby Fleur en Sucre', 10, null),
  (869, 'matcha-cream-flower-sweet', 'Lait Matcha Fleur en Sucre', 10, null),
  (869, 'mint-cream-flower-sweet', 'Lait Menthe Fleur en Sucre', 10, null),
  (869, 'lemon-cream-flower-sweet', 'Lait Citron Fleur en Sucre', 10, null),
  (869, 'salted-cream-flower-sweet', 'Lait Salé Fleur en Sucre', 10, null),
  (869, 'ruby-swirl-flower-sweet', 'Mélange Ruby Fleur en Sucre', 10, null),
  (869, 'caramel-swirl-flower-sweet', 'Mélange Caramel Fleur en Sucre', 10, null),
  (869, 'rainbow-swirl-flower-sweet', 'Mélange Tricolore Fleur en Sucre', 10, null),
  (869, 'vanilla-cream-ribbon-sweet', 'Lait Vanille Ruban en Sucre', 10, null),
  (869, 'ruby-cream-ribbon-sweet', 'Lait Ruby Ruban en Sucre', 10, null),
  (869, 'matcha-cream-ribbon-sweet', 'Lait Matcha Ruban en Sucre', 10, null),
  (869, 'mint-cream-ribbon-sweet', 'Lait Menthe Ruban en Sucre', 10, null),
  (869, 'lemon-cream-ribbon-sweet', 'Lait Citron Ruban en Sucre', 10, null),
  (869, 'salted-cream-ribbon-sweet', 'Lait Salé Ruban en Sucre', 10, null),
  (869, 'ruby-swirl-ribbon-sweet', 'Mélange Ruby Ruban en Sucre', 10, null),
  (869, 'caramel-swirl-ribbon-sweet', 'Mélange Caramel Ruban en Sucre', 10, null),
  (869, 'rainbow-swirl-ribbon-sweet', 'Mélange Tricolore Ruban en Sucre', 10, null),
  (1012, 'counterfeit', 'Forme Imitation', 10, null),
  (1012, 'artisan', 'Forme Onéreuse', 10, null),
  (1013, 'unremarkable', 'Forme Médiocre', 10, null),
  (1013, 'masterpiece', 'Forme Exceptionnelle', 10, null)
on conflict (espece_id, forme) do update
  set nom = excluded.nom, poids = excluded.poids, saison = excluded.saison;
--  ▲▲▲ FIN DES LIGNES ÉCRITES ▲▲▲

-- ── 3 · tirer une apparence ─────────────────────────────────────────
--
--  Au poids, et à la saison de Rhode pour Vivaldaim et Haydaim : un
--  Vivaldaim attrapé en décembre est un Vivaldaim d'Hiver. `-ln(random())
--  / poids` est le tirage pondéré classique : la plus petite valeur
--  gagne, et un poids dix fois plus grand gagne dix fois plus souvent.
--  Rend `''` pour la forme habituelle, null quand l'espèce n'en a pas.
create or replace function saison_de_rhode() returns text as $$
  select case
    when m in (3, 4, 5)  then 'spring'
    when m in (6, 7, 8)  then 'summer'
    when m in (9, 10, 11) then 'autumn'
    else 'winter' end
  from (select extract(month from now() at time zone 'Europe/Paris')::integer as m) x
$$ language sql stable;

create or replace function forme_tiree(p_espece integer) returns text as $$
  select f.forme from forme_possible f
   where f.espece_id = p_espece and (f.saison is null or f.saison = saison_de_rhode())
   order by -ln(1 - random()) / f.poids
   limit 1
$$ language sql volatile;

-- ── 4 · une forme à l'arrivée, et qui suit l'évolution ──────────────
create or replace function pokemon_tenir_sa_forme() returns trigger as $$
begin
  if tg_op = 'UPDATE' then
    if new.espece_id is not distinct from old.espece_id then return new; end if;
    --  UN NIVEAU QUI DEMANDAIT UN OBJET TENU le consomme (Scalproie).
    if new.objet_tenu is not null and exists (
         select 1 from evolution_possible
          where de_espece = old.espece_id and vers_espece = new.espece_id
            and par = 'niveau' and objet_id = new.objet_tenu) then
      new.objet_tenu := null;
    end if;
    --  « 99 chances sur 100 pour obtenir la famille de Quatre. Et 1
    --  chance sur 100 pour obtenir la famille de Trois. » Insolourdo a
    --  la même rareté dans les jeux pour sa forme Triple.
    if old.espece_id = 924 and new.espece_id = 925 and random() < 0.01 then
      new.espece_id := 10257;
    elsif old.espece_id = 206 and new.espece_id = 982 and random() < 0.01 then
      new.espece_id := 10255;
    end if;
    --  L'APPARENCE SUIT quand la nouvelle espèce la connaît (Sancoki
    --  Orient → Tritosor Orient, Lépidonille → Prismillon du même motif) ;
    --  sinon on en tire une (Crèmy → Charmilly).
    if new.forme is not null and not exists (
         select 1 from forme_possible where espece_id = new.espece_id and forme = new.forme) then
      new.forme := null;
    end if;
  end if;
  if new.forme is null then
    new.forme := nullif(forme_tiree(new.espece_id), '');
  end if;
  return new;
end $$ language plpgsql set search_path = public, pg_temp;

drop trigger if exists pokemon_tenir_sa_forme on pokemon;
create trigger pokemon_tenir_sa_forme
  before insert or update of espece_id on pokemon
  for each row execute function pokemon_tenir_sa_forme();

-- ── 5 · le Pokédex des formes ───────────────────────────────────────
create table if not exists pokedex_forme (
  joueur_id uuid    not null references joueur(id) on delete cascade,
  espece_id integer not null,
  forme     text    not null default '',
  sexe      text    not null default '' check (sexe in ('', 'm', 'f')),
  obtenu_le timestamptz not null default now(),
  primary key (joueur_id, espece_id, forme, sexe)
);
alter table pokedex_forme enable row level security;
--  PAS DE POLITIQUE : on le lit par `mon_pokedex_des_formes`, qui dit
--  à qui il appartient.

create or replace function pokedex_forme_noter() returns trigger as $$
begin
  if new.joueur_id is null then return null; end if;
  insert into pokedex_forme (joueur_id, espece_id, forme, sexe)
  values (new.joueur_id, new.espece_id, coalesce(new.forme, ''),
          case when new.sexe in ('m', 'f') then new.sexe else '' end)
  on conflict do nothing;
  return null;
end $$ language plpgsql security definer set search_path = public, pg_temp;
revoke all on function pokedex_forme_noter() from public, anon, authenticated;

drop trigger if exists pokedex_forme_noter on pokemon;
create trigger pokedex_forme_noter
  after insert or update of espece_id, forme, sexe, joueur_id on pokemon
  for each row execute function pokedex_forme_noter();

--  LES POKÉMON DÉJÀ LÀ reçoivent leur apparence (un Zarbi attrapé hier
--  découvre sa lettre), puis le Pokédex des formes se remplit de ce qui
--  est encore dans les boîtes. Rejouable : `forme is null` et `on
--  conflict do nothing`.
update pokemon k set forme = nullif(forme_tiree(k.espece_id), '')
 where k.forme is null
   and exists (select 1 from forme_possible f where f.espece_id = k.espece_id);
insert into pokedex_forme (joueur_id, espece_id, forme, sexe, obtenu_le)
select k.joueur_id, k.espece_id, coalesce(k.forme, ''),
       case when k.sexe in ('m', 'f') then k.sexe else '' end, min(k.capture_le)
  from pokemon k
 where k.joueur_id is not null
 group by 1, 2, 3, 4
on conflict do nothing;

--  p = { "forumUserId": 918602 }. Ce que CE personnage a eu, forme par
--  forme, sexe par sexe.
create or replace function mon_pokedex_des_formes(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi uuid;
begin
  select id into v_moi from joueur
   where id in (select mes_joueurs())
     and forum_user_id = nullif(p->>'forumUserId', '')::integer;
  v_moi := coalesce(v_moi, joueur_courant());
  if v_moi is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('especeId', espece_id, 'forme', forme,
                                        'sexe', sexe, 'obtenuLe', obtenu_le)
                     order by espece_id, forme, sexe)
      from pokedex_forme where joueur_id = v_moi), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;
revoke all on function mon_pokedex_des_formes(jsonb) from public, anon;
grant execute on function mon_pokedex_des_formes(jsonb) to authenticated;

-- ── 6 · un chemin peut demander une forme, une nature ───────────────
alter table evolution_possible add column if not exists forme text;
alter table evolution_possible add column if not exists nature text;
alter table evolution_possible drop constraint if exists evolution_possible_nature_check;
alter table evolution_possible add constraint evolution_possible_nature_check
  check (nature is null or nature in ('aigue', 'grave'));
drop index if exists evolution_possible_unique;
create unique index evolution_possible_unique
  on evolution_possible (de_espece, vers_espece, par, coalesce(niveau, 0), coalesce(objet_id, 0),
                         coalesce(attaque, ''), coalesce(moment, ''), coalesce(sexe, ''),
                         coalesce(avec_espece, 0), coalesce(avec_type, ''),
                         coalesce(forme, ''), coalesce(nature, ''));

--  Les douze natures « Grave » de Salarsen ; les treize autres sont
--  « Aigüe ». Même partage que les jeux.
create or replace function nature_de_salarsen(p_nature text) returns text as $$
  select case when p_nature = any (array['Solo', 'Assuré', 'Relax', 'Timide', 'Sérieux',
                                         'Modeste', 'Doux', 'Discret', 'Pudique', 'Calme',
                                         'Gentil', 'Prudent'])
              then 'grave' else 'aigue' end
$$ language sql immutable;

delete from evolution_possible;
--  ▼▼▼ LIGNES ÉCRITES PAR outils/evolutions-sql.py ▼▼▼
insert into evolution_possible
  (de_espece, vers_espece, par, niveau, objet_id, attaque, attaque_de_type, moment,
   sexe, avec_espece, avec_type, forme, nature)
values
  (1, 2, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (2, 3, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (4, 5, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (5, 6, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (7, 8, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (8, 9, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (10, 11, 'niveau', 7, null, null, null, null, null, null, null, null, null),
  (11, 12, 'niveau', 10, null, null, null, null, null, null, null, null, null),
  (13, 14, 'niveau', 7, null, null, null, null, null, null, null, null, null),
  (14, 15, 'niveau', 10, null, null, null, null, null, null, null, null, null),
  (16, 17, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (17, 18, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (19, 20, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (21, 22, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (23, 24, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (25, 26, 'objet', null, 990082, null, null, null, null, null, null, null, null),
  (25, 10100, 'objet', null, 990082, null, null, null, null, null, null, null, null),
  (27, 28, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (29, 30, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (30, 31, 'objet', null, 990085, null, null, null, null, null, null, null, null),
  (32, 33, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (33, 34, 'objet', null, 990085, null, null, null, null, null, null, null, null),
  (35, 36, 'objet', null, 990085, null, null, null, null, null, null, null, null),
  (37, 38, 'objet', null, 990080, null, null, null, null, null, null, null, null),
  (39, 40, 'objet', null, 990085, null, null, null, null, null, null, null, null),
  (41, 42, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (42, 169, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (43, 44, 'niveau', 21, null, null, null, null, null, null, null, null, null),
  (44, 45, 'objet', null, 990083, null, null, null, null, null, null, null, null),
  (44, 182, 'objet', null, 990086, null, null, null, null, null, null, null, null),
  (46, 47, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (48, 49, 'niveau', 31, null, null, null, null, null, null, null, null, null),
  (50, 51, 'niveau', 26, null, null, null, null, null, null, null, null, null),
  (52, 53, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (54, 55, 'niveau', 33, null, null, null, null, null, null, null, null, null),
  (56, 57, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (57, 979, 'special', null, null, null, null, null, null, null, null, null, null),
  (58, 59, 'objet', null, 990080, null, null, null, null, null, null, null, null),
  (60, 61, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (61, 186, 'echange', null, 990103, null, null, null, null, null, null, null, null),
  (61, 62, 'objet', null, 990081, null, null, null, null, null, null, null, null),
  (63, 64, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (64, 65, 'echange', null, null, null, null, null, null, null, null, null, null),
  (64, 65, 'objet', null, 990127, null, null, null, null, null, null, null, null),
  (66, 67, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (67, 68, 'echange', null, null, null, null, null, null, null, null, null, null),
  (67, 68, 'objet', null, 990127, null, null, null, null, null, null, null, null),
  (69, 70, 'niveau', 21, null, null, null, null, null, null, null, null, null),
  (70, 71, 'objet', null, 990083, null, null, null, null, null, null, null, null),
  (72, 73, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (74, 75, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (75, 76, 'echange', null, null, null, null, null, null, null, null, null, null),
  (75, 76, 'objet', null, 990127, null, null, null, null, null, null, null, null),
  (77, 78, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (79, 199, 'echange', null, 990103, null, null, null, null, null, null, null, null),
  (79, 80, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (81, 82, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (82, 462, 'objet', null, 990082, null, null, null, null, null, null, null, null),
  (84, 85, 'niveau', 31, null, null, null, null, null, null, null, null, null),
  (86, 87, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (88, 89, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (90, 91, 'objet', null, 990081, null, null, null, null, null, null, null, null),
  (92, 93, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (93, 94, 'echange', null, null, null, null, null, null, null, null, null, null),
  (93, 94, 'objet', null, 990127, null, null, null, null, null, null, null, null),
  (95, 208, 'echange', null, 990100, null, null, null, null, null, null, null, null),
  (95, 208, 'objet', null, 990100, null, null, null, null, null, null, null, null),
  (96, 97, 'niveau', 26, null, null, null, null, null, null, null, null, null),
  (98, 99, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (100, 101, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (102, 103, 'objet', null, 990083, null, null, null, null, null, null, null, null),
  (102, 10114, 'objet', null, 990083, null, null, null, null, null, null, null, null),
  (104, 105, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (104, 10115, 'niveau', 28, null, null, null, 'nuit', null, null, null, null, null),
  (104, 10115, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (108, 463, 'attaque', null, null, 'Roulade', null, null, null, null, null, null, null),
  (109, 110, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (109, 10167, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (111, 112, 'niveau', 42, null, null, null, null, null, null, null, null, null),
  (112, 464, 'echange', null, 990119, null, null, null, null, null, null, null, null),
  (112, 464, 'objet', null, 990119, null, null, null, null, null, null, null, null),
  (113, 242, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (114, 465, 'attaque', null, null, 'Pouvoir Antique', null, null, null, null, null, null, null),
  (116, 117, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (117, 230, 'echange', null, 990108, null, null, null, null, null, null, null, null),
  (118, 119, 'niveau', 33, null, null, null, null, null, null, null, null, null),
  (120, 121, 'objet', null, 990081, null, null, null, null, null, null, null, null),
  (123, 212, 'echange', null, 990100, null, null, null, null, null, null, null, null),
  (123, 212, 'objet', null, 990100, null, null, null, null, null, null, null, null),
  (123, 900, 'objet', null, 990130, null, null, null, null, null, null, null, null),
  (125, 466, 'echange', null, 990120, null, null, null, null, null, null, null, null),
  (125, 466, 'objet', null, 990120, null, null, null, null, null, null, null, null),
  (126, 467, 'echange', null, 990121, null, null, null, null, null, null, null, null),
  (126, 467, 'objet', null, 990121, null, null, null, null, null, null, null, null),
  (129, 130, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (133, 196, 'bonheur', null, null, null, null, 'jour', null, null, null, null, null),
  (133, 197, 'bonheur', null, null, null, null, 'nuit', null, null, null, null, null),
  (133, 700, 'bonheur', null, null, null, 'Fée', null, null, null, null, null, null),
  (133, 134, 'objet', null, 990081, null, null, null, null, null, null, null, null),
  (133, 135, 'objet', null, 990082, null, null, null, null, null, null, null, null),
  (133, 136, 'objet', null, 990080, null, null, null, null, null, null, null, null),
  (133, 470, 'objet', null, 990083, null, null, null, null, null, null, null, null),
  (133, 471, 'objet', null, 990084, null, null, null, null, null, null, null, null),
  (137, 233, 'echange', null, 990122, null, null, null, null, null, null, null, null),
  (137, 233, 'objet', null, 990122, null, null, null, null, null, null, null, null),
  (138, 139, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (140, 141, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (147, 148, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (148, 149, 'niveau', 55, null, null, null, null, null, null, null, null, null),
  (152, 153, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (153, 154, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (155, 156, 'niveau', 14, null, null, null, null, null, null, null, null, null),
  (155, 156, 'niveau', 17, null, null, null, null, null, null, null, null, null),
  (156, 157, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (158, 159, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (159, 160, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (161, 162, 'niveau', 15, null, null, null, null, null, null, null, null, null),
  (163, 164, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (165, 166, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (167, 168, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (170, 171, 'niveau', 27, null, null, null, null, null, null, null, null, null),
  (172, 25, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (173, 35, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (174, 39, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (175, 176, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (176, 468, 'objet', null, 990087, null, null, null, null, null, null, null, null),
  (177, 178, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (179, 180, 'niveau', 15, null, null, null, null, null, null, null, null, null),
  (180, 181, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (183, 184, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (187, 188, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (188, 189, 'niveau', 27, null, null, null, null, null, null, null, null, null),
  (190, 424, 'attaque', null, null, 'Coup Double', null, null, null, null, null, null, null),
  (191, 192, 'objet', null, 990086, null, null, null, null, null, null, null, null),
  (193, 469, 'attaque', null, null, 'Pouvoir Antique', null, null, null, null, null, null, null),
  (194, 195, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (198, 430, 'objet', null, 990088, null, null, null, null, null, null, null, null),
  (200, 429, 'objet', null, 990088, null, null, null, null, null, null, null, null),
  (203, 981, 'attaque', null, null, 'Double Laser', null, null, null, null, null, null, null),
  (204, 205, 'niveau', 31, null, null, null, null, null, null, null, null, null),
  (206, 982, 'attaque', null, null, 'Hyperceuse', null, null, null, null, null, null, null),
  (207, 472, 'objet', null, 990129, null, null, null, null, null, null, null, null),
  (209, 210, 'niveau', 23, null, null, null, null, null, null, null, null, null),
  (215, 461, 'objet', null, 990128, null, null, null, null, null, null, null, null),
  (216, 217, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (217, 901, 'objet', null, 990131, null, null, null, null, null, null, null, null),
  (218, 219, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (220, 221, 'niveau', 33, null, null, null, null, null, null, null, null, null),
  (221, 473, 'attaque', null, null, 'Pouvoir Antique', null, null, null, null, null, null, null),
  (223, 224, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (228, 229, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (231, 232, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (233, 474, 'echange', null, 990123, null, null, null, null, null, null, null, null),
  (233, 474, 'objet', null, 990123, null, null, null, null, null, null, null, null),
  (234, 899, 'special', null, null, null, null, null, null, null, null, null, null),
  (236, 106, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (236, 107, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (236, 237, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (238, 124, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (239, 125, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (240, 126, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (246, 247, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (247, 248, 'niveau', 55, null, null, null, null, null, null, null, null, null),
  (252, 253, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (253, 254, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (255, 256, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (256, 257, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (258, 259, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (259, 260, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (261, 262, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (263, 264, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (265, 266, 'niveau', 7, null, null, null, null, null, null, null, null, null),
  (265, 268, 'niveau', 7, null, null, null, null, null, null, null, null, null),
  (266, 267, 'niveau', 10, null, null, null, null, null, null, null, null, null),
  (268, 269, 'niveau', 10, null, null, null, null, null, null, null, null, null),
  (270, 271, 'niveau', 14, null, null, null, null, null, null, null, null, null),
  (271, 272, 'objet', null, 990081, null, null, null, null, null, null, null, null),
  (273, 274, 'niveau', 14, null, null, null, null, null, null, null, null, null),
  (274, 275, 'objet', null, 990083, null, null, null, null, null, null, null, null),
  (276, 277, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (278, 279, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (280, 281, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (281, 282, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (281, 475, 'objet', null, 990089, null, null, null, 'm', null, null, null, null),
  (283, 284, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (285, 286, 'niveau', 23, null, null, null, null, null, null, null, null, null),
  (287, 288, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (288, 289, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (290, 291, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (290, 292, 'special', null, null, null, null, null, null, null, null, null, null),
  (293, 294, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (294, 295, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (296, 297, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (298, 183, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (299, 476, 'objet', null, 990082, null, null, null, null, null, null, null, null),
  (300, 301, 'objet', null, 990085, null, null, null, null, null, null, null, null),
  (304, 305, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (305, 306, 'niveau', 42, null, null, null, null, null, null, null, null, null),
  (307, 308, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (309, 310, 'niveau', 26, null, null, null, null, null, null, null, null, null),
  (315, 407, 'objet', null, 990087, null, null, null, null, null, null, null, null),
  (316, 317, 'niveau', 26, null, null, null, null, null, null, null, null, null),
  (318, 319, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (320, 321, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (322, 323, 'niveau', 33, null, null, null, null, null, null, null, null, null),
  (325, 326, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (328, 329, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (329, 330, 'niveau', 45, null, null, null, null, null, null, null, null, null),
  (331, 332, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (333, 334, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (339, 340, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (341, 342, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (343, 344, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (345, 346, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (347, 348, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (349, 350, 'echange', null, 990101, null, null, null, null, null, null, null, null),
  (353, 354, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (355, 356, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (356, 477, 'echange', null, 990111, null, null, null, null, null, null, null, null),
  (356, 477, 'objet', null, 990111, null, null, null, null, null, null, null, null),
  (360, 202, 'niveau', 15, null, null, null, null, null, null, null, null, null),
  (361, 362, 'niveau', 42, null, null, null, null, null, null, null, null, null),
  (361, 478, 'objet', null, 990089, null, null, null, 'f', null, null, null, null),
  (363, 364, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (364, 365, 'niveau', 44, null, null, null, null, null, null, null, null, null),
  (366, 367, 'objet', 40, 990101, null, null, null, null, null, null, null, null),
  (371, 372, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (372, 373, 'niveau', 50, null, null, null, null, null, null, null, null, null),
  (374, 375, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (375, 376, 'niveau', 45, null, null, null, null, null, null, null, null, null),
  (387, 388, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (388, 389, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (390, 391, 'niveau', 14, null, null, null, null, null, null, null, null, null),
  (391, 392, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (393, 394, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (394, 395, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (396, 397, 'niveau', 14, null, null, null, null, null, null, null, null, null),
  (397, 398, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (399, 400, 'niveau', 15, null, null, null, null, null, null, null, null, null),
  (401, 402, 'niveau', 10, null, null, null, null, null, null, null, null, null),
  (403, 404, 'niveau', 15, null, null, null, null, null, null, null, null, null),
  (404, 405, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (406, 315, 'bonheur', null, null, null, null, 'jour', null, null, null, null, null),
  (408, 409, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (410, 411, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (412, 413, 'niveau', 20, null, null, null, null, 'f', null, null, 'plant', null),
  (412, 414, 'niveau', 20, null, null, null, null, 'm', null, null, null, null),
  (412, 10004, 'niveau', 20, null, null, null, null, 'f', null, null, 'sandy', null),
  (412, 10005, 'niveau', 20, null, null, null, null, 'f', null, null, 'trash', null),
  (415, 416, 'niveau', 21, null, null, null, null, 'f', null, null, null, null),
  (418, 419, 'niveau', 26, null, null, null, null, null, null, null, null, null),
  (420, 421, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (422, 423, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (425, 426, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (427, 428, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (431, 432, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (433, 358, 'bonheur', null, null, null, null, 'nuit', null, null, null, null, null),
  (434, 435, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (436, 437, 'niveau', 33, null, null, null, null, null, null, null, null, null),
  (438, 185, 'attaque', null, null, 'Copie', null, null, null, null, null, null, null),
  (439, 122, 'attaque', null, null, 'Copie', null, null, null, null, null, null, null),
  (439, 10168, 'attaque', null, null, 'Copie', null, null, null, null, null, null, null),
  (440, 113, 'objet', null, 990106, null, null, null, null, null, null, null, null),
  (443, 444, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (444, 445, 'niveau', 48, null, null, null, null, null, null, null, null, null),
  (446, 143, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (447, 448, 'bonheur', null, null, null, null, 'jour', null, null, null, null, null),
  (449, 450, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (451, 452, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (453, 454, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (456, 457, 'niveau', 31, null, null, null, null, null, null, null, null, null),
  (458, 226, 'niveau', null, null, null, null, null, null, 223, null, null, null),
  (459, 460, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (495, 496, 'niveau', 17, null, null, null, null, null, null, null, null, null),
  (496, 497, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (498, 499, 'niveau', 17, null, null, null, null, null, null, null, null, null),
  (499, 500, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (501, 502, 'niveau', 17, null, null, null, null, null, null, null, null, null),
  (502, 503, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (504, 505, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (506, 507, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (507, 508, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (509, 510, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (511, 512, 'objet', null, 990083, null, null, null, null, null, null, null, null),
  (513, 514, 'objet', null, 990080, null, null, null, null, null, null, null, null),
  (515, 516, 'objet', null, 990081, null, null, null, null, null, null, null, null),
  (517, 518, 'objet', null, 990085, null, null, null, null, null, null, null, null),
  (519, 520, 'niveau', 21, null, null, null, null, null, null, null, null, null),
  (520, 521, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (522, 523, 'niveau', 27, null, null, null, null, null, null, null, null, null),
  (524, 525, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (525, 526, 'echange', null, null, null, null, null, null, null, null, null, null),
  (527, 528, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (529, 530, 'niveau', 31, null, null, null, null, null, null, null, null, null),
  (532, 533, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (533, 534, 'echange', null, null, null, null, null, null, null, null, null, null),
  (535, 536, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (536, 537, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (540, 541, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (541, 542, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (543, 544, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (544, 545, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (546, 547, 'objet', null, 990086, null, null, null, null, null, null, null, null),
  (548, 549, 'objet', null, 990086, null, null, null, null, null, null, null, null),
  (551, 552, 'niveau', 29, null, null, null, null, null, null, null, null, null),
  (552, 553, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (554, 555, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (557, 558, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (559, 560, 'niveau', 39, null, null, null, null, null, null, null, null, null),
  (562, 563, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (564, 565, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (566, 567, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (568, 569, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (570, 571, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (572, 573, 'objet', null, 990087, null, null, null, null, null, null, null, null),
  (574, 575, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (575, 576, 'niveau', 41, null, null, null, null, null, null, null, null, null),
  (577, 578, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (578, 579, 'niveau', 41, null, null, null, null, null, null, null, null, null),
  (580, 581, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (582, 583, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (583, 584, 'niveau', 47, null, null, null, null, null, null, null, null, null),
  (585, 586, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (588, 589, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (590, 591, 'niveau', 39, null, null, null, null, null, null, null, null, null),
  (592, 593, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (595, 596, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (597, 598, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (599, 600, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (600, 601, 'niveau', 49, null, null, null, null, null, null, null, null, null),
  (602, 603, 'objet', null, 990082, null, null, null, null, null, null, null, null),
  (603, 604, 'objet', null, 990082, null, null, null, null, null, null, null, null),
  (605, 606, 'niveau', 42, null, null, null, null, null, null, null, null, null),
  (607, 608, 'niveau', 41, null, null, null, null, null, null, null, null, null),
  (608, 609, 'objet', null, 990088, null, null, null, null, null, null, null, null),
  (610, 611, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (611, 612, 'niveau', 48, null, null, null, null, null, null, null, null, null),
  (613, 614, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (616, 617, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (619, 620, 'niveau', 50, null, null, null, null, null, null, null, null, null),
  (622, 623, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (624, 625, 'niveau', 52, null, null, null, null, null, null, null, null, null),
  (625, 983, 'niveau', 25, 990144, null, null, null, null, null, null, null, null),
  (627, 628, 'niveau', 54, null, null, null, null, null, null, null, null, null),
  (629, 630, 'niveau', 54, null, null, null, null, null, null, null, null, null),
  (633, 634, 'niveau', 50, null, null, null, null, null, null, null, null, null),
  (634, 635, 'niveau', 64, null, null, null, null, null, null, null, null, null),
  (636, 637, 'niveau', 59, null, null, null, null, null, null, null, null, null),
  (650, 651, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (651, 652, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (653, 654, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (654, 655, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (656, 657, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (657, 658, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (659, 660, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (661, 662, 'niveau', 17, null, null, null, null, null, null, null, null, null),
  (662, 663, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (664, 665, 'niveau', 9, null, null, null, null, null, null, null, null, null),
  (665, 666, 'niveau', 12, null, null, null, null, null, null, null, null, null),
  (667, 668, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (669, 670, 'niveau', 19, null, null, null, null, null, null, null, null, null),
  (670, 671, 'objet', null, 990087, null, null, null, null, null, null, null, null),
  (672, 673, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (674, 675, 'niveau', 32, null, null, null, null, null, null, 'Ténèbres', null, null),
  (677, 678, 'niveau', 25, null, null, null, null, 'm', null, null, null, null),
  (677, 678, 'niveau', 25, null, null, null, null, 'f', null, null, null, null),
  (679, 680, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (680, 681, 'objet', null, 990088, null, null, null, null, null, null, null, null),
  (682, 683, 'echange', null, 990124, null, null, null, null, null, null, null, null),
  (684, 685, 'echange', null, 990125, null, null, null, null, null, null, null, null),
  (686, 687, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (688, 689, 'niveau', 39, null, null, null, null, null, null, null, null, null),
  (690, 691, 'niveau', 48, null, null, null, null, null, null, null, null, null),
  (692, 693, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (694, 695, 'objet', null, 990086, null, null, null, null, null, null, null, null),
  (696, 697, 'niveau', 39, null, null, null, 'jour', null, null, null, null, null),
  (698, 699, 'niveau', 39, null, null, null, 'nuit', null, null, null, null, null),
  (704, 705, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (705, 706, 'niveau', 50, null, null, null, null, null, null, null, null, null),
  (708, 709, 'echange', null, null, null, null, null, null, null, null, null, null),
  (710, 711, 'echange', null, null, null, null, null, null, null, null, null, null),
  (712, 713, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (714, 715, 'niveau', 48, null, null, null, null, null, null, null, null, null),
  (722, 723, 'niveau', 17, null, null, null, null, null, null, null, null, null),
  (723, 724, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (725, 726, 'niveau', 17, null, null, null, null, null, null, null, null, null),
  (726, 727, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (728, 729, 'niveau', 17, null, null, null, null, null, null, null, null, null),
  (729, 730, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (731, 732, 'niveau', 14, null, null, null, null, null, null, null, null, null),
  (732, 733, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (734, 735, 'niveau', 20, null, null, null, 'jour', null, null, null, null, null),
  (736, 737, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (737, 738, 'objet', null, 990082, null, null, null, null, null, null, null, null),
  (739, 740, 'objet', null, 990084, null, null, null, null, null, null, null, null),
  (742, 743, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (744, 745, 'niveau', 25, null, null, null, 'jour', null, null, null, null, null),
  (744, 10126, 'niveau', 25, null, null, null, 'nuit', null, null, null, null, null),
  (747, 748, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (749, 750, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (751, 752, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (753, 754, 'niveau', 34, null, null, null, 'jour', null, null, null, null, null),
  (755, 756, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (757, 758, 'niveau', 33, null, null, null, null, 'f', null, null, null, null),
  (759, 760, 'niveau', 27, null, null, null, null, null, null, null, null, null),
  (761, 762, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (762, 763, 'attaque', null, null, 'Écrasement', null, null, null, null, null, null, null),
  (767, 768, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (769, 770, 'niveau', 42, null, null, null, null, null, null, null, null, null),
  (782, 783, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (783, 784, 'niveau', 45, null, null, null, null, null, null, null, null, null),
  (810, 811, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (811, 812, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (813, 814, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (814, 815, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (816, 817, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (817, 818, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (819, 820, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (821, 822, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (822, 823, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (824, 825, 'niveau', 10, null, null, null, null, null, null, null, null, null),
  (825, 826, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (827, 828, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (829, 830, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (831, 832, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (833, 834, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (835, 836, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (837, 838, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (838, 839, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (840, 841, 'objet', null, 990132, null, null, null, null, null, null, null, null),
  (840, 842, 'objet', null, 990133, null, null, null, null, null, null, null, null),
  (840, 1011, 'objet', null, 990134, null, null, null, null, null, null, null, null),
  (843, 844, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (846, 847, 'niveau', 26, null, null, null, null, null, null, null, null, null),
  (848, 849, 'niveau', 30, null, null, null, null, null, null, null, null, 'aigue'),
  (848, 10184, 'niveau', 30, null, null, null, null, null, null, null, null, 'grave'),
  (850, 851, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (852, 853, 'attaque', null, null, 'Provoc', null, null, null, null, null, null, null),
  (854, 855, 'objet', null, 990135, null, null, null, null, null, null, null, null),
  (854, 855, 'objet', null, 990136, null, null, null, null, null, null, null, null),
  (856, 857, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (857, 858, 'niveau', 42, null, null, null, null, null, null, null, null, null),
  (859, 860, 'niveau', 32, null, null, null, null, null, null, null, null, null),
  (860, 861, 'niveau', 42, null, null, null, null, null, null, null, null, null),
  (868, 869, 'objet', null, 990102, null, null, null, null, null, null, null, null),
  (872, 873, 'bonheur', null, null, null, null, 'nuit', null, null, null, null, null),
  (878, 879, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (884, 1018, 'objet', null, 990139, null, null, null, null, null, null, null, null),
  (885, 886, 'niveau', 50, null, null, null, null, null, null, null, null, null),
  (886, 887, 'niveau', 60, null, null, null, null, null, null, null, null, null),
  (906, 907, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (907, 908, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (909, 910, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (910, 911, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (912, 913, 'niveau', 16, null, null, null, null, null, null, null, null, null),
  (913, 914, 'niveau', 36, null, null, null, null, null, null, null, null, null),
  (915, 916, 'niveau', 18, null, null, null, null, 'm', null, null, null, null),
  (915, 916, 'niveau', 18, null, null, null, null, 'f', null, null, null, null),
  (917, 918, 'niveau', 15, null, null, null, null, null, null, null, null, null),
  (919, 920, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (921, 922, 'niveau', 18, null, null, null, null, null, null, null, null, null),
  (922, 923, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (924, 925, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (926, 927, 'niveau', 26, null, null, null, null, null, null, null, null, null),
  (928, 929, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (929, 930, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (932, 933, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (933, 934, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (935, 936, 'objet', null, 990140, null, null, null, null, null, null, null, null),
  (935, 937, 'objet', null, 990141, null, null, null, null, null, null, null, null),
  (938, 939, 'objet', null, 990082, null, null, null, null, null, null, null, null),
  (940, 941, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (942, 943, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (944, 945, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (946, 947, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (948, 949, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (951, 952, 'objet', null, 990080, null, null, null, null, null, null, null, null),
  (953, 954, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (955, 956, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (957, 958, 'niveau', 24, null, null, null, null, null, null, null, null, null),
  (958, 959, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (960, 961, 'niveau', 26, null, null, null, null, null, null, null, null, null),
  (963, 964, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (965, 966, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (969, 970, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (971, 972, 'niveau', 30, null, null, null, 'nuit', null, null, null, null, null),
  (974, 975, 'objet', null, 990084, null, null, null, null, null, null, null, null),
  (996, 997, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (997, 998, 'niveau', 54, null, null, null, null, null, null, null, null, null),
  (999, 1000, 'niveau', 50, null, null, null, null, null, null, null, null, null),
  (1011, 1019, 'attaque', null, null, 'Cri Draconique', null, null, null, null, null, null, null),
  (1012, 1013, 'objet', null, 990137, null, null, null, null, null, null, null, null),
  (1012, 1013, 'objet', null, 990138, null, null, null, null, null, null, null, null),
  (10027, 10030, 'echange', null, null, null, null, null, null, null, null, null, null),
  (10028, 10031, 'echange', null, null, null, null, null, null, null, null, null, null),
  (10029, 10032, 'echange', null, null, null, null, null, null, null, null, null, null),
  (10091, 10092, 'niveau', 20, null, null, null, 'nuit', null, null, null, null, null),
  (10091, 10092, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (10101, 10102, 'niveau', 22, null, null, null, null, null, null, null, null, null),
  (10101, 10102, 'objet', null, 990084, null, null, null, null, null, null, null, null),
  (10103, 10104, 'objet', null, 990084, null, null, null, null, null, null, null, null),
  (10103, 10104, 'objet', null, 990080, null, null, null, null, null, null, null, null),
  (10105, 10106, 'niveau', 26, null, null, null, null, null, null, null, null, null),
  (10107, 10108, 'bonheur', null, null, null, null, null, null, null, null, null, null),
  (10107, 10108, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (10109, 10110, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (10110, 10111, 'echange', null, null, null, null, null, null, null, null, null, null),
  (10110, 10111, 'objet', null, 990127, null, null, null, null, null, null, null, null),
  (10112, 10113, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (10151, 10152, 'niveau', 25, null, null, null, null, null, null, null, null, null),
  (10161, 863, 'niveau', 28, null, null, null, null, null, null, null, null, null),
  (10162, 10163, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (10164, 10172, 'echange', null, 990103, null, null, null, null, null, null, null, null),
  (10164, 10165, 'niveau', 37, null, null, null, null, null, null, null, null, null),
  (10164, 10165, 'objet', null, 990142, null, null, null, null, null, null, null, null),
  (10164, 10172, 'objet', null, 990143, null, null, null, null, null, null, null, null),
  (10166, 865, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (10168, 866, 'niveau', 42, null, null, null, null, null, null, null, null, null),
  (10173, 864, 'niveau', 38, null, null, null, null, null, null, null, null, null),
  (10174, 10175, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (10175, 862, 'niveau', 35, null, null, null, 'nuit', null, null, null, null, null),
  (10176, 10177, 'niveau', 35, null, null, null, null, null, null, null, null, null),
  (10176, 10177, 'objet', null, 990084, null, null, null, null, null, null, null, null),
  (10179, 867, 'niveau', 34, null, null, null, null, null, null, null, null, null),
  (10229, 10230, 'objet', null, 990080, null, null, null, null, null, null, null, null),
  (10231, 10232, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (10231, 10232, 'objet', null, 990083, null, null, null, null, null, null, null, null),
  (10234, 904, 'attaque', null, null, 'Multitoxik', null, null, null, null, null, null, null),
  (10235, 903, 'niveau', 40, null, null, null, null, null, null, null, null, null),
  (10238, 10239, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (10241, 10242, 'niveau', 50, null, null, null, null, null, null, null, null, null),
  (10247, 902, 'niveau', 30, null, null, null, null, null, null, null, null, null),
  (10253, 980, 'niveau', 20, null, null, null, null, null, null, null, null, null),
  (10263, 1000, 'niveau', 50, null, null, null, null, null, null, null, null, null)
on conflict do nothing;
--  ▲▲▲ FIN DES LIGNES ÉCRITES ▲▲▲

--  L'Emblème du Général, pour Scalproie (29 décembre).
insert into objet (id, slug, nom, famille, prix, en_vente)
overriding system value values (990144, 'leaders-crest', 'Emblème du Général', 'tenu', 15000, true)
on conflict (id) do update
  set slug = excluded.slug, nom = excluded.nom, famille = excluded.famille,
      prix = excluded.prix, en_vente = excluded.en_vente;

--  LA MÉTÉORITE QUITTE LA BOUTIQUE : la 0198 la mettait en vente pour
--  une évolution de Barpau qui n'existe pas (un numéro d'objet décalé
--  chez PokéAPI). Elle reste un objet connu, elle ne se vend plus.
update objet set en_vente = false where id = 990126;

-- ── 7 · ce qui manque, avec la forme, la nature et l'objet tenu ─────
--  repart de la 0198
create or replace function evolution_manque(p_pokemon uuid, p_chemin bigint) returns text as $$
declare
  v_pk  pokemon%rowtype;
  v_ch  evolution_possible%rowtype;
  v_h   integer := extract(hour from now() at time zone 'Europe/Paris')::integer;
  v_apr smallint;
begin
  select * into v_pk from pokemon where id = p_pokemon;
  select * into v_ch from evolution_possible where id = p_chemin;
  if v_pk.id is null or v_ch.id is null or v_ch.de_espece <> v_pk.espece_id then
    return 'PAS_CE_CHEMIN';
  end if;
  if v_ch.par = 'special' then return 'SPECIAL'; end if;
  if v_ch.par = 'echange' then return 'ECHANGE'; end if;

  --  LE SEXE D'ABORD : un Cheniti mâle ne deviendra jamais Cheniselle,
  --  et le lui dire avant le niveau évite de le faire attendre pour rien.
  if v_ch.sexe is not null and coalesce(v_pk.sexe, '') <> v_ch.sexe then
    return 'SEXE';
  end if;
  --  LA FORME ET LA NATURE, pour la même raison : elles ne changeront
  --  pas. Une nature inconnue laisse les deux chemins de Toxizap ouverts.
  if v_ch.forme is not null and coalesce(v_pk.forme, '') <> v_ch.forme then
    return 'FORME';
  end if;
  if v_ch.nature is not null and v_pk.nature is not null
     and nature_de_salarsen(v_pk.nature) <> v_ch.nature then
    return 'NATURE';
  end if;

  --  UN NIVEAU NUL AVEC UN COMPAGNON n'exige aucun niveau (Babimanta).
  if v_ch.par = 'niveau'
     and not (v_ch.niveau is null and (v_ch.avec_espece is not null or v_ch.avec_type is not null))
     and v_pk.niveau < coalesce(v_ch.niveau, 101) then
    return 'NIVEAU';
  end if;
  --  UN NIVEAU PEUT DEMANDER UN OBJET TENU (Scalproie, Emblème du Général).
  if v_ch.par = 'niveau' and v_ch.objet_id is not null
     and v_pk.objet_tenu is distinct from v_ch.objet_id then
    return 'OBJET_TENU';
  end if;
  if v_ch.par = 'objet' then
    if v_ch.objet_id is null then return 'OBJET_INCONNU'; end if;
    if not exists (select 1 from sac where joueur_id = v_pk.joueur_id
                     and objet_id = v_ch.objet_id and quantite > 0) then
      return 'OBJET';
    end if;
  end if;
  if v_ch.par = 'bonheur' then
    if v_pk.etoiles < 5 then return 'ETOILES'; end if;
    if v_pk.bonheur_au_niveau is null or v_pk.niveau <= v_pk.bonheur_au_niveau then
      return 'NIVEAU_DE_PLUS';
    end if;
  end if;
  if v_ch.attaque_de_type is not null then
    if not exists (select 1 from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
                    where pc.pokemon_id = v_pk.id
                      and sans_accent(c.type) = sans_accent(v_ch.attaque_de_type)) then
      return 'ATTAQUE_DE_TYPE';
    end if;
  end if;
  if v_ch.par = 'attaque' then
    select pc.apprise_au_niveau into v_apr
      from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
     where pc.pokemon_id = v_pk.id and sans_accent(c.nom) = sans_accent(v_ch.attaque)
     limit 1;
    if not found then return 'ATTAQUE'; end if;
    if v_apr is null or v_pk.niveau <= v_apr then return 'NIVEAU_DE_PLUS'; end if;
  end if;
  --  LE COMPAGNON, dans tout ce que le personnage possède, sauf lui.
  if v_ch.avec_espece is not null and not exists (
       select 1 from pokemon k where k.joueur_id = v_pk.joueur_id and k.id <> v_pk.id
                                 and k.espece_id = v_ch.avec_espece) then
    return 'COMPAGNON';
  end if;
  if v_ch.avec_type is not null and not exists (
       select 1 from pokemon k join espece s on s.id = k.espece_id
        where k.joueur_id = v_pk.joueur_id and k.id <> v_pk.id
          and exists (select 1 from unnest(s.types) t
                       where sans_accent(lower(t)) = sans_accent(lower(v_ch.avec_type)))) then
    return 'COMPAGNON_DE_TYPE';
  end if;
  if v_ch.moment = 'nuit' and not (v_h >= 20 or v_h < 6) then return 'NUIT'; end if;
  if v_ch.moment = 'jour' and (v_h >= 20 or v_h < 6) then return 'JOUR'; end if;
  return null;
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 8 · ce que le carnet lit d'un Pokémon : forme, nature, apparence ─
--  repart de la 0198
create or replace function evolutions_du_pokemon(p jsonb) returns jsonb as $$
declare
  v_pk pokemon%rowtype;
begin
  select * into v_pk from pokemon
   where id = nullif(p->>'pokemonId', '')::uuid and joueur_id in (select mes_joueurs());
  if not found then raise exception 'POKEMON_PAS_A_MOI'; end if;
  return jsonb_build_object(
    'empeche', evolution_empeche(v_pk.id),
    'objetTenu', v_pk.objet_tenu,
    'objetTenuNom', (select nom from objet where id = v_pk.objet_tenu),
    'forme', v_pk.forme,
    'formeNom', (select nom from forme_possible
                  where espece_id = v_pk.espece_id and forme = v_pk.forme),
    'chemins', coalesce((
      select jsonb_agg(jsonb_build_object(
               'chemin', e.id, 'vers', e.vers_espece, 'nom', s.nom_fr, 'par', e.par,
               'niveau', e.niveau, 'objetId', e.objet_id, 'objet', o.nom,
               'attaque', e.attaque, 'attaqueDeType', e.attaque_de_type, 'moment', e.moment,
               'sexe', e.sexe, 'avecEspece', e.avec_espece,
               'avecEspeceNom', (select nom_fr from espece where id = e.avec_espece),
               'avecType', e.avec_type,
               'forme', e.forme,
               'formeNom', (select f.nom from forme_possible f
                             where f.espece_id = e.de_espece and f.forme = e.forme),
               'nature', e.nature,
               'manque', evolution_manque(v_pk.id, e.id)) order by e.vers_espece, e.id)
        from evolution_possible e
        left join espece s on s.id = e.vers_espece
        left join objet o on o.id = e.objet_id
       where e.de_espece = v_pk.espece_id and s.id is not null), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;
