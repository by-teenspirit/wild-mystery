-- ════════════════════════════════════════════════════════════════════
--  0109 · Le Dashboard annonce ce qui a reçu une réponse
--
--  « Affiche "mon jeu" comme premier onglet. On pourrait l'appeler
--  Dashboard. Et afficher peut-être un lien rapide vers les autres
--  onglets, et un bloc de notif si quelqu'un a répondu a ma fiche de
--  liens, à mon rp. Et la possibilité de supprimer/cacher ça. »
--  — 3 décembre 2026.
--
--  ── POURQUOI UNE MIGRATION POUR UN BLOC D'ÉCRAN ─────────────────────
--
--  Parce que la règle du carnet est « un seul appel au chargement »
--  (note 371:707 de la maquette), et que c'est elle qui le rend
--  instantané : changer d'onglet ne demande rien.
--
--  La table `rp` porte déjà tout ce que le bloc annonce. Mais le
--  navigateur ne la lit qu'au clic sur « Mes RP », avec quatre autres
--  lectures qui vont avec — les participants, les invités, les noms de
--  colonnes. Faire partir ces cinq-là au chargement pour remplir un
--  encadré de trois lignes, c'était payer la page d'arrivée de tout le
--  monde pour un bloc que la plupart verront vide.
--
--  Le carnet, lui, est DÉJÀ un appel. Il y a la place.
--
--  ── CE QUE LA BASE DÉCIDE, ET CE QU'ELLE LAISSE À LA PAGE ───────────
--
--  LA BASE écarte ce qu'elle sait : un sujet où personne n'a encore
--  écrit, et un RP rangé en prévu, en pause ou clôturé. Ranger un RP
--  est un geste ; l'annoncer quand même le défait.
--
--  LA PAGE décide « est-ce moi qui ai écrit ce dernier message ? ».
--  Elle seule le peut : `joueur.pseudo` est le nom du jour de la
--  liaison et n'est jamais relu (13 novembre), alors que la page lit
--  `/profile?mode=editprofile` à chaque visite. Comparer ici
--  annoncerait à qui a changé de pseudo toutes ses propres réponses.
--
--  LA FICHE DE LIENS N'EST PAS UN RP, et elle échappe aux états :
--  personne n'écrit dans la sienne, elle serait vue « solo », et une
--  réponse y passerait sous silence. Le forum 78 est donc nommé ici.
--
--  ── CE QUI NE CHANGE PAS ────────────────────────────────────────────
--
--  Aucune table, aucune colonne, aucun droit. Une clé de plus dans le
--  JSON que `carnet_interieur` rend déjà, et les deux portes —
--  `carnet(cle)` et `carnet_du_compte` — la font suivre sans y
--  toucher.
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
        ),

        --  ── LES QUATRE CASES (0091) ────────────────────────────────
        --
        --  Le nom, le type et les chiffres voyagent avec, et pas
        --  seulement l'identifiant : le carnet se lit sans aller
        --  chercher `data/capacites.json`, qui ne porte d'ailleurs que
        --  les offensives. Une capacité de statut apprise par CT n'y
        --  serait pas, et la case resterait vide pour une raison
        --  invisible.
        'capacites', coalesce((
          select jsonb_agg(jsonb_build_object(
            'position',  pc.position,
            'id',        c.id,
            'nom',       c.nom,
            'type',      c.type,
            'puissance', c.puissance,
            'pp',        c.pp,
            'precision', c."precision",
            'categorie', c.categorie
          ) order by pc.position)
          from pokemon_capacite pc
          join capacite c on c.id = pc.capacite_id
         where pc.pokemon_id = k.id
        ), '[]'::jsonb),

        --  ── CE QUI ATTEND UNE PLACE (0091) ─────────────────────────
        --
        --  `niveau` est celui auquel la capacité s'est présentée. Il
        --  vaut 1 quand elle vient d'une CT : une machine n'a jamais
        --  demandé de niveau, et mentir ici ferait écrire « apprise au
        --  niveau 30 » à côté d'une CT achetée hier.
        'enAttente', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id',        c.id,
            'nom',       c.nom,
            'type',      c.type,
            'puissance', c.puissance,
            'pp',        c.pp,
            'precision', c."precision",
            'categorie', c.categorie,
            'niveau',    a.niveau,
            'proposeLe', a.propose_le
          ) order by a.propose_le, c.id)
          from capacite_a_apprendre a
          join capacite c on c.id = a.capacite_id
         where a.pokemon_id = k.id
        ), '[]'::jsonb),

        --  ── CE QU'ON PEUT LUI DONNER MAINTENANT (0091) ─────────────
        --
        --  Les CT du SAC que CETTE espèce sait apprendre, moins ce
        --  qu'elle connaît déjà. Voir l'en-tête : chaque entrée est un
        --  geste qui marche, pas une promesse que `utiliser_une_ct`
        --  refusera.
        'ctPossibles', coalesce((
          select jsonb_agg(jsonb_build_object(
            'numero',     e.numero,
            'capaciteId', m.capacite_id,
            'nom',        c.nom,
            'type',       c.type,
            'puissance',  c.puissance
          ) order by e.numero)
          from ct_espece e
          join ct m on m.numero = e.numero
          join capacite c on c.id = m.capacite_id
          join sac s on s.objet_id = m.objet_id
                    and s.joueur_id = v_joueur
                    and s.quantite > 0
         where e.espece_id = k.espece_id
           and not exists (
             select 1 from pokemon_capacite pc
              where pc.pokemon_id = k.id and pc.capacite_id = m.capacite_id
           )
        ), '[]'::jsonb)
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
    --  sous un autre nom.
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

    --  ── CE QUI A REÇU UNE RÉPONSE (0109) ─────────────────────────
    --
    --  « un bloc de notif si quelqu'un a répondu a ma fiche de liens,
    --  à mon rp » — 3 décembre.
    --
    --  POURQUOI ICI, ET PAS PAR UNE LECTURE DE `rp`. Le navigateur lit
    --  déjà cette table pour l'onglet « Mes RP », mais SEULEMENT quand
    --  on clique dessus : la note de la maquette dit « un seul appel
    --  au chargement », et c'est ce qui rend le carnet instantané. Le
    --  Dashboard est la page d'arrivée ; y annoncer les réponses
    --  demandait cinq requêtes de plus avant le premier pixel, ou
    --  celle-ci, qui n'en demande aucune.
    --
    --  CE QU'ON FILTRE ICI, ET CE QU'ON LAISSE AU NAVIGATEUR. Ici, ce
    --  qui ne dépend que de la base : un sujet où personne n'a écrit
    --  n'est pas une réponse, et un RP rangé en prévu, en pause ou
    --  clôturé ne se rappelle pas à nous — c'est la règle de
    --  `etatVu`, et c'est ce que le joueur a voulu en le rangeant là.
    --
    --  LA FICHE DE LIENS ÉCHAPPE À CES ÉTATS. Personne n'écrit dans sa
    --  propre fiche : elle serait vue « solo » et une réponse y
    --  passerait sous silence.
    --
    --  « EST-CE MOI QUI AI ÉCRIT ? » RESTE AU NAVIGATEUR, et il le
    --  faut : `joueur.pseudo` est le nom du jour de la liaison, jamais
    --  relu (13 novembre), et comparer avec lui annoncerait à une
    --  personne qui a changé de pseudo toutes ses propres réponses.
    --  La page, elle, connaît le nom d'aujourd'hui.
    --
    --  TRENTE AU PLUS : un bloc d'annonces n'est pas un tableau, et
    --  celui qui en montre cinquante ne se lit plus.
    'reponses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'sujetId',        p.sujet_id,
        'titre',          p.titre,
        'forumId',        p.forum_id,
        'dernierLe',      p.dernier_le,
        'dernierAuteur',  p.dernier_auteur,
        'dernierMessage', p.dernier_message,
        'etat',           p.etat
      ) order by p.dernier_le desc nulls last)
      from (
        select r.sujet_id, r.titre, r.forum_id, r.dernier_le,
               r.dernier_auteur, r.dernier_message, r.etat
          from rp r
         where r.joueur_id = v_joueur
           and coalesce(r.dernier_auteur, '') <> ''
           and (r.forum_id = 78
                or coalesce(r.etat, 'en-cours')
                   not in ('prevu', 'en-pause', 'cloture', 'solo'))
         order by r.dernier_le desc nulls last
         limit 30
      ) p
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

--  LES MÊMES DROITS, REPOSÉS : `create or replace` les garde, mais les
--  réécrire rend la migration lisible seule et rejouable sur une base
--  neuve dans n'importe quel ordre.
revoke all on function carnet_interieur(uuid) from public;
revoke all on function carnet_interieur(uuid) from anon, authenticated;
grant execute on function carnet_interieur(uuid) to service_role;

comment on function carnet_interieur(uuid) is
  'Le carnet entier, à partir du seul identifiant de joueur : dresseur '
  '(avatar compris depuis la 0084), équipe et boîtes AVEC leurs quatre '
  'capacités, ce qui attend une place et les CT du sac qu''on peut leur '
  'donner (0091), pension, badges, sac, Pokédex, les sujets qui ont reçu '
  'une réponse (0109) et dernier jet. Fermée à anon et authenticated — '
  'ce sont carnet(cle) et carnet_du_compte qui décident qui a le droit.';
