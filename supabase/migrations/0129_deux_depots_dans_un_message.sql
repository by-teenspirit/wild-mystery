-- ════════════════════════════════════════════════════════════════════
--  0129 · Deux dépôts dans un message
--
--  ── CE QUI S'EST PASSÉ ──────────────────────────────────────────────
--
--  18 décembre, message 15851 de t1028 : « Je souhaite déposer
--  2 pokémons en pension — Lilia, niveau 5. Kranidos, niveau 5. »
--
--  Lilia est en pension. Kranidos n'y est jamais arrivé. Aucune erreur
--  au journal, aucun refus posté, et le curseur du sujet est passé
--  à 15851 — donc le message ne sera jamais relu.
--
--  ── POURQUOI ────────────────────────────────────────────────────────
--
--  `confier_un_pokemon` commençait par :
--
--      select * into v_deja from pension where message_id = v_message;
--      if found then return ... 'raison', 'DEJA_LU' ...
--
--  Le premier dépôt du message écrit sa ligne. Le second appel, MÊME
--  MESSAGE, trouve la ligne du premier et répond `DEJA_LU`. Côté
--  relève, `DEJA_LU` veut dire « ce message est déjà traité, tout va
--  bien » : pas d'erreur, pas de refus, curseur qui avance.
--
--  LA RÈGLE ÉTAIT ÉCRITE EN MAJUSCULES DANS LA 0065, et l'index
--  s'appelait `pension_un_message` :
--
--      UN DÉPÔT PAR MESSAGE : la relève relit le même message quand un
--      passage échoue à mi-chemin, et sans ça le Pokémon partirait
--      deux fois.
--
--  J'ai construit « Max 2 par message » par-dessus — la planche à choix
--  multiple, `DEPOTS_PAR_MESSAGE_MAX = 2`, le message à deux lignes,
--  l'encart à deux cartes — sans lire cette ligne-là. Et aucun essai de
--  contrat ne posait deux dépôts dans un seul message : c'est le trou
--  qui a laissé passer le reste.
--
--  ── CE QUE CETTE MIGRATION CHANGE, ET CE QU'ELLE GARDE ──────────────
--
--  La protection contre le rejeu N'EST PAS LEVÉE, elle est précisée :
--  la clé passe de « le message » à « le message ET le Pokémon ».
--
--  · deux Pokémon dans un message  → deux lignes, deux clés distinctes
--  · le même message relu          → mêmes clés, `DEJA_LU`, rien de neuf
--
--  C'est exactement la garantie que le commentaire de la 0065 voulait :
--  qu'un Pokémon ne parte pas deux fois. Il la disait trop large.
-- ════════════════════════════════════════════════════════════════════

--  ── L'INDEX ─────────────────────────────────────────────────────────
--
--  On le remplace plutôt que d'en ajouter un : laisser l'ancien ferait
--  échouer le second dépôt sur une violation d'unicité, c'est-à-dire
--  une exception brutale au lieu d'un refus nommé.
drop index if exists pension_un_message;

create unique index if not exists pension_un_depot_par_message
  on pension (message_id, pokemon_id) where message_id is not null;

comment on index pension_un_depot_par_message is
  'Un Pokémon donné ne peut être déposé qu''une fois par message. '
  'Remplace pension_un_message (0065), qui n''autorisait qu''UN dépôt '
  'par message et faisait disparaître le second en silence (0129).';

--  ── LA FONCTION ─────────────────────────────────────────────────────
--
--  ── POURQUOI LE TEST RESTE AVANT LA RÉSOLUTION DU POKÉMON ───────────
--
--  La tentation était de descendre le test après `v_pokemon`, pour
--  n'avoir qu'un seul chemin. Ça casse le rejeu de l'ANCIENNE voie :
--  quand l'appel ne donne qu'une `position`, on retrouve le Pokémon par
--  `emplacement = 'equipe' and position = v_position` — et au rejeu il
--  n'est plus dans l'équipe, il est en pension. `v_pokemon` serait nul,
--  et la fonction répondrait `CASE_VIDE` au lieu de `DEJA_LU`.
--
--  C'EST POUR ÇA QUE LE TEST ÉTAIT EN PREMIER. Il avait une raison, et
--  elle tient toujours pour la voie par position — qui, elle, n'a
--  jamais pu porter deux dépôts.
--
--  Donc deux clés, selon ce que l'appel donne :
--  · `pokemonId` fourni (la planche depuis le 18 décembre) → message
--    ET Pokémon ;
--  · `position` seule (l'ancienne voie)                    → message.
create or replace function confier_un_pokemon(p jsonb)
returns jsonb as $$
declare
  v_sujet    integer := (p->>'sujetId')::integer;
  v_message  bigint  := (p->>'messageId')::bigint;
  v_joueur   uuid    := nullif(p->>'joueurId', '')::uuid;
  v_pokemon  uuid    := nullif(p->>'pokemonId', '')::uuid;
  v_position integer := nullif(p->>'position', '')::integer;
  v_g        pension_gerance%rowtype;
  v_pk       pokemon%rowtype;
  v_deja     pension%rowtype;
  v_id       uuid;
  v_nb       integer;
begin
  if v_sujet is null or v_message is null or v_joueur is null then
    raise exception 'confier_un_pokemon : paramètres manquants dans %', p::text;
  end if;

  if v_pokemon is not null then
    select * into v_deja from pension
     where message_id = v_message and pokemon_id = v_pokemon;
  else
    select * into v_deja from pension where message_id = v_message;
  end if;
  if found then
    return jsonb_build_object(
      'confie', false, 'raison', 'DEJA_LU', 'pensionId', v_deja.id
    );
  end if;

  if v_pokemon is null then
    if v_position is null then
      raise exception 'confier_un_pokemon : ni pokemonId ni position dans %', p::text;
    end if;
    select id into v_pokemon from pokemon
     where joueur_id = v_joueur and emplacement = 'equipe' and position = v_position;
    if v_pokemon is null then
      return jsonb_build_object(
        'confie', false, 'raison', 'CASE_VIDE', 'position', v_position);
    end if;
  end if;

  select * into v_g from pension_gerance
   where sujet_id = v_sujet and fermee_le is null;
  if not found then
    return jsonb_build_object('confie', false, 'raison', 'PAS_DE_PENSION_ICI');
  end if;
  if v_g.gerant_id is not null and v_g.gerant_id = v_joueur then
    return jsonb_build_object('confie', false, 'raison', 'C_EST_LA_TIENNE');
  end if;

  select * into v_pk from pokemon
   where id = v_pokemon and joueur_id = v_joueur for update;
  if not found then
    return jsonb_build_object('confie', false, 'raison', 'PAS_LE_TIEN');
  end if;
  if v_pk.emplacement = 'pension' then
    return jsonb_build_object('confie', false, 'raison', 'DEJA_EN_PENSION');
  end if;
  if exists (
    select 1 from combat
     where etat = 'ouvert'
       and (pokemon_id = v_pokemon or adverse_pokemon_id = v_pokemon)
  ) then
    return jsonb_build_object('confie', false, 'raison', 'EN_COMBAT');
  end if;
  if exists (
    select 1 from pension where pokemon_id = v_pokemon and recupere_le is null
  ) then
    return jsonb_build_object('confie', false, 'raison', 'DEJA_EN_PENSION');
  end if;

  --  LE PLAFOND SE COMPTE À CHAQUE APPEL, et c'est ce qui fait que deux
  --  dépôts dans un message respectent quand même « deux à la fois » :
  --  le second voit la ligne que le premier vient d'écrire.
  select count(*) into v_nb from pension
   where joueur_id = v_joueur and recupere_le is null;
  if v_nb >= pension_depots_max() then
    return jsonb_build_object('confie', false, 'raison', 'PENSION_PLEINE', 'combien', v_nb);
  end if;

  insert into pension (
    joueur_id, gerant_id, pokemon_id, niveau_au_depot, tarif,
    sujet_id, message_id,
    venait_de, venait_boite, venait_position,
    accepte_le
  ) values (
    v_joueur, v_g.gerant_id, v_pokemon, v_pk.niveau, v_g.tarif,
    v_sujet, v_message,
    v_pk.emplacement, v_pk.boite_no, v_pk.position,
    case when v_g.gerant_id is null then now() else null end
  ) returning id into v_id;
  update pokemon set emplacement = 'pension', position = null
   where id = v_pokemon;

  return jsonb_build_object(
    'confie', true, 'pensionId', v_id,
    'tarif', v_g.tarif,
    'publique', v_g.gerant_id is null,
    'accepte', v_g.gerant_id is null,
    'joursParNiveau', pension_jours_par_niveau(v_g.gerant_id),
    'surnom', v_pk.surnom, 'especeId', v_pk.espece_id, 'niveau', v_pk.niveau
  );
end $$ language plpgsql security definer set search_path = public, extensions;

comment on function confier_un_pokemon(jsonb) is
  'Dépose un Pokémon en pension. Idempotente par (message, Pokémon) '
  'depuis la 0129 : un message peut donc porter plusieurs dépôts, et '
  'un message relu n''en refait aucun.';

--  ── LES DROITS, RECOPIÉS TELS QUELS ─────────────────────────────────
--
--  `create or replace` les garde, mais on les réaffirme pour que la
--  garantie 79 les lise ici plutôt que dans une migration d'il y a
--  soixante numéros.
--
--  ET `authenticated` N'Y EST PAS. Le 17 décembre j'avais ajouté un
--  `grant execute ... to authenticated` en recopiant les droits d'une
--  fonction voisine : n'importe quel membre connecté aurait pu déposer
--  le Pokémon de n'importe qui. La garantie l'a refusé. Seule la relève
--  appelle celle-ci.
revoke all on function confier_un_pokemon(jsonb) from public, anon, authenticated;
grant execute on function confier_un_pokemon(jsonb) to service_role;
