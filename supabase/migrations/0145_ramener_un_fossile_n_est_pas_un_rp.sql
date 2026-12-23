-- ════════════════════════════════════════════════════════════════════
--  0145 · ramener un fossile à la vie n'est pas un RP
--
--  « Ramener un fossile à la vie ne doit pas non plus apparaître dans
--  "Mes RP" dans le carnet de bord » — 23 décembre 2026.
--
--  ── POURQUOI LA 0144 NE SUFFISAIT PAS ───────────────────────────────
--
--  /t99 est rangé dans « Laboratoire » (f25), sous Samaragd : un forum
--  de ville, donc un forum de RP dans la liste de la 0144. Le forum
--  entier ne peut pas sortir — on peut y écrire de vrais RP. C'est donc
--  LE SUJET qui sort, comme une pension.
--
--  ── UN SUJET DE SERVICE, NOMMÉ ──────────────────────────────────────
--
--  `sujet_hors_rp` dit quels sujets, rangés dans un forum de RP, n'en
--  sont pas : on y vient pour un geste du jeu (déposer un fossile),
--  pas pour écrire. Les pensions restent à part : elles se reconnaissent
--  déjà toutes seules, par `pension_gerance`.
--
--  UN LABORATOIRE AJOUTÉ À `data/laboratoires.json` DOIT ÊTRE AJOUTÉ
--  ICI. Un test du dépôt (`src/adaptateurs/faune/laboratoires.test.ts`)
--  vérifie que chaque laboratoire du fichier a sa ligne dans une
--  migration, pour qu'on ne l'oublie pas.
-- ════════════════════════════════════════════════════════════════════

create table if not exists sujet_hors_rp (
  sujet_id integer primary key,
  nom      text not null,
  raison   text not null
);

comment on table sujet_hors_rp is
  'Des sujets rangés dans un forum de RP qui n''en sont pas — un '
  'laboratoire, un guichet. La relève ne les range jamais dans « Mes RP » (0145).';

alter table sujet_hors_rp enable row level security;
revoke all on sujet_hors_rp from anon, authenticated;

insert into sujet_hors_rp (sujet_id, nom, raison) values
  (99, 'Ramener un fossile à la vie', 'laboratoire')
    on conflict (sujet_id) do nothing;

--  repart de la 0144 : la même, plus la liste des sujets hors RP.
create or replace function est_un_rp(p_sujet integer, p_forum integer)
returns boolean as $$
  select (p_forum = 0 or exists (select 1 from forum_de_rp where forum_id = p_forum))
     and not exists (select 1 from pension_gerance where sujet_id = p_sujet)
     and not exists (select 1 from sujet_hors_rp where sujet_id = p_sujet);
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function est_un_rp(integer, integer) from public, anon, authenticated;

--  CE QUI ÉTAIT DÉJÀ RANGÉ S'EN VA, quel que soit son état.
delete from rp where not est_un_rp(sujet_id, forum_id);
