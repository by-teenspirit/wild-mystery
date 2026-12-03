-- ════════════════════════════════════════════════════════════════════
--  0102 — une clôture ne tombe pas sur ses étoiles
--
--  TROUVÉ LE 3 DÉCEMBRE, en montant une base neuve pour éprouver la
--  0101 : la suite pgTAP s'arrêtait à son onzième contrôle, sur
--
--      ERROR: cannot extract elements from an object
--      PL/pgSQL function etoiler_a_la_cloture() line 13
--
--  ── CE QUI SE PASSE ────────────────────────────────────────────────
--
--  `cloture.resultat` porte la liste des versements, un par joueur :
--  la 0012 y écrit `p->'versements'`, qui est un TABLEAU. Le
--  déclencheur de la 0063 la relit avec `jsonb_array_elements`, et se
--  garde du NULL par un `coalesce(…, '[]')`.
--
--  MAIS `coalesce` NE GARDE QUE DU NULL. Un `resultat` qui serait un
--  objet — `{}` — passe le `coalesce` et casse `jsonb_array_elements`.
--  Et comme le déclencheur est `after insert`, c'est L'INSERTION DE LA
--  CLÔTURE qui échoue : le RP ne se ferme pas du tout.
--
--  ── POURQUOI ON LE RÉPARE ALORS QUE ÇA N'ARRIVE PAS ────────────────
--
--  Aujourd'hui, personne n'écrit un objet là : `cloturer_un_sujet`
--  passe un tableau ou rien. Le défaut ne s'est montré que dans un
--  DÉCOR de test, qui disait `'{}'` — et il est corrigé de son côté
--  aussi.
--
--  Il se répare quand même, parce que la conséquence est démesurée :
--  une étoile de bonheur est un BONUS, et un bonus n'a pas le droit
--  d'empêcher une clôture. Le jour où un appelant enverra
--  `versements` sous une autre forme — un objet indexé par joueur,
--  par exemple, ce qui est une idée naturelle —, le RP refusera de se
--  fermer et le message d'erreur parlera de JSON.
--
--  LA FORME ATTENDUE EST DITE, ET CE QUI N'EST PAS ELLE NE DONNE PAS
--  D'ÉTOILE. On ne devine pas ce qu'un objet voulait dire : on ne
--  compte personne, et la clôture passe.
-- ════════════════════════════════════════════════════════════════════

create or replace function etoiler_a_la_cloture()
returns trigger as $$
begin
  --  ── QUI A CLÔTURÉ, LU DANS `resultat` ─────────────────────────────
  --
  --  `cloture.resultat` porte les versements, un par joueur, avec son
  --  `joueurId`. C'est la seule trace par joueur qu'une clôture laisse :
  --  `clos_par` ne nomme que le premier, et un RP à plusieurs en a
  --  autant que de participants.
  --
  --  TOUS CEUX QUI ONT ÉCRIT, DONC, et pas seulement celui qui a tapé
  --  le mot. Un RP à deux fait monter les deux équipes : c'est le lien
  --  avec le Pokémon qu'on compte, et les deux joueurs l'ont noué.
  update pokemon p
     set etoiles = least(5, p.etoiles + 1)
   where p.emplacement = 'equipe'
     --  LES OBSCURS SONT HORS DE CE COMPTE. Leur jauge est une
     --  conscience, elle monte au COMBAT et pas au RP, et la faire
     --  monter ici donnerait deux horloges à la même colonne.
     and p.obscur = false
     and p.etoiles < 5
     and p.joueur_id in (
       select (v->>'joueurId')::uuid
         --  `jsonb_typeof` ET PAS `coalesce` SEUL, 0102 : le second ne
         --  garde que du NULL, et un objet casse la lecture — donc
         --  l'insertion de la clôture, donc la fermeture du RP. Une
         --  étoile est un bonus ; un bonus ne bloque rien.
         from jsonb_array_elements(
           case
             when jsonb_typeof(new.resultat) = 'array' then new.resultat
             else '[]'::jsonb
           end
         ) v
        where (v->>'joueurId') is not null
     );
  return new;
end $$ language plpgsql security definer set search_path = public, extensions;

--  LE DÉCLENCHEUR NE CHANGE PAS : `create or replace function` suffit,
--  il pointe sur le nom. On ne le refait pas pour ne pas le perdre
--  entre le `drop` et le `create` si la migration s'arrête au milieu.

revoke all on function etoiler_a_la_cloture() from public, anon, authenticated;
