--  0127 · Le sexe sort pour la carte du dépôt
--
--  « Affiche plutôt la carte comme pour quand on reçoit un fossile :
--  nom en avant, niveau actuel, sexe, surnom » — 18 décembre.
--
--  LE SEXE NE SORTAIT NULLE PART côté navigateur. `ma_pension` rendait
--  l'identifiant, l'espèce, le surnom, le niveau et l'emplacement, et
--  s'arrêtait là. La planche ne pouvait donc pas l'écrire dans le
--  marqueur, et l'encart ne pouvait pas le montrer.
--
--  POURQUOI IL DOIT PASSER PAR LE MARQUEUR. L'encart du message est
--  dessiné chez TOUS ceux qui lisent le sujet. Un visiteur n'a pas le
--  droit d'interroger la base sur la boîte de quelqu'un d'autre — et
--  c'est bien ainsi. Ce qui doit s'afficher chez lui doit donc voyager
--  AVEC le message.
--
--  `m`, `f` OU `inconnu`, les trois valeurs de la 0001. La couche
--  navigateur ne montre un symbole que pour les deux premières : une
--  carte qui afficherait « inconnu » en toutes lettres dirait une
--  absence là où il n'y a rien à dire.
--
--  LE RESTE DE LA FONCTION EST REPRIS DE LA 0126 SANS UNE AUTRE
--  MODIFICATION — extrait par script plutôt que retapé, pour la même
--  raison que la fois d'avant : une faute de recopie dans cent lignes
--  de SQL ne se verrait pas à la relecture.

create or replace function ma_pension(p jsonb)
returns jsonb as $$
declare
  v_sujet integer := (p->>'sujetId')::integer;
  v_moi   uuid    := joueur_courant();
  v_g     pension_gerance%rowtype;
  v_pas   integer;
begin
  if v_moi is null then
    return jsonb_build_object('aConfier', '[]'::jsonb, 'sejours', '[]'::jsonb);
  end if;

  select * into v_g from pension_gerance
   where sujet_id = v_sujet and fermee_le is null;
  v_pas := pension_jours_par_niveau(v_g.gerant_id);

  return jsonb_build_object(
    --  ── CE QU'ON PEUT CONFIER ─────────────────────────────────────
    --
    --  L'ÉQUIPE ET LES BOÎTES ENSEMBLE, dans une seule liste : c'est
    --  une planche de Pokémon, pas deux. `ou` dit d'où il vient pour
    --  que la planche puisse le ranger sous le bon titre.
    --
    --  CE QUI NE PEUT PAS PARTIR EST QUAND MÊME RENDU, avec sa raison.
    --  Un Pokémon qui disparaît de la liste fait chercher ; un Pokémon
    --  grisé qui dit « il est au combat » répond tout de suite.
    'aConfier', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',        k.id,
        'especeId',  k.espece_id,
        'surnom',    k.surnom,
        'niveau',    k.niveau,
        --  ── LE SEXE, POUR LA CARTE DU MESSAGE (0127) ──────────────
        --
        --  « Affiche plutôt la carte comme pour quand on reçoit un
        --  fossile : nom en avant, niveau actuel, sexe, surnom » —
        --  18 décembre. Le sexe ne sortait d'ici pour personne, donc
        --  la planche ne pouvait pas l'écrire dans le marqueur, donc
        --  l'encart ne pouvait pas le montrer.
        --
        --  IL VA DANS LE MARQUEUR, et c'est pour ça qu'il faut qu'il
        --  sorte : l'encart se dessine chez TOUS ceux qui lisent le
        --  sujet, et un visiteur n'a pas le droit d'interroger la
        --  boîte de l'auteur.
        'sexe',      k.sexe,
        'ou',        k.emplacement,
        'boite',     case when k.emplacement = 'boite' then k.boite_no else 0 end,
        'place',     k.position,
        'empeche',   case
          when exists (select 1 from combat
                        where etat = 'ouvert'
                          and (pokemon_id = k.id or adverse_pokemon_id = k.id))
            then 'EN_COMBAT'
          else null
        end
      ) order by
        --  L'ÉQUIPE D'ABORD, puis les boîtes dans l'ordre : c'est
        --  celui du carnet, et un joueur ne doit pas apprendre deux
        --  rangements pour les mêmes Pokémon.
        case when k.emplacement = 'equipe' then 0 else 1 end,
        k.boite_no, k.position, k.id)
      from pokemon k
      where k.joueur_id = v_moi
        and k.emplacement in ('equipe', 'boite')
    ), '[]'::jsonb),

    --  ── LES SÉJOURS EN COURS, ICI OU AILLEURS ─────────────────────
    --
    --  TOUS, pas seulement ceux de ce sujet : le plafond de deux se
    --  compte toutes pensions confondues, et un joueur qui ne voit pas
    --  son dépôt chez un autre gérant ne comprend pas pourquoi on lui
    --  refuse le troisième.
    --
    --  `reprenableIci` DIT LESQUELS CE SUJET PEUT RENDRE. On reprend
    --  son Pokémon là où on l'a laissé.
    'sejours', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pensionId',  d.id,
        'pokemonId',  d.pokemon_id,
        'especeId',   k.espece_id,
        'surnom',     k.surnom,
        'niveau',     k.niveau,
        'tarif',      d.tarif,
        'publique',   d.gerant_id is null,
        'gerant',     (select pseudo from joueur where id = d.gerant_id),
        'accepte',    d.accepte_le is not null,
        --  LES JOURS ET LES NIVEAUX, exactement comme `rendre_pension`
        --  les comptera. Deux arithmétiques pour le même chiffre
        --  finiraient par donner deux chiffres.
        'jours',      case when d.accepte_le is null then 0
                      else greatest(0, (now()::date - d.accepte_le::date)) end,
        'niveaux',    case when d.accepte_le is null then 0
                      else least(pension_plafond(),
                        greatest(0, (now()::date - d.accepte_le::date))
                        / pension_jours_par_niveau(d.gerant_id)) end,
        'reprenableIci', d.sujet_id = v_sujet
      ) order by d.depose_le)
      from pension d
      join pokemon k on k.id = d.pokemon_id
      where d.joueur_id = v_moi and d.recupere_le is null
    ), '[]'::jsonb),

    --  LE RYTHME DE CETTE PENSION, pour que la planche puisse dire
    --  « un niveau tous les dix jours » sans le recopier du texte.
    'joursParNiveau', v_pas,
    'tarif', v_g.tarif,
    'plafond', pension_plafond(),

    --  ── CE QUE LA PLANCHE DOIT SAVOIR POUR BORNER SON CHOIX (0126) ──
    --
    --  `plafond` CI-DESSUS EST CELUI DES NIVEAUX D'UN SÉJOUR — dix. Le
    --  nom était déjà pris quand le plafond du NOMBRE de dépôts a eu
    --  besoin de sortir, d'où `depotsMax`, qui ne se confond avec rien.
    --
    --  `sejours` AU-DESSUS DONNE DÉJÀ LE COMPTE, toutes pensions
    --  confondues : la planche soustrait et sait combien il lui reste
    --  de places. On ne renvoie donc pas le reste tout calculé — ce
    --  serait la même donnée deux fois, et c'est le genre de paire qui
    --  finit par ne plus être d'accord.
    'depotsMax', pension_depots_max()
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function ma_pension(jsonb) from public;
grant execute on function ma_pension(jsonb) to anon, authenticated;

do $verifier$
begin
  if (ma_pension('{}'::jsonb)) is null then
    raise exception 'ma_pension ne repond plus apres la 0127';
  end if;
end
$verifier$;
