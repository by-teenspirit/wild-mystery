-- ════════════════════════════════════════════════════════════════════
--  0084 · L'avatar dans le carnet
--
--  « Ajoute l'avatar de la personne si possible à gauche du nom. […]
--  Dans la barre latérale : l'image doit correspondre à celle de
--  l'avatar qu'on met dans "Mon Jeu". » — 1er décembre.
--
--  ── LA COLONNE EXISTE DEPUIS LA 0079, LE CARNET NE LA VOYAIT PAS ────
--
--  `joueur.avatar` est née avec la 0079 et la 0082 a dit ce qu'elle
--  contient : L'IMAGE du personnage, pas le nom d'un faceclaim — les
--  deux avaient été confondus, et c'est la faute que la 0082 répare.
--  `valider_le_personnage` la remplit, `repertoire()` la rend, et la
--  page du répertoire l'affiche depuis hier.
--
--  Mais `carnet_interieur` — la 0026 — liste le dresseur colonne par
--  colonne, et `avatar` n'y était pas, pour la raison qu'elle n'existait
--  pas encore. Le carnet portait donc en commentaire, depuis six
--  semaines, l'explication de son disque vide : « une page créée sans
--  l'en-tête du forum n'a pas `_userdata`, et `joueur` n'a pas de
--  colonne pour ça ». La seconde moitié est devenue fausse.
--
--  ── UNE SEULE LIGNE AJOUTÉE, ET RIEN D'AUTRE NE BOUGE ───────────────
--
--  Le reste de la fonction est RECOPIÉ À L'IDENTIQUE, parce que
--  `create or replace function` remplace le corps entier : en écrire
--  seulement le dresseur effacerait l'équipe, les boîtes, les badges,
--  le sac, le Pokédex et le registre. C'est la même discipline que la
--  0080 — « `groupe` était la seule colonne sans `coalesce` » — et elle
--  se paie en longueur, pas en risque.
--
--  ── CE QUE ÇA N'OUVRE PAS ───────────────────────────────────────────
--
--  RIEN. `carnet_interieur` est fermée à `anon` et à `authenticated`
--  depuis la 0026 : seules les deux entrées — `carnet(cle)` et
--  `carnet_du_compte` — y mènent, et elles vérifient chacune qui
--  demande. Un joueur voit son avatar, pas celui des autres ; le
--  répertoire, lui, les montre tous, et c'est son rôle (0083).
--
--  ET LE JOUEUR NE L'ÉCRIT PAS. L'avatar reste posé par le staff à la
--  validation. Lui donner le droit d'écrire cette colonne demanderait
--  un `grant update (avatar) on joueur to authenticated` et une
--  politique d'écriture — le motif de `rp_modele` (0078) — et ce n'est
--  pas ce qui a été demandé : « Mon jeu » dit en toutes lettres « en
--  lecture seule. Rien ne se modifie ici ».
-- ════════════════════════════════════════════════════════════════════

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
