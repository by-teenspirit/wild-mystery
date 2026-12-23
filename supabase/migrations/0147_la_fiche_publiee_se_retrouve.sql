-- ════════════════════════════════════════════════════════════════════
--  0147 · la fiche publiée se retrouve toute seule
--
--  « il ne détecte pas que ma fiche de liens est publiée et ne
--  l'actualise pas » ; « on peut faire un bouton sinon pour actualiser
--  la fiche ? » — 23 décembre 2026, /t1039.
--
--  Le carnet n'apprenait où était la fiche que si on lui tapait les
--  deux numéros. Maintenant, quand son auteur ouvre le sujet, la page
--  les lui donne : `fiche_retrouvee`.
--
--  ELLE NE DIT PAS QUE LA FICHE EST À JOUR. Le carnet ne sait pas
--  quelle version a été postée. Une fiche retrouvée pour la première
--  fois porte donc une empreinte vide, et `fiche_a_publier` répond
--  « a changé » : le bouton « Actualiser » se propose. C'est
--  `fiche_est_publiee`, après un envoi depuis ce bouton, qui fige
--  l'empreinte.
-- ════════════════════════════════════════════════════════════════════

create or replace function fiche_retrouvee(p jsonb) returns jsonb as $$
declare
  v_joueur  uuid;
  v_sujet   integer := nullif((p ->> 'sujetId')::integer, 0);
  v_message integer := nullif((p ->> 'messageId')::integer, 0);
begin
  select j.id into v_joueur
    from joueur j
   where j.forum_user_id = (p ->> 'forumUserId')::integer
     and j.id in (select mes_joueurs());
  if v_joueur is null then
    raise exception 'PAS_TON_PERSONNAGE';
  end if;
  if v_sujet is null or v_message is null then
    raise exception 'SUJET_OU_MESSAGE_MANQUANT';
  end if;

  insert into fiche (joueur_id, sujet_id, message_id, publie_le, empreinte)
  values (v_joueur, v_sujet, v_message, now(), '')
  on conflict (joueur_id) do update
    set sujet_id   = excluded.sujet_id,
        message_id = excluded.message_id,
        --  UNE FICHE DÉJÀ CONNUE GARDE SA DATE ET SON EMPREINTE : la
        --  retrouver ne la republie pas.
        publie_le  = coalesce(fiche.publie_le, excluded.publie_le),
        empreinte  = case when fiche.publie_le is null then ''
                          else fiche.empreinte end;

  return jsonb_build_object('ok', true);
end $$ language plpgsql security definer set search_path = public, extensions, pg_temp;

revoke all on function fiche_retrouvee(jsonb) from public;
revoke all on function fiche_retrouvee(jsonb) from anon;
grant execute on function fiche_retrouvee(jsonb) to authenticated, service_role;
