-- ════════════════════════════════════════════════════════════════════
--  0191 · La fiche d'un membre, pour le panneau du staff
--
--  Callista, 28 décembre 2026 : « améliore le panneau staff encore,
--  surtout la partie du joueur ».
--
--  LE STAFF DONNAIT À L'AVEUGLE : ni le solde, ni l'équipe, ni le sac.
--  Et trois registres notaient chaque geste avec son motif
--  (`cadeau_du_staff` 0164, `medaille_retiree` 0165, `geste_du_staff`
--  0188) sans que rien ne les montre. Cette fonction rend les deux en un
--  appel. Elle ne fait que lire.
--
--  PAS LE COURRIEL : il n'a rien à faire à l'écran.
-- ════════════════════════════════════════════════════════════════════

--  p = { "forumUserId": 4 }
create or replace function fiche_du_membre(p jsonb) returns jsonb as $$
declare
  v_j joueur%rowtype;
begin
  if staff_de_la_session() is null then raise exception 'PAS_STAFF'; end if;
  begin
    select * into v_j from joueur where forum_user_id = nullif(p->>'forumUserId', '')::integer;
  exception when others then
    raise exception 'JOUEUR_INCONNU';
  end;
  if v_j.id is null then raise exception 'JOUEUR_INCONNU'; end if;

  return jsonb_build_object(
    'forumUserId', v_j.forum_user_id,
    'groupe',      v_j.groupe,
    'palier',      v_j.palier,
    'pokedollars', v_j.pokedollars,
    'carte',       v_j.carte_sujet_id,
    'joueuse',     v_j.pseudo_de_la_joueuse,
    'autres', coalesce((
      select jsonb_agg(jsonb_build_object('forumUserId', a.forum_user_id, 'pseudo', a.pseudo)
                       order by a.pseudo)
        from joueur a
       where a.id <> v_j.id
         and btrim(coalesce(v_j.pseudo_de_la_joueuse, '')) <> ''
         and lower(btrim(a.pseudo_de_la_joueuse)) = lower(btrim(v_j.pseudo_de_la_joueuse))
    ), '[]'::jsonb),
    'badges',        (select count(*) from badge where joueur_id = v_j.id),
    'medailles',     (select count(*) from medaille_obtenue where joueur_id = v_j.id),
    'medaillesEnTout', (select count(*) from medaille),
    'attrapes',      (select count(*) from pokedex
                       where joueur_id = v_j.id and attrape_le is not null),
    'enBoite',       (select count(*) from pokemon
                       where joueur_id = v_j.id and emplacement = 'boite'),
    'rpEnCours',     (select count(*) from rp where joueur_id = v_j.id and etat = 'en-cours'),
    'equipe', coalesce((
      select jsonb_agg(jsonb_build_object(
               'especeId', k.espece_id, 'nom', e.nom_fr, 'surnom', k.surnom,
               'niveau', k.niveau, 'chromatique', k.chromatique, 'place', k.position)
             order by k.position)
        from pokemon k join espece e on e.id = k.espece_id
       where k.joueur_id = v_j.id and k.emplacement = 'equipe'
    ), '[]'::jsonb),
    'sac', coalesce((
      select jsonb_agg(jsonb_build_object('slug', o.slug, 'nom', o.nom, 'quantite', s.quantite)
                       order by o.nom)
        from sac s join objet o on o.id = s.objet_id
       where s.joueur_id = v_j.id and s.quantite > 0
    ), '[]'::jsonb),
    --  LES TROIS REGISTRES EN UN, le plus récent d'abord. Une médaille
    --  forcée est déjà dans `geste_du_staff` : on ne la dit pas deux fois.
    'historique', coalesce((
      select jsonb_agg(jsonb_build_object('le', h.le, 'par', h.par, 'quoi', h.quoi,
                                          'motif', h.motif, 'detail', h.detail)
                       order by h.le desc)
        from (
          select * from (
            select c.offert_le as le, c.par,
                   case when c.pokedollars < 0 then 'retrait'
                        when c.pokedollars is not null then 'argent' else 'objet' end as quoi,
                   c.motif,
                   jsonb_build_object('pokedollars', abs(c.pokedollars), 'nom', o.nom,
                                      'quantite', c.quantite) as detail
              from cadeau_du_staff c left join objet o on o.id = c.objet_id
             where c.joueur_id = v_j.id
            union all
            select g.fait_le, g.par, g.quoi, g.motif,
                   case g.quoi
                     when 'pokemon' then g.detail || jsonb_build_object('nom',
                       (select nom_fr from espece where id = (g.detail->>'especeId')::integer))
                     when 'medaille' then jsonb_build_object('nom',
                       (select nom from medaille where slug = g.detail->>'medaille'))
                     else g.detail end
              from geste_du_staff g
             where g.joueur_id = v_j.id
            union all
            select m.obtenue_le, m.decernee_par, 'medaille', null,
                   jsonb_build_object('nom', x.nom)
              from medaille_obtenue m join medaille x on x.slug = m.medaille
             where m.joueur_id = v_j.id and m.decernee_par like 'staff:%'
               and not exists (select 1 from geste_du_staff g
                                where g.joueur_id = v_j.id and g.quoi = 'medaille'
                                  and g.detail->>'medaille' = m.medaille)
            union all
            select r.retiree_le, r.retiree_par, 'medaille_retiree', null,
                   jsonb_build_object('nom', x.nom)
              from medaille_retiree r join medaille x on x.slug = r.medaille
             where r.joueur_id = v_j.id
          ) as tout
          order by le desc
          limit 60
        ) as h
    ), '[]'::jsonb)
  );
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

comment on function fiche_du_membre(jsonb) is
  'Pour le staff : ce qu''a un membre (solde, équipe, sac, comptes) et tout ce que '
  'le staff lui a donné ou retiré, avec le motif et l''auteur (0191).';

revoke all on function fiche_du_membre(jsonb) from public, anon;
grant execute on function fiche_du_membre(jsonb) to authenticated, service_role;
