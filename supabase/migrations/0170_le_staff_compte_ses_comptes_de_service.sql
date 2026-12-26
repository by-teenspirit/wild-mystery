-- ════════════════════════════════════════════════════════════════════
--  0170 · « À répondre » reconnaît Arceus et le Maître du Jeu
--
--  « je dois répondre alors que Arceus est un membre du staff » —
--  26 décembre. Le panneau montrait Demandes, FAQ & suggestions et la
--  présentation signalée comme attendant le staff, alors que le dernier
--  message venait d'Arceus.
--
--  ── LA CAUSE ────────────────────────────────────────────────────────
--
--  La table `staff` est recopiée du groupe Administrateurs du forum
--  (planche 112) : elle contient bien `/u1` Arceus et `/u3` Maître du
--  Jeu. Mais `membres_pour_le_staff` (0164) ne rendait, dans sa liste
--  `staff`, que les comptes qui ont une ligne `joueur`. Les deux comptes
--  de service n'en ont pas : ils n'y figuraient jamais, et chacun de
--  leurs messages comptait comme celui d'un membre qui attend.
--
--  La liste rend maintenant TOUTE la table `staff`, plus les autres
--  personnages d'une même session de carnet (ce qu'elle faisait déjà).
--  Elle ne donne aucun droit : `est_staff()` reste la seule porte, et
--  elle n'est pas touchée.
-- ════════════════════════════════════════════════════════════════════

--  repart de la 0164
create or replace function membres_pour_le_staff(p jsonb default '{}'::jsonb)
returns jsonb as $$
begin
  perform p;
  if not est_staff() then
    raise exception 'PAS_STAFF';
  end if;

  return jsonb_build_object(
    'membres', coalesce((
      select jsonb_agg(jsonb_build_object(
               'forumUserId', j.forum_user_id, 'pseudo', j.pseudo)
             order by lower(j.pseudo), j.forum_user_id)
        from joueur j
       where j.forum_user_id is not null
    ), '[]'::jsonb),
    'staff', coalesce((
      select jsonb_agg(distinct x.forum_user_id order by x.forum_user_id)
        from (
          --  LES COMPTES DU GROUPE, AVEC OU SANS PERSONNAGE : Arceus et
          --  le Maître du Jeu sont dans la table sans être des joueurs.
          select s.forum_user_id from staff s
           where s.forum_user_id is not null
          union
          --  ET LES AUTRES PERSONNAGES D'UNE MÊME SESSION, comme avant.
          select j.forum_user_id
            from joueur j
           where j.forum_user_id is not null
             and j.auth_id in (
               select j2.auth_id from joueur j2
                 join staff s on s.forum_user_id = j2.forum_user_id
                where j2.auth_id is not null)
        ) x
    ), '[]'::jsonb)
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;
