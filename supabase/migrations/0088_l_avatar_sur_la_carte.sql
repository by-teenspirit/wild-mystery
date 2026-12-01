-- ════════════════════════════════════════════════════════════════════
--  0088 · L'avatar sur la carte dresseur
--
--  « Est-ce que tu peux actualiser la trainer card de Jake pour
--  qu'elle soit bonne ? » — 1er décembre.
--
--  ── CE QUI N'ALLAIT PAS, ET CE N'ÉTAIT PRESQUE RIEN ─────────────────
--
--  Relevé sur `/t1021` : la carte était remplie, sa nature posée, le
--  numéro, le palier, les pokédollars, les badges, Absol niveau 20, le
--  Pokédex à 1 attrapé sur 2 croisés — tout juste. SAUF L'IMAGE, restée
--  sur l'avatar d'attente.
--
--  Parce que l'avatar est écrit DANS LE MESSAGE au moment où le joueur
--  le poste : `codeDeLaCarte` met son adresse dans le `src`, et un
--  message posté ne se repeint pas tout seul. Le reste de la carte,
--  lui, est posé par le script à chaque lecture — d'où l'écart.
--
--  ── POURQUOI ON NE DEMANDE PAS D'ÉDITER LE MESSAGE ──────────────────
--
--  Parce que ça se reproduirait à chaque changement d'avatar, pour
--  chaque joueur, et qu'on vient justement de lui donner le droit de le
--  changer depuis son carnet (0085). Une carte qui demande une
--  modification manuelle après chaque geste n'est pas une carte vivante.
--
--  En rendant l'avatar ici, le script le repose à chaque lecture. Les
--  cartes déjà collées se corrigent toutes seules, celles d'il y a six
--  mois comprises.
--
--  ── CE QUE ÇA N'OUVRE PAS ───────────────────────────────────────────
--
--  RIEN. L'avatar est déjà rendu par `repertoire()` (0083) à n'importe
--  quel visiteur, et la carte elle-même est collée dans un message
--  public. La discipline de la 0020 tient : « tout ce qu'elle rend est
--  déjà affiché dans le message où la carte est collée ».
--
--  Le corps vient de la 0081, inchangé sauf la ligne signalée.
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
    --  ── L'AVATAR, POUR QUE LA CARTE SUIVE (0088) ─────────────────
    --
    --  « Est-ce que tu peux actualiser la trainer card de Jake pour
    --  qu'elle soit bonne ? » — 1er décembre. Tout y était juste sauf
    --  l'image : elle est écrite DANS LE MESSAGE au moment où on le
    --  poste, et un message ne se repeint pas tout seul.
    --
    --  LE BON CORRECTIF N'EST PAS D'ÉDITER LE MESSAGE. En rendant
    --  l'avatar ici, le script le repose à chaque lecture — et il suit
    --  alors ce que le joueur met dans « Mon jeu » (0085), sans que
    --  personne ait à rouvrir une carte vieille de six mois.
    --
    --  ELLE EST DÉJÀ PUBLIQUE : le répertoire la montre pour tout le
    --  monde depuis la 0083, et la carte est collée dans un message
    --  que n'importe qui ouvre. Rien de neuf ne sort par cette ligne.
    'avatar',      (select avatar      from joueur where id = v_joueur),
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