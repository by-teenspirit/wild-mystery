-- ════════════════════════════════════════════════════════════════════
--  0146 · Ce que mes sujets ouverts engagent
--
--  « comment va-t-on gérer la gestion du sac à travers les divers
--  sujets ouverts par le joueur par contre ? » — 23 décembre. Réponse
--  choisie : « déjà la 1 », c'est-à-dire GARDER LA RÈGLE ET LA RENDRE
--  VISIBLE.
--
--  ── LA RÈGLE NE CHANGE PAS ──────────────────────────────────────────
--
--  Rien n'est acquis avant la clôture (planche 45, règle 1, et le
--  règlement : « du moment que vous avez le nombre d'objets […]
--  nécessaires lors de la clôture »). Pas de réservation : un objet
--  utilisé dans un sujet ouvert reste dans le sac, et la première
--  clôture le consomme.
--
--  ── CE QUI MANQUAIT : LE VOIR ───────────────────────────────────────
--
--  Le joueur ne voyait nulle part qu'une Hyper Ball lancée à Mont
--  Bataille était aussi promise à la Forêt. Il l'apprenait trois
--  semaines plus tard, par un refus de clôture qui retenait tout le
--  sujet. Cette fonction dit, objet par objet : combien dans le sac,
--  combien engagés par chaque sujet ouvert, donc combien manqueront.
--
--  ── CE QU'UN SUJET « DEMANDE » AU SAC ───────────────────────────────
--
--  Pas la somme des objets utilisés : un sujet peut TROUVER une Potion
--  au message 3 et l'utiliser au message 7, et celle-là ne vient pas du
--  sac. Ce qu'il demande est le plus grand déficit atteint en cours de
--  route — utilisé cumulé moins trouvé cumulé, dans l'ordre des
--  messages. C'est exactement le stock de départ dont `evaluerCloture`
--  aura besoin pour ne rien refuser (`src/domaine/cloture.ts`, le rejeu
--  qui ajoute avant de retirer).
--
--  Un objet trouvé dans un AUTRE sujet ouvert ne libère rien : il
--  n'entrera dans le sac qu'à la clôture de ce sujet-là.
--
--  ── CE QUI COMPTE COMME OUVERT ──────────────────────────────────────
--
--  Un sujet qui a des lignes au registre et pas de `cloture`. Un sujet
--  abandonné cesse d'engager quoi que ce soit quand le ménage
--  hebdomadaire supprime son registre (planche 45, tâche 8).
--
--  Les lignes `objet_utilise` des pensions portent `pensionId` et pas
--  `objetId` (relevé de la 0013) : elles ne sont pas des objets du sac,
--  et le filtre `charge ? 'objetId'` les écarte.
--
--  ── DEUX ENTRÉES, UN SEUL CALCUL ────────────────────────────────────
--
--  · LE CARNET : `carnet_interieur` rend une clé de plus,
--    `engagements`. Le carnet se charge en UN appel (planche 72) — le
--    harnais l'a rappelé au premier jet, qui en faisait un second.
--  · LE BILAN D'UN SUJET, sur une page du forum : il ne charge pas le
--    carnet entier pour quatre lignes, et appelle
--    `engagements_de_la_session`.
--
--  Les deux lisent `engagements_interieur(joueur)`, qui seul calcule.
--
--  ── QUI PEUT LIRE : LE JOUEUR, PAR SA SESSION ───────────────────────
--
--  Le même régime que `carnet_de_la_session` (0029) : un compte connecté
--  ne lit que SES personnages (`mes_joueurs()`), et `anon` ne peut pas
--  appeler. Le premier jet de cette migration prenait modèle sur
--  `carnet_du_compte` (0026), par le seul numéro de compte — c'est la
--  porte que la 0027 a refermée le lendemain, parce que ce numéro est
--  public. Le sac n'est pas public ; ce qu'il engage non plus.
--
--  Un compte inconnu, ou un personnage qui n'est pas à la session,
--  rend `null` : la page n'affiche alors rien, comme sans carnet.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · le calcul, pour un joueur ───────────────────────────────────

create or replace function engagements_interieur(p_joueur uuid)
returns jsonb as $$
  with j as (
    select id from joueur where id = p_joueur
  ),
  lignes as (
    select r.sujet_id,
           r.zone_id,
           r.message_id,
           r.id,
           (r.charge->>'objetId')::integer as objet_id,
           case r.type
             when 'objet_utilise' then coalesce((r.charge->>'quantite')::integer, 1)
             else -coalesce((r.charge->>'quantite')::integer, 1)
           end as delta
      from registre r
      join j on j.id = r.joueur_id
     where r.type in ('objet_utilise', 'objet_trouve')
       and r.charge ? 'objetId'
       and not exists (select 1 from cloture c where c.sujet_id = r.sujet_id)
  ),
  cumul as (
    select sujet_id, zone_id, objet_id,
           sum(delta) over (partition by sujet_id, objet_id
                            order by message_id, id) as deficit
      from lignes
  ),
  besoin as (
    select sujet_id, max(zone_id) as zone_id, objet_id, max(deficit) as quantite
      from cumul
     group by sujet_id, objet_id
    having max(deficit) > 0
  ),
  par_objet as (
    select b.objet_id,
           sum(b.quantite)::integer as engage,
           jsonb_agg(jsonb_build_object(
             'sujetId',  b.sujet_id,
             'quantite', b.quantite,
             'titre',    coalesce((select rp.titre from rp, j
                                    where rp.joueur_id = j.id
                                      and rp.sujet_id = b.sujet_id), ''),
             'zone',     coalesce((select z.nom from zone z where z.id = b.zone_id), '')
           ) order by b.sujet_id) as sujets
      from besoin b
     group by b.objet_id
  )
  select case
    when not exists (select 1 from j) then null
    else jsonb_build_object(
      'objets', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'objetId', o.objet_id,
                 'enSac',   coalesce((select s.quantite from sac s, j
                                       where s.joueur_id = j.id
                                         and s.objet_id = o.objet_id), 0),
                 'engage',  o.engage,
                 'sujets',  o.sujets
               ) order by o.objet_id)
          from par_objet o
      ), '[]'::jsonb)
    )
  end;
$$ language sql stable security definer set search_path = public, pg_temp;

--  ELLE N'EST PAS OUVERTE : elle prend un identifiant sans rien
--  vérifier, comme `carnet_interieur`. Ce sont les entrées qui décident.
revoke all on function engagements_interieur(uuid) from public;
revoke all on function engagements_interieur(uuid) from anon, authenticated;
grant execute on function engagements_interieur(uuid) to service_role;

-- ── 2 · par la session, pour le bilan d'un sujet ────────────────────

create or replace function engagements_de_la_session(p jsonb)
returns jsonb as $$
  select engagements_interieur(j.id)
    from joueur j
   where j.forum_user_id = (p->>'forumUserId')::integer
     and j.id in (select mes_joueurs());
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function engagements_de_la_session(jsonb) from public;
revoke all on function engagements_de_la_session(jsonb) from anon;
grant execute on function engagements_de_la_session(jsonb) to authenticated, service_role;

comment on function engagements_de_la_session(jsonb) is
  'Ce que les sujets ouverts d''un de MES personnages engagent de son sac, '
  'objet par objet. Comme carnet_de_la_session (0029) : la session, pas '
  'le seul numéro de compte. Lecture seule ; rien n''est réservé.';

-- ── 3 · dans le carnet, sans second appel ───────────────────────────

--  Le corps de la 0138, à la lettre, plus la clé `engagements` après
--  `sac` : c'est là que l'écran « Mon sac » la lit.
--  repart de la 0138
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
        --  COMBIEN DE BOÎTES IL A (0119), gardé tel quel.
        'boites',      j.boites,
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
        --  EN PENSION, IL SE MONTRE À SA CASE (0138), grisé par
        --  `enPension`, tant que personne ne l'a prise.
        'emplacement', coalesce(r.venait_de, k.emplacement),
        'boite',       case when coalesce(r.venait_de, k.emplacement) = 'equipe' then 0
                            else coalesce(r.venait_boite, k.boite_no) end,
        'place',       coalesce(r.venait_position, k.position),
        'captureLe',   k.capture_le,
        'captureDans', k.capture_dans,
        --  COMMENT IL EST ARRIVÉ (0134) : capture, starter, œuf, fossile,
        --  ancienne équipe ou autre. La fiche dit « Attrapé le », « Éclos
        --  le »… selon lui.
        'origine',     k.origine,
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
        case coalesce(r.venait_de, k.emplacement) when 'equipe' then 0 else 1 end,
        coalesce(r.venait_boite, k.boite_no),
        coalesce(r.venait_position, k.position) nulls last)
      from pokemon k
      left join lateral (
        select s.venait_de, s.venait_boite, s.venait_position
          from pension s
         where k.emplacement = 'pension'
           and s.pokemon_id = k.id and s.recupere_le is null
           and s.venait_de in ('equipe', 'boite') and s.venait_position is not null
           and not exists (
             select 1 from pokemon o
              where o.joueur_id = k.joueur_id and o.id <> k.id
                and o.emplacement = s.venait_de and o.position = s.venait_position
                and (s.venait_de <> 'boite' or o.boite_no = s.venait_boite))
         order by s.depose_le desc
         limit 1
      ) r on true
     where k.joueur_id = v_joueur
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

    --  CE QUE LES SUJETS OUVERTS ENGAGENT DU SAC (0146). `{objets: []}`
    --  quand rien n'est engagé ; le calcul est dans
    --  `engagements_interieur`, que le bilan d'un sujet lit aussi.
    'engagements', engagements_interieur(v_joueur),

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
