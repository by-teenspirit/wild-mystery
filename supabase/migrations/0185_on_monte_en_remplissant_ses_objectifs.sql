-- ════════════════════════════════════════════════════════════════════
--  0185 · On monte de palier en remplissant ses objectifs
--
--  Callista, 27 décembre 2026 : les objectifs communs ne passent plus
--  par les arènes (« on souhaite que chacun soit libre ou non de faire
--  les arènes »), il faut remplir les dix, et chacun doit pouvoir se
--  mesurer. Jusqu'ici le palier se calculait sur les badges seuls (0018).
--
--  DIX OBJECTIFS PAR PALIER : quatre communs, quatre de groupe, deux
--  missions que le staff écrit et note lui-même. Les seuils sont ceux de
--  data/arbre.json ; un essai de contrat compare les deux.
--
--  DEUX DÉLAIS. Personne ne monte avant trois mois au palier 1, ni avant
--  douze mois au palier 2 : « on peut pas se permettre qu'en 1 mois, les
--  rapides finissent le palier 2 ». Et huit objectifs suffisent au bout
--  de neuf mois au palier 1, de dix-huit mois au palier 2, pour ceux qui
--  écrivent lentement.
--
--  CE QUI EST FAIT RESTE FAIT : un objectif atteint s'écrit dans `jalon`
--  et ne se défait pas si l'équipe change ensuite. Et un palier ne
--  redescend jamais.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · les réponses de RP ──────────────────────────────────────────
--  UNE LIGNE PAR RÉPONSE DE TROIS CENTS MOTS. Le numéro du message est la
--  clef : relire un sujet ne recompte rien.
create table if not exists reponse_de_rp (
  message_id bigint  primary key check (message_id > 0),
  sujet_id   integer not null check (sujet_id > 0),
  joueur_id  uuid    not null references joueur(id) on delete cascade,
  mots       integer not null check (mots >= 300),
  lue_le     timestamptz not null default now()
);
create index if not exists reponse_de_rp_par_joueur on reponse_de_rp (joueur_id);
comment on table reponse_de_rp is
  'Les réponses de RP d''au moins 300 mots, comptées par la relève pour les paliers (0185).';

--  LES SUJETS À LIRE : ceux du tableau des RP dont le dernier message est
--  plus récent que ce que cette tâche a lu. Son curseur vit dans
--  `releve_sujet`, décalé de trois millions pour n'y croiser personne.
create or replace function rp_a_compter(p jsonb default '{}'::jsonb) returns jsonb as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'sujetId', t.sujet_id, 'depuis', t.depuis, 'dernier', t.dernier) order by t.dernier), '[]'::jsonb)
    from (
      select r.sujet_id, max(r.dernier_message) as dernier,
             coalesce(max(s.dernier_message), 0) as depuis
        from rp r
        left join releve_sujet s on s.sujet_id = 3000000 + r.sujet_id
       where r.dernier_message is not null
       group by r.sujet_id
      having max(r.dernier_message) > coalesce(max(s.dernier_message), 0)
       order by max(r.dernier_message)
       limit least(greatest(coalesce((p->>'auPlus')::integer, 10), 1), 50)
    ) t;
$$ language sql stable security definer set search_path = public, pg_temp;

--  p = { "sujetId": 1200, "messages": [{ "id": 1, "auteurId": 4, "mots": 412 }] }
create or replace function noter_les_reponses(p jsonb) returns integer as $$
declare v_n integer;
begin
  insert into reponse_de_rp (message_id, sujet_id, joueur_id, mots)
  select (m->>'id')::bigint, (p->>'sujetId')::integer, j.id, (m->>'mots')::integer
    from jsonb_array_elements(coalesce(p->'messages', '[]'::jsonb)) m
    join joueur j on j.forum_user_id = (m->>'auteurId')::integer
   where (m->>'mots')::integer >= 300
  on conflict (message_id) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── 2 · les objectifs et ce qui est fait ────────────────────────────
create table if not exists objectif_de_palier (
  clef   text     primary key,
  palier smallint not null check (palier in (2, 3)),
  --  Nul : commun à tous.
  groupe text     check (groupe in ('hardi', 'serieux', 'malin', 'doux', 'brave', 'jovial')),
  rang   smallint not null,
  titre  text     not null,
  mesure text     not null,
  seuil  integer  not null check (seuil > 0)
);
comment on table objectif_de_palier is
  'Les objectifs que la base compte : quatre communs et quatre par groupe, à chaque palier. '
  'Les mêmes que data/arbre.json (0185).';

insert into objectif_de_palier (clef, palier, groupe, rang, titre, mesure, seuil) values
  ('c2-reponses', 2, null, 1, 'Écrire 15 réponses de RP de 300 mots', 'reponses', 15),
  ('c2-especes', 2, null, 2, 'Croiser 6 espèces différentes', 'especes_croisees', 6),
  ('c2-lieux', 2, null, 3, 'Écrire dans 4 lieux différents, zones ou villes', 'lieux', 4),
  ('c2-partenaires', 2, null, 4, 'Jouer avec 3 personnes différentes', 'partenaires', 3),
  ('c3-reponses', 3, null, 5, 'Écrire 75 réponses de RP de 300 mots', 'reponses', 75),
  ('c3-especes', 3, null, 6, 'Croiser 30 espèces différentes', 'especes_croisees', 30),
  ('c3-lieux', 3, null, 7, 'Écrire dans 14 lieux différents, zones ou villes', 'lieux', 14),
  ('c3-partenaires', 3, null, 8, 'Jouer avec 8 personnes différentes', 'partenaires', 8),
  ('hardi-2-q1', 2, 'hardi', 9, 'Fouiller 5 fois', 'fouilles', 5),
  ('hardi-2-q2', 2, 'hardi', 10, 'Revenir 2 fois dans la même zone', 'retours_zone', 2),
  ('hardi-2-q3', 2, 'hardi', 11, 'Croiser 4 espèces dans une même zone', 'especes_meme_zone', 4),
  ('hardi-2-q4', 2, 'hardi', 12, 'Gagner un combat', 'combats_gagnes', 1),
  ('hardi-3-q1', 3, 'hardi', 13, 'Fouiller 25 fois', 'fouilles', 25),
  ('hardi-3-q2', 3, 'hardi', 14, 'Revenir 8 fois dans la même zone', 'retours_zone', 8),
  ('hardi-3-q3', 3, 'hardi', 15, 'Croiser 15 espèces dans une même zone', 'especes_meme_zone', 15),
  ('hardi-3-q4', 3, 'hardi', 16, 'Gagner 4 combats', 'combats_gagnes', 4),
  ('serieux-2-q1', 2, 'serieux', 17, 'Fouiller 4 fois', 'fouilles', 4),
  ('serieux-2-q2', 2, 'serieux', 18, 'Croiser 5 espèces dans une même zone', 'especes_meme_zone', 5),
  ('serieux-2-q3', 2, 'serieux', 19, 'Croiser 2 Pokémon peu communs ou rares', 'peu_communs', 2),
  ('serieux-2-q4', 2, 'serieux', 20, 'Avoir 3 types différents en équipe', 'types_en_equipe', 3),
  ('serieux-3-q1', 3, 'serieux', 21, 'Fouiller 25 fois', 'fouilles', 25),
  ('serieux-3-q2', 3, 'serieux', 22, 'Croiser 20 espèces dans une même zone', 'especes_meme_zone', 20),
  ('serieux-3-q3', 3, 'serieux', 23, 'Croiser 12 Pokémon peu communs ou rares', 'peu_communs', 12),
  ('serieux-3-q4', 3, 'serieux', 24, 'Avoir 6 types différents en équipe', 'types_en_equipe', 6),
  ('malin-2-q1', 2, 'malin', 25, 'Avoir 3 types différents en équipe', 'types_en_equipe', 3),
  ('malin-2-q2', 2, 'malin', 26, 'Gagner un combat ou un duel sans K.O.', 'sans_ko', 1),
  ('malin-2-q3', 2, 'malin', 27, 'Dépenser 800 pokédollars en boutique', 'depenses', 800),
  ('malin-2-q4', 2, 'malin', 28, 'Échanger 1 Pokémon', 'echanges', 1),
  ('malin-3-q1', 3, 'malin', 29, 'Avoir 6 types différents en équipe', 'types_en_equipe', 6),
  ('malin-3-q2', 3, 'malin', 30, 'Gagner 5 combats ou duels sans K.O.', 'sans_ko', 5),
  ('malin-3-q3', 3, 'malin', 31, 'Dépenser 3 000 pokédollars en boutique', 'depenses', 3000),
  ('malin-3-q4', 3, 'malin', 32, 'Échanger 3 Pokémon', 'echanges', 3),
  ('doux-2-q1', 2, 'doux', 33, 'Clôturer 2 RP à plusieurs', 'rp_a_plusieurs', 2),
  ('doux-2-q2', 2, 'doux', 34, 'Confier 1 Pokémon à la pension', 'pensions', 1),
  ('doux-2-q3', 2, 'doux', 35, 'Avoir 3 types différents en équipe', 'types_en_equipe', 3),
  ('doux-2-q4', 2, 'doux', 36, 'Croiser 4 espèces dans une même zone', 'especes_meme_zone', 4),
  ('doux-3-q1', 3, 'doux', 37, 'Clôturer 10 RP à plusieurs', 'rp_a_plusieurs', 10),
  ('doux-3-q2', 3, 'doux', 38, 'Confier 5 Pokémon à la pension', 'pensions', 5),
  ('doux-3-q3', 3, 'doux', 39, 'Avoir 6 types différents en équipe', 'types_en_equipe', 6),
  ('doux-3-q4', 3, 'doux', 40, 'Croiser 15 espèces dans une même zone', 'especes_meme_zone', 15),
  ('brave-2-q1', 2, 'brave', 41, 'Gagner un combat', 'combats_gagnes', 1),
  ('brave-2-q2', 2, 'brave', 42, 'Aller au bout de un duel', 'duels_finis', 1),
  ('brave-2-q3', 2, 'brave', 43, 'Jouer 8 tours de combat', 'tours_de_combat', 8),
  ('brave-2-q4', 2, 'brave', 44, 'Envoyer 2 Pokémon différents au combat', 'pokemon_au_combat', 2),
  ('brave-3-q1', 3, 'brave', 45, 'Gagner 6 combats', 'combats_gagnes', 6),
  ('brave-3-q2', 3, 'brave', 46, 'Aller au bout de 3 duels', 'duels_finis', 3),
  ('brave-3-q3', 3, 'brave', 47, 'Jouer 35 tours de combat', 'tours_de_combat', 35),
  ('brave-3-q4', 3, 'brave', 48, 'Envoyer 6 Pokémon différents au combat', 'pokemon_au_combat', 6),
  ('jovial-2-q1', 2, 'jovial', 49, 'Fouiller 6 fois', 'fouilles', 6),
  ('jovial-2-q2', 2, 'jovial', 50, 'Trouver un morceau de fossile', 'morceaux_de_fossile', 1),
  ('jovial-2-q3', 2, 'jovial', 51, 'Fouiller 3 zones différentes', 'zones_fouillees', 3),
  ('jovial-2-q4', 2, 'jovial', 52, 'Croiser 4 espèces dans une même zone', 'especes_meme_zone', 4),
  ('jovial-3-q1', 3, 'jovial', 53, 'Fouiller 35 fois', 'fouilles', 35),
  ('jovial-3-q2', 3, 'jovial', 54, 'Trouver 6 morceaux de fossile', 'morceaux_de_fossile', 6),
  ('jovial-3-q3', 3, 'jovial', 55, 'Fouiller 9 zones différentes', 'zones_fouillees', 9),
  ('jovial-3-q4', 3, 'jovial', 56, 'Croiser 15 espèces dans une même zone', 'especes_meme_zone', 15)
on conflict (clef) do update set palier = excluded.palier, groupe = excluded.groupe,
  rang = excluded.rang, titre = excluded.titre, mesure = excluded.mesure, seuil = excluded.seuil;

--  `clef` est un objectif compté, ou une mission : `mission-2-1`,
--  `mission-2-2`, `mission-3-1`, `mission-3-2`.
create table if not exists jalon (
  joueur_id uuid not null references joueur(id) on delete cascade,
  clef      text not null check (length(clef) between 1 and 40),
  fait_le   timestamptz not null default now(),
  --  Le staff qui a noté une mission ; nul quand la relève a compté.
  par       text,
  primary key (joueur_id, clef)
);
comment on table jalon is
  'Les objectifs de palier atteints. Une ligne ne s''efface pas quand la mesure redescend (0185).';

alter table reponse_de_rp      enable row level security;
alter table objectif_de_palier enable row level security;
alter table jalon              enable row level security;
revoke all on reponse_de_rp, objectif_de_palier, jalon from public, anon, authenticated;

--  DEPUIS QUAND IL EST À SON PALIER. Nul au palier 1 : on compte alors
--  depuis la validation (`dote_le`), ou depuis l'arrivée en base.
alter table joueur add column if not exists palier_depuis timestamptz;
comment on column joueur.palier_depuis is
  'Le jour où il a atteint son palier actuel. Nul au palier 1 (0185).';

-- ── 3 · ce que la base compte ───────────────────────────────────────
--  LES MÊMES CHIFFRES QUE LE CARNET quand ils existent (`stats_du_joueur`) :
--  deux comptes d'une même chose finiraient par se contredire.
create or replace function mesures_de_palier(p_joueur uuid) returns jsonb as $$
declare
  s jsonb := stats_du_joueur(p_joueur);
begin
  return jsonb_build_object(
    'reponses',        (select count(*) from reponse_de_rp where joueur_id = p_joueur),
    --  DÈS LA RENCONTRE, sans attendre la clôture qui remplit le Pokédex.
    'especes_croisees', (select count(*) from (
        select espece_id from pokedex where joueur_id = p_joueur
        union
        select (charge->>'especeId')::integer from registre
         where joueur_id = p_joueur and type = 'croise') x),
    'lieux',           (select count(*) from lieux_du_joueur(p_joueur) l where l.visite),
    'partenaires',     coalesce((s->>'partenaires')::integer, 0),
    'fouilles',        coalesce((s->>'fouilles')::integer, 0),
    'rp_a_plusieurs',  coalesce((s->>'rpAPlusieurs')::integer, 0),
    'types_en_equipe', coalesce((s->>'typesEnEquipe')::integer, 0),
    'combats_gagnes',  coalesce((s->>'combatsGagnes')::integer, 0),
    'depenses',        coalesce((s->>'depenses')::integer, 0),
    'pensions',        coalesce((s->>'pensions')::integer, 0),
    --  REVENIR, C'EST Y RÉÉCRIRE : le premier sujet n'est pas un retour.
    'retours_zone',    greatest(coalesce((s->>'memeZone')::integer, 0) - 1, 0),
    'especes_meme_zone', coalesce((
        select max(n) from (
          select count(distinct charge->>'especeId') as n from registre
           where joueur_id = p_joueur and type = 'croise' group by zone_id) z), 0),
    'peu_communs',     (select count(*) from registre
                         where joueur_id = p_joueur and type = 'croise'
                           and charge->>'rarete' in ('peu commun', 'rare')),
    --  UN FOSSILE ENTIER VAUT SES TROIS MORCEAUX.
    'morceaux_de_fossile', (select coalesce(sum(case issue when 'fossile' then 3 else 1 end), 0)
                              from fouille
                             where joueur_id = p_joueur and issue in ('morceau', 'fossile')),
    'zones_fouillees', (select count(distinct zone_id) from fouille where joueur_id = p_joueur),
    --  AUCUN DES SIENS À ZÉRO, à aucun tour. Les 2v2 n'y sont pas : le tour
    --  n'y garde que les PV de la première place.
    'sans_ko',         (select count(*) from combat c
                         where c.format = 1
                           and ((c.joueur_id = p_joueur and c.etat = 'victoire')
                             or (c.adverse_joueur_id = p_joueur and c.etat = 'defaite'))
                           and not exists (
                             select 1 from combat_tour t where t.combat_id = c.id
                                and case when c.joueur_id = p_joueur then t.pv_joueur
                                         else t.pv_sauvage end = 0)),
    --  LE MARCHÉ, DES DEUX CÔTÉS, ET L'ÉCHANGE MIRACLE.
    'echanges',        (select count(*) from marche_annonce a
                          join marche_proposition q on q.annonce_id = a.id and q.etat = 'acceptee'
                         where a.sorte = 'echange' and a.etat = 'conclue'
                           and p_joueur in (a.joueur_id, q.joueur_id))
                     + (select count(*) from miracle
                         where joueur_id = p_joueur and etat = 'echange'),
    --  UN FORFAIT NE COMPTE PAS POUR QUI ABANDONNE, mais compte pour l'autre.
    'duels_finis',     (select count(*) from combat c
                         where c.genre = 'duel' and c.etat in ('victoire', 'defaite')
                           and p_joueur in (c.joueur_id, c.adverse_joueur_id)
                           and ((c.etat = 'victoire') = (c.joueur_id = p_joueur)
                             or not exists (select 1 from combat_tour t
                                             where t.combat_id = c.id and t.demande = 'renoncer'))),
    --  EN DUEL, LES TOURS ALTERNENT : un sur deux est à lui.
    'tours_de_combat', (select coalesce(sum(case when c.genre = 'duel' then (t.n + 1) / 2 else t.n end), 0)
                          from combat c
                         cross join lateral (select count(*) as n from combat_tour
                                              where combat_id = c.id) t
                         where p_joueur in (c.joueur_id, c.adverse_joueur_id)),
    'pokemon_au_combat', (select count(distinct x.id) from combat c
                          left join combat_tour t on t.combat_id = c.id
                         cross join lateral (select unnest(
                             case when c.joueur_id = p_joueur
                                  then array[c.pokemon_id, c.pokemon2_id, t.pokemon_id]
                                  else array[c.adverse_pokemon_id, c.adverse_pokemon2_id,
                                             t.adverse_pokemon_id] end) as id) x
                         where p_joueur in (c.joueur_id, c.adverse_joueur_id)
                           and x.id is not null));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 4 · où il en est ────────────────────────────────────────────────
create or replace function palier_du_joueur(p_joueur uuid) returns jsonb as $$
declare
  v_j       joueur%rowtype;
  v_mes     jsonb;
  v_vers    smallint;
  v_depuis  timestamptz;
  v_tot     timestamptz;
  v_pouce   timestamptz;
  v_liste   jsonb;
  v_faits   integer;
begin
  select * into v_j from joueur where id = p_joueur;
  if not found then return null; end if;
  if v_j.palier >= 3 or v_j.groupe is null then
    return jsonb_build_object('palier', v_j.palier, 'vers', null, 'groupe', v_j.groupe);
  end if;
  v_vers   := v_j.palier + 1;
  v_depuis := coalesce(v_j.palier_depuis, v_j.dote_le, v_j.cree_le);
  v_tot    := v_depuis + case v_vers when 2 then interval '3 months' else interval '12 months' end;
  v_pouce  := v_depuis + case v_vers when 2 then interval '9 months' else interval '18 months' end;
  v_mes    := mesures_de_palier(p_joueur);

  select jsonb_agg(jsonb_build_object(
           'clef', x.clef, 'titre', x.titre, 'genre', x.genre, 'seuil', x.seuil,
           'vaut', x.vaut, 'fait', x.fait) order by x.rang),
         count(*) filter (where x.fait)
    into v_liste, v_faits
    from (
      select o.clef, o.titre, case when o.groupe is null then 'commun' else 'groupe' end as genre,
             o.seuil, least(coalesce((v_mes->>o.mesure)::integer, 0), o.seuil) as vaut,
             k.clef is not null or coalesce((v_mes->>o.mesure)::integer, 0) >= o.seuil as fait,
             o.rang::integer as rang
        from objectif_de_palier o
        left join jalon k on k.joueur_id = p_joueur and k.clef = o.clef
       where o.palier = v_vers and (o.groupe is null or o.groupe = v_j.groupe)
      union all
      select m.clef, 'Mission ' || n || ', donnée par le staff', 'mission', null, null,
             exists (select 1 from jalon k where k.joueur_id = p_joueur and k.clef = m.clef),
             1000 + n
        from generate_series(1, 2) n
       cross join lateral (select 'mission-' || v_vers || '-' || n as clef) m
    ) x;

  return jsonb_build_object(
    'palier', v_j.palier, 'vers', v_vers, 'groupe', v_j.groupe,
    'auPlusTot', v_tot, 'coupDePouce', v_pouce,
    'faits', v_faits, 'total', jsonb_array_length(v_liste),
    'ouvre', now() >= v_tot
             and (v_faits >= jsonb_array_length(v_liste) or (now() >= v_pouce and v_faits >= 8)),
    'objectifs', v_liste);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 5 · monter ──────────────────────────────────────────────────────
--  UN SEUL PALIER À LA FOIS, ET JAMAIS EN ARRIÈRE. Les jalons des DEUX
--  paliers s'écrivent dès qu'ils sont atteints : l'avance reste acquise.
--  repart de la 0018 : même forme de réponse, `{ nombre, changements }`.
create or replace function paliers_appliquer(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_x record;
  v_mes jsonb;
  v_etat jsonb;
  v_changements jsonb := '[]'::jsonb;
begin
  for v_x in select id, pseudo, palier, groupe from joueur
              where palier < 3 and groupe is not null order by pseudo loop
    v_mes := mesures_de_palier(v_x.id);
    insert into jalon (joueur_id, clef)
    select v_x.id, o.clef from objectif_de_palier o
     where (o.groupe is null or o.groupe = v_x.groupe)
       and o.palier > v_x.palier
       and coalesce((v_mes->>o.mesure)::integer, 0) >= o.seuil
    on conflict do nothing;

    v_etat := palier_du_joueur(v_x.id);
    if (v_etat->>'ouvre')::boolean then
      --  `palier = v_x.palier` : deux passages qui se croisent ne montent
      --  pas deux fois.
      update joueur set palier = palier + 1, palier_depuis = now()
       where id = v_x.id and palier = v_x.palier;
      if found then
        v_changements := v_changements || jsonb_build_object(
          'joueurId', v_x.id, 'pseudo', v_x.pseudo,
          'avant', v_x.palier, 'apres', v_x.palier + 1);
      end if;
    end if;
  end loop;
  return jsonb_build_object(
    'nombre', jsonb_array_length(v_changements), 'changements', v_changements);
end $$ language plpgsql security definer set search_path = public, pg_temp;

comment on function paliers_appliquer(jsonb) is
  'Écrit les objectifs atteints, monte qui le peut, rend ce qui a changé (0185). '
  'Le rang affiché sur Forumactif n''est PAS touché.';

--  LE BARÈME DES BADGES N'A PLUS DE LECTEUR.
drop function if exists paliers_a_revoir();
drop function if exists palier_pour(bigint);

-- ── 6 · le carnet ───────────────────────────────────────────────────
do $migration$
declare
  v_def   text := pg_get_functiondef('mon_avancement(jsonb)'::regprocedure);
  v_avant constant text := $m$    'mesures', mesures_du_joueur(v_moi),$m$;
begin
  if position('palier_du_joueur' in v_def) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, v_avant, ''))) <> length(v_avant) then
    raise exception 'MON_AVANCEMENT_A_CHANGE : « mesures » n''est pas où on l''attend';
  end if;
  execute replace(v_def, v_avant, v_avant || $m$
    'palier',  palier_du_joueur(v_moi),$m$);
end
$migration$;

-- ── 7 · le staff note les missions ──────────────────────────────────
create or replace function missions_du_membre(p jsonb) returns jsonb as $$
declare v_joueur uuid;
begin
  if staff_de_la_session() is null then raise exception 'PAS_STAFF'; end if;
  select id into v_joueur from joueur where forum_user_id = (p->>'forumUserId')::integer;
  if v_joueur is null then raise exception 'JOUEUR_INCONNU'; end if;
  return palier_du_joueur(v_joueur);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

--  p = { "forumUserId": 4, "clef": "mission-2-1", "faite": true }
create or replace function noter_une_mission(p jsonb) returns jsonb as $$
declare
  v_par    text := staff_de_la_session();
  v_joueur uuid;
  v_palier smallint;
begin
  if v_par is null then raise exception 'PAS_STAFF'; end if;
  select id, palier into v_joueur, v_palier
    from joueur where forum_user_id = (p->>'forumUserId')::integer;
  if v_joueur is null then raise exception 'JOUEUR_INCONNU'; end if;
  --  SEULEMENT CELLES DU PALIER SUIVANT : les autres sont passées, ou pas
  --  encore données.
  if p->>'clef' is null
     or p->>'clef' not in ('mission-' || (v_palier + 1) || '-1', 'mission-' || (v_palier + 1) || '-2') then
    raise exception 'MISSION_INCONNUE';
  end if;
  if coalesce((p->>'faite')::boolean, true) then
    insert into jalon (joueur_id, clef, par) values (v_joueur, p->>'clef', v_par)
    on conflict do nothing;
  else
    delete from jalon where joueur_id = v_joueur and clef = p->>'clef';
  end if;
  return palier_du_joueur(v_joueur);
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── 8 · qui a le droit ──────────────────────────────────────────────
revoke all on function rp_a_compter(jsonb), noter_les_reponses(jsonb), mesures_de_palier(uuid),
  palier_du_joueur(uuid), paliers_appliquer(jsonb), missions_du_membre(jsonb),
  noter_une_mission(jsonb) from public, anon, authenticated;
grant execute on function rp_a_compter(jsonb), noter_les_reponses(jsonb), mesures_de_palier(uuid),
  palier_du_joueur(uuid), paliers_appliquer(jsonb) to service_role;
grant execute on function missions_du_membre(jsonb), noter_une_mission(jsonb) to authenticated;
