-- ════════════════════════════════════════════════════════════════════
--  0076 · Les comptes de service aussi
--
--  « Reconnais-les aussi. On pourrait les utiliser. » — 28 novembre,
--  à propos d'Arceus et du Maître du Jeu, qui sont dans le groupe
--  Administrateurs sans être des personnages.
--
--  ── CE QUE LA 0074 AVAIT RATÉ, ET CE N'EST PAS CE QU'ON CROYAIT ─────
--
--  `est_staff()` passait par `joueur_courant()`. Or depuis la 0029,
--  UNE CONNEXION PORTE PLUSIEURS PERSONNAGES — c'est la boîte mail qui
--  les rassemble — et `joueur_courant()` est écrite ainsi :
--
--      select j.id from joueur j where j.auth_id = auth_courant()
--
--  Avec deux personnages sur la même adresse, elle en rend UN, et
--  lequel ne se décide pas : c'est l'ordre que PostgreSQL a sous la
--  main. Si ce n'était pas celui qui est au staff, `est_staff()`
--  répondait faux. Les droits d'une administratrice dépendaient donc
--  d'une ligne tirée au sort, et ça se serait manifesté comme « le
--  bouton ne marche qu'une fois sur deux ».
--
--  On ne demande plus « ton personnage courant est-il au staff ? »
--  mais « L'UN DE TES PERSONNAGES est-il au staff ? ». C'est la bonne
--  question : les droits sont à la personne, pas au personnage.
--
--  Et c'est aussi la réponse à la demande du jour. Un compte de
--  service n'a pas besoin d'être un personnage courant — il lui suffit
--  d'exister et d'être rattaché à la même boîte mail.
--
--  ── POURQUOI PAS `valider_le_personnage` POUR ARCEUS ────────────────
--
--  Parce qu'elle exige une des six maisons, et qu'un compte de service
--  n'en a pas. Lui en coller une le ferait entrer dans le répertoire
--  des personnages, dans le balayage des médailles, dans tout ce qui
--  compte des dresseurs. `inscrire_un_compte_de_service` laisse
--  `groupe` à NULL, et tout ce qui trie par maison l'ignore déjà.
-- ════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────
--  1 · LES DROITS SONT À LA PERSONNE, PAS AU PERSONNAGE
-- ─────────────────────────────────────────────────────────────────────
create or replace function est_staff() returns boolean as $$
  select exists (
    select 1 from staff s
      join joueur j on j.forum_user_id = s.forum_user_id
     --  PAS `joueur_courant()` : voir l'en-tête. On regarde TOUS les
     --  personnages de la session, pas celui qu'elle rend au hasard.
     where j.auth_id = auth_courant()
  )
$$ language sql stable security definer set search_path = public, extensions;

comment on function est_staff() is
  'Vrai si l''un des personnages de la session en cours est dans le '
  'groupe Administrateurs du forum. Les droits sont à la personne : '
  'une administratrice qui joue aussi un second personnage reste '
  'administratrice quel que soit celui qu''elle regarde.';

-- ─────────────────────────────────────────────────────────────────────
--  2 · UN COMPTE DE SERVICE
--
--  p = {
--    "forumUserId": 3,
--    "pseudo":      "Maître du Jeu",
--    "courriel":    "…"    -- la boîte qui le réclamera
--  }
--
--  Pas de maison, pas de dotation, pas de pokémon. Juste assez pour
--  que `est_staff()` le voie, et pour que `lier_mon_personnage()`
--  l'attache à la session quand sa propriétaire se connecte.
-- ─────────────────────────────────────────────────────────────────────
create or replace function inscrire_un_compte_de_service(p jsonb)
returns jsonb as $$
declare
  v_forum    integer := (p->>'forumUserId')::integer;
  v_pseudo   text    := nullif(p->>'pseudo', '');
  v_courriel text    := nullif(p->>'courriel', '');
  v_id       uuid;
  v_neuf     boolean := false;
begin
  if v_forum is null or v_forum <= 0 then
    raise exception 'FORUM_USER_ID_MANQUANT';
  end if;
  if v_pseudo is null then
    raise exception 'PSEUDO_MANQUANT';
  end if;
  if v_courriel is null then
    --  SANS ADRESSE, PERSONNE NE POURRA LE RÉCLAMER :
    --  `lier_mon_personnage()` rassemble les personnages par boîte
    --  mail. Un compte de service sans courriel serait une ligne que
    --  rien n'atteint jamais.
    raise exception 'COURRIEL_MANQUANT';
  end if;

  update joueur
     set pseudo = v_pseudo, courriel = v_courriel
   where forum_user_id = v_forum
   returning id into v_id;

  if v_id is null then
    insert into joueur (forum_user_id, pseudo, courriel, groupe)
    values (v_forum, v_pseudo, v_courriel, null)
    returning id into v_id;
    v_neuf := true;
  end if;

  return jsonb_build_object(
    'joueurId', v_id,
    'nouveau',  v_neuf,
    --  Dit tout de suite si la ligne sert à quelque chose : un compte
    --  de service hors du groupe Administrateurs n'ouvre aucun droit,
    --  et autant le savoir au moment de l'inscrire.
    'auStaff',  exists (select 1 from staff where forum_user_id = v_forum)
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function inscrire_un_compte_de_service(jsonb)
  from public, anon, authenticated;
grant execute on function inscrire_un_compte_de_service(jsonb) to service_role;
