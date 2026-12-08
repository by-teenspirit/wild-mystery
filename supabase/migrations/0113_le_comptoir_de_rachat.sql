-- ════════════════════════════════════════════════════════════════════
--  0113 · Le comptoir de rachat
--
--  « Tu pourrais ajouter l'action de "Vendre un objet du sac" dans la
--  boutique de Rhode ? » · « tu ne vends que ce que tu as »
--  — 8 décembre 2026.
--
--  LA 0112 DOIT ÊTRE JOUÉE AVANT : elle ajoute `'vente'` à l'enum du
--  journal, et `alter type ... add value` ne peut pas être suivi d'une
--  utilisation de la valeur dans la même transaction.
--
--  Le pendant de `boutique_servir` (0011, corrigée par 0015) : le
--  joueur poste `[[WM-REVENTE:990001x3]]`, la relève le lit, et cette
--  fonction vérifie son sac, le vide d'autant et le paie.
--
--  ── UNE TABLE À ELLE, ET PAS UNE COLONNE DANS `commande` ────────────
--
--  `commande.message_id` est UNIQUE. Un message qui porterait à la fois
--  un achat et une vente — ce que la boutique permet depuis le
--  8 décembre, les deux rayons vivant dans le même sujet — ne pourrait
--  pas y tenir deux lignes.
--
--  On aurait pu élargir la contrainte à (message_id, sens). Ç'aurait
--  voulu dire toucher la clé d'unicité d'une table qui porte déjà des
--  commandes servies, et faire dépendre l'idempotence de l'achat d'une
--  migration écrite pour la vente. La table `revente` est le même
--  schéma, à côté, et personne n'y touche en se trompant de sens.
--
--  ── LE PRIX EST CALCULÉ ICI, ET NULLE PART AILLEURS ─────────────────
--
--  La moitié du prix d'achat, arrondie vers le bas. `objet.prix` est la
--  seule source : le bloc du joueur ne porte aucun prix, exactement
--  comme le panier. Un bloc tapé à la main ne fixe donc pas ses tarifs.
--
--  `prix / 2` ET PAS `div(prix, 2)` : entre deux entiers, `/` tronque
--  vers zéro en PostgreSQL, et les prix sont positifs — donc c'est un
--  arrondi vers le bas, celui qu'on veut. `div()` aurait été plus
--  explicite, mais il est défini pour `numeric` : avec des entiers il
--  rend un `numeric`, qui se serait glissé dans le JSON des lignes et
--  dans le total.
--
--  ── CE QUI NE SE REVEND PAS N'A PAS DE LISTE ────────────────────────
--
--  Les fossiles, les bons et les objets d'événement ont tous le même
--  point commun, déjà écrit dans le catalogue : `prix` est nul et
--  `en_vente` est faux. La règle est donc la même que pour l'achat,
--  retournée — et il n'y a pas de seconde liste à tenir.
--
--  UN OBJET À UN POKÉDOLLAR NE SE REVEND PAS NON PLUS : sa moitié vaut
--  zéro, et « vendu » pour zéro, c'est un objet qu'on perd en croyant
--  le vendre. Le domaine dit la même chose (`src/domaine/revente.ts`).
--
--  ── ON REFUSE LA VENTE ENTIÈRE, JAMAIS LA MOITIÉ ────────────────────
--
--  Si une seule ligne demande plus que ce que le sac contient, rien
--  n'est repris. C'est la règle de `boutique_servir` pour un panier
--  trop cher, et c'est la seule qui soit explicable : une vente servie
--  à moitié laisse le joueur avec un reçu qu'il doit recalculer.
-- ════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────
--  1 · CE QUI A ÉTÉ REPRIS
-- ─────────────────────────────────────────────────────────────────────
create table if not exists revente (
  id          uuid primary key default gen_random_uuid(),
  joueur_id   uuid not null references joueur(id) on delete cascade,
  --  LE MESSAGE QUI A VALIDÉ LA VENTE, et la clé de l'idempotence :
  --  la relève relit un message dont le reçu n'est pas parti, et la
  --  seconde tentative ne doit pas payer deux fois.
  message_id  bigint not null unique,
  --  [{objetId, nom, quantite, prix, sousTotal}] — la même forme que
  --  `commande.lignes`, pour que le reçu se rédige pareil.
  lignes      jsonb not null,
  total       integer not null,
  etat        text not null default 'en_attente'
                check (etat in ('en_attente', 'reprise', 'refusee')),
  motif       text,
  detail      text,
  code        text not null,
  cree_le     timestamptz not null default now()
);

create index if not exists revente_du_joueur
  on revente (joueur_id, cree_le desc);

--  FERMÉE COMME `commande` (0008) : personne ne vend en appelant
--  PostgREST. On poste un message, et la relève le lit.
alter table revente enable row level security;
revoke all on table revente from public, anon, authenticated;

comment on table revente is
  'Ce que le comptoir de rachat a repris, une ligne par message. Table '
  'à part de `commande` parce que `commande.message_id` est unique et '
  'qu''un même message peut porter un achat ET une vente.';

-- ─────────────────────────────────────────────────────────────────────
--  2 · LE REFUS
--
--  Le miroir de `boutique_refuser`. Il écrit la ligne refusée — c'est
--  elle qui empêche de relire le même message indéfiniment — et rend
--  de quoi rédiger la réponse.
-- ─────────────────────────────────────────────────────────────────────
create or replace function revente_refuser(
  p_joueur uuid, p_message bigint, p_code text,
  p_total integer, p_motif text, p_detail text, p_coupables jsonb
) returns jsonb as $$
declare
  v_revente uuid;
  v_solde   integer;
begin
  insert into revente (joueur_id, message_id, lignes, total, etat, motif, detail, code)
  values (p_joueur, p_message, coalesce(p_coupables, '[]'::jsonb), p_total,
          'refusee', p_motif, p_detail, p_code)
  returning id into v_revente;

  select pokedollars into v_solde from joueur where id = p_joueur;

  return jsonb_build_object(
    'etat', 'refusee', 'reventeId', v_revente, 'motif', p_motif,
    'detail', p_detail, 'total', p_total, 'solde', v_solde,
    'coupables', coalesce(p_coupables, '[]'::jsonb), 'deja', false);
end $$ language plpgsql security definer set search_path = public;

-- ─────────────────────────────────────────────────────────────────────
--  3 · REPRENDRE
-- ─────────────────────────────────────────────────────────────────────
create or replace function boutique_reprendre(p jsonb) returns jsonb as $$
declare
  v_message    bigint := (p->>'messageId')::bigint;
  v_code       text   := p->>'code';
  v_joueur     uuid   := (p->>'joueurId')::uuid;
  v_revente    uuid;
  v_etat       text;
  v_total      integer := 0;
  v_solde      integer;
  v_lignes     jsonb;
  v_detail     text;
  v_coupables  jsonb;
  v_nb         integer;
  v_motif      text;
begin
  if v_message is null then
    raise exception 'boutique_reprendre : messageId manquant dans %', p::text;
  end if;
  if v_code is null or v_code = '' then
    raise exception 'boutique_reprendre : code manquant pour le message %', v_message;
  end if;

  -- ── le joueur ─────────────────────────────────────────────────────
  if v_joueur is null then
    select id into v_joueur from joueur
     where forum_user_id = (p->>'forumUserId')::int;
    if v_joueur is null then
      --  PAS UN REFUS : un compte non lié n'a pas de vente à refuser,
      --  et lui écrire une ligne de refus remplirait la table de gens
      --  qui n'ont pas de carnet. Même décision que `boutique_servir`.
      return jsonb_build_object('etat', 'sans_joueur', 'deja', false);
    end if;
  end if;

  -- ── déjà vue ? ────────────────────────────────────────────────────
  select id, etat, total, motif, detail, lignes
    into v_revente, v_etat, v_total, v_motif, v_detail, v_lignes
    from revente where message_id = v_message;
  if v_revente is not null then
    select pokedollars into v_solde from joueur where id = v_joueur;
    return jsonb_build_object(
      'etat', v_etat, 'reventeId', v_revente, 'total', v_total,
      'solde', v_solde, 'deja', true, 'motif', v_motif,
      'detail', v_detail, 'lignes', v_lignes);
  end if;

  -- ── ce que la vente demande, au prix de la base ───────────────────
  --
  --  Les doublons sont additionnés ICI aussi, et pour la même raison
  --  que dans `boutique_servir` : un bloc écrit à la main ne passe
  --  jamais par le domaine, et deux lignes pour le même objet feraient
  --  retirer deux fois d'une quantité lue une seule.
  with brut as (
    select (l->>'objetId')::int  as objet_id,
           (l->>'quantite')::int as quantite
      from jsonb_array_elements(coalesce(p->'lignes', '[]'::jsonb)) l
  ), fusion as (
    select objet_id, sum(quantite)::int as quantite
      from brut group by objet_id
  )
  select jsonb_agg(jsonb_build_object(
           'objetId',   f.objet_id,
           'nom',       o.nom,
           'quantite',  f.quantite,
           'prix',      (o.prix / 2),
           'sousTotal', f.quantite * (o.prix / 2))
         order by f.objet_id),
         coalesce(sum(f.quantite * (o.prix / 2)), 0)::int,
         count(*)::int
    into v_lignes, v_total, v_nb
    from fusion f left join objet o on o.id = f.objet_id;

  -- ── ce qui fait refuser, dans l'ordre où ça se voit ───────────────

  if coalesce(v_nb, 0) = 0 then
    return revente_refuser(v_joueur, v_message, v_code, 0,
      'VENTE_VIDE', 'La vente ne contient aucun article.', '[]'::jsonb);
  end if;

  if v_nb > boutique_lignes_max() then
    return revente_refuser(v_joueur, v_message, v_code, 0, 'TROP_DE_LIGNES',
      format('La vente contient %s articles différents, le maximum est %s.',
             v_nb, boutique_lignes_max()), '[]'::jsonb);
  end if;

  select jsonb_agg(l->'objetId'),
         string_agg(format('%s ×%s', l->>'nom', l->>'quantite'), ', ')
    into v_coupables, v_detail
    from jsonb_array_elements(v_lignes) l
   where (l->>'quantite')::int < 1
      or (l->>'quantite')::int > boutique_quantite_max();
  if v_coupables is not null then
    return revente_refuser(v_joueur, v_message, v_code, 0, 'QUANTITE',
      format('Une quantité est hors bornes (%s) : il faut entre 1 et %s par article.',
             v_detail, boutique_quantite_max()), v_coupables);
  end if;

  --  Objets inconnus : `o.nom` est null après la jointure.
  select jsonb_agg(l->'objetId') into v_coupables
    from jsonb_array_elements(v_lignes) l where l->>'nom' is null;
  if v_coupables is not null then
    return revente_refuser(v_joueur, v_message, v_code, 0, 'OBJET_INCONNU',
      format('La vente nomme un objet qui n''existe pas : %s.', v_coupables::text),
      v_coupables);
  end if;

  --  CE QUI NE SE REVEND PAS. Même règle que l'achat, retournée : pas
  --  de prix d'achat, pas de prix de revente. Et la moitié doit valoir
  --  au moins un pokédollar — sinon on reprendrait pour rien.
  select jsonb_agg(l->'objetId'), string_agg(o.nom, ', ')
    into v_coupables, v_detail
    from jsonb_array_elements(v_lignes) l
    join objet o on o.id = (l->>'objetId')::int
   where not o.en_vente or o.prix is null or (o.prix / 2) < 1;
  if v_coupables is not null then
    return revente_refuser(v_joueur, v_message, v_code, 0, 'HORS_RACHAT',
      format('Ces objets ne se revendent pas : %s. Les fossiles, les bons et '
             'les objets d''événement restent à vous.', v_detail), v_coupables);
  end if;

  -- ── le sac ────────────────────────────────────────────────────────
  --
  --  « tu ne vends que ce que tu as ». L'écran le dit déjà — le « + »
  --  s'arrête à ce que le carnet annonce — mais l'écran peut dater
  --  d'avant une fouille, et un bloc se tape à la main.
  --
  --  `for update` SUR LES LIGNES DU SAC : deux ventes du même objet
  --  lues en parallèle verraient toutes deux la quantité d'avant.
  perform 1 from sac
   where joueur_id = v_joueur
     and objet_id in (select (l->>'objetId')::int from jsonb_array_elements(v_lignes) l)
   for update;

  select jsonb_agg(l->'objetId'),
         string_agg(format('%s (tu en as %s, tu en vends %s)',
                           l->>'nom',
                           coalesce(s.quantite, 0), l->>'quantite'), ', ')
    into v_coupables, v_detail
    from jsonb_array_elements(v_lignes) l
    left join sac s on s.joueur_id = v_joueur
                   and s.objet_id = (l->>'objetId')::int
   where coalesce(s.quantite, 0) < (l->>'quantite')::int;
  if v_coupables is not null then
    --  LA VENTE ENTIÈRE, et pas la ligne : voir l'en-tête.
    return revente_refuser(v_joueur, v_message, v_code, v_total,
      'SAC_INSUFFISANT',
      format('Ton sac ne contient pas tout ça : %s.', v_detail), v_coupables);
  end if;

  -- ── on reprend ────────────────────────────────────────────────────
  --
  --  MÊME BLOC ATTRAPE-TOUT QUE `boutique_servir` depuis la 0015 : une
  --  autre passe peut avoir servi ce message pendant celle-ci, et un
  --  second appel doit rendre « déjà reprise » au lieu de lever.
  select pokedollars into v_solde from joueur where id = v_joueur for update;
  begin
    insert into revente (joueur_id, message_id, lignes, total, etat, code)
    values (v_joueur, v_message, v_lignes, v_total, 'reprise', v_code)
    returning id into v_revente;

    update joueur set pokedollars = pokedollars + v_total where id = v_joueur;

    update sac s
       set quantite = s.quantite - d.quantite
      from (select (l->>'objetId')::int as objet_id,
                   (l->>'quantite')::int as quantite
              from jsonb_array_elements(v_lignes) l) d
     where s.joueur_id = v_joueur and s.objet_id = d.objet_id;

    --  LES LIGNES À ZÉRO SORTENT DU SAC. `carnet_interieur` ne rend
    --  déjà que les quantités positives, mais une ligne à zéro qui
    --  reste est une ligne que la prochaine vente verrait comme « j'en
    --  ai, mais zéro » — et surtout, c'est de la place qui ne dit rien.
    delete from sac where joueur_id = v_joueur and quantite <= 0;

    --  LA LIGNE DE « LA VIE DE RHODE », dans la même transaction que
    --  le crédit. Elle ne dit que le NOMBRE d'objets — ni la liste, ni
    --  le prix, comme pour l'achat (voir 0014).
    perform journal_ecrire(jsonb_build_object(
      'type', 'vente',
      'pseudo', (select j.pseudo from joueur j where j.id = v_joueur),
      'detail', jsonb_build_object(
        'articles', (select coalesce(sum((l->>'quantite')::int), 0)
                       from jsonb_array_elements(v_lignes) l))));

    return jsonb_build_object(
      'etat', 'reprise', 'reventeId', v_revente, 'total', v_total,
      'solde', v_solde + v_total, 'deja', false, 'lignes', v_lignes);

  exception when unique_violation then
    select id, etat, total, motif, detail, lignes
      into v_revente, v_etat, v_total, v_motif, v_detail, v_lignes
      from revente where message_id = v_message;
    select pokedollars into v_solde from joueur where id = v_joueur;
    return jsonb_build_object(
      'etat', v_etat, 'reventeId', v_revente, 'total', v_total,
      'solde', v_solde, 'deja', true, 'motif', v_motif,
      'detail', v_detail, 'lignes', v_lignes);
  end;
end $$ language plpgsql security definer set search_path = public;

-- ─────────────────────────────────────────────────────────────────────
--  4 · QUI A LE DROIT
--
--  La même surface que la boutique (0008, 0011) : `security definer`,
--  fermée à tout le monde sauf la clé de service. Un joueur ne vend pas
--  en appelant PostgREST — il poste un message, et la relève le lit.
-- ─────────────────────────────────────────────────────────────────────
revoke all on function boutique_reprendre(jsonb) from public, anon, authenticated;
revoke all on function revente_refuser(uuid, bigint, text, integer, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function boutique_reprendre(jsonb) to service_role;
grant execute on function revente_refuser(uuid, bigint, text, integer, text, text, jsonb)
  to service_role;

comment on function boutique_reprendre(jsonb) is
  'Le comptoir de rachat : vérifie le sac, le vide d''autant et crédite '
  'la moitié du prix d''achat. Idempotente par message_id. Refuse la '
  'vente entière si une seule ligne dépasse ce que le sac contient.';
