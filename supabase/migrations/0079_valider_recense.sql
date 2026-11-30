-- ════════════════════════════════════════════════════════════════════
--  0079 · Valider recense
--
--  « Quand je valide un joueur, tu as besoin de beaucoup de choses :
--  son pokémon, son surnom, son talent, son métier, son origine, son
--  avatar, son lieu de vie, son âge, son statut, son groupe — pour
--  pouvoir faire la trainer card, l'ajouter dans le répertoire et
--  mettre son premier pokémon dans son pokédex et son équipe. »
--  — 30 novembre.
--
--  Puis, décisif : « De toute façon, quoiqu'il arrive, je suis obligée
--  d'envoyer ceci : select valider_le_personnage(…) pour pouvoir
--  relier la personne. Donc sinon, on agrandit ceci. »
--
--  ── POURQUOI C'EST LE BON ENDROIT ───────────────────────────────────
--
--  Trois chemins ont été regardés avant celui-ci.
--
--  (1) La relève lit la fiche postée. Techniquement possible — mesuré
--      le 30 novembre, un message posté CONSERVE les balises propres
--      de la fiche, `<wmf-s-espece>`, `<wmf-metier>`… Abandonné :
--      Callista doit coller ce SQL de toute façon, pour le courriel.
--      Une seconde machinerie pour un geste déjà fait.
--
--  (2) Le message de validation porte les données. Abandonné : il
--      aurait fallu que le staff recopie, et « on ne recap pas les
--      informations du joueur quand on valide sa fiche ».
--
--  (3) Le répertoire reste un fichier du dépôt. Abandonné à sa
--      demande : chaque validation attendait un commit et un collage.
--
--  Reste celui-ci : l'appel qu'elle fait déjà apprend tout le reste.
--
--  ── POURQUOI DES COLONNES SUR `joueur`, ET PAS UNE TABLE ────────────
--
--  Le répertoire tient une ligne PAR PERSONNAGE, et un personnage est
--  déjà une ligne de `joueur`. Une table séparée aurait la même clé,
--  la même cardinalité et le même cycle de vie : ce serait `joueur`
--  avec une jointure en plus et deux endroits où une suppression doit
--  passer.
--
--  ── CE QUE LA FONCTION N'ÉCRASE JAMAIS ──────────────────────────────
--
--  La règle de la 0041 vaut pour les neuf champs nouveaux : un champ
--  ABSENT de l'appel ne vide pas celui qui est en base. On revalide
--  pour corriger un métier sans retaper le reste, et c'est le geste le
--  plus fréquent après la première fois.
--
--  ── LE TALENT ARRIVE EN NUMÉRO, PAS EN NOM ──────────────────────────
--
--  La fiche dit « Illusion ». La base ne connaît que `talent_id`, et
--  c'est délibéré depuis la 0063 : « les 260 talents vivent dans
--  `data/talents.json` ». Résoudre le nom ici demanderait de les faire
--  entrer en base, donc d'avoir deux vérités.
--
--  C'est donc l'APPELANT qui résout, avec le fichier qu'il a déjà : le
--  bouton lit `data/talents.json`, trouve le numéro pour l'espèce du
--  starter, et le passe. Un nom non résolu arrive à `null` plutôt que
--  de faire échouer la validation — mieux vaut un talent à poser plus
--  tard qu'une personne non validée.
-- ════════════════════════════════════════════════════════════════════

--  ── LES SIX COLONNES DU RÉPERTOIRE ──────────────────────────────────
--
--  TOUTES EN `text`, ET TOUTES FACULTATIVES. C'est ce que
--  `data/repertoire.json` disait déjà de lui-même : « `nom` est le
--  seul obligatoire — tous les autres peuvent manquer, et la carte
--  tient quand même : c'est l'état normal d'un répertoire qu'on
--  remplit peu à peu. »
--
--  `naissance` EST DU TEXTE, pas une date : la fiche écrit « 13
--  novembre 1988 (38 ans) », et un personnage peut n'avoir qu'« la
--  trentaine passée ». Une colonne `date` obligerait à jeter ce que la
--  joueuse a écrit pour la faire entrer dans un format.
alter table joueur add column if not exists avatar      text;
alter table joueur add column if not exists origine     text;
alter table joueur add column if not exists metier      text;
alter table joueur add column if not exists statut      text;
alter table joueur add column if not exists lieu_de_vie text;
alter table joueur add column if not exists naissance   text;

comment on column joueur.avatar is
  'Le faceclaim, tel que la fiche le nomme. Texte libre : un nom de '
  'personne, une adresse d''image, ou rien.';
comment on column joueur.naissance is
  'Texte, pas une date : « 13 novembre 1988 (38 ans) » ou « la '
  'trentaine passée ». On garde ce que la joueuse a écrit.';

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
  --  ── LES NEUF NOUVEAUX, 0079 ───────────────────────────────────
  v_surnom   text    := nullif(btrim(p->>'surnom'), '');
  v_talent   integer := nullif(p->>'talentId', '')::integer;
  v_avatar   text    := nullif(btrim(p->>'avatar'), '');
  v_origine  text    := nullif(btrim(p->>'origine'), '');
  v_metier   text    := nullif(btrim(p->>'metier'), '');
  v_statut   text    := nullif(btrim(p->>'statut'), '');
  v_lieu     text    := nullif(btrim(p->>'lieuDeVie'), '');
  v_naiss    text    := nullif(btrim(p->>'naissance'), '');
  v_id       uuid;
  v_neuf     boolean := false;
  v_cle      text;
  v_a_adresse boolean;
  v_dote     timestamptz;
  v_stade    smallint;
  v_dotee    boolean := false;
  v_pokemon  uuid;
  v_combien  integer := 0;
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

  --  UN CHAMP ABSENT NE VIDE PAS CELUI QUI EST LÀ. La règle de la
  --  0041, étendue aux six colonnes du répertoire : on revalide pour
  --  corriger un métier sans avoir à retaper l'origine.
  update joueur
     set groupe      = v_groupe,
         pseudo      = coalesce(nullif(v_pseudo, ''), pseudo),
         courriel    = coalesce(nullif(v_courriel, ''), courriel),
         avatar      = coalesce(v_avatar, avatar),
         origine     = coalesce(v_origine, origine),
         metier      = coalesce(v_metier, metier),
         statut      = coalesce(v_statut, statut),
         lieu_de_vie = coalesce(v_lieu, lieu_de_vie),
         naissance   = coalesce(v_naiss, naissance)
   where forum_user_id = v_forum
   returning id into v_id;

  if v_id is null then
    if v_pseudo is null or v_pseudo = '' then
      raise exception 'PSEUDO_MANQUANT';
    end if;
    insert into joueur (
      forum_user_id, pseudo, groupe, courriel,
      avatar, origine, metier, statut, lieu_de_vie, naissance
    )
    values (
      v_forum, v_pseudo, v_groupe, nullif(v_courriel, ''),
      v_avatar, v_origine, v_metier, v_statut, v_lieu, v_naiss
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
    insert into pokemon (joueur_id, espece_id, emplacement, position, surnom, talent_id)
    values (v_id, v_starter, 'equipe', 1, v_surnom, v_talent)
    returning id into v_pokemon;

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
  end if;

  --  ── CE QUI MANQUE ENCORE, DIT DANS LA RÉPONSE ───────────────────
  --
  --  Le répertoire tient avec des trous, mais autant les voir tout de
  --  suite : une colonne vide découverte trois semaines plus tard se
  --  répare en rouvrant la fiche de quelqu'un qu'on ne se rappelle
  --  plus. `peutSeLier` avait rendu ce service-là, et c'est ce qui a
  --  débloqué la panne de trois jours du 16 novembre.
  select array_agg(c order by c) into v_manque from (
    select c from unnest(array['avatar', 'origine', 'metier', 'statut',
                               'lieuDeVie', 'naissance']) as c
  ) t
  where (c = 'avatar'    and (select avatar      from joueur where id = v_id) is null)
     or (c = 'origine'   and (select origine     from joueur where id = v_id) is null)
     or (c = 'metier'    and (select metier      from joueur where id = v_id) is null)
     or (c = 'statut'    and (select statut      from joueur where id = v_id) is null)
     or (c = 'lieuDeVie' and (select lieu_de_vie from joueur where id = v_id) is null)
     or (c = 'naissance' and (select naissance   from joueur where id = v_id) is null);

  return jsonb_build_object(
    'joueurId', v_id,
    'creee',    v_neuf,
    'groupe',   v_groupe,
    'cle',      v_cle,
    'peutSeLier', v_a_adresse,
    'dote',      v_dotee,
    'dejaDote',  v_dote is not null,
    --  COMBIEN DE CAPACITÉS LE STARTER CONNAÎT. Zéro voudrait dire
    --  qu'il ne peut pas se battre : autant que ça se voie dans la
    --  réponse plutôt qu'au premier combat.
    'capacites', v_combien,
    --  ET CE QUI RESTE À RENSEIGNER POUR LE RÉPERTOIRE.
    'manque', coalesce(to_jsonb(v_manque), '[]'::jsonb)
  );
end $$ language plpgsql security definer set search_path = public, extensions;
