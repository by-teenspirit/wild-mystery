-- ════════════════════════════════════════════════════════════════════
--  0130 · Le tarif se compte par jour
--
--  ── CE QUI CHANGE ───────────────────────────────────────────────────
--
--  18 décembre : « la valeur sera 100 par jour ». `pension_gerance.tarif`
--  n'est plus une somme forfaitaire par séjour, c'est un PRIX PAR JOUR
--  de garde.
--
--  ── LES TROIS RÈGLES, TRANCHÉES AVEC ELLE ───────────────────────────
--
--  « Par jour » ne suffisait pas à décider. Trois questions posées, et
--  trois réponses qui sont des décisions de jeu, pas des miennes :
--
--  1 · AVANT LE PREMIER NIVEAU, RIEN N'EST DÛ. Un séjour de trois jours
--      qui n'a rien donné ne se paie pas. C'est la règle que la 0065
--      tient déjà, reprise de l'annexe V1 — « régler ainsi la somme
--      demandée » vient APRÈS « lorsque les niveaux sont atteints ».
--      Elle ne bouge pas : « 100 par jour » veut dire « 100 par jour,
--      une fois le premier niveau tombé ».
--
--  2 · LE COMPTEUR S'ARRÊTE AU PLAFOND. Dix niveaux chez Aulne, c'est
--      cent jours. Au-delà le Pokémon ne gagne plus rien, donc il ne
--      coûte plus rien — sinon un séjour oublié six mois se chiffrerait
--      à dix-huit mille pokédollars, pour zéro niveau de plus.
--
--  3 · LE TARIF RESTE CELUI DE CHAQUE PENSION. Aulne passe à 100 ; un
--      gérant joueur garde le sien, libre, et le compte maintenant par
--      jour comme tout le monde.
--
--  ── LE PLAFOND EN JOURS NE S'ÉCRIT PAS, IL SE DÉDUIT ────────────────
--
--  `pension_plafond()` niveaux à `pension_jours_par_niveau()` jours
--  pièce. L'écrire en dur ferait un troisième nombre à tenir d'accord
--  avec les deux autres, et c'est exactement ainsi qu'on se retrouve
--  avec une barre pleine sous un texte qui dit le contraire.
-- ════════════════════════════════════════════════════════════════════

--  ── CE QUE LA COLONNE VEUT DIRE ─────────────────────────────────────
comment on column pension_gerance.tarif is
  'Pokédollars par JOUR de garde, depuis la 0130 (c''était une somme '
  'forfaitaire par séjour). Rien n''est dû tant qu''aucun niveau n''est '
  'tombé, et le compteur de jours s''arrête au plafond.';

--  ── LE TARIF D'AULNE ────────────────────────────────────────────────
--
--  La 0128 avait semé 0, faute de savoir : c'était le choix qui ne peut
--  faire payer personne par erreur. Il est décidé maintenant.
--
--  ON NE TOUCHE QU'À LA PENSION PUBLIQUE : `gerant_id is null`. Écraser
--  le tarif d'un gérant joueur serait décider à sa place.
update pension_gerance
   set tarif = 100
 where gerant_id is null
   and fermee_le is null;

--  ── LES JOURS QU'ON FAIT PAYER ──────────────────────────────────────
--
--  Sortie en fonction plutôt qu'écrite dans `rendre_pension` : la
--  planche doit annoncer AVANT de cliquer exactement ce que la base
--  prendra, et le contrat la mesure des deux côtés. Un calcul en double
--  est un prix qui finit par diverger de son annonce.
create or replace function pension_jours_factures(
  p_gerant uuid,
  p_jours integer,
  p_niveaux integer
) returns integer as $$
  select case
    --  RIEN TANT QU'AUCUN NIVEAU N'EST TOMBÉ (règle 1).
    when coalesce(p_niveaux, 0) <= 0 then 0
    --  ET PAS AU-DELÀ DU PLAFOND (règle 2).
    else least(
      greatest(coalesce(p_jours, 0), 0),
      pension_plafond() * pension_jours_par_niveau(p_gerant)
    )
  end
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function pension_jours_factures(uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function pension_jours_factures(uuid, integer, integer) to service_role;

comment on function pension_jours_factures(uuid, integer, integer) is
  'Les jours de garde facturables d''un séjour : zéro avant le premier '
  'niveau, et jamais plus que le plafond en jours (0130).';

--  ── ET LA REPRISE PRÉLÈVE CE QU'IL FAUT ─────────────────────────────
--
--  Seul le montant change. Tout le reste de `rendre_pension` — le
--  verrou, le refus `ARGENT_INSUFFISANT` qui laisse le Pokémon en
--  pension plutôt que de lever, le versement au gérant, le retour en
--  boîte — est recopié tel quel depuis la 0108.
create or replace function rendre_pension(p jsonb)
returns jsonb as $$
declare
  v_pension uuid   := nullif(p->>'pensionId', '')::uuid;
  v_joueur  uuid   := nullif(p->>'joueurId', '')::uuid;
  v_sujet   integer := nullif(p->>'sujetId', '')::integer;
  v_message bigint := (p->>'messageId')::bigint;
  v_d       pension%rowtype;
  v_jours   integer;
  v_pas     integer;
  v_gagnes  smallint;
  v_solde   integer;
  v_niveau  smallint;
  v_du       integer;
  v_factures integer;
begin
  --  ── LE DÉPÔT SE RÉSOUT, OU SE NOMME ──────────────────────────────
  --
  --  L'IDENTIFIANT PASSE DEVANT, comme pour `confier` : les contrats de
  --  la 0065 le donnent, et ils doivent se comporter comme avant.
  if v_pension is null then
    if v_sujet is null or v_joueur is null then
      raise exception 'rendre_pension : ni pensionId ni (sujetId, joueurId) dans %', p::text;
    end if;
    v_pension := pension_a_reprendre(p);
    if v_pension is null then
      --  RIEN À REPRENDRE ICI, et c'est un cas du jeu : le joueur a
      --  peut-être déjà repris, ou son dépôt attend encore chez un
      --  gérant qui ne l'a pas pris.
      return jsonb_build_object('rendu', false, 'raison', 'RIEN_EN_PENSION_ICI');
    end if;
  end if;

  select * into v_d from pension where id = v_pension and recupere_le is null for update;
  if not found then
    return jsonb_build_object('rendu', false, 'raison', 'DEJA_RENDU');
  end if;
  if v_joueur is not null and v_d.joueur_id <> v_joueur then
    return jsonb_build_object('rendu', false, 'raison', 'PAS_LE_TIEN');
  end if;
  --  PAS ENCORE PRIS : il attend à la porte du gérant. Le rendre
  --  maintenant serait le rendre sans séjour — et sans rien à payer,
  --  ce qui est juste, mais le joueur doit savoir pourquoi il ne gagne
  --  rien.
  if v_d.accepte_le is null then
    return jsonb_build_object('rendu', false, 'raison', 'PAS_ENCORE_PRIS');
  end if;

  --  ── L'ARITHMÉTIQUE DE LA 0002, AVEC LE RYTHME DE LA PENSION ───────
  v_pas   := pension_jours_par_niveau(v_d.gerant_id);
  v_jours := greatest(0, (now()::date - v_d.accepte_le::date));
  v_gagnes := least(pension_plafond(), (v_jours / v_pas))::smallint;

  --  ── CE QUE ÇA COÛTE, PAR JOUR (0130) ──────────────────────────────
  --
  --  `tarif` est un prix par JOUR depuis le 18 décembre. Les jours
  --  facturables sortent de `pension_jours_factures`, qui tient les
  --  deux règles : rien avant le premier niveau, et plus rien après le
  --  plafond.
  v_factures := pension_jours_factures(v_d.gerant_id, v_jours, v_gagnes);
  v_du       := v_d.tarif * v_factures;

  --  ── ON PAIE CE QU'ON A OBTENU, ET SEULEMENT SI ON A OBTENU ────────
  --
  --  Zéro niveau, zéro pokédollar. Un séjour de trois jours chez un
  --  gérant à sept jours par niveau n'a rien donné : le faire payer
  --  serait faire payer l'attente, et l'annexe V1 dit l'inverse —
  --  « régler ainsi la somme demandée » vient APRÈS « lorsque les
  --  niveaux sont atteints ».
  if v_du > 0 then
    select pokedollars into v_solde from joueur where id = v_d.joueur_id for update;
    if v_solde < v_du then
      --  UN REFUS, PAS UNE LEVÉE : le Pokémon reste en pension, et le
      --  joueur reviendra avec l'argent. Un `raise` annulerait la
      --  transaction et donc la trace du refus — la forme de
      --  `boutique_servir` (0011).
      return jsonb_build_object(
        'rendu', false, 'raison', 'ARGENT_INSUFFISANT',
        'tarif', v_du, 'solde', v_solde, 'niveaux', v_gagnes,
        'jours', v_jours, 'joursFactures', v_factures
      );
    end if;
    update joueur set pokedollars = pokedollars - v_du where id = v_d.joueur_id;
    --  LE GÉRANT TOUCHE. Chez Aulne, `gerant_id` est nul et l'argent
    --  disparaît : il n'a pas de porte-monnaie, et lui en inventer un
    --  ferait une ligne de joueur qui n'est pas un joueur.
    if v_d.gerant_id is not null then
      update joueur set pokedollars = pokedollars + v_du where id = v_d.gerant_id;
    end if;
  end if;

  --  ── LE POKÉMON REVIENT, EN BOÎTE ──────────────────────────────────
  --
  --  Jamais en équipe : c'est au joueur de l'y remettre depuis son
  --  carnet, comme pour une capture. Et sa position reste nulle — la
  --  0035 avait trouvé que `rendre_pension` remettait un Pokémon à une
  --  place désormais prise.
  update pokemon
     set niveau = least(100, niveau + v_gagnes),
         xp = greatest(xp, seuil(least(100, niveau + v_gagnes)::smallint)),
         emplacement = 'boite',
         position = null
   where id = v_d.pokemon_id
  returning niveau into v_niveau;

  update pension
     set recupere_le = now(),
         niveaux_gagnes = v_gagnes,
         paye = v_du,
         rendu_par = v_message
   where id = v_pension;

  return jsonb_build_object(
    'rendu', true, 'pensionId', v_pension,
    'niveaux', v_gagnes, 'jours', v_jours, 'joursParNiveau', v_pas,
    'paye', v_du, 'parJour', v_d.tarif, 'joursFactures', v_factures,
    'niveau', v_niveau,
    'publique', v_d.gerant_id is null,
    'gerant', (select pseudo from joueur where id = v_d.gerant_id),
    'surnom', (select surnom from pokemon where id = v_d.pokemon_id),
    'especeId', (select espece_id from pokemon where id = v_d.pokemon_id)
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function rendre_pension(jsonb) from public, anon, authenticated;
grant execute on function rendre_pension(jsonb) to service_role;

comment on function rendre_pension(jsonb) is
  'Reprend un Pokémon : compte les niveaux, prélève le tarif PAR JOUR '
  '(0130) et le verse au gérant, et le remet en boîte.';
