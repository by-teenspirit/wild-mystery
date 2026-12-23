-- ═══════════════════════════════════════════════════════════════════════
--  0143_un_sujet_clos_se_verrouille.sql
--
--  « Faudra verrouiller le sujet quand il est clôturé » — 23 décembre,
--  sur /t1033 : Jake avait reposté `[cloture]` sous le bilan, dans un
--  sujet qui restait ouvert. « Et au mieux, ajouter un tag pour qu'on le
--  déplace nous-mêmes, et afficher ça dans le panneau staff. »
--
--  TROIS GESTES APRÈS LE BILAN, faits par la relève sous le compte du
--  Maître du Jeu, qui modère les zones : ajouter « [Clôturé] » au titre,
--  puis verrouiller. Le déplacement reste au staff, qui voit la liste
--  dans son panneau et la coche quand c'est rangé.
--
--  LA FILE EST LA MÊME QUE CELLE DES BILANS (0006), un cran plus loin :
--  un sujet entre dans la file des verrous quand son bilan est posté,
--  et en sort quand le verrou tient. Le verrou est le dernier geste,
--  jamais le premier : un sujet verrouillé avant son bilan ne pourrait
--  plus le recevoir.
--
--  CE QUE LA BASE NE SAIT PAS FAIRE : verrouiller. Elle tient la file ;
--  c'est la relève qui parle au forum.
-- ═══════════════════════════════════════════════════════════════════════

alter table cloture add column if not exists verrouille_le        timestamptz;
alter table cloture add column if not exists verrou_essais        integer not null default 0;
alter table cloture add column if not exists verrou_derniere_erreur text;
alter table cloture add column if not exists range_le             timestamptz;
alter table cloture add column if not exists range_par            text;

-- ── la file des verrous, pour la relève ──────────────────────────────

--  Les sujets dont le bilan est posté et qui ne sont pas encore
--  verrouillés. Le message du bilan vient avec : c'est en le modifiant
--  que le Maître du Jeu change le titre du sujet, sans toucher au
--  premier message, qui est celui d'un joueur.
--
--  ON S'ARRÊTE À DIX ESSAIS. Au-delà, ça ne passera pas tout seul — le
--  compte n'a plus le droit, le sujet a été supprimé — et le panneau du
--  staff le montre avec l'erreur.
create or replace function clotures_a_verrouiller(p jsonb) returns jsonb as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'sujetId', c.sujet_id,
           'messageId', c.bilan_message_id,
           'essais', c.verrou_essais
         ) order by c.clos_le), '[]'::jsonb)
    from (
      select * from cloture
       where bilan_poste_le is not null
         and bilan_message_id is not null
         and verrouille_le is null
         and verrou_essais < 10
       order by clos_le
       limit greatest(1, least(coalesce((p->>'combien')::int, 10), 50))
    ) c
$$ language sql stable security definer set search_path = public, extensions;

create or replace function cloture_verrouillee(p jsonb) returns boolean as $$
declare n integer;
begin
  update cloture
     set verrouille_le = now(),
         verrou_derniere_erreur = null
   where sujet_id = (p->>'sujetId')::bigint
     and verrouille_le is null;
  get diagnostics n = row_count;
  return n > 0;
end $$ language plpgsql security definer set search_path = public, extensions;

create or replace function cloture_verrou_echoue(p jsonb) returns integer as $$
declare n integer;
begin
  update cloture
     set verrou_essais = verrou_essais + 1,
         verrou_derniere_erreur = left(coalesce(p->>'erreur', 'sans détail'), 500)
   where sujet_id = (p->>'sujetId')::bigint
     and verrouille_le is null
  returning verrou_essais into n;
  return coalesce(n, 0);
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function clotures_a_verrouiller(jsonb) from public, anon, authenticated;
revoke all on function cloture_verrouillee(jsonb) from public, anon, authenticated;
revoke all on function cloture_verrou_echoue(jsonb) from public, anon, authenticated;
grant execute on function clotures_a_verrouiller(jsonb) to service_role;
grant execute on function cloture_verrouillee(jsonb) to service_role;
grant execute on function cloture_verrou_echoue(jsonb) to service_role;

-- ── la liste du staff ────────────────────────────────────────────────

--  Les sujets clôturés que le staff n'a pas encore rangés, du plus
--  ancien au plus récent. Le titre vient de `rp`, que la relève tient à
--  jour ; un sujet sans RP connu garde son numéro.
--
--  L'ÉTAT DU VERROU VIENT AVEC, erreur comprise : un sujet que la
--  relève n'arrive pas à verrouiller se range à la main, et c'est ici
--  que le staff l'apprend.
create or replace function sujets_clos_a_ranger(p jsonb) returns jsonb as $$
begin
  if not est_staff() then
    raise exception 'PAS_STAFF';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'sujetId', c.sujet_id,
             'titre', (select nullif(r.titre, '') from rp r
                        where r.sujet_id = c.sujet_id and r.titre <> ''
                        order by r.titre limit 1),
             'closLe', c.clos_le,
             'mentionne', c.mentionne,
             'bilanPoste', c.bilan_poste_le is not null,
             'verrouilleLe', c.verrouille_le,
             'erreur', c.verrou_derniere_erreur,
             'essais', c.verrou_essais
           ) order by c.clos_le)
      from cloture c
     where c.range_le is null
  ), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, extensions;

--  « Rangé » : le staff a déplacé le sujet. QUI L'A FAIT SE LIT DANS LA
--  SESSION, jamais dans la demande : un nom envoyé par la page serait
--  celui que la page veut bien dire.
create or replace function ranger_un_sujet(p jsonb) returns boolean as $$
declare n integer;
begin
  if not est_staff() then
    raise exception 'PAS_STAFF';
  end if;
  if nullif(p->>'sujetId', '') is null then
    raise exception 'SUJET_MANQUANT';
  end if;
  update cloture
     set range_le = now(),
         range_par = coalesce((
           select j.pseudo from joueur j
             join staff s on s.forum_user_id = j.forum_user_id
            where j.auth_id = auth_courant()
            order by j.forum_user_id limit 1), 'staff')
   where sujet_id = (p->>'sujetId')::bigint
     and range_le is null;
  get diagnostics n = row_count;
  return n > 0;
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function sujets_clos_a_ranger(jsonb) from public, anon;
revoke all on function ranger_un_sujet(jsonb) from public, anon;
grant execute on function sujets_clos_a_ranger(jsonb) to authenticated, service_role;
grant execute on function ranger_un_sujet(jsonb) to authenticated, service_role;
