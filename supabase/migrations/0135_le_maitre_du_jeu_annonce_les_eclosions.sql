--  ════════════════════════════════════════════════════════════════
--  LE MAÎTRE DU JEU ANNONCE LES ÉCLOSIONS
--  ════════════════════════════════════════════════════════════════
--
--  « on va procéder comme la pension pour le message à afficher dans un
--  encart et la réponse du Maître du Jeu dans un encart joli. »
--  — 18 décembre 2026.
--
--  `faire_eclore` écrivait le Pokémon et se taisait. La joueuse voyait
--  donc son message partir, et plus rien : pas d'accusé, pas de refus.
--  C'est exactement la panne du comptoir de la pension du 17 décembre,
--  et on ne la refait pas.
--
--  ── LA FILE EST CELLE QUI EXISTE ─────────────────────────────────
--
--  `pension_annonce` porte déjà les dépôts, les reprises et les
--  ouvertures. L'éclosion a lieu à la pension : elle y entre avec
--  `quoi = 'eclosion'`, et hérite des réessais, du marquage `poste_le`
--  et de tout ce que la file sait déjà faire.
--
--  ── LE CORPS EST REPRIS VERBATIM DE LA 0131 ──────────────────────
--
--  Extrait par script. Un seul bloc ajouté, après la mise à jour de
--  l'œuf.

--  ── LA RELÈVE NE PASSE PAS PAR `mes_oeufs` ───────────────────────
--
--  `mes_oeufs` lit `joueur_courant()` : c'est la porte du NAVIGATEUR,
--  où la session du joueur dit qui il est. La relève, elle, tourne en
--  service role — `joueur_courant()` y est nul, et elle recevrait une
--  liste vide sans la moindre erreur.
--
--  Elle a besoin d'une chose et d'une seule : de quoi tirer l'espèce
--  d'un œuf donné, à condition qu'il appartienne bien à qui le demande.
--  D'où cette lecture-ci, qui prend les deux identifiants et rend
--  `null` si l'œuf n'est pas à lui — la vérification est DANS la
--  requête, pas dans le code qui l'appelle.
create or replace function oeuf_du_joueur(p jsonb)
returns jsonb as $$
  select case when o.id is null then null else jsonb_build_object(
    'id',           o.id,
    'origine',      o.origine,
    'zoneId',       o.zone_id,
    'mereEspeceId', o.mere_espece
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

revoke all on function oeuf_du_joueur(jsonb) from public, anon, authenticated;

--  `quoi` DOIT ACCEPTER LA NOUVELLE VALEUR : la contrainte de la 0108
--  n'en connaît que quatre, et un insert la ferait tomber.
alter table pension_annonce drop constraint if exists pension_annonce_quoi_check;
alter table pension_annonce add constraint pension_annonce_quoi_check
  check (quoi in ('confie', 'pris', 'rendu', 'ouverte', 'eclosion'));

create or replace function faire_eclore(p jsonb)
returns jsonb as $$
declare
  v_oeuf    uuid    := nullif(p->>'oeufId', '')::uuid;
  v_joueur  uuid    := nullif(p->>'joueurId', '')::uuid;
  v_message bigint  := nullif(p->>'messageId', '')::bigint;
  /*  LE SUJET OÙ L'ÉCLOSION A ÉTÉ DEMANDÉE — t1028, la pension
      d'Aulne —, et surtout pas celui de la zone où l'œuf a été trouvé :
      c'est là que la réponse doit s'afficher. L'appelant le sait, la
      base non ; `zone` ne porte d'ailleurs aucun sujet, elle n'a que
      son identifiant de forum.  */
  v_sujet   integer := nullif(p->>'sujetId', '')::integer;
  v_espece  integer := nullif(p->>'especeId', '')::integer;
  v_sexe    text    := nullif(p->>'sexe', '');
  v_nature  text    := nullif(p->>'nature', '');
  v_talent  integer := nullif(p->>'talentId', '')::integer;
  v_chroma  boolean := coalesce((p->>'chromatique')::boolean, false);
  v_o       oeuf%rowtype;
  v_derniere timestamptz;
  v_place   smallint;
  v_boite   smallint;
  v_id      uuid;
begin
  if v_oeuf is null or v_joueur is null or v_espece is null then
    raise exception 'faire_eclore : paramètres manquants dans %', p::text;
  end if;

  --  ── DÉJÀ ÉCLOS : on redit ce qui en est sorti ─────────────────────
  --
  --  `DEJA_LU` et pas une erreur : la relève relit les messages, et le
  --  Maître du Jeu doit pouvoir redemander son accusé sans faire
  --  naître un second Pokémon.
  select * into v_o from oeuf where id = v_oeuf for update;
  if not found then
    return jsonb_build_object('eclos', false, 'raison', 'OEUF_INCONNU');
  end if;
  if v_o.joueur_id <> v_joueur then
    return jsonb_build_object('eclos', false, 'raison', 'PAS_LE_TIEN');
  end if;
  if v_o.eclos_le is not null then
    return jsonb_build_object(
      'eclos', false, 'raison', 'DEJA_LU', 'pokemonId', v_o.pokemon_id);
  end if;

  --  ── UN PAR SEMAINE, SEPT JOURS GLISSANTS ──────────────────────────
  select max(eclos_le) into v_derniere from oeuf
   where joueur_id = v_joueur and eclos_le is not null;
  if v_derniere is not null and now() - v_derniere < interval '7 days' then
    return jsonb_build_object(
      'eclos', false, 'raison', 'DEJA_UN_CETTE_SEMAINE',
      'joursAvantLaProchaine',
        ceil(extract(epoch from (v_derniere + interval '7 days' - now())) / 86400)::integer
    );
  end if;

  --  ── L'ÉQUIPE D'ABORD, LA BOÎTE SINON ──────────────────────────────
  --
  --  « il va soit dans la boîte, soit dans l'équipe à la réception, en
  --  fonction de la place qu'il reste. » On cherche la première case
  --  libre de 1 à 6 ; s'il n'y en a pas, il part en boîte 1.
  select min(c) into v_place
    from generate_series(1, 6) as c
   where not exists (
     select 1 from pokemon
      where joueur_id = v_joueur and emplacement = 'equipe' and position = c
   );
  v_boite := case when v_place is null then 1 else null end;

  insert into pokemon (
    joueur_id, espece_id, niveau, xp, sexe, nature, talent_id, chromatique,
    emplacement, position, boite_no, capture_dans
  ) values (
    v_joueur, v_espece, 1, 0, v_sexe, v_nature, nullif(v_talent, 0), v_chroma,
    case when v_place is null then 'boite' else 'equipe' end,
    v_place,
    coalesce(v_boite, 1),
    v_message
  ) returning id into v_id;

  update oeuf
     set eclos_le = now(), eclos_dans = v_message, pokemon_id = v_id
   where id = v_oeuf;

  /*  ── L'ANNONCE ENTRE DANS LA FILE DU GÉRANT (22 décembre 2026) ─────

      « on va procéder comme la pension pour le message à afficher dans
      un encart et la réponse du Maître du Jeu dans un encart joli. »

      LA MÊME FILE QUE LES DÉPÔTS ET LES REPRISES, pas une nouvelle :
      l'éclosion a lieu à la pension, elle se réessaie comme les autres,
      et le jour où la file gagne un garde-fou l'éclosion l'a aussi. Une
      seconde file aurait été un second endroit à tenir d'accord.

      `pension_id` RESTE NUL : un œuf n'est pas un séjour. La colonne
      l'autorise déjà — c'est le cas de `ouverte`, qui annonce une
      pension et pas un pensionnaire.

      `message_id` EST UNIQUE dans cette table : une éclosion rejouée ne
      pose pas deux annonces. C'est la même garantie que pour le dépôt,
      et elle vient de la table, pas d'un `if`.  */
  insert into pension_annonce (message_id, sujet_id, joueur_id, quoi, charge)
  select v_message,
         v_sujet,
         v_joueur,
         'eclosion',
         jsonb_build_object(
           'oeufId', v_oeuf,
           'pokemonId', v_id,
           'especeId', v_espece,
           'sexe', v_sexe,
           'nature', v_nature,
           'chromatique', v_chroma,
           'ou', case when v_place is null then 'boite' else 'equipe' end,
           'place', v_place
         )
   where v_message is not null and v_sujet is not null
      on conflict (message_id) do nothing;

  /*  SANS SUJET, PAS D'ANNONCE — et l'éclosion a quand même lieu. Un
      appel qui oublie `sujetId` ne doit pas perdre le Pokémon ; il perd
      son accusé, ce qui se rattrape, contrairement à un œuf dont on ne
      sait plus qu'il a éclos. Le garde-fou 44 vérifie par ailleurs que
      chaque appel passe bien tous ses arguments.  */

  return jsonb_build_object(
    'eclos', true,
    'oeufId', v_oeuf,
    'pokemonId', v_id,
    'especeId', v_espece,
    'sexe', v_sexe,
    'nature', v_nature,
    'talentId', nullif(v_talent, 0),
    'chromatique', v_chroma,
    'ou', case when v_place is null then 'boite' else 'equipe' end,
    'place', v_place,
    'boite', coalesce(v_boite, 1),
    'origine', v_o.origine,
    'zoneId', v_o.zone_id
  );
end $$ language plpgsql security definer set search_path = public, extensions;
