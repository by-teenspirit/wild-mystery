-- ════════════════════════════════════════════════════════════════════
--  0142 · un sujet de service n'est pas un RP
--
--  « on recense seulement les rps (automatiquement ceux auxquels j'ai
--  répondu et ceux que j'ai ouvert), en revanche, les sujets comme la
--  pension ou ceux du marché de rhode, on va pas les mettre » — 23
--  décembre 2026.
--
--  La relève range tout sujet où le personnage a écrit. Deux sortes
--  n'en sont pas :
--    · une pension, où qu'elle soit : celle d'Aulne (t1028) est dans le
--      forum de Samaragd, une ville. On la reconnaît à `pension_gerance`,
--      qui porte déjà chaque pension ouverte ;
--    · tout sujet d'un forum de service, rangé dans `forum_hors_rp`.
--      « Le Marché de Rhode » (f3) y entre : le marché, la boutique.
-- ════════════════════════════════════════════════════════════════════

create table if not exists forum_hors_rp (
  forum_id integer primary key,
  nom      text not null
);

comment on table forum_hors_rp is
  'Les forums dont les sujets ne sont jamais des RP : la relève ne les '
  'range pas dans « Mes RP ». En ajouter un, c''est une ligne (0142).';

alter table forum_hors_rp enable row level security;
revoke all on forum_hors_rp from anon, authenticated;

insert into forum_hors_rp (forum_id, nom)
values (3, 'Le Marché de Rhode')
    on conflict (forum_id) do nothing;

create or replace function est_un_sujet_de_service(p_sujet integer, p_forum integer)
returns boolean as $$
  select exists (select 1 from forum_hors_rp where forum_id = p_forum)
      or exists (select 1 from pension_gerance where sujet_id = p_sujet);
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function est_un_sujet_de_service(integer, integer) from public, anon, authenticated;

--  repart de la 0059
create or replace function relever_les_rp(p jsonb) returns jsonb as $$
declare
  v_joueur  uuid := (p ->> 'joueurId')::uuid;
  v_sujets  jsonb;
  v_vus     integer[];
  v_ecrits  integer := 0;
  v_effaces integer := 0;
begin
  if v_joueur is null then
    raise exception 'JOUEUR_MANQUANT';
  end if;

  --  LES SUJETS DE SERVICE SONT ÉCARTÉS AVANT TOUT, et donc ni écrits,
  --  ni comptés vus, ni leurs participants notés.
  select coalesce(jsonb_agg(s), '[]'::jsonb)
    into v_sujets
    from jsonb_array_elements(coalesce(p -> 'sujets', '[]'::jsonb)) as s
   where not est_un_sujet_de_service((s ->> 'sujetId')::integer,
                                     coalesce((s ->> 'forumId')::integer, 0));

  select coalesce(array_agg((s ->> 'sujetId')::integer), array[]::integer[])
    into v_vus
    from jsonb_array_elements(v_sujets) as s;

  insert into rp (joueur_id, sujet_id, titre, forum_id, forum_nom, reponses,
                  dernier_le, dernier_auteur, dernier_message, extrait, releve_le)
  select v_joueur,
         (s ->> 'sujetId')::integer,
         coalesce(s ->> 'titre', ''),
         coalesce((s ->> 'forumId')::integer, 0),
         coalesce(s ->> 'forumNom', ''),
         --  À L'INSERTION, UN COMPTE ABSENT VAUT ZÉRO.
         coalesce((s ->> 'reponses')::integer, 0),
         nullif(s ->> 'dernierLe', '')::timestamptz,
         coalesce(s ->> 'dernierAuteur', ''),
         nullif(s ->> 'dernierMessage', '')::integer,
         left(coalesce(s ->> 'extrait', ''), 200),
         now()
    from jsonb_array_elements(v_sujets) as s
  on conflict (joueur_id, sujet_id) do update
    set titre           = excluded.titre,
        forum_id        = excluded.forum_id,
        forum_nom       = excluded.forum_nom,
        --  `reponses` se pose plus bas, seulement quand la page l'a donné.
        dernier_le      = excluded.dernier_le,
        dernier_auteur  = excluded.dernier_auteur,
        dernier_message = excluded.dernier_message,
        extrait         = case when excluded.extrait = '' then rp.extrait
                               else excluded.extrait end,
        releve_le       = excluded.releve_le;
        --  `etat`, `ordre` et `description` sont à la personne.
  get diagnostics v_ecrits = row_count;

  update rp r
     set reponses = (s ->> 'reponses')::integer
    from jsonb_array_elements(v_sujets) as s
   where r.joueur_id = v_joueur
     and r.sujet_id = (s ->> 'sujetId')::integer
     and (s ->> 'reponses') is not null;

  delete from rp
   where joueur_id = v_joueur
     and etat = 'en-cours'
     and not (sujet_id = any (v_vus));
  get diagnostics v_effaces = row_count;

  insert into rp_participant (sujet_id, forum_user_id, pseudo, vu_le)
  select (s ->> 'sujetId')::integer,
         (m ->> 'id')::integer,
         coalesce(m ->> 'pseudo', ''),
         now()
    from jsonb_array_elements(v_sujets) as s,
         jsonb_array_elements(coalesce(s -> 'participants', '[]'::jsonb)) as m
   where (m ->> 'id') ~ '^\d+$'
  on conflict (sujet_id, forum_user_id) do update
    set pseudo = case when excluded.pseudo = '' then rp_participant.pseudo
                      else excluded.pseudo end,
        vu_le  = excluded.vu_le;

  return jsonb_build_object('ecrits', v_ecrits, 'effaces', v_effaces);
end $$ language plpgsql security definer set search_path = public, pg_temp;

--  CE QUI ÉTAIT DÉJÀ RANGÉ S'EN VA, quel que soit l'état qu'on lui a
--  donné : une pension n'est pas devenue un RP parce qu'on l'a mise
--  « en pause ».
delete from rp where est_un_sujet_de_service(sujet_id, forum_id);
