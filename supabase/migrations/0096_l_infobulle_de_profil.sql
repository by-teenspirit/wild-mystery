-- ════════════════════════════════════════════════════════════════════
--  0096 · L'infobulle de profil
--
--  Maquette `346:297`, note de code `346:475`. « Elle est sans doute
--  l'élément le plus vu du forum après la barre de navigation : la
--  laisser en ModernBB brut trahit tout le thème. »
--
--  ── CE QUE LE FORUM SAIT DÉJÀ, ET CE QU'IL NE SAIT PAS ──────────────
--
--  Le gabarit `mentions_tooltip` rend l'avatar, le nom, le rang et le
--  nombre de messages : tout cela vient de Forumactif et ne passe pas
--  par ici. Ce qu'il ne peut pas rendre, c'est le JEU — le palier d'un
--  dresseur et le nombre de ses badges. C'est tout l'objet de cette
--  fonction, et elle ne rend rien d'autre.
--
--  ── UNE SEULE REQUÊTE, AU CHARGEMENT ───────────────────────────────
--
--  « Jamais une requête par survol. » Une page de sujet porte une
--  cinquantaine de liens de profil pour quatre ou cinq joueurs
--  différents ; le script relève les numéros une fois, demande les
--  lignes en UN appel, et les garde. Survoler dix fois le même pseudo
--  ne touche plus le réseau.
--
--  D'où la forme de l'argument : `{"comptes": [4, 5, 6]}`, une liste
--  de numéros `/uN`, et non un numéro à la fois.
--
--  ── RIEN DE NEUF NE SORT PAR CETTE LIGNE ───────────────────────────
--
--  Le palier et le compte de badges sont DÉJÀ publics : la carte de
--  dresseur les montre dans un sujet que n'importe qui ouvre (0020,
--  0081), et le répertoire montre le reste (0083). On n'ouvre pas une
--  porte, on évite d'en ouvrir une deuxième — d'où la liste de champs
--  la plus courte possible. Ni courriel, ni clé de carnet, ni
--  identifiant interne, ni pokédollars.
--
--  ── LES PERSONNAGES VALIDÉS SEULEMENT ──────────────────────────────
--
--  `groupe is not null`, comme `repertoire()`. Un compte sans fiche
--  validée n'a pas de palier qui veuille dire quelque chose, et son
--  infobulle garde alors ce que le forum en dit — c'est le bon repli,
--  pas un trou.
-- ════════════════════════════════════════════════════════════════════

create or replace function infobulles(p jsonb default '{}'::jsonb)
returns jsonb as $$
declare
  v_comptes integer[];
begin
  --  ON NE LIT QUE DES NOMBRES. La liste vient du navigateur, donc de
  --  n'importe qui : le filtre `~ '^[0-9]+$'` écarte tout le reste
  --  avant la conversion, qui lèverait sinon sur la première chaîne
  --  venue — et une fonction qui lève sur une entrée malformée est une
  --  infobulle vide pour toute la page.
  v_comptes := coalesce((
    select array_agg(x::integer)
      from jsonb_array_elements_text(
             case jsonb_typeof(p->'comptes')
               when 'array' then p->'comptes'
               else '[]'::jsonb
             end
           ) t(x)
     where x ~ '^[0-9]{1,9}$'
  ), '{}'::integer[]);

  if array_length(v_comptes, 1) is null then
    return '[]'::jsonb;
  end if;

  --  UNE BORNE, PARCE QUE L'APPEL EST PUBLIC. Cent vingt couvre très
  --  largement une page de sujet ; au-delà, c'est qu'on ne s'en sert
  --  plus pour une page. On tronque plutôt que de lever : la page doit
  --  rester affichable.
  v_comptes := v_comptes[1:120];

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'forumUserId', j.forum_user_id,
      'palier',      j.palier,
      --  LE NOMBRE, PAS LA LISTE. L'infobulle écrit « 2 badges » ;
      --  quelles arènes, c'est la carte de dresseur qui le dit.
      'badges', (select count(*) from badge b where b.joueur_id = j.id)
    ) order by j.forum_user_id)
    from joueur j
     where j.forum_user_id = any(v_comptes)
       and j.groupe is not null
  ), '[]'::jsonb);
end $$ language plpgsql security definer set search_path = public;

--  `public` est révoqué d'abord parce que PostgreSQL accorde `execute
--  to public` par défaut, et que `0012` a déjà payé cet oubli une fois.
revoke all on function infobulles(jsonb) from public;
grant execute on function infobulles(jsonb) to anon, authenticated, service_role;

comment on function infobulles(jsonb) is
  'Lecture PUBLIQUE et étroite pour l''infobulle de profil : le palier '
  'et le nombre de badges des comptes présents sur une page, en un '
  'seul appel. Rien d''autre — le nom, l''avatar, le rang et le nombre '
  'de messages viennent du gabarit mentions_tooltip (0096).';
