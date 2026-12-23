-- ════════════════════════════════════════════════════════════════════
--  0150 · les demandes de RP (t311)
--
--  « Y'a des personnes qui viennent chercher un rp, ce serait bien
--  qu'ils sélectionnent le type de rp, que ça affiche leur demande dans
--  le sujet principal. » — 23 décembre 2026.
--
--  Choix de Callista, le même jour :
--  · « J'ai trouvé » et « Retirer ». Une demande trouvée reste un jour,
--    pâlie, puis part ;
--  · une demande part toute seule au bout de 30 jours ;
--  · un RP libre part dès que quelqu'un y a répondu, ou quand son sujet
--    est clôturé ;
--  · une idée de contexte peut être longue.
--
--  La relève dépose (`rp_demande_deposer`), la page lit
--  (`rp_demandes_du_sujet`, publique), l'auteur retire
--  (`rp_demande_geste`, avec sa session).
-- ════════════════════════════════════════════════════════════════════

create table if not exists rp_demande (
  message_id    bigint primary key check (message_id > 0),
  sujet_id      integer not null check (sujet_id > 0),
  forum_user_id integer not null check (forum_user_id > 0),
  pseudo        text not null default '' check (length(pseudo) <= 60),
  quoi          text not null check (quoi in ('partenaire', 'libre')),
  type          text not null check (type in ('capture', 'combat', 'normal')),
  contexte      boolean not null default false,
  idee          text not null default '' check (length(idee) <= 3000),
  rp_sujet_id   integer check (rp_sujet_id is null or rp_sujet_id > 0),
  rp_titre      text not null default '' check (length(rp_titre) <= 160),
  rp_lieu       text not null default '' check (length(rp_lieu) <= 160),
  avatar        text check (avatar is null or (length(avatar) <= 500
                  and (avatar ~ '^https://[^[:space:]"''<>]+$'
                       or avatar ~ '^/[^/[:space:]"''<>][^[:space:]"''<>]*$'))),
  depose_le     timestamptz not null default now(),
  trouve_le     timestamptz,
  retire_le     timestamptz,
  rejoint_le    timestamptz,
  constraint rp_demande_libre_a_son_sujet
    check ((quoi = 'libre') = (rp_sujet_id is not null))
);

create index if not exists rp_demande_du_sujet on rp_demande (sujet_id, depose_le desc);

comment on table rp_demande is
  'Une demande de RP postée sur t311 : un partenaire cherché, ou un RP '
  'libre à rejoindre. Lue par la relève, montrée dans le premier message (0150).';

alter table rp_demande enable row level security;
revoke all on rp_demande from anon, authenticated;

-- ── la relève dépose ────────────────────────────────────────────────

create or replace function rp_demande_deposer(p jsonb) returns jsonb as $$
declare
  v_quoi  text := p->>'quoi';
  v_n     integer;
begin
  insert into rp_demande (message_id, sujet_id, forum_user_id, pseudo, quoi, type,
                          contexte, idee, rp_sujet_id, rp_titre, rp_lieu, avatar)
  values ((p->>'messageId')::bigint,
          (p->>'sujetId')::integer,
          (p->>'forumUserId')::integer,
          left(coalesce(p->>'pseudo', ''), 60),
          v_quoi,
          p->>'type',
          v_quoi = 'partenaire' and coalesce((p->>'contexte')::boolean, false),
          case when v_quoi = 'partenaire' and coalesce((p->>'contexte')::boolean, false)
               then left(coalesce(p->>'idee', ''), 3000) else '' end,
          case when v_quoi = 'libre' then (p->>'rpSujetId')::integer end,
          case when v_quoi = 'libre' then left(coalesce(p->>'titre', ''), 160) else '' end,
          case when v_quoi = 'libre' then left(coalesce(p->>'lieu', ''), 160) else '' end,
          nullif(p->>'avatar', ''))
  --  RELIRE UN MESSAGE NE LE REDÉPOSE PAS.
  on conflict (message_id) do nothing;
  get diagnostics v_n = row_count;
  return jsonb_build_object('nouvelle', v_n = 1);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function rp_demande_deposer(jsonb) from public, anon, authenticated;
grant execute on function rp_demande_deposer(jsonb) to service_role;

-- ── ce que le tableau montre ────────────────────────────────────────

create or replace function rp_demande_visible(d rp_demande) returns boolean as $$
  select d.retire_le is null and case d.quoi
    when 'partenaire' then
      d.depose_le > now() - interval '30 days'
      --  « J'AI TROUVÉ » RESTE UN JOUR, pâli, puis part.
      and (d.trouve_le is null or d.trouve_le > now() - interval '1 day')
    else
      d.rejoint_le is null
      and not exists (select 1 from cloture c where c.sujet_id = d.rp_sujet_id)
  end;
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function rp_demande_visible(rp_demande) from public, anon, authenticated;

create or replace function rp_demandes_du_sujet(p jsonb) returns jsonb as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'messageId', d.message_id,
           'quoi', d.quoi,
           'type', d.type,
           'contexte', d.contexte,
           'idee', d.idee,
           'pseudo', d.pseudo,
           'forumUserId', d.forum_user_id,
           'avatar', d.avatar,
           'deposeLe', to_char(d.depose_le at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
           'trouve', d.trouve_le is not null,
           'rpSujetId', d.rp_sujet_id,
           'rpTitre', d.rp_titre,
           'rpLieu', d.rp_lieu
         ) order by d.depose_le desc, d.message_id desc), '[]'::jsonb)
    from rp_demande d
   where d.sujet_id = (p->>'sujetId')::integer
     and rp_demande_visible(d);
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function rp_demandes_du_sujet(jsonb) from public;
--  PUBLIQUE, COMME LE SUJET : un visiteur lit t311.
grant execute on function rp_demandes_du_sujet(jsonb) to anon, authenticated, service_role;

-- ── l'auteur retire ─────────────────────────────────────────────────

create or replace function rp_demande_geste(p jsonb) returns jsonb as $$
declare
  v_d     rp_demande%rowtype;
  v_geste text := p->>'geste';
begin
  select * into v_d from rp_demande where message_id = (p->>'messageId')::bigint;
  if not found then
    raise exception 'DEMANDE_INCONNUE';
  end if;
  --  LA SIENNE, OU LE STAFF. Le compte vient de la session, jamais de
  --  la demande.
  if not exists (select 1 from joueur j
                  where j.id in (select mes_joueurs())
                    and j.forum_user_id = v_d.forum_user_id)
     and not est_staff() then
    raise exception 'PAS_LA_TIENNE';
  end if;
  if v_geste = 'trouve' and v_d.quoi = 'partenaire' then
    update rp_demande set trouve_le = coalesce(trouve_le, now())
     where message_id = v_d.message_id;
  elsif v_geste = 'retire' then
    update rp_demande set retire_le = coalesce(retire_le, now())
     where message_id = v_d.message_id;
  else
    raise exception 'GESTE_INCONNU';
  end if;
  return jsonb_build_object('ok', true);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function rp_demande_geste(jsonb) from public, anon;
grant execute on function rp_demande_geste(jsonb) to authenticated, service_role;

-- ── un RP libre rejoint ─────────────────────────────────────────────

--  LES RP LIBRES ENCORE AU TABLEAU, pour que la relève aille voir si
--  quelqu'un y a répondu.
create or replace function rp_demandes_libres_ouvertes(p jsonb) returns jsonb as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'messageId', d.message_id,
           'rpSujetId', d.rp_sujet_id,
           'forumUserId', d.forum_user_id
         ) order by d.depose_le), '[]'::jsonb)
    from rp_demande d
   where d.quoi = 'libre' and rp_demande_visible(d);
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function rp_demandes_libres_ouvertes(jsonb) from public, anon, authenticated;
grant execute on function rp_demandes_libres_ouvertes(jsonb) to service_role;

create or replace function rp_demande_rejointe(p jsonb) returns jsonb as $$
begin
  update rp_demande set rejoint_le = coalesce(rejoint_le, now())
   where message_id = (p->>'messageId')::bigint and quoi = 'libre';
  return jsonb_build_object('ok', found);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function rp_demande_rejointe(jsonb) from public, anon, authenticated;
grant execute on function rp_demande_rejointe(jsonb) to service_role;
