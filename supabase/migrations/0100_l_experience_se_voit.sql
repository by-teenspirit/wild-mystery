-- ════════════════════════════════════════════════════════════════════
--  0100 · L'expérience se voit, Pokémon par Pokémon
--
--  « Expérience : "ton pokémon +129xp" ? Et si j'ai envoyé plusieurs
--  pokémons ? Mets le sprite, le pokémon, sa jauge d'xp et s'il a prit
--  un niveau, tu l'affiches aussi. » — 3 décembre.
--
--  « Dans les deux bilans, je voudrais afficher les sprites des
--  pokémons, de ce que j'ai trouvé au sol, de ce que j'ai dans mon
--  sac, de ce que j'ai consommé. »
--
--  ── POURQUOI « TON POKÉMON » AU SINGULIER ───────────────────────────
--
--  Le registre compte l'expérience PAR IDENTIFIANT de Pokémon. Le
--  récapitulatif, lui, reçoit l'équipe sans identifiants : la 0069 les
--  avait retirés exprès — « un identifiant de Pokémon n'a rien à faire
--  dans une page publique, et le navigateur n'a besoin que de savoir
--  LEQUEL marquer ».
--
--  Il ne pouvait donc apparier personne, et il écrivait « ton Pokémon
--  +285 » — au singulier, même à trois Pokémon, et sans jamais dire
--  lequel.
--
--  LES DEUX MOITIÉS DE CE RAISONNEMENT ONT CESSÉ D'ÊTRE VRAIES.
--  `mon_sujet` n'est PAS une lecture publique : elle exige le
--  laissez-passer et ne rend que l'équipe du demandeur. Et le
--  navigateur a besoin de plus que « lequel » — il lui faut le nom, le
--  sprite, et de quoi dessiner une jauge.
--
--  ── LA COURBE RESTE DANS LA BASE ────────────────────────────────────
--
--  `seuil(n)` existe depuis la 0002, et c'est elle qui décide des
--  montées de niveau. Les deux bornes de la jauge sont donc calculées
--  ICI plutôt que recopiées : une seconde formule côté navigateur
--  finirait par ne plus dire la même chose, et une jauge qui ment est
--  pire qu'une jauge absente.
--
--  ── ET LE SLUG DES OBJETS DU SAC ────────────────────────────────────
--
--  L'image d'un objet se nomme par son slug anglais — `poke-ball.png`
--  — et `objet.slug` existe depuis le premier jour. Le rendre ici
--  évite au navigateur d'aller chercher le catalogue sur une page de
--  sujet, pour trois lignes.
--
--  ── LA FONCTION EST RECOPIÉE EN ENTIER ──────────────────────────────
--
--  `create or replace` remplace un corps, il ne le rapièce pas. C'est
--  la règle de la 0086, et ce qui change ici est marqué à chaque fois.
-- ════════════════════════════════════════════════════════════════════

create or replace function mon_sujet(p jsonb)
returns jsonb as $$
declare
  v_sujet  integer := (p->>'sujetId')::integer;
  v_moi    uuid    := joueur_courant();
  v_c      combat%rowtype;
  v_f      combat%rowtype;
  v_esp    record;
  v_equipe jsonb;
  v_combat jsonb := null;
  v_fini   jsonb := null;
  v_sac    jsonb;
begin
  --  SANS LAISSEZ-PASSER, RIEN. Un visiteur déconnecté n'a pas
  --  d'équipe, et le récapitulatif ne se pose pas pour lui.
  if v_moi is null then
    return null;
  end if;

  --  LE COMBAT D'ABORD, parce que l'équipe en a besoin : c'est lui qui
  --  dit lequel des six se bat. Même condition que `mon_combat` :
  --  `joueur_id = v_moi` DANS la requête, pas après — dans un sujet à
  --  deux, l'autre voit la carte et n'agit pas (planche 99 §5.4).
  --  ── LES DEUX CÔTÉS, DEPUIS LA 0098 ────────────────────────────
  --
  --  `mon_combat` lit déjà les deux depuis la 0062 : dans un duel,
  --  celui qui a ACCEPTÉ est `adverse_joueur_id`, et sans ce `or` son
  --  récapitulatif ne montrait aucun combat alors qu'il était en
  --  train d'en jouer un.
  select * into v_c
    from combat
   where sujet_id = v_sujet and etat = 'ouvert'
     and (joueur_id = v_moi or adverse_joueur_id = v_moi);

  --  L'ÉQUIPE, AVEC LES PV DU SUJET (0049) — c'est tout l'intérêt :
  --  les PV durent le sujet, et le joueur doit pouvoir lire où en est
  --  son équipe sans remonter les messages.
  --
  --  ── L'IDENTIFIANT Y EST, MAINTENANT, ET SON EXPÉRIENCE AVEC ───
  --
  --  Le commentaire d'origine disait : « `combat` est un drapeau, pas
  --  un identifiant ; un identifiant de Pokémon n'a rien à faire dans
  --  une page publique, et le navigateur n'a besoin que de savoir
  --  LEQUEL marquer. »
  --
  --  Les deux moitiés ont cessé d'être vraies le 3 décembre.
  --
  --  LA PAGE N'EST PAS PUBLIQUE : cette fonction-ci exige le
  --  laissez-passer et ne rend que l'équipe DU DEMANDEUR. Les
  --  identifiants rendus sont les siens, à lui, sur un appel
  --  authentifié.
  --
  --  ET LE NAVIGATEUR A BESOIN DE PLUS QUE « LEQUEL ». « Expérience :
  --  "ton pokémon +129xp" ? Et si j'ai envoyé plusieurs pokémons ?
  --  Mets le sprite, le pokémon, sa jauge d'xp et s'il a prit un
  --  niveau, tu l'affiches aussi. » Le registre compte l'expérience
  --  PAR IDENTIFIANT ; sans eux, le récapitulatif ne pouvait écrire
  --  que « ton Pokémon », au singulier, même à trois Pokémon.
  --
  --  `xp` EST CELLE D'AVANT LE SUJET, et c'est ce qu'il faut : le
  --  registre s'applique à la CLÔTURE, donc le gain du sujet n'est
  --  pas encore dedans. La jauge montre où en est le Pokémon, et le
  --  gain en attente se pose par-dessus.
  select coalesce(jsonb_agg(jsonb_build_object(
           'position',  m.position,
           'pokemonId', m.id,
           'especeId',  m.espece_id,
           'nom',       m.nom_fr,
           'surnom',    m.surnom,
           'niveau',    m.niveau,
           'xp',        m.xp,
           --  LES DEUX BORNES DE LA JAUGE, calculées par la base
           --  plutôt que recopiées : la courbe est dans `seuil()`
           --  depuis la 0002, et une seconde formule côté navigateur
           --  finirait par ne plus dire la même chose.
           'xpNiveau',  seuil(m.niveau),
           'xpSuivant', case when m.niveau >= 100 then null
                             else seuil((m.niveau + 1)::smallint) end,
           'pv',        pv_dans_le_sujet(v_sujet, m.id, m.pvmax),
           'pvMax',     m.pvmax,
           'combat',    v_c.pokemon_id is not null and m.id = v_c.pokemon_id
         ) order by m.position asc nulls last, m.capture_le asc), '[]'::jsonb)
    into v_equipe
    from (
      select pk.id, pk.position, pk.surnom, pk.niveau, pk.xp, pk.capture_le,
             pk.espece_id, e.nom_fr, pv_au_niveau(e.pv_base, pk.niveau) as pvmax
        from pokemon pk join espece e on e.id = pk.espece_id
       where pk.joueur_id = v_moi and pk.emplacement = 'equipe'
    ) m;

  if v_c.id is not null then
    select e.nom_fr, e.types, e.id into v_esp from espece e where e.id = v_c.espece_id;
    v_combat := jsonb_build_object(
      'tour', v_c.tour,
      'sauvage', jsonb_build_object(
        'especeId', v_esp.id,
        'nom',      v_esp.nom_fr,
        'niveau',   v_c.niveau_sauvage,
        'types',    to_jsonb(v_esp.types),
        'pv',       v_c.pv_sauvage,
        'pvMax',    v_c.pv_sauvage_max
      ),
      'pvPokemon',    v_c.pv_pokemon,
      'pvPokemonMax', v_c.pv_pokemon_max
    );
  else
    --  ── CE QUI VIENT DE SE PASSER ─────────────────────────────────
    --
    --  SEULEMENT S'IL N'Y A PAS DE COMBAT OUVERT. Montrer les deux
    --  ferait dire au panneau « tu es en combat » et « tu viens de
    --  capturer » dans la même colonne, pour deux Pokémon différents.
    --
    --  `order by ouvert_le desc` : un sujet de chasse enchaîne les
    --  rencontres, et c'est la dernière qui intéresse.
    select * into v_f
      from combat
     where sujet_id = v_sujet and joueur_id = v_moi and etat <> 'ouvert'
     order by ouvert_le desc
     limit 1;

    if v_f.id is not null then
      select e.nom_fr, e.types, e.id into v_esp from espece e where e.id = v_f.espece_id;
      v_fini := jsonb_build_object(
        'etat',     v_f.etat,
        'especeId', v_esp.id,
        'nom',      v_esp.nom_fr,
        'niveau',   v_f.niveau_sauvage,
        'types',    to_jsonb(v_esp.types)
      );
    end if;
  end if;

  --  ── LE SAC ENTIER, PAS SEULEMENT CE QUI SERT EN COMBAT ──────────
  --
  --  « Il faudrait aussi afficher le sac de la personne pour savoir ce
  --  qu'elle a, à l'instant T » — 18 novembre.
  --
  --  `mon_combat` ne rend que les balls et les potions, et c'est juste
  --  pour lui : chacune de ses lignes est un bouton, donc un tour
  --  dépensé. Ici on ne propose rien, on montre — une pierre
  --  d'évolution ou un fossile comptent autant pour décider quoi
  --  écrire.
  --
  --  LE NOM ET LA FAMILLE VIENNENT D'ICI, comme dans `mon_combat` :
  --  sans eux le navigateur devrait aller chercher le catalogue sur
  --  une page de sujet, pour trois lignes.
  --  ── LE SLUG, POUR LA VIGNETTE (3 décembre) ────────────────────
  --
  --  « Je voudrais afficher les sprites […] de ce que j'ai dans mon
  --  sac. » L'image d'un objet se nomme par son slug anglais —
  --  `poke-ball.png` — et la table le porte depuis le premier jour.
  --  Le rendre ici évite au navigateur d'aller chercher le catalogue
  --  sur une page de sujet, pour trois lignes.
  select coalesce(jsonb_agg(jsonb_build_object(
           'objetId',  s.objet_id,
           'slug',     o.slug,
           'nom',      o.nom,
           'famille',  o.famille,
           'quantite', s.quantite
         ) order by o.famille, o.nom), '[]'::jsonb)
    into v_sac
    from sac s join objet o on o.id = s.objet_id
   where s.joueur_id = v_moi and s.quantite > 0;

  return jsonb_build_object(
    'equipe', v_equipe,
    'combat', v_combat,
    'fini',   v_fini,
    'sac',    v_sac
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

comment on function mon_sujet(jsonb) is
  'Ce qu''un joueur a sous la main dans un sujet : son équipe avec '
  'les PV du sujet, son combat, son sac. Depuis la 0100, l''équipe '
  'porte l''identifiant, l''expérience et les deux bornes de sa '
  'jauge — le récapitulatif ne savait pas nommer qui avait gagné de '
  'l''expérience.';
