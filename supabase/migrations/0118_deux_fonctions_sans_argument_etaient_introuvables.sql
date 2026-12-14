--  ════════════════════════════════════════════════════════════════════
--  0118 · Deux fonctions sans argument étaient introuvables
--
--  ── LE DÉFAUT, ET CE QU'IL N'ÉTAIT PAS ───────────────────────────────
--
--  Depuis des semaines, chaque passage de la relève écrivait ceci au
--  journal, toutes les cinq minutes :
--
--      medailles : contrôle des compteurs : Appel de
--      medailles_sans_compteur échoué : HTTP 404 — PGRST202
--
--  On a cru longtemps au cache de schéma de PostgREST, et on s'apprêtait
--  à lancer un `notify pgrst, 'reload schema'`. Le détail de l'erreur,
--  lu en entier le 14 décembre, dit tout autre chose :
--
--      Searched for the function public.medailles_sans_compteur
--      WITH PARAMETER P or with a single unnamed json/jsonb parameter,
--      but no matches were found in the schema cache.
--
--  « with parameter p ». PostgREST ne cherchait pas la bonne fonction :
--  il cherchait `medailles_sans_compteur(p …)`, parce que le relais
--  envoie TOUS ses appels sous la même forme —
--  `body: JSON.stringify({ p: argument })`, dans
--  `src/adaptateurs/supabase/appel.ts`. C'est la convention de ce
--  schéma : soixante fonctions sur soixante-deux prennent `p jsonb`.
--
--  Ces deux-là n'en prenaient aucun. Aucun rechargement de cache
--  n'aurait rien changé : la fonction demandée n'existait pas.
--
--  ── L'AUTRE N'AVAIT PAS ENCORE CRIÉ ──────────────────────────────────
--
--  `joueurs_a_relever` (0036) a exactement le même défaut et ne s'était
--  pas fait prendre — sa tâche ne tourne qu'une fois par semaine, et son
--  erreur passe pour « rien à relever ». Trouvée en croisant les
--  fonctions appelées par le relais avec leurs signatures, ce que la
--  règle 44 du garde-fou fait désormais à chaque commit.
--
--  ── POURQUOI CORRIGER LA BASE ET NON LE RELAIS ───────────────────────
--
--  On aurait pu apprendre à `appel.ts` à n'envoyer aucun corps quand
--  l'argument est vide. Ç'aurait été deux lignes, et une exception de
--  plus à retenir : « tous les appels partent en `{p: …}`, sauf ceux-là,
--  qu'il faut deviner ». La convention vaut mieux sans exception, et le
--  `default` fait que les deux fonctions restent appelables sans
--  argument depuis le SQL.
--
--  `p` N'EST PAS LU. Ces deux fonctions ne prennent rien parce qu'elles
--  n'ont besoin de rien ; le paramètre existe pour que PostgREST les
--  trouve, et c'est tout.
--  ════════════════════════════════════════════════════════════════════

--  ── 1 · les compteurs de médailles ───────────────────────────────────
--
--  L'ANCIENNE EST RETIRÉE D'ABORD. `create or replace` ne remplace pas
--  une fonction dont la signature change : il en créerait une SECONDE,
--  surchargée, et PostgREST refuserait alors les deux pour cause
--  d'ambiguïté — « could not choose the best candidate function ». Un
--  404 deviendrait un 300, ce qui n'est pas un progrès.
drop function if exists medailles_sans_compteur();

create or replace function medailles_sans_compteur(p jsonb default '{}'::jsonb)
  returns text[] as $$
declare
  v_connues jsonb;
  v_bidon   uuid;
begin
  --  Un joueur quelconque suffit : on regarde les CLEFS posées, pas
  --  les valeurs. Sans aucun joueur en base, on ne peut rien dire, et
  --  rendre « tout va bien » serait un mensonge confortable.
  select id into v_bidon from joueur where groupe is not null limit 1;
  if v_bidon is null then
    return array['aucun joueur validé en base : contrôle impossible'];
  end if;

  --  Le nombre de messages est passé pour que sa clef existe.
  v_connues := mesures_du_joueur(v_bidon, 0);

  return coalesce((
    select array_agg(distinct m.mesure order by m.mesure)
      from medaille m
     where m.mesure is not null
       and not (v_connues ? m.mesure)
  ), array[]::text[]);
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function medailles_sans_compteur(jsonb) from public, anon, authenticated;
grant execute on function medailles_sans_compteur(jsonb) to service_role;

--  ── 2 · les joueurs dont on relève les RP ────────────────────────────
drop function if exists joueurs_a_relever();

create or replace function joueurs_a_relever(p jsonb default '{}'::jsonb)
  returns jsonb as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'joueurId',    id,
           'forumUserId', forum_user_id,
           'pseudo',      pseudo
         ) order by pseudo), '[]'::jsonb)
    from joueur
   --  TOUS LES PERSONNAGES, sans filtre de validation : il n'y a pas de
   --  colonne qui dise « validé », et un personnage qui écrit a des RP
   --  à relever même si le staff n'a pas encore fini sa fiche.
   where pseudo <> '';
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function joueurs_a_relever(jsonb) from public;
revoke all on function joueurs_a_relever(jsonb) from anon;
revoke all on function joueurs_a_relever(jsonb) from authenticated;
grant execute on function joueurs_a_relever(jsonb) to service_role;

--  ── 3 · ET ON LE DIT À POSTGREST ─────────────────────────────────────
--
--  Supabase recharge son cache sur un déclencheur d'événement, mais une
--  migration passée à la main dans l'éditeur SQL ne le déclenche pas
--  toujours. Deux fonctions neuves qui resteraient invisibles
--  rendraient exactement le 404 qu'on vient de corriger, et la cause
--  serait alors, pour de bon, le cache.
notify pgrst, 'reload schema';
