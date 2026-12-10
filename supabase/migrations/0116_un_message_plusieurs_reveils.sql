-- ════════════════════════════════════════════════════════════════════
--  0116 · Un message, plusieurs réveils
--
--  « Fossile : comment on en ramène plusieurs à la vie en même
--  temps ? » — 8 décembre. La réponse a été un panier, qui porte
--  jusqu'à quinze demandes dans un seul message.
--
--  ET LA TABLE N'EN ACCEPTAIT QU'UNE. `analyse_fossile.message_id` est
--  `unique` depuis la 0001 : la deuxième demande d'un message se voyait
--  rendre l'analyse de la première, avec `deja: true`. Quatorze
--  demandes sur quinze disparaissaient en silence.
--
--  ── LA CLÉ DEVIENT (message_id, rang) ───────────────────────────────
--
--  `rang` est la place de la demande dans le marqueur, à partir de 1 :
--
--      [[WM-FOSSILE:ambre:morceaux|oiseau:entier;dragon:morceaux]]
--                   ╰─ rang 1 ──╯ ╰────────── rang 2 ──────────╯
--
--  CE N'EST PAS DÉCORATIF, c'est ce qui garde l'idempotence. La relève
--  relit un message dès qu'une annonce rate ; sans rang, elle ne
--  saurait pas si la demande qu'elle voit est déjà en file. Et un rang
--  marche là où l'objet ne marcherait pas : demander deux fois le même
--  fossile dans un message est permis — on peut avoir deux ambres.
--
--  ── LE CODE EST CELUI DU MESSAGE, PAS DE LA DEMANDE ─────────────────
--
--  Callista a tranché le 9 décembre : « un message qui les annonce tous
--  ensemble ». Le laboratoire poste donc UNE réponse par demande du
--  joueur, pas une par pokémon.
--
--  Ce qui rend ça possible sans rien inventer, c'est que l'adaptateur
--  de publication est DÉJÀ idempotent sur le code : il retrouve son
--  marqueur dans le sujet et rend l'identifiant du message déjà posté
--  au lieu d'en publier un second. Les analyses d'un même message
--  partagent donc un seul code, et le laboratoire assemble un seul
--  corps à partir de tous leurs verdicts.
--
--  ── CE QUI NE CHANGE PAS ────────────────────────────────────────────
--
--  `rendre_fossile` tranche toujours une analyse à la fois, consomme
--  toujours le fossile au verdict et pas à la demande, et son verdict
--  reste gardé dans la ligne. La 0107 garde ses paires. Rien de la
--  moitié arrière ne bouge : elle était construite et éprouvée, il lui
--  manquait seulement de quoi recevoir plus d'une demande.
-- ════════════════════════════════════════════════════════════════════

alter table analyse_fossile
  add column if not exists rang integer not null default 1
    check (rang >= 1);

comment on column analyse_fossile.rang is
  'La place de la demande dans le marqueur du panier, à partir de 1 '
  '(0116). Avec message_id, c''est la clé qui rend la relève '
  'idempotente — y compris quand le même fossile est demandé deux fois '
  'dans le même message.';

--  L'ANCIENNE UNICITÉ TOMBE, et la nouvelle la remplace dans le même
--  passage : entre les deux, rien n'écrit.
alter table analyse_fossile drop constraint if exists analyse_fossile_message_id_key;

create unique index if not exists analyse_fossile_message_rang
  on analyse_fossile (message_id, rang);

-- ── demander, avec son rang ─────────────────────────────────────────
--
--  Le reste de la fonction est celui de la 0107, à trois lignes près :
--  le rang entre, le « déjà demandée ? » le regarde, et l'insertion
--  l'écrit. On la réécrit en entier parce qu'un `create or replace`
--  partiel n'existe pas, et la 0107 reste lisible dans son fichier.
create or replace function demander_une_analyse(p jsonb) returns jsonb as $$
declare
  v_objet   integer := (p->>'objetId')::integer;
  v_objet2  integer := nullif(p->>'objetId2', '')::integer;
  v_message bigint  := (p->>'messageId')::bigint;
  v_sujet   integer := nullif(p->>'sujetId', '')::integer;
  v_code    text    := p->>'code';
  --  UN PAR DÉFAUT : les demandes d'avant le panier n'avaient pas de
  --  rang, et un appel qui n'en passe pas se comporte comme avant.
  v_rang    integer := coalesce(nullif(p->>'rang', '')::integer, 1);
  v_joueur  uuid;
  v_nom     text;
  v_nom2    text;
  v_famille text;
  v_reste   integer;
  v_haut    integer;
  v_bas     integer;
  v_deja    record;
  v_id      uuid;
begin
  if v_objet is null then
    raise exception 'demander_une_analyse : objetId manquant dans %', p::text;
  end if;
  if v_message is null then
    raise exception 'demander_une_analyse : messageId manquant dans %', p::text;
  end if;
  if v_code is null or v_code = '' then
    raise exception 'demander_une_analyse : code manquant pour le message %', v_message;
  end if;
  if v_rang < 1 then
    raise exception 'demander_une_analyse : rang % impossible pour le message %',
      v_rang, v_message;
  end if;

  --  ── DÉJÀ DEMANDÉE ? ──────────────────────────────────────────────
  --  Le même message relu au passage suivant ne crée pas une seconde
  --  analyse : il rend celle qui existe. AVEC LE RANG, parce qu'un
  --  message en porte maintenant plusieurs.
  select * into v_deja from analyse_fossile
   where message_id = v_message and rang = v_rang;
  if found then
    return jsonb_build_object(
      'etat', 'acceptee', 'analyseId', v_deja.id,
      'objetId', v_deja.objet_id,
      'objetId2', v_deja.objet_id_2,
      'rang', v_deja.rang,
      'fossile', (select nom from objet where id = v_deja.objet_id),
      'deja', true);
  end if;

  select id into v_joueur from joueur
   where forum_user_id = (p->>'forumUserId')::int;
  if v_joueur is null then
    raise exception 'COMPTE_NON_LIE %', coalesce(p->>'forumUserId', 'null');
  end if;

  select nom, famille into v_nom, v_famille from objet where id = v_objet;
  if v_nom is null then
    return jsonb_build_object(
      'etat', 'refusee', 'motif', 'OBJET_INCONNU',
      'detail', 'Cet objet n''existe pas au catalogue.');
  end if;
  if v_famille <> 'fossile' then
    return jsonb_build_object(
      'etat', 'refusee', 'motif', 'PAS_UN_FOSSILE',
      'detail', format('%s n''est pas un fossile.', v_nom));
  end if;

  --  ── LA SECONDE MOITIÉ, SI ELLE EST LÀ ────────────────────────────
  if v_objet2 is not null then
    select nom, famille into v_nom2, v_famille from objet where id = v_objet2;
    if v_nom2 is null then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'OBJET_INCONNU',
        'detail', 'Le second objet n''existe pas au catalogue.');
    end if;
    if v_famille <> 'fossile' then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'PAS_UN_FOSSILE',
        'detail', format('%s n''est pas un fossile.', v_nom2));
    end if;
    --  ON RANGE AVANT DE CHERCHER : la table ne connaît qu'un sens.
    select fp.haut_id, fp.bas_id into v_haut, v_bas from fossile_paire fp
     where (fp.haut_id = v_objet  and fp.bas_id = v_objet2)
        or (fp.haut_id = v_objet2 and fp.bas_id = v_objet);
    if not found then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'PAIRE_INCONNUE',
        'detail', format(
          '%s et %s ne se combinent pas.', v_nom, v_nom2));
    end if;
  else
    --  UNE MOITIÉ TOUTE SEULE NE SE RÉVEILLE PAS, et on le dit ici
    --  plutôt qu'à la relève : le joueur a la réponse tout de suite.
    if exists (
      select 1 from fossile_paire fp
       where fp.haut_id = v_objet or fp.bas_id = v_objet
    ) then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'MOITIE_SEULE',
        'detail', format(
          '%s ne réveille rien tout seul : il lui faut l''autre moitié.',
          v_nom));
    end if;
  end if;

  --  ON NE CONSOMME RIEN ICI. Le fossile est retiré du sac par
  --  `rendre_fossile`, et c'est le seul endroit qui le fait. On
  --  vérifie seulement qu'il est là, pour refuser tout de suite.
  --
  --  ET ON NE COMPTE PAS LES AUTRES DEMANDES DU MÊME MESSAGE. Un
  --  panier de trois ambres avec deux ambres au sac passe ici trois
  --  fois : les deux premières seront rendues, la troisième refusée
  --  faute de fossile au moment du verdict. C'est `rendre_fossile` qui
  --  tranche, parce que c'est lui qui consomme — avancer ce compte ici
  --  ferait une deuxième vérité sur ce que le sac contient.
  select quantite into v_reste from sac
   where joueur_id = v_joueur and objet_id = v_objet;
  if coalesce(v_reste, 0) < 1 then
    return jsonb_build_object(
      'etat', 'refusee', 'motif', 'FOSSILE_ABSENT',
      'detail', format('%s n''est pas dans ton sac.', v_nom));
  end if;
  if v_objet2 is not null then
    select quantite into v_reste from sac
     where joueur_id = v_joueur and objet_id = v_objet2;
    if coalesce(v_reste, 0) < 1 then
      return jsonb_build_object(
        'etat', 'refusee', 'motif', 'FOSSILE_ABSENT',
        'detail', format('%s n''est pas dans ton sac.', v_nom2));
    end if;
  end if;

  --  RANGÉS DANS LE SENS DE LA TABLE, pour que tout ce qui lit
  --  l'analyse ensuite n'ait plus à se poser la question.
  insert into analyse_fossile
    (joueur_id, objet_id, objet_id_2, message_id, sujet_id, code, rang)
  values (
    v_joueur,
    coalesce(v_haut, v_objet),
    v_bas,
    v_message, v_sujet, v_code, v_rang)
  returning id into v_id;

  return jsonb_build_object(
    'etat', 'acceptee', 'analyseId', v_id,
    'objetId', coalesce(v_haut, v_objet),
    'objetId2', v_bas,
    'rang', v_rang,
    'fossile', case when v_bas is null then v_nom
                    else (select o.nom from objet o where o.id = v_haut)
                         || ' + '
                         || (select o.nom from objet o where o.id = v_bas)
               end,
    'deja', false);
end $$ language plpgsql security definer;

revoke all on function demander_une_analyse(jsonb) from public, anon, authenticated;
grant execute on function demander_une_analyse(jsonb) to service_role;

-- ── jusqu'où la relève a lu un SUJET ────────────────────────────────
--
--  `releve` suit les FORUMS : une ligne par forum, et son
--  `dernier_message`. Le comptoir des fossiles, lui, ne suit qu'un
--  sujet — t99 — et le pension suivra le sien.
--
--  POURQUOI PAS UNE LIGNE DE `releve` AVEC 99 COMME forum_id : parce
--  que 99 est aussi un numéro de forum possible. Deux sens pour une
--  même clé, c'est la faute que `0010` vient de nous coûter.
create table if not exists releve_sujet (
  sujet_id        integer primary key,
  dernier_message bigint not null default 0,
  passe_le        timestamptz not null default now()
);

comment on table releve_sujet is
  'Jusqu''où la relève a lu un SUJET, par opposition à « releve » qui '
  'suit les forums (0116). Pour les comptoirs qui vivent dans un seul '
  'sujet : les fossiles, et la pension ensuite.';

alter table releve_sujet enable row level security;
revoke all on table releve_sujet from anon, authenticated;
grant select, insert, update on table releve_sujet to service_role;

-- ── la file se compte en DEMANDES, plus en analyses ─────────────────
--
--  `analyses_a_annoncer` rendait les vingt plus anciennes LIGNES. Avec
--  plusieurs analyses par message, cette limite coupe au milieu d'une
--  demande : le laboratoire annoncerait trois pokémons sur cinq, et les
--  deux autres au passage suivant, dans un second message. C'est
--  exactement ce qu'on vient de décider de ne pas faire.
--
--  ELLE SE COMPTE DONC EN MESSAGES. On prend les `combien` demandes les
--  plus anciennes qui attendent, puis TOUTES leurs analyses. Un passage
--  rend alors des groupes entiers, et le cas d'usage n'a plus à se
--  demander si le dernier est complet.
--
--  `rang` entre dans la réponse : c'est l'ordre du panier, donc l'ordre
--  des blocs du message. Le joueur relit sa demande à côté de la
--  réponse ; deux listes dans deux ordres l'obligeraient à les apparier
--  à la main.
--
--  Le reste — l'espèce par `fossile_espece` ou `fossile_paire`, le nom
--  composé d'une paire — est celui de la 0107, inchangé.
create or replace function analyses_a_annoncer(p jsonb) returns jsonb as $$
  with demandes as (
    select a.message_id, min(a.cree_le) as depuis
      from analyse_fossile a
     where a.annonce_le is null
       and a.sujet_id is not null
     group by a.message_id
     order by min(a.cree_le)
     limit coalesce((p->>'combien')::int, 20)
  )
  select coalesce(
           jsonb_agg(x order by (x->>'creeLe'), (x->>'rang')::int),
           '[]'::jsonb)
  from (
    select jsonb_build_object(
             'analyseId', a.id,
             'sujetId', a.sujet_id,
             'messageId', a.message_id,
             'rang', a.rang,
             'pseudo', j.pseudo,
             'fossile', case when a.objet_id_2 is null then o.nom
                             else o.nom || ' + ' || o2.nom end,
             'especeId', case
               when a.objet_id_2 is null then (
                 select fe.espece_id from fossile_espece fe
                  where fe.objet_id = a.objet_id
                  order by fe.espece_id limit 1
               )
               else (
                 select fp.espece_id from fossile_paire fp
                  where fp.haut_id = a.objet_id and fp.bas_id = a.objet_id_2
               )
             end,
             'code', a.code,
             'essais', a.annonce_essais,
             --  LA DATE DU GROUPE, pas celle de la ligne : les analyses
             --  d'un même message sont créées au même passage, mais à
             --  quelques millisecondes d'écart. Trier sur la ligne
             --  pourrait entrelacer deux demandes faites dans la même
             --  seconde, et le cas d'usage les regrouperait quand même —
             --  autant que l'ordre soit déjà juste ici.
             'creeLe', to_char(d.depuis, 'YYYY-MM-DD"T"HH24:MI:SSOF')
           ) as x
      from analyse_fossile a
      join demandes d on d.message_id = a.message_id
      join joueur j on j.id = a.joueur_id
      join objet  o on o.id = a.objet_id
      left join objet o2 on o2.id = a.objet_id_2
     where a.annonce_le is null
       and a.sujet_id is not null
  ) s;
$$ language sql stable security definer;

revoke all on function analyses_a_annoncer(jsonb) from public, anon, authenticated;
grant execute on function analyses_a_annoncer(jsonb) to service_role;
