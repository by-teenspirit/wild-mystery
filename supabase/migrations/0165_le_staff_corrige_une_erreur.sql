-- ════════════════════════════════════════════════════════════════════
--  0165 · Le staff corrige une erreur
--
--  « Fais en sorte qu'on puisse retirer de l'argent ou une des
--  médailles qu'on vient de décerner en cas d'erreur » — 25 décembre.
--
--  ── RETIRER DE L'ARGENT ─────────────────────────────────────────────
--
--  `retirer_des_pokedollars()` : un montant, un motif, et jamais sous
--  zéro. Un retrait qui dépasse le solde est REFUSÉ plutôt que rogné :
--  « j'ai retiré 500 » alors qu'on en a retiré 120 serait une erreur de
--  plus à corriger. Le retrait va au même registre que les cadeaux, en
--  négatif : le registre dit ce qui a bougé, dans un sens ou dans
--  l'autre.
--
--  ── RETIRER UNE MÉDAILLE ────────────────────────────────────────────
--
--  `retirer_une_medaille()` défait ce que `decerner()` a fait : la
--  ligne de `medaille_obtenue`, la nouvelle dans la vie de Rhode, et la
--  récompense. SEULEMENT CE QUE LE STAFF A DÉCERNÉ À LA MAIN : une
--  médaille posée par la relève reviendrait au passage suivant, et le
--  retrait ne servirait à rien.
--
--  LA RÉCOMPENSE SE REPREND AUTANT QUE POSSIBLE. Le joueur a pu
--  dépenser les Pokédollars ou utiliser l'objet entre-temps : refuser
--  le retrait laisserait la médaille erronée en place pour toujours.
--  On reprend ce qui reste, et on DIT ce qui n'a pas pu être repris.
-- ════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────
--  1 · LE REGISTRE ACCEPTE LES RETRAITS
-- ─────────────────────────────────────────────────────────────────────
alter table cadeau_du_staff drop constraint if exists cadeau_du_staff_pokedollars_check;
alter table cadeau_du_staff add constraint cadeau_du_staff_pokedollars_check
  check (pokedollars <> 0 and pokedollars between -1000000 and 1000000);

comment on table cadeau_du_staff is
  'Ce que le staff a offert (positif) ou retiré (négatif) à la main '
  'depuis le panneau, avec le motif. Écrit par offrir() et '
  'retirer_des_pokedollars() seulement.';

-- ─────────────────────────────────────────────────────────────────────
--  2 · RETIRER DES POKÉDOLLARS
--
--  p = { "forumUserId": 7, "pokedollars": 500, "motif": "…" }
--  Le montant est POSITIF : c'est ce qu'on retire.
-- ─────────────────────────────────────────────────────────────────────
create or replace function retirer_des_pokedollars(p jsonb) returns jsonb as $$
declare
  v_par    text := staff_de_la_session();
  v_forum  integer;
  v_montant integer;
  v_joueur uuid;
  v_pseudo text;
  v_solde  integer;
  v_motif  text := btrim(coalesce(p->>'motif', ''));
begin
  if v_par is null then
    raise exception 'PAS_STAFF';
  end if;

  begin
    v_forum   := nullif(p->>'forumUserId', '')::integer;
    v_montant := nullif(p->>'pokedollars', '')::integer;
  exception when others then
    raise exception 'CADEAU_ILLISIBLE';
  end;

  select id, pseudo, pokedollars into v_joueur, v_pseudo, v_solde
    from joueur where forum_user_id = v_forum
     for update;
  if v_joueur is null then
    raise exception 'JOUEUR_INCONNU';
  end if;
  if v_motif = '' then
    raise exception 'MOTIF_MANQUANT';
  end if;
  if length(v_motif) > 300 then
    raise exception 'MOTIF_TROP_LONG';
  end if;
  if v_montant is null or v_montant < 1 or v_montant > 1000000 then
    raise exception 'MONTANT_HORS_BORNES';
  end if;
  if v_montant > v_solde then
    raise exception 'SOLDE_INSUFFISANT: %', v_solde;
  end if;

  update joueur set pokedollars = pokedollars - v_montant
   where id = v_joueur
   returning pokedollars into v_solde;
  insert into cadeau_du_staff (joueur_id, pokedollars, motif, par)
  values (v_joueur, -v_montant, v_motif, 'staff:' || v_par);

  return jsonb_build_object(
    'retire', true, 'pseudo', v_pseudo, 'pokedollars', v_montant, 'solde', v_solde
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function retirer_des_pokedollars(jsonb) from public, anon;
grant execute on function retirer_des_pokedollars(jsonb) to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────
--  3 · RETIRER UNE MÉDAILLE DÉCERNÉE À LA MAIN
--
--  p = { "forumUserId": 7, "medaille": "plus-rapide-que-l-eclair" }
-- ─────────────────────────────────────────────────────────────────────
create table if not exists medaille_retiree (
  id          bigint generated always as identity primary key,
  joueur_id   uuid        not null references joueur(id) on delete cascade,
  medaille    text        not null references medaille(slug),
  obtenue_le  timestamptz not null,
  decernee_par text       not null,
  retiree_par text        not null,
  retiree_le  timestamptz not null default now(),
  --  Ce qui n'a pas pu être repris, pour qu'on le sache plus tard.
  non_repris  jsonb       not null default '{}'::jsonb
);

comment on table medaille_retiree is
  'Les médailles retirées par le staff depuis le panneau, et ce qui de '
  'leur récompense n''a pas pu être repris.';

alter table medaille_retiree enable row level security;
revoke all on medaille_retiree from anon, authenticated;

create or replace function retirer_une_medaille(p jsonb) returns jsonb as $$
declare
  v_par       text := staff_de_la_session();
  v_forum     integer;
  v_slug      text := p->>'medaille';
  v_joueur    uuid;
  v_pseudo    text;
  v_med       medaille%rowtype;
  v_obtenue   medaille_obtenue%rowtype;
  v_solde     integer;
  v_repris    integer;
  v_manque_pd integer := 0;
  v_manques   jsonb := '[]'::jsonb;
  v_objet     jsonb;
  v_objet_id  integer;
  v_voulu     integer;
  v_dans_sac  integer;
  v_nom_objet text;
begin
  if v_par is null then
    raise exception 'PAS_STAFF';
  end if;

  begin
    v_forum := nullif(p->>'forumUserId', '')::integer;
  exception when others then
    raise exception 'CADEAU_ILLISIBLE';
  end;

  select id, pseudo, pokedollars into v_joueur, v_pseudo, v_solde
    from joueur where forum_user_id = v_forum
     for update;
  if v_joueur is null then
    raise exception 'JOUEUR_INCONNU';
  end if;

  select * into v_med from medaille where slug = v_slug;
  if not found then
    raise exception 'MEDAILLE_INCONNUE: %', v_slug;
  end if;

  select * into v_obtenue from medaille_obtenue
   where joueur_id = v_joueur and medaille = v_slug;
  if not found then
    raise exception 'MEDAILLE_PAS_OBTENUE';
  end if;
  if v_obtenue.decernee_par not like 'staff:%' or v_med.mesure is not null then
    raise exception 'MEDAILLE_DE_LA_RELEVE';
  end if;

  delete from medaille_obtenue where joueur_id = v_joueur and medaille = v_slug;

  --  ── LES POKÉDOLLARS, autant qu'il en reste ───────────────────────
  v_repris := least(v_med.pokedollars, v_solde);
  v_manque_pd := v_med.pokedollars - v_repris;
  update joueur set pokedollars = pokedollars - v_repris where id = v_joueur;

  --  ── LES OBJETS, autant qu'il en reste ────────────────────────────
  for v_objet in select * from jsonb_array_elements(v_med.objets) loop
    select id, nom into v_objet_id, v_nom_objet from objet where slug = v_objet->>'slug';
    continue when v_objet_id is null;
    v_voulu := (v_objet->>'quantite')::integer;
    select quantite into v_dans_sac from sac
     where joueur_id = v_joueur and objet_id = v_objet_id for update;
    v_dans_sac := coalesce(v_dans_sac, 0);
    update sac set quantite = quantite - least(v_voulu, v_dans_sac)
     where joueur_id = v_joueur and objet_id = v_objet_id;
    if v_voulu > v_dans_sac then
      v_manques := v_manques || jsonb_build_object(
        'objet', v_objet->>'slug', 'nom', v_nom_objet, 'quantite', v_voulu - v_dans_sac);
    end if;
  end loop;

  --  ── LA VIE DE RHODE ──────────────────────────────────────────────
  --  Une nouvelle fausse ne reste pas affichée.
  delete from journal
   where type = 'medaille' and pseudo = v_pseudo and detail->>'medaille' = v_slug;

  insert into medaille_retiree
    (joueur_id, medaille, obtenue_le, decernee_par, retiree_par, non_repris)
  values (v_joueur, v_slug, v_obtenue.obtenue_le, v_obtenue.decernee_par,
          'staff:' || v_par,
          jsonb_build_object('pokedollars', v_manque_pd, 'objets', v_manques));

  return jsonb_build_object(
    'retiree', true, 'medaille', v_slug, 'nom', v_med.nom,
    'pokedollarsRepris', v_repris,
    'pokedollarsNonRepris', v_manque_pd,
    'objetsNonRepris', v_manques
  );
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function retirer_une_medaille(jsonb) from public, anon;
grant execute on function retirer_une_medaille(jsonb) to authenticated, service_role;
