--  ════════════════════════════════════════════════════════════════
--  LA CLÔTURE POSE LES ŒUFS TROUVÉS À LA FOUILLE
--  ════════════════════════════════════════════════════════════════
--
--  « Si l'on fouille et que l'on tombe sur un oeuf, on doit pouvoir
--  demander à le faire éclore dans la pension de Mr Aulne. »
--  — 18 décembre 2026.
--
--  La table `oeuf` et ses trois fonctions existent depuis la 0131. Ce
--  qui manquait, c'était la porte d'entrée : rien ne posait d'œuf,
--  parce que la clôture ne savait pas quoi faire de `oeuf_trouve`.
--
--  ── LE CORPS EST REPRIS VERBATIM DE LA 0086 ──────────────────────
--
--  Extrait par script, pas retapé. Le 18 décembre, `rendre_pension`
--  réécrite de mémoire avait gagné une colonne qui n'existe pas et
--  perdu six champs de son retour. Un seul bloc est ajouté ici, à la
--  fin de la boucle des versements.
--
--  ── CE QUI RESTE À FAIRE APRÈS CETTE MIGRATION ───────────────────
--
--  Le taux de fouille. Tant que `data/butin.json` ne donne pas de part
--  à `oeuf`, la tranche vaut zéro et aucun œuf ne sort — ce bloc est
--  prêt mais muet. C'était voulu : on ne met pas en circulation un
--  objet que rien ne sait faire éclore.

create or replace function appliquer_cloture(p jsonb) returns jsonb as $$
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
end $$ language plpgsql security definer;
