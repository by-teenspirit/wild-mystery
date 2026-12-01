-- ════════════════════════════════════════════════════════════════════
--  0090 · Les cent CT
--
--  « Y'a des attaques aussi qu'on doit pouvoir trouver en fouillant au
--  sol et donner à son pokémon s'il est apte ou non. […] Faut pouvoir
--  aussi acheter les CT dans la boutique. Pour le prix de chaque truc,
--  PokeAPI. […] CT : fait a et b. » — 1er décembre.
--
--  « a et b » : les CT offensives maintenant, ET les capacités de
--  statut entrées en base. C'est ce que fait cette migration.
--
--  ── TROIS CHOSES, ET UNE SEULE PORTE POUR APPRENDRE ─────────────────
--
--  1. une CT EST UN OBJET : elle s'achète, elle vit dans le sac, elle
--     se consomme. Rien de neuf à inventer côté boutique — `objet`
--     gagne une famille, et c'est tout.
--  2. `ct` dit quelle capacité chaque objet enseigne.
--  3. `ct_espece` dit qui est apte. Le détail de cette donnée est dans
--     l'en-tête de `outils/ct.py` : l'aptitude est relevée dans TOUTES
--     les éditions, parce qu'Épée/Bouclier ne connaît que 606 des 955
--     espèces de Rhode.
--
--  Et l'apprentissage reste une seule fonction. `apprendre_une_capacite`
--  (0087) sait déjà poser une capacité dans une des quatre cases, rendre
--  celle qu'elle remplace, et refuser plutôt que d'oublier à la place du
--  joueur. Elle n'avait qu'un trou : son test d'aptitude ne regardait
--  que la montée de niveau. On l'élargit ici plutôt que d'écrire une
--  seconde fonction qui ferait la même chose avec une règle de plus —
--  deux portes vers la même table finissent toujours par diverger.
--
--  ── POURQUOI LA CONTRAINTE DE PUISSANCE CHANGE ──────────────────────
--
--  `capacite.puissance` exigeait `> 0`, et c'était juste tant que la
--  table ne portait que les 374 capacités offensives. Trente et une des
--  cent CT n'ont aucune puissance : vingt-neuf sont des capacités de
--  STATUT (Abri, Repos, Mur Lumière…), et deux sont rangées en
--  « physique » sans puissance fixe — Baston, qui dépend du nombre de
--  pokémon de l'équipe, et Dégommage, de l'objet tenu.
--
--  Zéro veut donc dire UNE SEULE CHOSE, et elle est écrite dans la
--  contrainte : le combat de Rhode ne sait pas résoudre cette capacité.
--  Elle s'achète, elle s'apprend, elle occupe une case — et le jour où
--  les statuts existeront, elle agira sans qu'on retouche une ligne de
--  données.
--
--  CE N'EST PAS « un bouton qui n'agit pas ». La règle vaut toujours :
--  c'est à la barre de combat de ne pas proposer une capacité à zéro,
--  et elle a de quoi le savoir.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · UNE PUISSANCE PEUT ÊTRE NULLE, ET ÇA SE DIT ─────────────────

alter table capacite drop constraint if exists capacite_puissance_check;
alter table capacite add constraint capacite_puissance_check
  check (puissance >= 0);

comment on column capacite.puissance is
  'La puissance de base. ZÉRO veut dire « le combat de Rhode ne sait '
  'pas la résoudre » : capacité de statut, ou puissance variable qui '
  'dépend d''une chose qu''on ne modélise pas (0090).';

-- ── 2 · UNE CT EST UN OBJET ─────────────────────────────────────────

alter table objet drop constraint if exists objet_famille_check;
alter table objet add constraint objet_famille_check
  check (famille in ('ball', 'soin', 'statut', 'rappel', 'evolution',
                     'tenu', 'fossile', 'divers', 'ct'));

-- ── 3 · CE QUE CHAQUE CT ENSEIGNE ───────────────────────────────────

create table if not exists ct (
  objet_id    integer  primary key references objet(id),
  numero      smallint not null unique check (numero between 0 and 99),
  capacite_id integer  not null references capacite(id)
);

comment on table ct is
  'La capacité que chaque objet-CT enseigne. Cent lignes, semées par '
  'outils/ct.py depuis data/ct.json (0090).';

-- ── 4 · QUI EST APTE ────────────────────────────────────────────────

create table if not exists ct_espece (
  espece_id integer  not null references espece(id) on delete cascade,
  numero    smallint not null references ct(numero),
  primary key (espece_id, numero)
);

create index if not exists ct_espece_par_numero on ct_espece (numero);

comment on table ct_espece is
  'Quelles CT chaque espèce sait apprendre. « Apprise par machine dans '
  'au moins une édition » — voir l''en-tête de outils/ct.py. Huit '
  'espèces n''y figurent pas, et c''est juste : Métamorph, Zarbi, '
  'Queulorior et les cocons n''apprennent aucune CT (0090).';

-- ── 5 · LES DEUX TABLES SE LISENT, COMME LE RESTE DU CATALOGUE ──────

alter table ct enable row level security;
alter table ct_espece enable row level security;

drop policy if exists "le catalogue des CT se lit" on ct;
create policy "le catalogue des CT se lit" on ct for select using (true);

drop policy if exists "l'aptitude aux CT se lit" on ct_espece;
create policy "l'aptitude aux CT se lit" on ct_espece for select using (true);

grant select on ct, ct_espece to anon, authenticated, service_role;

-- ── 6 · APPRENDRE : LA MÊME PORTE, UNE APTITUDE DE PLUS ─────────────

create or replace function apprendre_une_capacite(p jsonb)
returns jsonb as $$
declare
  v_pokemon  uuid     := (p->>'pokemonId')::uuid;
  v_capacite integer  := (p->>'capaciteId')::integer;
  v_place    smallint := (p->>'position')::smallint;
  v_pok      record;
  v_oubliee  integer;
begin
  if v_pokemon is null or v_capacite is null then
    raise exception 'APPRENTISSAGE_PARAMETRES_MANQUANTS';
  end if;

  select pk.id, pk.espece_id, pk.niveau into v_pok
    from pokemon pk
   where pk.id = v_pokemon and pk.joueur_id in (select mes_joueurs());
  if not found then
    raise exception 'POKEMON_PAS_A_MOI';
  end if;

  --  EN ATTENTE, ET PAS AUTRE CHOSE.
  if not exists (
    select 1 from capacite_a_apprendre
     where pokemon_id = v_pokemon and capacite_id = v_capacite
  ) then
    raise exception 'CAPACITE_PAS_EN_ATTENTE';
  end if;

  --  APTE, ET IL Y A DEUX FAÇONS DE L'ÊTRE DEPUIS 0090.
  --
  --  Par la montée de niveau, au niveau qu'il a : la ligne d'attente ne
  --  suffit pas, un Pokémon peut avoir été échangé.
  --
  --  Ou PAR MACHINE, et là le niveau ne joue pas : une CT n'a jamais
  --  demandé de niveau minimum, dans aucun jeu. Ce qu'elle demande est
  --  que l'espèce sache l'apprendre, et `ct_espece` le dit.
  if not exists (
    select 1 from espece_capacite
     where espece_id = v_pok.espece_id and capacite_id = v_capacite
       and niveau <= v_pok.niveau
  ) and not exists (
    select 1 from ct_espece e
      join ct on ct.numero = e.numero
     where e.espece_id = v_pok.espece_id and ct.capacite_id = v_capacite
  ) then
    raise exception 'PAS_APTE';
  end if;

  --  ── OÙ ELLE SE POSE ─────────────────────────────────────────────
  --
  --  SANS `position`, LA PREMIÈRE CASE LIBRE — et s'il n'y en a pas, on
  --  refuse plutôt que de choisir : c'est toute la règle de 0087.
  if v_place is null then
    select g into v_place
      from generate_series(1, 4) g
     where not exists (
       select 1 from pokemon_capacite where pokemon_id = v_pokemon and position = g
     )
     order by g limit 1;
    if v_place is null then
      raise exception 'QUATRE_CASES_PRISES';
    end if;
  elsif v_place < 1 or v_place > 4 then
    raise exception 'CASE_HORS_BORNES';
  end if;

  --  DÉJÀ CONNUE : on retire la proposition et on ne touche à rien.
  if exists (
    select 1 from pokemon_capacite
     where pokemon_id = v_pokemon and capacite_id = v_capacite
  ) then
    delete from capacite_a_apprendre
     where pokemon_id = v_pokemon and capacite_id = v_capacite;
    return jsonb_build_object('appris', false, 'raison', 'DEJA_CONNUE');
  end if;

  select capacite_id into v_oubliee
    from pokemon_capacite where pokemon_id = v_pokemon and position = v_place;

  insert into pokemon_capacite (pokemon_id, position, capacite_id)
    values (v_pokemon, v_place, v_capacite)
    on conflict (pokemon_id, position) do update set capacite_id = excluded.capacite_id;

  delete from capacite_a_apprendre
   where pokemon_id = v_pokemon and capacite_id = v_capacite;

  return jsonb_build_object(
    'appris',   true,
    'position', v_place,
    'oubliee',  v_oubliee
  );
end $$ language plpgsql security definer set search_path = public;

revoke all on function apprendre_une_capacite(jsonb) from public;
grant execute on function apprendre_une_capacite(jsonb) to authenticated, service_role;

comment on function apprendre_une_capacite(jsonb) is
  'Pose une capacité EN ATTENTE dans une des quatre cases, et rend '
  'celle qui a été oubliée. Vérifie trois choses : le Pokémon est à '
  'moi, l''espèce peut l''apprendre — par niveau OU par machine depuis '
  '0090 —, et la capacité est bien en attente. Sans case libre et sans '
  'position, elle REFUSE (0087, élargie par 0090).';

-- ── 7 · UTILISER UNE CT ─────────────────────────────────────────────

create or replace function utiliser_une_ct(p jsonb)
returns jsonb as $$
declare
  v_pokemon uuid    := (p->>'pokemonId')::uuid;
  v_numero  smallint := (p->>'numero')::smallint;
  v_pok     record;
  v_ct      record;
  v_reste   integer;
  v_libre   smallint;
begin
  if v_pokemon is null or v_numero is null then
    raise exception 'CT_PARAMETRES_MANQUANTS';
  end if;

  select pk.id, pk.espece_id, pk.joueur_id into v_pok
    from pokemon pk
   where pk.id = v_pokemon and pk.joueur_id in (select mes_joueurs());
  if not found then
    raise exception 'POKEMON_PAS_A_MOI';
  end if;

  select ct.objet_id, ct.capacite_id, c.nom into v_ct
    from ct join capacite c on c.id = ct.capacite_id
   where ct.numero = v_numero;
  if not found then
    raise exception 'CT_INCONNUE';
  end if;

  --  ── ON REFUSE AVANT DE PRENDRE, DANS CET ORDRE ──────────────────
  --
  --  L'aptitude d'abord, le sac ensuite. Un joueur qui essaie sur un
  --  pokémon inapte doit l'apprendre SANS avoir à posséder la CT : la
  --  page peut donc proposer le bouton partout et laisser la base
  --  dire non, plutôt que de faire acheter pour rien.
  if not exists (
    select 1 from ct_espece where espece_id = v_pok.espece_id and numero = v_numero
  ) then
    return jsonb_build_object('apprise', false, 'raison', 'PAS_APTE',
                              'capacite', v_ct.nom);
  end if;

  if exists (
    select 1 from pokemon_capacite
     where pokemon_id = v_pokemon and capacite_id = v_ct.capacite_id
  ) then
    return jsonb_build_object('apprise', false, 'raison', 'DEJA_CONNUE',
                              'capacite', v_ct.nom);
  end if;

  --  LE SAC SE VERROUILLE AVANT D'ÊTRE LU : deux clics rapides sur le
  --  même bouton ne doivent pas dépenser une CT qu'on n'a qu'une fois.
  select quantite into v_reste from sac
   where joueur_id = v_pok.joueur_id and objet_id = v_ct.objet_id for update;
  if not found or v_reste < 1 then
    return jsonb_build_object('apprise', false, 'raison', 'PAS_DANS_LE_SAC',
                              'capacite', v_ct.nom);
  end if;

  update sac set quantite = quantite - 1
   where joueur_id = v_pok.joueur_id and objet_id = v_ct.objet_id;

  insert into capacite_a_apprendre (pokemon_id, capacite_id, niveau)
    values (v_pokemon, v_ct.capacite_id, 1)
    on conflict (pokemon_id, capacite_id) do nothing;

  --  ── UNE CASE LIBRE : ON POSE. QUATRE PRISES : ON DEMANDE ────────
  --
  --  La CT est consommée dans les deux cas, et c'est voulu : elle est
  --  consommée au moment où on s'en sert, pas au moment où on choisit.
  --  La capacité attend dans `capacite_a_apprendre`, visible dans le
  --  carnet, jusqu'à ce que le joueur dise quelle case libérer. Rien
  --  n'est perdu s'il ferme la page.
  select g into v_libre
    from generate_series(1, 4) g
   where not exists (
     select 1 from pokemon_capacite where pokemon_id = v_pokemon and position = g
   )
   order by g limit 1;

  if v_libre is null then
    return jsonb_build_object(
      'apprise', false, 'raison', 'A_CHOISIR', 'capacite', v_ct.nom,
      'capaciteId', v_ct.capacite_id,
      'cases', (
        select jsonb_agg(jsonb_build_object('position', pc.position,
                                            'capaciteId', pc.capacite_id,
                                            'nom', c.nom)
                         order by pc.position)
          from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
         where pc.pokemon_id = v_pokemon
      )
    );
  end if;

  return apprendre_une_capacite(jsonb_build_object(
    'pokemonId', v_pokemon::text,
    'capaciteId', v_ct.capacite_id,
    'position', v_libre
  )) || jsonb_build_object('apprise', true, 'capacite', v_ct.nom);
end $$ language plpgsql security definer set search_path = public;

revoke all on function utiliser_une_ct(jsonb) from public;
grant execute on function utiliser_une_ct(jsonb) to authenticated, service_role;

comment on function utiliser_une_ct(jsonb) is
  'Consomme une CT du sac et enseigne sa capacité. Refuse AVANT de '
  'prendre quoi que ce soit : espèce inapte, capacité déjà connue, CT '
  'absente du sac. Avec quatre cases prises, elle rend « A_CHOISIR » '
  'et la liste des quatre — la capacité attend dans '
  '`capacite_a_apprendre`, le joueur dit laquelle il remplace (0090).';
