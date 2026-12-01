-- ════════════════════════════════════════════════════════════════════
--  0087 · Apprendre en montant de niveau
--
--  « Normalement, on a une liste d'attaque pour chaque pokémon en
--  fonction de son niveau. » — 1er décembre, puis « fais ce qu'il faut
--  pour rajouter ce que je t'ai demandé pour les attaques ».
--
--  ── LA MOITIÉ QUI MANQUAIT ──────────────────────────────────────────
--
--  La liste EXISTE : `espece_capacite` porte 7 706 apprentissages avec
--  le niveau de chacun, dérivés de PokéAPI (0044). Et
--  `capacites_de_depart` donne bien les QUATRE DERNIÈRES apprises au
--  niveau du Pokémon — la règle des jeux.
--
--  MAIS ELLE N'EST APPELÉE QU'À TROIS MOMENTS : la dotation du starter,
--  la capture, et le tirage du sauvage en combat. `monter_niveaux`
--  (0002) fait monter `niveau` dans une boucle et ne touche JAMAIS à
--  `pokemon_capacite`. Un starter niveau 5 qui atteint le niveau 30 se
--  bat encore avec ses capacités de niveau 5.
--
--  ── CE QU'ON NE FAIT PAS, ET C'EST LE CŒUR DE CETTE MIGRATION ───────
--
--  ON N'OUBLIE JAMAIS UNE CAPACITÉ À LA PLACE DU JOUEUR.
--
--  Dans les jeux, quand les quatre cases sont prises, le jeu DEMANDE
--  laquelle remplacer. Ici personne n'est là pour répondre : la montée
--  de niveau arrive à la clôture d'un sujet, parfois la nuit, parfois
--  pour cinq niveaux d'un coup. Choisir à sa place détruirait un jeu de
--  capacités que le joueur a peut-être composé exprès — et une
--  destruction silencieuse ne se répare pas, parce qu'on ne sait plus
--  ce qu'il y avait avant.
--
--  Alors :
--
--    · s'il reste une case libre, la capacité s'y installe ;
--    · sinon elle entre en ATTENTE, dans `capacite_a_apprendre`, et le
--      joueur choisit depuis son carnet.
--
--  C'est plus lent qu'un remplacement automatique, et c'est le but :
--  rien ne se perd sans un clic.
--
--  ── ET ON N'APPREND PAS DEUX FOIS LA MÊME ───────────────────────────
--
--  Deux clôtures qui feraient monter le même Pokémon du même niveau ne
--  doivent pas doubler ses capacités, et une capacité déjà connue ne
--  doit pas revenir en attente. Les deux gardes sont dans la fonction,
--  et la clé primaire de la table d'attente les double.
--
--  ── LES CAPACITÉS DE STATUT N'Y SONT PAS, ET CE N'EST PAS UN OUBLI ──
--
--  `capacite` ne contient que les 374 capacités OFFENSIVES : son
--  commentaire le dit depuis la 0044 — « le combat résout des dégâts,
--  et un bouton qui n'agit pas est un défaut ». `espece_capacite` ne
--  référence donc que celles-là, et c'est tout ce qui peut s'apprendre
--  ici. Rien à vérifier en plus : la clé étrangère s'en charge.
-- ════════════════════════════════════════════════════════════════════

--  ── 1 · CE QU'UN POKÉMON POURRAIT APPRENDRE ────────────────────────
--
--  UNE LIGNE PAR CAPACITÉ EN ATTENTE, et la clé primaire empêche le
--  doublon : deux montées qui proposeraient la même capacité ne font
--  qu'une proposition.
--
--  `propose_le` SERT À L'ORDRE D'AFFICHAGE, pas à une péremption : une
--  capacité proposée il y a six mois s'apprend encore. Un jeu de rôle
--  n'a pas de raison de faire expirer ça.
create table if not exists capacite_a_apprendre (
  pokemon_id  uuid     not null references pokemon(id) on delete cascade,
  capacite_id integer  not null references capacite(id) on delete cascade,
  --  LE NIVEAU AUQUEL ELLE EST VENUE. Il s'affiche — « apprise au
  --  niveau 24 » — et il explique au joueur d'où elle sort.
  niveau      smallint not null check (niveau between 1 and 100),
  propose_le  timestamptz not null default now(),
  primary key (pokemon_id, capacite_id)
);

comment on table capacite_a_apprendre is
  'Les capacités qu''un Pokémon a atteintes en montant de niveau alors '
  'que ses quatre cases étaient prises. Le joueur choisit laquelle '
  'remplacer, depuis son carnet. ON N''OUBLIE JAMAIS UNE CAPACITÉ À SA '
  'PLACE : une destruction silencieuse ne se répare pas.';

alter table capacite_a_apprendre enable row level security;

--  LA MÊME POLITIQUE QUE LE RESTE DU CARNET (0029) : chacun voit les
--  propositions de SES Pokémon, et de personne d'autre.
drop policy if exists "chacun voit ce que ses pokemon peuvent apprendre" on capacite_a_apprendre;
create policy "chacun voit ce que ses pokemon peuvent apprendre" on capacite_a_apprendre
  for select to authenticated
  using (pokemon_id in (select id from pokemon where joueur_id in (select mes_joueurs())));

grant select on capacite_a_apprendre to authenticated;

--  ── 2 · CE QUE LA MONTÉE APPREND ───────────────────────────────────
--
--  `security definer` PARCE QU'ELLE ÉCRIT POUR LE COMPTE DE LA CLÔTURE,
--  qui tourne déjà en `definer`. Elle n'est appelable que par elle :
--  aucun droit n'est donné à `anon` ni à `authenticated`.
create or replace function apprendre_en_montant(
  p_pokemon uuid,
  p_de smallint,
  p_a smallint
) returns integer as $$
declare
  v_espece  integer;
  v_cap     record;
  v_place   smallint;
  v_appris  integer := 0;
begin
  if p_pokemon is null or p_a is null or p_de is null or p_a <= p_de then
    return 0;
  end if;
  select espece_id into v_espece from pokemon where id = p_pokemon;
  if v_espece is null then return 0; end if;

  --  DANS L'ORDRE DES NIVEAUX, puis de l'identifiant : c'est celui de
  --  `capacites_de_depart`, et deux capacités du même niveau doivent
  --  toujours sortir dans le même ordre — « un tirage qui dépend de
  --  l'ordre de la table n'est pas un tirage, c'est une surprise ».
  for v_cap in
    select ec.capacite_id, ec.niveau
      from espece_capacite ec
     where ec.espece_id = v_espece
       and ec.niveau > p_de and ec.niveau <= p_a
     order by ec.niveau asc, ec.capacite_id asc
  loop
    --  DÉJÀ CONNUE : rien à faire, et surtout pas une proposition.
    if exists (
      select 1 from pokemon_capacite
       where pokemon_id = p_pokemon and capacite_id = v_cap.capacite_id
    ) then
      continue;
    end if;

    --  LA PREMIÈRE CASE LIBRE, de 1 à 4.
    select g into v_place
      from generate_series(1, 4) g
     where not exists (
       select 1 from pokemon_capacite
        where pokemon_id = p_pokemon and position = g
     )
     order by g
     limit 1;

    if v_place is not null then
      insert into pokemon_capacite (pokemon_id, position, capacite_id)
        values (p_pokemon, v_place, v_cap.capacite_id);
      v_appris := v_appris + 1;
    else
      --  QUATRE CASES PRISES : on propose, on ne remplace pas.
      insert into capacite_a_apprendre (pokemon_id, capacite_id, niveau)
        values (p_pokemon, v_cap.capacite_id, v_cap.niveau)
        on conflict (pokemon_id, capacite_id) do nothing;
    end if;
  end loop;

  return v_appris;
end $$ language plpgsql security definer set search_path = public;

revoke all on function apprendre_en_montant(uuid, smallint, smallint) from public;
revoke all on function apprendre_en_montant(uuid, smallint, smallint) from anon, authenticated;

comment on function apprendre_en_montant(uuid, smallint, smallint) is
  'Les capacités atteintes entre deux niveaux : posées dans les cases '
  'libres, mises en attente quand les quatre sont prises. N''oublie '
  'JAMAIS une capacité à la place du joueur. Appelée par '
  'monter_niveaux, et par personne d''autre.';

--  ── 3 · LA MONTÉE DE NIVEAU APPELLE L'APPRENTISSAGE ────────────────
--
--  Le corps vient de la 0002, inchangé sauf les deux lignes signalées :
--  on retient le niveau de DÉPART, et on apprend après avoir écrit le
--  nouveau niveau.
--
--  APRÈS L'`update`, ET PAS AVANT : `apprendre_en_montant` ne lit pas
--  le niveau, mais la lecture de `pokemon` qu'elle fait doit voir un
--  Pokémon cohérent. Et si l'`update` échouait, rien n'aurait été
--  appris pour un niveau qui n'a pas bougé.
create or replace function monter_niveaux(p_pokemon uuid) returns smallint as $$
declare
  p       record;
  gagnes  smallint := 0;
  --  LE NIVEAU DE DÉPART (0087). Sans lui, on ne sait pas quelles
  --  capacités ont été TRAVERSÉES : cinq niveaux d'un coup à la
  --  clôture, c'est parfois trois capacités.
  v_avant smallint;
begin
  select * into p from pokemon where id = p_pokemon for update;
  v_avant := p.niveau;
  while p.niveau < 100 and p.xp >= seuil((p.niveau + 1)::smallint) loop
    p.niveau := p.niveau + 1;
    gagnes := gagnes + 1;
  end loop;
  if gagnes > 0 then
    update pokemon set niveau = p.niveau where id = p_pokemon;
    --  LA LIGNE DE LA 0087.
    perform apprendre_en_montant(p_pokemon, v_avant, p.niveau);
  end if;
  return gagnes;
end $$ language plpgsql;

--  ── 4 · LE JOUEUR CHOISIT LAQUELLE REMPLACER ───────────────────────
--
--  « Donner à son pokémon s'il est apte ou non » — 1er décembre. C'est
--  cette fonction qui vérifie l'aptitude, et elle la lit dans
--  `espece_capacite` : la table le dit déjà pour les 955 espèces, il
--  n'y a rien à inventer.
--
--  TROIS CONTRÔLES, ET CHACUN SON DÉFAUT S'IL MANQUAIT :
--
--    1. le Pokémon est À MOI — sinon on recompose l'équipe d'un autre ;
--    2. l'espèce PEUT l'apprendre, au niveau qu'elle a — sinon un
--       Magicarpe lance Draco-Griffe ;
--    3. la capacité est bien EN ATTENTE pour ce Pokémon — sinon la
--       fonction devient « pose n'importe quelle capacité », et le
--       niveau requis ne veut plus rien dire.
--
--  LE TROISIÈME EST CELUI QUI TIENDRA LES CT. Une CT trouvée au sol
--  posera sa ligne d'attente, et ce sera le même geste pour le joueur —
--  même bouton, même fonction, même vérification d'aptitude. C'est pour
--  ça que l'attente est une TABLE et pas un calcul : elle est le
--  « droit d'apprendre », d'où qu'il vienne.
create or replace function apprendre_une_capacite(p jsonb)
returns jsonb as $$
declare
  v_pokemon  uuid     := (p->>'pokemonId')::uuid;
  v_capacite integer  := (p->>'capaciteId')::integer;
  v_place    smallint := (p->>'position')::smallint;
  v_pok      record;
  v_oubliee  integer;
begin
  if v_pokemon is null or v_capacite is null then
    raise exception 'APPRENTISSAGE_PARAMETRES_MANQUANTS';
  end if;

  select pk.id, pk.espece_id, pk.niveau into v_pok
    from pokemon pk
   where pk.id = v_pokemon and pk.joueur_id in (select mes_joueurs());
  if not found then
    raise exception 'POKEMON_PAS_A_MOI';
  end if;

  --  EN ATTENTE, ET PAS AUTRE CHOSE.
  if not exists (
    select 1 from capacite_a_apprendre
     where pokemon_id = v_pokemon and capacite_id = v_capacite
  ) then
    raise exception 'CAPACITE_PAS_EN_ATTENTE';
  end if;

  --  APTE, AU NIVEAU QU'IL A. La ligne d'attente ne suffit pas : un
  --  Pokémon peut avoir été échangé, ou l'attente venir d'une CT posée
  --  avant une évolution.
  if not exists (
    select 1 from espece_capacite
     where espece_id = v_pok.espece_id and capacite_id = v_capacite
       and niveau <= v_pok.niveau
  ) then
    raise exception 'PAS_APTE';
  end if;

  --  ── OÙ ELLE SE POSE ─────────────────────────────────────────────
  --
  --  SANS `position`, LA PREMIÈRE CASE LIBRE — et s'il n'y en a pas, on
  --  refuse plutôt que de choisir : c'est toute la règle de cette
  --  migration.
  if v_place is null then
    select g into v_place
      from generate_series(1, 4) g
     where not exists (
       select 1 from pokemon_capacite where pokemon_id = v_pokemon and position = g
     )
     order by g limit 1;
    if v_place is null then
      raise exception 'QUATRE_CASES_PRISES';
    end if;
  elsif v_place < 1 or v_place > 4 then
    raise exception 'CASE_HORS_BORNES';
  end if;

  --  DÉJÀ CONNUE : on retire la proposition et on ne touche à rien.
  --  Deux clics sur le même bouton ne doivent pas en effacer une autre.
  if exists (
    select 1 from pokemon_capacite
     where pokemon_id = v_pokemon and capacite_id = v_capacite
  ) then
    delete from capacite_a_apprendre
     where pokemon_id = v_pokemon and capacite_id = v_capacite;
    return jsonb_build_object('appris', false, 'raison', 'DEJA_CONNUE');
  end if;

  select capacite_id into v_oubliee
    from pokemon_capacite where pokemon_id = v_pokemon and position = v_place;

  insert into pokemon_capacite (pokemon_id, position, capacite_id)
    values (v_pokemon, v_place, v_capacite)
    on conflict (pokemon_id, position) do update set capacite_id = excluded.capacite_id;

  delete from capacite_a_apprendre
   where pokemon_id = v_pokemon and capacite_id = v_capacite;

  --  ON REND CE QUI A ÉTÉ OUBLIÉ, pour que la page puisse le dire :
  --  « Vive-Attaque a été remplacée par Tranche-Nuit ». Un
  --  remplacement muet laisse le joueur douter de ce qu'il a fait.
  return jsonb_build_object(
    'appris',   true,
    'position', v_place,
    'oubliee',  v_oubliee
  );
end $$ language plpgsql security definer set search_path = public;

revoke all on function apprendre_une_capacite(jsonb) from public;
grant execute on function apprendre_une_capacite(jsonb) to authenticated, service_role;

comment on function apprendre_une_capacite(jsonb) is
  'Pose une capacité EN ATTENTE dans une des quatre cases, et rend '
  'celle qui a été oubliée. Vérifie trois choses : le Pokémon est à '
  'moi, l''espèce peut l''apprendre à son niveau, et la capacité est '
  'bien en attente. Sans case libre et sans position, elle REFUSE — on '
  'n''oublie jamais une capacité à la place du joueur.';
