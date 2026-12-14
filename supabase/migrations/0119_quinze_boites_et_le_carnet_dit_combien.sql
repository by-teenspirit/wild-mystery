-- ════════════════════════════════════════════════════════════════════
--  0119 · Quinze boîtes, et le carnet dit combien
--
--  « Fait une quinzaine de boîtes aussi, on risque d'avoir beaucoup de
--  pokémons + le taux de remplissage de chaque boîte » — 14 décembre.
--
--  ── CE QUI ÉTAIT EN ATTENTE DEPUIS LA 0005 ──────────────────────────
--
--  « Combien de boîtes par joueur n'est pas tranché : c'est une
--  décision de jeu (est-ce qu'on en gagne ? à quel palier ?). En
--  attendant, une boîte, et une colonne pour le jour où la réponse
--  arrive. » La réponse est arrivée : quinze, pour tout le monde.
--
--  LA COLONNE EXISTE DÉJÀ et accepte jusqu'à 32. Seule sa valeur par
--  défaut change, et les joueurs déjà liés sont remontés — sinon ils
--  resteraient à une boîte sans jamais savoir pourquoi.
--
--  ── LA CONTRAINTE DE `boite_no` DISAIT ENCORE TROIS ─────────────────
--
--  La 0019 l'a posée à `between 1 and 3` parce que la note de la
--  maquette parlait de trois boîtes. Elle devient 1..32, la même borne
--  que `joueur.boites` : une seule limite dans la base, et c'est celle
--  de la colonne qui compte.
--
--  POURQUOI PAS « 1 À joueur.boites » DANS LA CONTRAINTE : une
--  contrainte CHECK ne peut pas lire une autre table. C'est `ranger()`
--  qui tient cette règle-là, et elle la tient mieux — elle peut dire
--  BOITE_INCONNUE au lieu de laisser Postgres cracher le nom d'un
--  index.
--
--  ── ET LE CARNET DIT COMBIEN ────────────────────────────────────────
--
--  Le gabarit portait trois onglets écrits en dur. Quinze onglets
--  écrits à la main dans une page de 128 000 caractères, c'est une
--  page plus lourde et une vérité de plus à tenir d'accord avec la
--  base. `carnet()` rend donc le nombre, et le navigateur dessine.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · quinze boîtes pour tout le monde ────────────────────────────

alter table joueur alter column boites set default 15;

--  LES JOUEURS DÉJÀ LÀ. On ne touche qu'à ceux qui sont restés au
--  défaut d'origine : si le staff en a monté un à la main, son chiffre
--  est une décision, pas un oubli.
update joueur set boites = 15 where boites = 1;

comment on column joueur.boites is
  'Nombre de boîtes, quinze depuis la 0119. 30 places chacune '
  '(annexe 17). La colonne accepte jusqu''à 32 : en gagner reste '
  'possible sans migration.';

-- ── 2 · la contrainte suit ──────────────────────────────────────────

alter table pokemon drop constraint if exists pokemon_boite_no_check;

do $$ begin
  alter table pokemon add constraint pokemon_boite_no_check
    check (boite_no between 1 and 32);
exception when duplicate_object then null; end $$;

comment on column pokemon.boite_no is
  'La boîte, de 1 à 32 (0119). Ignoré quand `emplacement` vaut '
  '''equipe'' : l''équipe a ses six places, portées par `position`. '
  'Combien de boîtes un joueur a VRAIMENT est dans `joueur.boites`, '
  'et c''est `ranger()` qui le fait respecter.';

-- ── 3 · `ranger()` borne à ce que le joueur a ───────────────────────
--
--  ELLE DISAIT ENCORE « 1 À 3 ». Avec quinze boîtes, le joueur aurait
--  reçu BOITE_INCONNUE sur sa boîte 4 — et le navigateur, lui, aurait
--  dessiné l'onglet. Le reste de la fonction ne bouge pas d'une ligne :
--  l'échange, la règle de la pension et le déplacement nul sont ceux de
--  la 0035.
create or replace function ranger(p jsonb) returns jsonb as $$
declare
  v_pokemon  pokemon%rowtype;
  v_occupant pokemon%rowtype;
  v_ou       text     := p ->> 'emplacement';
  v_boite    smallint := coalesce((p ->> 'boiteNo')::smallint, 1);
  v_place    smallint := (p ->> 'position')::smallint;
begin
  select * into v_pokemon
    from pokemon
   where id = (p ->> 'pokemonId')::uuid
     and joueur_id in (select mes_joueurs())
     for update;
  if not found then
    raise exception 'PAS_TON_POKEMON';
  end if;

  --  ── LA DESTINATION DOIT AVOIR UN SENS ───────────────────────────
  if v_ou not in ('equipe', 'boite') then
    raise exception 'DESTINATION_INCONNUE';
  end if;
  if v_ou = 'equipe' and (v_place is null or v_place not between 1 and 6) then
    raise exception 'PLACE_HORS_EQUIPE';
  end if;
  if v_ou = 'boite' then
    --  LA BORNE EST CELLE DU JOUEUR, pas une constante (0119). Elle
    --  valait « 1 à 3 » depuis la 0035 ; avec quinze boîtes, la
    --  quatrième aurait été refusée alors que l'écran l'affichait.
    if v_boite < 1 or v_boite > (
      select j.boites from joueur j where j.id = v_pokemon.joueur_id
    ) then
      raise exception 'BOITE_INCONNUE';
    end if;
    if v_place is null or v_place not between 1 and cases_par_boite() then
      raise exception 'PLACE_HORS_BOITE';
    end if;
  end if;

  --  ── UN POKÉMON EN PENSION NE BOUGE PAS ──────────────────────────
  --
  --  Il reste visible à sa place, en transparence : « il occupe la
  --  place tant qu'il n'est pas récupéré, c'est plus clair que de le
  --  faire disparaître ». Le laisser déplacer ferait pire que
  --  l'inverse — `rendre_pension` le remettrait à une place prise.
  if exists (
    select 1 from pension
     where pokemon_id = v_pokemon.id and recupere_le is null
  ) then
    raise exception 'EN_PENSION';
  end if;

  --  Rien à faire : on ne touche pas la base pour un déplacement nul.
  if v_pokemon.emplacement = v_ou and coalesce(v_pokemon.position, 0) = coalesce(v_place, 0)
     and (v_ou <> 'boite' or v_pokemon.boite_no = v_boite) then
    return jsonb_build_object('range', false, 'echange', false);
  end if;

  --  ── LA CASE VISÉE EST-ELLE PRISE ? ──────────────────────────────
  select * into v_occupant
    from pokemon
   where joueur_id = v_pokemon.joueur_id
     and emplacement = v_ou
     and position = v_place
     and (v_ou <> 'boite' or boite_no = v_boite)
     and id <> v_pokemon.id
     for update;

  if found then
    --  CELUI QU'ON BOUSCULE EST SOUMIS À LA MÊME RÈGLE. Sans ce
    --  contrôle, on sortirait de l'équipe un Pokémon en pension en
    --  posant simplement un autre sur sa case.
    if exists (
      select 1 from pension
       where pokemon_id = v_occupant.id and recupere_le is null
    ) then
      raise exception 'CASE_EN_PENSION';
    end if;

    --  L'ÉCHANGE PASSE PAR UNE PLACE NULLE. Les index uniques
    --  refuseraient les deux écritures faites dans l'ordre naïf :
    --  pendant un instant les deux Pokémon occuperaient la même case.
    --  `position` est nullable exprès depuis la `0001`.
    update pokemon set position = null where id = v_occupant.id;
    update pokemon
       set emplacement = v_ou,
           boite_no    = case when v_ou = 'boite' then v_boite else boite_no end,
           position    = v_place
     where id = v_pokemon.id;
    update pokemon
       set emplacement = v_pokemon.emplacement,
           boite_no    = v_pokemon.boite_no,
           position    = v_pokemon.position
     where id = v_occupant.id;
    return jsonb_build_object('range', true, 'echange', true);
  end if;

  update pokemon
     set emplacement = v_ou,
         boite_no    = case when v_ou = 'boite' then v_boite else boite_no end,
         position    = v_place
   where id = v_pokemon.id;

  return jsonb_build_object('range', true, 'echange', false);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function ranger(jsonb) from public;
grant execute on function ranger(jsonb) to authenticated;

comment on function ranger(jsonb) is
  'Le seul chemin pour déplacer un Pokémon : six places d''équipe, une '
  'case occupée à la fois (elle ÉCHANGE), un Pokémon en pension ne '
  'bouge pas, et la boîte visée doit exister pour CE joueur (0119).';

-- ── 4 · le carnet rend le nombre de boîtes ──────────────────────────
create or replace function carnet_interieur(p_joueur uuid)
returns jsonb as $$
declare
  v_joueur uuid := p_joueur;
begin
  return jsonb_build_object(
    --  LE DRESSEUR. Ni `cle_de_carnet` ni `jeton` : voir la 0026.
    'dresseur', (
      select jsonb_build_object(
        'joueurId',    j.id,
        'forumUserId', j.forum_user_id,
        'pseudo',      j.pseudo,
        'groupe',      j.groupe,
        --  LA LIGNE DE LA 0084. Elle vaut `null` tant que le staff ne
        --  l'a pas posée, et le script ne montre alors aucun cadre :
        --  un disque vide vaut moins que rien.
        'avatar',      j.avatar,
        'palier',      j.palier,
        --  COMBIEN DE BOÎTES IL A (0119). Le navigateur dessinait trois
        --  onglets écrits en dur dans le gabarit ; il les tire
        --  maintenant d'ici, donc le jour où une boîte se gagne, rien
        --  à recoller dans la page.
        'boites',      j.boites,
        'pokedollars', j.pokedollars,
        'lieLe',       j.lie_le
      ) from joueur j where j.id = v_joueur
    ),

    --  L'ÉQUIPE ET LES BOÎTES, dans la même liste. Les séparer en deux
    --  requêtes obligerait le navigateur à les recoller, et il les
    --  affiche déjà dans la même grille.
    --
    --  `enPension` se lit dans `pension`, PAS dans `emplacement` : le
    --  pokémon garde sa place pendant le dépôt (voir la 0026).
    'pokemon', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',          k.id,
        'especeId',    k.espece_id,
        'surnom',      k.surnom,
        'niveau',      k.niveau,
        'xp',          k.xp,
        'sexe',        k.sexe,
        'obscur',      k.obscur,
        'etoiles',     k.etoiles,
        'emplacement', k.emplacement,
        'boite',       case when k.emplacement = 'equipe' then 0 else k.boite_no end,
        'place',       k.position,
        'captureLe',   k.capture_le,
        'captureDans', k.capture_dans,
        'enPension',   exists (
          select 1 from pension s
           where s.pokemon_id = k.id and s.recupere_le is null
        )
      ) order by
        case k.emplacement when 'equipe' then 0 else 1 end,
        k.boite_no,
        k.position nulls last)
      from pokemon k where k.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  LA PENSION. Ce que le dépôt doit dire, et rien de plus : quel
    --  pokémon, chez qui, depuis quand, pour combien.
    'pension', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',            s.id,
        'pokemonId',     s.pokemon_id,
        'gerantId',      s.gerant_id,
        'deposeLe',      s.depose_le,
        'niveauAuDepot', s.niveau_au_depot,
        'tarif',         s.tarif
      ) order by s.depose_le)
      from pension s
       where s.joueur_id = v_joueur and s.recupere_le is null
    ), '[]'::jsonb),

    'badges', coalesce((
      select jsonb_agg(jsonb_build_object('arene', b.arene, 'obtenuLe', b.obtenu_le)
             order by b.obtenu_le)
      from badge b where b.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  LE SAC. La note l'appelle `inventaire` ; c'est la table `sac`,
    --  sous un autre nom. On n'a rien renommé : une table qui change de
    --  nom casse tout ce qui la lisait, pour un mot.
    --
    --  Les lignes à zéro ne sortent pas : un objet entièrement dépensé
    --  n'est plus dans le sac, et le laisser à 0 afficherait une case
    --  vide que personne ne sait lire.
    'sac', coalesce((
      select jsonb_agg(jsonb_build_object('objetId', a.objet_id, 'quantite', a.quantite)
             order by a.objet_id)
      from sac a where a.joueur_id = v_joueur and a.quantite > 0
    ), '[]'::jsonb),

    'pokedex', coalesce((
      select jsonb_agg(jsonb_build_object(
        'especeId',  d.espece_id,
        'croiseLe',  d.croise_le,
        'attrapeLe', d.attrape_le,
        'fois',      d.fois
      ) order by d.espece_id)
      from pokedex d where d.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  LE DERNIER JET RESTE RENDU, MÊME SI LE CARNET NE L'AFFICHE PLUS.
    --  « Retire ceci : Le dernier jet » — 1er décembre — a retiré le
    --  BLOC de la page, pas la preuve : « vérifier un jet » rejoue
    --  toujours n'importe quel code, et le contrat de `carnet()` le
    --  vérifie. Enlever la clé ici casserait ce test pour un gain nul.
    'dernierJet', (
      select jsonb_build_object(
        'messageId', r.message_id,
        'sujetId',   r.sujet_id,
        'type',      r.type,
        'charge',    r.charge,
        'code',      r.code,
        'creeLe',    r.cree_le
      )
      from registre r
       where r.joueur_id = v_joueur
       order by r.cree_le desc, r.message_id desc
       limit 1
    )
  );
end $$ language plpgsql security definer set search_path = public;

--  LES MÊMES DROITS QU'À LA 0026, REPOSÉS : `create or replace` les
--  garde, mais les réécrire rend la migration lisible seule et
--  rejouable sur une base neuve dans n'importe quel ordre.
revoke all on function carnet_interieur(uuid) from public;
revoke all on function carnet_interieur(uuid) from anon, authenticated;
grant execute on function carnet_interieur(uuid) to service_role;

comment on function carnet_interieur(uuid) is
  'Le carnet entier, à partir du seul identifiant de joueur : dresseur '
  '(avatar compris depuis la 0084), équipe et boîtes, pension, badges, '
  'sac, Pokédex et dernier jet. Fermée à anon et authenticated — ce '
  'sont carnet(cle) et carnet_du_compte qui décident qui a le droit.';

notify pgrst, 'reload schema';
