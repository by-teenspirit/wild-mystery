-- ════════════════════════════════════════════════════════════════════
--  0184 · Les objectifs communs des paliers se comptent
--
--  « on aimerait aussi réviser les missions communes des paliers qu'on
--  trouve bien trop simples. Monter d'un palier doit rester difficile »,
--  « quand on fait des rps solos de 300 mots, on peut parfois en
--  enchaîner 10 dans la journée », puis « on change que les objectifs
--  communs, pas le reste — vérifie que tout soit vérifiable » — 27
--  décembre 2026.
--
--  Les quatre objectifs communs (data/arbre.json) deviennent :
--    · clôturer des RP sur 10, puis 30 jours différents  → `jours_de_rp`
--    · capturer 15, puis 50 espèces différentes         → `especes_attrapees` (0179)
--    · avoir un Pokémon niveau 25, puis 45               → `niveau_max`
--    · visiter les 6 zones du palier 1, puis les 12 des
--      paliers 1 et 2                                    → `zones_visitees`
--
--  `mesures_du_joueur` en comptait une ; elle gagne les trois autres.
--  Comme la 0181, on relit la définition en place et on insère trois
--  lignes à trois endroits, plutôt que de recopier la fonction : s'il
--  manque un repère, on s'arrête.
-- ════════════════════════════════════════════════════════════════════

do $migration$
declare
  v_def text := pg_get_functiondef('mesures_du_joueur(uuid, integer)'::regprocedure);
  v_reperes constant text[] := array[
    --  1 · le plus haut niveau, avec les dix seuils de niveau
    $m$      'pokemon_niveau_15', count(*) filter (where niveau >= 15),$m$,
    --  2 · les jours de clôture, avec les RP
    $m$    --  Les gens avec qui il a écrit, lui excepté.$m$,
    --  3 · les zones visitées, avec les lieux
    $m$      'villes',         count(*) filter (where l.groupe = 'ville'    and l.visite)$m$
  ];
  v_ajouts constant text[] := array[
    $m$      --  LE PLUS HAUT NIVEAU DE SES POKÉMON (0184) : « avoir un
      --  Pokémon niveau 25 », puis 45.
      'niveau_max', coalesce(max(niveau), 0),
      'pokemon_niveau_15', count(*) filter (where niveau >= 15),$m$,
    $m$    --  LES JOURS OÙ IL A CLÔTURÉ UN RP (0184), à l'heure de Paris :
    --  dix RP solos clôturés le même jour comptent pour un.
    'jours_de_rp', (
      select count(distinct (c.clos_le at time zone 'Europe/Paris')::date)
        from rp r join cloture c on c.sujet_id = r.sujet_id
       where r.joueur_id = p_joueur
    ),
    --  Les gens avec qui il a écrit, lui excepté.$m$,
    $m$      'villes',         count(*) filter (where l.groupe = 'ville'    and l.visite),
      --  TOUTES LES ZONES SAUVAGES VISITÉES, paliers confondus (0184).
      'zones_visitees', count(*) filter (where l.groupe like 'palier-%' and l.visite)$m$
  ];
  i int;
begin
  --  DÉJÀ PASSÉE : on la laisse.
  if position('''jours_de_rp''' in v_def) > 0 then
    return;
  end if;
  for i in 1 .. array_length(v_reperes, 1) loop
    if (length(v_def) - length(replace(v_def, v_reperes[i], ''))) <> length(v_reperes[i]) then
      raise exception 'MESURES_DU_JOUEUR_A_CHANGE : le repère % n''est pas où on l''attend', i;
    end if;
    v_def := replace(v_def, v_reperes[i], v_ajouts[i]);
  end loop;
  execute v_def;
end
$migration$;
