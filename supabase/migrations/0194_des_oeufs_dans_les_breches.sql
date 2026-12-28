-- ════════════════════════════════════════════════════════════════════
--  0194 · Des œufs de forme régionale dans les brèches (pour la V2)
--
--  « Prépare la fouille dans les brèches pour y trouver des œufs de
--  forme régionale » — 28 décembre 2026.
--
--  RIEN NE S'ALLUME ICI : l'interrupteur reste `data/breches.json`.
--
--  LA RÉGION SE LIT DANS L'ENTRÉE. Fouiller la brèche en consomme une,
--  avec le numéro du message ; l'œuf garde ce même numéro
--  (`trouve_dans`). La clôture n'a donc rien à apprendre : au moment où
--  elle pose l'œuf, le déclencheur retrouve d'où il vient.
--
--  ELLE EST RECOPIÉE SUR L'ŒUF, qui peut attendre des mois : effacer une
--  vieille brèche ne doit pas le changer en œuf ordinaire.
-- ════════════════════════════════════════════════════════════════════

alter table oeuf add column if not exists region text
  check (region is null or region in ('alola', 'galar', 'hisui'));

comment on column oeuf.region is
  'La région, pour un œuf trouvé en fouillant une brèche (0194). Nulle sinon.';

create or replace function region_de_l_oeuf() returns trigger as $$
begin
  if new.region is null and new.origine = 'sauvage' and new.trouve_dans is not null then
    select b.region into new.region
      from breche_entree e join breche b on b.id = e.breche_id
     where e.message_id = new.trouve_dans;
  end if;
  return new;
end $$ language plpgsql security definer set search_path = public, extensions;
revoke all on function region_de_l_oeuf() from public, anon, authenticated;

drop trigger if exists oeuf_region on oeuf;
create trigger oeuf_region before insert on oeuf
  for each row execute function region_de_l_oeuf();

--  Repart de la 0131.
create or replace function mes_oeufs(p jsonb default '{}'::jsonb)
returns jsonb as $$
declare
  v_moi      uuid := joueur_courant();
  v_derniere timestamptz;
begin
  if v_moi is null then
    return jsonb_build_object('oeufs', '[]'::jsonb, 'peutEclore', false);
  end if;

  select max(eclos_le) into v_derniere from oeuf
   where joueur_id = v_moi and eclos_le is not null;

  return jsonb_build_object(
    'oeufs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',        o.id,
        'origine',   o.origine,
        'zoneId',    o.zone_id,
        'mereEspeceId', o.mere_espece,
        'region',    o.region,
        'trouveLe',  to_char(o.trouve_le at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      ) order by o.trouve_le)
        from oeuf o
       where o.joueur_id = v_moi and o.eclos_le is null
    ), '[]'::jsonb),
    --  SEPT JOURS GLISSANTS, comptés depuis la dernière éclosion.
    'peutEclore', v_derniere is null or now() - v_derniere >= interval '7 days',
    'joursAvantLaProchaine', case
      when v_derniere is null or now() - v_derniere >= interval '7 days' then 0
      else ceil(extract(epoch from (v_derniere + interval '7 days' - now())) / 86400)::integer
    end,
    'derniereEclosion', case
      when v_derniere is null then null
      else to_char(v_derniere at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    end
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

--  Repart de la 0135.
create or replace function oeuf_du_joueur(p jsonb)
returns jsonb as $$
  select case when o.id is null then null else jsonb_build_object(
    'id',           o.id,
    'origine',      o.origine,
    'zoneId',       o.zone_id,
    'mereEspeceId', o.mere_espece,
    'region',       o.region
  ) end
    from (select 1) z
    left join oeuf o
      on o.id = nullif(p->>'oeufId', '')::uuid
     and o.joueur_id = nullif(p->>'joueurId', '')::uuid
     --  UN ŒUF DÉJÀ ÉCLOS N'EN EST PLUS UN : le rendre ferait répondre
     --  « pas dans les tiens » à une seconde demande, ce qui est exact
     --  et se comprend mieux qu'un refus de la base.
     and o.eclos_le is null;
$$ language sql stable security definer set search_path = public, extensions;

--  Repart de la 0095.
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
        --  LA BRÈCHE, quand c'est elle qu'on a fouillée (0194).
        'region',    b.region,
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
      left join breche_entree be on be.message_id = f.message_id
      left join breche b on b.id = be.breche_id
     where f.poste_le is null
     order by f.trouve_le
     limit greatest(1, least(coalesce((p->>'combien')::int, 10), 50))
    ) s
$$ language sql stable security definer set search_path = public, extensions;
