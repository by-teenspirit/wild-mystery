-- ════════════════════════════════════════════════════════════════════
--  0183 · LES AVANTAGES DES SIX GROUPES, APPLIQUÉS ET DITS
--
--  « Est-ce que tu as bien appliqué les avantages des groupes lors des
--  tirages ? Est-ce que c'est correctement signalé aux joueurs ? » —
--  27 décembre 2026. Non : les règles vivaient dans
--  `src/domaine/nature.ts` depuis le 4 novembre, et rien ne les appelait.
--
--  CE QUE LA BASE TIENT. Le calcul reste dans la relève. Ici : qui est
--  de quel groupe, et le JOURNAL des avantages qui ont servi. Ce journal
--  fait deux choses à la fois :
--    · le budget : Hardi relance et Brave tient UNE FOIS PAR SUJET ;
--    · le badge : le Maître du Jeu relit la ligne quand il poste sa
--      réponse, donc il ne dit que ce qui a vraiment eu lieu.
-- ════════════════════════════════════════════════════════════════════

create table if not exists avantage_joue (
  --  Le message du JOUEUR qui a déclenché l'avantage.
  message_id bigint      not null check (message_id > 0),
  sujet_id   integer     not null check (sujet_id > 0),
  joueur_id  uuid        not null references joueur(id) on delete cascade,
  nature     text        not null
             check (nature in ('hardi', 'serieux', 'malin', 'doux', 'brave', 'jovial')),
  --  De quoi écrire la phrase : le nom du Pokémon qui a tenu, ou si la
  --  seconde fouille a donné quelque chose.
  detail     jsonb       not null default '{}'::jsonb,
  joue_le    timestamptz not null default now(),
  primary key (message_id, joueur_id, nature)
);

--  LE BUDGET, TENU PAR LA BASE : deux messages lus dans le même passage
--  ne relancent pas deux fois.
create unique index if not exists avantage_une_fois_par_sujet
  on avantage_joue (sujet_id, joueur_id, nature)
  where nature in ('hardi', 'brave');

alter table avantage_joue enable row level security;
revoke all on avantage_joue from public, anon, authenticated;

comment on table avantage_joue is
  'Les avantages de groupe qui ont servi : budget par sujet (Hardi, Brave) '
  'et source du badge dans les réponses du Maître du Jeu (0183).';

--  p = { "joueurId": uuid } → { "nature": "hardi" | null }
create or replace function nature_du_joueur(p jsonb) returns jsonb as $$
  select jsonb_build_object('nature',
    (select groupe from joueur where id = (p->>'joueurId')::uuid));
$$ language sql stable security definer set search_path = public, pg_temp;

--  Est-ce que l'avantage reste à prendre dans ce sujet ? LE MÊME MESSAGE
--  NE SE COMPTE PAS LUI-MÊME : une relève qui relit doit retrouver le
--  même tirage.
--  p = { sujetId, joueurId, messageId, nature }
create or replace function avantage_disponible(p jsonb) returns jsonb as $$
  select jsonb_build_object('disponible', not exists (
    select 1 from avantage_joue
     where sujet_id   = (p->>'sujetId')::integer
       and joueur_id  = (p->>'joueurId')::uuid
       and nature     = p->>'nature'
       and message_id <> (p->>'messageId')::bigint));
$$ language sql stable security definer set search_path = public, pg_temp;

--  p = { sujetId, joueurId, messageId, nature, detail }
create or replace function noter_un_avantage(p jsonb) returns jsonb as $$
begin
  insert into avantage_joue (message_id, sujet_id, joueur_id, nature, detail)
  values ((p->>'messageId')::bigint, (p->>'sujetId')::integer, (p->>'joueurId')::uuid,
          p->>'nature', coalesce(p->'detail', '{}'::jsonb))
  on conflict do nothing;
  return jsonb_build_object('note', found);
end $$ language plpgsql security definer set search_path = public, pg_temp;

--  p = { "messageId": 15756 } → [{ nature, detail }]
create or replace function avantages_du_message(p jsonb) returns jsonb as $$
  select coalesce(jsonb_agg(jsonb_build_object('nature', nature, 'detail', detail)
                            order by joue_le, nature), '[]'::jsonb)
    from avantage_joue where message_id = (p->>'messageId')::bigint;
$$ language sql stable security definer set search_path = public, pg_temp;

--  Tous ceux d'un sujet, pour la clôture. CEUX QUI ONT ÉCRIT COMPTENT,
--  même sans rien au registre : un Doux qui n'a fait que jouer la scène
--  apporte quand même son avantage aux autres.
--  p = { "sujetId": 1020 } → [{ joueurId, pseudo, nature, types }]
create or replace function natures_du_sujet(p jsonb) returns jsonb as $$
  with present as (
    select j.id from rp_participant a join joueur j on j.forum_user_id = a.forum_user_id
     where a.sujet_id = (p->>'sujetId')::integer
       --  LE MAÎTRE DU JEU ET ARCEUS POSTENT SANS JOUER : un RP solo ne
       --  devient pas un RP à plusieurs parce qu'ils y ont répondu.
       and lower(btrim(a.pseudo)) not in ('arceus', 'maître du jeu', 'maitre du jeu')
    union
    select r.joueur_id from registre r where r.sujet_id = (p->>'sujetId')::integer
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'joueurId', j.id, 'pseudo', j.pseudo, 'nature', j.groupe,
           'types', coalesce((
             select jsonb_agg(distinct t) from pokemon k
               join espece e on e.id = k.espece_id
               cross join lateral unnest(e.types) as t
              where k.joueur_id = j.id and k.emplacement = 'equipe'), '[]'::jsonb))
         order by j.id), '[]'::jsonb)
    from present join joueur j on j.id = present.id;
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function nature_du_joueur(jsonb)     from public, anon, authenticated;
revoke all on function avantage_disponible(jsonb)  from public, anon, authenticated;
revoke all on function noter_un_avantage(jsonb)    from public, anon, authenticated;
revoke all on function avantages_du_message(jsonb) from public, anon, authenticated;
revoke all on function natures_du_sujet(jsonb)     from public, anon, authenticated;
grant execute on function nature_du_joueur(jsonb)     to service_role;
grant execute on function avantage_disponible(jsonb)  to service_role;
grant execute on function noter_un_avantage(jsonb)    to service_role;
grant execute on function avantages_du_message(jsonb) to service_role;
grant execute on function natures_du_sujet(jsonb)     to service_role;
