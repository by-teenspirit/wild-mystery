-- ════════════════════════════════════════════════════════════════════
--  0151 · NAÎTRE AVEC SES ATTAQUES, ET POUVOIR APPRENDRE « APPRENABLE »
--
--  « j'ai une attaque apprenable pour Tournegrin mais ça fonctionne
--  pas » — 23 décembre 2026.
--
--  DEUX DÉFAUTS :
--
--    1. l'éclosion et la capture créaient un Pokémon SANS AUCUNE
--       attaque. Le starter, le fossile et l'échange miracle, eux,
--       appelaient déjà `poser_les_capacites` ;
--    2. `capacites_a_venir` disait « apprenable » d'une capacité que
--       `apprendre_une_capacite` refusait, faute de ligne d'attente.
-- ════════════════════════════════════════════════════════════════════

--  ── 1. APPRENDRE CE QUE SON NIVEAU PERMET ───────────────────────────
--  Repart de la 0090.
create or replace function apprendre_une_capacite(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_pokemon  uuid     := (p->>'pokemonId')::uuid;
  v_capacite integer  := (p->>'capaciteId')::integer;
  v_place    smallint := (p->>'position')::smallint;
  v_pok      record;
  v_oubliee  integer;
begin
  if v_pokemon is null or v_capacite is null then
    raise exception 'APPRENTISSAGE_PARAMETRES_MANQUANTS';
  end if;

  select pk.id, pk.espece_id, pk.niveau into v_pok
    from pokemon pk
   where pk.id = v_pokemon and pk.joueur_id in (select mes_joueurs());
  if not found then
    raise exception 'POKEMON_PAS_A_MOI';
  end if;

  --  EN ATTENTE, OU DÉJÀ ATTEINTE PAR SON NIVEAU (0151). Le plan du
  --  carnet dit « apprenable » pour ces dernières : la base doit tenir
  --  la même parole.
  --
  --  UNE CT N'EST PAS DANS CE CAS : elle se paie, et seule sa ligne
  --  d'attente prouve qu'elle l'a été. Sans ce refus, chaque CT
  --  s'apprendrait gratuitement.
  if not exists (
    select 1 from capacite_a_apprendre
     where pokemon_id = v_pokemon and capacite_id = v_capacite
  ) and not exists (
    select 1 from espece_capacite
     where espece_id = v_pok.espece_id and capacite_id = v_capacite
       and niveau <= v_pok.niveau
  ) then
    raise exception 'CAPACITE_PAS_EN_ATTENTE';
  end if;

  --  APTE, ET IL Y A DEUX FAÇONS DE L'ÊTRE DEPUIS 0090.
  --
  --  Par la montée de niveau, au niveau qu'il a : la ligne d'attente ne
  --  suffit pas, un Pokémon peut avoir été échangé.
  --
  --  Ou PAR MACHINE, et là le niveau ne joue pas : une CT n'a jamais
  --  demandé de niveau minimum, dans aucun jeu. Ce qu'elle demande est
  --  que l'espèce sache l'apprendre, et `ct_espece` le dit.
  if not exists (
    select 1 from espece_capacite
     where espece_id = v_pok.espece_id and capacite_id = v_capacite
       and niveau <= v_pok.niveau
  ) and not exists (
    select 1 from ct_espece e
      join ct on ct.numero = e.numero
     where e.espece_id = v_pok.espece_id and ct.capacite_id = v_capacite
  ) then
    raise exception 'PAS_APTE';
  end if;

  --  ── OÙ ELLE SE POSE ─────────────────────────────────────────────
  --
  --  SANS `position`, LA PREMIÈRE CASE LIBRE — et s'il n'y en a pas, on
  --  refuse plutôt que de choisir : c'est toute la règle de 0087.
  if v_place is null then
    select g into v_place
      from generate_series(1, 4) g
     where not exists (
       select 1 from pokemon_capacite where pokemon_id = v_pokemon and position = g
     )
     order by g limit 1;
    if v_place is null then
      raise exception 'QUATRE_CASES_PRISES';
    end if;
  elsif v_place < 1 or v_place > 4 then
    raise exception 'CASE_HORS_BORNES';
  end if;

  --  DÉJÀ CONNUE : on retire la proposition et on ne touche à rien.
  if exists (
    select 1 from pokemon_capacite
     where pokemon_id = v_pokemon and capacite_id = v_capacite
  ) then
    delete from capacite_a_apprendre
     where pokemon_id = v_pokemon and capacite_id = v_capacite;
    return jsonb_build_object('appris', false, 'raison', 'DEJA_CONNUE');
  end if;

  select capacite_id into v_oubliee
    from pokemon_capacite where pokemon_id = v_pokemon and position = v_place;

  insert into pokemon_capacite (pokemon_id, position, capacite_id)
    values (v_pokemon, v_place, v_capacite)
    on conflict (pokemon_id, position) do update set capacite_id = excluded.capacite_id;

  delete from capacite_a_apprendre
   where pokemon_id = v_pokemon and capacite_id = v_capacite;

  return jsonb_build_object(
    'appris',   true,
    'position', v_place,
    'oubliee',  v_oubliee
  );
end $function$;

--  ── 2. L'ÉCLOSION ───────────────────────────────────────────────────
--  Repart de la 0135.
create or replace function faire_eclore(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_oeuf    uuid    := nullif(p->>'oeufId', '')::uuid;
  v_joueur  uuid    := nullif(p->>'joueurId', '')::uuid;
  v_message bigint  := nullif(p->>'messageId', '')::bigint;
  /*  LE SUJET OÙ L'ÉCLOSION A ÉTÉ DEMANDÉE — t1028, la pension
      d'Aulne —, et surtout pas celui de la zone où l'œuf a été trouvé :
      c'est là que la réponse doit s'afficher. L'appelant le sait, la
      base non ; `zone` ne porte d'ailleurs aucun sujet, elle n'a que
      son identifiant de forum.  */
  v_sujet   integer := nullif(p->>'sujetId', '')::integer;
  v_espece  integer := nullif(p->>'especeId', '')::integer;
  v_sexe    text    := nullif(p->>'sexe', '');
  v_nature  text    := nullif(p->>'nature', '');
  v_talent  integer := nullif(p->>'talentId', '')::integer;
  v_chroma  boolean := coalesce((p->>'chromatique')::boolean, false);
  v_o       oeuf%rowtype;
  v_derniere timestamptz;
  v_place   smallint;
  v_boite   smallint;
  v_id      uuid;
begin
  if v_oeuf is null or v_joueur is null or v_espece is null then
    raise exception 'faire_eclore : paramètres manquants dans %', p::text;
  end if;

  --  ── DÉJÀ ÉCLOS : on redit ce qui en est sorti ─────────────────────
  --
  --  `DEJA_LU` et pas une erreur : la relève relit les messages, et le
  --  Maître du Jeu doit pouvoir redemander son accusé sans faire
  --  naître un second Pokémon.
  select * into v_o from oeuf where id = v_oeuf for update;
  if not found then
    return jsonb_build_object('eclos', false, 'raison', 'OEUF_INCONNU');
  end if;
  if v_o.joueur_id <> v_joueur then
    return jsonb_build_object('eclos', false, 'raison', 'PAS_LE_TIEN');
  end if;
  if v_o.eclos_le is not null then
    return jsonb_build_object(
      'eclos', false, 'raison', 'DEJA_LU', 'pokemonId', v_o.pokemon_id);
  end if;

  --  ── UN PAR SEMAINE, SEPT JOURS GLISSANTS ──────────────────────────
  select max(eclos_le) into v_derniere from oeuf
   where joueur_id = v_joueur and eclos_le is not null;
  if v_derniere is not null and now() - v_derniere < interval '7 days' then
    return jsonb_build_object(
      'eclos', false, 'raison', 'DEJA_UN_CETTE_SEMAINE',
      'joursAvantLaProchaine',
        ceil(extract(epoch from (v_derniere + interval '7 days' - now())) / 86400)::integer
    );
  end if;

  --  ── L'ÉQUIPE D'ABORD, LA BOÎTE SINON ──────────────────────────────
  --
  --  « il va soit dans la boîte, soit dans l'équipe à la réception, en
  --  fonction de la place qu'il reste. » On cherche la première case
  --  libre de 1 à 6 ; s'il n'y en a pas, il part en boîte 1.
  select min(c) into v_place
    from generate_series(1, 6) as c
   where not exists (
     select 1 from pokemon
      where joueur_id = v_joueur and emplacement = 'equipe' and position = c
   );
  v_boite := case when v_place is null then 1 else null end;

  insert into pokemon (
    joueur_id, espece_id, niveau, xp, sexe, nature, talent_id, chromatique,
    emplacement, position, boite_no, capture_dans
  ) values (
    v_joueur, v_espece, 1, 0, v_sexe, v_nature, nullif(v_talent, 0), v_chroma,
    case when v_place is null then 'boite' else 'equipe' end,
    v_place,
    coalesce(v_boite, 1),
    v_message
  ) returning id into v_id;

  --  IL NAÎT AVEC SES ATTAQUES (0151), comme le starter et le fossile.
  perform poser_les_capacites(v_id);

  update oeuf
     set eclos_le = now(), eclos_dans = v_message, pokemon_id = v_id
   where id = v_oeuf;

  /*  ── L'ANNONCE ENTRE DANS LA FILE DU GÉRANT (22 décembre 2026) ─────

      « on va procéder comme la pension pour le message à afficher dans
      un encart et la réponse du Maître du Jeu dans un encart joli. »

      LA MÊME FILE QUE LES DÉPÔTS ET LES REPRISES, pas une nouvelle :
      l'éclosion a lieu à la pension, elle se réessaie comme les autres,
      et le jour où la file gagne un garde-fou l'éclosion l'a aussi. Une
      seconde file aurait été un second endroit à tenir d'accord.

      `pension_id` RESTE NUL : un œuf n'est pas un séjour. La colonne
      l'autorise déjà — c'est le cas de `ouverte`, qui annonce une
      pension et pas un pensionnaire.

      `message_id` EST UNIQUE dans cette table : une éclosion rejouée ne
      pose pas deux annonces. C'est la même garantie que pour le dépôt,
      et elle vient de la table, pas d'un `if`.  */
  insert into pension_annonce (message_id, sujet_id, joueur_id, quoi, charge)
  select v_message,
         v_sujet,
         v_joueur,
         'eclosion',
         jsonb_build_object(
           'oeufId', v_oeuf,
           'pokemonId', v_id,
           'especeId', v_espece,
           'sexe', v_sexe,
           'nature', v_nature,
           'chromatique', v_chroma,
           'ou', case when v_place is null then 'boite' else 'equipe' end,
           'place', v_place
         )
   where v_message is not null and v_sujet is not null
      on conflict (message_id) do nothing;

  /*  SANS SUJET, PAS D'ANNONCE — et l'éclosion a quand même lieu. Un
      appel qui oublie `sujetId` ne doit pas perdre le Pokémon ; il perd
      son accusé, ce qui se rattrape, contrairement à un œuf dont on ne
      sait plus qu'il a éclos. Le garde-fou 44 vérifie par ailleurs que
      chaque appel passe bien tous ses arguments.  */

  return jsonb_build_object(
    'eclos', true,
    'oeufId', v_oeuf,
    'pokemonId', v_id,
    'especeId', v_espece,
    'sexe', v_sexe,
    'nature', v_nature,
    'talentId', nullif(v_talent, 0),
    'chromatique', v_chroma,
    'ou', case when v_place is null then 'boite' else 'equipe' end,
    'place', v_place,
    'boite', coalesce(v_boite, 1),
    'origine', v_o.origine,
    'zoneId', v_o.zone_id
  );
end $function$;

--  ── 3. LA CAPTURE ───────────────────────────────────────────────────
--  Repart de la 0136.
create or replace function appliquer_cloture(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_sujet    bigint := (p->>'sujetId')::bigint;
  v_code     text   := p->>'code';
  versement  jsonb;
  effets     jsonb;
  v_joueur   uuid;
  v_premier  uuid := null;
  v_pokemon  uuid;
  n_joueurs  integer := 0;
begin
  if v_sujet is null then
    raise exception 'appliquer_cloture : sujetId manquant dans %', p::text;
  end if;
  if v_code is null or v_code = '' then
    raise exception 'appliquer_cloture : code manquant pour le sujet %', v_sujet;
  end if;
  if exists (select 1 from cloture c where c.sujet_id = v_sujet) then
    raise exception 'Le sujet % est déjà clôturé.', v_sujet;
  end if;
  if p->'versements' is null or jsonb_typeof(p->'versements') <> 'array' then
    raise exception 'appliquer_cloture : « versements » doit être un tableau';
  end if;

  for versement in select * from jsonb_array_elements(p->'versements') loop
    v_joueur := (versement->>'joueurId')::uuid;
    effets   := versement->'effets';
    if v_joueur is null then
      raise exception 'appliquer_cloture : un versement sans joueurId';
    end if;
    if effets is null or jsonb_typeof(effets) <> 'object' then
      raise exception 'appliquer_cloture : effets manquants pour le joueur %', v_joueur;
    end if;
    v_premier := coalesce(v_premier, v_joueur);
    n_joueurs := n_joueurs + 1;

    update sac s
       set quantite = s.quantite - d.quantite
      from (
        select (e->>'objetId')::int as objet_id, (e->>'quantite')::int as quantite
          from jsonb_array_elements(coalesce(effets->'objetsConsommes', '[]'::jsonb)) e
      ) d
     where s.joueur_id = v_joueur and s.objet_id = d.objet_id;

    insert into sac (joueur_id, objet_id, quantite)
    select v_joueur, (e->>'objetId')::int, (e->>'quantite')::int
      from jsonb_array_elements(coalesce(effets->'objetsAjoutes', '[]'::jsonb)) e
        on conflict (joueur_id, objet_id)
        do update set quantite = sac.quantite + excluded.quantite;

    --  ── L'ÉCLAT ENTRE DANS LA BOÎTE AVEC LE POKÉMON ──────────────
    --
    --  `coalesce(…, false)` : la clé n'est écrite que quand elle est
    --  vraie — une capture ordinaire ne la porte pas, et c'est
    --  l'immense majorité d'entre elles. Sans le `coalesce`, chacune
    --  insérerait un `null` dans une colonne `not null`.
    --  ── CE QU'UN POKÉMON CAPTURÉ GARDE DE SA RENCONTRE ───────────
    --
    --  L'éclat depuis la 0070, le sexe et le talent depuis la 0086. Les
    --  trois sont décidés UNE FOIS, au tirage, et recopiés ici : un
    --  individu ne se retire pas au sort en arrivant dans sa boîte.
    --
    --  `sexe` RETOMBE SUR « inconnu » ET PAS SUR UN TIRAGE : une espèce
    --  sans sexe n'en reçoit pas, et une ligne écrite avant aujourd'hui
    --  n'en porte pas. Les deux doivent donner la même chose.
    insert into pokemon (
      joueur_id, espece_id, niveau, emplacement, capture_dans, chromatique,
      sexe, talent_id
    )
    select v_joueur, (e->>'especeId')::int, (e->>'niveau')::smallint, 'boite', v_sujet,
           coalesce((e->>'chromatique')::boolean, false),
           case when e->>'sexe' in ('m', 'f') then e->>'sexe' else 'inconnu' end,
           nullif((e->>'talentId')::int, 0)
      from jsonb_array_elements(coalesce(effets->'captures', '[]'::jsonb)) e;

    --  ILS ARRIVENT AVEC LEURS ATTAQUES (0151). On ne touche qu'à ceux
    --  de CE sujet qui n'en ont aucune.
    perform poser_les_capacites(k.id)
       from pokemon k
      where k.joueur_id = v_joueur and k.capture_dans = v_sujet
        and not exists (select 1 from pokemon_capacite c where c.pokemon_id = k.id);

    for v_pokemon in
      select (e->>'pokemonId')::uuid
        from jsonb_array_elements(coalesce(effets->'xpParPokemon', '[]'::jsonb)) e
    loop
      update pokemon q
         set xp = q.xp + d.gain
        from (
          select (e->>'gain')::int as gain
            from jsonb_array_elements(coalesce(effets->'xpParPokemon', '[]'::jsonb)) e
           where (e->>'pokemonId')::uuid = v_pokemon
        ) d
       where q.id = v_pokemon and q.joueur_id = v_joueur;
      perform monter_niveaux(v_pokemon);
    end loop;

    update joueur j
       set pokedollars = j.pokedollars + coalesce((effets->>'pokedollars')::int, 0)
     where j.id = v_joueur;

    insert into pokedex (joueur_id, espece_id, croise_le)
    select v_joueur, e::text::int,
           --  LA DATE DU REGISTRE, pas celle de la clôture : voir l'en-tête
           --  de cette section. `ranger_pokedex` lit la même source, et les
           --  deux fonctions disent donc la même date.
           coalesce(
             pokedex_date_du_registre(v_sujet, v_joueur, e::text::int),
             now())
      from jsonb_array_elements(coalesce(effets->'especesCroisees', '[]'::jsonb)) e
        on conflict (joueur_id, espece_id)
        do update set croise_le = least(pokedex.croise_le, excluded.croise_le);

    insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
    select v_joueur, (e->>'especeId')::int,
           coalesce(
             pokedex_date_du_registre(v_sujet, v_joueur, (e->>'especeId')::int),
             now()),
           coalesce(
             pokedex_date_du_registre(
               v_sujet, v_joueur, (e->>'especeId')::int, 'capture'),
             now())
      from jsonb_array_elements(coalesce(effets->'captures', '[]'::jsonb)) e
        on conflict (joueur_id, espece_id)
        do update set croise_le  = least(pokedex.croise_le, excluded.croise_le),
                      attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);

    /*  ── LES ŒUFS TROUVÉS À LA FOUILLE (22 décembre 2026) ──────────

        « Si l'on fouille et que l'on tombe sur un oeuf, on doit
        pouvoir demander à le faire éclore dans la pension de
        Mr Aulne. »

        UN ŒUF POSE UNE PROMESSE, PAS UN POKÉMON. L'espèce se tire à
        l'ÉCLOSION, des jours plus tard, dans la table de rencontre de
        la zone — « correspond à un pokémon de la zone dans laquelle il
        a été trouvé ». Ici on ne garde que la zone.

        DANS LA MÊME TRANSACTION QUE LE RESTE DE LA CLÔTURE. Poser
        l'œuf depuis la relève, après coup, ouvrirait une fenêtre où la
        fouille est enregistrée et l'œuf perdu — c'est ce qui est
        arrivé au dépôt de Kranidos le 18 décembre.

        `trouve_dans` PORTE LE MESSAGE et `oeuf_un_par_message` le rend
        unique : une clôture rejouée ne pose pas un second œuf. C'est
        pour cette clé que `messageId` voyage dans `effets->'oeufs'`,
        seul effet de la clôture à le faire — elle traite un SUJET
        ENTIER, donc sans lui deux œufs du même sujet seraient
        indiscernables.  */
    insert into oeuf (joueur_id, origine, zone_id, trouve_dans, trouve_le)
    select v_joueur, 'sauvage', (e->>'zoneId')::int, (e->>'messageId')::bigint, now()
      from jsonb_array_elements(coalesce(effets->'oeufs', '[]'::jsonb)) e
     where nullif(e->>'zoneId', '') is not null
       and nullif(e->>'messageId', '') is not null
        on conflict do nothing;
  end loop;

  if n_joueurs = 0 then
    raise exception 'appliquer_cloture : aucun versement pour le sujet %', v_sujet;
  end if;

  --  Le bilan entre en base AVEC la clôture, dans la même transaction.
  --  C'est ce qui garantit qu'un bilan existe toujours pour toute clôture
  --  appliquée, même si le forum est injoignable à cet instant.
  insert into cloture (sujet_id, clos_par, resultat, code, bilan, mentionne)
  values (v_sujet, v_premier, p->'versements', v_code, p->>'bilan', p->>'mentionne');

  return jsonb_build_object('sujetId', v_sujet, 'joueurs', n_joueurs, 'code', v_code);
end $function$;

--  ── 4. CEUX QUI EXISTENT DÉJÀ SANS ATTAQUE ──────────────────────────
--
--  Tournegrin et les autres. On ne touche à AUCUN Pokémon qui en a au
--  moins une : ses choix sont les siens.
select poser_les_capacites(k.id)
  from pokemon k
 where not exists (select 1 from pokemon_capacite c where c.pokemon_id = k.id);

--  Ce qui vient d'être posé n'attend plus.
delete from capacite_a_apprendre a
 using pokemon_capacite c
 where c.pokemon_id = a.pokemon_id and c.capacite_id = a.capacite_id;
