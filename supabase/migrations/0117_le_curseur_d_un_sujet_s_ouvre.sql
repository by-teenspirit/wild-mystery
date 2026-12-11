-- ═══════════════════════════════════════════════════════════════════════
--  0117 · Le curseur d'un sujet s'ouvre aux deux fonctions qui lui manquaient
--
--  La 0116 a créé `releve_sujet` — jusqu'où la relève a lu un SUJET, par
--  opposition à `releve` qui suit les forums. Elle a créé la table et rien
--  d'autre : pas de quoi la lire, pas de quoi l'avancer. Une table qu'aucune
--  fonction ne touche est une table que PostgREST ne sait pas servir, donc
--  une table que la fonction Edge ne peut pas utiliser.
--
--  Ces deux-là sont le calque exact de `releve_suivi` et `releve_avancer`
--  (0005), et pour les mêmes raisons :
--
--  · LA LECTURE REND 0 PLUTÔT QUE RIEN. Un sujet jamais lu n'a pas de
--    ligne, et un curseur absent doit se lire « depuis le début » et non
--    « erreur ». Sans ce `coalesce`, le premier passage sur t99 échouerait
--    au lieu de lire le sujet entier.
--
--  · L'AVANCÉE PREND LE PLUS GRAND, JAMAIS LE DERNIER ARRIVÉ. Deux passages
--    qui se chevauchent — ça arrive, la relève tourne toutes les cinq
--    minutes et un passage peut durer plus longtemps — ne doivent pas faire
--    RECULER le curseur. Un curseur qui recule fait relire, et relire fait
--    retenter ; c'est supportable ici parce que tout est idempotent, mais
--    c'est du travail pour rien et ça finirait par se voir dans le journal.
--
--  ── POURQUOI PAS UNE SEULE FONCTION POUR LES DEUX TABLES ───────────────
--
--  Parce que `releve.forum_id` et `releve_sujet.sujet_id` ne désignent pas
--  la même chose et peuvent valoir le même nombre. Une fonction commune
--  prendrait un identifiant et un type, et ce type serait un paramètre qu'on
--  peut se tromper de valeur — exactement la faute que la 0010 a coûtée.
--  Deux tables, deux fonctions, aucune confusion possible.
-- ═══════════════════════════════════════════════════════════════════════

create or replace function releve_sujet_suivi(p jsonb) returns jsonb as $$
  select coalesce(
    (select jsonb_build_object('sujetId', sujet_id, 'dernierMessage', dernier_message)
       from releve_sujet where sujet_id = (p->>'sujetId')::integer),
    jsonb_build_object('sujetId', (p->>'sujetId')::integer, 'dernierMessage', 0)
  )
$$ language sql stable security definer;

create or replace function releve_sujet_avancer(p jsonb) returns bigint as $$
declare v_apres bigint;
begin
  insert into releve_sujet (sujet_id, dernier_message, passe_le)
  values ((p->>'sujetId')::integer, (p->>'dernierMessage')::bigint, now())
      on conflict (sujet_id) do update
         set dernier_message = greatest(releve_sujet.dernier_message,
                                        excluded.dernier_message),
             passe_le = now()
  returning dernier_message into v_apres;
  return v_apres;
end $$ language plpgsql security definer;

--  LA RELÈVE SEULE, comme la table elle-même (0116). Un joueur n'a aucune
--  raison de savoir où en est la lecture d'un sujet, et encore moins de la
--  déplacer : avancer le curseur de t99 ferait disparaître les demandes
--  d'analyse des autres sans que personne ne s'en aperçoive.
revoke all on function releve_sujet_suivi(jsonb) from public;
revoke all on function releve_sujet_avancer(jsonb) from public;
grant execute on function releve_sujet_suivi(jsonb) to service_role;
grant execute on function releve_sujet_avancer(jsonb) to service_role;
