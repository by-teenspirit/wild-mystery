-- ════════════════════════════════════════════════════════════════════
--  diagnostic-releve.sql — pourquoi le Maître du Jeu ne répond pas
--
--  À coller dans Supabase › SQL Editor, d'un bloc. Rien n'est modifié :
--  ce fichier ne fait que lire.
--
--  ── CE QU'IL CHERCHE ────────────────────────────────────────────────
--
--  « ça marche pas » — 9 décembre, sur une fouille (t1035) et deux
--  demandes de fossile (t99). Les deux symptômes sont le même : le
--  joueur poste, son message part avec son marqueur, et personne ne
--  répond.
--
--  Entre le marqueur et la réponse, il y a quatre maillons. Trois
--  peuvent manquer en silence, et de la page on ne voit aucune
--  différence :
--
--      1. l'horloge           `cron.schedule('wm-releve', …)`
--      2. les deux secrets    vault : wm_url_releve, wm_cle_de_releve
--      3. l'appel             net.http_post → la fonction `releve`
--      4. la fonction         déployée sur un tag v* par la CI
--
--  Chaque bloc ci-dessous répond pour un maillon, dans cet ordre. LE
--  PREMIER QUI RÉPOND « NON » EST LA CAUSE : inutile de lire la suite.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · L'HORLOGE EXISTE-T-ELLE, ET TOURNE-T-ELLE ? ─────────────────
--
--  `active` à false, ou aucune ligne : la migration 0039 n'a pas été
--  appliquée, ou le cron a été retiré depuis.
select
  'horloge' as maillon,
  jobid,
  jobname,
  schedule,
  active
from cron.job
where jobname = 'wm-releve';

-- ── 2 · LES DEUX SECRETS SONT-ILS AU COFFRE ? ───────────────────────
--
--  Il en faut DEUX, et `wm_cle_de_releve` doit valoir exactement le
--  secret `WM_CLE_DE_RELEVE` des Edge Functions. La valeur n'est pas
--  affichée ici — seulement sa présence et sa longueur, de quoi
--  repérer un copier-coller tronqué sans la montrer.
select
  'coffre' as maillon,
  name,
  length(decrypted_secret) as longueur,
  left(decrypted_secret, 8) || '…' as debut
from vault.decrypted_secrets
where name in ('wm_url_releve', 'wm_cle_de_releve')
order by name;

-- ── 3 · L'APPEL PART-IL, ET QUE RÉPOND-IL ? ─────────────────────────
--
--  C'est le bloc qui tranche. Les dix dernières exécutions :
--
--      status 200  →  la relève tourne, le problème est ailleurs
--      status 401  →  les deux clés ne correspondent pas (bloc 2)
--      status 404  →  la fonction n'est pas déployée (bloc 4)
--      aucune ligne →  l'horloge ne s'est jamais déclenchée (bloc 1)
select
  'appel' as maillon,
  r.id,
  r.created as quand,
  r.status_code,
  left(r.content, 160) as reponse
from net._http_response r
order by r.created desc
limit 10;

-- ── 4 · LE CRON A-T-IL ÉCHOUÉ DE SON CÔTÉ ? ─────────────────────────
--
--  Un `status` à `failed` ici veut dire que la tâche elle-même est
--  tombée — typiquement parce qu'un des deux secrets du coffre n'existe
--  pas, et que `net.http_post` reçoit une URL nulle.
select
  'tache' as maillon,
  start_time,
  status,
  left(coalesce(return_message, ''), 160) as message
from cron.job_run_details
where jobid in (select jobid from cron.job where jobname = 'wm-releve')
order by start_time desc
limit 10;

-- ── 5 · Y A-T-IL DU TRAVAIL EN ATTENTE ? ────────────────────────────
--
--  Si la relève tourne (200 au bloc 3) et que ces compteurs ne bougent
--  pas, c'est que rien n'entre dans la file : le marqueur du message
--  n'est pas lu. C'est alors le maillon côté lecture, pas l'horloge.
select 'fouilles trouvées, pas encore postées' as quoi, count(*) as combien
  from fouille where poste_le is null
union all
select 'fouilles postées', count(*) from fouille where poste_le is not null
union all
select 'analyses de fossile en attente', count(*)
  from analyse_fossile where etat = 'en_attente'
union all
select 'analyses rendues', count(*) from analyse_fossile where etat = 'rendue';
