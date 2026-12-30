-- ════════════════════════════════════════════════════════════════════
--  0208 · Le personnage avec qui l'on est connectée
--
--  « Ozias a le pokémon de Ziggy qui s'affiche à droite dans "Où j'en
--  suis" » — 30 décembre 2026. Une connexion porte plusieurs personnages
--  depuis la 0029, et `joueur_courant()` rendait LE PREMIER VENU : la
--  même joueuse, connectée au forum avec un personnage, voyait l'équipe,
--  le sac et le combat d'un autre.
--
--  La page dit maintenant quel compte du forum elle regarde, dans
--  l'en-tête `x-wm-membre`. ELLE NE PROUVE RIEN et n'ouvre rien : on ne
--  choisit que PARMI les personnages du jeton. Un numéro qui n'est pas à
--  soi rend personne, pas quelqu'un d'autre.
--
--  ET LES TABLES AUSSI. « Ça reprend les informations de Oz quand je veux
--  faire la fiche de Zed » (le même soir) : les règles de lecture et
--  d'écriture laissaient passer TOUS les personnages du jeton, et les
--  pages comptaient dessus pour ne rien préciser. Brouillons, RP, liens,
--  champs, journal : on lisait, et on effaçait, chez les autres. Elles
--  suivent maintenant le personnage connecté (`mes_joueurs_ici`).
--
--  Sans en-tête (une page pas encore rechargée, la relève), c'est comme
--  avant, mais toujours le même : le plus ancien compte.
-- ════════════════════════════════════════════════════════════════════

/** Le compte du forum que la page annonce, ou null. */
create or replace function membre_de_la_page() returns integer as $$
  select substring(
           nullif(current_setting('request.headers', true), '')::jsonb->>'x-wm-membre'
           from '^[1-9][0-9]{0,8}$')::integer
$$ language sql stable set search_path = public, pg_temp;

/** Mes personnages, réduits à celui de la page quand elle le dit. */
create or replace function mes_joueurs_ici() returns setof uuid as $$
  select j.id
    from joueur j, membre_de_la_page() as membre
   where j.auth_id = auth_courant()
     and (membre is null or j.forum_user_id = membre)
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function membre_de_la_page(), mes_joueurs_ici() from public;
grant execute on function membre_de_la_page(), mes_joueurs_ici()
  to anon, authenticated, service_role;

--  repart de la 0029
create or replace function joueur_courant() returns uuid as $$
  select j.id
    from joueur j
   where j.id in (select mes_joueurs_ici())
   order by j.forum_user_id
   limit 1
$$ language sql stable security definer set search_path = public, pg_temp;

comment on function joueur_courant() is
  'Le personnage du jeton avec qui la page est connectée au forum '
  '(en-tête x-wm-membre, 0208), sinon le plus ancien. NULL si personne. '
  'Pour les lire tous : mes_joueurs().';

--  ── LES RÈGLES DES TABLES ───────────────────────────────────────────
--
--  On remplace `mes_joueurs()` dans chaque règle, sans réécrire le reste
--  de la condition. Se rejoue : au second passage, il n'y en a plus.
do $$
declare
  r record;
begin
  for r in
    select tablename, policyname, qual, with_check
      from pg_policies
     where schemaname = 'public'
       and (coalesce(qual, '') || coalesce(with_check, '')) like '%mes_joueurs()%'
  loop
    execute format('alter policy %I on %I', r.policyname, r.tablename)
      || case when r.qual is null then ''
              else ' using (' || replace(r.qual, 'mes_joueurs()', 'mes_joueurs_ici()') || ')' end
      || case when r.with_check is null then ''
              else ' with check ('
                || replace(r.with_check, 'mes_joueurs()', 'mes_joueurs_ici()') || ')' end;
  end loop;
end $$;
