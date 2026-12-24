-- ════════════════════════════════════════════════════════════════════
--  0158 — le duel se joue avec toute l'équipe, et il n'a plus de nul
--
--  « Toute l'équipe » et « pas de match nul » — Callista, 24 décembre,
--  après l'essai de bout en bout des duels.
--
--  ── LA RÈGLE, D'APRÈS L'ANNEXE ──────────────────────────────────────
--
--  « Si l'un des adversaires se retrouve avec tous ses pokémons choisis
--  K.O, le combat est terminé. » « Il faut décider du nombre de pokémons
--  utilisés, égal entre les deux joueurs (si l'adversaire n'en a que
--  deux, on n'en choisit que deux). L'ordre d'envoi des pokémons est
--  celui de la Trainer Card et du profil. »
--
--  D'où, ici :
--
--   1. AUTANT DE CHAQUE CÔTÉ : la taille de l'équipe la plus petite, fixée
--      à l'ouverture du duel (`combat.par_camp`) ;
--   2. LES ENGAGÉS sont les premiers de l'équipe, dans l'ordre de
--      l'équipe (`duel_engages`) — le même tri que l'acceptation (0098) ;
--   3. À UN K.O., le suivant engagé encore debout entre tout seul, et
--      c'est à son dresseur de frapper (`duel_suivant`, `jouer_un_tour`).
--      Le duel ne finit que quand un côté n'a plus personne ;
--   4. UN CHANGEMENT VOLONTAIRE reste parmi les engagés ;
--   5. PLUS DE NUL. Le domaine ne le déclare plus, la base le refuse.
--
--  ── DEUX DÉFAUTS TROUVÉS EN CHEMIN ─────────────────────────────────
--
--   · `combat_tour_numero_check` (0048) bornait le numéro d'un tour à
--     CINQ — la borne du sauvage. La 0060 a ouvert le duel à trente
--     tours sur `combat`, pas sur `combat_tour` : un duel s'arrêtait au
--     sixième tour sur une erreur de contrainte. La borne du sauvage
--     reste tenue par `combat_tour_borne`, sur la ligne du combat.
--
--   · LE MESSAGE NOMMAIT LE POKÉMON D'AUJOURD'HUI. `tours_a_poster`
--     lisait les noms sur `combat`, au moment où la relève poste — donc
--     après un éventuel changement. Chaque tour garde maintenant qui
--     était sur le terrain (`combat_tour.pokemon_id`,
--     `adverse_pokemon_id`).
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · les bornes ──────────────────────────────────────────────────

alter table combat_tour drop constraint if exists combat_tour_numero_check;
alter table combat_tour add constraint combat_tour_numero_check check (numero >= 1);

alter table combat drop constraint if exists combat_tour_borne;
alter table combat add constraint combat_tour_borne check (
  (genre = 'sauvage' and tour between 0 and 5)
  or (genre = 'duel' and tour >= 0)
);

-- ── 2 · qui était sur le terrain à chaque tour ──────────────────────

alter table combat_tour
  add column if not exists pokemon_id uuid references pokemon (id) on delete set null,
  add column if not exists adverse_pokemon_id uuid references pokemon (id) on delete set null;

-- ── 3 · combien de chaque côté, fixé à l'ouverture ──────────────────

alter table combat add column if not exists par_camp smallint;

--  LE NOMBRE SE DÉCIDE AU DÉPART, comme dans l'annexe : un Pokémon
--  attrapé ailleurs pendant le duel ne fait pas grossir les équipes
--  engagées. Un déclencheur le pose à l'ouverture, quelle que soit la
--  fonction qui ouvre — `accepter_un_defi` n'a pas à être réécrite.
create or replace function combat_compter_les_engages()
  returns trigger as $$
begin
  if new.genre = 'duel' and new.par_camp is null then
    new.par_camp := least(
      (select count(*) from pokemon
        where joueur_id = new.joueur_id and emplacement = 'equipe'),
      (select count(*) from pokemon
        where joueur_id = new.adverse_joueur_id and emplacement = 'equipe')
    );
  end if;
  return new;
end $$ language plpgsql set search_path = public, extensions;

revoke all on function combat_compter_les_engages() from public, anon, authenticated;

drop trigger if exists combat_compter_les_engages on combat;
create trigger combat_compter_les_engages
  before insert on combat
  for each row execute function combat_compter_les_engages();

--  LES DUELS DÉJÀ OUVERTS ont leur nombre tout de suite.
update combat c set par_camp = least(
  (select count(*) from pokemon where joueur_id = c.joueur_id and emplacement = 'equipe'),
  (select count(*) from pokemon where joueur_id = c.adverse_joueur_id and emplacement = 'equipe')
) where c.genre = 'duel' and c.par_camp is null;

-- ── 4 · les engagés, et le suivant ──────────────────────────────────

--  LES PREMIERS DE L'ÉQUIPE, dans l'ordre de l'équipe : le tri de
--  l'acceptation (0098), pour que le premier engagé soit celui qui a
--  ouvert le duel.
create or replace function duel_engages(p_joueur uuid, p_n integer)
  returns table (id uuid, rang integer) as $$
  select pk.id,
         (row_number() over (order by pk.position asc nulls last, pk.capture_le asc))::integer
    from pokemon pk
   where pk.joueur_id = p_joueur and pk.emplacement = 'equipe'
   order by pk.position asc nulls last, pk.capture_le asc
   limit greatest(coalesce(p_n, 0), 0);
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function duel_engages(uuid, integer) from public, anon, authenticated;

--  LE SUIVANT D'UN CÔTÉ : le premier engagé qui n'est pas sur le terrain
--  et qui tient debout dans CE sujet. Les PV du sujet (0049) disent qui
--  est tombé ; un Pokémon qui n'y a pas de ligne n'a pas encore été
--  touché, il entre à son maximum.
create or replace function duel_suivant(p_combat uuid, p_cote text)
  returns table (id uuid, pv smallint, pv_max smallint, nom text, surnom text) as $$
  select pk.id,
         coalesce(ps.pv, pv_au_niveau(e.pv_base, pk.niveau))::smallint,
         pv_au_niveau(e.pv_base, pk.niveau)::smallint,
         e.nom_fr,
         pk.surnom
    from combat c
   cross join lateral duel_engages(
     case when p_cote = 'joueur' then c.joueur_id else c.adverse_joueur_id end,
     c.par_camp
   ) g
    join pokemon pk on pk.id = g.id
    join espece e on e.id = pk.espece_id
    left join pv_du_sujet ps on ps.sujet_id = c.sujet_id and ps.pokemon_id = pk.id
   where c.id = p_combat
     and pk.id is distinct from
         (case when p_cote = 'joueur' then c.pokemon_id else c.adverse_pokemon_id end)
     and coalesce(ps.pv, 1) > 0
   order by g.rang
   limit 1;
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function duel_suivant(uuid, text) from public, anon, authenticated;

-- ── 5 · le tour : le texte de la 0061, et ce qui change ─────────────
--
--  RELU EN ENTIER, comme chaque fois qu'on réécrit une fonction : les
--  gardes (paramètres, récit, fin connue, déjà joué, combat clos, tour
--  dépassé, qui a la main), l'écriture du tour, la main qui passe, les
--  PV du sujet des deux côtés. Tout est repris tel quel. S'ajoutent :
--  le refus du nul, le refus d'un remplaçant hors des engagés, le
--  suivant qui entre après un K.O., et le terrain gardé par le tour.

--  repart de la 0061
--
--  LE GARDE-FOU 56 LIT `p->'recit',` DANS LA LISTE DES VALEURS DE LA
--  0061 COMME UNE CLÉ JSON, et croit qu'elle se perd ici. Elle ne se
--  perd pas : le récit est toujours écrit dans `combat_tour.recit`, par
--  `v_recit`, qui part de `p->'recit'` (déclaré plus bas) et n'y ajoute
--  l'entrée qu'après un K.O. La ligne qui suit le lui dit.
-- retire : jouer_un_tour.recit
create or replace function jouer_un_tour(p jsonb)
returns jsonb as $$
declare
  v_combat  uuid     := (p->>'combatId')::uuid;
  v_message integer  := (p->>'messageId')::integer;
  v_numero  smallint := (p->>'numero')::smallint;
  v_demande text     := p->>'demande';
  v_pvj     smallint := (p->>'pvJoueur')::smallint;
  v_pvs     smallint := (p->>'pvSauvage')::smallint;
  v_fin     text     := nullif(p->>'fin', '');
  --  QUEL POKÉMON PORTE CES PV. Nul veut dire « celui qui se bat
  --  déjà » ; un changement de Pokémon le nomme, parce que les PV
  --  écrits sont alors ceux de l'ARRIVANT.
  v_porteur uuid     := nullif(p->>'pokemonId', '')::uuid;
  --  QUI JOUE. Facultatif pour un sauvage, exigé pour un duel.
  v_joueur  uuid     := nullif(p->>'joueurId', '')::uuid;
  v_deja    combat_tour%rowtype;
  v_c       combat%rowtype;
  v_id      uuid;
  v_suivant uuid;
  --  ── 0158 : LE SUIVANT QUI ENTRE APRÈS UN K.O. ──────────────────
  v_cote_ko  text;
  v_ent_id   uuid;
  v_ent_pv   smallint;
  v_ent_max  smallint;
  v_ent_nom  text;
  v_ent_surn text;
  v_recit    jsonb := p->'recit';
begin
  if v_combat is null or v_message is null or v_numero is null then
    raise exception 'TOUR_PARAMETRES_MANQUANTS';
  end if;
  if p->'recit' is null or p->'recit' = 'null'::jsonb then
    raise exception 'TOUR_SANS_RECIT';
  end if;
  --  `nul` S'AJOUTE AUX QUATRE (0061).
  if v_fin is not null
     and v_fin not in ('victoire', 'defaite', 'fuite', 'capture', 'nul') then
    raise exception 'FIN_INCONNUE';
  end if;

  select * into v_deja from combat_tour where message_id = v_message;
  if found then
    return jsonb_build_object(
      'tourId', v_deja.id, 'joue', false, 'numero', v_deja.numero,
      'raison', 'DEJA_JOUE'
    );
  end if;

  select * into v_c from combat where id = v_combat for update;
  if not found then
    raise exception 'COMBAT_INCONNU';
  end if;
  if v_c.etat <> 'ouvert' then
    return jsonb_build_object('joue', false, 'raison', 'COMBAT_CLOS');
  end if;
  if v_numero <> v_c.tour + 1 then
    return jsonb_build_object(
      'joue', false, 'raison', 'TOUR_DEPASSE', 'tour', v_c.tour
    );
  end if;

  --  ── L'ORDRE DES COUPS, ET IL EST TENU ICI ────────────────────────
  --
  --  `for update` deux lignes plus haut sérialise les deux messages
  --  qui arriveraient ensemble : le second lit `a_qui` DÉJÀ basculé et
  --  se fait refuser. Une garde dans la relève ne le ferait pas — elle
  --  lit plusieurs messages dans un même passage.
  if v_c.genre = 'duel' then
    if v_joueur is null then
      raise exception 'DUEL_SANS_JOUEUR';
    end if;
    if v_joueur <> v_c.a_qui then
      return jsonb_build_object(
        'joue', false, 'raison', 'PAS_TON_TOUR', 'aQui', v_c.a_qui
      );
    end if;
    --  ET `nul` NE PEUT PAS TOMBER AVANT LE PLAFOND. Une fin inventée
    --  plus tôt arrêterait un duel que personne n'a perdu.
    --  PAS DE MATCH NUL (0158) : « le duel dure jusqu'à ce qu'une
    --  équipe soit K.O. ou qu'on déclare forfait » — 24 décembre.
    if v_fin = 'nul' then
      raise exception 'PAS_DE_MATCH_NUL';
    end if;
    --  UN REMPLAÇANT VOLONTAIRE EST UN DES ENGAGÉS (0158) : autant de
    --  Pokémon de chaque côté, les premiers de l'équipe. Sans ça, le
    --  dresseur qui en a le plus en ferait entrer un de trop.
    if v_porteur is not null and v_porteur not in (
      select e.id from duel_engages(v_c.joueur_id, v_c.par_camp) e
    ) then
      return jsonb_build_object('joue', false, 'raison', 'HORS_DU_DUEL');
    end if;
    if nullif(p->>'pokemonAdverse', '')::uuid is not null
       and nullif(p->>'pokemonAdverse', '')::uuid not in (
         select e.id from duel_engages(v_c.adverse_joueur_id, v_c.par_camp) e
       ) then
      return jsonb_build_object('joue', false, 'raison', 'HORS_DU_DUEL');
    end if;

    --  ── LE K.O. N'EST PAS LA FIN S'IL RESTE QUELQU'UN (0158) ───────
    --
    --  « Toute l'équipe » — 24 décembre. Le domaine dit `victoire` ou
    --  `defaite` dès qu'un Pokémon tombe : il ne voit que les deux qui
    --  se battent. C'est ici qu'on sait qui reste. S'il reste un engagé
    --  debout du côté tombé, il entre, dans l'ordre de l'équipe, et le
    --  duel continue. Le K.O. reste dans le récit ; la fin, non.
    --
    --  SEULEMENT UNE FRAPPE QUI MET À ZÉRO. Un forfait dit aussi
    --  `victoire` ou `defaite` (`renoncer`, 0064) : celui-là est une
    --  vraie fin, et personne n'est à terre.
    if v_demande = 'attaquer'
       and ((v_fin = 'victoire' and v_pvs = 0) or (v_fin = 'defaite' and v_pvj = 0)) then
      v_cote_ko := case v_fin when 'defaite' then 'joueur' else 'adverse' end;
      select s.id, s.pv, s.pv_max, s.nom, s.surnom
        into v_ent_id, v_ent_pv, v_ent_max, v_ent_nom, v_ent_surn
        from duel_suivant(v_combat, v_cote_ko) s;
      if v_ent_id is not null then
        v_fin := null;
        v_recit := v_recit || jsonb_build_object(
          'fin', null,
          'entree', jsonb_build_object(
            'cote', v_cote_ko, 'pokemonId', v_ent_id, 'nom', v_ent_nom,
            'surnom', v_ent_surn, 'pv', v_ent_pv, 'pvMax', v_ent_max
          )
        );
      end if;
    end if;
  elsif v_fin = 'nul' then
    --  Un sauvage s'enfuit, il ne fait pas match nul.
    raise exception 'NUL_HORS_DUEL';
  end if;

  insert into combat_tour (
    combat_id, message_id, numero, demande, detail, recit,
    pv_joueur, pv_sauvage, fin
  ) values (
    v_combat, v_message, v_numero, v_demande, p->'detail', v_recit,
    v_pvj, v_pvs, v_fin
  ) returning id into v_id;

  --  LA MAIN PASSE À L'AUTRE, et seulement si le combat continue : sur
  --  une fin, `a_qui` garde sa dernière valeur. Ça se lit — « c'était
  --  à lui quand ça s'est terminé » — et une colonne qui bascule une
  --  fois de trop raconterait un tour qui n'a pas eu lieu.
  if v_c.genre = 'duel' and v_fin is null then
    v_suivant := case
      when v_c.a_qui = v_c.joueur_id then v_c.adverse_joueur_id
      else v_c.joueur_id
    end;
  else
    v_suivant := v_c.a_qui;
  end if;

  update combat
     set pv_pokemon     = v_pvj,
         pv_sauvage     = v_pvs,
         tour           = v_numero,
         --  UN CHANGEMENT DE POKÉMON CHANGE LE COMBATTANT, et son
         --  maximum avec. `coalesce` garde l'ancien quand le tour ne
         --  nomme personne.
         --
         --  ET DANS UN DUEL, LE CHANGEMENT PEUT ÊTRE DE L'AUTRE CÔTÉ :
         --  `pokemonAdverse` nomme alors l'arrivant d'en face. Les deux
         --  ne sont jamais posés ensemble — un tour est d'un joueur.
         pokemon_id     = coalesce(v_porteur, pokemon_id),
         pv_pokemon_max = coalesce(
           (p->>'pvPokemonMax')::smallint, pv_pokemon_max
         ),
         adverse_pokemon_id = coalesce(
           nullif(p->>'pokemonAdverse', '')::uuid, adverse_pokemon_id
         ),
         pv_sauvage_max = coalesce(
           (p->>'pvAdverseMax')::smallint, pv_sauvage_max
         ),
         a_qui          = v_suivant,
         etat           = coalesce(v_fin, etat),
         clos_le        = case when v_fin is null then clos_le else now() end
   where id = v_combat;

  --  ── LES PV DU SUJET, DANS LA MÊME TRANSACTION ──────────────────
  --
  --  Celui qui ENCAISSE le coup est celui qui part sur le terrain ce
  --  tour-ci : le porteur quand le tour en nomme un, sinon celui qui
  --  s'y battait déjà.
  if coalesce(v_porteur, v_c.pokemon_id) is not null then
    perform poser_les_pv(v_c.sujet_id, coalesce(v_porteur, v_c.pokemon_id), v_pvj);
  end if;

  --  ET CELUI QUI SORT GARDE LES SIENS. C'est toute la décision du
  --  18 novembre : changer ne soigne pas, et revenir ne soigne pas.
  if v_porteur is not null and v_c.pokemon_id is not null
     and v_porteur <> v_c.pokemon_id then
    perform poser_les_pv(v_c.sujet_id, v_c.pokemon_id, v_c.pv_pokemon);
  end if;

  --  ── ET LE CÔTÉ D'EN FACE, QUAND C'EN EST UN VRAI (0061) ──────────
  --
  --  Un sauvage disparaît avec son combat : ses PV n'ont aucune raison
  --  de survivre au sujet. Le Pokémon d'un joueur, lui, continue — et
  --  « ils se soignent à la clôture » (18 novembre) doit valoir pour
  --  les deux dresseurs, pas seulement pour celui qui a défié.
  if v_c.genre = 'duel' then
    if coalesce(nullif(p->>'pokemonAdverse', '')::uuid, v_c.adverse_pokemon_id)
       is not null then
      perform poser_les_pv(
        v_c.sujet_id,
        coalesce(nullif(p->>'pokemonAdverse', '')::uuid, v_c.adverse_pokemon_id),
        v_pvs
      );
    end if;
    if nullif(p->>'pokemonAdverse', '')::uuid is not null
       and v_c.adverse_pokemon_id is not null
       and nullif(p->>'pokemonAdverse', '')::uuid <> v_c.adverse_pokemon_id then
      perform poser_les_pv(v_c.sujet_id, v_c.adverse_pokemon_id, v_c.pv_sauvage);
    end if;
  end if;

  --  ── QUI ÉTAIT SUR LE TERRAIN À CE TOUR (0158) ──────────────────
  --
  --  Le message du Maître du Jeu part plus tard, au passage suivant de
  --  la relève. Il lisait les noms sur la ligne `combat`, donc sur le
  --  Pokémon qui y est À CE MOMENT-LÀ : un changement entre-temps, et la
  --  frappe nommait le nouveau. Le tour garde maintenant les siens.
  update combat_tour t
     set pokemon_id = c.pokemon_id, adverse_pokemon_id = c.adverse_pokemon_id
    from combat c
   where c.id = v_combat and t.id = v_id;

  --  ET LE SUIVANT ENTRE, APRÈS : le tour garde celui qui est tombé,
  --  à zéro, et le combat montre celui qui arrive. La main est déjà
  --  passée au côté tombé (`v_suivant`) : c'est à lui de frapper.
  if v_ent_id is not null then
    if v_cote_ko = 'joueur' then
      update combat
         set pokemon_id = v_ent_id, pv_pokemon = v_ent_pv, pv_pokemon_max = v_ent_max
       where id = v_combat;
    else
      update combat
         set adverse_pokemon_id = v_ent_id, pv_sauvage = v_ent_pv,
             pv_sauvage_max = v_ent_max
       where id = v_combat;
    end if;
  end if;

  return jsonb_build_object(
    'tourId', v_id, 'joue', true, 'numero', v_numero, 'fin', v_fin,
    'entree', case when v_ent_id is null then null
                   else v_recit->'entree' end,
    --  À QUI MAINTENANT. La relève n'en a pas besoin pour jouer, mais
    --  le message du Maître du Jeu le dit — « à toi, Erin » — et le
    --  recalculer là-bas voudrait relire la ligne.
    'aQui', v_suivant
  );
end $$ language plpgsql security definer set search_path = public, extensions;

comment on function jouer_un_tour(jsonb) is
  'Écrit un tour DÉJÀ CALCULÉ par le domaine, pose les PV et ferme sur '
  'une fin. Pour un duel, elle tient en plus l''ORDRE DES COUPS : elle '
  'exige `joueurId`, refuse qui n''a pas la main, et la fait passer '
  'dans la même transaction (0061).';

revoke all on function jouer_un_tour(jsonb) from public, anon, authenticated;
grant execute on function jouer_un_tour(jsonb) to service_role;


-- ── 6 · le message lit le terrain du tour ───────────────────────────

--  repart de la 0061
create or replace function tours_a_poster(p jsonb)
returns jsonb as $$
  select coalesce(jsonb_agg(x order by x->>'joueLe'), '[]'::jsonb)
    from (
      select jsonb_build_object(
        'tourId',    t.id,
        'combatId',  t.combat_id,
        'sujetId',   cb.sujet_id,
        'messageId', t.message_id,
        'numero',    t.numero,
        'demande',   t.demande,
        'detail',    t.detail,
        'recit',     t.recit,
        'fin',       t.fin,
        'essais',    t.carte_essais,
        --  ── QUI EST MENTIONNÉ (0158) ─────────────────────────────
        --
        --  Un duel mentionnait toujours le défieur : Erin n'était jamais
        --  prévenue que c'était à elle. LES COUPS ALTERNENT STRICTEMENT
        --  — chaque tour de duel passe la main (0061), le défieur joue
        --  le premier —, donc le numéro suffit : après un tour impair,
        --  c'est à l'autre ; après un tour pair, au défieur.
        'mentionne', case
          when cb.genre = 'duel' and t.numero % 2 = 1 then coalesce(ja.pseudo, j.pseudo)
          else j.pseudo
        end,
        --  ── CE QU'UN DUEL AJOUTE (0061) ───────────────────────────
        --
        --  LE GENRE, ET LES DEUX NOMS. Un message de combat sauvage
        --  parle à la deuxième personne — « tu attaques », « ton
        --  Pokémon » — et c'est juste : il n'a qu'un lecteur. Un tour
        --  de duel est lu par DEUX dresseurs, et « tu » n'y désigne
        --  plus personne.
        --
        --  Les deux pseudos partent donc avec le tour, et `aFrappe`
        --  dit lequel des deux vient de jouer.
        'genre',     cb.genre,
        'defieur',   j.pseudo,
        'adverse',   ja.pseudo,
        'joueLe',    t.joue_le,
        'sauvage',   jsonb_build_object(
          'especeId', es.id,
          --  LE POKÉMON D'EN FACE À CE TOUR (0158), plus celui d'aujourd'hui.
          'surnom', case when cb.genre = 'duel' then pa.surnom else null end,
          'nom',   es.nom_fr,
          'pv',    t.pv_sauvage,
          'pvMax', case
            when cb.genre = 'duel' and pa.id is distinct from cb.adverse_pokemon_id
              then pv_au_niveau(es.pv_base, pa.niveau)
            else cb.pv_sauvage_max
          end
        ),
        'combattant', case when pk.id is null then null else jsonb_build_object(
          'especeId', ep.id,
          'nom',    ep.nom_fr,
          'surnom', pk.surnom,
          'pv',     t.pv_joueur,
          'pvMax',  case
            when pk.id is distinct from cb.pokemon_id then pv_au_niveau(ep.pv_base, pk.niveau)
            else cb.pv_pokemon_max
          end
        ) end
      ) as x, t.joue_le
      from combat_tour t
      join combat cb on cb.id = t.combat_id
      join joueur  j on j.id = cb.joueur_id
      left join joueur ja on ja.id = cb.adverse_joueur_id
      --  CEUX DU TOUR D'ABORD (0158), ceux du combat pour un tour joué
      --  avant que le tour ne les garde.
      left join pokemon pa on pa.id = coalesce(t.adverse_pokemon_id, cb.adverse_pokemon_id)
      join espece es on es.id = case
        when cb.genre = 'duel' and pa.id is not null then pa.espece_id
        else cb.espece_id
      end
      left join pokemon pk on pk.id = coalesce(t.pokemon_id, cb.pokemon_id)
      left join espece  ep on ep.id = pk.espece_id
      --  ON POSTE MÊME LE TOUR QUI A FINI LE COMBAT, contrairement aux
      --  cartes de rencontre : c'est lui qui annonce la victoire. Un
      --  combat gagné sans message serait un combat qui s'arrête sans
      --  qu'on sache pourquoi.
      where t.carte_poste_le is null
      order by t.joue_le
      limit greatest(1, least(coalesce((p->>'combien')::integer, 10), 50))
    ) y;
$$ language sql stable security definer set search_path = public, extensions;

comment on function tours_a_poster(jsonb) is
  'Les tours qui attendent leur message. Pour un duel, le genre et les '
  'deux pseudos partent aussi : « tu » ne désigne personne dans un '
  'message lu par deux dresseurs (0061).';

revoke all on function tours_a_poster(jsonb) from public;
grant execute on function tours_a_poster(jsonb) to service_role;
