-- ════════════════════════════════════════════════════════════════════
--  0122 — les capacités se gèrent
--
--  « Puis la gestion des capacités » — Callista, 14 décembre, suivi de
--  quatre choix le lendemain : oublier, réordonner, voir ce qui arrive
--  plus tard, et rendre les capacités en attente plus visibles.
--
--  ── CE QUI EXISTAIT DÉJÀ, ET POURQUOI ÇA NE SUFFISAIT PAS ───────────
--
--  L'APPRENTISSAGE est complet depuis la 0087, élargi par la 0090 :
--  `apprendre_en_montant` pose les capacités en attente quand le niveau
--  monte, `apprendre_une_capacite` les range dans une des quatre cases,
--  et `utiliser_une_ct` fait la même chose depuis le sac.
--
--  LA GESTION N'EXISTAIT PAS. Une fois les quatre cases pleines, un
--  joueur ne pouvait plus RIEN faire d'elles : pas libérer une case
--  sans apprendre à la place, pas changer l'ordre, pas savoir ce que
--  son pokémon apprendrait au niveau suivant. Les capacités n'étaient
--  qu'un sens unique.
--
--  ── TROIS FONCTIONS, ET PAS UNE DE PLUS ─────────────────────────────
--
--  · `oublier_une_capacite` libère une case.
--  · `deplacer_une_capacite` change l'ordre — ET ÉCHANGE quand la case
--    visée est prise, exactement comme `ranger` le fait pour les
--    pokémons. Un joueur qui sait déjà déplacer un pokémon dans ses
--    boîtes n'a pas une seconde règle à apprendre.
--  · `capacites_a_venir` lit ce que l'espèce apprend et à quel niveau.
--
--  LE QUATRIÈME CHOIX — rendre les capacités en attente plus visibles —
--  N'A BESOIN D'AUCUN SQL. `carnet_interieur` rend déjà `enAttente` par
--  pokémon depuis la 0087 ; c'est l'écran qui ne s'en servait que dans
--  le panneau de détail. Ajouter une fonction pour ça aurait été une
--  requête de plus pour une donnée déjà là.
--
--  ── POURQUOI LA DERNIÈRE CAPACITÉ NE S'OUBLIE PAS ───────────────────
--
--  Un pokémon sans aucune attaque ne peut pas combattre, et le combat
--  (0061) ne sait pas quoi faire d'une équipe vide de capacités : il
--  choisirait parmi rien. Les jeux refusent exactement pareil, et pour
--  la même raison — ce n'est pas une politesse d'écran, c'est une règle
--  de jeu, donc elle est ici.
--
--  ON NE LA DÉDUIT PAS DE L'ÉCRAN. Un joueur qui bricole un appel ne
--  passe pas par nos boutons ; « un appel bricolé ne passe pas » est la
--  règle du projet depuis la 0008.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · oublier une capacité ────────────────────────────────────────
--
--  ELLE PREND UNE POSITION, PAS UNE CAPACITÉ. Les deux désignent la
--  même ligne — `pokemon_capacite_une_fois` garantit qu'une capacité
--  n'est qu'une fois sur un pokémon — mais c'est une CASE que le joueur
--  montre du doigt quand il veut faire de la place, et une position ne
--  peut pas désigner la case d'un autre pokémon par erreur.
--
--  ELLE REND CE QUI A ÉTÉ OUBLIÉ, nom compris : l'écran dit « Charge a
--  été oubliée » plutôt que « c'est fait ». C'est la règle de
--  `renommer_un_pokemon` et de l'accusé des boîtes — on nomme le
--  résultat, pas le geste.
create or replace function oublier_une_capacite(p jsonb)
returns jsonb as $$
declare
  v_pokemon  uuid     := (p ->> 'pokemonId')::uuid;
  v_place    smallint := (p ->> 'position')::smallint;
  v_capacite integer;
  v_nom      text;
  v_combien  integer;
begin
  if v_pokemon is null or v_place is null then
    raise exception 'OUBLI_PARAMETRES_MANQUANTS';
  end if;
  if v_place < 1 or v_place > 4 then
    raise exception 'CASE_HORS_BORNES';
  end if;

  perform 1 from pokemon
   where id = v_pokemon and joueur_id in (select mes_joueurs());
  if not found then
    raise exception 'POKEMON_PAS_A_MOI';
  end if;

  --  LE VERROU PORTE SUR LES QUATRE CASES, pas sur la seule qu'on
  --  vide : le comptage juste en dessous décide d'un refus, et deux
  --  oublis simultanés pourraient sinon passer le test chacun de son
  --  côté et laisser le pokémon sans rien.
  --
  --  EN DEUX TEMPS, ET PAS EN UN : `select count(*) … for update` est
  --  refusé par PostgreSQL — « FOR UPDATE is not allowed with
  --  aggregate functions ». On verrouille les lignes, puis on les
  --  compte ; le verrou tient jusqu'à la fin de la transaction, donc
  --  le compte est pris sous protection.
  perform 1 from pokemon_capacite where pokemon_id = v_pokemon for update;
  select count(*) into v_combien
    from pokemon_capacite where pokemon_id = v_pokemon;

  select pc.capacite_id, c.nom into v_capacite, v_nom
    from pokemon_capacite pc
    join capacite c on c.id = pc.capacite_id
   where pc.pokemon_id = v_pokemon and pc.position = v_place;
  if not found then
    --  UNE CASE DÉJÀ VIDE N'EST PAS UNE ERREUR : deux clics sur le même
    --  bouton ne doivent pas faire crier. On le dit, et on ne touche à
    --  rien — même forme que `DEJA_CONNUE` dans `apprendre_une_capacite`.
    return jsonb_build_object('oublie', false, 'raison', 'CASE_DEJA_VIDE');
  end if;

  if v_combien <= 1 then
    raise exception 'DERNIERE_CAPACITE';
  end if;

  delete from pokemon_capacite
   where pokemon_id = v_pokemon and position = v_place;

  return jsonb_build_object(
    'oublie', true, 'capaciteId', v_capacite, 'nom', v_nom, 'position', v_place
  );
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function oublier_une_capacite(jsonb) from public;
grant execute on function oublier_une_capacite(jsonb) to authenticated;

comment on function oublier_une_capacite(jsonb) is
  'Libère une des quatre cases et rend la capacité oubliée avec son '
  'nom. Refuse la DERNIÈRE : un pokémon sans attaque ne peut pas '
  'combattre. Une case déjà vide n''est pas une erreur (0122).';

-- ── 2 · changer l'ordre des quatre cases ────────────────────────────
--
--  ── POURQUOI UN ÉCHANGE ET PAS UN DÉCALAGE ──────────────────────────
--
--  `ranger` échange depuis la 0035 : on dépose un pokémon sur une case
--  prise, les deux permutent. Décaler les autres d'un cran serait un
--  second comportement à apprendre pour un geste identique à l'œil.
--
--  ── LE DÉTOUR PAR UNE SUPPRESSION, ET POURQUOI IL EST OBLIGÉ ────────
--
--  La clé primaire est `(pokemon_id, position)`, et la contrainte dit
--  `position between 1 and 4` : il n'y a AUCUNE position de parking.
--  Un `update` qui pose la première sur la seconde violerait la clé
--  avant d'avoir bougé la seconde, et aucune des deux colonnes n'est
--  `deferrable`.
--
--  On lit les deux, on supprime, on réinsère. Le tout dans une
--  fonction, donc dans une seule transaction : il n'existe aucun
--  instant où un lecteur verrait le pokémon amputé de ses capacités.
create or replace function deplacer_une_capacite(p jsonb)
returns jsonb as $$
declare
  v_pokemon uuid     := (p ->> 'pokemonId')::uuid;
  v_de      smallint := (p ->> 'de')::smallint;
  v_vers    smallint := (p ->> 'vers')::smallint;
  v_source  integer;
  v_cible   integer;
begin
  if v_pokemon is null or v_de is null or v_vers is null then
    raise exception 'DEPLACEMENT_PARAMETRES_MANQUANTS';
  end if;
  if v_de < 1 or v_de > 4 or v_vers < 1 or v_vers > 4 then
    raise exception 'CASE_HORS_BORNES';
  end if;

  perform 1 from pokemon
   where id = v_pokemon and joueur_id in (select mes_joueurs());
  if not found then
    raise exception 'POKEMON_PAS_A_MOI';
  end if;

  --  RIEN À FAIRE : on ne touche pas la base pour un déplacement nul.
  --  Même précaution que `ranger` et que `renommer_un_pokemon`.
  if v_de = v_vers then
    return jsonb_build_object('deplace', false, 'echange', false);
  end if;

  --  LES DEUX CASES SOUS VERROU AVANT DE LIRE QUOI QUE CE SOIT.
  perform 1 from pokemon_capacite
   where pokemon_id = v_pokemon and position in (v_de, v_vers) for update;

  select capacite_id into v_source
    from pokemon_capacite where pokemon_id = v_pokemon and position = v_de;
  if v_source is null then
    raise exception 'CASE_DE_DEPART_VIDE';
  end if;

  select capacite_id into v_cible
    from pokemon_capacite where pokemon_id = v_pokemon and position = v_vers;

  delete from pokemon_capacite
   where pokemon_id = v_pokemon and position in (v_de, v_vers);

  insert into pokemon_capacite (pokemon_id, position, capacite_id)
    values (v_pokemon, v_vers, v_source);
  if v_cible is not null then
    insert into pokemon_capacite (pokemon_id, position, capacite_id)
      values (v_pokemon, v_de, v_cible);
  end if;

  return jsonb_build_object('deplace', true, 'echange', v_cible is not null);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function deplacer_une_capacite(jsonb) from public;
grant execute on function deplacer_une_capacite(jsonb) to authenticated;

comment on function deplacer_une_capacite(jsonb) is
  'Change une capacité de case. Si la case visée est prise, les deux '
  'ÉCHANGENT — comme `ranger` pour les pokémons. Passe par une '
  'suppression parce que la clé primaire porte la position et qu''il '
  'n''existe pas de case de parking (0122).';

-- ── 3 · ce que l'espèce apprendra ───────────────────────────────────
--
--  ── POURQUOI UNE FONCTION ET PAS UN FICHIER DU DÉPÔT ────────────────
--
--  `data/capacites-par-espece.json` porte exactement cette liste, et le
--  navigateur lit déjà plusieurs fichiers du dépôt — ç'aurait été le
--  chemin habituel. Il pèse 403 ko. Le faire charger à chaque ouverture
--  du carnet, sur un téléphone, pour une liste d'une douzaine de lignes
--  qu'on regarde une fois, n'est pas un marché raisonnable.
--
--  La base a la même donnée dans `espece_capacite`, indexée par espèce,
--  et elle peut en plus dire ce que CE pokémon connaît déjà — ce qu'un
--  fichier ne saura jamais.
--
--  ── ELLE PART DU POKÉMON, PAS DE L'ESPÈCE ───────────────────────────
--
--  Parce que la question du joueur n'est pas « que peut apprendre un
--  Lilia » mais « que va apprendre LE MIEN ». Chaque ligne porte donc
--  son état : déjà connue, en attente d'une case, ou à venir.
--
--  ET ELLE RENVOIE TOUT, passé compris. Une capacité de niveau 3 qu'on
--  a laissé passer reste apprenable — `apprendre_une_capacite` vérifie
--  `niveau <= pokemon.niveau`, pas l'égalité. La masquer ferait croire
--  qu'elle est perdue.
create or replace function capacites_a_venir(p jsonb)
returns jsonb as $$
declare
  v_pokemon uuid := (p ->> 'pokemonId')::uuid;
  v_pok     record;
begin
  if v_pokemon is null then
    raise exception 'POKEMON_MANQUANT';
  end if;

  select pk.id, pk.espece_id, pk.niveau into v_pok
    from pokemon pk
   where pk.id = v_pokemon and pk.joueur_id in (select mes_joueurs());
  if not found then
    raise exception 'POKEMON_PAS_A_MOI';
  end if;

  /*  ── LE TRI PORTE SUR LES COLONNES, PAS SUR LE JSON ──────────────

      Première version : `order by ligne ->> 'niveau'`. L'opérateur
      `->>` rend du TEXTE, et le tri était donc alphabétique — 1, 10,
      15, 3, 40, 5. Un plan d'apprentissage dans cet ordre-là n'est pas
      un plan.

      Le contrôle qui aurait dû l'attraper ne regardait que la première
      ligne, et « 1 » arrive en tête dans les deux ordres. C'est le
      genre de contrôle qui rassure sans rien garantir.

      ON TRIE DONC SUR `ec.niveau` ET `c.nom`, qui sont des colonnes de
      vrai type. Le navigateur retrie de son côté — par action d'abord,
      parce que c'est l'ordre dans lequel on LIT une telle liste — mais
      une fonction ne doit pas rendre une suite fausse en comptant sur
      son appelant pour la réparer. */
  return coalesce((
    select jsonb_agg(ligne order by niveau_reel, nom_reel)
      from (
        select ec.niveau as niveau_reel, c.nom as nom_reel, jsonb_build_object(
          'capaciteId', c.id,
          'nom',        c.nom,
          'type',       c.type,
          'puissance',  c.puissance,
          'pp',         c.pp,
          'categorie',  c.categorie,
          'niveau',     ec.niveau,
          --  TROIS ÉTATS, ET ILS S'EXCLUENT. L'ordre du `case` est
          --  celui de la vérité : connue l'emporte sur en attente, et
          --  en attente sur à venir.
          'etat', case
            when exists (
              select 1 from pokemon_capacite pc
               where pc.pokemon_id = v_pok.id and pc.capacite_id = c.id
            ) then 'connue'
            when exists (
              select 1 from capacite_a_apprendre ca
               where ca.pokemon_id = v_pok.id and ca.capacite_id = c.id
            ) then 'en_attente'
            when ec.niveau <= v_pok.niveau then 'apprenable'
            else 'a_venir'
          end
        ) as ligne
        from espece_capacite ec
        join capacite c on c.id = ec.capacite_id
       where ec.espece_id = v_pok.espece_id
      ) t
  ), '[]'::jsonb);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function capacites_a_venir(jsonb) from public;
grant execute on function capacites_a_venir(jsonb) to authenticated;

comment on function capacites_a_venir(jsonb) is
  'Ce que l''espèce d''UN pokémon apprend par niveau, chaque ligne '
  'portant son état pour CE pokémon : connue, en_attente, apprenable '
  '(niveau atteint, jamais rangée) ou a_venir. Rend aussi le passé — '
  'une capacité ratée reste apprenable (0122).';
