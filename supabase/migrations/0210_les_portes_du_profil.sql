-- ════════════════════════════════════════════════════════════════════
--  0210 · les portes du profil
--
--  « Ce serait cool d'avoir accès facilement à la présentation et à la
--  fiche de liens de la personne ici : /u8 » — 31 décembre 2026.
--
--  Le profil d'un membre ne savait pas où sont SES sujets : la page de
--  Forumactif ne le dit pas, et le module du profil ne va rien chercher
--  (voir `module-profil.ts`). La base, elle, le sait déjà — c'est ce que
--  la fiche de liens affiche dans ses « portes » (0162) : la présentation
--  suivie par la relève, la fiche publiée, la carte dresseur.
--
--  PUBLIC, COMME CES SUJETS : ce sont des numéros de sujets que le forum
--  montre à tout le monde. Rien d'autre ne sort.
-- ════════════════════════════════════════════════════════════════════

/** p = { forumUserId } → { presentation: { sujet, validee } | null,
 *  fiche: sujet | null, carte: sujet | null } */
create or replace function portes_du_profil(p jsonb) returns jsonb as $$
declare
  v_forum integer := nullif(p->>'forumUserId', '')::integer;
  v_j     record;
  v_pres  record;
begin
  if v_forum is null or v_forum <= 0 then return null; end if;
  select j.id, j.carte_sujet_id into v_j
    from joueur j where j.forum_user_id = v_forum order by j.id limit 1;
  --  LA PRÉSENTATION VALIDÉE D'ABORD, sinon la plus récente en attente.
  select s.sujet_id, s.validee into v_pres
    from presentation_suivie s
   where s.forum_user_id = v_forum
   order by s.validee desc, s.sujet_id desc limit 1;
  if v_j.id is null and v_pres.sujet_id is null then return null; end if;
  return jsonb_build_object(
    'presentation', case when v_pres.sujet_id is null then null
                         else jsonb_build_object('sujet', v_pres.sujet_id, 'validee', v_pres.validee) end,
    'fiche', (select f.sujet_id from fiche f where f.joueur_id = v_j.id and f.sujet_id is not null),
    'carte', v_j.carte_sujet_id);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function portes_du_profil(jsonb) from public;
grant execute on function portes_du_profil(jsonb) to anon, authenticated, service_role;
