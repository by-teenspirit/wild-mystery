-- ════════════════════════════════════════════════════════════════════
--  0207 · la même boîte reprend ses personnages
--
--  30 décembre 2026, sur le Discord : une joueuse a trois personnages,
--  une adresse « +étiquette » pour chacun (legendoflys+zed@…, +erin…).
--  Reliée sur le compte d'Erin avec l'adresse de Zed, elle lit « Erin
--  n'est pas enregistrée à cette adresse ». Elle l'est : la 0030 compare
--  les BOÎTES, étiquettes ôtées, et les trois adresses en font une.
--
--  CE QUI BLOQUAIT, c'est la seconde moitié de la condition :
--  `auth_id is null or auth_id = v_auth`. Erin avait déjà été reliée,
--  un autre jour, par une connexion faite avec SON adresse à elle. Pour
--  Supabase, legendoflys+erin et legendoflys+zed sont deux comptes ; le
--  premier tenait Erin, le second ne pouvait pas la prendre.
--
--  OR LES DEUX CONNEXIONS PROUVENT LA MÊME CHOSE : qu'on lit la boîte
--  legendoflys@gmail.com, puisque le lien y est arrivé. C'est la seule
--  chose qui autorise une liaison (0029). Une connexion de la même
--  boîte reprend donc le personnage. La précédente le reprendra à son
--  tour si elle revient : le carnet rejoue la liaison à chaque
--  ouverture sans personnage, sans rien demander (voir `js/carnet.ts`).
--
--  CE QUI NE CHANGE PAS : une autre boîte ne prend rien. La comparaison
--  reste celle de la 0030, l'adresse vient toujours du jeton (0031).
-- ════════════════════════════════════════════════════════════════════

--  repart de la 0031
--  retire : la condition `auth_id is null or auth_id = v_auth`
create or replace function lier_mon_personnage()
returns jsonb as $$
declare
  v_auth  uuid := auth_courant();
  v_boite text := boite_du_courriel(courriel_courant());
  v_lies  integer := 0;
begin
  if v_auth is null then
    raise exception 'PAS_DE_SESSION';
  end if;
  if v_boite is null or v_boite = '' then
    raise exception 'JETON_SANS_ADRESSE';
  end if;

  update joueur
     set auth_id = v_auth,
         lie_le  = case when auth_id = v_auth then coalesce(lie_le, now()) else now() end
   where boite_du_courriel(courriel) = v_boite;
  get diagnostics v_lies = row_count;

  return jsonb_build_object(
    'lies',        v_lies,
    'personnages', coalesce((
      select jsonb_agg(jsonb_build_object(
               'forumUserId', j.forum_user_id,
               'pseudo',      j.pseudo
             ) order by j.pseudo)
        from joueur j where j.auth_id = v_auth
    ), '[]'::jsonb)
  );
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function lier_mon_personnage() from public;
revoke all on function lier_mon_personnage() from anon;
grant execute on function lier_mon_personnage() to authenticated, service_role;

comment on function lier_mon_personnage() is
  'Attache au compte connecté tous les personnages dont l''adresse '
  'relève de la MÊME BOÎTE que celle du jeton — étiquettes « +1 » '
  'comprises (0030), et même s''ils étaient tenus par une autre '
  'connexion de cette boîte (0207). Aucun argument : l''adresse vient '
  'du jeton (0031). Rejouable sans dommage.';
