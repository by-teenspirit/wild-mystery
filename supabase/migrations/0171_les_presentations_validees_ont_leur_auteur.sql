-- ════════════════════════════════════════════════════════════════════
--  0171 · Les présentations validées ont aussi leur auteur
--
--  « Je ne trouve pas ta présentation. La relève la retient quand elle
--  est postée dans les présentations ; réessaie un peu plus tard. » —
--  26 décembre, sur Jake.
--
--  `presentation_suivie` n'avait que trois lignes : Erin, Winnifred et
--  Xaden, les présentations EN ATTENTE. Celle de Jake était déjà dans
--  les validées quand le suivi a commencé (0139, 23 décembre), et des
--  validées la relève ne connaissait que le numéro de sujet, pas qui
--  l'avait postée. Aucune ligne, donc, et `ma_presentation` (0168)
--  répondait vide.
--
--  La relève lit maintenant l'auteur de chaque validée dans la liste de
--  la section, sans ouvrir une page de plus, et la fonction en crée la
--  ligne si elle manque — déjà validée, sans visage à retenir : celui
--  d'un personnage validé vit dans `joueur`.
-- ════════════════════════════════════════════════════════════════════

-- repart de la 0139
create or replace function suivre_les_presentations(p jsonb)
returns jsonb as $$
declare
  v_vus      integer[];
  v_retenus  text[] := '{}';
  v_liberes  text[] := '{}';
  v_refuses  text[] := '{}';
  f          record;
  v_avant    presentation_suivie%rowtype;
  v_voulu    text;
  v_cle      text;
  v_pris     boolean;
begin
  if jsonb_typeof(p->'enCours') is distinct from 'array'
     or jsonb_typeof(p->'validees') is distinct from 'array'
     or jsonb_typeof(p->'illisibles') is distinct from 'array' then
    raise exception 'LISTE_ABSENTE';
  end if;

  select coalesce(array_agg(n), '{}') into v_vus from (
    select (e->>'sujetId')::integer as n from jsonb_array_elements(p->'enCours') e
    union select v::integer from jsonb_array_elements_text(p->'validees') v
    union select v::integer from jsonb_array_elements_text(p->'illisibles') v
  ) t;

  --  LES DISPARUES D'ABORD : leur visage est libre pour celles qui
  --  suivent, dans le même passage.
  with parties as (
    delete from presentation_suivie where not (sujet_id = any (v_vus))
    returning faceclaim
  )
  select coalesce(array_agg(faceclaim) filter (where faceclaim is not null), '{}')
    into v_liberes from parties;

  update presentation_suivie set validee = true
   where not validee
     and sujet_id in (select v::integer from jsonb_array_elements_text(p->'validees') v);

  --  LES VALIDÉES QU'ON NE CONNAISSAIT PAS (0171). Une présentation déjà
  --  validée quand le suivi a commencé n'avait jamais de ligne : on ne
  --  savait pas qui l'avait postée. La liste de la section le dit
  --  (« par … »), et la relève l'envoie maintenant. Sans cette ligne,
  --  « Reprendre ma présentation » répondait « je ne la trouve pas ».
  --  Une liste absente (relève d'avant la 0171) ne change rien.
  insert into presentation_suivie (sujet_id, forum_user_id, validee)
  select (e->>'sujetId')::integer, (e->>'forumUserId')::integer, true
    from jsonb_array_elements(coalesce(p->'auteursDesValidees', '[]'::jsonb)) e
   where (e->>'sujetId')::integer in
         (select v::integer from jsonb_array_elements_text(p->'validees') v)
     and (e->>'forumUserId')::integer > 0
  on conflict (sujet_id) do nothing;

  --  PAR NUMÉRO DE SUJET : la première présentation postée passe avant.
  for f in
    select (e->>'sujetId')::integer                         as sujet,
           (e->>'forumUserId')::integer                     as compte,
           coalesce(btrim(e->>'personnage'), '')            as personnage,
           nullif(btrim(e->>'faceclaim'), '')               as faceclaim,
           nullif(btrim(e->>'ville'), '')                   as ville,
           nullif(btrim(e->>'typeDeLogement'), '')          as logement,
           (e->>'numeroDeLogement')::integer                as numero
      from jsonb_array_elements(p->'enCours') e
     order by 1
  loop
    insert into presentation_suivie (sujet_id, forum_user_id)
    values (f.sujet, f.compte) on conflict (sujet_id) do nothing;

    update presentation_suivie
       set forum_user_id = f.compte, personnage = f.personnage,
           ville = f.ville, type_de_logement = f.logement,
           numero_de_logement = f.numero, validee = false
     where sujet_id = f.sujet;

    select * into v_avant from presentation_suivie where sujet_id = f.sujet;
    v_voulu := f.faceclaim;
    v_cle   := cle_de_visage(v_voulu);

    if v_cle = '' then
      --  LE CHAMP A ÉTÉ VIDÉ : on ne retient plus rien.
      if v_avant.faceclaim is not null then
        v_liberes := v_liberes || v_avant.faceclaim;
      end if;
      update presentation_suivie
         set faceclaim = null, retenu_le = null, refuse = null
       where sujet_id = f.sujet;
      continue;
    end if;

    if v_avant.faceclaim is not null and cle_de_visage(v_avant.faceclaim) = v_cle then
      --  LE MÊME : on ne touche pas à `retenu_le`. Rallonger le délai
      --  à chaque passage le rendrait éternel.
      update presentation_suivie set refuse = null
       where sujet_id = f.sujet and refuse is not null;
      continue;
    end if;

    select exists (
             select 1 from joueur j
              where j.groupe is not null and j.forum_user_id <> f.compte
                and cle_de_visage(j.faceclaim) = v_cle)
        or exists (
             select 1 from presentation_suivie s
              where s.sujet_id <> f.sujet and cle_de_visage(s.faceclaim) = v_cle
                and (s.validee or s.retenu_le > now() - delai_de_reservation()))
      into v_pris;

    if v_pris then
      --  DIT UNE FOIS, pas toutes les cinq minutes.
      if v_avant.refuse is distinct from v_voulu then
        v_refuses := v_refuses || v_voulu;
      end if;
      update presentation_suivie set refuse = v_voulu where sujet_id = f.sujet;
    else
      if v_avant.faceclaim is not null then
        v_liberes := v_liberes || v_avant.faceclaim;
      end if;
      v_retenus := v_retenus || v_voulu;
      update presentation_suivie
         set faceclaim = v_voulu, retenu_le = now(), refuse = null
       where sujet_id = f.sujet;
    end if;
  end loop;

  --  ── CE QUI PASSE AU PERSONNAGE VALIDÉ ───────────────────────────
  --
  --  UN CHAMP DÉJÀ REMPLI GAGNE. Et l'adresse passe EN BLOC : prendre
  --  le numéro d'ici et la ville de là fabriquerait une adresse où
  --  personne n'habite.
  update joueur j
     set faceclaim = coalesce(j.faceclaim, s.faceclaim)
    from presentation_suivie s
   where s.validee and j.forum_user_id = s.forum_user_id
     and j.groupe is not null and j.faceclaim is null and s.faceclaim is not null;

  update joueur j
     set lieu_de_vie = s.ville, type_de_logement = s.type_de_logement,
         numero_de_logement = s.numero_de_logement
    from presentation_suivie s
   where s.validee and j.forum_user_id = s.forum_user_id
     and j.groupe is not null and s.ville is not null
     and j.type_de_logement is null and j.numero_de_logement is null
     and (j.lieu_de_vie is null or cle_de_visage(j.lieu_de_vie) = cle_de_visage(s.ville));

  return jsonb_build_object(
    'retenus', to_jsonb(v_retenus),
    'liberes', to_jsonb(v_liberes),
    'refuses', to_jsonb(v_refuses));
end $$ language plpgsql security definer set search_path = public;

revoke all on function suivre_les_presentations(jsonb) from public, anon, authenticated;
grant execute on function suivre_les_presentations(jsonb) to service_role;
