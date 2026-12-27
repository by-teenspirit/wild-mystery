-- ════════════════════════════════════════════════════════════════════
--  0186 · La mise en page des RP
--
--  « Quand on a terminé, on aime bien s'occuper de la mise en page. […]
--  On aime aussi sauvegarder ses propres fiches de rp. » — 27 décembre.
--
--  DEUX CHOSES, ET LA BASE NE LES LIT PAS :
--
--  · `brouillon.mise_en_page` : le réglage du brouillon en cours (la
--    forme, les visages, la typo, l'en-tête, qui parle et comment). Le
--    texte reste dans `corps`, tel qu'écrit ; c'est le navigateur qui
--    assemble les deux à l'envoi. Nul = le texte part sans habillage.
--
--  · `rp_mise_en_page` : les mises en page qu'on se garde, avec un nom,
--    et au plus une « par défaut ». Les modèles du forum ne sont pas ici :
--    ils vivent dans `data/modeles-de-mise-en-page.json`, servis avec le
--    script, et changent avec lui.
--
--  UN OBJET JSON BORNÉ, PAS DES COLONNES : la mise en page bougera
--  (une forme de plus, un champ de plus), et chaque ajout ne doit pas
--  demander une migration. Le navigateur relit tout avec
--  `lireUneMiseEnPage`, qui jette ce qu'il ne connaît pas.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · le réglage du brouillon ──────────────────────────────────────

alter table brouillon
  add column if not exists mise_en_page jsonb
    check (mise_en_page is null
           or (jsonb_typeof(mise_en_page) = 'object'
               and pg_column_size(mise_en_page) <= 16000));

comment on column brouillon.mise_en_page is
  'La mise en page du brouillon (0186), un objet que la base ne lit pas. '
  'Nul : le texte part tel quel.';

-- ── 2 · les mises en page qu'on se garde ────────────────────────────

create table if not exists rp_mise_en_page (
  id         uuid primary key default gen_random_uuid(),
  joueur_id  uuid not null references joueur(id) on delete cascade,
  nom        text not null check (length(btrim(nom)) between 1 and 60),
  reglages   jsonb not null
               check (jsonb_typeof(reglages) = 'object'
                      and pg_column_size(reglages) <= 16000),
  par_defaut boolean not null default false,
  cree_le    timestamptz not null default now()
);

create unique index if not exists rp_mise_en_page_un_nom
  on rp_mise_en_page (joueur_id, nom);
--  UNE SEULE PAR DÉFAUT, et c'est la base qui le tient : deux onglets
--  ouverts qui cochent chacun la leur ne doivent pas en laisser deux.
create unique index if not exists rp_mise_en_page_un_defaut
  on rp_mise_en_page (joueur_id) where par_defaut;

drop trigger if exists rp_mise_en_page_borne on rp_mise_en_page;
create trigger rp_mise_en_page_borne before insert on rp_mise_en_page
  for each row execute function fiche_pas_trop_de_lignes(40);

alter table rp_mise_en_page enable row level security;

drop policy if exists rp_mise_en_page_lecture on rp_mise_en_page;
create policy rp_mise_en_page_lecture on rp_mise_en_page for select to authenticated
  using (joueur_id in (select mes_joueurs()));
drop policy if exists rp_mise_en_page_ecriture on rp_mise_en_page;
create policy rp_mise_en_page_ecriture on rp_mise_en_page for insert to authenticated
  with check (joueur_id in (select mes_joueurs()));
drop policy if exists rp_mise_en_page_reecriture on rp_mise_en_page;
create policy rp_mise_en_page_reecriture on rp_mise_en_page for update to authenticated
  using (joueur_id in (select mes_joueurs()))
  with check (joueur_id in (select mes_joueurs()));
drop policy if exists rp_mise_en_page_effacement on rp_mise_en_page;
create policy rp_mise_en_page_effacement on rp_mise_en_page for delete to authenticated
  using (joueur_id in (select mes_joueurs()));

revoke all on rp_mise_en_page from anon;
grant select, delete on rp_mise_en_page to authenticated;
--  `joueur_id` dans l'insertion ET la réécriture : l'upsert de PostgREST
--  le remet dans son `do update`. C'est la RLS qui l'empêche de désigner
--  quelqu'un d'autre (même dessin que `rp_modele`, 0078).
grant insert (joueur_id, nom, reglages, par_defaut) on rp_mise_en_page to authenticated;
grant update (joueur_id, nom, reglages, par_defaut) on rp_mise_en_page to authenticated;

comment on table rp_mise_en_page is
  'Les mises en page de RP qu''on se garde (0186) : un nom, un objet de '
  'réglages que la base ne lit pas, et au plus une par défaut. Quarante '
  'au plus par personnage.';
