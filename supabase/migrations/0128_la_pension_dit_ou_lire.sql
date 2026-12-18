--  0128 · La pension dit où lire
--
--  ── LE DÉPÔT N'A JAMAIS FONCTIONNÉ DE BOUT EN BOUT ──────────────────
--
--  « Le Maître du Jeu n'est pas passé » — 18 décembre, sur un dépôt
--  posté à 10:53 dans t1028.
--
--  MESURÉ : t1028 vit dans /f14-samaragd, et les curseurs de la relève
--  couvrent les forums 3, 9, 32, 34, 36, 38 et 100. f14 n'en fait pas
--  partie. La lecture des dépôts était accrochée à `executerSur`, qui
--  n'est appelé que sur les sujets des ZONES PARCOURUES — donc jamais
--  sur celui de la pension.
--
--  ET ÇA EMPORTE `[[WM-ACTION:reprendre:…]]`, lu au même endroit :
--  reprendre un Pokémon ne marchait pas non plus.
--
--  ── CHAQUE COMPTOIR SAIT OÙ IL EST, SAUF CELUI-CI ───────────────────
--
--  Le laboratoire a `laboratoires()`, la boutique a `comptoirs()`, le
--  carnet a son sujet. Les trois ont une tâche dédiée qui lit LEUR
--  sujet, avec leur curseur, sans rien devoir au balayage des zones.
--  La pension est le seul comptoir à ne pas en avoir eu.
--
--  ── CE QU'ELLE REND, ET CE QU'ELLE NE REND PAS ──────────────────────
--
--  La pension PUBLIQUE seulement — celle d'Aulne, dont la gérance n'a
--  pas de gérant. C'est un choix : « la pension d'Aulne seule », 18
--  décembre. Les gérances de joueurs ne seront donc pas relues tant
--  qu'on n'aura pas retiré le `where`, et c'est une ligne à retirer le
--  jour où on le voudra.
--
--  PLUSIEURS LIGNES SI PLUSIEURS : la fonction rend un ensemble et non
--  un entier, pour que ce jour-là rien d'autre ne bouge. Un index
--  unique garantit déjà qu'il n'y a qu'une gérance ouverte par sujet.
--  ── « p jsonb », MÊME SANS RIEN À LIRE DEDANS (garde-fou 44) ────────
--
--  Le relais appelle TOUTES les fonctions de la même façon : un POST
--  avec `{ "p": … }`. PostgREST apparie par NOM d'argument, donc une
--  fonction sans `p` n'est pas trouvée du tout — elle répond 404, pas
--  « argument en trop ».
--
--  Écrite sans `p`, celle-ci aurait rendu la panne EXACTEMENT comme
--  l'absence de tâche qu'elle vient réparer : le Maître du Jeu ne
--  passe pas, et rien ne dit pourquoi. Le garde-fou 44 l'a trouvée le
--  jour même, avant tout déploiement.
--
--  L'ARGUMENT N'EST PAS LU : il n'y a rien à paramétrer, la liste
--  vient de la table. Il est là pour que l'appel existe.
create or replace function pensions_a_relire(p jsonb default '{}'::jsonb)
  returns setof integer as $$
  select sujet_id
    from pension_gerance
   where fermee_le is null
     and gerant_id is null
   order by sujet_id
$$ language sql stable security definer;

revoke all on function pensions_a_relire(jsonb) from public, anon, authenticated;
grant execute on function pensions_a_relire(jsonb) to service_role;

comment on function pensions_a_relire(jsonb) is
  'Les sujets de pension que la relève doit relire à chaque passage. '
  'La publique seulement (0128) : les gérances de joueurs attendent '
  'qu''on retire le filtre sur gerant_id.';

--  ── LE CURSEUR DE CES SUJETS EXISTE DÉJÀ ────────────────────────────
--
--  `releve` porte un curseur par FORUM, pour le balayage des zones.
--  Celui dont la pension a besoin est par SUJET — et c'est exactement
--  celui du laboratoire et de la boutique : `releve_sujet_suivi` et
--  `releve_sujet_avancer`, qui prennent un sujet et rien d'autre. La
--  tâche de la pension s'en sert telle quelle, sans rien créer.
--
--  ON LE VÉRIFIE PLUTÔT QUE DE LE SUPPOSER : si ces fonctions
--  changeaient de nom, la pension se tairait sans rien lever — et on
--  a déjà donné, deux fois cette semaine.
do $verifier$
begin
  if to_regprocedure('public.releve_sujet_suivi(jsonb)') is null then
    raise exception
      'releve_sujet_suivi manque : la 0128 compte dessus pour le curseur de la pension';
  end if;
  if to_regprocedure('public.releve_sujet_avancer(jsonb)') is null then
    raise exception
      'releve_sujet_avancer manque : la 0128 compte dessus pour le curseur de la pension';
  end if;
end
$verifier$;

--  ════════════════════════════════════════════════════════════════
--  LA LIGNE DE LA PENSION PUBLIQUE
--  ════════════════════════════════════════════════════════════════
--
--  ── ELLE ATTENDAIT DEPUIS LA 0065 ───────────────────────────────────
--
--  La 0065 l'avait laissée en toutes lettres dans ses notes : « LA
--  LIGNE DE LA PENSION PUBLIQUE est à poser une fois, sur le sujet que
--  Callista désignera ». Elle ne l'a jamais été.
--
--  CE N'EST PAS RESTÉ SANS CONSÉQUENCE : `pensions_a_relire()` lit
--  cette table, donc sans ligne elle rend une liste vide, et la tâche
--  écrite juste au-dessus ne lirait RIEN — la panne exacte qu'elle
--  vient réparer, avec un code tout neuf pour la produire.
--
--  LE SUJET EST DÉCIDÉ MAINTENANT : t1028, « Pension d'Aulne », celui
--  où le dépôt du 18 décembre attend son passage.
--
--  ── POURQUOI `ma_pension` MARCHAIT QUAND MÊME ───────────────────────
--
--  Parce qu'elle ne s'appuie pas dessus : elle lit la gérance dans une
--  variable qui peut rester nulle, et la planche s'affiche pareil. La
--  ligne manquante était donc INVISIBLE côté joueur — c'est pour ça
--  qu'elle a tenu deux mois sans se faire remarquer.
--
--  ── LE TARIF EST À TOI, PAS À MOI ───────────────────────────────────
--
--  `0` : la pension publique est gratuite. Ce n'est pas une mesure,
--  c'est le choix le moins surprenant pour un comptoir tenu par un PNJ,
--  et le seul qui ne peut faire payer personne par erreur.
--
--      update pension_gerance set tarif = <ce que tu veux>
--       where sujet_id = 1028 and fermee_le is null;
--
--  ── ET ELLE NE PIÉTINE RIEN ─────────────────────────────────────────
--
--  `on conflict … do nothing` sur l'index partiel qui existe déjà
--  (`pension_gerance_un_sujet`) : si une ligne a déjà été posée à la
--  main sur ce sujet, avec son tarif, elle est laissée telle quelle.
insert into pension_gerance (gerant_id, sujet_id, tarif)
values (null, 1028, 0)
    on conflict (sujet_id) where fermee_le is null do nothing;
