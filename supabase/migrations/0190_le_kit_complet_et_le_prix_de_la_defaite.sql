-- ════════════════════════════════════════════════════════════════════
--  0190 · Le kit d'arrivée complet, et le prix d'une défaite
--
--  Callista, 27 décembre 2026 :
--    · « Donne 10 pokéballs » — et les Potions aussi : l'annexe 09
--      annonce « 10 pokéballs, 10 potions et 1000 ». Le jeu en donnait
--      cinq et cinq (0043, reprise jusqu'à la 0139).
--    · Les personnages déjà validés reçoivent la différence, une fois.
--    · « ajoute les règles au jeu » : le règlement dit « Une défaite ne
--      coûte pas cher : tu perds 5 % de ton argent, plafonné à 200 ₽ ».
--      Ça ne coûtait rien. Sauvages et duels, le perdant paie, et
--      l'argent ne va à personne.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · dix et dix à la validation ──────────────────────────────────
--
--  UN SEUL MOTIF dans `valider_le_personnage` (0139), remplacé en place.
do $migration$
declare
  v_def   text := pg_get_functiondef('valider_le_personnage(jsonb)'::regprocedure);
  v_avant constant text := $m$values (v_id, 990001, 5), (v_id, 990020, 5)$m$;
  v_apres constant text := $m$values (v_id, 990001, 10), (v_id, 990020, 10)$m$;
begin
  if position(v_apres in v_def) > 0 and position(v_avant in v_def) = 0 then
    return;
  end if;
  if (length(v_def) - length(replace(v_def, v_avant, ''))) <> length(v_avant) then
    raise exception 'VALIDER_A_CHANGE : la dotation n''est pas où on l''attend';
  end if;
  execute replace(v_def, v_avant, v_apres);
end
$migration$;

-- ── 2 · la différence, une fois, pour ceux qui ont eu cinq ──────────
--
--  LA TABLE EST LA GARDE : rejouer la migration ne redonne rien.
create table if not exists kit_complete (
  joueur_id uuid primary key references joueur(id) on delete cascade,
  le        timestamptz not null default now()
);
alter table kit_complete enable row level security;
revoke all on kit_complete from public, anon, authenticated;

with neufs as (
  insert into kit_complete (joueur_id)
  select id from joueur where dote_le is not null
  on conflict do nothing
  returning joueur_id
)
insert into sac (joueur_id, objet_id, quantite)
select n.joueur_id, o.id, 5
  from neufs n cross join (values (990001), (990020)) as o(id)
  where exists (select 1 from objet where objet.id = o.id)
on conflict (joueur_id, objet_id) do update set quantite = sac.quantite + excluded.quantite;

-- ── 3 · le prix d'une défaite ───────────────────────────────────────
--
--  UN DÉCLENCHEUR SUR `combat`, comme les étoiles (0063) : quelle que
--  soit la fonction qui clôt le combat — un tour, un forfait, un duel à
--  deux —, la fin passe par ici. Le perdant :
--    · sauvage, `defaite`  → le joueur ;
--    · duel,    `defaite`  → le défieur, `victoire` → son adversaire.
--  Une fuite, une capture, un nul ou une expiration ne coûtent rien.
create table if not exists defaite_payee (
  combat_id uuid    not null,
  joueur_id uuid    not null references joueur(id) on delete cascade,
  montant   integer not null check (montant >= 0),
  le        timestamptz not null default now(),
  primary key (combat_id, joueur_id)
);
alter table defaite_payee enable row level security;
drop policy if exists "chacun lit ses défaites" on defaite_payee;
create policy "chacun lit ses défaites" on defaite_payee
  for select using (joueur_id in (select mes_joueurs()));
grant select on defaite_payee to authenticated;

create or replace function prix_d_une_defaite(p_argent integer) returns integer as $$
  select least(200, floor(greatest(p_argent, 0) * 0.05))::integer
$$ language sql immutable;

create or replace function combat_faire_payer_la_defaite() returns trigger as $$
declare
  v_perdant uuid;
  v_solde   integer;
  v_prix    integer;
begin
  if old.etat <> 'ouvert' or new.etat = 'ouvert' then return new; end if;
  v_perdant := case
    when new.etat = 'defaite' then new.joueur_id
    when new.etat = 'victoire' and new.genre = 'duel' then new.adverse_joueur_id
  end;
  if v_perdant is null then return new; end if;

  select pokedollars into v_solde from joueur where id = v_perdant for update;
  v_prix := prix_d_une_defaite(coalesce(v_solde, 0));
  insert into defaite_payee (combat_id, joueur_id, montant) values (new.id, v_perdant, v_prix)
  on conflict do nothing;
  if found and v_prix > 0 then
    update joueur set pokedollars = pokedollars - v_prix where id = v_perdant;
  end if;
  return new;
end $$ language plpgsql security definer set search_path = public, pg_temp;

drop trigger if exists combat_faire_payer_la_defaite on combat;
create trigger combat_faire_payer_la_defaite
  after update of etat on combat
  for each row execute function combat_faire_payer_la_defaite();

revoke all on function prix_d_une_defaite(integer), combat_faire_payer_la_defaite() from public, anon;
grant execute on function prix_d_une_defaite(integer) to authenticated, service_role;
