-- ════════════════════════════════════════════════════════════════════
--  0134 — d'où vient un Pokémon, et des boîtes qui se trient
--
--  « Et si on a obtenu le pokémon autrement que attrapé, comment ça
--  s'affiche ? » — Callista, 22 décembre. Réponse : « Attrapé le »,
--  toujours, parce que la base ne retenait que la date. Elle retient
--  maintenant l'ORIGINE, et chaque fonction qui crée un Pokémon l'écrit.
--
--  « Est-ce qu'on peut rajouter quelque chose pour trier ses boîtes ? »
--  puis « vraiment ranger » : `trier_les_boites` réordonne les cases
--  dans la base, pour une boîte ou pour toutes.
--
--  Les quatre fonctions et `carnet_interieur` sont reposées depuis leur
--  dernière définition (0133 pour le carnet), avec la seule ligne de
--  l'origine en plus.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · la colonne ─────────────────────────────────────────────────

alter table pokemon add column if not exists origine text not null default 'autre';

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'pokemon_origine_connue'
  ) then
    alter table pokemon add constraint pokemon_origine_connue check (
      origine in ('capture', 'starter', 'oeuf', 'fossile', 'ancienne_equipe', 'autre')
    );
  end if;
end $$;

comment on column pokemon.origine is
  'Comment le Pokémon est arrivé chez son dresseur : capture (dans un RP), '
  'starter, oeuf, fossile, ancienne_equipe, ou autre (ajouté à la main). '
  'Écrite par la fonction qui le crée (0134).';

-- ── 2 · les Pokémon qui existent déjà ──────────────────────────────
--
--  Ce qu'on sait d'eux, du plus sûr au moins sûr. Seulement ceux qui
--  valent encore « autre » : une origine posée n'est jamais réécrite.

update pokemon k set origine = 'oeuf'
 where k.origine = 'autre'
   and exists (select 1 from oeuf o where o.pokemon_id = k.id);

update pokemon k set origine = 'fossile'
 where k.origine = 'autre'
   and exists (
     select 1 from analyse_fossile a
      where a.etat = 'rendue' and a.verdict ->> 'pokemonId' = k.id::text
   );

update pokemon set origine = 'capture'
 where origine = 'autre' and capture_dans is not null;

--  LE STARTER EST LE PREMIER QU'IL A EU sans sujet de capture : la
--  validation de la fiche le crée avant tout le reste.
update pokemon k set origine = 'starter'
 where k.origine = 'autre'
   and k.capture_dans is null
   and k.id = (
     select p.id from pokemon p
      where p.joueur_id = k.joueur_id and p.capture_dans is null
      order by p.capture_le, p.id
      limit 1
   )
   and not exists (
     select 1 from pokemon p
      where p.joueur_id = k.joueur_id and p.origine = 'starter'
   );

-- ── 3 · les quatre fonctions qui créent un Pokémon ─────────────────

CREATE OR REPLACE FUNCTION public.appliquer_cloture(p jsonb)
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
      sexe, talent_id, origine
    )
    select v_joueur, (e->>'especeId')::int, (e->>'niveau')::smallint, 'boite', v_sujet,
           coalesce((e->>'chromatique')::boolean, false),
           case when e->>'sexe' in ('m', 'f') then e->>'sexe' else 'inconnu' end,
           nullif((e->>'talentId')::int, 0), 'capture'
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

CREATE OR REPLACE FUNCTION public.rendre_fossile(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_analyse uuid := (p->>'analyseId')::uuid;
  a         record;
  esp       record;
  reste     integer;
  manquant  text;
  v         jsonb;
  v_sexe    text    := case
                         when p->>'sexe' in ('m', 'f') then p->>'sexe'
                         else 'inconnu'
                       end;
  v_chroma  boolean := coalesce((p->>'chromatique')::boolean, false);
  --  ZÉRO ET VIDE VALENT « PAS DE TALENT », comme à la capture.
  v_talent  integer := nullif(nullif(p->>'talentId', '')::integer, 0);
  v_place   smallint;
  --  ── LA BOÎTE ET LA CASE, 0124 ────────────────────────────────────
  --
  --  Avant, quand l'équipe était pleine, le pokémon était posé en
  --  `emplacement = 'boite'` avec `position = v_place`, c'est-à-dire
  --  NULL, et `boite_no` jamais écrit — donc son défaut, 1. Il
  --  atterrissait en boîte 1 sans case : compté par le carnet,
  --  invisible dans sa grille, impossible à glisser.
  v_boite   smallint;
  v_case    smallint;
  v_pokemon uuid;
begin
  if v_analyse is null then
    raise exception 'rendre_fossile : analyseId manquant dans %', p::text;
  end if;

  select verdict into v from analyse_fossile where id = v_analyse;
  if v is not null then
    return v || jsonb_build_object('deja', true);
  end if;

  select * into a from analyse_fossile
   where id = v_analyse and etat = 'en_attente' for update;
  if not found then
    raise exception 'ANALYSE_INTROUVABLE %', v_analyse;
  end if;

  --  ── LES DEUX MOITIÉS SONT-ELLES ENCORE LÀ ? ──────────────────────
  --
  --  LES DEUX, ET VERROUILLÉES AVANT DE DÉBITER QUOI QUE CE SOIT. Si
  --  on retirait l'Oiseau puis découvrait le Dragon parti, le joueur
  --  aurait perdu un fossile pour rien. On regarde d'abord, on débite
  --  ensuite.
  --  `coalesce(objet_id_2, objet_id)` RÉDUIT LE COUPLE À UN SEUL
  --  ÉLÉMENT quand il n'y a pas de seconde moitié : `in (x, x)` vaut
  --  `= x`, et les onze fossiles d'avant se comportent exactement
  --  comme avant.
  perform 1 from sac
   where joueur_id = a.joueur_id
     and objet_id in (a.objet_id, coalesce(a.objet_id_2, a.objet_id))
   for update;

  select o.nom into manquant
    from objet o
   where o.id in (a.objet_id, coalesce(a.objet_id_2, a.objet_id))
     and coalesce((select s.quantite from sac s
                    where s.joueur_id = a.joueur_id
                      and s.objet_id = o.id), 0) < 1
   order by o.id
   limit 1;
  if manquant is not null then
    v := jsonb_build_object(
      'etat', 'refusee',
      'analyseId', v_analyse,
      'motif', 'FOSSILE_ABSENT',
      'detail', format('%s n''est plus dans ton sac.', manquant));
    update analyse_fossile set etat = 'refusee', verdict = v where id = v_analyse;
    return v || jsonb_build_object('deja', false);
  end if;

  --  ── QUELLE ESPÈCE ? ──────────────────────────────────────────────
  if a.objet_id_2 is null then
    select e.* into esp from fossile_espece fe
      join espece e on e.id = fe.espece_id
     where fe.objet_id = a.objet_id
     order by fe.espece_id limit 1;
  else
    select e.* into esp from fossile_paire fp
      join espece e on e.id = fp.espece_id
     where fp.haut_id = a.objet_id and fp.bas_id = a.objet_id_2;
  end if;
  if not found then
    return jsonb_build_object(
      'etat', 'impossible',
      'analyseId', v_analyse,
      'motif', 'FOSSILE_SANS_ESPECE',
      'detail', 'Aucune espèce n''est encore rattachée à ce fossile.');
  end if;

  update sac set quantite = quantite - 1
   where joueur_id = a.joueur_id and objet_id = a.objet_id;
  if a.objet_id_2 is not null then
    update sac set quantite = quantite - 1
     where joueur_id = a.joueur_id and objet_id = a.objet_id_2;
  end if;

  select min(n) into v_place
    from generate_series(1, 6) as n
   where not exists (
     select 1 from pokemon k
      where k.joueur_id = a.joueur_id
        and k.emplacement = 'equipe'
        and k.position = n
   );

  --  L'ÉQUIPE EST PLEINE : ON CHOISIT UNE CASE, on ne laisse plus la
  --  base en inventer une. `premiere_case_libre` rend la boîte ET la
  --  case, parce que la case 12 n'existe que dans une boîte donnée.
  if v_place is null then
    select c.boite_no, c.case_no into v_boite, v_case
      from premiere_case_libre(a.joueur_id) as c;
    --  QUATRE CENT CINQUANTE PLACES TOUTES PRISES. On refuse plutôt
    --  que de poser le pokémon nulle part : le fossile reste en file,
    --  le joueur fait de la place, et le passage suivant le rend. Un
    --  pokémon posé sans case serait perdu pour de bon.
    if v_boite is null then
      return jsonb_build_object(
        'etat', 'impossible',
        'analyseId', v_analyse,
        'motif', 'PLUS_UNE_PLACE',
        'detail', 'Ton équipe et toutes tes boîtes sont pleines.');
    end if;
  end if;

  insert into pokemon (
    joueur_id, espece_id, niveau, xp, emplacement, position,
    boite_no, sexe, chromatique, talent_id, origine
  )
  values (
    a.joueur_id, esp.id, 5, seuil(5::smallint),
    case when v_place is null then 'boite' else 'equipe' end,
    coalesce(v_place, v_case),
    coalesce(v_boite, 1), v_sexe, v_chroma, v_talent, 'fossile'
  )
  returning id into v_pokemon;

  perform poser_les_capacites(v_pokemon);

  insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
  values (a.joueur_id, esp.id, now(), now())
      on conflict (joueur_id, espece_id) do update
         set attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);

  v := jsonb_build_object(
    'etat', 'rendue',
    'analyseId', v_analyse,
    'especeId', esp.id,
    'espece', esp.nom_fr,
    'pokemonId', v_pokemon,
    'niveau', 5,
    'sexe', v_sexe,
    'chromatique', v_chroma,
    'talentId', coalesce(v_talent, 0),
    'ou', case when v_place is null then 'boite' else 'equipe' end,
    'place', coalesce(v_place, v_case),
    --  LA BOÎTE EST DANS LE VERDICT pour que la carte puisse la nommer.
    --  C'était toute la question : « il est allé dans quelle boîte ? »
    'boite', v_boite);

  update analyse_fossile
     set etat = 'rendue', espece_obtenue = esp.id, verdict = v
   where id = v_analyse;

  return v || jsonb_build_object('deja', false);
end $function$;

CREATE OR REPLACE FUNCTION public.valider_le_personnage(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_forum    integer := (p->>'forumUserId')::integer;
  v_pseudo   text    := btrim(p->>'pseudo');
  v_groupe   text    := p->>'groupe';
  --  `lower(trim(…))` : `lier_mon_personnage` cherche l'adresse en
  --  minuscules. Perdu une fois en réécrivant cette fonction, rattrapé
  --  par la suite pgTAP.
  v_courriel text    := lower(trim(p->>'courriel'));
  v_starter  integer := nullif(p->>'starter', '')::integer;
  --  ── LES NEUF DE LA 0079 ───────────────────────────────────────
  v_surnom   text    := nullif(btrim(p->>'surnom'), '');
  v_talent   integer := nullif(p->>'talentId', '')::integer;
  v_avatar   text    := nullif(btrim(p->>'avatar'), '');
  v_origine  text    := nullif(btrim(p->>'origine'), '');
  v_metier   text    := nullif(btrim(p->>'metier'), '');
  v_statut   text    := nullif(btrim(p->>'statut'), '');
  v_lieu     text    := nullif(btrim(p->>'lieuDeVie'), '');
  v_naiss    text    := nullif(btrim(p->>'naissance'), '');
  --  ── LE NIVEAU, 0080 ──────────────────────────────────────────
  v_niveau   smallint := nullif(p->>'niveau', '')::smallint;
  --  ── ET LE FACECLAIM, 0082 ────────────────────────────────────
  v_face     text    := nullif(btrim(p->>'faceclaim'), '');
  --  ── LES DEUX DE LA 0101 ──────────────────────────────────────
  --  `lieuDuMetier` n'est PAS `lieuDeVie` : on peut habiter Samaragd et
  --  tenir un bar à Port-Amarée. `pseudoDeLaJoueuse` est DÉCLARÉ par le
  --  staff, jamais déduit d'`auth_id` — un compte secondaire ne se
  --  publie que si on a choisi de le dire.
  v_ou       text    := nullif(btrim(p->>'lieuDuMetier'), '');
  v_ville    text    := nullif(btrim(p->>'villeDuMetier'), '');
  v_joueuse  text    := nullif(btrim(p->>'pseudoDeLaJoueuse'), '');
  v_id       uuid;
  v_neuf     boolean := false;
  v_cle      text;
  v_a_adresse boolean;
  v_dote     timestamptz;
  v_stade    smallint;
  v_dotee    boolean := false;
  v_pokemon  uuid;
  v_combien  integer := 0;
  v_pose     boolean := false;
  v_groupe_vu text;
  v_niveau_vu smallint;
  v_manque   text[]  := '{}';
begin
  if v_forum is null or v_forum <= 0 then
    raise exception 'FORUM_USER_ID_MANQUANT';
  end if;
  --  LES SIX MAISONS, DANS LEURS NOMS D'AUJOURD'HUI — et pas ceux de
  --  la table `0001`, qui sont les légendaires d'origine.
  if v_groupe is not null and v_groupe not in
     ('hardi', 'serieux', 'malin', 'doux', 'brave', 'jovial') then
    raise exception 'GROUPE_INCONNU';
  end if;
  --  LA BORNE DE LA TABLE, DITE ICI AUSSI. `pokemon.niveau` refuse
  --  déjà hors de 1..100, mais son message parle d'une contrainte ;
  --  celui-ci dit ce qui s'est passé.
  if v_niveau is not null and (v_niveau < 1 or v_niveau > 100) then
    raise exception 'NIVEAU_HORS_BORNES';
  end if;

  --  UN CHAMP ABSENT NE VIDE PAS CELUI QUI EST LÀ. La règle de la
  --  0041, étendue aux colonnes du répertoire : on revalide pour
  --  corriger un métier sans avoir à retaper l'origine.
  --
  --  `groupe` Y EST ENTRÉ À LA 0080 : il était écrit sec et un appel
  --  sans groupe l'effaçait.
  update joueur
     set groupe      = coalesce(v_groupe, groupe),
         pseudo      = coalesce(nullif(v_pseudo, ''), pseudo),
         courriel    = coalesce(nullif(v_courriel, ''), courriel),
         avatar      = coalesce(v_avatar, avatar),
         faceclaim   = coalesce(v_face, faceclaim),
         origine     = coalesce(v_origine, origine),
         metier      = coalesce(v_metier, metier),
         statut      = coalesce(v_statut, statut),
         lieu_de_vie = coalesce(v_lieu, lieu_de_vie),
         naissance   = coalesce(v_naiss, naissance),
         lieu_du_metier       = coalesce(v_ou, lieu_du_metier),
         ville_du_metier      = coalesce(v_ville, ville_du_metier),
         pseudo_de_la_joueuse = coalesce(v_joueuse, pseudo_de_la_joueuse)
   where forum_user_id = v_forum
   returning id into v_id;

  if v_id is null then
    if v_pseudo is null or v_pseudo = '' then
      raise exception 'PSEUDO_MANQUANT';
    end if;
    insert into joueur (
      forum_user_id, pseudo, groupe, courriel,
      avatar, faceclaim, origine, metier, statut, lieu_de_vie, naissance,
      lieu_du_metier, ville_du_metier, pseudo_de_la_joueuse
    )
    values (
      v_forum, v_pseudo, v_groupe, nullif(v_courriel, ''),
      v_avatar, v_face, v_origine, v_metier, v_statut, v_lieu, v_naiss,
      v_ou, v_ville, v_joueuse
    )
    returning id into v_id;
    v_neuf := true;
  end if;

  select cle_de_carnet, courriel is not null and courriel <> '', dote_le
    into v_cle, v_a_adresse, v_dote
    from joueur where id = v_id;
  if v_cle is null then
    v_cle := encode(gen_random_bytes(16), 'hex');
    update joueur set cle_de_carnet = v_cle where id = v_id;
  end if;

  if v_dote is null and v_starter is not null then
    select stade into v_stade from espece where id = v_starter;
    if v_stade is null then
      raise exception 'STARTER_INCONNU';
    end if;
    if v_stade <> 1 then
      raise exception 'STARTER_PAS_UNE_FORME_DE_BASE';
    end if;

    --  LE SURNOM ET LE TALENT ARRIVENT AVEC LUI, 0079. Ils étaient
    --  dans la fiche depuis toujours et se retapaient à la main.
    --  LE NIVEAU AUSSI, 0080 — et sans lui, c'est 5 comme avant.
    insert into pokemon (
      joueur_id, espece_id, emplacement, position, surnom, talent_id, niveau, origine
    )
    values (
      v_id, v_starter, 'equipe', 1, v_surnom, v_talent, coalesce(v_niveau, 5), 'starter'
    )
    returning id into v_pokemon;
    v_pose := v_niveau is not null;

    --  SES QUATRE CAPACITÉS, tout de suite : sans elles, il ne peut
    --  pas attaquer, et c'est lui qui combat.
    v_combien := poser_les_capacites(v_pokemon);

    insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
    values (v_id, v_starter, now(), now())
    on conflict (joueur_id, espece_id)
      do update set attrape_le = coalesce(pokedex.attrape_le, now());

    insert into sac (joueur_id, objet_id, quantite)
    values (v_id, 990001, 5), (v_id, 990020, 5)
    on conflict (joueur_id, objet_id)
      do update set quantite = sac.quantite + excluded.quantite;

    update joueur
       set pokedollars = pokedollars + 1000,
           dote_le     = now()
     where id = v_id;
    v_dotee := true;
  elsif v_niveau is not null then
    --  ── LE NIVEAU D'UN STARTER DÉJÀ DONNÉ, 0080 ────────────────────
    --
    --  On corrige le PREMIER de l'équipe, qui est le starter par
    --  construction — `position = 1` est posé plus haut et nulle part
    --  ailleurs dans cette fonction.
    --
    --  `limit 1` ET PAS UN `update … where position = 1` SEC : un
    --  joueur peut avoir réorganisé son équipe depuis, et le starter
    --  n'est alors plus en première place. On ne touche alors à rien
    --  plutôt que de monter le niveau de quelqu'un d'autre, et la
    --  réponse dit `niveauPose: false`.
    update pokemon set niveau = v_niveau
     where id = (
       select id from pokemon
        where joueur_id = v_id and emplacement = 'equipe' and position = 1
        limit 1
     );
    v_pose := found;
  end if;

  --  CE QUE LE PREMIER POKÉMON PÈSE, DIT DANS LA RÉPONSE. Un niveau
  --  resté à 5 quand le staff en voulait 30 ne se voit nulle part
  --  ailleurs : ni sur la fiche, qui ne le demande pas, ni dans
  --  `manque`, puisque la colonne a un défaut et n'est jamais nulle.
  select niveau into v_niveau_vu from pokemon
   where joueur_id = v_id and emplacement = 'equipe' and position = 1
   limit 1;

  --  ET LE GROUPE QU'IL A, pas celui qu'on vient de passer. La réponse
  --  disait `null` sur un appel qui n'en portait pas, ce qui se lisait
  --  « il n'en a pas » alors qu'il en avait un.
  select groupe into v_groupe_vu from joueur where id = v_id;

  --  ── CE QUI MANQUE ENCORE, DIT DANS LA RÉPONSE ───────────────────
  --
  --  Le répertoire tient avec des trous, mais autant les voir tout de
  --  suite : une colonne vide découverte trois semaines plus tard se
  --  répare en rouvrant la fiche de quelqu'un qu'on ne se rappelle
  --  plus. `peutSeLier` avait rendu ce service-là, et c'est ce qui a
  --  débloqué la panne de trois jours du 16 novembre.
  --
  --  `faceclaim` Y ENTRE À LA 0082, et c'est tout l'objet du jour : un
  --  champ qu'on vient d'inventer est vide pour tout le monde, et une
  --  carte tient sans lui — donc personne ne le verrait manquer.
  select array_agg(c order by c) into v_manque from (
    select c from unnest(array['avatar', 'faceclaim', 'origine', 'metier',
                               'statut', 'lieuDeVie', 'naissance']) as c
  ) t
  where (c = 'avatar'    and (select avatar      from joueur where id = v_id) is null)
     or (c = 'faceclaim' and (select faceclaim   from joueur where id = v_id) is null)
     or (c = 'origine'   and (select origine     from joueur where id = v_id) is null)
     or (c = 'metier'    and (select metier      from joueur where id = v_id) is null)
     or (c = 'statut'    and (select statut      from joueur where id = v_id) is null)
     or (c = 'lieuDeVie' and (select lieu_de_vie from joueur where id = v_id) is null)
     or (c = 'naissance' and (select naissance   from joueur where id = v_id) is null);

  return jsonb_build_object(
    'joueurId', v_id,
    'creee',    v_neuf,
    'groupe',   v_groupe_vu,
    'cle',      v_cle,
    'peutSeLier', v_a_adresse,
    'dote',      v_dotee,
    'dejaDote',  v_dote is not null,
    --  COMBIEN DE CAPACITÉS LE STARTER CONNAÎT. Zéro voudrait dire
    --  qu'il ne peut pas se battre : autant que ça se voie dans la
    --  réponse plutôt qu'au premier combat.
    'capacites', v_combien,
    --  LE NIVEAU DU PREMIER POKÉMON, ET SI CET APPEL L'A POSÉ.
    'niveau',     v_niveau_vu,
    'niveauPose', v_pose,
    --  ET CE QUI RESTE À RENSEIGNER POUR LE RÉPERTOIRE.
    'manque', coalesce(to_jsonb(v_manque), '[]'::jsonb)
  );
end $function$;

CREATE OR REPLACE FUNCTION public.faire_eclore(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_oeuf    uuid    := nullif(p->>'oeufId', '')::uuid;
  v_joueur  uuid    := nullif(p->>'joueurId', '')::uuid;
  v_message bigint  := nullif(p->>'messageId', '')::bigint;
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
    emplacement, position, boite_no, capture_dans, origine
  ) values (
    v_joueur, v_espece, 1, 0, v_sexe, v_nature, nullif(v_talent, 0), v_chroma,
    case when v_place is null then 'boite' else 'equipe' end,
    v_place,
    coalesce(v_boite, 1),
    v_message, 'oeuf'
  ) returning id into v_id;

  update oeuf
     set eclos_le = now(), eclos_dans = v_message, pokemon_id = v_id
   where id = v_oeuf;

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

-- ── 4 · le carnet rend l'origine ───────────────────────────────────

create or replace function carnet_interieur(p_joueur uuid)
returns jsonb as $$
declare
  v_joueur uuid := p_joueur;
begin
  return jsonb_build_object(
    --  LE DRESSEUR. Ni `cle_de_carnet` ni `jeton` : voir la 0026.
    'dresseur', (
      select jsonb_build_object(
        'joueurId',    j.id,
        'forumUserId', j.forum_user_id,
        'pseudo',      j.pseudo,
        'groupe',      j.groupe,
        'avatar',      j.avatar,
        --  COMBIEN DE BOÎTES IL A (0119), gardé tel quel.
        'boites',      j.boites,
        'palier',      j.palier,
        'pokedollars', j.pokedollars,
        'lieLe',       j.lie_le
      ) from joueur j where j.id = v_joueur
    ),

    --  L'ÉQUIPE ET LES BOÎTES, dans la même liste. Les séparer en deux
    --  requêtes obligerait le navigateur à les recoller, et il les
    --  affiche déjà dans la même grille.
    --
    --  `enPension` se lit dans `pension`, PAS dans `emplacement` : le
    --  pokémon garde sa place pendant le dépôt (voir la 0026).
    'pokemon', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',          k.id,
        'especeId',    k.espece_id,
        'surnom',      k.surnom,
        'niveau',      k.niveau,
        'xp',          k.xp,
        'sexe',        k.sexe,
        'obscur',      k.obscur,
        'etoiles',     k.etoiles,
        'emplacement', k.emplacement,
        'boite',       case when k.emplacement = 'equipe' then 0 else k.boite_no end,
        'place',       k.position,
        'captureLe',   k.capture_le,
        'captureDans', k.capture_dans,
        --  COMMENT IL EST ARRIVÉ (0134) : capture, starter, œuf, fossile,
        --  ancienne équipe ou autre. La fiche dit « Attrapé le », « Éclos
        --  le »… selon lui.
        'origine',     k.origine,
        'enPension',   exists (
          select 1 from pension s
           where s.pokemon_id = k.id and s.recupere_le is null
        ),

        --  ── LES QUATRE CASES (0091) ────────────────────────────────
        --
        --  Le nom, le type et les chiffres voyagent avec, et pas
        --  seulement l'identifiant : le carnet se lit sans aller
        --  chercher `data/capacites.json`, qui ne porte d'ailleurs que
        --  les offensives. Une capacité de statut apprise par CT n'y
        --  serait pas, et la case resterait vide pour une raison
        --  invisible.
        'capacites', coalesce((
          select jsonb_agg(jsonb_build_object(
            'position',  pc.position,
            'id',        c.id,
            'nom',       c.nom,
            'type',      c.type,
            'puissance', c.puissance,
            'pp',        c.pp,
            'precision', c."precision",
            'categorie', c.categorie
          ) order by pc.position)
          from pokemon_capacite pc
          join capacite c on c.id = pc.capacite_id
         where pc.pokemon_id = k.id
        ), '[]'::jsonb),

        --  ── CE QUI ATTEND UNE PLACE (0091) ─────────────────────────
        --
        --  `niveau` est celui auquel la capacité s'est présentée. Il
        --  vaut 1 quand elle vient d'une CT : une machine n'a jamais
        --  demandé de niveau, et mentir ici ferait écrire « apprise au
        --  niveau 30 » à côté d'une CT achetée hier.
        'enAttente', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id',        c.id,
            'nom',       c.nom,
            'type',      c.type,
            'puissance', c.puissance,
            'pp',        c.pp,
            'precision', c."precision",
            'categorie', c.categorie,
            'niveau',    a.niveau,
            'proposeLe', a.propose_le
          ) order by a.propose_le, c.id)
          from capacite_a_apprendre a
          join capacite c on c.id = a.capacite_id
         where a.pokemon_id = k.id
        ), '[]'::jsonb),

        --  ── CE QU'ON PEUT LUI DONNER MAINTENANT (0091) ─────────────
        --
        --  Les CT du SAC que CETTE espèce sait apprendre, moins ce
        --  qu'elle connaît déjà. Voir l'en-tête : chaque entrée est un
        --  geste qui marche, pas une promesse que `utiliser_une_ct`
        --  refusera.
        'ctPossibles', coalesce((
          select jsonb_agg(jsonb_build_object(
            'numero',     e.numero,
            'capaciteId', m.capacite_id,
            'nom',        c.nom,
            'type',       c.type,
            'puissance',  c.puissance
          ) order by e.numero)
          from ct_espece e
          join ct m on m.numero = e.numero
          join capacite c on c.id = m.capacite_id
          join sac s on s.objet_id = m.objet_id
                    and s.joueur_id = v_joueur
                    and s.quantite > 0
         where e.espece_id = k.espece_id
           and not exists (
             select 1 from pokemon_capacite pc
              where pc.pokemon_id = k.id and pc.capacite_id = m.capacite_id
           )
        ), '[]'::jsonb)
      ) order by
        case k.emplacement when 'equipe' then 0 else 1 end,
        k.boite_no,
        k.position nulls last)
      from pokemon k where k.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  LA PENSION. Ce que le dépôt doit dire, et rien de plus : quel
    --  pokémon, chez qui, depuis quand, pour combien.
    'pension', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',            s.id,
        'pokemonId',     s.pokemon_id,
        'gerantId',      s.gerant_id,
        'deposeLe',      s.depose_le,
        'niveauAuDepot', s.niveau_au_depot,
        'tarif',         s.tarif
      ) order by s.depose_le)
      from pension s
       where s.joueur_id = v_joueur and s.recupere_le is null
    ), '[]'::jsonb),

    'badges', coalesce((
      select jsonb_agg(jsonb_build_object('arene', b.arene, 'obtenuLe', b.obtenu_le)
             order by b.obtenu_le)
      from badge b where b.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  LE SAC. La note l'appelle `inventaire` ; c'est la table `sac`,
    --  sous un autre nom.
    --
    --  Les lignes à zéro ne sortent pas : un objet entièrement dépensé
    --  n'est plus dans le sac, et le laisser à 0 afficherait une case
    --  vide que personne ne sait lire.
    'sac', coalesce((
      select jsonb_agg(jsonb_build_object('objetId', a.objet_id, 'quantite', a.quantite)
             order by a.objet_id)
      from sac a where a.joueur_id = v_joueur and a.quantite > 0
    ), '[]'::jsonb),

    'pokedex', coalesce((
      select jsonb_agg(jsonb_build_object(
        'especeId',  d.espece_id,
        'croiseLe',  d.croise_le,
        'attrapeLe', d.attrape_le,
        'fois',      d.fois
      ) order by d.espece_id)
      from pokedex d where d.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  ── CE QUI A REÇU UNE RÉPONSE (0109) ─────────────────────────
    --
    --  « un bloc de notif si quelqu'un a répondu a ma fiche de liens,
    --  à mon rp » — 3 décembre.
    --
    --  POURQUOI ICI, ET PAS PAR UNE LECTURE DE `rp`. Le navigateur lit
    --  déjà cette table pour l'onglet « Mes RP », mais SEULEMENT quand
    --  on clique dessus : la note de la maquette dit « un seul appel
    --  au chargement », et c'est ce qui rend le carnet instantané. Le
    --  Dashboard est la page d'arrivée ; y annoncer les réponses
    --  demandait cinq requêtes de plus avant le premier pixel, ou
    --  celle-ci, qui n'en demande aucune.
    --
    --  CE QU'ON FILTRE ICI, ET CE QU'ON LAISSE AU NAVIGATEUR. Ici, ce
    --  qui ne dépend que de la base : un sujet où personne n'a écrit
    --  n'est pas une réponse, et un RP rangé en prévu, en pause ou
    --  clôturé ne se rappelle pas à nous — c'est la règle de
    --  `etatVu`, et c'est ce que le joueur a voulu en le rangeant là.
    --
    --  LA FICHE DE LIENS ÉCHAPPE À CES ÉTATS. Personne n'écrit dans sa
    --  propre fiche : elle serait vue « solo » et une réponse y
    --  passerait sous silence.
    --
    --  « EST-CE MOI QUI AI ÉCRIT ? » RESTE AU NAVIGATEUR, et il le
    --  faut : `joueur.pseudo` est le nom du jour de la liaison, jamais
    --  relu (13 novembre), et comparer avec lui annoncerait à une
    --  personne qui a changé de pseudo toutes ses propres réponses.
    --  La page, elle, connaît le nom d'aujourd'hui.
    --
    --  TRENTE AU PLUS : un bloc d'annonces n'est pas un tableau, et
    --  celui qui en montre cinquante ne se lit plus.
    'reponses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'sujetId',        p.sujet_id,
        'titre',          p.titre,
        'forumId',        p.forum_id,
        'dernierLe',      p.dernier_le,
        'dernierAuteur',  p.dernier_auteur,
        'dernierMessage', p.dernier_message,
        'etat',           p.etat
      ) order by p.dernier_le desc nulls last)
      from (
        select r.sujet_id, r.titre, r.forum_id, r.dernier_le,
               r.dernier_auteur, r.dernier_message, r.etat
          from rp r
         where r.joueur_id = v_joueur
           and coalesce(r.dernier_auteur, '') <> ''
           and (r.forum_id = 78
                or coalesce(r.etat, 'en-cours')
                   not in ('prevu', 'en-pause', 'cloture', 'solo'))
         order by r.dernier_le desc nulls last
         limit 30
      ) p
    ), '[]'::jsonb),

    --  LE DERNIER JET RESTE RENDU, MÊME SI LE CARNET NE L'AFFICHE PLUS.
    --  « Retire ceci : Le dernier jet » — 1er décembre — a retiré le
    --  BLOC de la page, pas la preuve : « vérifier un jet » rejoue
    --  toujours n'importe quel code, et le contrat de `carnet()` le
    --  vérifie. Enlever la clé ici casserait ce test pour un gain nul.
    'dernierJet', (
      select jsonb_build_object(
        'messageId', r.message_id,
        'sujetId',   r.sujet_id,
        'type',      r.type,
        'charge',    r.charge,
        'code',      r.code,
        'creeLe',    r.cree_le
      )
      from registre r
       where r.joueur_id = v_joueur
       order by r.cree_le desc, r.message_id desc
       limit 1
    )
  );
end $$ language plpgsql security definer set search_path = public;

--  LES MÊMES DROITS, REPOSÉS : `create or replace` les garde, mais les
--  réécrire rend la migration lisible seule et rejouable sur une base
--  neuve dans n'importe quel ordre.
revoke all on function carnet_interieur(uuid) from public;
revoke all on function carnet_interieur(uuid) from anon, authenticated;
grant execute on function carnet_interieur(uuid) to service_role;

comment on function carnet_interieur(uuid) is
  'Le carnet entier, à partir du seul identifiant de joueur : dresseur '
  '(avatar compris depuis la 0084), équipe et boîtes AVEC leurs quatre '
  'capacités, ce qui attend une place et les CT du sac qu''on peut leur '
  'donner (0091), le nombre de boîtes (0119), pension, badges, sac, Pokédex, les sujets qui ont reçu '
  'une réponse (0109) et dernier jet. Fermée à anon et authenticated — '
  'ce sont carnet(cle) et carnet_du_compte qui décident qui a le droit.';

notify pgrst, 'reload schema';

-- ── 5 · trier les boîtes ───────────────────────────────────────────
--
--  `p` : { joueurId, ordre, boite }
--    ordre : 'pokedex' | 'nom' | 'niveau' | 'type' | 'date'
--    boite : un numéro pour trier cette boîte seule, absent ou null
--            pour toutes (elles se remplissent alors dans l'ordre).
--
--  UN POKÉMON EN PENSION NE BOUGE PAS, comme dans `ranger` : sa case
--  reste à lui, et les autres se rangent autour.
--
--  LES PLACES PASSENT PAR NULL avant d'être reposées : l'index unique
--  des cases refuserait sinon deux Pokémon un instant sur la même.

create or replace function trier_les_boites(p jsonb)
returns jsonb as $$
declare
  v_joueur uuid     := (p ->> 'joueurId')::uuid;
  v_ordre  text     := coalesce(p ->> 'ordre', 'pokedex');
  v_boite  smallint := nullif(p ->> 'boite', '')::smallint;
  v_max    smallint;
  v_de     smallint;
  v_a      smallint;
  v_combien integer;
  v_ids    uuid[];
begin
  if v_joueur is null or v_joueur not in (select mes_joueurs()) then
    raise exception 'PAS_TON_JOUEUR';
  end if;
  if v_ordre not in ('pokedex', 'nom', 'niveau', 'type', 'date') then
    raise exception 'ORDRE_INCONNU';
  end if;
  select j.boites into v_max from joueur j where j.id = v_joueur;
  if v_boite is not null and (v_boite < 1 or v_boite > v_max) then
    raise exception 'BOITE_INCONNUE';
  end if;
  v_de := coalesce(v_boite, 1);
  v_a  := coalesce(v_boite, v_max);

  select coalesce(array_agg(k.id order by
           case v_ordre
             when 'pokedex' then lpad(k.espece_id::text, 6, '0')
             when 'nom'     then lower(coalesce(nullif(trim(k.surnom), ''), e.nom_fr))
             when 'niveau'  then lpad((1000 - k.niveau)::text, 4, '0')
             when 'type'    then coalesce(e.types[1], '') || '|' || lpad(k.espece_id::text, 6, '0')
             when 'date'    then to_char(k.capture_le, 'YYYYMMDDHH24MISSUS')
           end,
           k.espece_id, k.niveau desc, k.capture_le, k.id), '{}')
    into v_ids
    from pokemon k
    join espece e on e.id = k.espece_id
   where k.joueur_id = v_joueur
     and k.emplacement = 'boite'
     and k.boite_no between v_de and v_a
     and not exists (
       select 1 from pension s where s.pokemon_id = k.id and s.recupere_le is null
     );
  v_combien := cardinality(v_ids);

  update pokemon set position = null where id = any (v_ids);

  with cases as (
    select b::smallint as boite, c::smallint as place,
           row_number() over (order by b, c) as rang
      from generate_series(v_de::int, v_a::int) b
     cross join generate_series(1, cases_par_boite()::int) c
     where not exists (
       select 1 from pokemon k
        where k.joueur_id = v_joueur and k.emplacement = 'boite'
          and k.boite_no = b and k.position = c
     )
  ),
  ordre as (
    select t.id, t.rang from unnest(v_ids) with ordinality as t(id, rang)
  )
  update pokemon k
     set boite_no = cs.boite, position = cs.place
    from ordre o
    join cases cs on cs.rang = o.rang
   where k.id = o.id;

  --  LES NOUVELLES PLACES REVIENNENT AVEC LA RÉPONSE : le carnet les
  --  applique sans relire tout le carnet.
  return jsonb_build_object(
    'tries', v_combien, 'ordre', v_ordre, 'boite', v_boite,
    'places', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', k.id, 'boite', k.boite_no, 'place', k.position
      ) order by k.boite_no, k.position)
        from pokemon k where k.id = any (v_ids)
    ), '[]'::jsonb)
  );
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function trier_les_boites(jsonb) from public;
revoke all on function trier_les_boites(jsonb) from anon;
grant execute on function trier_les_boites(jsonb) to authenticated, service_role;

comment on function trier_les_boites(jsonb) is
  'Range les boîtes d''un joueur dans un ordre (pokedex, nom, niveau, type, '
  'date), une boîte ou toutes ; les Pokémon en pension gardent leur case (0134).';
