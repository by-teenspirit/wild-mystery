-- ════════════════════════════════════════════════════════════════════
--  0073 · La relève compte, et elle décerne
--
--  La première des trois portes. « La relève passe la nuit, compte, et
--  décerne ce qui est tombé. » — 26 novembre 2026.
--
--  ── POURQUOI LE COMPTAGE EST EN SQL ET PAS DANS LA RELÈVE ───────────
--
--  Cinquante et une médailles, dix-neuf mesures. Les compter côté
--  Deno voudrait dire dix-neuf requêtes par joueur, et une fenêtre
--  entre la lecture et le `decerner()` où l'équipe change. Ici tout se
--  lit dans la même transaction que le versement.
--
--  Et surtout : la mesure est UNE SEULE FOIS quelque part. L'écran du
--  carnet, le balayage et le formulaire du staff liront le même
--  `mesures_du_joueur`. Trois comptages séparés auraient fini par ne
--  plus dire la même chose, et ça se serait vu en médailles décernées
--  à tort.
--
--  ── CE QUE LA BASE NE SAIT PAS COMPTER ──────────────────────────────
--
--  Treize médailles n'ont pas de mesure : les événements du forum, le
--  légendaire aperçu, la réponse en moins de trente minutes, la Ligue,
--  les zones et villes visitées. Elles ne sont pas ici, elles sont au
--  staff. Le nombre de messages du forum est le cas limite : la base
--  ne le connaît pas, mais la relève, elle, le lit sur le profil — il
--  arrive donc en paramètre.
--
--  ── LE BALAYAGE NE DÉCIDE RIEN ──────────────────────────────────────
--
--  Il compare une mesure à un seuil et appelle `decerner()`. Il ne
--  crédite rien lui-même, il n'écrit pas dans `sac`, il ne touche pas
--  aux pokédollars : c'est la 0072 qui fait ça, pour les trois portes.
--  Une seconde façon de verser aurait fini par diverger de la
--  première.
-- ════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────
--  1 · CE QUE LA BASE SAIT COMPTER
--
--  Un objet { mesure: valeur }. Les noms sont ceux de
--  data/medailles.json : si l'un bouge d'un côté, la médaille cesse
--  simplement de tomber — d'où le contrôle de la section 3.
-- ─────────────────────────────────────────────────────────────────────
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

  --  Cinq paliers de niveau, lus d'un coup. `filter` plutôt que cinq
  --  sous-requêtes : c'est le même parcours de table.
  v := v || (
    select jsonb_build_object(
      'pokemon_niveau_15', count(*) filter (where niveau >= 15),
      'pokemon_niveau_20', count(*) filter (where niveau >= 20),
      'pokemon_niveau_30', count(*) filter (where niveau >= 30),
      'pokemon_niveau_40', count(*) filter (where niveau >= 40),
      'pokemon_niveau_50', count(*) filter (where niveau >= 50)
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
    )
  );

  --  ── CE QUE LA BASE NE SAIT PAS ─────────────────────────────────
  --  Le nombre de messages vient du profil du forum. Absent, la
  --  mesure n'est PAS posée : poser zéro ferait un joueur à zéro
  --  message, et la médaille suivante ne tomberait jamais plus bas.
  if p_messages_forum is not null then
    v := v || jsonb_build_object('messages_forum', p_messages_forum);
  end if;

  return v;
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function mesures_du_joueur(uuid, integer) from public, anon, authenticated;
grant execute on function mesures_du_joueur(uuid, integer) to service_role;

-- ─────────────────────────────────────────────────────────────────────
--  2 · LE BALAYAGE
--
--  p = {
--    "joueurId":      uuid,     -- facultatif : sinon tous les joueurs
--    "messagesForum": 312       -- facultatif, et seulement avec joueurId
--  }
-- ─────────────────────────────────────────────────────────────────────
create or replace function balayer_les_medailles(p jsonb default '{}'::jsonb)
returns jsonb as $$
declare
  v_un      uuid    := nullif(p->>'joueurId', '')::uuid;
  v_msg     integer := nullif(p->>'messagesForum', '')::integer;
  v_joueur  uuid;
  v_mesures jsonb;
  v_med     record;
  v_valeur  bigint;
  v_tombees jsonb := '[]'::jsonb;
  v_vus     integer := 0;
begin
  for v_joueur in
    select id from joueur
     where (v_un is null or id = v_un)
     --  LES NON-VALIDÉS N'ONT RIEN À GAGNER. Un compte sans groupe
     --  n'a pas de personnage ; lui décerner « Petit collectionneur »
     --  le jour de sa dotation serait une médaille offerte par le
     --  starter.
       and groupe is not null
     order by id
  loop
    v_vus := v_vus + 1;
    --  Le nombre de messages ne vaut que pour le joueur nommé : dans
    --  un balayage général, il n'y en a pas un par joueur.
    v_mesures := mesures_du_joueur(
      v_joueur, case when v_un is null then null else v_msg end
    );

    for v_med in
      select m.slug, m.mesure, m.seuil
        from medaille m
       where m.mesure is not null
         and not exists (
           select 1 from medaille_obtenue o
            where o.joueur_id = v_joueur and o.medaille = m.slug
         )
       order by m.rang
    loop
      --  Une mesure que `mesures_du_joueur` ne pose pas vaut ABSENTE,
      --  pas zéro : on passe. C'est le cas du nombre de messages dans
      --  un balayage général.
      if v_mesures ? v_med.mesure then
        v_valeur := (v_mesures->>v_med.mesure)::bigint;
        if v_valeur >= v_med.seuil then
          --  `decerner` fait tout : la ligne, les pokédollars, le
          --  sac, le journal. Et elle est idempotente, donc deux
          --  balayages la même nuit ne doublent rien.
          perform decerner(jsonb_build_object(
            'joueurId', v_joueur, 'medaille', v_med.slug, 'par', 'releve'
          ));
          v_tombees := v_tombees || jsonb_build_object(
            'joueurId', v_joueur, 'medaille', v_med.slug
          );
          --  « Légende vivante » compte les médailles : celle qui
          --  vient de tomber en fait partie. Sans cette ligne, elle
          --  attendrait le balayage du lendemain.
          if v_mesures ? 'medailles' then
            v_mesures := jsonb_set(v_mesures, '{medailles}',
              to_jsonb((v_mesures->>'medailles')::bigint + 1));
          end if;
        end if;
      end if;
    end loop;
  end loop;

  return jsonb_build_object(
    'joueurs', v_vus,
    'decernees', jsonb_array_length(v_tombees),
    'detail', v_tombees
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function balayer_les_medailles(jsonb) from public, anon, authenticated;
grant execute on function balayer_les_medailles(jsonb) to service_role;

-- ─────────────────────────────────────────────────────────────────────
--  3 · LE CONTRÔLE QUI ÉVITE LE SILENCE
--
--  Une médaille dont la mesure n'est calculée nulle part ne tombera
--  JAMAIS, et rien ne le dira : le balayage passe, ne trouve pas la
--  clef, et continue. C'est la panne la plus coûteuse de tout ce
--  dispositif, parce qu'elle ne fait pas de bruit.
--
--  Cette fonction compare les mesures du catalogue à celles que
--  `mesures_du_joueur` sait poser. Le harnais l'appelle, et elle doit
--  rendre une liste vide.
-- ─────────────────────────────────────────────────────────────────────
create or replace function medailles_sans_compteur() returns text[] as $$
declare
  v_connues jsonb;
  v_bidon   uuid;
begin
  --  Un joueur quelconque suffit : on regarde les CLEFS posées, pas
  --  les valeurs. Sans aucun joueur en base, on ne peut rien dire, et
  --  rendre « tout va bien » serait un mensonge confortable.
  select id into v_bidon from joueur where groupe is not null limit 1;
  if v_bidon is null then
    return array['aucun joueur validé en base : contrôle impossible'];
  end if;

  --  Le nombre de messages est passé pour que sa clef existe.
  v_connues := mesures_du_joueur(v_bidon, 0);

  return coalesce((
    select array_agg(distinct m.mesure order by m.mesure)
      from medaille m
     where m.mesure is not null
       and not (v_connues ? m.mesure)
  ), array[]::text[]);
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function medailles_sans_compteur() from public, anon, authenticated;
grant execute on function medailles_sans_compteur() to service_role;
