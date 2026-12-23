-- ════════════════════════════════════════════════════════════════════
--  0141 — plusieurs gestes dans un seul message du marché
--
--  « permet de proposer plusieurs pokémons, un à la vente, un en échange
--  etc. pouvoir tout faire en 1 fois. » — 23 décembre 2026.
--
--  Un geste n'est plus un message, c'est UNE PLACE DANS UN MESSAGE : le
--  `rang`, à partir de 1, comme pour les réveils du laboratoire (0116).
--  Tout ce qui était unique par message le devient par (message, rang).
--
--  LES GESTES DÉJÀ LUS SONT LE PREMIER DE LEUR MESSAGE, donc le défaut
--  vaut 1, et une relève d'avant, qui n'envoie pas de rang, marche encore.
-- ════════════════════════════════════════════════════════════════════

alter table marche_annonce     add column if not exists rang smallint not null default 1 check (rang >= 1);
alter table marche_proposition add column if not exists rang smallint not null default 1 check (rang >= 1);
alter table marche_geste       add column if not exists rang smallint not null default 1 check (rang >= 1);

alter table marche_annonce     drop constraint if exists marche_annonce_message_id_key;
create unique index if not exists marche_annonce_par_place on marche_annonce (message_id, rang);
alter table marche_proposition drop constraint if exists marche_proposition_pkey;
alter table marche_proposition add  constraint marche_proposition_pkey primary key (message_id, rang);
alter table marche_geste       drop constraint if exists marche_geste_pkey;
alter table marche_geste       add  constraint marche_geste_pkey primary key (message_id, rang);

--  repart de la 0140
create or replace function marche_annoncer(p jsonb, p_joueur uuid) returns jsonb as $$
declare
  v_pokemon uuid    := (p->>'pokemonId')::uuid;
  v_sorte   text    := p->>'sorte';
  v_prix    integer := (p->>'prix')::integer;
  v_espece  integer := (p->>'voeuEspeceId')::integer;
  v_motif   text;
  v_a       marche_annonce%rowtype;
begin
  if not exists (select 1 from pokemon where id = v_pokemon and joueur_id = p_joueur) then
    return marche_refus('PAS_LE_TIEN');
  end if;
  v_motif := marche_empeche(v_pokemon, false);
  if v_motif is not null then
    return marche_refus(v_motif, jsonb_build_object('carte', marche_carte(v_pokemon)));
  end if;
  if v_sorte = 'vente' and (v_prix is null or v_prix < 1 or v_prix > 9999999) then
    return marche_refus('PRIX');
  end if;
  if v_espece is not null and not exists (select 1 from espece where id = v_espece) then
    v_espece := null;
  end if;
  insert into marche_annonce (
    sujet_id, message_id, rang, joueur_id, pokemon_id, sorte,
    voeu_espece, voeu_niveau, voeu_type, prix, mot, expire_le
  ) values (
    (p->>'sujetId')::integer, (p->>'messageId')::bigint,
    coalesce((p->>'rang')::smallint, 1::smallint), p_joueur, v_pokemon, v_sorte,
    case when v_sorte = 'echange' then v_espece end,
    case when v_sorte = 'echange' and v_espece is not null
         then (p->>'voeuNiveau')::smallint end,
    case when v_sorte = 'echange' and v_espece is null then p->>'voeuType' end,
    case when v_sorte = 'vente' then v_prix end,
    left(coalesce(p->>'mot', ''), 300), now() + marche_duree()
  ) returning * into v_a;
  return jsonb_build_object('etat', 'annoncee', 'annonceId', v_a.id);
end $$ language plpgsql security definer set search_path = public;

--  repart de la 0140
create or replace function marche_proposer(p jsonb, p_joueur uuid) returns jsonb as $$
declare
  v_pokemon uuid := (p->>'pokemonId')::uuid;
  v_motif   text;
  v_a       marche_annonce%rowtype;
begin
  select * into v_a from marche_annonce where id = (p->>'annonceId')::uuid;
  if not found or v_a.etat <> 'ouverte' then return marche_refus('ANNONCE_CLOSE'); end if;
  if v_a.sorte <> 'echange' then return marche_refus('PAS_UN_ECHANGE'); end if;
  if v_a.joueur_id = p_joueur then return marche_refus('C_EST_LA_TIENNE'); end if;
  if not exists (select 1 from pokemon where id = v_pokemon and joueur_id = p_joueur) then
    return marche_refus('PAS_LE_TIEN');
  end if;
  v_motif := marche_empeche(v_pokemon, false);
  if v_motif is not null then
    return marche_refus(v_motif, jsonb_build_object('carte', marche_carte(v_pokemon)));
  end if;
  insert into marche_proposition (message_id, rang, annonce_id, joueur_id, pokemon_id)
  values ((p->>'messageId')::bigint, coalesce((p->>'rang')::smallint, 1::smallint), v_a.id, p_joueur, v_pokemon);
  return jsonb_build_object('etat', 'proposee', 'annonceId', v_a.id);
end $$ language plpgsql security definer set search_path = public;

--  repart de la 0140. `propositionRang` : laquelle, si le message en
--  portait plusieurs.
create or replace function marche_repondre(p jsonb, p_joueur uuid) returns jsonb as $$
declare
  v_p     marche_proposition%rowtype;
  v_a     marche_annonce%rowtype;
  v_mien  pokemon%rowtype;
  v_sien  pokemon%rowtype;
  v_boite smallint;
  v_case  smallint;
begin
  select * into v_p from marche_proposition where message_id = (p->>'propositionId')::bigint
     and rang = coalesce((p->>'propositionRang')::smallint, 1::smallint);
  if not found then return marche_refus('PROPOSITION_INCONNUE'); end if;
  select * into v_a from marche_annonce where id = v_p.annonce_id;
  if v_a.joueur_id <> p_joueur then return marche_refus('PAS_TON_ANNONCE'); end if;
  if v_p.etat <> 'attend' then return marche_refus('DEJA_REPONDU'); end if;
  if v_a.etat <> 'ouverte' then return marche_refus('ANNONCE_CLOSE'); end if;

  if p->>'reponse' = 'refuse' then
    update marche_proposition set etat = 'refusee' where message_id = v_p.message_id and rang = v_p.rang;
    return jsonb_build_object('etat', 'refusee', 'annonceId', v_a.id);
  end if;

  select * into v_mien from pokemon
   where id = v_a.pokemon_id and joueur_id = v_a.joueur_id for update;
  if not found then
    perform marche_fermer(v_a.id, 'retiree');
    return marche_refus('ANNONCE_CLOSE');
  end if;
  select * into v_sien from pokemon
   where id = v_p.pokemon_id and joueur_id = v_p.joueur_id for update;
  --  « LE DERNIER » NE SE REGARDE PLUS ICI : à la fin d'un échange,
  --  chacun a autant de Pokémon qu'au début.
  if not found or coalesce(marche_empeche(v_sien.id, false), 'DERNIER') <> 'DERNIER' then
    update marche_proposition set etat = 'caduque' where message_id = v_p.message_id and rang = v_p.rang;
    return marche_refus('PLUS_PROPOSABLE',
      jsonb_build_object('carte', marche_carte(v_p.pokemon_id)));
  end if;
  if coalesce(marche_empeche(v_mien.id, true), 'DERNIER') <> 'DERNIER' then
    return marche_refus('INDISPONIBLE', jsonb_build_object('carte', marche_carte(v_mien.id)));
  end if;

  --  CHACUN PREND LA CASE DE L'AUTRE. Les places passent par `null` :
  --  les index uniques refuseraient deux Pokémon au même endroit, même
  --  un instant.
  update pokemon set position = null where id in (v_mien.id, v_sien.id);
  update pokemon set joueur_id = v_p.joueur_id, emplacement = v_sien.emplacement,
                     boite_no = v_sien.boite_no, position = v_sien.position
   where id = v_mien.id;
  update pokemon set joueur_id = v_a.joueur_id, emplacement = v_mien.emplacement,
                     boite_no = v_mien.boite_no, position = v_mien.position
   where id = v_sien.id;
  --  UN VIEUX POKÉMON SANS CASE (avant la 0138) n'en a pas à donner.
  if v_sien.position is null then
    select l.boite_no, l.case_no into v_boite, v_case
      from case_libre_pour(v_p.joueur_id, v_sien.boite_no, v_mien.id) l;
    update pokemon set boite_no = coalesce(v_boite, boite_no), position = v_case
     where id = v_mien.id;
  end if;
  if v_mien.position is null then
    select l.boite_no, l.case_no into v_boite, v_case
      from case_libre_pour(v_a.joueur_id, v_mien.boite_no, v_sien.id) l;
    update pokemon set boite_no = coalesce(v_boite, boite_no), position = v_case
     where id = v_sien.id;
  end if;
  perform marche_arrivee(v_mien.id, v_p.joueur_id);
  perform marche_arrivee(v_sien.id, v_a.joueur_id);

  update marche_proposition set etat = 'acceptee' where message_id = v_p.message_id and rang = v_p.rang;
  perform marche_fermer(v_a.id, 'conclue');

  return jsonb_build_object(
    'etat', 'echange', 'annonceId', v_a.id,
    'de', (select pseudo from joueur where id = v_a.joueur_id),
    'a',  (select pseudo from joueur where id = v_p.joueur_id),
    'carte', marche_carte(v_mien.id),
    'ou',  (select jsonb_build_object('equipe', emplacement = 'equipe', 'boite', boite_no)
              from pokemon where id = v_mien.id),
    'carteRecue', marche_carte(v_sien.id),
    'ouRecue', (select jsonb_build_object('equipe', emplacement = 'equipe', 'boite', boite_no)
              from pokemon where id = v_sien.id));
end $$ language plpgsql security definer set search_path = public;

--  repart de la 0140
create or replace function marche_traiter(p jsonb) returns jsonb as $$
declare
  v_message bigint := (p->>'messageId')::bigint;
  v_rang    smallint := coalesce((p->>'rang')::smallint, 1::smallint);
  v_joueur  uuid;
  v_verdict jsonb;
  v_a       uuid;
begin
  if v_message is null or p->>'sujetId' is null then
    raise exception 'marche_traiter : paramètres manquants dans %', p::text;
  end if;
  --  UN SEUL GESTE À LA FOIS SUR LE MARCHÉ : c'est ce qui fait que « le
  --  premier qui demande » veut dire quelque chose.
  perform pg_advisory_xact_lock(hashtext('marche_traiter'));

  select verdict into v_verdict from marche_geste
   where message_id = v_message and rang = v_rang;
  if found then return v_verdict || jsonb_build_object('deja', true); end if;

  select id into v_joueur from joueur where forum_user_id = (p->>'forumUserId')::integer;
  if v_joueur is null then
    raise exception 'COMPTE_NON_LIE %', coalesce(p->>'forumUserId', 'null');
  end if;

  --  LES ANNONCES DE PLUS DE TRENTE JOURS. Elles ne s'affichent déjà
  --  plus ; ici on libère leur Pokémon pour une autre annonce.
  for v_a in select id from marche_annonce where etat = 'ouverte' and expire_le <= now() loop
    perform marche_fermer(v_a, 'perimee');
  end loop;

  v_verdict := case p->>'quoi'
    when 'annonce' then marche_annoncer(p, v_joueur)
    when 'propose' then marche_proposer(p, v_joueur)
    when 'prend'   then marche_prendre(p, v_joueur)
    when 'repond'  then marche_repondre(p, v_joueur)
    when 'retire'  then marche_retirer(p, v_joueur)
  end;
  if v_verdict is null then
    raise exception 'marche_traiter : geste inconnu dans %', p::text;
  end if;

  insert into marche_geste (message_id, rang, sujet_id, verdict)
  values (v_message, v_rang, (p->>'sujetId')::integer, v_verdict);
  return v_verdict || jsonb_build_object('deja', false);
end $$ language plpgsql security definer set search_path = public;

--  repart de la 0140
create or replace function marche_du_sujet(p jsonb) returns jsonb as $$
declare
  v_sujet    integer := (p->>'sujetId')::integer;
  v_messages bigint[];
begin
  --  LES MESSAGES DE LA PAGE, cent au plus, et rien que des nombres.
  v_messages := coalesce((
    select (array_agg(x::bigint))[1:100]
      from jsonb_array_elements_text(
        case jsonb_typeof(p->'messages') when 'array' then p->'messages' else '[]'::jsonb end) t(x)
     where x ~ '^[0-9]{1,15}$'), '{}');

  return jsonb_build_object(
    'annonces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'messageId', a.message_id, 'sorte', a.sorte,
        'pseudo', j.pseudo, 'forumUserId', j.forum_user_id,
        'carte', marche_carte(a.pokemon_id),
        'voeuEspeceId', a.voeu_espece,
        'voeuEspece', (select nom_fr from espece where id = a.voeu_espece),
        'voeuNiveau', a.voeu_niveau, 'voeuType', a.voeu_type,
        'prix', a.prix, 'mot', a.mot,
        'jusquAu', to_char(a.expire_le at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'propositions', (select count(*) from marche_proposition q
                          where q.annonce_id = a.id and q.etat = 'attend')
      ) order by a.message_id desc, a.rang)
      from marche_annonce a join joueur j on j.id = a.joueur_id
     where a.sujet_id = v_sujet and a.etat = 'ouverte' and a.expire_le > now()
       --  PARTI AUTREMENT (le staff l'a déplacé) : plus rien à céder.
       and exists (select 1 from pokemon k
                    where k.id = a.pokemon_id and k.joueur_id = a.joueur_id)
    ), '[]'::jsonb),
    --  OÙ EN EST CHAQUE MESSAGE DE LA PAGE, pour que sa carte le dise.
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'messageId', g.message_id, 'rang', g.rang,
        'etat', coalesce(
          (select case when a.etat = 'ouverte' and a.expire_le <= now() then 'perimee'
                       else a.etat end
             from marche_annonce a where a.message_id = g.message_id and a.rang = g.rang),
          (select case when q.etat = 'attend' and (a.etat <> 'ouverte' or a.expire_le <= now())
                       then 'caduque' else q.etat end
             from marche_proposition q join marche_annonce a on a.id = q.annonce_id
            where q.message_id = g.message_id and q.rang = g.rang),
          g.verdict->>'etat'),
        --  À QUI DE RÉPONDRE, sur une proposition.
        'reponseDe', (select j.forum_user_id
             from marche_proposition q
             join marche_annonce a on a.id = q.annonce_id
             join joueur j on j.id = a.joueur_id
            where q.message_id = g.message_id and q.rang = g.rang)))
      from marche_geste g where g.message_id = any (v_messages)
    ), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public;
