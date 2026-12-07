-- ════════════════════════════════════════════════════════════════════
--  0105 — le fossile sort avec son sexe, son éclat et son talent
--
--  « Tu lanceras ce qui faut pour déterminer le sexe et si le pokémon
--  est chromatique ou non. » — 3 décembre 2026.
--
--  ── LA 0103 A OUVERT LA PORTE ET PERSONNE N'EST PASSÉ ───────────────
--
--  La 0103 a fait entrer `sexe` et `chromatique` dans `rendre_fossile`,
--  « qui ne sont PAS tirés ici — le tirage vit dans le domaine ». C'est
--  la bonne règle. Mais RIEN NE LES ENVOIE : l'adaptateur appelle
--  `rendre_fossile({analyseId})` et rien d'autre, donc tout fossile
--  réveillé sortirait « sexe inconnu, pas chromatique ». Mesuré le
--  4 décembre contre un vrai PostgreSQL, sur onze fossiles.
--
--  ET LE TALENT MANQUAIT TOUT COURT. `pokemon.talent_id` est nullable
--  sans valeur par défaut, et la 0103 ne l'écrit pas : un pokémon
--  réveillé n'aurait aucun talent là où un pokémon capturé en a un
--  depuis la 0086. Même geste, même trou.
--
--  ── POURQUOI L'APPELANT PEUT MAINTENANT TIRER ───────────────────────
--
--  Le sexe se tire sur le TAUX DE GENRE DE L'ESPÈCE, et le talent parmi
--  les siens. Or l'appelant ne connaissait pas l'espèce avant d'appeler
--  — `rendre_fossile` la choisit, et ne la rend qu'une fois le pokémon
--  créé. Il ne pouvait donc rien tirer de juste.
--
--  `analyses_a_annoncer` rend donc `especeId`. Elle le PEUT parce que
--  le choix de l'espèce est déterministe depuis la 0016
--  (`order by fe.espece_id limit 1`) : la file lit exactement ce que
--  `rendre_fossile` choisira. Si les deux divergeaient un jour, le
--  pokémon sortirait avec le sexe d'une autre espèce — un test de
--  contrat tient les deux requêtes côte à côte pour cette raison.
--
--  `especeId` EST NULL QUAND AUCUNE ESPÈCE N'EST RATTACHÉE. C'est le
--  cas `FOSSILE_SANS_ESPECE` de la 0013, celui des quatre fossiles de
--  la 8G : l'analyse se rejoue le jour où la ligne existe. L'appelant
--  n'a alors rien à tirer, et n'envoie rien.
--
--  ── ON NE TIRE TOUJOURS PAS EN SQL ──────────────────────────────────
--
--  `talentId` arrive donc par l'appel, comme `sexe` et `chromatique`,
--  et pour la raison que la 0103 écrit déjà : « un `random()` en SQL
--  ferait un second générateur, qu'aucun essai ne surveille ».
--
--  ZÉRO VAUT « PAS DE TALENT », comme à la capture (0086 : `nullif(…,
--  0)`). C'est ce que le domaine rend quand `data/talents.json` ne
--  connaît pas l'espèce, et c'est plus honnête qu'un talent inventé.
-- ════════════════════════════════════════════════════════════════════

create or replace function analyses_a_annoncer(p jsonb) returns jsonb as $$
  select coalesce(jsonb_agg(x order by x->>'creeLe'), '[]'::jsonb)
  from (
    select jsonb_build_object(
             'analyseId', a.id,
             'sujetId', a.sujet_id,
             'messageId', a.message_id,
             'pseudo', j.pseudo,
             'fossile', o.nom,
             --  L'ESPÈCE QUE `rendre_fossile` CHOISIRA, et pas une
             --  autre : même source, même tri, même limite. Voir
             --  l'en-tête.
             'especeId', (
               select fe.espece_id from fossile_espece fe
                where fe.objet_id = a.objet_id
                order by fe.espece_id limit 1
             ),
             'code', a.code,
             'essais', a.annonce_essais,
             'creeLe', to_char(a.cree_le, 'YYYY-MM-DD"T"HH24:MI:SSOF')
           ) as x
      from analyse_fossile a
      join joueur j on j.id = a.joueur_id
      join objet  o on o.id = a.objet_id
     where a.annonce_le is null
       and a.sujet_id is not null
     order by a.cree_le
     limit coalesce((p->>'combien')::int, 20)
  ) s;
$$ language sql stable security definer;

revoke all on function analyses_a_annoncer(jsonb) from public, anon, authenticated;
grant execute on function analyses_a_annoncer(jsonb) to service_role;

--  ── `rendre_fossile` ACCEPTE LE TALENT ──────────────────────────────
--
--  Le corps est celui de la 0103, à trois lignes près : `v_talent`, la
--  colonne dans l'insertion, et la clé dans le verdict. Tout le reste
--  tient tel quel — le verdict gardé et rejoué (0017), les deux refus
--  de la 0013, le tirage déterministe de la 0016, le niveau 5 et la
--  première place libre de l'équipe (0103).
create or replace function rendre_fossile(p jsonb) returns jsonb as $$
declare
  v_analyse uuid := (p->>'analyseId')::uuid;
  a         record;
  esp       record;
  reste     integer;
  v         jsonb;
  v_sexe    text    := case
                         when p->>'sexe' in ('m', 'f') then p->>'sexe'
                         else 'inconnu'
                       end;
  v_chroma  boolean := coalesce((p->>'chromatique')::boolean, false);
  --  ZÉRO ET VIDE VALENT « PAS DE TALENT », comme à la capture.
  v_talent  integer := nullif(nullif(p->>'talentId', '')::integer, 0);
  v_place   smallint;
  v_pokemon uuid;
begin
  if v_analyse is null then
    raise exception 'rendre_fossile : analyseId manquant dans %', p::text;
  end if;

  select verdict into v from analyse_fossile where id = v_analyse;
  if v is not null then
    return v || jsonb_build_object('deja', true);
  end if;

  select * into a from analyse_fossile
   where id = v_analyse and etat = 'en_attente' for update;
  if not found then
    raise exception 'ANALYSE_INTROUVABLE %', v_analyse;
  end if;

  select quantite into reste from sac
   where joueur_id = a.joueur_id and objet_id = a.objet_id for update;
  if coalesce(reste, 0) < 1 then
    v := jsonb_build_object(
      'etat', 'refusee',
      'analyseId', v_analyse,
      'motif', 'FOSSILE_ABSENT',
      'detail', 'Ce fossile n''est plus dans ton sac.');
    update analyse_fossile set etat = 'refusee', verdict = v where id = v_analyse;
    return v || jsonb_build_object('deja', false);
  end if;

  select e.* into esp from fossile_espece fe
    join espece e on e.id = fe.espece_id
   where fe.objet_id = a.objet_id
   order by fe.espece_id limit 1;
  if not found then
    return jsonb_build_object(
      'etat', 'impossible',
      'analyseId', v_analyse,
      'motif', 'FOSSILE_SANS_ESPECE',
      'detail', 'Aucune espèce n''est encore rattachée à ce fossile.');
  end if;

  update sac set quantite = quantite - 1
   where joueur_id = a.joueur_id and objet_id = a.objet_id;

  select min(n) into v_place
    from generate_series(1, 6) as n
   where not exists (
     select 1 from pokemon k
      where k.joueur_id = a.joueur_id
        and k.emplacement = 'equipe'
        and k.position = n
   );

  insert into pokemon (
    joueur_id, espece_id, niveau, xp, emplacement, position,
    sexe, chromatique, talent_id
  )
  values (
    a.joueur_id, esp.id, 5, seuil(5::smallint),
    case when v_place is null then 'boite' else 'equipe' end,
    v_place, v_sexe, v_chroma, v_talent
  )
  returning id into v_pokemon;

  perform poser_les_capacites(v_pokemon);

  insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
  values (a.joueur_id, esp.id, now(), now())
      on conflict (joueur_id, espece_id) do update
         set attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);

  v := jsonb_build_object(
    'etat', 'rendue',
    'analyseId', v_analyse,
    'especeId', esp.id,
    'espece', esp.nom_fr,
    'pokemonId', v_pokemon,
    'niveau', 5,
    'sexe', v_sexe,
    'chromatique', v_chroma,
    'talentId', coalesce(v_talent, 0),
    'ou', case when v_place is null then 'boite' else 'equipe' end,
    'place', v_place);

  update analyse_fossile
     set etat = 'rendue', espece_obtenue = esp.id, verdict = v
   where id = v_analyse;

  return v || jsonb_build_object('deja', false);
end $$ language plpgsql security definer;

revoke all on function rendre_fossile(jsonb) from public, anon, authenticated;
grant execute on function rendre_fossile(jsonb) to service_role;
