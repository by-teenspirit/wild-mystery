-- ════════════════════════════════════════════════════════════════════
--  0202 · le staff change un membre de groupe
--
--  « Si je change un membre de groupe, est-ce que ça peut s'actualiser
--  automatiquement partout ? » puis « ajoute le bouton changer de
--  groupe » — 29 décembre 2026.
--
--  Jusqu'ici, le groupe ne se posait qu'à la validation. Tout ce qui le
--  montre le lit dans `joueur.groupe` à l'affichage (répertoire,
--  bottins, pastilles, avantages, objectifs de palier) : le changer ici
--  suffit à le changer partout. Restent hors de portée de la base : le
--  groupe Forumactif (couleur, rang, droits) et les messages déjà postés.
--
--  Chaque changement est gardé, avec qui l'a fait : un groupe qui bouge
--  doit pouvoir se retrouver.
-- ════════════════════════════════════════════════════════════════════

create table if not exists changement_de_groupe (
  id        bigint generated always as identity primary key,
  joueur_id uuid        not null references joueur (id) on delete cascade,
  avant     text        not null,
  apres     text        not null check (apres in ('hardi', 'serieux', 'malin', 'doux', 'brave', 'jovial')),
  par       uuid        references joueur (id) on delete set null,
  quand     timestamptz not null default now()
);
comment on table changement_de_groupe is
  'Les changements de groupe faits par le staff après la validation (0202).';
alter table changement_de_groupe enable row level security;
revoke all on table changement_de_groupe from public, anon, authenticated;

/** Change un membre validé de groupe. p = { forumUserId, groupe }
 *  Rend { pseudo, avant, apres, change }. Le même groupe ne change rien
 *  et ne s'écrit pas dans l'historique. */
create or replace function staff_changer_de_groupe(p jsonb) returns jsonb as $$
declare
  v_id     uuid;
  v_pseudo text;
  v_avant  text;
  v_apres  text := btrim(coalesce(p->>'groupe', ''));
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  if v_apres not in ('hardi', 'serieux', 'malin', 'doux', 'brave', 'jovial') then
    raise exception 'GROUPE_INCONNU';
  end if;
  select j.id, j.pseudo, j.groupe into v_id, v_pseudo, v_avant
    from joueur j
   where j.forum_user_id = nullif(p->>'forumUserId', '')::integer
   for update;
  --  UN COMPTE NON VALIDÉ N'A PAS DE GROUPE à changer : c'est la
  --  validation qui le donne.
  if v_id is null or v_avant is null then raise exception 'PAS_VALIDE'; end if;
  if v_avant = v_apres then
    return jsonb_build_object('pseudo', v_pseudo, 'avant', v_avant, 'apres', v_apres,
      'change', false);
  end if;
  update joueur set groupe = v_apres where id = v_id;
  insert into changement_de_groupe (joueur_id, avant, apres, par)
  values (v_id, v_avant, v_apres, staff_moi());
  return jsonb_build_object('pseudo', v_pseudo, 'avant', v_avant, 'apres', v_apres,
    'change', true);
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── les droits ──────────────────────────────────────────────────────

revoke all on function staff_changer_de_groupe(jsonb) from public;
grant execute on function staff_changer_de_groupe(jsonb) to authenticated, service_role;
