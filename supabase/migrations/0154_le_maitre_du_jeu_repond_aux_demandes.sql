-- ════════════════════════════════════════════════════════════════════
--  0154 · le Maître du Jeu répond aux demandes de RP (t311)
--
--  « il faut un retour à la personne par contre (son rp a été ajouté
--  là haut) et quand il retire, le MJ passe aussi pour dire que ça a
--  bien été retiré » — 23 décembre 2026.
--
--  Deux dates de plus sur `rp_demande` : quand le Maître du Jeu a dit
--  « c'est au tableau », et quand il a dit « c'est retiré ». La relève
--  demande ce qui reste à dire, le poste, puis le note. Une réponse
--  qui n'a pas pu partir sera redemandée au passage suivant.
--
--  RETIRÉE AVANT D'AVOIR ÉTÉ ANNONCÉE : on ne dit que le retrait. Dire
--  « elle est au tableau » sur une demande qui n'y est déjà plus serait
--  faux.
--
--  Ce qui était au tableau avant cette migration recevra aussi son
--  annonce au premier passage : la demande de t311 n'en a jamais eu.
-- ════════════════════════════════════════════════════════════════════

alter table rp_demande add column if not exists dit_depot_le   timestamptz;
alter table rp_demande add column if not exists dit_retrait_le timestamptz;

--  CE QUI RESTE À DIRE, le plus ancien d'abord. `quand` vaut `depot`
--  ou `retrait`.
create or replace function rp_demandes_a_dire(p jsonb) returns jsonb as $$
  select coalesce(jsonb_agg(x order by x->>'deposeLe'), '[]'::jsonb) from (
    select jsonb_build_object(
             'messageId', d.message_id,
             'sujetId',   d.sujet_id,
             'pseudo',    d.pseudo,
             'quoi',      d.quoi,
             'type',      d.type,
             'rpTitre',   d.rp_titre,
             'quand',     case when d.retire_le is not null then 'retrait' else 'depot' end,
             'deposeLe',  d.depose_le
           ) as x
      from rp_demande d
     where (d.retire_le is not null and d.dit_retrait_le is null)
        or (d.retire_le is null and d.dit_depot_le is null)
     order by d.depose_le
     limit 20
  ) l;
$$ language sql stable security definer set search_path = public, pg_temp;

--  C'EST DIT. Le retrait note aussi le dépôt : il n'y a plus rien à
--  annoncer de cette demande.
create or replace function rp_demande_dite(p jsonb) returns jsonb as $$
begin
  if p->>'quand' = 'retrait' then
    update rp_demande
       set dit_retrait_le = coalesce(dit_retrait_le, now()),
           dit_depot_le   = coalesce(dit_depot_le, now())
     where message_id = (p->>'messageId')::bigint and retire_le is not null;
  elsif p->>'quand' = 'depot' then
    update rp_demande set dit_depot_le = coalesce(dit_depot_le, now())
     where message_id = (p->>'messageId')::bigint;
  else
    raise exception 'QUAND_INCONNU';
  end if;
  return jsonb_build_object('ok', found);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function rp_demandes_a_dire(jsonb), rp_demande_dite(jsonb)
  from public, anon, authenticated;
grant execute on function rp_demandes_a_dire(jsonb), rp_demande_dite(jsonb) to service_role;
