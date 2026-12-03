-- ════════════════════════════════════════════════════════════════════
--  0099 · Le refus se voit
--
--  « Le refus existe déjà côté application, mais il part dans une
--  ligne d'erreur que personne ne lit — même famille que la fouille.
--  Il faudra qu'il se voie. » — 3 décembre.
--
--  « Pareil, j'ai utilisé une potion dans ce sujet, c'est marqué nulle
--  part. Elle est toujours dans "mon sac" dans "où j'en suis". »
--
--  ── CE QUI SE PASSAIT, ET POURQUOI ÇA RESSEMBLAIT À UNE PANNE ───────
--
--  La relève refuse une action pour une bonne raison — ce combat n'est
--  pas le tien, tu n'as pas cet objet, ce n'est pas ton tour — et elle
--  pousse le motif dans la liste d'erreurs du passage. Cette liste va
--  au journal. Le journal, personne ne le lit.
--
--  Du côté du joueur : il clique, il poste, et il ne se passe rien. Sa
--  potion est toujours dans son sac et aucun message ne dit pourquoi.
--  C'est exactement ce qu'on a corrigé pour la fouille six migrations
--  plus tôt — « elle fonctionnait, elle ne disait rien » — et le
--  remède est le même.
--
--  ── UNE QUATRIÈME FILE, DE LA MÊME FORME QUE LES TROIS AUTRES ───────
--
--  Cartes (0047), tours (0057), fouilles (0095), et maintenant refus.
--  Même raison qu'elles : lire le message et poster la réponse ne sont
--  pas atomiques, donc la ligne reste en file et la tâche la repasse.
--
--  `message_id` EST LA CLÉ. Un message porte au plus un bloc d'action,
--  donc au plus un refus : relire un message déjà refusé ne doit ni
--  lever, ni reposter, ni réécrire.
--
--  ── LA PHRASE EST ÉCRITE À L'INSCRIPTION, ET C'EST VOULU ────────────
--
--  Les trois autres files gardent des FAITS — une issue, un montant,
--  un numéro d'objet — et la relève compose la phrase au moment de
--  poster. Ici c'est l'inverse : la phrase est écrite par
--  l'application quand elle refuse, et la base la garde telle quelle.
--
--  Deux raisons. La première est qu'un refus n'est pas un fait du jeu :
--  rien ne le relit, rien ne recalcule dessus, il ne compte pas dans un
--  bilan. La seconde est qu'il y en a VINGT-CINQ, avec des morceaux
--  variables partout — un nom d'objet, un nom de Pokémon, un numéro de
--  case, un plafond de tours. Les décrire en colonnes voudrait dire une
--  colonne par forme, et une migration à chaque refus nouveau.
--
--  `motif` RESTE, à côté de la phrase, et SANS contrainte `check` :
--  c'est une étiquette pour compter et pour retrouver, pas un
--  vocabulaire fermé. Une contrainte ici ferait exactement ce qu'on
--  vient d'éviter — une migration pour chaque refus nouveau.
-- ════════════════════════════════════════════════════════════════════

create table if not exists refus (
  --  LE MESSAGE DU JOUEUR, celui qui a été refusé, et la clé.
  message_id       bigint primary key,
  sujet_id         integer not null,
  joueur_id        uuid    not null references joueur(id) on delete cascade,
  --  POURQUOI, en un mot, pour compter et pour retrouver.
  motif            text    not null,
  --  ET POURQUOI, EN FRANÇAIS, tel que le joueur le lira. Écrite par
  --  l'application au moment du refus : voir l'en-tête.
  phrase           text    not null,
  refuse_le        timestamptz not null default now(),
  --  LES QUATRE COLONNES DE PUBLICATION, comme les trois autres files.
  poste_le         timestamptz,
  poste_message_id bigint,
  essais           integer not null default 0,
  derniere_erreur  text
);

create index if not exists refus_a_poster_idx
  on refus (refuse_le) where poste_le is null;

comment on table refus is
  'Les actions que la relève a refusées, et le message qui l''a dit. '
  'Avant la 0099 le motif partait au journal, et le joueur voyait un '
  'clic sans effet.';

-- ── PERSONNE D'AUTRE QUE LA RELÈVE ──────────────────────────────────
--
--  Même règle que `fouille` : la table ne sert qu'à la relève, qui
--  tourne avec la clé de service. Le joueur, lui, voit le MESSAGE dans
--  son sujet.
alter table refus enable row level security;
revoke all on refus from anon, authenticated;

-- ── CE QUE LA RELÈVE INSCRIT ────────────────────────────────────────

create or replace function refus_inscrire(p jsonb)
returns void as $$
  insert into refus (message_id, sujet_id, joueur_id, motif, phrase)
  values (
    (p->>'messageId')::bigint,
    (p->>'sujetId')::integer,
    (p->>'joueurId')::uuid,
    p->>'motif',
    p->>'phrase'
  )
  on conflict (message_id) do nothing;
$$ language sql security definer set search_path = public, extensions;

revoke all on function refus_inscrire(jsonb) from public, anon, authenticated;
grant execute on function refus_inscrire(jsonb) to service_role;

comment on function refus_inscrire(jsonb) is
  'La relève y inscrit une action refusée, avec la phrase que le '
  'joueur lira. `do nothing` sur conflit : relire un message déjà '
  'refusé ne reposte pas (0099).';

-- ── CE QUI RESTE À POSTER ───────────────────────────────────────────

create or replace function refus_a_poster(p jsonb default '{}'::jsonb)
returns jsonb as $$
  select coalesce(jsonb_agg(x order by x->>'refuseLe'), '[]'::jsonb)
    from (
      select jsonb_build_object(
        'messageId', r.message_id,
        'sujetId',   r.sujet_id,
        'essais',    r.essais,
        'refuseLe',  r.refuse_le,
        --  LE PSEUDO POUR LA MENTION, comme les trois autres files.
        'mentionne', j.pseudo,
        'motif',     r.motif,
        'phrase',    r.phrase
      ) as x
      from refus r
      join joueur j on j.id = r.joueur_id
     where r.poste_le is null
     order by r.refuse_le
     limit greatest(1, least(coalesce((p->>'combien')::int, 10), 50))
    ) s
$$ language sql stable security definer set search_path = public, extensions;

revoke all on function refus_a_poster(jsonb) from public, anon, authenticated;
grant execute on function refus_a_poster(jsonb) to service_role;

-- ── CE QUI EST PARTI, ET CE QUI A ÉCHOUÉ ────────────────────────────

create or replace function refus_poste(p jsonb)
returns void as $$
  update refus
     set poste_le = now(),
         poste_message_id = (p->>'messageId')::bigint,
         derniere_erreur = null
   where message_id = (p->>'refusMessageId')::bigint;
$$ language sql security definer set search_path = public, extensions;

revoke all on function refus_poste(jsonb) from public, anon, authenticated;
grant execute on function refus_poste(jsonb) to service_role;

--  ELLE REND LE COMPTEUR, comme `carte_echouee` (0047) et
--  `fouille_a_echoue` (0095) : sans ça, la tâche lit zéro à chaque
--  échec et ne crie jamais.
create or replace function refus_a_echoue(p jsonb)
returns integer as $$
declare
  v_essais integer;
begin
  update refus
     set essais = essais + 1,
         derniere_erreur = left(coalesce(p->>'erreur', 'sans raison'), 500)
   where message_id = (p->>'refusMessageId')::bigint
     and poste_le is null
  returning essais into v_essais;
  --  Zéro et pas null : le refus était déjà posté, donc cet échec n'en
  --  est pas un — c'est un envoi en double qui a été refusé.
  return coalesce(v_essais, 0);
end;
$$ language plpgsql security definer set search_path = public, extensions;

revoke all on function refus_a_echoue(jsonb) from public, anon, authenticated;
grant execute on function refus_a_echoue(jsonb) to service_role;

-- ── ET UN SUJET CLOS N'A PLUS DE REFUS À DIRE ───────────────────────
--
--  Un déclencheur, et pas une ligne dans `appliquer_cloture` : c'est la
--  leçon de `soigner_a_la_cloture` (0049) et de `expirer_les_defis`
--  (0060). Une fonction réécrite en entier ramène tout ce qu'on n'a pas
--  relu.
--
--  POURQUOI EFFACER PLUTÔT QUE POSTER : le sujet est clos, donc le
--  message n'a plus de destinataire — et poster dans un sujet verrouillé
--  échoue dix fois avant qu'on y renonce. Ce qui reste en file à la
--  clôture est marqué posté, sans message : la file se vide, et la
--  trace reste.
create or replace function oublier_les_refus()
returns trigger as $$
begin
  update refus set poste_le = now(), derniere_erreur = 'sujet clos'
   where sujet_id = new.sujet_id and poste_le is null;
  return new;
end $$ language plpgsql security definer set search_path = public, extensions;

drop trigger if exists cloture_oublie_les_refus on cloture;
create trigger cloture_oublie_les_refus
  after insert on cloture
  for each row execute function oublier_les_refus();

revoke all on function oublier_les_refus() from public, anon, authenticated;

comment on function oublier_les_refus() is
  'Vide la file des refus du sujet qui vient de se clore : un message '
  'posté dans un sujet verrouillé échoue dix fois pour rien (0099).';
