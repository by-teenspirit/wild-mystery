-- ════════════════════════════════════════════════════════════════════
--  0211 · Un message corrigé se relit
--
--  « J'ai tout retiré, j'ai relancé comme si de rien était et il ne veut
--  plus passer pour mettre un pokémon » — 31 décembre 2026.
--
--  La relève ne lit un message qu'une fois. Refusé parce qu'il faisait
--  moins de cent mots, puis corrigé, il restait refusé pour toujours, et
--  sans un mot. Elle garde maintenant ces refus-là sous les yeux pendant
--  trois jours, et reprend l'action dès que le message est assez long.
--
--  SEULEMENT CE REFUS-LÀ : les autres tiennent à l'état du jeu, pas au
--  texte du message. Le tirage dérive du numéro du message, donc corriger
--  son texte ne change pas le Pokémon qui sort.
-- ════════════════════════════════════════════════════════════════════

alter table refus add column if not exists relu_le timestamptz;

comment on column refus.relu_le is
  'Quand un message refusé pour sa longueur a été repris, une fois corrigé (0211).';

--  UN SECOND REFUS REMPLACE CELUI DES CENT MOTS : sans ça, un message
--  corrigé puis refusé pour une autre raison retomberait dans le silence.
--  repart de la 0099
create or replace function refus_inscrire(p jsonb)
returns void as $$
  insert into refus (message_id, sujet_id, joueur_id, motif, phrase)
  values (
    (p->>'messageId')::bigint,
    (p->>'sujetId')::integer,
    (p->>'joueurId')::uuid,
    p->>'motif',
    p->>'phrase'
  )
  on conflict (message_id) do update
    set motif = excluded.motif, phrase = excluded.phrase, refuse_le = now(),
        poste_le = null, poste_message_id = null, essais = 0, derniere_erreur = null
    where refus.phrase like 'il faut 100 mots%'
      and excluded.phrase not like 'il faut 100 mots%';
$$ language sql security definer set search_path = public, extensions;

revoke all on function refus_inscrire(jsonb) from public, anon, authenticated;
grant execute on function refus_inscrire(jsonb) to service_role;

/** → [{ messageId, sujetId }] : les refus « pas assez de mots » de trois
 *  jours au plus, dans un sujet qui n'est pas clos. */
create or replace function refus_a_relire(p jsonb default '{}'::jsonb)
returns jsonb as $$
  select coalesce(
           jsonb_agg(jsonb_build_object('messageId', r.message_id, 'sujetId', r.sujet_id)
                     order by r.message_id),
           '[]'::jsonb)
    from refus r
   where r.relu_le is null
     and r.motif in ('chercher', 'breche')
     and r.phrase like 'il faut 100 mots%'
     and r.refuse_le > now() - interval '3 days'
     and not exists (select 1 from cloture c where c.sujet_id = r.sujet_id);
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function refus_a_relire(jsonb) from public, anon, authenticated;
grant execute on function refus_a_relire(jsonb) to service_role;

/** p = { messageId } : le message a été repris, on ne le relit plus. Un
 *  refus pas encore posté ne part pas : il ne serait plus vrai. */
create or replace function refus_relu(p jsonb)
returns void as $$
  update refus
     set relu_le = now(),
         poste_le = case when phrase like 'il faut 100 mots%'
                         then coalesce(poste_le, now()) else poste_le end
   where message_id = (p->>'messageId')::bigint;
$$ language sql security definer set search_path = public, extensions;

revoke all on function refus_relu(jsonb) from public, anon, authenticated;
grant execute on function refus_relu(jsonb) to service_role;
