-- ════════════════════════════════════════════════════════════════════
--  0164 · Le staff offre, et cherche un membre par son nom
--
--  « On peut rechercher facilement un membre même avec le début de son
--  nom ? » et « Comment j'offre de l'argent, un objet ou autre à mon
--  joueur surtout ? » — 25 décembre. Puis, sur la maquette :
--  « offrir quelque chose : en premier. Sinon tu peux coder. »
--
--  ── DEUX FONCTIONS, TOUTES DEUX RÉSERVÉES AU STAFF ──────────────────
--
--  `membres_pour_le_staff()` rend la liste des comptes que la base
--  connaît, et ceux qui comptent comme le staff. Le panneau filtre
--  lui-même par le début du nom : la liste tient en quelques dizaines
--  de lignes, et le filtre, pur, se teste sans base.
--
--  `offrir()` verse des Pokédollars OU un objet, avec un motif
--  obligatoire. Jamais les deux dans le même appel : le bouton dit
--  exactement ce qui part, et un appel qui en verse deux ne se lit
--  plus en une ligne dans le registre.
--
--  ── LE REGISTRE N'EST PAS LA VIE DE RHODE ───────────────────────────
--
--  Un cadeau du staff n'est pas une nouvelle publique : il va dans
--  `cadeau_du_staff`, que personne ne lit par PostgREST. Le motif y
--  reste, avec qui a donné et quand. Rien n'est posté sur le forum.
--
--  ── ON NE RETIRE PAS ────────────────────────────────────────────────
--
--  Les montants et les quantités sont strictement positifs. Corriger
--  une erreur reste un geste à part, qu'on n'a pas demandé.
-- ════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────
--  1 · LE REGISTRE DES CADEAUX
-- ─────────────────────────────────────────────────────────────────────
create table if not exists cadeau_du_staff (
  id          bigint generated always as identity primary key,
  joueur_id   uuid        not null references joueur(id) on delete cascade,
  pokedollars integer     check (pokedollars between 1 and 1000000),
  objet_id    integer     references objet(id),
  quantite    integer     check (quantite between 1 and 999),
  motif       text        not null check (length(btrim(motif)) between 1 and 300),
  par         text        not null,
  offert_le   timestamptz not null default now(),
  --  UN CADEAU, UNE CHOSE : de l'argent, ou un objet avec sa quantité.
  constraint cadeau_une_seule_chose check (
    (pokedollars is not null and objet_id is null and quantite is null)
    or (pokedollars is null and objet_id is not null and quantite is not null)
  )
);

comment on table cadeau_du_staff is
  'Ce que le staff a offert à la main depuis le panneau, avec le motif. '
  'Écrit par offrir() seulement.';

alter table cadeau_du_staff enable row level security;
revoke all on cadeau_du_staff from anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────
--  2 · QUI DONNE
--
--  LES DROITS SONT À LA PERSONNE (0076) : on regarde tous les
--  personnages de la session, pas celui que `joueur_courant()` rend.
--  Le plus petit numéro de compte signe, pour que la signature ne
--  change pas d'un appel à l'autre.
-- ─────────────────────────────────────────────────────────────────────
create or replace function staff_de_la_session() returns text as $$
  select s.pseudo
    from staff s
    join joueur j on j.forum_user_id = s.forum_user_id
   where j.auth_id = auth_courant()
   order by s.forum_user_id
   limit 1
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function staff_de_la_session() from public, anon, authenticated;
grant execute on function staff_de_la_session() to service_role;

-- ─────────────────────────────────────────────────────────────────────
--  3 · LES MEMBRES, POUR LA RECHERCHE ET POUR « À RÉPONDRE »
--
--  `staff` liste les comptes du staff ET ceux rattachés à la même
--  boîte mail qu'un membre du staff : Arceus et le Maître du Jeu
--  répondent aussi au nom du staff, et un sujet où ils ont écrit en
--  dernier n'attend personne.
--
--  p = {}
-- ─────────────────────────────────────────────────────────────────────
create or replace function membres_pour_le_staff(p jsonb default '{}'::jsonb)
returns jsonb as $$
begin
  perform p;
  if not est_staff() then
    raise exception 'PAS_STAFF';
  end if;

  return jsonb_build_object(
    'membres', coalesce((
      select jsonb_agg(jsonb_build_object(
               'forumUserId', j.forum_user_id, 'pseudo', j.pseudo)
             order by lower(j.pseudo), j.forum_user_id)
        from joueur j
       where j.forum_user_id is not null
    ), '[]'::jsonb),
    'staff', coalesce((
      select jsonb_agg(distinct j.forum_user_id order by j.forum_user_id)
        from joueur j
       where j.forum_user_id is not null
         and (j.forum_user_id in (select forum_user_id from staff)
              or j.auth_id in (
                select j2.auth_id from joueur j2
                  join staff s on s.forum_user_id = j2.forum_user_id
                 where j2.auth_id is not null))
    ), '[]'::jsonb)
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function membres_pour_le_staff(jsonb) from public, anon;
grant execute on function membres_pour_le_staff(jsonb) to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────
--  4 · OFFRIR
--
--  p = { "forumUserId": 7, "pokedollars": 500, "motif": "…" }
--   ou { "forumUserId": 7, "objet": "super-bonbon", "quantite": 1,
--        "motif": "…" }
--
--  ELLE LÈVE, ELLE NE REND PAS « RIEN FAIT » (même règle que la 0074) :
--  un refus silencieux sur un bouton qui verse de l'argent se retente,
--  et le joueur reçoit deux fois.
-- ─────────────────────────────────────────────────────────────────────
create or replace function offrir(p jsonb) returns jsonb as $$
declare
  v_par      text := staff_de_la_session();
  v_forum    integer;
  v_joueur   uuid;
  v_pseudo   text;
  v_motif    text := btrim(coalesce(p->>'motif', ''));
  v_argent   integer;
  v_slug     text := nullif(btrim(coalesce(p->>'objet', '')), '');
  v_quantite integer;
  v_objet    objet%rowtype;
  v_solde    integer;
  v_dans_sac integer;
begin
  if v_par is null then
    raise exception 'PAS_STAFF';
  end if;

  begin
    v_forum    := nullif(p->>'forumUserId', '')::integer;
    v_argent   := nullif(p->>'pokedollars', '')::integer;
    v_quantite := nullif(p->>'quantite', '')::integer;
  exception when others then
    raise exception 'CADEAU_ILLISIBLE';
  end;

  select id, pseudo into v_joueur, v_pseudo from joueur where forum_user_id = v_forum;
  if v_joueur is null then
    raise exception 'JOUEUR_INCONNU';
  end if;

  if v_motif = '' then
    raise exception 'MOTIF_MANQUANT';
  end if;
  if length(v_motif) > 300 then
    raise exception 'MOTIF_TROP_LONG';
  end if;

  if (v_argent is null) = (v_slug is null) then
    raise exception 'UNE_CHOSE_A_LA_FOIS';
  end if;

  if v_argent is not null then
    if v_argent < 1 or v_argent > 1000000 then
      raise exception 'MONTANT_HORS_BORNES';
    end if;
    update joueur set pokedollars = pokedollars + v_argent
     where id = v_joueur
     returning pokedollars into v_solde;
    insert into cadeau_du_staff (joueur_id, pokedollars, motif, par)
    values (v_joueur, v_argent, v_motif, 'staff:' || v_par);
    return jsonb_build_object(
      'offert', true, 'pseudo', v_pseudo,
      'pokedollars', v_argent, 'solde', v_solde
    );
  end if;

  v_quantite := coalesce(v_quantite, 1);
  if v_quantite < 1 or v_quantite > 999 then
    raise exception 'QUANTITE_HORS_BORNES';
  end if;
  select * into v_objet from objet where slug = v_slug;
  if not found then
    raise exception 'OBJET_INCONNU';
  end if;

  insert into sac (joueur_id, objet_id, quantite)
  values (v_joueur, v_objet.id, v_quantite)
  on conflict (joueur_id, objet_id)
    do update set quantite = sac.quantite + excluded.quantite
  returning quantite into v_dans_sac;
  insert into cadeau_du_staff (joueur_id, objet_id, quantite, motif, par)
  values (v_joueur, v_objet.id, v_quantite, v_motif, 'staff:' || v_par);

  return jsonb_build_object(
    'offert', true, 'pseudo', v_pseudo,
    'objet', v_objet.slug, 'nom', v_objet.nom,
    'quantite', v_quantite, 'dansLeSac', v_dans_sac
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function offrir(jsonb) from public, anon;
grant execute on function offrir(jsonb) to authenticated, service_role;
