-- ════════════════════════════════════════════════════════════════════
--  0082 · Le faceclaim est un nom, l'avatar est une image
--
--  « Y'a pas le lien de l'avatar ? » — 1er décembre, en relisant l'appel
--  que je venais d'écrire pour Jake. Non, il n'y était pas : j'y avais
--  mis « Boyd Holbrook ».
--
--  ── LE DÉFAUT, ET IL EST DE LA 0079 ─────────────────────────────────
--
--  Le répertoire a DEUX champs, et `data/repertoire.json` le dit depuis
--  le jour où il a été écrit :
--
--    « C'EST UN NOM, ET SEULEMENT UN NOM. Les faceclaims sont de vraies
--    personnes : le répertoire écrit qui c'est, il ne va pas chercher
--    leur photo. Même règle que `data/personnages.json`. `avatar`, lui,
--    est l'image du PERSONNAGE — celle du forum. »
--
--  La 0079 n'a créé qu'une colonne, `avatar`, et l'a commentée ainsi :
--  « Le faceclaim, tel que la fiche le nomme. Texte libre : un nom de
--  personne, une adresse d'image, ou rien. » Les deux champs mis dans
--  un seul, avec un commentaire qui invitait à y mettre n'importe lequel
--  des deux.
--
--  Et le gabarit de t1003 montrait `"avatar": "Cillian Murphy"` : un
--  nom, dans la colonne de l'image. La première carte du répertoire
--  remplie depuis la base aurait affiché une image cassée, et personne
--  n'aurait su pourquoi avant d'ouvrir la console.
--
--  CE QUI A MANQUÉ : relire le fichier qui définit le champ avant
--  d'écrire la colonne qui le porte. La règle était écrite, en
--  majuscules, dans le fichier dont la colonne vient.
--
--  ── CE QUE CELLE-CI FAIT ────────────────────────────────────────────
--
--  Ajoute `faceclaim`, corrige le commentaire d'`avatar`, et met
--  `faceclaim` dans `manque` — un faceclaim oublié ne se verrait
--  autrement jamais, puisque la carte tient sans lui.
--
--  ELLE NE DÉPLACE RIEN TOUTE SEULE. Une colonne `avatar` qui contient
--  un nom aujourd'hui pourrait être devinée — « ça ne commence pas par
--  http, donc c'est un nom » — et déplacée automatiquement. Ce serait
--  deviner sur les données de quelqu'un, et une adresse relative ou un
--  `//i.postimg.cc/…` tomberait du mauvais côté. Les lignes existantes
--  se reposent à la main, avec un appel qui ne porte que les deux
--  champs ; il n'y en a qu'une, et c'est Jake.
-- ════════════════════════════════════════════════════════════════════

--  LE NOM D'UNE VRAIE PERSONNE, ET RIEN D'AUTRE. Pas de photo, pas
--  d'adresse : la règle de `data/repertoire.json` et de
--  `data/personnages.json`, tenue en base.
alter table joueur add column if not exists faceclaim text;

comment on column joueur.faceclaim is
  'Le faceclaim : le NOM d''une vraie personne, et seulement le nom. '
  'Le répertoire écrit qui c''est, il ne va pas chercher sa photo. '
  'Même règle que data/repertoire.json et data/personnages.json.';

--  ET LE COMMENTAIRE D'`avatar` DIT MAINTENANT CE QU'ELLE PORTE. Celui
--  de la 0079 disait « le faceclaim, tel que la fiche le nomme », ce
--  qui était faux et, pire, invitait à y mettre un nom.
comment on column joueur.avatar is
  'L''image du PERSONNAGE, celle du forum : une adresse. Pas le nom du '
  'faceclaim, qui a sa colonne — la confusion des deux est le défaut '
  'que la 0082 répare.';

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
         naissance   = coalesce(v_naiss, naissance)
   where forum_user_id = v_forum
   returning id into v_id;

  if v_id is null then
    if v_pseudo is null or v_pseudo = '' then
      raise exception 'PSEUDO_MANQUANT';
    end if;
    insert into joueur (
      forum_user_id, pseudo, groupe, courriel,
      avatar, faceclaim, origine, metier, statut, lieu_de_vie, naissance
    )
    values (
      v_forum, v_pseudo, v_groupe, nullif(v_courriel, ''),
      v_avatar, v_face, v_origine, v_metier, v_statut, v_lieu, v_naiss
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
