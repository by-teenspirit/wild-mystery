--  0125 · Une date porte ses minutes
--
--  ── « date illisible : 2026-12-10T17:40:11+00 » ─────────────────────
--
--  `releve_dernier_passage` écrit sa date avec `to_char(…, 'OF')`
--  depuis la 0005. `OF` rend le décalage SANS ses minutes quand elles
--  sont nulles : `+00` et non `+00:00`. Et `new Date("…+00")` rend
--  `Invalid Date` — la norme demande deux chiffres de chaque côté.
--
--  CE QUE ÇA A COÛTÉ. `rp` et `ménage` lisent cette date pour savoir
--  depuis quand relire. Les deux la recevaient illisible, levaient, et
--  étaient sautées à chaque passage. Et comme une tâche sautée ne note
--  pas son passage, la date restait figée au jour de la panne : une
--  panne qui s'entretient toute seule, pendant une semaine, dans un
--  journal que personne ne lisait parce qu'il criait déjà.
--
--  POURQUOI SEULEMENT LE 10 DÉCEMBRE. Tant que `releve_journal`
--  n'avait aucune ligne pour la tâche, `max()` valait `null` et la
--  fonction rendait `passeLe: null` — ce que le code au-dessus lit
--  très bien. Le défaut était écrit depuis la 0005 et attendait sa
--  première ligne.
--
--  `Z` PLUTÔT QUE `OF`. Tout est stocké en `timestamptz`, donc en UTC ;
--  l'écrire en UTC avec un `Z` littéral retire le format variable du
--  chemin au lieu de le rattraper. Le suffixe ne dépend plus de ce que
--  contient la donnée.
create or replace function releve_dernier_passage(p jsonb) returns jsonb as $$
  select coalesce(
    (select jsonb_build_object(
              'passeLe',
              to_char(max(passe_le) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
       from releve_journal
      where p->>'tache' is null or tache = p->>'tache'),
    jsonb_build_object('passeLe', null)
  )
$$ language sql stable security definer;

--  ── CE QUI RESTE À FAIRE À LA MAIN, UNE FOIS ───────────────────────
--
--  Rien. `rp` et `ménage` relisent depuis leur dernier passage noté,
--  qui est resté au 10 décembre : au premier passage après celle-ci,
--  les deux rattrapent la semaine d'un coup. C'est voulu — c'est
--  exactement ce qu'elles auraient fait chaque jour.
do $verifier$
declare mauvaise text;
begin
  select releve_dernier_passage('{}'::jsonb)->>'passeLe' into mauvaise;
  if mauvaise is not null and mauvaise !~ '(Z|[+-]\d{2}:\d{2})$' then
    raise exception
      'releve_dernier_passage rend encore un decalage sans minutes : %', mauvaise;
  end if;
end
$verifier$;
