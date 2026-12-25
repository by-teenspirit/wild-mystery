--  ════════════════════════════════════════════════════════════════
--  0157 · Le panneau voit la relève
--
--  COMMITÉE APRÈS LA 0158, LA 0159 ET LA 0160, mais déjà appliquée en
--  ligne sous le numéro 0157 le 25 décembre (`supabase db push
--  --include-all`, avec la 0160). Elle garde donc ce numéro : la
--  renuméroter ferait dire à Supabase que la 0157 a disparu du dossier.
--  ════════════════════════════════════════════════════════════════
--
--  « si le MJ est bien passé » — Callista, 24 décembre 2026.
--
--  ── POURQUOI, ET CE QUE ÇA A COÛTÉ DE NE PAS L'AVOIR ─────────────
--
--  Les 23 et 24 décembre, trois pannes se sont suivies, et les trois
--  ont été rapportées de la même façon : « il est pas passé ». Chaque
--  fois la réponse dormait dans `releve_journal`, et chaque fois il a
--  fallu plusieurs allers-retours pour l'en sortir, une requête SQL à
--  la fois — pendant que l'œuf de Callista restait muet quatre jours.
--
--  Les trois causes étaient différentes :
--    · « eclosion » absente de GESTES, donc écartée à chaque passage ;
--    · `verrous` qui levait parce que la 0143 n'était pas appliquée,
--      ce qui tuait le cycle avant `pensions` ;
--    · `partenaires` qui tournait proprement sans rien voir.
--
--  Mais elles se lisaient toutes les trois dans ce journal.
--
--  ── CE QUE LA FONCTION REND, ET POURQUOI PAS « LE DERNIER CYCLE » ─
--
--  Elle rend LE DERNIER PASSAGE DE CHAQUE TÂCHE, pas les lignes du
--  dernier cycle. C'est la différence qui compte : un passage qui lève
--  au milieu n'écrit rien pour les tâches suivantes, qui gardent donc
--  la date de leur dernier passage réussi. Demander « les lignes du
--  dernier cycle » les ferait disparaître du tableau, c'est-à-dire
--  effacer précisément le symptôme.
--
--  Le 23 décembre à 18h50, le tableau utile était celui-ci :
--
--      18:50:07  refus        ← le cycle s'arrête ici
--      18:50:06  pensions
--      18:45:12  visages      ← cinq minutes de retard
--      18:45:11  staff
--
--  Aucune de ces lignes ne portait d'erreur. Sans le décalage, elles
--  disent « tout va bien ». Avec, elles disent où ça casse.
--
--  ── AUCUN JUGEMENT ICI ───────────────────────────────────────────
--
--  La fonction ne dit pas qui est en retard. Ce classement vit dans
--  `src/domaine/etat-de-la-releve.ts`, où il est essayable sans base,
--  avec les vraies lignes du 23 décembre comme décor. Une requête qui
--  juge est une requête qu'on ne peut pas essayer.

create or replace function releve_etat(p jsonb default '{}'::jsonb)
returns jsonb as $$
declare
  v_depuis interval := coalesce(
    nullif(p->>'depuis', '')::interval,
    --  DEUX JOURS PAR DÉFAUT. Assez pour voir une tâche tombée la
    --  veille au soir, assez peu pour que la lecture reste courte :
    --  23 tâches toutes les cinq minutes font vite des milliers de
    --  lignes, et seule la dernière de chaque nom nous intéresse.
    interval '2 days');
begin
  if not est_staff() then
    raise exception 'PAS_STAFF';
  end if;

  return jsonb_build_object(
    'taches',
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'tache',   d.tache,
        'passeLe', d.passe_le,
        'traites', d.traites,
        'erreurs', coalesce(d.erreurs, '[]'::jsonb)
      ) order by d.passe_le desc)
      from (
        --  LE DERNIER PASSAGE DE CHAQUE TÂCHE. `distinct on` trie par
        --  nom puis par date décroissante et garde la première ligne
        --  de chaque nom : c'est exactement « la plus récente de
        --  chacune », en une passe et sans sous-requête corrélée.
        select distinct on (j.tache)
               j.tache, j.passe_le, j.traites, j.erreurs
          from releve_journal j
         where j.passe_le > now() - v_depuis
         order by j.tache, j.passe_le desc
      ) d
    ), '[]'::jsonb)
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

comment on function releve_etat(jsonb) is
  'Le dernier passage de chaque tâche de la relève, pour le panneau du '
  'staff. Le classement — à jour, en retard, en erreur — se fait dans '
  'src/domaine/etat-de-la-releve.ts, pas ici.';

revoke all on function releve_etat(jsonb) from public, anon;
grant execute on function releve_etat(jsonb) to authenticated, service_role;
