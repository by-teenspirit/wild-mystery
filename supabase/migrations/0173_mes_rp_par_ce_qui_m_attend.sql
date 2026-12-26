-- ════════════════════════════════════════════════════════════════════
--  0173 · Mes RP : par ce qui m'attend
--
--  « OK tu peux coder » — 26 décembre, sur les trois maquettes : la vue
--  par ce qui m'attend, le tableau redessiné, l'ajout d'un RP.
--
--  Trois choses en base, rien d'autre :
--
--  · `rp.lieu_choisi` : le lieu qu'on donne à un RP prévu. La relève
--    écrit `forum_id` dès qu'on a posté ; avant, le lieu est celui
--    qu'on a choisi. Une colonne À PART, pas `forum_id` : celui-là est
--    à la relève, et le droit de colonne le tient (0037) ;
--  · `rp_projet` : un RP dont le sujet n'existe pas encore — un titre,
--    un lieu, une note, les gens avec qui on l'a prévu. Pas une ligne
--    de `rp` : sa clé est un numéro de sujet, et un faux numéro finirait
--    dans la fiche de liens comme un lien mort ;
--  · `visages` : l'avatar des gens avec qui on joue, pour les cartes.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · le lieu d'un RP prévu ────────────────────────────────────────
alter table rp
  add column if not exists lieu_choisi integer check (lieu_choisi > 0);

revoke update on rp from authenticated;
grant update (etat, ordre, description, lieu_choisi) on rp to authenticated;
revoke insert on rp from authenticated;
grant insert (joueur_id, sujet_id, titre, etat, ordre, description, lieu_choisi)
  on rp to authenticated;

-- ── 2 · les RP dont le sujet n'existe pas encore ─────────────────────
create table if not exists rp_projet (
  id        uuid primary key default gen_random_uuid(),
  joueur_id uuid not null references joueur(id) on delete cascade,
  titre     text not null check (length(btrim(titre)) between 1 and 160),
  lieu      integer check (lieu > 0),
  note      text not null default '' check (length(note) <= 600),
  --  DES PSEUDOS, comme `rp_invite` : quelqu'un qu'on attend n'a pas
  --  forcément de numéro connu de nous.
  avec      text[] not null default '{}' check (cardinality(avec) <= 8),
  cree_le   timestamptz not null default now()
);

create index if not exists rp_projet_du_joueur on rp_projet (joueur_id);

drop trigger if exists rp_projet_borne on rp_projet;
create trigger rp_projet_borne before insert on rp_projet
  for each row execute function fiche_pas_trop_de_lignes(100);

alter table rp_projet enable row level security;

drop policy if exists rp_projet_lecture on rp_projet;
create policy rp_projet_lecture on rp_projet for select to authenticated
  using (joueur_id in (select mes_joueurs()));
drop policy if exists rp_projet_ecriture on rp_projet;
create policy rp_projet_ecriture on rp_projet for insert to authenticated
  with check (joueur_id in (select mes_joueurs()));
drop policy if exists rp_projet_reecriture on rp_projet;
create policy rp_projet_reecriture on rp_projet for update to authenticated
  using (joueur_id in (select mes_joueurs()))
  with check (joueur_id in (select mes_joueurs()));
drop policy if exists rp_projet_effacement on rp_projet;
create policy rp_projet_effacement on rp_projet for delete to authenticated
  using (joueur_id in (select mes_joueurs()));

grant select, insert, delete on rp_projet to authenticated;
grant update (titre, lieu, note, avec) on rp_projet to authenticated;

-- ── 3 · les visages ──────────────────────────────────────────────────
--
--  L'AVATAR, ET RIEN D'AUTRE : `joueur` n'est lisible que par son
--  propriétaire, et c'est la bonne politique. Une session de carnet
--  demande des pseudos, elle reçoit un avatar par pseudo connu. Au plus
--  soixante : un carnet en montre rarement plus d'une dizaine.
create or replace function visages(p jsonb) returns jsonb as $$
begin
  if joueur_courant() is null then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('pseudo', v.pseudo, 'avatar', v.avatar))
      from (
        select distinct on (lower(j.pseudo)) j.pseudo,
               coalesce(fiche_image(j.avatar), '') as avatar
          from joueur j
         where lower(j.pseudo) in (
                 select lower(btrim(x)) from jsonb_array_elements_text(
                   case when jsonb_typeof(p -> 'pseudos') = 'array'
                        then p -> 'pseudos' else '[]'::jsonb end) as x
                 limit 60)
           and coalesce(j.avatar, '') <> ''
         order by lower(j.pseudo), j.id
      ) v
  ), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function visages(jsonb) from public;
revoke all on function visages(jsonb) from anon;
grant execute on function visages(jsonb) to authenticated;
