-- ════════════════════════════════════════════════════════════════════
--  0077 · Ce que le panneau du staff demande en un appel
--
--  « Le panneau, faut le mettre dans la zone staff. » — 28 novembre.
--
--  ── UN APPEL, PAS TROIS ─────────────────────────────────────────────
--
--  La 0074 rendait la liste des médailles à cocher, et rien d'autre :
--  le panneau aurait dû appeler `medailles_du_joueur` pour le compte,
--  et chercher le pseudo ailleurs. Trois allers-retours pour afficher
--  un écran, trois occasions de n'en voir que deux arriver, et un
--  panneau qui affiche un nom sans son compte.
--
--  ── LE PSEUDO VIENT DE LA BASE, PAS DE LA PAGE ──────────────────────
--
--  Le staff tape un numéro de membre. Si le panneau affichait le nom
--  qu'il a sous la main plutôt que celui de la base, on décernerait à
--  l'aveugle : le numéro mal tapé donnerait quand même un écran
--  plausible. Ici, le nom affiché est celui du joueur qu'on s'apprête
--  à décorer, et un numéro inconnu lève.
-- ════════════════════════════════════════════════════════════════════

create or replace function medailles_a_decerner(p jsonb) returns jsonb as $$
declare
  v_joueur uuid;
  v_pseudo text;
  v_forum  integer := (p->>'forumUserId')::integer;
begin
  if not est_staff() then
    raise exception 'PAS_STAFF';
  end if;
  if v_forum is null or v_forum <= 0 then
    raise exception 'FORUM_USER_ID_MANQUANT';
  end if;

  select id, pseudo into v_joueur, v_pseudo
    from joueur where forum_user_id = v_forum;
  if v_joueur is null then
    raise exception 'JOUEUR_INCONNU';
  end if;

  return jsonb_build_object(
    'forumUserId', v_forum,
    'pseudo',      v_pseudo,
    'obtenues',    (select count(*) from medaille_obtenue where joueur_id = v_joueur),
    'total',       (select count(*) from medaille),
    --  CE QUE LE STAFF PEUT COCHER : les médailles que la base ne sait
    --  pas voir, moins celles qu'il a déjà. Lui présenter les
    --  soixante-quatre l'inviterait à décerner une médaille que la
    --  relève allait poser la nuit même.
    'aDecerner', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', m.slug, 'nom', m.nom, 'categorie', m.categorie,
        'exigence', m.exigence, 'recompense', m.recompense
      ) order by m.rang)
      from medaille m
     where m.mesure is null
       and not exists (
         select 1 from medaille_obtenue o
          where o.joueur_id = v_joueur and o.medaille = m.slug
       )
    ), '[]'::jsonb),
    --  ET CE QU'IL A DÉJÀ, du plus récent au plus ancien. Sans cette
    --  liste, le staff ne peut pas vérifier une date qu'il vient de
    --  poser, ni voir qu'une médaille est tombée cette nuit.
    'obtenuesListe', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', m.slug, 'nom', m.nom,
        'obtenueLe', o.obtenue_le, 'par', o.decernee_par
      ) order by o.obtenue_le desc)
      from medaille_obtenue o
      join medaille m on m.slug = o.medaille
     where o.joueur_id = v_joueur
    ), '[]'::jsonb)
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function medailles_a_decerner(jsonb) from public, anon;
grant execute on function medailles_a_decerner(jsonb) to authenticated, service_role;
