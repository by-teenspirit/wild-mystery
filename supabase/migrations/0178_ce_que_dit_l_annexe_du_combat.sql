-- ════════════════════════════════════════════════════════════════════
--  0178 · CE QUE DIT L'ANNEXE DU COMBAT
--
--  « Tout ce qui est dit dans l'annexe, faut que ce soit en place sur
--  le forum. » — Callista, 26 décembre 2026.
--
--    1. le Super Bonbon fait gagner un niveau ;
--    2. un défi vise un dresseur, en 1v1 ou en 2v2, et se refuse ;
--    3. deux dresseurs mettent fin au combat d'un commun accord ;
--    4. le combat en 2v2.
--
--  À PASSER AVANT de redéployer la relève.
-- ════════════════════════════════════════════════════════════════════

-- ═══ 0 · deux objets différents dans le même message ═════════════════
--
--  En 2v2 un dresseur peut donner une Potion à l'un et une Super Potion
--  à l'autre. La clé de la 0176 n'en aurait gardé qu'une : l'autre
--  aurait soigné sans quitter le sac.

drop index if exists registre_une_fois;
create unique index registre_une_fois on registre (
  message_id, type,
  (coalesce(charge->>'pokemonId',
            case when type = 'objet_utilise'::evenement then charge->>'objetId' end, ''))
);

--  repart de la 0176
create or replace function registre_inscrire(p jsonb) returns integer as $$
declare n integer;
begin
  insert into registre (sujet_id, joueur_id, message_id, type, charge, code)
  values (
    (p->>'sujetId')::bigint,
    (p->>'joueurId')::uuid,
    (p->>'messageId')::bigint,
    (p->>'type')::evenement,
    p->'charge',
    p->>'code'
  )
  on conflict (
    message_id, type,
    (coalesce(charge->>'pokemonId',
              case when type = 'objet_utilise'::evenement then charge->>'objetId' end, ''))
  ) do nothing;
  get diagnostics n = row_count;
  return n;
end $$ language plpgsql security definer;

-- ═══ 1 · le Super Bonbon ═════════════════════════════════════════════
--
--  UN NIVEAU PAR BONBON, et l'expérience part du seuil du niveau
--  atteint. Ce qui dépassait déjà n'est pas repris.

create or replace function donner_un_super_bonbon(p jsonb)
returns jsonb as $$
declare
  v_pokemon uuid := (p->>'pokemonId')::uuid;
  v_pok     record;
  v_objet   integer;
begin
  select pk.id, pk.joueur_id, pk.niveau, pk.xp into v_pok
    from pokemon pk
   where pk.id = v_pokemon and pk.joueur_id in (select mes_joueurs())
   for update;
  if not found then
    raise exception 'POKEMON_PAS_A_MOI';
  end if;
  if v_pok.niveau >= 100 then
    return jsonb_build_object('fait', false, 'raison', 'NIVEAU_100');
  end if;
  --  PAS PENDANT UN COMBAT : ses PV et son attaque changeraient sous
  --  les yeux de l'autre dresseur.
  if exists (
    select 1 from combat c where c.etat = 'ouvert' and v_pokemon in (
      c.pokemon_id, c.adverse_pokemon_id, c.pokemon2_id, c.adverse_pokemon2_id)
  ) then
    return jsonb_build_object('fait', false, 'raison', 'EN_COMBAT');
  end if;

  select id into v_objet from objet where slug = 'rare-candy';
  update sac set quantite = quantite - 1
   where joueur_id = v_pok.joueur_id and objet_id = v_objet and quantite > 0;
  if not found then
    return jsonb_build_object('fait', false, 'raison', 'PAS_DE_BONBON');
  end if;
  delete from sac
   where joueur_id = v_pok.joueur_id and objet_id = v_objet and quantite = 0;

  update pokemon set xp = greatest(xp, seuil((v_pok.niveau + 1)::smallint))
   where id = v_pokemon;
  perform monter_niveaux(v_pokemon);

  return jsonb_build_object(
    'fait', true, 'niveau', (select niveau from pokemon where id = v_pokemon));
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function donner_un_super_bonbon(jsonb) from public, anon;
grant execute on function donner_un_super_bonbon(jsonb) to authenticated, service_role;

-- ═══ 2 · le défi vise quelqu'un, et dit combien de Pokémon ═══════════

alter table defi
  add column if not exists contre_id uuid references joueur (id) on delete cascade,
  add column if not exists format smallint not null default 1;
alter table defi drop constraint if exists defi_format_connu;
alter table defi add constraint defi_format_connu check (format in (1, 2));
alter table defi drop constraint if exists defi_etat_check;
alter table defi add constraint defi_etat_check
  check (etat in ('ouvert', 'accepte', 'retire', 'refuse', 'expire'));

alter table combat
  add column if not exists format smallint not null default 1,
  add column if not exists pokemon2_id uuid references pokemon (id) on delete set null,
  add column if not exists adverse_pokemon2_id uuid references pokemon (id) on delete set null,
  add column if not exists arret_demande_par uuid references joueur (id) on delete set null,
  add column if not exists arret_message_id integer;
alter table combat drop constraint if exists combat_format_connu;
alter table combat add constraint combat_format_connu check (format in (1, 2));

/*  LES DRESSEURS QU'ON PEUT DÉFIER : une fiche validée et un Pokémon en
    équipe. Le nombre sert au 2v2, qui en demande deux.  */
create or replace function dresseurs_a_defier(p jsonb default '{}'::jsonb)
returns jsonb as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'forumUserId', j.forum_user_id, 'nom', j.pseudo, 'pokemon', e.n
         ) order by lower(j.pseudo)), '[]'::jsonb)
    from joueur j
   cross join lateral (
     select count(*) as n from pokemon k
      where k.joueur_id = j.id and k.emplacement = 'equipe') e
   where j.groupe is not null and j.pseudo is not null and btrim(j.pseudo) <> ''
     and j.forum_user_id is not null and e.n > 0
     and j.forum_user_id is distinct from nullif(p->>'forumUserId', '')::integer;
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function dresseurs_a_defier(jsonb) from public;
grant execute on function dresseurs_a_defier(jsonb) to anon, authenticated, service_role;

/*  Les deux premiers de l'équipe encore debout dans ce sujet.  */
create or replace function duel_debout(p_sujet integer, p_joueur uuid, p_n integer)
returns table (id uuid, rang integer) as $$
  select g.id, (row_number() over (order by g.rang))::integer
    from duel_engages(p_joueur, p_n) g
    left join pv_du_sujet ps on ps.sujet_id = p_sujet and ps.pokemon_id = g.id
   where coalesce(ps.pv, 1) > 0;
$$ language sql stable security definer set search_path = public, extensions;
revoke all on function duel_debout(integer, uuid, integer) from public, anon, authenticated;

--  repart de la 0098
create or replace function ouvrir_un_defi(p jsonb)
returns jsonb as $$
declare
  v_sujet   integer := (p->>'sujetId')::integer;
  v_message integer := (p->>'messageId')::integer;
  v_joueur  uuid    := (p->>'joueurId')::uuid;
  v_deja    defi%rowtype;
  v_autre   uuid;
  v_id      uuid;
  v_pok     uuid;
  v_contre  uuid;
  v_visage  integer := nullif(p->>'contre', '')::integer;
  v_format  smallint := coalesce(nullif(p->>'format', '')::smallint, 1);
begin
  if v_sujet is null or v_message is null or v_joueur is null then
    raise exception 'DEFI_PARAMETRES_MANQUANTS';
  end if;
  select * into v_deja from defi where message_id = v_message;
  if found then
    return jsonb_build_object(
      'defiId', v_deja.id, 'ouvert', false, 'etat', v_deja.etat, 'raison', 'DEJA_LU'
    );
  end if;
  select id into v_autre from combat
   where sujet_id = v_sujet and etat = 'ouvert'
     and (joueur_id = v_joueur or adverse_joueur_id = v_joueur);
  if v_autre is not null then
    return jsonb_build_object('ouvert', false, 'raison', 'COMBAT_EN_COURS');
  end if;

  select id into v_autre from defi where sujet_id = v_sujet and etat = 'ouvert';
  if v_autre is not null then
    return jsonb_build_object(
      'defiId', v_autre, 'ouvert', false, 'raison', 'DEFI_EN_COURS'
    );
  end if;
  select pk.id into v_pok
    from pokemon pk
   where pk.joueur_id = v_joueur and pk.emplacement = 'equipe'
   order by pk.position asc nulls last, pk.capture_le asc
   limit 1;
  if v_pok is null then
    return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_VIDE');
  end if;

  if v_visage is not null then
    select id into v_contre from joueur where forum_user_id = v_visage;
    if v_contre is null then
      return jsonb_build_object('ouvert', false, 'raison', 'DRESSEUR_INCONNU');
    end if;
    if v_contre = v_joueur then
      return jsonb_build_object('ouvert', false, 'raison', 'C_EST_TOI');
    end if;
    if not exists (select 1 from pokemon
                    where joueur_id = v_contre and emplacement = 'equipe') then
      return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_VIDE_CHEZ_LUI');
    end if;
  end if;
  if v_format = 2 then
    if (select count(*) from duel_debout(v_sujet, v_joueur, 6)) < 2 then
      return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_TROP_PETITE');
    end if;
    if v_contre is not null
       and (select count(*) from duel_debout(v_sujet, v_contre, 6)) < 2 then
      return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_TROP_PETITE_CHEZ_LUI');
    end if;
  end if;

  insert into defi (sujet_id, message_id, joueur_id, contre_id, format)
  values (v_sujet, v_message, v_joueur, v_contre, v_format)
  returning id into v_id;

  return jsonb_build_object('defiId', v_id, 'ouvert', true, 'contre', v_contre);
end $$ language plpgsql security definer set search_path = public, extensions;

--  repart de la 0098
create or replace function accepter_un_defi(p jsonb)
returns jsonb as $$
declare
  v_sujet   integer := (p->>'sujetId')::integer;
  v_message integer := (p->>'messageId')::integer;
  v_joueur  uuid    := (p->>'joueurId')::uuid;
  v_defi    defi%rowtype;
  v_deja    combat%rowtype;
  v_autre   uuid;
  v_mien    record;
  v_sien    record;
  v_id      uuid;
  v_sien2   uuid;
  v_mien2   uuid;
  v_n       integer;
begin
  if v_sujet is null or v_message is null or v_joueur is null then
    raise exception 'DEFI_PARAMETRES_MANQUANTS';
  end if;
  select * into v_deja from combat where message_id = v_message;
  if found then
    return jsonb_build_object(
      'combatId', v_deja.id, 'ouvert', false, 'etat', v_deja.etat, 'raison', 'DEJA_LU'
    );
  end if;

  select * into v_defi
    from defi where sujet_id = v_sujet and etat = 'ouvert'
   for update;
  if not found then
    return jsonb_build_object('ouvert', false, 'raison', 'AUCUN_DEFI');
  end if;
  if v_defi.joueur_id = v_joueur then
    return jsonb_build_object('ouvert', false, 'raison', 'C_EST_LE_TIEN');
  end if;
  if v_defi.contre_id is not null and v_defi.contre_id <> v_joueur then
    return jsonb_build_object('ouvert', false, 'raison', 'PAS_POUR_TOI');
  end if;

  select id into v_autre from combat
   where sujet_id = v_sujet and etat = 'ouvert'
     and (joueur_id in (v_joueur, v_defi.joueur_id)
          or adverse_joueur_id in (v_joueur, v_defi.joueur_id));
  if v_autre is not null then
    return jsonb_build_object(
      'combatId', v_autre, 'ouvert', false, 'raison', 'COMBAT_EN_COURS'
    );
  end if;
  select pk.id, pk.espece_id, pk.niveau, pv_au_niveau(e.pv_base, pk.niveau) as pv
    into v_sien
    from pokemon pk join espece e on e.id = pk.espece_id
   where pk.joueur_id = v_defi.joueur_id and pk.emplacement = 'equipe'
   order by pk.position asc nulls last, pk.capture_le asc
   limit 1;
  if not found then
    return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_VIDE_CHEZ_LUI');
  end if;

  select pk.id, pk.espece_id, pk.niveau, pv_au_niveau(e.pv_base, pk.niveau) as pv
    into v_mien
    from pokemon pk join espece e on e.id = pk.espece_id
   where pk.joueur_id = v_joueur and pk.emplacement = 'equipe'
   order by pk.position asc nulls last, pk.capture_le asc
   limit 1;
  if not found then
    return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_VIDE');
  end if;
  if v_defi.format = 2 then
    --  AUTANT D'ENGAGÉS DE CHAQUE CÔTÉ, comme en 1v1 (0159), et les
    --  deux premiers encore debout entrent.
    v_n := least(
      (select count(*) from pokemon where joueur_id = v_defi.joueur_id and emplacement = 'equipe'),
      (select count(*) from pokemon where joueur_id = v_joueur and emplacement = 'equipe'));
    if (select count(*) from duel_debout(v_sujet, v_joueur, v_n)) < 2 then
      return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_TROP_PETITE');
    end if;
    if (select count(*) from duel_debout(v_sujet, v_defi.joueur_id, v_n)) < 2 then
      return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_TROP_PETITE_CHEZ_LUI');
    end if;
    select pk.id, pk.espece_id, pk.niveau, pv_au_niveau(e.pv_base, pk.niveau) as pv
      into v_sien from duel_debout(v_sujet, v_defi.joueur_id, v_n) d
      join pokemon pk on pk.id = d.id join espece e on e.id = pk.espece_id where d.rang = 1;
    select pk.id, pk.espece_id, pk.niveau, pv_au_niveau(e.pv_base, pk.niveau) as pv
      into v_mien from duel_debout(v_sujet, v_joueur, v_n) d
      join pokemon pk on pk.id = d.id join espece e on e.id = pk.espece_id where d.rang = 1;
    select id into v_sien2 from duel_debout(v_sujet, v_defi.joueur_id, v_n) where rang = 2;
    select id into v_mien2 from duel_debout(v_sujet, v_joueur, v_n) where rang = 2;
  end if;

  insert into combat (
    sujet_id, message_id, genre,
    joueur_id, pokemon_id, pv_pokemon, pv_pokemon_max,
    adverse_joueur_id, adverse_pokemon_id,
    espece_id, niveau_sauvage, pv_sauvage, pv_sauvage_max,
    a_qui, format, pokemon2_id, adverse_pokemon2_id
  ) values (
    v_sujet, v_message, 'duel',
    v_defi.joueur_id, v_sien.id, v_sien.pv, v_sien.pv,
    v_joueur, v_mien.id,
    v_mien.espece_id, v_mien.niveau, v_mien.pv, v_mien.pv,
    v_defi.joueur_id, v_defi.format, v_sien2, v_mien2
  ) returning id into v_id;

  update defi set etat = 'accepte', clos_le = now() where id = v_defi.id;

  return jsonb_build_object(
    'combatId',  v_id,
    'ouvert',    true,
    'defiId',    v_defi.id,
    'defieur',   v_defi.joueur_id,
    'adverse',   v_joueur,
    'aQui',      v_defi.joueur_id,
    'pvDefieur', v_sien.pv,
    'pvAdverse', v_mien.pv
  );
end $$ language plpgsql security definer set search_path = public, extensions;

/*  REFUSER, OU RETIRER SON PROPRE DÉFI : le même geste, selon qui le
    fait. Rend l'autre dresseur, que le Maître du Jeu prévient.  */
create or replace function refuser_un_defi(p jsonb)
returns jsonb as $$
declare
  v_joueur uuid := (p->>'joueurId')::uuid;
  v_d      defi%rowtype;
begin
  select * into v_d from defi
   where sujet_id = (p->>'sujetId')::integer and etat = 'ouvert' for update;
  if not found then
    return jsonb_build_object('fait', false, 'raison', 'AUCUN_DEFI');
  end if;
  if v_d.joueur_id = v_joueur then
    update defi set etat = 'retire', clos_le = now() where id = v_d.id;
    return jsonb_build_object('fait', true, 'quoi', 'retire', 'autre', v_d.contre_id);
  end if;
  if v_d.contre_id is distinct from v_joueur then
    return jsonb_build_object('fait', false, 'raison', 'PAS_POUR_TOI');
  end if;
  update defi set etat = 'refuse', clos_le = now() where id = v_d.id;
  return jsonb_build_object('fait', true, 'quoi', 'refuse', 'autre', v_d.joueur_id);
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function refuser_un_defi(jsonb) from public, anon, authenticated;
grant execute on function refuser_un_defi(jsonb) to service_role;

--  repart de la 0060
create or replace function defi_du_sujet(p jsonb)
returns jsonb as $$
declare
  v_sujet integer := (p->>'sujetId')::integer;
  v_moi   uuid    := joueur_courant();
  v_d     defi%rowtype;
begin
  if v_sujet is null then
    return null;
  end if;
  select * into v_d from defi where sujet_id = v_sujet and etat = 'ouvert';
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'defiId', v_d.id,
    'lance_le', v_d.ouvert_le,
    'aMoi', v_d.joueur_id = v_moi,
    'format', v_d.format,
    'vise', v_d.contre_id is not null,
    'pourMoi', v_d.contre_id = v_moi,
    'defieur', (select pseudo from joueur where id = v_d.joueur_id),
    'contre', (select pseudo from joueur where id = v_d.contre_id)
  );
end $$ language plpgsql security definer set search_path = public, extensions;

-- ═══ 3 · mettre fin au combat d'un commun accord ═════════════════════
--
--  Le premier qui le demande propose, le second accepte. JOUER UN TOUR
--  VAUT REFUS : la proposition tombe, et il faudra la refaire.

create or replace function arreter_un_duel(p jsonb)
returns jsonb as $$
declare
  v_joueur  uuid    := (p->>'joueurId')::uuid;
  v_message integer := (p->>'messageId')::integer;
  v_c       combat%rowtype;
  v_autre   uuid;
begin
  if exists (select 1 from combat where arret_message_id = v_message) then
    return jsonb_build_object('fait', false, 'raison', 'DEJA_LU');
  end if;
  select * into v_c from combat
   where sujet_id = (p->>'sujetId')::integer and etat = 'ouvert' and genre = 'duel'
     and v_joueur in (joueur_id, adverse_joueur_id)
   for update;
  if not found then
    return jsonb_build_object('fait', false, 'raison', 'AUCUN_DUEL');
  end if;
  v_autre := case when v_c.joueur_id = v_joueur then v_c.adverse_joueur_id else v_c.joueur_id end;

  if v_c.arret_demande_par = v_joueur then
    return jsonb_build_object('fait', false, 'raison', 'DEJA_PROPOSE');
  end if;
  if v_c.arret_demande_par is null then
    update combat set arret_demande_par = v_joueur, arret_message_id = v_message
     where id = v_c.id;
    return jsonb_build_object('fait', true, 'quoi', 'propose', 'autre', v_autre);
  end if;
  update combat set etat = 'nul', clos_le = now(), arret_message_id = v_message
   where id = v_c.id;
  return jsonb_build_object('fait', true, 'quoi', 'arrete', 'autre', v_autre);
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function arreter_un_duel(jsonb) from public, anon, authenticated;
grant execute on function arreter_un_duel(jsonb) to service_role;

create or replace function combat_oublier_l_arret() returns trigger as $$
begin
  if new.tour <> old.tour then new.arret_demande_par := null; end if;
  return new;
end $$ language plpgsql set search_path = public, extensions;
revoke all on function combat_oublier_l_arret() from public, anon, authenticated;
drop trigger if exists combat_oublier_l_arret on combat;
create trigger combat_oublier_l_arret before update on combat
  for each row execute function combat_oublier_l_arret();

-- ═══ 4 · le 2v2 ══════════════════════════════════════════════════════
--
--  DEUX PLACES PAR CAMP, et les PV sont ceux du sujet (`pv_du_sujet`) :
--  il n'y a pas une troisième et une quatrième colonne de PV à tenir
--  d'accord avec elle. `pokemon_id` et `adverse_pokemon_id` restent la
--  première place, donc tout ce qui lit un duel continue de le lire.

alter table combat_tour drop constraint if exists combat_tour_demande_connue;
alter table combat_tour add constraint combat_tour_demande_connue
  check (demande in ('attaquer', 'ball', 'objet', 'changer', 'fuir', 'renoncer', 'double'));

create or replace function duel_camp(p_combat uuid, p_cote text)
returns jsonb as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'pokemonId', pk.id, 'position', pk.position, 'especeId', e.id,
           'nom', e.nom_fr, 'surnom', pk.surnom, 'niveau', pk.niveau,
           'types', to_jsonb(e.types),
           'pv', pv_dans_le_sujet(c.sujet_id, pk.id, pv_au_niveau(e.pv_base, pk.niveau)),
           'pvMax', pv_au_niveau(e.pv_base, pk.niveau),
           'attaque', stat_au_niveau(e.att_base, pk.niveau),
           'defense', stat_au_niveau(e.def_base, pk.niveau),
           'capacites', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'id', k.id, 'nom', k.nom, 'type', k.type,
                      'puissance', k.puissance, 'precision', k."precision"
                    ) order by pc.position)
               from pokemon_capacite pc join capacite k on k.id = pc.capacite_id
              where pc.pokemon_id = pk.id), '[]'::jsonb)
         ) order by g.rang), '[]'::jsonb)
    from combat c
   cross join lateral duel_engages(
     case when p_cote = 'joueur' then c.joueur_id else c.adverse_joueur_id end, c.par_camp) g
    join pokemon pk on pk.id = g.id
    join espece e on e.id = pk.espece_id
   where c.id = p_combat;
$$ language sql stable security definer set search_path = public, extensions;
revoke all on function duel_camp(uuid, text) from public, anon, authenticated;

create or replace function double_en_clair(p_combat uuid, p_joueur uuid)
returns jsonb as $$
  select jsonb_build_object(
    'combatId', c.id, 'sujetId', c.sujet_id, 'tour', c.tour,
    'joueurId', c.joueur_id, 'adverseJoueurId', c.adverse_joueur_id, 'aQui', c.a_qui,
    'defieur', j.pseudo, 'adverse', a.pseudo,
    'places', jsonb_build_object(
      'joueur',  jsonb_build_array(c.pokemon_id, c.pokemon2_id),
      'adverse', jsonb_build_array(c.adverse_pokemon_id, c.adverse_pokemon2_id)),
    'camps', jsonb_build_object(
      'joueur', duel_camp(c.id, 'joueur'), 'adverse', duel_camp(c.id, 'adverse')),
    --  TOUTE L'ÉQUIPE DE CELUI QUI JOUE, engagée ou non : elle gagne de
    --  l'expérience (0176).
    'equipe', coalesce((
      select jsonb_agg(jsonb_build_object('pokemonId', k.id, 'niveau', k.niveau))
        from pokemon k where k.joueur_id = p_joueur and k.emplacement = 'equipe'), '[]'::jsonb),
    'sac', coalesce((
      select jsonb_agg(jsonb_build_object(
               'objetId', s.objet_id, 'quantite', s.quantite,
               'slug', o.slug, 'nom', o.nom, 'famille', o.famille) order by o.id)
        from sac s join objet o on o.id = s.objet_id
       where s.joueur_id = p_joueur and s.quantite > 0 and o.famille = 'soin'), '[]'::jsonb)
  )
  from combat c join joueur j on j.id = c.joueur_id join joueur a on a.id = c.adverse_joueur_id
  where c.id = p_combat and c.format = 2;
$$ language sql stable security definer set search_path = public, extensions;
revoke all on function double_en_clair(uuid, uuid) from public, anon, authenticated;

create or replace function double_pour_jouer(p jsonb) returns jsonb as $$
  select double_en_clair((p->>'combatId')::uuid, nullif(p->>'joueurId', '')::uuid);
$$ language sql stable security definer set search_path = public, extensions;
revoke all on function double_pour_jouer(jsonb) from public, anon, authenticated;
grant execute on function double_pour_jouer(jsonb) to service_role;

/*  Le même, pour la barre : seulement à qui se bat.  */
create or replace function mon_double(p jsonb) returns jsonb as $$
  select double_en_clair(c.id, joueur_courant()) || jsonb_build_object(
           'monCote', case when c.joueur_id = joueur_courant() then 'joueur' else 'adverse' end)
    from combat c
   where c.sujet_id = (p->>'sujetId')::integer and c.etat = 'ouvert' and c.format = 2
     and joueur_courant() in (c.joueur_id, c.adverse_joueur_id)
   limit 1;
$$ language sql stable security definer set search_path = public, extensions;
revoke all on function mon_double(jsonb) from public;
--  OUVERTE À `anon` COMME `mon_combat` : sans session, elle rend null.
grant execute on function mon_double(jsonb) to anon, authenticated, service_role;

create or replace function jouer_un_tour_double(p jsonb) returns jsonb as $$
declare
  v_combat  uuid    := (p->>'combatId')::uuid;
  v_message integer := (p->>'messageId')::integer;
  v_numero  smallint := (p->>'numero')::smallint;
  v_joueur  uuid    := (p->>'joueurId')::uuid;
  v_fin     text    := nullif(p->>'fin', '');
  v_c       combat%rowtype;
  v_id      uuid;
  v_x       record;
  v_j1 uuid := nullif(p->'places'->'joueur'->>0, '')::uuid;
  v_j2 uuid := nullif(p->'places'->'joueur'->>1, '')::uuid;
  v_a1 uuid := nullif(p->'places'->'adverse'->>0, '')::uuid;
  v_a2 uuid := nullif(p->'places'->'adverse'->>1, '')::uuid;
begin
  if v_combat is null or v_message is null or v_numero is null or v_joueur is null
     or p->'recit' is null then
    raise exception 'TOUR_PARAMETRES_MANQUANTS';
  end if;
  if v_fin is not null and v_fin not in ('victoire', 'defaite') then
    raise exception 'FIN_INCONNUE';
  end if;
  if exists (select 1 from combat_tour where message_id = v_message) then
    return jsonb_build_object('joue', false, 'raison', 'DEJA_JOUE');
  end if;
  select * into v_c from combat where id = v_combat and format = 2 for update;
  if not found then raise exception 'COMBAT_INCONNU'; end if;
  if v_c.etat <> 'ouvert' then
    return jsonb_build_object('joue', false, 'raison', 'COMBAT_CLOS');
  end if;
  if v_c.a_qui <> v_joueur then
    return jsonb_build_object('joue', false, 'raison', 'PAS_TON_TOUR');
  end if;
  if v_numero <> v_c.tour + 1 then
    return jsonb_build_object('joue', false, 'raison', 'TOUR_DEPASSE');
  end if;
  --  PERSONNE N'ENTRE QUI NE SOIT ENGAGÉ, d'un côté comme de l'autre.
  if exists (
    select 1 from unnest(array[v_j1, v_j2]) x where x is not null
       and x not in (select id from duel_engages(v_c.joueur_id, v_c.par_camp))
  ) or exists (
    select 1 from unnest(array[v_a1, v_a2]) x where x is not null
       and x not in (select id from duel_engages(v_c.adverse_joueur_id, v_c.par_camp))
  ) then
    return jsonb_build_object('joue', false, 'raison', 'HORS_DU_DUEL');
  end if;

  for v_x in select (e->>'pokemonId')::uuid as id, (e->>'pv')::smallint as pv
               from jsonb_array_elements(p->'pv') e loop
    perform poser_les_pv(v_c.sujet_id, v_x.id, v_x.pv);
  end loop;

  --  LA PREMIÈRE PLACE N'EST JAMAIS VIDE EN BASE : quand il n'y a plus
  --  personne à y mettre, elle garde le dernier tombé, à zéro PV.
  update combat c
     set pokemon_id = coalesce(v_j1, c.pokemon_id), pokemon2_id = v_j2,
         adverse_pokemon_id = coalesce(v_a1, c.adverse_pokemon_id), adverse_pokemon2_id = v_a2,
         tour = v_numero,
         a_qui = case when v_fin is not null then a_qui
                      when a_qui = joueur_id then adverse_joueur_id else joueur_id end,
         etat = coalesce(v_fin, etat),
         clos_le = case when v_fin is null then clos_le else now() end
   where c.id = v_combat;
  update combat c
     set pv_pokemon = pv_dans_le_sujet(c.sujet_id, c.pokemon_id, m.pv),
         pv_pokemon_max = m.pv,
         pv_sauvage = pv_dans_le_sujet(c.sujet_id, c.adverse_pokemon_id, n.pv),
         pv_sauvage_max = n.pv
    from (select k.id, pv_au_niveau(e.pv_base, k.niveau) pv from pokemon k join espece e on e.id = k.espece_id) m,
         (select k.id, pv_au_niveau(e.pv_base, k.niveau) pv from pokemon k join espece e on e.id = k.espece_id) n
   where c.id = v_combat and m.id = c.pokemon_id and n.id = c.adverse_pokemon_id;

  insert into combat_tour (
    combat_id, message_id, numero, demande, detail, recit, pv_joueur, pv_sauvage, fin,
    pokemon_id, adverse_pokemon_id
  ) select c.id, v_message, v_numero, 'double', p->'detail', p->'recit',
           c.pv_pokemon, c.pv_sauvage, v_fin, c.pokemon_id, c.adverse_pokemon_id
      from combat c where c.id = v_combat
  returning id into v_id;
  return jsonb_build_object('tourId', v_id, 'joue', true, 'fin', v_fin);
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function jouer_un_tour_double(jsonb) from public, anon, authenticated;
grant execute on function jouer_un_tour_double(jsonb) to service_role;
