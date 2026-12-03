-- ════════════════════════════════════════════════════════════════════
--  0092 · Les objectifs de mots, et ce qu'on a vraiment écrit
--
--  « Ce serait bien d'avoir des objectifs de mots si on veut en
--  rajouter pour ce rp, pour ce jour, pour cette semaine ou ce
--  mois-ci. Avec des stats aussi de nombre de mots, de rps écrits dans
--  le jour, la semaine, le mois. » — 1er décembre.
--
--  ── D'OÙ VIENT LE CHIFFRE, ET CE QU'IL NE DIT PAS ───────────────────
--
--  Rien, dans la base, ne comptait les mots. `brouillon.mots` est le
--  compte du texte EN COURS, écrasé à chaque frappe ; `registre` ne
--  garde que les jets de dés ; `rp` ne connaît que la date du dernier
--  message. Un total hebdomadaire ne se déduisait d'aucun des trois.
--
--  On tient donc un JOURNAL, et il s'écrit AU MOMENT OÙ LE JOUEUR
--  ENVOIE depuis son carnet. C'est le seul instant où quelqu'un sait,
--  sans deviner, combien de mots viennent d'être écrits.
--
--  CE QU'IL NE COMPTE PAS, ET L'ÉCRAN LE DIT : un message tapé
--  directement dans le formulaire du forum. Un total qui prétendrait
--  tout voir serait faux une fois sur deux ; un total qui dit ce qu'il
--  compte est utilisable. C'est la même règle que le compteur de mots
--  de l'éditeur, qui s'annonce comme une estimation.
--
--  ── POURQUOI UN JOURNAL ET PAS UN COMPTEUR PAR JOUR ─────────────────
--
--  Une table `(joueur, jour, mots)` qu'on incrémente serait plus
--  courte. Mais elle ne saurait pas répondre à « combien de RP » —
--  il faut les sujets distincts —, et une semaine ne se recalcule pas
--  à partir de sept lignes agrégées si la définition de la semaine
--  change. Une ligne par envoi répond aux deux, et pèse quelques
--  centaines d'octets par joueur et par an.
--
--  ── L'HEURE EST CELLE DE PARIS ──────────────────────────────────────
--
--  « Aujourd'hui » doit vouloir dire aujourd'hui pour qui écrit. Le
--  forum est français, ses joueurs aussi : `Europe/Paris` et pas UTC,
--  sinon un message posté à 00 h 30 compterait pour la veille.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · LE JOURNAL ──────────────────────────────────────────────────

create table if not exists ecriture (
  id        bigint generated always as identity primary key,
  joueur_id uuid        not null references joueur(id) on delete cascade,
  le        timestamptz not null default now(),
  mots      integer     not null check (mots > 0),
  --  LE SUJET, QUAND ON LE CONNAÎT. Un brouillon « sans sujet » qu'on
  --  envoie dans un nouveau fil n'en a pas encore : il compte dans les
  --  mots, pas dans les RP, et c'est juste.
  sujet_id  integer
);

create index if not exists ecriture_par_joueur on ecriture (joueur_id, le desc);

comment on table ecriture is
  'Une ligne par envoi depuis le carnet : combien de mots, dans quel '
  'sujet, quand. NE VOIT PAS les messages tapés directement dans le '
  'formulaire du forum, et l''écran le dit (0092).';

-- ── 2 · LES OBJECTIFS ───────────────────────────────────────────────

create table if not exists objectif_de_mots (
  joueur_id uuid    not null references joueur(id) on delete cascade,
  --  QUATRE PORTÉES, CELLES QU'ELLE A NOMMÉES. `rp` est l'objectif du
  --  texte en cours : il se compare au compteur de l'éditeur, pas au
  --  journal.
  portee    text    not null check (portee in ('rp', 'jour', 'semaine', 'mois')),
  mots      integer not null check (mots > 0 and mots <= 1000000),
  primary key (joueur_id, portee)
);

comment on table objectif_de_mots is
  'Les objectifs qu''un joueur se donne, un par portée. Les quatre '
  'sont facultatifs : « si on veut en rajouter » (0092).';

-- ── 3 · CHACUN NE VOIT ET N'ÉCRIT QUE LE SIEN ───────────────────────

alter table ecriture enable row level security;
alter table objectif_de_mots enable row level security;

drop policy if exists "chacun lit son journal" on ecriture;
create policy "chacun lit son journal" on ecriture for select to authenticated
  using (joueur_id in (select mes_joueurs()));

drop policy if exists "chacun écrit dans son journal" on ecriture;
create policy "chacun écrit dans son journal" on ecriture for insert to authenticated
  with check (joueur_id in (select mes_joueurs()));

drop policy if exists "chacun lit ses objectifs" on objectif_de_mots;
create policy "chacun lit ses objectifs" on objectif_de_mots for select to authenticated
  using (joueur_id in (select mes_joueurs()));

drop policy if exists "chacun pose ses objectifs" on objectif_de_mots;
create policy "chacun pose ses objectifs" on objectif_de_mots for insert to authenticated
  with check (joueur_id in (select mes_joueurs()));

drop policy if exists "chacun change ses objectifs" on objectif_de_mots;
create policy "chacun change ses objectifs" on objectif_de_mots for update to authenticated
  using (joueur_id in (select mes_joueurs()))
  with check (joueur_id in (select mes_joueurs()));

drop policy if exists "chacun retire ses objectifs" on objectif_de_mots;
create policy "chacun retire ses objectifs" on objectif_de_mots for delete to authenticated
  using (joueur_id in (select mes_joueurs()));

--  LES COLONNES QU'IL PEUT ÉCRIRE, ET PAS UNE DE PLUS. `id` et `le`
--  ont leur défaut : laisser le navigateur poser la date reviendrait à
--  le laisser antidater ses mots, et un objectif de la semaine se
--  gagnerait en changeant une heure.
revoke all on ecriture from authenticated;
grant select on ecriture to authenticated;
grant insert (joueur_id, mots, sujet_id) on ecriture to authenticated;

revoke all on objectif_de_mots from authenticated;
grant select, delete on objectif_de_mots to authenticated;
grant insert (joueur_id, portee, mots) on objectif_de_mots to authenticated;
grant update (mots) on objectif_de_mots to authenticated;

-- ── 4 · CE QUE L'ÉCRAN DEMANDE, EN UN APPEL ─────────────────────────
--
--  TROIS PÉRIODES, DEUX CHIFFRES CHACUNE, PLUS LES OBJECTIFS. Les
--  demander en quatre requêtes depuis le navigateur donnerait quatre
--  allers-retours pour un bloc qu'on regarde une seconde.
--
--  LA SEMAINE COMMENCE LE LUNDI (`date_trunc('week')` en PostgreSQL),
--  et le mois le 1er. Ce sont les semaines et les mois dont on parle.

create or replace function mon_ecriture()
returns jsonb as $$
declare
  v_moi uuid[] := array(select mes_joueurs());
  v_zone text := 'Europe/Paris';
  v_maintenant timestamptz := now();
begin
  if array_length(v_moi, 1) is null then
    return jsonb_build_object('mots', jsonb_build_object(),
                              'rp', jsonb_build_object(),
                              'objectifs', jsonb_build_object());
  end if;

  return jsonb_build_object(
    'mots', (
      select jsonb_build_object(
        'jour', coalesce(sum(e.mots) filter (
          where date_trunc('day', e.le at time zone v_zone)
              = date_trunc('day', v_maintenant at time zone v_zone)), 0),
        'semaine', coalesce(sum(e.mots) filter (
          where date_trunc('week', e.le at time zone v_zone)
              = date_trunc('week', v_maintenant at time zone v_zone)), 0),
        'mois', coalesce(sum(e.mots) filter (
          where date_trunc('month', e.le at time zone v_zone)
              = date_trunc('month', v_maintenant at time zone v_zone)), 0)
      )
      from ecriture e where e.joueur_id = any(v_moi)
    ),
    --  « COMBIEN DE RP » EST UN COMPTE DE SUJETS DISTINCTS, pas de
    --  messages : écrire trois fois dans le même fil dans la journée,
    --  c'est un RP, pas trois.
    'rp', (
      select jsonb_build_object(
        'jour', count(distinct e.sujet_id) filter (
          where date_trunc('day', e.le at time zone v_zone)
              = date_trunc('day', v_maintenant at time zone v_zone)),
        'semaine', count(distinct e.sujet_id) filter (
          where date_trunc('week', e.le at time zone v_zone)
              = date_trunc('week', v_maintenant at time zone v_zone)),
        'mois', count(distinct e.sujet_id) filter (
          where date_trunc('month', e.le at time zone v_zone)
              = date_trunc('month', v_maintenant at time zone v_zone))
      )
      from ecriture e where e.joueur_id = any(v_moi) and e.sujet_id is not null
    ),
    'objectifs', coalesce((
      select jsonb_object_agg(o.portee, o.mots)
      from objectif_de_mots o where o.joueur_id = any(v_moi)
    ), jsonb_build_object())
  );
end $$ language plpgsql stable security definer set search_path = public;

revoke all on function mon_ecriture() from public;
grant execute on function mon_ecriture() to authenticated, service_role;

comment on function mon_ecriture() is
  'Les mots et les RP du jour, de la semaine et du mois, plus les '
  'objectifs posés. L''heure est celle de Paris : « aujourd''hui » doit '
  'vouloir dire aujourd''hui pour qui écrit. Ne compte que ce qui est '
  'parti du carnet (0092).';
