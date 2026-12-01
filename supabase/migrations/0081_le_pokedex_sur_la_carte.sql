-- ════════════════════════════════════════════════════════════════════
--  0081 · Le Pokédex sur la carte dresseur
--
--  « Afficher aussi le pokédex et les boîtes de la personne pour que
--  tout le monde puisse aussi voir ce qu'il a » — 1er décembre.
--
--  ── CE QUI SORT, ET CE QUI NE SORT PAS ──────────────────────────────
--
--  LE POKÉDEX SORT. LES BOÎTES RESTENT.
--
--  La 0020 portait quatre précautions, et deux disaient le contraire de
--  cette demande :
--
--    1. « Elle ne rend que ce que la carte montre. Pas le sac, pas le
--       Pokédex, pas la pension, pas le dernier jet, pas les boîtes —
--       même si le joueur les a. »
--    3. « Les pokémon des boîtes ne sortent pas. La carte montre
--       l'équipe. Ce qu'un joueur garde en boîte est à lui. »
--
--  Elles ont été reposées le 1er décembre, avec leur coût sur la table :
--  cette fonction est PUBLIQUE et ne demande qu'un `forum_user_id`, qui
--  s'énumère (u1, u2, u3…). Ouvrir un champ ici ne le rend pas visible
--  « sur la carte » : ça le rend lisible pour TOUS les joueurs à la
--  fois, par n'importe qui, y compris déconnecté, y compris pour ceux
--  qui n'auront jamais posté de carte.
--
--  Décision prise en connaissance de ça : LE POKÉDEX SEULEMENT.
--
--  La différence n'est pas technique, elle est de nature. Un Pokédex est
--  une COLLECTION — c'est fait pour se montrer, et c'est le tableau
--  d'honneur du jeu. Une boîte est un STOCK : ce qu'un joueur y garde
--  est à lui, et la précaution 3 tient intacte.
--
--  LA PRÉCAUTION 1 EST DONC AMENDÉE, PAS SUPPRIMÉE. Elle devient : « la
--  carte rend ce qu'elle montre — l'équipe, les badges et le Pokédex.
--  Pas le sac, pas la pension, pas le dernier jet, pas les boîtes. »
--  Les trois autres ne bougent pas d'une ligne : ni `cle_de_carnet`, ni
--  `jeton`, ni l'`id` interne, et un joueur inconnu rend toujours
--  `null` plutôt qu'une erreur.
--
--  ── MÊME FORME QUE `carnet()`, AU CHAMP PRÈS ────────────────────────
--
--  `especeId`, `croiseLe`, `attrapeLe`, `fois` : exactement ce que la
--  0026 rend au propriétaire. C'est ce qui permet au navigateur de
--  n'avoir qu'UN lecteur — `pokedexAffiche` et `compteDuPokedex`, dans
--  `src/navigateur/carnet.ts` — pour les deux écrans.
--
--  Deux formes pour la même donnée finissent par diverger, et c'est
--  toujours la seconde qu'on oublie de corriger. La leçon a déjà été
--  payée trois fois dans ce dépôt : `module-carnet`, `module-faune` et
--  `module-tcard` avaient recopié la même adresse de sprite fausse.
--
--  ── CE QUE ÇA NE REND PAS, MÊME DANS LE POKÉDEX ─────────────────────
--
--  RIEN DE PLUS QUE LES LIGNES DE `pokedex`. Pas le sujet où l'espèce a
--  été croisée, pas le code de relevé, pas la zone : le navigateur a le
--  Pokédex régional dans `data/`, et il n'a besoin que de l'état.
--
--  `fois` SORT, et c'est le seul champ discutable du lot : c'est le
--  nombre de rencontres. Il est gardé parce que la grille du carnet
--  l'affiche déjà sur la fiche d'une espèce, et qu'une carte qui montre
--  un Pokédex sans cette ligne obligerait à écrire un second lecteur
--  pour la différence d'un entier.
-- ════════════════════════════════════════════════════════════════════

create or replace function carte_dresseur(p jsonb)
returns jsonb as $$
declare
  v_forum  integer := (p->>'forumUserId')::integer;
  v_joueur uuid;
begin
  if v_forum is null then
    raise exception 'FORUM_USER_ID_MANQUANT';
  end if;

  select id into v_joueur from joueur where forum_user_id = v_forum;

  --  PAS D'ERREUR POUR UN INCONNU : voir l'en-tête de la 0020,
  --  précaution 4.
  if v_joueur is null then
    return null;
  end if;

  return jsonb_build_object(
    'forumUserId', v_forum,
    'pseudo',      (select pseudo      from joueur where id = v_joueur),
    'groupe',      (select groupe      from joueur where id = v_joueur),
    'palier',      (select palier      from joueur where id = v_joueur),
    'pokedollars', (select pokedollars from joueur where id = v_joueur),

    --  LES BADGES OBTENUS, et seulement eux. La carte dessine les huit
    --  arènes ; celles qui manquent se déduisent de celles qui sont là,
    --  et la liste des arènes est une donnée du dépôt, pas de la base.
    'badges', coalesce((
      select jsonb_agg(jsonb_build_object('arene', b.arene, 'obtenuLe', b.obtenu_le)
             order by b.obtenu_le)
      from badge b where b.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  L'ÉQUIPE SEULE. `emplacement = 'equipe'` : les boîtes restent
    --  privées (précaution 3, intacte). `enPension` se lit dans
    --  `pension`, comme dans `carnet()` — un pokémon déposé garde sa
    --  place et la carte doit pouvoir le dire plutôt que de laisser un
    --  trou.
    'equipe', coalesce((
      select jsonb_agg(jsonb_build_object(
        'especeId',  k.espece_id,
        'surnom',    k.surnom,
        'niveau',    k.niveau,
        'sexe',      k.sexe,
        'obscur',    k.obscur,
        'place',     k.position,
        'enPension', exists (
          select 1 from pension s
           where s.pokemon_id = k.id and s.recupere_le is null
        )
      ) order by k.position nulls last)
      from pokemon k
       where k.joueur_id = v_joueur and k.emplacement = 'equipe'
    ), '[]'::jsonb),

    --  ── ET LE POKÉDEX, 0081 ────────────────────────────────────────
    --
    --  LA MÊME FORME QUE `carnet()` rend au propriétaire, au champ
    --  près : un seul lecteur pour les deux écrans.
    'pokedex', coalesce((
      select jsonb_agg(jsonb_build_object(
        'especeId',  d.espece_id,
        'croiseLe',  d.croise_le,
        'attrapeLe', d.attrape_le,
        'fois',      d.fois
      ) order by d.espece_id)
      from pokedex d where d.joueur_id = v_joueur
    ), '[]'::jsonb)
  );
end $$ language plpgsql security definer set search_path = public;

--  LES DROITS NE BOUGENT PAS : `create or replace` les garde, et la
--  0020 les a déjà posés. Ils sont réécrits ici pour qu'une relecture
--  de cette migration seule sache à qui elle ouvre quoi — et parce
--  qu'un `create or replace` sur une fonction SUPPRIMÉE entre-temps
--  repartirait du défaut de PostgreSQL, qui est `execute to public`.
revoke all on function carte_dresseur(jsonb) from public;
grant execute on function carte_dresseur(jsonb) to anon, authenticated, service_role;

comment on function carte_dresseur(jsonb) is
  'Lecture PUBLIQUE et étroite pour la carte dresseur collée dans un '
  'message : pseudo, groupe, palier, pokédollars, badges, équipe et '
  'Pokédex. Depuis la 0081, le Pokédex en fait partie — une collection '
  'se montre. Les boîtes, le sac, la pension et le dernier jet n''en '
  'sortent pas, et ni la clé de carnet ni l''identifiant interne.';
