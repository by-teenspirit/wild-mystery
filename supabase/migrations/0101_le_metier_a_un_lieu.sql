-- ════════════════════════════════════════════════════════════════════
--  0101 — le métier a un lieu, et la joueuse a un nom
--
--  « dans la validation d'un compte, dans le formulaire ajoute dans le
--  métier : Nom du métier & le lieu où le métier est exercé » et « Il
--  manque un bottin des multi-comptes » — 3 décembre 2026.
--
--  ── DEUX COLONNES, ET PAS UNE DE PLUS ───────────────────────────────
--
--  `lieu_du_metier` N'EST PAS `lieu_de_vie`. On peut habiter Samaragd
--  et tenir le bar de Port-Amarée ; les deux colonnes répondent à deux
--  questions qu'on se pose séparément — « il y a déjà qui à
--  Samaragd ? » et « il y a déjà quelqu'un au Club Krabby ? ».
--
--  LA VALEUR EST UN NOM DE LIEU DU FORUM, l'un des quarante-huit des
--  six sujets « Liste des commerces et lieux », relevés dans
--  `data/lieux.json` le 3 décembre. Le formulaire de validation le fait
--  CHOISIR et non taper : tapé, le même lieu s'écrirait « Galeries
--  Leuphorie », « Les Galeries Leuphorie » et « galeries leuphorie »
--  dans trois fiches, et aucun regroupement ne tiendrait.
--
--  ET LA VILLE VA AVEC, parce que trois enseignes sont des CHAÎNES :
--  « Les Galeries Leuphorie » existe à Pyrite, Phenacit, Port-Amarée
--  et Samaragd, « Le Ronflex Resort » à Pyrite, Phenacit et Samaragd.
--  Le nom seul ne désigne donc pas un lieu — relevé le 3 décembre, en
--  voyant le même barman apparaître sous trois villes. Les deux
--  colonnes se choisissent ensemble dans le formulaire, et c'est le
--  COUPLE qui identifie une place.
--
--  AUCUNE CONTRAINTE SQL SUR LA LISTE, ET C'EST VOULU : les lieux
--  vivent dans des sujets du forum, que Callista modifie sans passer
--  par une migration. Une contrainte ici ferait échouer une validation
--  le jour où elle ouvre une boutique de plus. C'est le formulaire qui
--  propose la liste ; la base accepte le texte.
--
--  ── LE PSEUDO DE LA JOUEUSE EST DÉCLARÉ, JAMAIS DÉDUIT ──────────────
--
--  La base SAIT déjà relier deux personnages d'une même joueuse :
--  depuis la 0029, ils partagent un `auth_id`. S'en servir pour un
--  bottin public publierait des doubles-comptes que personne n'a
--  déclarés — et le propre d'un compte secondaire est qu'on choisit
--  de le dire.
--
--  Arbitrage de Callista, 3 décembre : « déclaré à la validation ».
--  Le staff écrit le pseudo de la joueuse dans le formulaire, et seuls
--  les personnages qui en portent un apparaissent ensemble. Une fiche
--  sans pseudo n'est dans aucun groupe, et ce n'est pas un trou :
--  c'est le silence qu'on a demandé.
--
--  `auth_id` RESTE HORS DE `repertoire()`, comme `courriel` : la
--  fonction est lue par `anon`, et rien de ce qui identifie une
--  connexion n'en sort.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · les deux colonnes ──────────────────────────────────────────

alter table joueur add column if not exists lieu_du_metier text;
alter table joueur add column if not exists ville_du_metier text;
alter table joueur add column if not exists pseudo_de_la_joueuse text;

comment on column joueur.ville_du_metier is
  'La ville du lieu où ce personnage exerce : une des six des sujets '
  '« Liste des commerces et lieux ». Elle va avec lieu_du_metier parce '
  'que trois enseignes sont des chaînes — Les Galeries Leuphorie '
  'existe dans quatre villes. Le nom seul ne désigne pas une place.';

comment on column joueur.lieu_du_metier is
  'Le lieu où ce personnage exerce son métier : un des lieux des six '
  'sujets « Liste des commerces et lieux », relevés dans '
  'data/lieux.json. DISTINCT de lieu_de_vie — on peut habiter Samaragd '
  'et tenir un bar à Port-Amarée. Pas de contrainte sur la liste : les '
  'lieux vivent dans des sujets du forum, pas dans une migration.';

comment on column joueur.pseudo_de_la_joueuse is
  'Le pseudo DÉCLARÉ de la personne derrière ce personnage, écrit par '
  'le staff à la validation. C''est lui, et jamais auth_id, qui '
  'regroupe les multi-comptes dans le bottin public : un compte '
  'secondaire ne se publie que si on a choisi de le dire.';

--  L'INDEX SERT AU REGROUPEMENT, pas à une recherche : le bottin des
--  multi-comptes rassemble par ce pseudo, et c'est le seul tri qu'on
--  lui demande.
create index if not exists joueur_pseudo_de_la_joueuse_idx
  on joueur (pseudo_de_la_joueuse)
  where pseudo_de_la_joueuse is not null;

-- ── 2 · la validation les écrit ────────────────────────────────────
--
--  LA RÈGLE DE LA 0041 TIENT POUR LES DEUX : un champ absent ne vide
--  pas celui qui est là. On revalide pour corriger un lieu de métier
--  sans avoir à retaper l'origine.

create or replace function valider_le_personnage(p jsonb)
returns jsonb as $$
declare
  v_forum    integer := (p->>'forumUserId')::integer;
  v_pseudo   text    := btrim(p->>'pseudo');
  v_groupe   text    := p->>'groupe';
  --  `lower(trim(…))` : `lier_mon_personnage` cherche l'adresse en
  --  minuscules. Perdu une fois en réécrivant cette fonction, rattrapé
  --  par la suite pgTAP.
  v_courriel text    := lower(trim(p->>'courriel'));
  v_starter  integer := nullif(p->>'starter', '')::integer;
  --  ── LES NEUF DE LA 0079 ───────────────────────────────────────
  v_surnom   text    := nullif(btrim(p->>'surnom'), '');
  v_talent   integer := nullif(p->>'talentId', '')::integer;
  v_avatar   text    := nullif(btrim(p->>'avatar'), '');
  v_origine  text    := nullif(btrim(p->>'origine'), '');
  v_metier   text    := nullif(btrim(p->>'metier'), '');
  v_statut   text    := nullif(btrim(p->>'statut'), '');
  v_lieu     text    := nullif(btrim(p->>'lieuDeVie'), '');
  v_naiss    text    := nullif(btrim(p->>'naissance'), '');
  --  ── LE NIVEAU, 0080 ──────────────────────────────────────────
  v_niveau   smallint := nullif(p->>'niveau', '')::smallint;
  --  ── ET LE FACECLAIM, 0082 ────────────────────────────────────
  v_face     text    := nullif(btrim(p->>'faceclaim'), '');
  --  ── LES DEUX DE LA 0101 ──────────────────────────────────────
  --  `lieuDuMetier` n'est PAS `lieuDeVie` : on peut habiter Samaragd et
  --  tenir un bar à Port-Amarée. `pseudoDeLaJoueuse` est DÉCLARÉ par le
  --  staff, jamais déduit d'`auth_id` — un compte secondaire ne se
  --  publie que si on a choisi de le dire.
  v_ou       text    := nullif(btrim(p->>'lieuDuMetier'), '');
  v_ville    text    := nullif(btrim(p->>'villeDuMetier'), '');
  v_joueuse  text    := nullif(btrim(p->>'pseudoDeLaJoueuse'), '');
  v_id       uuid;
  v_neuf     boolean := false;
  v_cle      text;
  v_a_adresse boolean;
  v_dote     timestamptz;
  v_stade    smallint;
  v_dotee    boolean := false;
  v_pokemon  uuid;
  v_combien  integer := 0;
  v_pose     boolean := false;
  v_groupe_vu text;
  v_niveau_vu smallint;
  v_manque   text[]  := '{}';
begin
  if v_forum is null or v_forum <= 0 then
    raise exception 'FORUM_USER_ID_MANQUANT';
  end if;
  --  LES SIX MAISONS, DANS LEURS NOMS D'AUJOURD'HUI — et pas ceux de
  --  la table `0001`, qui sont les légendaires d'origine.
  if v_groupe is not null and v_groupe not in
     ('hardi', 'serieux', 'malin', 'doux', 'brave', 'jovial') then
    raise exception 'GROUPE_INCONNU';
  end if;
  --  LA BORNE DE LA TABLE, DITE ICI AUSSI. `pokemon.niveau` refuse
  --  déjà hors de 1..100, mais son message parle d'une contrainte ;
  --  celui-ci dit ce qui s'est passé.
  if v_niveau is not null and (v_niveau < 1 or v_niveau > 100) then
    raise exception 'NIVEAU_HORS_BORNES';
  end if;

  --  UN CHAMP ABSENT NE VIDE PAS CELUI QUI EST LÀ. La règle de la
  --  0041, étendue aux colonnes du répertoire : on revalide pour
  --  corriger un métier sans avoir à retaper l'origine.
  --
  --  `groupe` Y EST ENTRÉ À LA 0080 : il était écrit sec et un appel
  --  sans groupe l'effaçait.
  update joueur
     set groupe      = coalesce(v_groupe, groupe),
         pseudo      = coalesce(nullif(v_pseudo, ''), pseudo),
         courriel    = coalesce(nullif(v_courriel, ''), courriel),
         avatar      = coalesce(v_avatar, avatar),
         faceclaim   = coalesce(v_face, faceclaim),
         origine     = coalesce(v_origine, origine),
         metier      = coalesce(v_metier, metier),
         statut      = coalesce(v_statut, statut),
         lieu_de_vie = coalesce(v_lieu, lieu_de_vie),
         naissance   = coalesce(v_naiss, naissance),
         lieu_du_metier       = coalesce(v_ou, lieu_du_metier),
         ville_du_metier      = coalesce(v_ville, ville_du_metier),
         pseudo_de_la_joueuse = coalesce(v_joueuse, pseudo_de_la_joueuse)
   where forum_user_id = v_forum
   returning id into v_id;

  if v_id is null then
    if v_pseudo is null or v_pseudo = '' then
      raise exception 'PSEUDO_MANQUANT';
    end if;
    insert into joueur (
      forum_user_id, pseudo, groupe, courriel,
      avatar, faceclaim, origine, metier, statut, lieu_de_vie, naissance,
      lieu_du_metier, ville_du_metier, pseudo_de_la_joueuse
    )
    values (
      v_forum, v_pseudo, v_groupe, nullif(v_courriel, ''),
      v_avatar, v_face, v_origine, v_metier, v_statut, v_lieu, v_naiss,
      v_ou, v_ville, v_joueuse
    )
    returning id into v_id;
    v_neuf := true;
  end if;

  select cle_de_carnet, courriel is not null and courriel <> '', dote_le
    into v_cle, v_a_adresse, v_dote
    from joueur where id = v_id;
  if v_cle is null then
    v_cle := encode(gen_random_bytes(16), 'hex');
    update joueur set cle_de_carnet = v_cle where id = v_id;
  end if;

  if v_dote is null and v_starter is not null then
    select stade into v_stade from espece where id = v_starter;
    if v_stade is null then
      raise exception 'STARTER_INCONNU';
    end if;
    if v_stade <> 1 then
      raise exception 'STARTER_PAS_UNE_FORME_DE_BASE';
    end if;

    --  LE SURNOM ET LE TALENT ARRIVENT AVEC LUI, 0079. Ils étaient
    --  dans la fiche depuis toujours et se retapaient à la main.
    --  LE NIVEAU AUSSI, 0080 — et sans lui, c'est 5 comme avant.
    insert into pokemon (
      joueur_id, espece_id, emplacement, position, surnom, talent_id, niveau
    )
    values (
      v_id, v_starter, 'equipe', 1, v_surnom, v_talent, coalesce(v_niveau, 5)
    )
    returning id into v_pokemon;
    v_pose := v_niveau is not null;

    --  SES QUATRE CAPACITÉS, tout de suite : sans elles, il ne peut
    --  pas attaquer, et c'est lui qui combat.
    v_combien := poser_les_capacites(v_pokemon);

    insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
    values (v_id, v_starter, now(), now())
    on conflict (joueur_id, espece_id)
      do update set attrape_le = coalesce(pokedex.attrape_le, now());

    insert into sac (joueur_id, objet_id, quantite)
    values (v_id, 990001, 5), (v_id, 990020, 5)
    on conflict (joueur_id, objet_id)
      do update set quantite = sac.quantite + excluded.quantite;

    update joueur
       set pokedollars = pokedollars + 1000,
           dote_le     = now()
     where id = v_id;
    v_dotee := true;
  elsif v_niveau is not null then
    --  ── LE NIVEAU D'UN STARTER DÉJÀ DONNÉ, 0080 ────────────────────
    --
    --  On corrige le PREMIER de l'équipe, qui est le starter par
    --  construction — `position = 1` est posé plus haut et nulle part
    --  ailleurs dans cette fonction.
    --
    --  `limit 1` ET PAS UN `update … where position = 1` SEC : un
    --  joueur peut avoir réorganisé son équipe depuis, et le starter
    --  n'est alors plus en première place. On ne touche alors à rien
    --  plutôt que de monter le niveau de quelqu'un d'autre, et la
    --  réponse dit `niveauPose: false`.
    update pokemon set niveau = v_niveau
     where id = (
       select id from pokemon
        where joueur_id = v_id and emplacement = 'equipe' and position = 1
        limit 1
     );
    v_pose := found;
  end if;

  --  CE QUE LE PREMIER POKÉMON PÈSE, DIT DANS LA RÉPONSE. Un niveau
  --  resté à 5 quand le staff en voulait 30 ne se voit nulle part
  --  ailleurs : ni sur la fiche, qui ne le demande pas, ni dans
  --  `manque`, puisque la colonne a un défaut et n'est jamais nulle.
  select niveau into v_niveau_vu from pokemon
   where joueur_id = v_id and emplacement = 'equipe' and position = 1
   limit 1;

  --  ET LE GROUPE QU'IL A, pas celui qu'on vient de passer. La réponse
  --  disait `null` sur un appel qui n'en portait pas, ce qui se lisait
  --  « il n'en a pas » alors qu'il en avait un.
  select groupe into v_groupe_vu from joueur where id = v_id;

  --  ── CE QUI MANQUE ENCORE, DIT DANS LA RÉPONSE ───────────────────
  --
  --  Le répertoire tient avec des trous, mais autant les voir tout de
  --  suite : une colonne vide découverte trois semaines plus tard se
  --  répare en rouvrant la fiche de quelqu'un qu'on ne se rappelle
  --  plus. `peutSeLier` avait rendu ce service-là, et c'est ce qui a
  --  débloqué la panne de trois jours du 16 novembre.
  --
  --  `faceclaim` Y ENTRE À LA 0082, et c'est tout l'objet du jour : un
  --  champ qu'on vient d'inventer est vide pour tout le monde, et une
  --  carte tient sans lui — donc personne ne le verrait manquer.
  select array_agg(c order by c) into v_manque from (
    select c from unnest(array['avatar', 'faceclaim', 'origine', 'metier',
                               'statut', 'lieuDeVie', 'naissance']) as c
  ) t
  where (c = 'avatar'    and (select avatar      from joueur where id = v_id) is null)
     or (c = 'faceclaim' and (select faceclaim   from joueur where id = v_id) is null)
     or (c = 'origine'   and (select origine     from joueur where id = v_id) is null)
     or (c = 'metier'    and (select metier      from joueur where id = v_id) is null)
     or (c = 'statut'    and (select statut      from joueur where id = v_id) is null)
     or (c = 'lieuDeVie' and (select lieu_de_vie from joueur where id = v_id) is null)
     or (c = 'naissance' and (select naissance   from joueur where id = v_id) is null);

  return jsonb_build_object(
    'joueurId', v_id,
    'creee',    v_neuf,
    'groupe',   v_groupe_vu,
    'cle',      v_cle,
    'peutSeLier', v_a_adresse,
    'dote',      v_dotee,
    'dejaDote',  v_dote is not null,
    --  COMBIEN DE CAPACITÉS LE STARTER CONNAÎT. Zéro voudrait dire
    --  qu'il ne peut pas se battre : autant que ça se voie dans la
    --  réponse plutôt qu'au premier combat.
    'capacites', v_combien,
    --  LE NIVEAU DU PREMIER POKÉMON, ET SI CET APPEL L'A POSÉ.
    'niveau',     v_niveau_vu,
    'niveauPose', v_pose,
    --  ET CE QUI RESTE À RENSEIGNER POUR LE RÉPERTOIRE.
    'manque', coalesce(to_jsonb(v_manque), '[]'::jsonb)
  );
end $$ language plpgsql security definer set search_path = public, extensions;

-- ── 3 · le répertoire les rend ─────────────────────────────────────
--
--  `pseudoDeLaJoueuse` EST PUBLIC PARCE QU'IL EST DÉCLARÉ. Il ne dit
--  rien qu'on n'ait choisi d'écrire, et c'est sa seule différence
--  d'avec `auth_id` et `courriel`, qui restent hors de cette fonction.

create or replace function repertoire(p jsonb default '{}'::jsonb)
returns jsonb as $$
begin
  perform p;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'forumUserId', j.forum_user_id,
      'nom',         j.pseudo,
      'groupe',      j.groupe,
      'avatar',      j.avatar,
      'faceclaim',   j.faceclaim,
      'metier',      j.metier,
      'statut',      j.statut,
      'lieuDeVie',   j.lieu_de_vie,
      'origine',     j.origine,
      'naissance',   j.naissance,
      'lieuDuMetier',      j.lieu_du_metier,
      'villeDuMetier',     j.ville_du_metier,
      'pseudoDeLaJoueuse', j.pseudo_de_la_joueuse
    ) order by j.pseudo)
    from joueur j
     where j.groupe is not null
       and j.pseudo is not null
       and btrim(j.pseudo) <> ''
  ), '[]'::jsonb);
end $$ language plpgsql security definer set search_path = public;

revoke all on function repertoire(jsonb) from public;
grant execute on function repertoire(jsonb) to anon, authenticated, service_role;
