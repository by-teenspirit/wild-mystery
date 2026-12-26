-- ════════════════════════════════════════════════════════════════════
--  0176 · TOUTE L'ÉQUIPE GAGNE DE L'EXPÉRIENCE
--
--  « Quand les pokémons combattent, toute l'équipe gagne de l'xp. Pas
--  seulement celui qui combat. » — Callista, 26 décembre 2026.
--
--  Le registre n'acceptait qu'UNE ligne `xp` par message
--  (`registre_une_fois`, 0001). Six Pokémon qui gagnent au même tour en
--  font six : la clé compte donc aussi le Pokémon. Les autres types
--  n'ont pas de `pokemonId`, leur clé ne change pas.
--
--  À PASSER AVANT de redéployer la relève. Dans l'autre ordre rien ne
--  casse, mais seul le combattant gagne : les lignes du reste de
--  l'équipe sont refusées en silence par l'ancien index.
-- ════════════════════════════════════════════════════════════════════

drop index if exists registre_une_fois;
create unique index registre_une_fois
  on registre (message_id, type, (coalesce(charge->>'pokemonId', '')));

--  repart de la 0003
create or replace function registre_inscrire(p jsonb) returns integer as $$
declare n integer;
begin
  insert into registre (sujet_id, joueur_id, message_id, type, charge, code)
  values (
    (p->>'sujetId')::bigint,
    (p->>'joueurId')::uuid,
    (p->>'messageId')::bigint,
    (p->>'type')::evenement,
    p->'charge',
    p->>'code'
  )
  on conflict (message_id, type, (coalesce(charge->>'pokemonId', ''))) do nothing;
  get diagnostics n = row_count;
  return n;
end $$ language plpgsql security definer;
