-- ════════════════════════════════════════════════════════════════════
--  0197 · La bienvenue tombe à la validation
--
--  « Est-ce que dans la vie de Rhode, quand un membre est validé, ça
--  peut l'afficher ? » — 29 décembre 2026.
--
--  ── CE QUI EXISTAIT ─────────────────────────────────────────────────
--
--  La ligne « rejoint la région, chez les … » existe depuis la 0160.
--  Mais elle se datait de `joueur.cree_le` et lisait TOUTES les lignes
--  de `joueur`. Or, la 0025 le dit : `carnet_reclamer()` crée la ligne
--  dès qu'une personne ouvre son carnet, avant toute validation, et les
--  comptes de service (0076) en ont une aussi. Résultat possible : une
--  bienvenue à la mauvaise heure, ou pour quelqu'un qui n'est pas
--  encore validé, ou pour le Maître du Jeu.
--
--  ── CE QUI MARQUE UNE VALIDATION ────────────────────────────────────
--
--  Toujours la maison (0025) : `joueur.groupe` passe de null à l'une
--  des six natures. On note CE moment dans `valide_le`, par un
--  déclencheur — qu'on valide depuis le coin du staff (0196) ou à la
--  main en SQL, l'heure est la bonne. Les comptes de service gardent
--  `groupe` à null : ils n'ont pas de bienvenue.
--
--  ── LES MEMBRES DÉJÀ VALIDÉS ────────────────────────────────────────
--
--  On ne sait pas quand ils l'ont été : on reprend `cree_le`, ce que la
--  ligne affichait déjà. Rien ne change pour eux.
-- ════════════════════════════════════════════════════════════════════

alter table joueur add column if not exists valide_le timestamptz;

comment on column joueur.valide_le is
  'Le moment où la maison a été donnée, c''est-à-dire la validation (0197).';

update joueur
   set valide_le = cree_le
 where groupe is not null
   and valide_le is null;

create or replace function joueur_note_la_validation() returns trigger as $$
begin
  if new.groupe is not null and new.valide_le is null
     and (tg_op = 'INSERT' or old.groupe is null) then
    new.valide_le := now();
  end if;
  return new;
end $$ language plpgsql;

drop trigger if exists joueur_note_la_validation on joueur;
create trigger joueur_note_la_validation
  before insert or update of groupe on joueur
  for each row execute function joueur_note_la_validation();

revoke all on function joueur_note_la_validation() from public, anon, authenticated;

-- ── la vie de Rhode : la bienvenue se date de la validation ─────────
--
--  UN SEUL MOTIF CHANGE dans `vie_de_rhode` (repart de la 0160, telle
--  que la 0188 l'a laissée). Même méthode que la 0188 : relire la
--  définition en place, remplacer, et s'arrêter si le motif n'y est pas
--  exactement une fois.
do $migration$
declare
  v_def   text := pg_get_functiondef('vie_de_rhode(jsonb)'::regprocedure);
  v_avant constant text := $m$           j.cree_le as quand
      from joueur j
$m$;
  v_apres constant text := $m$           j.valide_le as quand
      from joueur j
     where j.valide_le is not null
$m$;
begin
  if position($m$j.valide_le as quand$m$ in v_def) > 0 then
    return;
  end if;
  if (length(v_def) - length(replace(v_def, v_avant, ''))) <> length(v_avant) then
    raise exception 'VIE_DE_RHODE_A_CHANGE : la bienvenue n''est pas où on l''attend';
  end if;
  execute replace(v_def, v_avant, v_apres);
end
$migration$;

revoke all on function vie_de_rhode(jsonb) from public;
grant execute on function vie_de_rhode(jsonb) to anon, authenticated, service_role;
