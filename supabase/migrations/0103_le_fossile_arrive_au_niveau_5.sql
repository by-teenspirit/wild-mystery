-- ════════════════════════════════════════════════════════════════════
--  0103 — le fossile arrive au niveau 5, dans l'équipe, avec son sexe
--
--  « Le fossile est niveau 5. Il est ajouté au pokédex et à l'équipe ou
--  aux boîtes si l'équipe est pleine. Tu lanceras ce qui faut pour
--  déterminer le sexe et si le pokémon est chromatique ou non. »
--  — 3 décembre 2026.
--
--  ── TROIS CHOSES QUE LA 0013 FAISAIT AUTREMENT ──────────────────────
--
--  1. LE NIVEAU ÉTAIT 15, écrit en dur. C'est 5, comme le starter —
--     et pour la même raison : un fossile sort du laboratoire, il n'a
--     pas d'histoire derrière lui.
--
--  2. IL ARRIVAIT TOUJOURS EN BOÎTE. Il entre maintenant dans
--     l'ÉQUIPE s'il y reste une place, et en boîte sinon. C'est le
--     geste qu'on attend d'un pokémon qu'on vient de réveiller : on va
--     le montrer, pas le ranger.
--
--  3. IL N'AVAIT NI SEXE NI ÉCLAT. Les deux arrivent dans l'appel, et
--     ne sont PAS tirés ici — c'est la même règle que la capture
--     depuis la 0086 : le tirage vit dans le domaine
--     (`src/domaine/rencontre.ts`), où il est testé et où la graine
--     est reproductible. Un `random()` en SQL ferait un second
--     générateur, qu'aucun essai ne surveille.
--
--  ── CE QUI NE CHANGE PAS, ET D'OÙ ON PART ───────────────────────────
--
--  CETTE MIGRATION PART DE LA 0017, pas de la 0013. Les deux
--  définissent `rendre_fossile`, et une première version de ce
--  fichier a repris le corps de la 0013 : le tirage de l'espèce y est
--  encore `order by random()`, que la 0016 avait justement remplacé
--  par `order by fe.espece_id` — « le seul hasard du jeu qui ne se
--  rejouait pas ». La suite pgTAP l'a dit tout de suite, et c'est à
--  ça qu'elle sert.
--
--  TIENNENT DONC, TELS QUELS : le verdict gardé et rejoué à
--  l'identique (0017), les deux refus de la 0013 — fossile absent du
--  sac, fossile sans espèce rattachée —, et le tirage déterministe de
--  la 0016.
-- ════════════════════════════════════════════════════════════════════

create or replace function rendre_fossile(p jsonb) returns jsonb as $$
declare
  v_analyse uuid := (p->>'analyseId')::uuid;
  a         record;
  esp       record;
  reste     integer;
  v         jsonb;
  --  ── LES TROIS DE LA 0103 ─────────────────────────────────────────
  --
  --  `sexe` et `chromatique` VIENNENT DE L'APPELANT, comme pour une
  --  capture depuis la 0086 : le tirage vit dans le domaine
  --  (`src/domaine/rencontre.ts`), où il est testé et où la graine est
  --  reproductible. Un `random()` de plus en SQL ferait un second
  --  générateur que rien ne surveille — et c'est exactement la faute
  --  que la 0016 a réparée sur le tirage de l'espèce.
  v_sexe    text    := case
                         when p->>'sexe' in ('m', 'f') then p->>'sexe'
                         else 'inconnu'
                       end;
  v_chroma  boolean := coalesce((p->>'chromatique')::boolean, false);
  v_place   smallint;
  v_pokemon uuid;
begin
  if v_analyse is null then
    raise exception 'rendre_fossile : analyseId manquant dans %', p::text;
  end if;

  --  ── LE VERDICT DÉJÀ RENDU EST RENDU À L'IDENTIQUE ────────────────
  --  C'est ce qui rend l'annonce repassable sans danger. Voir l'en-tête.
  select verdict into v from analyse_fossile where id = v_analyse;
  if v is not null then
    return v || jsonb_build_object('deja', true);
  end if;

  select * into a from analyse_fossile
   where id = v_analyse and etat = 'en_attente' for update;
  if not found then
    --  L'IMPOSSIBLE LÈVE (règle de 0013). Une analyse introuvable n'est
    --  pas un refus qu'on écrit : il n'y a pas de ligne où l'écrire.
    --  Une analyse déjà rendue AVANT cette migration — donc sans
    --  verdict gardé — tombe ici aussi, et c'est juste : la table n'en
    --  contient aucune, et en inventer un serait mentir.
    raise exception 'ANALYSE_INTROUVABLE %', v_analyse;
  end if;

  select quantite into reste from sac
   where joueur_id = a.joueur_id and objet_id = a.objet_id for update;
  if coalesce(reste, 0) < 1 then
    --  LE REFUS EST ÉCRIT, ET IL SURVIT : on rend, on ne lève pas.
    v := jsonb_build_object(
      'etat', 'refusee',
      'analyseId', v_analyse,
      'motif', 'FOSSILE_ABSENT',
      'detail', 'Ce fossile n''est plus dans ton sac.');
    update analyse_fossile set etat = 'refusee', verdict = v where id = v_analyse;
    return v || jsonb_build_object('deja', false);
  end if;

  select e.* into esp from fossile_espece fe
    join espece e on e.id = fe.espece_id
   where fe.objet_id = a.objet_id
   order by fe.espece_id limit 1;
  if not found then
    --  PAS LA FAUTE DU JOUEUR : c'est une donnée qui manque de notre
    --  côté. On ne marque donc pas l'analyse refusée — et ON NE GARDE
    --  PAS DE VERDICT : elle se rejouera le jour où la ligne existera,
    --  et rien n'a été consommé.
    return jsonb_build_object(
      'etat', 'impossible',
      'analyseId', v_analyse,
      'motif', 'FOSSILE_SANS_ESPECE',
      'detail', 'Aucune espèce n''est encore rattachée à ce fossile.');
  end if;

  update sac set quantite = quantite - 1
   where joueur_id = a.joueur_id and objet_id = a.objet_id;

  --  ── LA PREMIÈRE PLACE LIBRE DE L'ÉQUIPE, 0103 ──────────────────
  --
  --  « Il est ajouté au pokédex et à l'équipe ou aux boîtes si
  --  l'équipe est pleine. » C'est le geste qu'on attend d'un pokémon
  --  qu'on vient de réveiller : on va le montrer, pas le ranger.
  --
  --  `generate_series` ET PAS `max(position) + 1` : une équipe où l'on
  --  a relâché le numéro 3 a un TROU, et compter à partir du maximum
  --  le sauterait — on se retrouverait avec cinq pokémon et un
  --  septième rang, que l'index unique de la 0001 refuse.
  select min(n) into v_place
    from generate_series(1, 6) as n
   where not exists (
     select 1 from pokemon k
      where k.joueur_id = a.joueur_id
        and k.emplacement = 'equipe'
        and k.position = n
   );

  --  NIVEAU 5, ET PLUS 15 : « Le fossile est niveau 5. » Comme le
  --  starter, et pour la même raison — il sort du laboratoire, il n'a
  --  pas d'histoire derrière lui.
  insert into pokemon (
    joueur_id, espece_id, niveau, xp, emplacement, position, sexe, chromatique
  )
  values (
    a.joueur_id, esp.id, 5, seuil(5::smallint),
    case when v_place is null then 'boite' else 'equipe' end,
    v_place, v_sexe, v_chroma
  )
  returning id into v_pokemon;

  --  SES QUATRE CAPACITÉS, comme le starter de la 0079 : sans elles il
  --  ne peut pas se battre, et il arrive dans l'équipe.
  perform poser_les_capacites(v_pokemon);

  insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
  values (a.joueur_id, esp.id, now(), now())
      on conflict (joueur_id, espece_id) do update
         set attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);

  --  CE QUE LE MESSAGE DU MAÎTRE DU JEU DOIT DIRE : où il est allé,
  --  son sexe, son éclat. Sans ça la relève devrait relire la ligne
  --  qu'elle vient d'écrire pour composer sa phrase — et ce verdict
  --  est GARDÉ (0017), donc il doit être complet du premier coup.
  v := jsonb_build_object(
    'etat', 'rendue',
    'analyseId', v_analyse,
    'especeId', esp.id,
    'espece', esp.nom_fr,
    'pokemonId', v_pokemon,
    'niveau', 5,
    'sexe', v_sexe,
    'chromatique', v_chroma,
    'ou', case when v_place is null then 'boite' else 'equipe' end,
    'place', v_place);

  update analyse_fossile
     set etat = 'rendue', espece_obtenue = esp.id, verdict = v
   where id = v_analyse;

  return v || jsonb_build_object('deja', false);
end $$ language plpgsql security definer;

revoke all on function rendre_fossile(jsonb) from public, anon, authenticated;
grant execute on function rendre_fossile(jsonb) to service_role;
