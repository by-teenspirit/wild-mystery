--  Les droits d'exécution — GARANTIE ENGENDRÉE, NE PAS ÉDITER
--
--  Régénérer : python3 outils/garde-droits.py
--  La règle 49 du garde-fou refuse qu'elle prenne du retard.
--
--  Le 15 décembre, `journal_dernieres` a perdu son droit `anon` sans
--  que rien ne crie : la 0008 révoque `execute on all functions from
--  anon` et, au SECOND montage, atteint des fonctions écrites après
--  elle. pgTAP ne le voyait pas — il tourne en `postgres`, qui a tous
--  les droits et ne se pose jamais la question.
--
--  Un droit perdu ne casse pas un essai. Il casse une page, chez un
--  joueur, sans message.

begin;
select plan(353);

--  ── 1 · LE NAVIGATEUR PEUT APPELER CE QU'IL APPELLE ───────────
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler accorder_un_badge')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'accorder_un_badge' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler accorder_un_palier')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'accorder_un_palier' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler apprendre_une_capacite')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'apprendre_une_capacite' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler arbre_de')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'arbre_de' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler arbre_propositions')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'arbre_propositions' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler badges_du_membre')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'badges_du_membre' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler breche_ouverte')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'breche_ouverte' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler breches_du_staff')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'breches_du_staff' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler capacites_a_venir')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'capacites_a_venir' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler carnet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carnet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler carnet_de_la_session')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carnet_de_la_session' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler carnet_usage')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carnet_usage' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler carnet_usage_lire')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carnet_usage_lire' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler carte_dresseur')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carte_dresseur' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler coin_garder')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'coin_garder' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler coin_noter')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'coin_noter' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler coin_retirer')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'coin_retirer' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler combat_du_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'combat_du_sujet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler decerner_depuis_le_staff')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'decerner_depuis_le_staff' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler defi_du_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'defi_du_sujet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler deplacer_une_capacite')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'deplacer_une_capacite' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler dire_a_l_atelier')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'dire_a_l_atelier' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler donner_un_pokemon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'donner_un_pokemon' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler donner_un_super_bonbon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'donner_un_super_bonbon' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler dresseurs_a_defier')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'dresseurs_a_defier' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler ecrire_mon_arbre')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ecrire_mon_arbre' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler engagements_de_la_session')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'engagements_de_la_session' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler evenement_enregistrer')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'evenement_enregistrer' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler evenement_supprimer')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'evenement_supprimer' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler evenements_du_membre')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'evenements_du_membre' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler evolutions_du_pokemon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'evolutions_du_pokemon' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler faire_evoluer')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'faire_evoluer' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler famille_sur_le_forum')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'famille_sur_le_forum' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler fermer_la_breche')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fermer_la_breche' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler fiche_a_publier')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fiche_a_publier' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler fiche_apercu')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fiche_apercu' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler fiche_blocs_par_defaut')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fiche_blocs_par_defaut' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler fiche_du_membre')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fiche_du_membre' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler fiche_est_publiee')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fiche_est_publiee' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler fiche_retrouvee')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fiche_retrouvee' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler finir_mon_sprint')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'finir_mon_sprint' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler infobulles')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'infobulles' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler l_atelier')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'l_atelier' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler lancer_un_sprint')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'lancer_un_sprint' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler le_salon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'le_salon' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler les_evenements')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'les_evenements' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler les_roles')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'les_roles' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler lier_mon_personnage')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'lier_mon_personnage' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler ma_pension')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ma_pension' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler ma_validation')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ma_validation' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler marche_du_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'marche_du_sujet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler medailles_a_decerner')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'medailles_a_decerner' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler membres_a_lier')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'membres_a_lier' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler membres_pour_le_staff')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'membres_pour_le_staff' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mes_evolutions_pretes')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mes_evolutions_pretes' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mes_oeufs')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mes_oeufs' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mes_stats_d_ecriture')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mes_stats_d_ecriture' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mission_enregistrer')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mission_enregistrer' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mission_finie')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mission_finie' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mission_supprimer')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mission_supprimer' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler missions_du_membre')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'missions_du_membre' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler missions_du_staff')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'missions_du_staff' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_arbre')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_arbre' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_avancement')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_avancement' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_coin')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_coin' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_combat')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_combat' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_double')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_double' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_ecriture')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_ecriture' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_marche')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_marche' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_miracle')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_miracle' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_pokedex_des_formes')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_pokedex_des_formes' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_refuge')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_refuge' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler mon_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_sujet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler nom_lever')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'nom_lever' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler nom_reserver')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'nom_reserver' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler noms_reserves')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noms_reserves' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler noms_reserves_du_staff')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noms_reserves_du_staff' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler noter_une_mission')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_une_mission' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler noter_une_participation')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_une_participation' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler offrir')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'offrir' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler oublier_une_capacite')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'oublier_une_capacite' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler ouvrir_une_breche')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ouvrir_une_breche' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler pensionnaires_du_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pensionnaires_du_sujet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler portes_du_profil')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'portes_du_profil' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler ranger')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ranger' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler ranger_un_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ranger_un_sujet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler refuge_du_mois')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuge_du_mois' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler rejoindre_le_sprint')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rejoindre_le_sprint' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler releve_etat')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_etat' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler renommer_un_pokemon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'renommer_un_pokemon' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler repertoire')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'repertoire' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler reprendre_l_objet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'reprendre_l_objet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler retirer_des_pokedollars')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'retirer_des_pokedollars' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler retirer_un_badge')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'retirer_un_badge' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler retirer_une_medaille')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'retirer_une_medaille' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler role_lacher')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'role_lacher' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler role_tenir')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'role_tenir' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler rp_demande_geste')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demande_geste' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler rp_demandes_du_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demandes_du_sujet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler salon_annoncer')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'salon_annoncer' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler salon_deplacer')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'salon_deplacer' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler salon_dire')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'salon_dire' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler salon_enregistrer')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'salon_enregistrer' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler salon_nouvelles')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'salon_nouvelles' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler salon_reagir')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'salon_reagir' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler salon_regler')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'salon_regler' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler salon_vu')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'salon_vu' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler salons_pour_le_staff')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'salons_pour_le_staff' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler staff_avant_validation')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'staff_avant_validation' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler staff_changer_de_groupe')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'staff_changer_de_groupe' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler staff_membres_valides')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'staff_membres_valides' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler sujets_clos_a_ranger')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'sujets_clos_a_ranger' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler tenir_un_objet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'tenir_un_objet' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler trier_les_boites')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'trier_les_boites' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler utiliser_une_ct')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'utiliser_une_ct' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler valider_depuis_le_staff')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'valider_depuis_le_staff' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler vie_de_rhode')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'vie_de_rhode' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler visage_lever')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'visage_lever' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler visage_reserver')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'visage_reserver' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler visages')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'visages' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler visages_reserves')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'visages_reserves' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler visages_reserves_du_staff')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'visages_reserves_du_staff' limit 1;
select ok(has_function_privilege('authenticated', p.oid, 'execute'),
          'un joueur connecté peut appeler visages_retenus')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'visages_retenus' limit 1;

--  ── 2 · LES LECTURES PUBLIQUES RESTENT PUBLIQUES ──────────────
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire carnet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carnet' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire carnet_usage')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carnet_usage' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire carte_dresseur')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carte_dresseur' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire combat_du_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'combat_du_sujet' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire defi_du_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'defi_du_sujet' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire infobulles')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'infobulles' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire ma_pension')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ma_pension' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire marche_du_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'marche_du_sujet' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire mon_combat')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_combat' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire mon_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'mon_sujet' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire pensionnaires_du_sujet')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pensionnaires_du_sujet' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire repertoire')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'repertoire' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire vie_de_rhode')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'vie_de_rhode' limit 1;
select ok(has_function_privilege('anon', p.oid, 'execute'),
          'un visiteur déconnecté peut encore lire visages_retenus')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'visages_retenus' limit 1;

--  ── 3 · LA RELÈVE RESTE FERMÉE ────────────────────────────────
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'accepter_un_defi reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'accepter_un_defi' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'accepter_un_defi reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'accepter_un_defi' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'analyse_annonce_echouee reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'analyse_annonce_echouee' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'analyse_annonce_echouee reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'analyse_annonce_echouee' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'analyse_annoncee reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'analyse_annoncee' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'analyse_annoncee reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'analyse_annoncee' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'analyses_a_annoncer reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'analyses_a_annoncer' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'analyses_a_annoncer reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'analyses_a_annoncer' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'appliquer_cloture reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'appliquer_cloture' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'appliquer_cloture reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'appliquer_cloture' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'arreter_un_duel reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'arreter_un_duel' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'arreter_un_duel reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'arreter_un_duel' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'avantage_disponible reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'avantage_disponible' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'avantage_disponible reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'avantage_disponible' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'avantages_du_message reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'avantages_du_message' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'avantages_du_message reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'avantages_du_message' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'balayer_les_medailles reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'balayer_les_medailles' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'balayer_les_medailles reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'balayer_les_medailles' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'boutique_reprendre reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'boutique_reprendre' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'boutique_reprendre reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'boutique_reprendre' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'boutique_servir reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'boutique_servir' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'boutique_servir reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'boutique_servir' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'carnet_enregistrer_reclamation reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carnet_enregistrer_reclamation' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'carnet_enregistrer_reclamation reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carnet_enregistrer_reclamation' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'carte_echouee reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carte_echouee' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'carte_echouee reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carte_echouee' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'carte_postee reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carte_postee' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'carte_postee reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carte_postee' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'carte_publiee reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carte_publiee' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'carte_publiee reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'carte_publiee' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'cartes_a_poster reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cartes_a_poster' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'cartes_a_poster reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cartes_a_poster' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'cartes_a_publier reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cartes_a_publier' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'cartes_a_publier reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cartes_a_publier' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'catalogue_nom_espece reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'catalogue_nom_espece' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'catalogue_nom_espece reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'catalogue_nom_espece' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'catalogue_nom_objet reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'catalogue_nom_objet' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'catalogue_nom_objet reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'catalogue_nom_objet' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'cloture_bilan_echoue reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_bilan_echoue' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'cloture_bilan_echoue reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_bilan_echoue' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'cloture_bilan_poste reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_bilan_poste' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'cloture_bilan_poste reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_bilan_poste' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'cloture_deja reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_deja' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'cloture_deja reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_deja' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'cloture_verrou_echoue reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_verrou_echoue' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'cloture_verrou_echoue reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_verrou_echoue' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'cloture_verrouillee reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_verrouillee' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'cloture_verrouillee reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'cloture_verrouillee' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'clotures_a_verrouiller reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'clotures_a_verrouiller' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'clotures_a_verrouiller reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'clotures_a_verrouiller' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'clotures_sans_bilan reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'clotures_sans_bilan' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'clotures_sans_bilan reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'clotures_sans_bilan' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'combat_pour_jouer reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'combat_pour_jouer' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'combat_pour_jouer reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'combat_pour_jouer' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'confier_un_pokemon reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'confier_un_pokemon' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'confier_un_pokemon reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'confier_un_pokemon' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'demander_une_analyse reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'demander_une_analyse' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'demander_une_analyse reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'demander_une_analyse' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'double_pour_jouer reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'double_pour_jouer' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'double_pour_jouer reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'double_pour_jouer' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'entrer_dans_la_breche reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'entrer_dans_la_breche' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'entrer_dans_la_breche reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'entrer_dans_la_breche' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'etat_du_joueur reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'etat_du_joueur' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'etat_du_joueur reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'etat_du_joueur' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'faire_eclore reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'faire_eclore' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'faire_eclore reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'faire_eclore' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'fermer_un_defi reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fermer_un_defi' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'fermer_un_defi reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fermer_un_defi' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'fouille_a_echoue reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fouille_a_echoue' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'fouille_a_echoue reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fouille_a_echoue' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'fouille_inscrire reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fouille_inscrire' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'fouille_inscrire reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fouille_inscrire' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'fouille_postee reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fouille_postee' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'fouille_postee reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fouille_postee' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'fouilles_a_poster reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fouilles_a_poster' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'fouilles_a_poster reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'fouilles_a_poster' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'heure_locale_du_joueur reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'heure_locale_du_joueur' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'heure_locale_du_joueur reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'heure_locale_du_joueur' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'jouer_un_tour reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'jouer_un_tour' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'jouer_un_tour reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'jouer_un_tour' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'jouer_un_tour_double reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'jouer_un_tour_double' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'jouer_un_tour_double reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'jouer_un_tour_double' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'joueur_du_compte reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'joueur_du_compte' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'joueur_du_compte reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'joueur_du_compte' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'joueur_renommer reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'joueur_renommer' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'joueur_renommer reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'joueur_renommer' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'marche_traiter reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'marche_traiter' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'marche_traiter reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'marche_traiter' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'menage_oublier_les_abandons reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'menage_oublier_les_abandons' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'menage_oublier_les_abandons reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'menage_oublier_les_abandons' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'miracle_echanger reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'miracle_echanger' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'miracle_echanger reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'miracle_echanger' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'nature_du_joueur reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'nature_du_joueur' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'nature_du_joueur reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'nature_du_joueur' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'natures_du_sujet reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'natures_du_sujet' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'natures_du_sujet reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'natures_du_sujet' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'noter_l_aide reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_l_aide' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'noter_l_aide reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_l_aide' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'noter_les_bienvenues reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_les_bienvenues' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'noter_les_bienvenues reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_les_bienvenues' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'noter_les_idees reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_les_idees' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'noter_les_idees reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_les_idees' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'noter_les_messages reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_les_messages' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'noter_les_messages reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_les_messages' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'noter_les_reponses reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_les_reponses' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'noter_les_reponses reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_les_reponses' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'noter_un_avantage reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_un_avantage' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'noter_un_avantage reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'noter_un_avantage' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'oeuf_du_joueur reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'oeuf_du_joueur' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'oeuf_du_joueur reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'oeuf_du_joueur' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'ouvrir_un_combat reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ouvrir_un_combat' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'ouvrir_un_combat reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ouvrir_un_combat' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'ouvrir_un_defi reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ouvrir_un_defi' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'ouvrir_un_defi reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ouvrir_un_defi' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'ouvrir_une_pension_par_message reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ouvrir_une_pension_par_message' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'ouvrir_une_pension_par_message reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'ouvrir_une_pension_par_message' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'paliers_appliquer reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'paliers_appliquer' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'paliers_appliquer reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'paliers_appliquer' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'pension_annonce_a_echoue reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pension_annonce_a_echoue' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'pension_annonce_a_echoue reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pension_annonce_a_echoue' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'pension_annoncee reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pension_annoncee' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'pension_annoncee reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pension_annoncee' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'pension_dire reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pension_dire' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'pension_dire reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pension_dire' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'pensions_a_annoncer reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pensions_a_annoncer' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'pensions_a_annoncer reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pensions_a_annoncer' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'pensions_a_relire reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pensions_a_relire' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'pensions_a_relire reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pensions_a_relire' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'pokedex_ranger reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pokedex_ranger' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'pokedex_ranger reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pokedex_ranger' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'pokemon_nommes reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pokemon_nommes' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'pokemon_nommes reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pokemon_nommes' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'prendre_en_pension reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'prendre_en_pension' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'prendre_en_pension reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'prendre_en_pension' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'pseudo_du_joueur reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pseudo_du_joueur' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'pseudo_du_joueur reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'pseudo_du_joueur' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'rappeler_la_carte reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rappeler_la_carte' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'rappeler_la_carte reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rappeler_la_carte' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refuge_adopter reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuge_adopter' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refuge_adopter reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuge_adopter' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refuge_annonce reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuge_annonce' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refuge_annonce reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuge_annonce' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refuge_etat reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuge_etat' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refuge_etat reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuge_etat' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refuge_garnir reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuge_garnir' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refuge_garnir reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuge_garnir' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refus_a_echoue reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_a_echoue' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refus_a_echoue reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_a_echoue' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refus_a_poster reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_a_poster' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refus_a_poster reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_a_poster' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refus_a_relire reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_a_relire' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refus_a_relire reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_a_relire' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refus_inscrire reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_inscrire' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refus_inscrire reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_inscrire' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refus_poste reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_poste' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refus_poste reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_poste' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refus_relu reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_relu' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refus_relu reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refus_relu' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'refuser_un_defi reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuser_un_defi' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'refuser_un_defi reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'refuser_un_defi' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'registre_inscrire reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'registre_inscrire' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'registre_inscrire reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'registre_inscrire' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'registre_joueurs reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'registre_joueurs' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'registre_joueurs reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'registre_joueurs' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'registre_lignes reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'registre_lignes' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'registre_lignes reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'registre_lignes' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'registre_oublier reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'registre_oublier' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'registre_oublier reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'registre_oublier' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'releve_avancer reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_avancer' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'releve_avancer reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_avancer' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'releve_dernier_passage reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_dernier_passage' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'releve_dernier_passage reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_dernier_passage' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'releve_noter reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_noter' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'releve_noter reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_noter' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'releve_prendre_le_verrou reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_prendre_le_verrou' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'releve_prendre_le_verrou reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_prendre_le_verrou' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'releve_rendre_le_verrou reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_rendre_le_verrou' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'releve_rendre_le_verrou reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_rendre_le_verrou' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'releve_suivi reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_suivi' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'releve_suivi reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_suivi' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'releve_sujet_avancer reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_sujet_avancer' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'releve_sujet_avancer reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_sujet_avancer' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'releve_sujet_suivi reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_sujet_suivi' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'releve_sujet_suivi reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'releve_sujet_suivi' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'relever_les_rp reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'relever_les_rp' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'relever_les_rp reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'relever_les_rp' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'rendre_fossile reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rendre_fossile' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'rendre_fossile reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rendre_fossile' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'rendre_pension reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rendre_pension' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'rendre_pension reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rendre_pension' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'renommer_les_joueurs reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'renommer_les_joueurs' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'renommer_les_joueurs reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'renommer_les_joueurs' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'rp_a_compter reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_a_compter' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'rp_a_compter reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_a_compter' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'rp_demande_deposer reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demande_deposer' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'rp_demande_deposer reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demande_deposer' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'rp_demande_dite reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demande_dite' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'rp_demande_dite reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demande_dite' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'rp_demande_rejointe reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demande_rejointe' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'rp_demande_rejointe reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demande_rejointe' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'rp_demandes_a_dire reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demandes_a_dire' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'rp_demandes_a_dire reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demandes_a_dire' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'rp_demandes_libres_ouvertes reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demandes_libres_ouvertes' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'rp_demandes_libres_ouvertes reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'rp_demandes_libres_ouvertes' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'suivre_les_presentations reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'suivre_les_presentations' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'suivre_les_presentations reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'suivre_les_presentations' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'synchroniser_le_staff reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'synchroniser_le_staff' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'synchroniser_le_staff reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'synchroniser_le_staff' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'tenir_les_breches reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'tenir_les_breches' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'tenir_les_breches reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'tenir_les_breches' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'tour_echoue reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'tour_echoue' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'tour_echoue reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'tour_echoue' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'tour_poste reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'tour_poste' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'tour_poste reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'tour_poste' limit 1;
select ok(not has_function_privilege('anon', p.oid, 'execute'),
          'tours_a_poster reste fermée à anon')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'tours_a_poster' limit 1;
select ok(not has_function_privilege('authenticated', p.oid, 'execute'),
          'tours_a_poster reste fermée à authenticated')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'tours_a_poster' limit 1;

select * from finish();
rollback;
