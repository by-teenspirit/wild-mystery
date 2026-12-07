-- ════════════════════════════════════════════════════════════════════
--  0106 — le sujet de pension montre qui est dedans
--
--  « ça actualise le sujet pour montrer tous les pokémons en pension,
--  depuis combien de temps, combien de niveaux gagnés. »
--  — 4 décembre 2026.
--
--  ── CE QUI EXISTAIT DÉJÀ, ET CE QUI MANQUAIT ────────────────────────
--
--  La 0065 a écrit toute la pension : ouvrir, confier, prendre, rendre,
--  le rythme par gérant, le plafond, le paiement. Elle est éprouvée.
--  **Et rien ne l'appelle.** Comme le laboratoire avant le 9 octobre,
--  la mécanique tourne à vide : aucun module de navigateur, aucun
--  lecteur dans la relève, aucun sujet de forum branché dessus.
--
--  Ce fichier n'ajoute donc AUCUNE règle de jeu. Il ajoute la seule
--  chose qui manquait pour qu'on puisse regarder : **une lecture**.
--
--  ── POURQUOI UNE FONCTION ET PAS UNE VUE ────────────────────────────
--
--  Parce que les niveaux gagnés ne sont pas dans la table. Ils se
--  calculent à l'instant où on regarde, à partir de la date de prise
--  et du rythme du gérant, et `rendre_pension` refait ce calcul au
--  moment de rendre. Une colonne les figerait à la valeur du dernier
--  passage ; une vue ne pourrait pas appeler `pension_jours_par_niveau`
--  avec le bon gérant par ligne.
--
--  L'ARITHMÉTIQUE EST RECOPIÉE DE `rendre_pension`, MOT POUR MOT :
--
--      jours  = now()::date - accepte_le::date
--      gagnes = least(pension_plafond(), jours / pas)
--
--  Un tableau qui annoncerait trois niveaux là où le retrait en donne
--  deux serait pire que pas de tableau — on viendrait réclamer le
--  troisième. Le contrat tient les deux côte à côte pour cette raison.
--
--  ── CE QUE LA LECTURE MONTRE, ET À QUI ──────────────────────────────
--
--  OUVERTE À `anon`, comme `pension_du_sujet` : le sujet est public, et
--  savoir qui a déposé quoi EST la demande. Ce qui sort est ce qui
--  serait écrit dans le message si on l'écrivait à la main — un pseudo,
--  une espèce, un surnom, des dates. Rien de ce qu'une politique
--  protège ailleurs : ni pokédollars, ni adresse, ni identifiant de
--  compte.
--
--  `security definer` EST DONC DÉLIBÉRÉ. La politique « chacun lit les
--  siens » sur `pension` reste vraie pour tout le reste ; cette
--  fonction-ci est la seule porte, elle ne rend que ce sujet-là, et
--  elle ne rend rien si la pension est fermée.
-- ════════════════════════════════════════════════════════════════════

create or replace function pensionnaires_du_sujet(p jsonb)
returns jsonb as $$
declare
  v_sujet integer := (p->>'sujetId')::integer;
  v_g     pension_gerance%rowtype;
  v_pas   integer;
begin
  if v_sujet is null then
    return '[]'::jsonb;
  end if;

  select * into v_g from pension_gerance
   where sujet_id = v_sujet and fermee_le is null;
  if not found then
    --  PAS DE PENSION OUVERTE ICI : un tableau vide, pas `null`. Le
    --  navigateur affiche « personne pour l'instant » dans les deux
    --  cas, et un `null` l'obligerait à distinguer deux riens.
    return '[]'::jsonb;
  end if;

  v_pas := pension_jours_par_niveau(v_g.gerant_id);

  return coalesce((
    select jsonb_agg(x order by x->>'deposeLe')
      from (
        select jsonb_build_object(
                 'pensionId', d.id,
                 'pseudo', j.pseudo,
                 'especeId', k.espece_id,
                 'espece', e.nom_fr,
                 --  LE SURNOM S'IL Y EN A UN. Vide plutôt que `null` :
                 --  le navigateur l'écrit tel quel.
                 'surnom', coalesce(k.surnom, ''),
                 'niveauAuDepot', d.niveau_au_depot,
                 'deposeLe', to_char(d.depose_le, 'YYYY-MM-DD"T"HH24:MI:SSOF'),
                 --  NUL TANT QUE LE GÉRANT N'A PAS PRIS. Le séjour ne
                 --  commence qu'à la prise — c'est `rendre_pension` qui
                 --  le dit, et c'est pour ça qu'un dépôt qui attend
                 --  gagne zéro niveau.
                 'acceptePar',
                   case when d.accepte_le is null then null
                        else to_char(d.accepte_le, 'YYYY-MM-DD"T"HH24:MI:SSOF') end,
                 'jours',
                   case when d.accepte_le is null then 0
                        else greatest(0, (now()::date - d.accepte_le::date)) end,
                 --  LA MÊME FORMULE QUE `rendre_pension`, et le contrat
                 --  tient les deux côte à côte.
                 'niveauxGagnes',
                   case when d.accepte_le is null then 0
                        else least(
                               pension_plafond(),
                               greatest(0, (now()::date - d.accepte_le::date)) / v_pas
                             ) end,
                 'tarif', d.tarif
               ) as x
          from pension d
          join joueur j on j.id = d.joueur_id
          join pokemon k on k.id = d.pokemon_id
          join espece e on e.id = k.espece_id
         where d.gerant_id is not distinct from v_g.gerant_id
           and d.recupere_le is null
      ) s
  ), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, extensions;

revoke all on function pensionnaires_du_sujet(jsonb) from public;
grant execute on function pensionnaires_du_sujet(jsonb) to anon, authenticated, service_role;

comment on function pensionnaires_du_sujet(jsonb) is
  'Qui est en pension dans ce sujet, depuis quand, et combien de '
  'niveaux il a gagnés à l''instant où on regarde. Même arithmétique '
  'que rendre_pension (0106).';
