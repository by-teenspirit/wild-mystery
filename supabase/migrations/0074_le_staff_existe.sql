-- ════════════════════════════════════════════════════════════════════
--  0074 · Le staff existe, et il peut décerner
--
--  La deuxième des trois portes, côté base. Tranche 3 du plan du
--  25 novembre (planche 108), appliquée d'abord aux médailles.
--
--  ── LE SEUL CONCEPT NEUF DE TOUT LE DISPOSITIF ──────────────────────
--
--  Il n'y avait AUCUNE notion de staff dans la base. Toutes les
--  politiques disent « chacun lit le sien » ; aucune ne dit « et
--  celle-là lit tout ». Tant que ça manquait, la seule façon de
--  décerner une médaille à la main était la clé de service — donc
--  Callista, dans l'éditeur SQL, pour chaque médaille de chaque
--  joueur.
--
--  ── POURQUOI PAS UN RÔLE POSTGRESQL ─────────────────────────────────
--
--  Parce que les administratrices se connectent avec le même compte
--  que tout le monde : leur carnet. Un rôle PostgreSQL demanderait un
--  second jeu d'identifiants, qu'il faudrait distribuer, et qui finit
--  dans un presse-papier. Ici, c'est la session déjà ouverte qui
--  autorise — et `est_staff()` lit la table, pas le jeton.
--
--  ── AUCUN SECRET NE QUITTE SUPABASE ─────────────────────────────────
--
--  `decerner()` reste `service_role`. Ce que la page appelle est
--  `decerner_depuis_le_staff()`, ouverte à `authenticated`, qui refuse
--  d'abord et délègue ensuite. La page n'a donc jamais besoin d'autre
--  chose que la clé publiable et la session de la personne.
--
--  ── ELLE REFUSE, ELLE NE REND PAS « RIEN FAIT » ─────────────────────
--
--  Un appel non autorisé LÈVE. Rendre un objet d'échec se confondrait
--  avec « la médaille était déjà obtenue », et on passerait la soirée à
--  chercher pourquoi le bouton ne fait rien.
-- ════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────
--  1 · QUI EST STAFF
--
--  Dérivée de data/staff.json par outils/staff.py : la même source que
--  l'annexe « Le staff ». Une administratrice retirée de l'annexe perd
--  ses droits au prochain semis, et c'est voulu.
-- ─────────────────────────────────────────────────────────────────────
create table if not exists staff (
  --  LE NUMÉRO DE COMPTE, PAS L'IDENTIFIANT DE JOUEUR. Une
  --  administratrice peut très bien n'avoir aucun personnage relié à
  --  Supabase ; elle doit quand même pouvoir décerner.
  forum_user_id integer primary key check (forum_user_id > 0),
  pseudo        text    not null,
  ajoute_le     timestamptz not null default now()
);

comment on table staff is
  'Qui a le droit de décerner et de valider. Dérivée de '
  'data/staff.json par outils/staff.py — on ajoute quelqu''un là-bas, '
  'jamais ici.';

--  PERSONNE NE LA LIT PAR POSTGREST. Elle ne contient rien de secret —
--  l'annexe publie déjà la liste — mais une table de droits lisible
--  par `anon` invite à s'en servir comme d'un contrôle côté page, et un
--  contrôle côté page n'en est pas un.
alter table staff enable row level security;
revoke all on staff from anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────
--  2 · EST-CE QUE C'EST TOI
--
--  `joueur_courant()` rend le joueur relié à la session (0004). On
--  remonte à son numéro de compte, et on le cherche dans `staff`.
--
--  `security definer` parce que la table est fermée : sans ça, la
--  fonction appelée par une administratrice ne verrait pas la ligne qui
--  la nomme.
-- ─────────────────────────────────────────────────────────────────────
create or replace function est_staff() returns boolean as $$
  select exists (
    select 1 from staff s
      join joueur j on j.forum_user_id = s.forum_user_id
     where j.id = joueur_courant()
  )
$$ language sql stable security definer set search_path = public, extensions;

grant execute on function est_staff() to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────
--  3 · DÉCERNER DEPUIS LE PANNEAU
--
--  p = {
--    "forumUserId": 42,                 -- le joueur décoré
--    "medaille":    "chance-insolente",
--    "le":          "2026-11-24"        -- facultatif
--  }
--
--  `par` n'est PAS un paramètre : il est déduit de la session. Le
--  laisser passer par la page permettrait de signer au nom d'une
--  autre, et l'historique ne servirait plus à rien.
-- ─────────────────────────────────────────────────────────────────────
create or replace function decerner_depuis_le_staff(p jsonb)
returns jsonb as $$
declare
  v_qui text;
begin
  select s.pseudo into v_qui
    from staff s
    join joueur j on j.forum_user_id = s.forum_user_id
   where j.id = joueur_courant();

  if v_qui is null then
    raise exception 'PAS_STAFF';
  end if;

  --  ON NE DÉCERNE À LA MAIN QUE CE QUE LA BASE NE SAIT PAS VOIR.
  --  Sinon le staff coche une médaille que le balayage de la nuit
  --  allait poser, et la date devient celle du clic plutôt que celle
  --  où la condition a été remplie.
  if exists (
    select 1 from medaille
     where slug = p->>'medaille' and mesure is not null
  ) then
    raise exception 'MEDAILLE_AUTOMATIQUE: %', p->>'medaille';
  end if;

  return decerner(
    (p - 'par') || jsonb_build_object('par', 'staff:' || v_qui)
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function decerner_depuis_le_staff(jsonb) from public, anon;
grant execute on function decerner_depuis_le_staff(jsonb) to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────
--  4 · CE QUE LE FORMULAIRE PROPOSE
--
--  Les médailles que la base ne sait pas voir, moins celles que le
--  joueur a déjà. Présenter les soixante-quatre inviterait à cocher
--  une médaille que la relève allait poser la nuit même.
--
--  p = { "forumUserId": 42 }
-- ─────────────────────────────────────────────────────────────────────
create or replace function medailles_a_decerner(p jsonb) returns jsonb as $$
declare
  v_joueur uuid;
begin
  if not est_staff() then
    raise exception 'PAS_STAFF';
  end if;

  select id into v_joueur
    from joueur where forum_user_id = (p->>'forumUserId')::integer;
  if v_joueur is null then
    raise exception 'JOUEUR_INCONNU';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'slug', m.slug, 'nom', m.nom, 'categorie', m.categorie,
      'exigence', m.exigence, 'recompense', m.recompense
    ) order by m.rang)
    from medaille m
   where m.mesure is null
     and not exists (
       select 1 from medaille_obtenue o
        where o.joueur_id = v_joueur and o.medaille = m.slug
     )
  ), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function medailles_a_decerner(jsonb) from public, anon;
grant execute on function medailles_a_decerner(jsonb) to authenticated, service_role;
