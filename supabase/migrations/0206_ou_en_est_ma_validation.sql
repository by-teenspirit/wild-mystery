-- ════════════════════════════════════════════════════════════════════
--  0206 · où en est ma validation
--
--  30 décembre 2026, sur le Discord : une joueuse pas encore validée
--  se relie au carnet, reçoit bien le mail, et lit « ton personnage
--  n'est pas enregistré à cette adresse ». Elle cherche ce qu'elle a
--  mal fait. Rien : le carnet ne s'ouvre qu'à la validation, quand le
--  staff enregistre l'adresse. « Si c'est une question de permissions,
--  peut-être que ça pourrait être bien de préciser dans le message. »
--
--  Le carnet demande donc, quand aucun personnage ne répond, où en est
--  le compte Forumactif : présentation en attente, aucune présentation,
--  ou déjà validé (et alors c'est bien une histoire d'adresse).
--
--  CE QUE ÇA DIT DE QUELQU'UN, c'est ce que le forum montre déjà : une
--  présentation est un sujet public, rangé chez les validées ou non.
--  Rien d'autre ne sort — ni l'adresse, ni le personnage.
-- ════════════════════════════════════════════════════════════════════

/** p = { forumUserId } → 'validee' | 'en-attente' | 'sans-presentation' */
create or replace function ma_validation(p jsonb) returns text as $$
declare
  v_id integer := nullif(p->>'forumUserId', '')::integer;
begin
  if v_id is null or v_id <= 0 then return 'sans-presentation'; end if;
  if exists (select 1 from joueur where forum_user_id = v_id and groupe is not null)
     or exists (select 1 from presentation_suivie where forum_user_id = v_id and validee) then
    return 'validee';
  end if;
  if exists (select 1 from presentation_suivie where forum_user_id = v_id) then
    return 'en-attente';
  end if;
  return 'sans-presentation';
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── les droits ──────────────────────────────────────────────────────

revoke all on function ma_validation(jsonb) from public;
revoke all on function ma_validation(jsonb) from anon;
grant execute on function ma_validation(jsonb) to authenticated, service_role;
