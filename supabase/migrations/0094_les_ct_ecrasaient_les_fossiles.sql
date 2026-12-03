-- ════════════════════════════════════════════════════════════════════
--  0094 · Les CT écrasaient les fossiles
--
--  « La fouille ne fonctionne pas » — 3 décembre, sur le message 15756
--  de /t1020. Le tirage de ce message-là, rejoué à l'identique (la
--  graine est le numéro du message), rend « un morceau de Fossile
--  Plaque ». Rien n'a été posté, et le sac n'a rien reçu.
--
--  ── LA COLLISION ────────────────────────────────────────────────────
--
--  Les objets du jeu se rangent par plages :
--
--      990 001 … 990 999   le catalogue      (data/objets.json)
--      991 001 … 991 011   les fossiles      (data/fossiles.json)
--      991 101 … 991 111   leurs morceaux    (idem)
--
--  La 0090 a posé les cent CT en 991000 + numéro, donc 991000 … 991099.
--  Les onze premières ont recouvert LES ONZE FOSSILES ENTIERS. Relevé
--  en base après avoir semé : l'objet 991008 ne s'appelle plus
--  « Fossile Plaque » mais « CT08 — Ultralaser ».
--
--  Le commentaire d'`outils/ct.py` disait pourtant la règle : « la
--  plage 990xxx est celle du catalogue, et les deux ne doivent jamais
--  se croiser ». Il regardait le catalogue et oubliait les fossiles,
--  qui vivent dans un troisième fichier. Les quatre plages sont
--  maintenant écrites ensemble, dans l'en-tête de cet outil.
--
--  ── CE QUE CETTE MIGRATION FAIT, ET CE QU'ELLE NE FAIT PAS ──────────
--
--  ELLE ENLÈVE les CT mal numérotées, pour que le seed des fossiles
--  puisse remettre les onze fossiles à leur place. Les CT reviennent
--  en 992000 + numéro, semées par `supabase/seeds/ct.sql`.
--
--  ELLE NE SÈME RIEN. Les seeds sont des seeds : `bash outils/semer.sh`
--  après cette migration, et dans cet ordre — les fossiles d'abord, les
--  CT ensuite, ce que le script fait déjà.
--
--  ELLE REFUSE DE S'EXÉCUTER si quelqu'un détient une de ces CT dans
--  son sac. Ce n'est pas prévu — les CT ne sont pas encore en vente —
--  mais supprimer l'objet d'un sac sans le dire serait pire que de
--  s'arrêter. La clé étrangère de `sac` le ferait de toute façon ; le
--  message, lui, dirait « violates foreign key constraint ». Celui
--  d'en dessous dit quoi faire.
--
--  SUR UNE BASE QUI N'A JAMAIS SEMÉ LES CT — celle du forum, au
--  3 décembre — elle ne touche à rien et c'est normal.
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_sacs integer;
  v_ct   integer;
begin
  select count(*) into v_sacs
    from sac s join objet o on o.id = s.objet_id
   where o.famille = 'ct' and o.id between 991000 and 991099
     and s.quantite > 0;

  if v_sacs > 0 then
    raise exception
      'Des CT mal numérotées (991000-991099) sont dans % sac(s). '
      'Elles occupent la place des fossiles. Vide ces lignes de `sac` '
      'ou rends leur prix aux joueurs, puis relance cette migration.',
      v_sacs;
  end if;

  --  L'ORDRE COMPTE : `ct` pointe sur `objet`, et `ct_espece` ne pointe
  --  que sur le numéro — elle sera réécrite par le seed, aux mêmes
  --  numéros, et n'a donc rien à perdre ici.
  delete from ct where objet_id between 991000 and 991099;
  get diagnostics v_ct = row_count;
  delete from objet where famille = 'ct' and id between 991000 and 991099;

  if v_ct > 0 then
    raise notice
      '% CT mal numérotées retirées. Les onze fossiles entiers '
      'reviennent avec `bash outils/semer.sh` (fossiles puis CT).', v_ct;
  end if;
end $$;

--  ── ET ON EMPÊCHE QUE ÇA REVIENNE ───────────────────────────────────
--
--  Une contrainte, pas un commentaire : la prochaine fois que
--  quelqu'un sèmera des CT dans la plage des fossiles, la base
--  refusera au lieu d'écraser onze lignes en silence.
--
--  ELLE PORTE SUR LA FAMILLE, pas sur la table `ct` : c'est l'objet
--  qui est au mauvais endroit, et c'est lui qu'il faut arrêter.
alter table objet drop constraint if exists objet_ct_hors_des_fossiles;
alter table objet add constraint objet_ct_hors_des_fossiles
  check (famille <> 'ct' or id >= 992000);

comment on constraint objet_ct_hors_des_fossiles on objet is
  'Les CT se numérotent à partir de 992000. En-dessous vivent le '
  'catalogue (990xxx) et les fossiles (991xxx), et les CT les ont '
  'écrasés une fois (0094).';
