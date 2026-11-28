-- ════════════════════════════════════════════════════════════════════
--  0075 · Le staff vient du groupe Administrateurs
--
--  « Ça fonctionne en principe pour toutes les personnes qui font
--  partie du groupe "administrateur". » — 28 novembre 2026.
--
--  ── CE QUE ÇA CORRIGE, UN JOUR APRÈS ────────────────────────────────
--
--  La 0074 remplissait `staff` depuis `data/staff.json` : quatre
--  personnes, écrites à la main, semées avec les autres. Ça marchait, et
--  ça avait le défaut de toutes les listes doublées — le jour où une
--  administratrice entre ou part, le forum le sait et le dépôt
--  l'ignore, jusqu'à ce que quelqu'un y pense.
--
--  LE FORUM EST DÉSORMAIS LA SOURCE. La relève lit
--  `/g1-administrateurs` à chaque passage et appelle cette fonction.
--  `data/staff.json` redevient ce qu'il n'aurait jamais dû cesser
--  d'être : le texte de l'annexe « Le staff », et rien d'autre.
--
--  ── UNE LISTE VIDE EST REFUSÉE ──────────────────────────────────────
--
--  C'est la seule garde qui compte ici. Le forum tombe, le gabarit
--  change, la page répond 200 avec un corps vide : la relève lirait
--  zéro administratrice, et cette fonction retirerait ses droits à tout
--  le monde — en silence, à trois heures du matin, et personne ne
--  pourrait plus rien valider le lendemain.
--
--  Une panne de lecture doit laisser les droits EN PLACE. On préfère
--  une liste vieille de cinq minutes à une liste vide.
--
--  ── POURQUOI PAS UN `delete` PUIS UN `insert` ───────────────────────
--
--  Parce qu'on veut savoir QUI est entré et QUI est sorti : c'est ce
--  que la relève écrit au journal, et c'est la seule trace qu'un
--  changement de droits laisse.
-- ════════════════════════════════════════════════════════════════════

--  Le seed de la 0074 n'a plus de source : `outils/staff.py` est
--  supprimé et `supabase/seeds/staff.sql` avec lui. On ne vide pas la
--  table ici — la relève la corrigera au premier passage, et la vider
--  priverait tout le monde de ses droits entre le déploiement et ce
--  passage.

create or replace function synchroniser_le_staff(p jsonb)
returns jsonb as $$
declare
  v_gens jsonb := coalesce(p->'membres', '[]'::jsonb);
  v_entres text[];
  v_sortis text[];
begin
  --  LA GARDE. Voir l'en-tête : une liste vide est une panne de
  --  lecture, jamais un forum sans administratrices.
  if jsonb_array_length(v_gens) = 0 then
    raise exception 'LISTE_VIDE';
  end if;

  create temporary table arrivee (
    forum_user_id integer primary key,
    pseudo        text not null
  ) on commit drop;

  insert into arrivee (forum_user_id, pseudo)
  select (x->>'forumUserId')::integer, x->>'pseudo'
    from jsonb_array_elements(v_gens) as x
   where (x->>'forumUserId')::integer > 0
     and coalesce(x->>'pseudo', '') <> ''
  on conflict (forum_user_id) do nothing;

  if (select count(*) from arrivee) = 0 then
    raise exception 'LISTE_ILLISIBLE';
  end if;

  select coalesce(array_agg(a.pseudo order by a.forum_user_id), array[]::text[])
    into v_entres
    from arrivee a
   where not exists (
     select 1 from staff s where s.forum_user_id = a.forum_user_id
   );

  select coalesce(array_agg(s.pseudo order by s.forum_user_id), array[]::text[])
    into v_sortis
    from staff s
   where not exists (
     select 1 from arrivee a where a.forum_user_id = s.forum_user_id
   );

  delete from staff s
   where not exists (
     select 1 from arrivee a where a.forum_user_id = s.forum_user_id
   );

  insert into staff (forum_user_id, pseudo)
  select forum_user_id, pseudo from arrivee
  on conflict (forum_user_id) do update set pseudo = excluded.pseudo;

  return jsonb_build_object(
    'entres', to_jsonb(v_entres),
    'sortis', to_jsonb(v_sortis),
    'total',  (select count(*) from staff)
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function synchroniser_le_staff(jsonb) from public, anon, authenticated;
grant execute on function synchroniser_le_staff(jsonb) to service_role;

comment on table staff is
  'Qui a le droit de décerner et de valider. Remplie par la relève '
  'depuis le groupe Administrateurs du forum (tâche 11) — on ajoute '
  'quelqu''un au groupe sur le forum, jamais ici.';
