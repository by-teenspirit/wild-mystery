-- ════════════════════════════════════════════════════════════════════
--  0124 — une boîte qui se nomme
--
--  « Si mon équipe était pleine, alors il est allé dans quelle boîte ? »
--  — Callista, 16 décembre.
--
--  ── LA RÉPONSE ÉTAIT : DANS AUCUNE ──────────────────────────────────
--
--  La carte ne nommait pas la boîte parce que PERSONNE N'EN CHOISISSAIT
--  UNE. `rendre_fossile` cherche une place dans l'équipe, et quand
--  elle n'en trouve pas :
--
--      emplacement = 'boite'
--      position    = v_place   -- c'est-à-dire NULL
--      boite_no    -- jamais écrit, donc le défaut : 1
--
--  Le pokémon atterrit donc en boîte 1, SANS CASE.
--
--  ── ET C'EST PIRE QUE MOCHE, C'EST INVISIBLE ────────────────────────
--
--  Le schéma le tolère exprès : `position` est nullable, et l'index
--  `pokemon_case_de_boite` est partiel — `where … and position is not
--  null`. Rien ne crie.
--
--  Mais la grille du carnet dessine ses trente cases et cherche, pour
--  chacune, le pokémon dont la place vaut ce numéro. Une place NULL ne
--  vaut aucun numéro : LE POKÉMON N'EST DANS AUCUNE CASE. Pendant ce
--  temps le compteur de remplissage, lui, compte par boîte sans
--  regarder la place — il affiche donc « 1 / 30 » au-dessus d'une
--  grille de trente cases vides.
--
--  Un joueur verrait un pokémon compté, impossible à voir, impossible à
--  glisser, et impossible à sortir. Le seul moyen de le récupérer
--  serait une requête à la main dans la base.
--
--  ── POURQUOI ÇA N'A JAMAIS ÉTÉ VU ───────────────────────────────────
--
--  Il faut une équipe PLEINE pour y tomber — six pokémons — et aucun
--  joueur n'en a six aujourd'hui. Le chemin existe depuis la 0103 et
--  n'a jamais été emprunté. C'est la question de Callista qui l'a
--  ouvert, pas une panne.
--
--  ── LA RÉPARATION ───────────────────────────────────────────────────
--
--  Une fonction qui choisit vraiment une case, et les deux chemins qui
--  s'en servent — le fossile, et le filet de `ranger`.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · la première case libre ──────────────────────────────────────
--
--  ELLE REND LES DEUX NOMBRES ENSEMBLE, parce qu'ils ne se décident pas
--  séparément : la case 12 n'existe que dans une boîte donnée.
--
--  L'ORDRE DE REMPLISSAGE EST CELUI QU'ON ATTEND — boîte 1 case 1, puis
--  case 2, et on passe à la boîte 2 quand la 1 est pleine. C'est le
--  même que `premiereBoiteAvecDeLaPlace` côté navigateur.
--
--  ELLE S'ARRÊTE À `joueur.boites`, pas à 32 : la contrainte de colonne
--  borne à 32 pour que la 0119 n'ait pas à réécrire les anciennes
--  lignes, mais le nombre de boîtes d'un joueur est dans sa fiche. La
--  0119 a déjà tranché : « une seule limite dans la base, et c'est
--  celle-là ».
--
--  `null` QUAND TOUT EST PLEIN. Quinze boîtes de trente font quatre
--  cent cinquante places ; si elles sont toutes prises, c'est à
--  l'appelant de décider quoi dire — pas à cette fonction d'inventer
--  une trente-troisième boîte.
--  `case_no` ET PAS `position` : `position` est un mot réservé de
--  PostgreSQL, et il ne passe pas dans une liste de colonnes de
--  `returns table` — « syntax error at or near "position" ». On peut
--  le mettre entre guillemets ; le renommer est plus franc, et la
--  colonne de `pokemon` garde son nom.
create or replace function premiere_case_libre(p_joueur uuid)
returns table (boite_no smallint, case_no smallint) as $$
  select b.n::smallint, c.n::smallint
    from generate_series(1, (select j.boites from joueur j where j.id = p_joueur)) as b(n)
   cross join generate_series(1, 30) as c(n)
   where not exists (
     select 1 from pokemon k
      where k.joueur_id = p_joueur
        and k.emplacement = 'boite'
        and k.boite_no = b.n
        and k.position = c.n
   )
   order by b.n, c.n
   limit 1;
$$ language sql stable;

revoke all on function premiere_case_libre(uuid) from public;

comment on function premiere_case_libre(uuid) is
  'La première case libre des boîtes d''un joueur, boîte puis case, '
  'dans l''ordre de remplissage attendu. NULL si tout est plein. '
  'S''arrête à joueur.boites et pas à 32 (0124).';

-- ── 2 · le fossile pose vraiment son pokémon ────────────────────────
--
--  ON NE RÉÉCRIT PAS `rendre_fossile` EN ENTIER. Elle fait quinze
--  choses, et quatorze sont justes ; la 0107 est sa dernière version et
--  c'est d'elle qu'on repart. Seules changent la pose et ce que le
--  verdict rend.
--
--  VÉRIFIER QUELLE MIGRATION L'A RÉÉCRITE EN DERNIER avant de la
--  reprendre : c'est la leçon du 14 décembre, où `rendre_pension` a été
--  reprise depuis la 0065 au lieu de la 0108 et a perdu la résolution
--  du dépôt par le sujet. Ici : 0103, puis 0105, puis 0107. C'est la
--  0107.
create or replace function rendre_fossile(p jsonb) returns jsonb as $$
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
    boite_no, sexe, chromatique, talent_id
  )
  values (
    a.joueur_id, esp.id, 5, seuil(5::smallint),
    case when v_place is null then 'boite' else 'equipe' end,
    coalesce(v_place, v_case),
    coalesce(v_boite, 1), v_sexe, v_chroma, v_talent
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
end $$ language plpgsql security definer;

comment on function rendre_fossile(jsonb) is
  'Rend un fossile analysé. Quand l''équipe est pleine, CHOISIT une '
  'case de boîte au lieu d''en laisser une NULL, et met la boîte dans '
  'le verdict pour que la carte la nomme. Refuse quand tout est plein '
  'plutôt que de poser un pokémon nulle part (0124).';
