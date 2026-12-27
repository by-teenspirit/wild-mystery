-- ════════════════════════════════════════════════════════════════════
--  0182 · Le Maître du Jeu n'est pas un partenaire de RP
--
--  « comment je peux avoir 3 rps clôturés à plusieurs alors que j'étais
--  tout seul dans mes rps » puis « le Maître du Jeu ne compte pas comme
--  un partenaire de rp » — 27 décembre.
--
--  Le Maître du Jeu poste dans chaque sujet de zone (apparition, tour,
--  bilan), et Arceus poste les cartes : la relève les inscrit donc dans
--  `rp_participant`, comme n'importe qui. Trois lectures les prenaient
--  pour des partenaires :
--    · `stats_du_joueur` : « clôturés à plusieurs » et « partenaires de
--      RP » (Dashboard, carte dresseur) ;
--    · `mesures_du_joueur` : la mesure « partenaires » des médailles et
--      de l'arbre des paliers ;
--    · `fiche_rendue` : « avec Maître du Jeu » sous un RP solo.
--
--  On les écarte à la lecture, pas dans `rp_participant` : « Mes RP »
--  lit la table telle quelle pour savoir à qui c'est le tour, et sait
--  déjà les reconnaître (`VOIX_DU_JEU`, src/navigateur/mes-rp-attente.ts).
--  `voix_du_jeu` est la même liste, au même format : un pseudo, sans
--  casse ni espaces autour.
--
--  Rien à recalculer : ces trois fonctions comptent à chaque lecture.
--  Une médaille déjà décernée sur la mesure « partenaires » reste
--  décernée.
--
--  `liens_a_proposer` n'est pas touchée : ses garanties (garanties.sql,
--  « on propose Arceus et Lysandra ») prennent Arceus pour un
--  personnage. À trancher à part.
-- ════════════════════════════════════════════════════════════════════

create or replace function voix_du_jeu(p_pseudo text) returns boolean as $$
  select lower(btrim(coalesce(p_pseudo, ''))) in ('arceus', 'maître du jeu', 'maitre du jeu');
$$ language sql immutable set search_path = public, pg_temp;

comment on function voix_du_jeu(text) is
  'Vrai pour un compte de service qui poste dans les sujets sans y jouer (Arceus, '
  'le Maître du Jeu). La même liste que VOIX_DU_JEU (src/navigateur/mes-rp-attente.ts).';

-- ── les comptes : « clôturés à plusieurs », « partenaires de RP » ────
--  repart de la 0148
create or replace function stats_du_joueur(p_joueur uuid)
returns jsonb as $$
  with moi as (
    select id, forum_user_id from joueur where id = p_joueur
  ),
  clos as (
    select r.sujet_id,
           exists (select 1 from rp_participant a, moi
                    where a.sujet_id = r.sujet_id
                      and a.forum_user_id <> moi.forum_user_id
                      and not voix_du_jeu(a.pseudo)) as a_plusieurs
      from rp r
     where r.joueur_id = p_joueur
       and exists (select 1 from cloture c where c.sujet_id = r.sujet_id)
  ),
  --  L'IDENTIFIANT D'UNE ZONE EST CELUI DE SON FORUM. Un sujet rangé aux
  --  archives a changé de forum : le registre et la fouille gardent la
  --  zone où il s'est joué.
  passages as (
    select r.forum_id as zone_id, r.sujet_id::bigint as sujet_id
      from rp r where r.joueur_id = p_joueur and r.etat <> 'prevu'
    union
    select g.zone_id, g.sujet_id
      from registre g where g.joueur_id = p_joueur
    union
    select f.zone_id, f.sujet_id::bigint
      from fouille f where f.joueur_id = p_joueur
  ),
  par_zone as (
    select p.zone_id, count(distinct p.sujet_id) as sujets
      from passages p join zone z on z.id = p.zone_id
     group by p.zone_id
  ),
  --  UN DUEL A DEUX CÔTÉS : `victoire` et `defaite` sont dites du point
  --  de vue de `joueur_id`. Vues d'en face, elles s'inversent.
  combats as (
    select genre, etat from combat where joueur_id = p_joueur
    union all
    select genre, case etat when 'victoire' then 'defaite'
                            when 'defaite'  then 'victoire' else etat end
      from combat where adverse_joueur_id = p_joueur
  )
  select jsonb_build_object(
    'rpClotures',    (select count(*) from clos),
    'rpAPlusieurs',  (select count(*) from clos where a_plusieurs),
    'partenaires',   (select count(distinct a.forum_user_id)
                        from rp r
                        join rp_participant a on a.sujet_id = r.sujet_id
                       where r.joueur_id = p_joueur
                         and a.forum_user_id <> (select forum_user_id from moi)
                         and not voix_du_jeu(a.pseudo)),
    'zones',         (select count(*) from par_zone),
    'zonesEnTout',   (select count(*) from zone),
    'memeZone',      (select coalesce(max(sujets), 0) from par_zone),

    'fouilles',      (select count(*) from fouille where joueur_id = p_joueur),
    'morceaux',      (select count(*) from fouille
                       where joueur_id = p_joueur and issue = 'morceau'),
    'captures',      (select count(*) from registre g
                       where g.joueur_id = p_joueur and g.type = 'capture'
                         and exists (select 1 from cloture c
                                      where c.sujet_id = g.sujet_id)),
    'chromatiques',  (select count(*) from pokemon
                       where joueur_id = p_joueur and chromatique),
    'typesEnEquipe', (select count(distinct t)
                        from pokemon k
                        join espece e on e.id = k.espece_id
                       cross join lateral unnest(e.types) as t
                       where k.joueur_id = p_joueur and k.emplacement = 'equipe'),

    'combatsGagnes', (select count(*) from combats where etat = 'victoire'),
    'duelsGagnes',   (select count(*) from combats
                       where etat = 'victoire' and genre = 'duel'),
    'koEncaisses',   (select count(*) from combats where etat = 'defaite'),
    'pensions',      (select count(*) from pension where joueur_id = p_joueur),
    'depenses',      (select coalesce(sum(total), 0) from commande
                       where joueur_id = p_joueur and etat = 'servie')
  );
$$ language sql stable security definer set search_path = public, pg_temp;

-- ── les mesures des médailles et de l'arbre ─────────────────────────
--  repart de la 0179
create or replace function mesures_du_joueur(
  p_joueur uuid,
  p_messages_forum integer default null
) returns jsonb as $$
declare
  v jsonb := '{}'::jsonb;
  v_types text[] := array[
    'normal', 'combat', 'vol', 'poison', 'sol', 'roche', 'insecte',
    'spectre', 'acier', 'feu', 'eau', 'plante', 'electrik', 'psy',
    'dragon', 'fee'
  ];
  t text;
  v_forum integer;
begin
  select forum_user_id into v_forum from joueur where id = p_joueur;
  if v_forum is null then
    return v;
  end if;

  --  ── CE QU'IL POSSÈDE ───────────────────────────────────────────
  v := v || jsonb_build_object(
    'pokemon_possedes',
      (select count(*) from pokemon where joueur_id = p_joueur),
    'chromatiques',
      (select count(*) from pokemon
        where joueur_id = p_joueur and chromatique),
    'medailles',
      (select count(*) from medaille_obtenue where joueur_id = p_joueur)
  );

  --  Dix paliers de niveau, lus d'un coup. `filter` plutôt que dix
  --  sous-requêtes : c'est le même parcours de table.
  v := v || (
    select jsonb_build_object(
      'pokemon_niveau_15', count(*) filter (where niveau >= 15),
      'pokemon_niveau_20', count(*) filter (where niveau >= 20),
      'pokemon_niveau_30', count(*) filter (where niveau >= 30),
      'pokemon_niveau_40', count(*) filter (where niveau >= 40),
      'pokemon_niveau_50', count(*) filter (where niveau >= 50),
      'pokemon_niveau_60', count(*) filter (where niveau >= 60),
      'pokemon_niveau_70', count(*) filter (where niveau >= 70),
      'pokemon_niveau_80', count(*) filter (where niveau >= 80),
      'pokemon_niveau_90', count(*) filter (where niveau >= 90),
      'pokemon_niveau_100', count(*) filter (where niveau >= 100)
    ) from pokemon where joueur_id = p_joueur
  );

  --  ── LES TYPES ──────────────────────────────────────────────────
  --  « Avoir attrapé 10 Pokémon de type Vol » se compte en
  --  INDIVIDUS, pas en espèces du pokédex : c'est ce que la phrase
  --  dit, et c'est aussi ce qui récompense la chasse plutôt que la
  --  collection — le pokédex a déjà ses propres médailles.
  foreach t in array v_types loop
    v := v || jsonb_build_object(
      'type_' || t,
      (select count(*) from pokemon p
         join espece e on e.id = p.espece_id
        where p.joueur_id = p_joueur and t = any(e.types))
    );
  end loop;

  --  « au moins un Pokémon de chaque type connu » : là, c'est bien le
  --  pokédex, et seulement ce qui est ATTRAPÉ — croiser ne compte pas.
  v := v || jsonb_build_object('types_attrapes', (
    select count(distinct t2) from pokedex d
      join espece e on e.id = d.espece_id
      cross join lateral unnest(e.types) as t2
     where d.joueur_id = p_joueur and d.attrape_le is not null
  ));

  --  ── LE POKÉDEX, ET LES FORMES D'AILLEURS (0179) ────────────────
  --  Des ESPÈCES, plus des individus : deux cents Roucool ne font pas
  --  un maître collectionneur. Les cinquante formes d'autres régions
  --  ont leur propre série, donc elles ne comptent pas deux fois.
  v := v || (
    select jsonb_build_object(
      'especes_attrapees', count(*) filter (where region_de_la_forme(d.espece_id) is null),
      'formes_ailleurs',   count(*) filter (where region_de_la_forme(d.espece_id) is not null),
      'formes_alola',      count(*) filter (where region_de_la_forme(d.espece_id) = 'alola'),
      'formes_galar',      count(*) filter (where region_de_la_forme(d.espece_id) = 'galar'),
      'formes_hisui',      count(*) filter (where region_de_la_forme(d.espece_id) = 'hisui')
    ) from pokedex d
     where d.joueur_id = p_joueur and d.attrape_le is not null
  );

  --  ── L'ÉQUIPE ───────────────────────────────────────────────────
  --  UNE ÉQUIPE, C'EST SIX. Sans ça, un joueur qui n'a qu'un pokémon
  --  aurait « une équipe composée uniquement de Pokémon du même
  --  type » le jour de sa validation.
  v := v || (
    with equipe as (
      select e.types
        from pokemon p
        join espece e on e.id = p.espece_id
       where p.joueur_id = p_joueur and p.emplacement = 'equipe'
    )
    select jsonb_build_object(
      'equipe_complete', case when count(*) >= 6 then 1 else 0 end,
      --  Six types DIFFÉRENTS : le premier type de chacun, parce
      --  qu'un double type rendrait « six types » toujours vrai.
      'equipe_six_types', case
        when count(*) >= 6 and count(distinct types[1]) >= 6 then 1 else 0 end,
      --  LE MÊME TYPE : un type que TOUS portent. Les doubles types
      --  sont acceptés, Callista le dit dans la condition.
      'equipe_mono_type', case when count(*) >= 6 and exists (
        select 1 from (select distinct unnest(types) as t3 from equipe) c
         where not exists (
           select 1 from equipe q where not (c.t3 = any(q.types))
         )
      ) then 1 else 0 end
    ) from equipe
  );

  --  ── LES ÉVOLUTIONS ─────────────────────────────────────────────
  --  Les huit évolutions d'Évoli, par leur identifiant PokéAPI :
  --  Aquali, Voltali, Pyroli, Mentali, Noctali, Phyllali, Givrali,
  --  Nymphali. Écrits ici parce que le graphe d'évolution vit dans
  --  data/evolutions.json, côté navigateur, et qu'aucune table ne le
  --  porte — une jointure imaginaire serait pire qu'une liste
  --  nommée.
  v := v || jsonb_build_object('evolutions_evoli', (
    select count(distinct espece_id) from pokemon
     where joueur_id = p_joueur
       and espece_id in (134, 135, 136, 196, 197, 470, 471, 700)
  ));

  --  « Faire évoluer un Pokémon jusqu'à son dernier stade » : il faut
  --  l'avoir FAIT ÉVOLUER. En posséder un déjà au stade 3 ne compte
  --  pas — ce serait une capture, pas une évolution.
  v := v || jsonb_build_object('dernier_stade', (
    select count(*) from evolution_faite f
      join espece e on e.id = f.vers_espece
     where f.joueur_id = p_joueur and e.stade >= 3
  ));

  --  ── LES ARÈNES ─────────────────────────────────────────────────
  v := v || jsonb_build_object('badges', (
    select count(*) from badge where joueur_id = p_joueur
  ));

  --  ── LES RP ─────────────────────────────────────────────────────
  --  « Avoir posté 10 RP » se compte en RP CLÔTURÉS : un sujet ouvert
  --  depuis trois mois n'est pas un RP posté, et c'est déjà la mesure
  --  que l'arbre des paliers emploie.
  v := v || jsonb_build_object(
    'rp_clotures', (
      select count(*) from rp r
       where r.joueur_id = p_joueur
         and exists (select 1 from cloture c where c.sujet_id = r.sujet_id)
    ),
    'rp_en_cours', (
      select count(*) from rp r
       where r.joueur_id = p_joueur
         and not exists (select 1 from cloture c where c.sujet_id = r.sujet_id)
    ),
    --  Les gens avec qui il a écrit, lui excepté.
    'partenaires', (
      select count(distinct a.forum_user_id)
        from rp r
        join rp_participant a on a.sujet_id = r.sujet_id
       where r.joueur_id = p_joueur and a.forum_user_id <> v_forum
         and not voix_du_jeu(a.pseudo)
    )
  );

  --  ── LES LIEUX OÙ IL A ÉCRIT (0179) ──────────────────────────────
  v := v || (
    select jsonb_build_object(
      'zones_palier_1', count(*) filter (where l.groupe = 'palier-1' and l.visite),
      'zones_palier_2', count(*) filter (where l.groupe = 'palier-2' and l.visite),
      'zones_palier_3', count(*) filter (where l.groupe = 'palier-3' and l.visite),
      'villes',         count(*) filter (where l.groupe = 'ville'    and l.visite)
    ) from lieux_du_joueur(p_joueur) l
  );

  --  ── LES ÉVÉNEMENTS, NOTÉS PAR LE STAFF (0179) ───────────────────
  v := v || jsonb_build_object('evenements', (
    select count(*) from presence_a_un_evenement where joueur_id = p_joueur
  ));

  --  ── L'ENTRAIDE (0179) ──────────────────────────────────────────
  v := v || (
    select jsonb_build_object(
      'entraide_accueil', e.accueil, 'entraide_aide', e.aide,
      'entraide_idees', e.idees, 'entraide_libres', e.libres,
      'entraide_familles',
        (e.accueil > 0)::integer + (e.aide > 0)::integer
        + (e.idees > 0)::integer + (e.libres > 0)::integer
    ) from (
      select
        (select count(*) from entraide where joueur_id = p_joueur and genre = 'accueil') as accueil,
        (select count(*) from entraide where joueur_id = p_joueur and genre = 'aide')    as aide,
        (select count(*) from entraide where joueur_id = p_joueur and genre = 'idee')    as idees,
        --  UN RP LIBRE REJOINT : `rp_demande` le note depuis la 0150.
        (select count(distinct rp_sujet_id) from rp_demande
          where forum_user_id = v_forum and quoi = 'libre'
            and rejoint_le is not null)                                                  as libres
    ) e
  );

  --  ── LES MESSAGES DU FORUM ──────────────────────────────────────
  --  La relève les lit une fois par heure dans la liste des membres et
  --  les range sur `joueur` (0179). Jamais lus, la mesure n'est PAS
  --  posée : zéro serait un mensonge.
  v := v || coalesce((
    select jsonb_build_object('messages_forum', coalesce(p_messages_forum, j.messages_forum))
      from joueur j
     where j.id = p_joueur
       and coalesce(p_messages_forum, j.messages_forum) is not null
  ), '{}'::jsonb);

  return v;
end $$ language plpgsql stable security definer set search_path = public, extensions;

-- ── la fiche : « avec … » sous un RP ─────────────────────────────────
--  UN SEUL MOTIF CHANGE dans `fiche_rendue` : comme la 0181, on relit la
--  définition en place et on remplace ce motif, plutôt que de recopier
--  huit cents lignes (et de défaire le « /11 » de la 0181).
do $migration$
declare
  v_def   text := pg_get_functiondef('fiche_rendue(uuid, jsonb)'::regprocedure);
  v_avant constant text := $m$and q.forum_user_id <> v_j.forum_user_id
                   ), '') as avec$m$;
  v_apres constant text := $m$and q.forum_user_id <> v_j.forum_user_id
                        and not voix_du_jeu(q.pseudo)
                   ), '') as avec$m$;
begin
  if position(v_apres in v_def) > 0 then
    return;
  end if;
  if (length(v_def) - length(replace(v_def, v_avant, ''))) <> length(v_avant) then
    raise exception 'FICHE_RENDUE_A_CHANGE : la liste « avec » n''est pas où on l''attend';
  end if;
  execute replace(v_def, v_avant, v_apres);
end
$migration$;

revoke all on function fiche_rendue(uuid, jsonb) from public;
revoke all on function fiche_rendue(uuid, jsonb) from anon;
