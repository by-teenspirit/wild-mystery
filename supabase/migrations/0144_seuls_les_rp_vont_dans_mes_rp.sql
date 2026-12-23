-- ════════════════════════════════════════════════════════════════════
--  0144 · seuls les RP vont dans « Mes RP »
--
--  « on recense seulement les rps (automatiquement ceux auxquels j'ai
--  répondu et ceux que j'ai ouvert), en revanche, les sujets comme la
--  pension ou ceux du marché de rhode, on va pas les mettre » ; « les
--  pré-liens et trainer card non plus du coup / le plus c'est vraiment
--  d'avoir ce qu'il y a dans les zones sauvages, explorer le monde et
--  les villes » — 23 décembre 2026.
--
--  La 0142 écartait les pensions et le Marché de Rhode. C'était prendre
--  le problème à l'envers : on inscrit ici ce qui EST un RP. Un sujet
--  est maintenant un RP s'il est dans un forum de `forum_de_rp` — les
--  Zones sauvages, les Villes de Rhode et « Faire le tour du monde »,
--  relevés sur l'index du forum le 23 décembre — et s'il n'est pas une
--  pension : celle d'Aulne (t1028) est rangée dans Samaragd, une ville.
--  « Le Marché de Rhode » (f3), sous la Station Service, n'est pas dans
--  la liste : le marché et la boutique n'y entrent pas.
--
--  UN FORUM INCONNU (0) GARDE SON SUJET : la recherche n'a pas su le
--  lire, et un RP ne disparaît pas pour une page mal lue. C'est aussi
--  le cas d'une carte « prévu » posée à la main.
--
--  UN FORUM DE RP AJOUTÉ SUR LE FORUM DOIT ÊTRE AJOUTÉ ICI, d'une ligne :
--    insert into forum_de_rp (forum_id, nom, categorie)
--    values (<numéro>, '<nom>', '<catégorie>');
-- ════════════════════════════════════════════════════════════════════

--  La liste de la 0142 n'a plus de raison d'être : ce qui n'est pas
--  dans `forum_de_rp` n'est pas un RP.
drop function if exists est_un_sujet_de_service(integer, integer);
drop table if exists forum_hors_rp;

create table if not exists forum_de_rp (
  forum_id  integer primary key,
  nom       text not null,
  categorie text not null
);

comment on table forum_de_rp is
  'Les forums dont les sujets sont des RP, et donc rangés dans « Mes RP » '
  'par la relève. Un forum qui n''y est pas n''y range rien (0144).';

alter table forum_de_rp enable row level security;
revoke all on forum_de_rp from anon, authenticated;

insert into forum_de_rp (forum_id, nom, categorie) values
  (96, 'Zones Palier 1', 'Zones sauvages'),
  (9, 'Forêt Marécageuse', 'Zones sauvages'),
  (34, 'Montagnes Embrumées', 'Zones sauvages'),
  (38, 'Lande Broussailleuse', 'Zones sauvages'),
  (100, 'Fleuve Paisible', 'Zones sauvages'),
  (32, 'Plage Grain de Sel', 'Zones sauvages'),
  (36, 'Steppes Arides', 'Zones sauvages'),
  (97, 'Zones Palier 2', 'Zones sauvages'),
  (31, 'Manoir Barjok', 'Zones sauvages'),
  (35, 'Usine Désaffectée', 'Zones sauvages'),
  (39, 'Volcan Nuageux', 'Zones sauvages'),
  (33, 'Libra Échoué', 'Zones sauvages'),
  (37, 'Canyon Lekro', 'Zones sauvages'),
  (101, 'Oasis Perdue', 'Zones sauvages'),
  (98, 'Zones Palier 3', 'Zones sauvages'),
  (102, 'Planque Snatch', 'Zones sauvages'),
  (103, 'Monts Enneigés', 'Zones sauvages'),
  (46, 'Relique Sacrée', 'Zones sauvages'),
  (104, 'Océan Mystérieux', 'Zones sauvages'),
  (105, 'Volcan Sombre', 'Zones sauvages'),
  (65, 'Mont Bataille', 'Zones sauvages'),
  (12, 'Pyrite', 'Les Villes de Rhode'),
  (29, 'Arène Roche', 'Les Villes de Rhode'),
  (69, 'Garage Mécanique', 'Les Villes de Rhode'),
  (16, 'Tour Titanite', 'Les Villes de Rhode'),
  (21, 'Arène Vol', 'Les Villes de Rhode'),
  (22, 'Colosseum de Titanite', 'Les Villes de Rhode'),
  (5, 'Phenacit', 'Les Villes de Rhode'),
  (30, 'Colosseum de Phenacit', 'Les Villes de Rhode'),
  (42, 'Complexe de protection des pokémons', 'Les Villes de Rhode'),
  (15, 'Suerebe', 'Les Villes de Rhode'),
  (27, 'Arène Acier', 'Les Villes de Rhode'),
  (28, 'Colosseum de Targare', 'Les Villes de Rhode'),
  (13, 'Port-Amarée', 'Les Villes de Rhode'),
  (23, 'Arène Eau', 'Les Villes de Rhode'),
  (24, 'Colosseum de Rhode', 'Les Villes de Rhode'),
  (68, 'Aquarium de Rhode', 'Les Villes de Rhode'),
  (17, 'Île Ténèbra', 'Les Villes de Rhode'),
  (20, 'Arène Ténèbres', 'Les Villes de Rhode'),
  (66, 'Laboratoire secret', 'Les Villes de Rhode'),
  (14, 'Samaragd', 'Les Villes de Rhode'),
  (25, 'Laboratoire', 'Les Villes de Rhode'),
  (26, 'Arène Plante', 'Les Villes de Rhode'),
  (18, 'Station Service', 'Les Villes de Rhode'),
  (19, 'Arène Feu', 'Les Villes de Rhode'),
  (71, 'Le reste du monde', 'Faire le tour du monde'),
  (72, 'Voyage dans le temps', 'Faire le tour du monde')
    on conflict (forum_id) do nothing;

create or replace function est_un_rp(p_sujet integer, p_forum integer)
returns boolean as $$
  select (p_forum = 0 or exists (select 1 from forum_de_rp where forum_id = p_forum))
     and not exists (select 1 from pension_gerance where sujet_id = p_sujet);
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function est_un_rp(integer, integer) from public, anon, authenticated;

--  repart de la 0142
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

  --  CE QUI N'EST PAS UN RP EST ÉCARTÉ AVANT TOUT : ni écrit, ni compté
  --  vu, ni ses participants notés.
  select coalesce(jsonb_agg(s), '[]'::jsonb)
    into v_sujets
    from jsonb_array_elements(coalesce(p -> 'sujets', '[]'::jsonb)) as s
   where est_un_rp((s ->> 'sujetId')::integer,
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

--  CE QUI ÉTAIT DÉJÀ RANGÉ ET N'EST PAS UN RP S'EN VA, quel que soit
--  l'état qu'on lui a donné : une pension n'est pas devenue un RP parce
--  qu'on l'a mise « en pause ».
delete from rp where not est_un_rp(sujet_id, forum_id);
