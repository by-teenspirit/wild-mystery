-- ════════════════════════════════════════════════════════════════════
--  0181 · LES BADGES DE LA FICHE DE LIENS SE COMPTENT SUR ONZE
--
--  Elle affichait « x/8 », le nombre d'arènes de la toute première
--  maquette. Rhode a sept arènes et quatre colosseums, et les seconds
--  comptent comme les premières : « la Ligue, les 11 », 27 décembre
--  2026. Le Dashboard et la Trainer Card disent déjà onze.
--
--  UN SEUL MOTIF CHANGE dans une fonction de huit cents lignes : on relit
--  la définition en place et on remplace ce motif, plutôt que de recopier
--  le tout (c'est la méthode de la 0104). S'il n'y est pas exactement une
--  fois, on s'arrête : la fonction a changé, il faut regarder.
--
--  QUI RÉÉCRIT `fiche_rendue` EN ENTIER après celle-ci doit reprendre
--  `'/11'`, et pas le `'/8'` de la 0177.
-- ════════════════════════════════════════════════════════════════════

do $migration$
declare
  v_def   text := pg_get_functiondef('fiche_rendue(uuid, jsonb)'::regprocedure);
  v_avant constant text := $m$from badge where joueur_id = p_joueur) || '/8'$m$;
  v_apres constant text := $m$from badge where joueur_id = p_joueur) || '/11'$m$;
begin
  --  DÉJÀ PASSÉE : on la laisse.
  if position(v_apres in v_def) > 0 and position(v_avant in v_def) = 0 then
    return;
  end if;
  if (length(v_def) - length(replace(v_def, v_avant, ''))) <> length(v_avant) then
    raise exception 'FICHE_RENDUE_A_CHANGE : le compte des badges n''est pas où on l''attend';
  end if;
  execute replace(v_def, v_avant, v_apres);
end
$migration$;

revoke all on function fiche_rendue(uuid, jsonb) from public;
revoke all on function fiche_rendue(uuid, jsonb) from anon;
