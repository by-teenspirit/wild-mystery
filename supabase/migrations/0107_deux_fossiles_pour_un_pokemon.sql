-- ════════════════════════════════════════════════════════════════════
--  0107 — deux fossiles pour un pokémon
--
--  « Certains fonctionnent à 2 pour faire arriver un pokémon
--  différent. » — Callista, 7 décembre 2026, suivie des quatre
--  combinaisons de Galar.
--
--  ── CE QUE LA 0105 AVAIT LAISSÉ OUVERT ──────────────────────────────
--
--  `data/fossiles.json` portait depuis le 7 octobre une note nommée
--  `_absents` : « Les quatre fossiles de la 8G ne sont PAS ici. Dans
--  les jeux ils se combinent par PAIRES […] les y faire entrer
--  demanderait de réintroduire un appariement, ce qui est une décision
--  de jeu. Les quatre espèces sont dans la faune du forum, elles
--  n'attendent qu'une règle. » La règle est arrivée.
--
--  La 0013 refusait déjà ces fossiles proprement, par
--  `FOSSILE_SANS_ESPECE` : aucune ligne dans `fossile_espece`, donc
--  aucun réveil, et l'analyse se rejoue le jour où la règle existe.
--  C'est ce jour-là.
--
--  ── UN HAUT ET UN BAS, JAMAIS DEUX DU MÊME CÔTÉ ─────────────────────
--
--  Oiseau et Poisson sont des moitiés HAUTES, Dragon et Aileron des
--  moitiés BASSES. D'où quatre combinaisons et non six : Oiseau +
--  Poisson ne donne rien, et ce n'est pas un oubli de la table.
--
--  La colonne `haut_id` porte donc toujours l'Oiseau ou le Poisson.
--  `demander_une_analyse` RANGE SES DEUX OBJETS avant de chercher :
--  sans ça, la moitié des demandes ne trouveraient rien selon l'ordre
--  dans lequel le joueur a cliqué, et le refus parlerait d'une paire
--  inconnue alors qu'elle existe.
--
--  ── POURQUOI UNE COLONNE ET PAS UNE TABLE DE LIAISON ────────────────
--
--  `analyse_fossile.objet_id_2` est nullable, et c'est tout. Une table
--  « les objets d'une analyse » permettrait trois fossiles, quatre,
--  zéro — des états qu'aucune règle ne produit et que chaque lecture
--  devrait pourtant écarter. Deux au plus, et la seconde peut manquer :
--  la contrainte est dans le type.
--
--  ── CE QUI NE CHANGE PAS ────────────────────────────────────────────
--
--  · le verdict est gardé et rejoué (0017) ;
--  · les deux refus de la 0013 survivent, et le premier s'applique
--    maintenant aux DEUX objets ;
--  · rien n'est tiré en SQL (0103, 0105) : sexe, éclat et talent
--    arrivent toujours par l'appel ;
--  · niveau 5 et première place libre de l'équipe (0103).
--
--  ── CE QU'UNE PAIRE COÛTE ───────────────────────────────────────────
--
--  DEUX fossiles entiers, donc jusqu'à six morceaux. C'est cher, et
--  c'est la règle des jeux. Le sujet t99 le dit en toutes lettres.
-- ════════════════════════════════════════════════════════════════════

--  ── LA TABLE DES PAIRES ─────────────────────────────────────────────
--
--  Remplie par `supabase/seeds/fossiles.sql`, dérivé de
--  `data/fossiles.json` : aucune paire ne s'écrit à la main, ici pas
--  plus qu'ailleurs.
create table if not exists fossile_paire (
  haut_id   integer not null references objet (id),
  bas_id    integer not null references objet (id),
  espece_id integer not null references espece (id),
  --  UN FOSSILE NE SE COMBINE PAS AVEC LUI-MÊME. Deux Fossiles Oiseau
  --  sont deux moitiés hautes.
  constraint fossile_paire_deux_objets check (haut_id <> bas_id),
  primary key (haut_id, bas_id)
);

--  UNE ESPÈCE, UNE SEULE PAIRE — la règle « une espèce, un fossile »
--  du 7 octobre, appliquée aux paires. Deux chemins vers Galvagon
--  rendraient le Pokédex menteur sur la façon dont on l'a obtenu.
create unique index if not exists fossile_paire_espece
  on fossile_paire (espece_id);

alter table fossile_paire enable row level security;
revoke all on table fossile_paire from public, anon, authenticated;
grant select on table fossile_paire to service_role;

--  ── LA SECONDE MOITIÉ D'UNE ANALYSE ─────────────────────────────────
alter table analyse_fossile
  add column if not exists objet_id_2 integer references objet (id);

comment on column analyse_fossile.objet_id_2 is
  'La seconde moitié, pour les quatre fossiles de Galar (0107). Nulle '
  'pour les onze autres, qui rendent une espèce à eux seuls.';

-- ── demander, avec une moitié ou avec deux ──────────────────────────
create or replace function demander_une_analyse(p jsonb) returns jsonb as $$
declare
  v_objet   integer := (p->>'objetId')::integer;
  v_objet2  integer := nullif(p->>'objetId2', '')::integer;
  v_message bigint  := (p->>'messageId')::bigint;
  v_sujet   integer := nullif(p->>'sujetId', '')::integer;
  v_code    text    := p->>'code';
  v_joueur  uuid;
  v_nom     text;
  v_nom2    text;
  v_famille text;
  v_reste   integer;
  v_haut    integer;
  v_bas     integer;
  v_deja    record;
  v_id      uuid;
begin
  if v_objet is null then
    raise exception 'demander_une_analyse : objetId manquant dans %', p::text;
  end if;
  if v_message is null then
    raise exception 'demander_une_analyse : messageId manquant dans %', p::text;
  end if;
  if v_code is null or v_code = '' then
    raise exception 'demander_une_analyse : code manquant pour le message %', v_message;
  end if;

  --  ── DÉJÀ DEMANDÉE ? ──────────────────────────────────────────────
  --  Le même message relu au passage suivant ne crée pas une seconde
  --  analyse : il rend celle qui existe.
  select * into v_deja from analyse_fossile where message_id = v_message;
  if found then
    return jsonb_build_object(
      'etat', 'acceptee', 'analyseId', v_deja.id,
      'objetId', v_deja.objet_id,
      'objetId2', v_deja.objet_id_2,
      'fossile', (select nom from objet where id = v_deja.objet_id),
      'deja', true);
  end if;

  select id into v_joueur from joueur
   where forum_user_id = (p->>'forumUserId')::int;
  if v_joueur is null then
    raise exception 'COMPTE_NON_LIE %', coalesce(p->>'forumUserId', 'null');
  end if;

  select nom, famille into v_nom, v_famille from objet where id = v_objet;
  if v_nom is null then
    return jsonb_build_object(
      'etat', 'refusee', 'motif', 'OBJET_INCONNU',
      'detail', 'Cet objet n''existe pas au catalogue.');
  end if;
  if v_famille <> 'fossile' then
    return jsonb_build_object(
      'etat', 'refusee', 'motif', 'PAS_UN_FOSSILE',
      'detail', format('%s n''est pas un fossile.', v_nom));
  end if;

  --  ── LA SECONDE MOITIÉ, SI ELLE EST LÀ ────────────────────────────
  if v_objet2 is not null then
    select nom, famille into v_nom2, v_famille from objet where id = v_objet2;
    if v_nom2 is null then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'OBJET_INCONNU',
        'detail', 'Le second objet n''existe pas au catalogue.');
    end if;
    if v_famille <> 'fossile' then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'PAS_UN_FOSSILE',
        'detail', format('%s n''est pas un fossile.', v_nom2));
    end if;
    --  ON RANGE AVANT DE CHERCHER : la table ne connaît qu'un sens.
    select fp.haut_id, fp.bas_id into v_haut, v_bas from fossile_paire fp
     where (fp.haut_id = v_objet  and fp.bas_id = v_objet2)
        or (fp.haut_id = v_objet2 and fp.bas_id = v_objet);
    if not found then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'PAIRE_INCONNUE',
        'detail', format(
          '%s et %s ne se combinent pas.', v_nom, v_nom2));
    end if;
  else
    --  UNE MOITIÉ TOUTE SEULE NE SE RÉVEILLE PAS, et on le dit ici
    --  plutôt qu'à la relève : le joueur a la réponse tout de suite.
    if exists (
      select 1 from fossile_paire fp
       where fp.haut_id = v_objet or fp.bas_id = v_objet
    ) then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'MOITIE_SEULE',
        'detail', format(
          '%s ne réveille rien tout seul : il lui faut l''autre moitié.',
          v_nom));
    end if;
  end if;

  --  ON NE CONSOMME RIEN ICI. Le fossile est retiré du sac par
  --  `rendre_fossile`, et c'est le seul endroit qui le fait. On
  --  vérifie seulement qu'il est là, pour refuser tout de suite.
  select quantite into v_reste from sac
   where joueur_id = v_joueur and objet_id = v_objet;
  if coalesce(v_reste, 0) < 1 then
    return jsonb_build_object(
      'etat', 'refusee', 'motif', 'FOSSILE_ABSENT',
      'detail', format('%s n''est pas dans ton sac.', v_nom));
  end if;
  if v_objet2 is not null then
    select quantite into v_reste from sac
     where joueur_id = v_joueur and objet_id = v_objet2;
    if coalesce(v_reste, 0) < 1 then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'FOSSILE_ABSENT',
        'detail', format('%s n''est pas dans ton sac.', v_nom2));
    end if;
  end if;

  --  RANGÉS DANS LE SENS DE LA TABLE, pour que tout ce qui lit
  --  l'analyse ensuite n'ait plus à se poser la question.
  insert into analyse_fossile
    (joueur_id, objet_id, objet_id_2, message_id, sujet_id, code)
  values (
    v_joueur,
    coalesce(v_haut, v_objet),
    v_bas,
    v_message, v_sujet, v_code)
  returning id into v_id;

  return jsonb_build_object(
    'etat', 'acceptee', 'analyseId', v_id,
    'objetId', coalesce(v_haut, v_objet),
    'objetId2', v_bas,
    'fossile', case when v_bas is null then v_nom
                    else (select o.nom from objet o where o.id = v_haut)
                         || ' + '
                         || (select o.nom from objet o where o.id = v_bas)
               end,
    'deja', false);
end $$ language plpgsql security definer;

revoke all on function demander_une_analyse(jsonb) from public, anon, authenticated;
grant execute on function demander_une_analyse(jsonb) to service_role;

-- ── la file d'annonce connaît les paires ────────────────────────────
--
--  `especeId` SERT À TIRER LE SEXE ET LE TALENT avant d'appeler
--  (0105). Pour une paire, l'espèce vient de `fossile_paire` ; le tri
--  et la limite de `fossile_espece` n'ont pas de sens là, puisqu'une
--  paire ne rend qu'une espèce et que l'index unique le garantit.
create or replace function analyses_a_annoncer(p jsonb) returns jsonb as $$
  select coalesce(jsonb_agg(x order by x->>'creeLe'), '[]'::jsonb)
  from (
    select jsonb_build_object(
             'analyseId', a.id,
             'sujetId', a.sujet_id,
             'messageId', a.message_id,
             'pseudo', j.pseudo,
             'fossile', case when a.objet_id_2 is null then o.nom
                             else o.nom || ' + ' || o2.nom end,
             'especeId', case
               when a.objet_id_2 is null then (
                 select fe.espece_id from fossile_espece fe
                  where fe.objet_id = a.objet_id
                  order by fe.espece_id limit 1
               )
               else (
                 select fp.espece_id from fossile_paire fp
                  where fp.haut_id = a.objet_id and fp.bas_id = a.objet_id_2
               )
             end,
             'code', a.code,
             'essais', a.annonce_essais,
             'creeLe', to_char(a.cree_le, 'YYYY-MM-DD"T"HH24:MI:SSOF')
           ) as x
      from analyse_fossile a
      join joueur j on j.id = a.joueur_id
      join objet  o on o.id = a.objet_id
      left join objet o2 on o2.id = a.objet_id_2
     where a.annonce_le is null
       and a.sujet_id is not null
     order by a.cree_le
     limit coalesce((p->>'combien')::int, 20)
  ) s;
$$ language sql stable security definer;

revoke all on function analyses_a_annoncer(jsonb) from public, anon, authenticated;
grant execute on function analyses_a_annoncer(jsonb) to service_role;

-- ── rendre, en consommant une moitié ou deux ────────────────────────
create or replace function rendre_fossile(p jsonb) returns jsonb as $$
declare
  v_analyse uuid := (p->>'analyseId')::uuid;
  a         record;
  esp       record;
  reste     integer;
  manquant  text;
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

  --  ── LES DEUX MOITIÉS SONT-ELLES ENCORE LÀ ? ──────────────────────
  --
  --  LES DEUX, ET VERROUILLÉES AVANT DE DÉBITER QUOI QUE CE SOIT. Si
  --  on retirait l'Oiseau puis découvrait le Dragon parti, le joueur
  --  aurait perdu un fossile pour rien. On regarde d'abord, on débite
  --  ensuite.
  --  `coalesce(objet_id_2, objet_id)` RÉDUIT LE COUPLE À UN SEUL
  --  ÉLÉMENT quand il n'y a pas de seconde moitié : `in (x, x)` vaut
  --  `= x`, et les onze fossiles d'avant se comportent exactement
  --  comme avant.
  perform 1 from sac
   where joueur_id = a.joueur_id
     and objet_id in (a.objet_id, coalesce(a.objet_id_2, a.objet_id))
   for update;

  select o.nom into manquant
    from objet o
   where o.id in (a.objet_id, coalesce(a.objet_id_2, a.objet_id))
     and coalesce((select s.quantite from sac s
                    where s.joueur_id = a.joueur_id
                      and s.objet_id = o.id), 0) < 1
   order by o.id
   limit 1;
  if manquant is not null then
    v := jsonb_build_object(
      'etat', 'refusee',
      'analyseId', v_analyse,
      'motif', 'FOSSILE_ABSENT',
      'detail', format('%s n''est plus dans ton sac.', manquant));
    update analyse_fossile set etat = 'refusee', verdict = v where id = v_analyse;
    return v || jsonb_build_object('deja', false);
  end if;

  --  ── QUELLE ESPÈCE ? ──────────────────────────────────────────────
  if a.objet_id_2 is null then
    select e.* into esp from fossile_espece fe
      join espece e on e.id = fe.espece_id
     where fe.objet_id = a.objet_id
     order by fe.espece_id limit 1;
  else
    select e.* into esp from fossile_paire fp
      join espece e on e.id = fp.espece_id
     where fp.haut_id = a.objet_id and fp.bas_id = a.objet_id_2;
  end if;
  if not found then
    return jsonb_build_object(
      'etat', 'impossible',
      'analyseId', v_analyse,
      'motif', 'FOSSILE_SANS_ESPECE',
      'detail', 'Aucune espèce n''est encore rattachée à ce fossile.');
  end if;

  update sac set quantite = quantite - 1
   where joueur_id = a.joueur_id and objet_id = a.objet_id;
  if a.objet_id_2 is not null then
    update sac set quantite = quantite - 1
     where joueur_id = a.joueur_id and objet_id = a.objet_id_2;
  end if;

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
