-- ════════════════════════════════════════════════════════════════════
--  0095 · La fouille se dit
--
--  « La fouille ne fonctionne pas » — 3 décembre, sur /t1020.
--
--  ── ELLE FONCTIONNAIT. ELLE NE DISAIT RIEN ──────────────────────────
--
--  Le message 15756 a bien été lu, et son tirage — rejoué à l'identique,
--  la graine étant le numéro du message — rend « un morceau de Fossile
--  Plaque ». Mais RIEN n'est posté quand on fouille : le gain part en
--  ligne de registre, et la ligne de registre ne se voit qu'au bilan, à
--  la clôture du sujet. Entre les deux, le joueur clique, poste, et
--  l'écran reste muet.
--
--  La recherche, elle, poste sa carte tout de suite (`cartes_a_poster`,
--  0047). Le combat aussi (`tours_a_poster`, 0057). La fouille était la
--  seule des trois à ne rien dire — et comme une fouille sur cinq est
--  bredouille, « muet » et « cassé » se ressemblaient beaucoup.
--
--  ── UNE TABLE, PARCE QUE POSTER PEUT ÉCHOUER ────────────────────────
--
--  C'est la forme des deux autres files, et pour la même raison : lire
--  le message et poster la réponse ne sont pas atomiques. Entre les
--  deux il y a un forum, un réseau, et un compte dont le mot de passe
--  peut expirer. La ligne reste donc en file et la tâche la repasse.
--
--  `message_id` EST LA CLÉ. Un message porte au plus un bloc d'action,
--  donc au plus une fouille : la clé primaire rend le réenregistrement
--  inoffensif, sans colonne ni index de plus.
--
--  ── LA BREDOUILLE EST UNE LIGNE, PAS UN TROU ────────────────────────
--
--  C'est tout l'objet de cette migration. Une fouille qui ne trouve
--  rien est un RÉSULTAT — vingt pour cent des fouilles — et elle
--  s'écrit comme les autres. Ce qu'elle n'a pas, c'est une ligne de
--  registre : il n'y a rien à créditer à la clôture.
-- ════════════════════════════════════════════════════════════════════

create table if not exists fouille (
  --  LE MESSAGE DU JOUEUR, et la clé.
  message_id       bigint primary key,
  sujet_id         integer not null,
  joueur_id        uuid    not null references joueur(id) on delete cascade,
  --  LA ZONE, par son forum : c'est ce que le message dira (« tu
  --  fouilles les Steppes Arides »), et le nom se lit dans `zone`.
  --  `zone.id` EST L'IDENTIFIANT DU FORUM (0001), comme pour
  --  `registre.zone_id` — une seule façon de désigner une zone.
  zone_id          integer not null references zone(id),
  --  CE QUE LA FOUILLE A DONNÉ. Les cinq issues de `data/butin.json`,
  --  et la base les connaît parce qu'elle doit refuser les autres.
  issue            text    not null
                   check (issue in ('bredouille', 'pokedollars', 'objet',
                                    'morceau', 'fossile')),
  --  L'UN OU L'AUTRE, jamais les deux : des Pokédollars n'ont pas
  --  d'objet, un objet n'a pas de montant. La contrainte le dit plutôt
  --  que de laisser deux colonnes se contredire.
  montant          integer check (montant is null or montant > 0),
  objet_id         integer references objet(id),
  trouve_le        timestamptz not null default now(),
  --  LES TROIS COLONNES DE PUBLICATION, comme `combat_tour`.
  poste_le         timestamptz,
  poste_message_id bigint,
  essais           integer not null default 0,
  derniere_erreur  text,

  constraint fouille_montant_si_pokedollars check (
    (issue = 'pokedollars') = (montant is not null)
  ),
  constraint fouille_objet_si_objet check (
    (issue in ('objet', 'morceau', 'fossile')) = (objet_id is not null)
  )
);

create index if not exists fouille_a_poster_idx
  on fouille (trouve_le) where poste_le is null;

comment on table fouille is
  'Ce que chaque fouille a donné, et le message qui l''a dit. La '
  'bredouille y est une ligne comme les autres : une fouille sur cinq '
  'ne trouve rien, et le silence se lisait comme une panne (0095).';

-- ── PERSONNE D'AUTRE QUE LA RELÈVE ──────────────────────────────────
--
--  Pas de RLS ouverte ici : la table ne sert qu'à la relève, qui tourne
--  avec la clé de service. Le joueur, lui, voit le MESSAGE dans son
--  sujet, et son gain dans le bilan — il n'a rien à lire ici.
alter table fouille enable row level security;
revoke all on fouille from anon, authenticated;

-- ── CE QUI RESTE À POSTER ───────────────────────────────────────────

create or replace function fouilles_a_poster(p jsonb default '{}'::jsonb)
returns jsonb as $$
  select coalesce(jsonb_agg(x order by x->>'trouveLe'), '[]'::jsonb)
    from (
      select jsonb_build_object(
        'messageId', f.message_id,
        'sujetId',   f.sujet_id,
        'essais',    f.essais,
        'trouveLe',  f.trouve_le,
        --  LE PSEUDO POUR LA MENTION, comme les deux autres files.
        'mentionne', j.pseudo,
        'zone',      z.nom,
        'issue',     f.issue,
        'montant',   f.montant,
        --  LE NOM DE L'OBJET, pas son numéro : le message dit « un
        --  Morceau de Fossile Plaque », et une seconde requête depuis
        --  la relève pour lire un nom serait un aller-retour par
        --  fouille.
        'objetId',   f.objet_id,
        'objet',     o.nom,
        --  L'ESPÈCE QU'UN FOSSILE REND, quand c'en est un. Elle donne
        --  sa phrase au message : « le laboratoire peut en tirer un
        --  Carapagos ».
        'espece',    es.nom_fr
      ) as x
      from fouille f
      join joueur j on j.id = f.joueur_id
      join zone z on z.id = f.zone_id
      left join objet o on o.id = f.objet_id
      left join fossile_espece fe on fe.objet_id = f.objet_id
      left join espece es on es.id = fe.espece_id
     where f.poste_le is null
     order by f.trouve_le
     limit greatest(1, least(coalesce((p->>'combien')::int, 10), 50))
    ) s
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function fouilles_a_poster(jsonb) from public, anon, authenticated;
grant execute on function fouilles_a_poster(jsonb) to service_role;

-- ── CE QUI EST PARTI, ET CE QUI A ÉCHOUÉ ────────────────────────────

create or replace function fouille_postee(p jsonb)
returns void as $$
  update fouille
     set poste_le = now(),
         poste_message_id = (p->>'messageId')::bigint,
         derniere_erreur = null
   where message_id = (p->>'fouilleMessageId')::bigint;
$$ language sql security definer set search_path = public, extensions;

revoke all on function fouille_postee(jsonb) from public, anon, authenticated;
grant execute on function fouille_postee(jsonb) to service_role;

--  ── L'ÉCHEC SE COMPTE, SINON ON RÉESSAIE POUR TOUJOURS ──────────────
--
--  La même mécanique que les deux autres files : le compteur monte, la
--  dernière erreur est gardée, et la tâche crie au-delà de dix.
--
--  ELLE REND LE COMPTEUR, comme `carte_echouee` (0047). Sans ça, la
--  tâche lit zéro à chaque échec et ne crie jamais : une fouille
--  bloquée réessaierait en silence pour l'éternité.
create or replace function fouille_a_echoue(p jsonb)
returns integer as $$
declare
  v_essais integer;
begin
  update fouille
     set essais = essais + 1,
         derniere_erreur = left(coalesce(p->>'erreur', 'sans raison'), 500)
   where message_id = (p->>'fouilleMessageId')::bigint
     and poste_le is null
  returning essais into v_essais;
  --  Zéro et pas null : la fouille était déjà postée, donc cet échec
  --  n'en est pas un — c'est un envoi en double qui a été refusé.
  return coalesce(v_essais, 0);
end;
$$ language plpgsql security definer set search_path = public, extensions;

revoke all on function fouille_a_echoue(jsonb) from public, anon, authenticated;
grant execute on function fouille_a_echoue(jsonb) to service_role;

-- ── CE QUE LA RELÈVE INSCRIT ────────────────────────────────────────
--
--  `on conflict do nothing` : relire un message déjà traité ne doit ni
--  lever ni réécrire. La relève ne repasse pas sur les anciens
--  messages, mais le jour où elle le fera, cette ligne décidera.
create or replace function fouille_inscrire(p jsonb)
returns void as $$
  insert into fouille (message_id, sujet_id, joueur_id, zone_id,
                       issue, montant, objet_id)
  values (
    (p->>'messageId')::bigint,
    (p->>'sujetId')::integer,
    (p->>'joueurId')::uuid,
    (p->>'zoneId')::integer,
    p->>'issue',
    (p->>'montant')::integer,
    (p->>'objetId')::integer
  )
  on conflict (message_id) do nothing;
$$ language sql security definer set search_path = public, extensions;

revoke all on function fouille_inscrire(jsonb) from public, anon, authenticated;
grant execute on function fouille_inscrire(jsonb) to service_role;

comment on function fouille_inscrire(jsonb) is
  'La relève y inscrit ce qu''une fouille a donné, bredouille comprise. '
  'Le gain, lui, reste une ligne de registre : cette table ne sert '
  'qu''à dire au joueur ce qui s''est passé (0095).';
