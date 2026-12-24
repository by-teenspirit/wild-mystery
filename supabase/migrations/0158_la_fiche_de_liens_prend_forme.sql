-- ════════════════════════════════════════════════════════════════════
--  0158 · La fiche de liens prend forme
--
--  « propose une fiche avec onglets, une fiche sans onglet. Une fiche
--  avec l'identité puis deux onglets liens & rps » ; « tu vas proposer
--  1 2 3 aux joueurs » (les trois bandeaux) ; « on peut associer un rp
--  ou plusieurs à chaque moment de la chronologie » ; « ok, mets en
--  place » — 24 décembre 2026, planches Q1 à S du canevas.
--
--  ── CE QUE LA 0111 SAVAIT DÉJÀ FAIRE ────────────────────────────────
--
--  Ranger des blocs, les allumer, borner les colonnes des liens,
--  choisir les états des RP. Elle rendait tout à la suite, dans l'ordre
--  du joueur, sous une tête « portrait + nom ».
--
--  ── CE QUI MANQUAIT : UNE FORME POUR LA FICHE ENTIÈRE ───────────────
--
--  Les blocs portent leurs propres réglages. Ce que le joueur choisit
--  maintenant ne dépend d'aucun bloc : la mise en page (trois onglets,
--  tout à la suite, ou l'identité puis deux onglets), le bandeau
--  (avatar, deux gifs, icône), sa teinte, la citation, l'onglet ouvert
--  à l'arrivée, l'allure des liens et des RP. Une ligne par joueur dans
--  `fiche_forme`, et pas un bloc de plus : la forme n'a ni ordre ni
--  interrupteur.
--
--  ── LA FABRIQUE PREND UN ESSAI ──────────────────────────────────────
--
--  « que la personne puisse avoir un aperçu concret et rapide, en temps
--  réel, des choix qu'elle fait » : survoler une option l'essaie sans
--  rien écrire. `fiche_rendue(joueur, essai)` rend la fiche avec la
--  forme enregistrée, corrigée par ce que l'essai propose. Il n'y a
--  qu'UN moteur de rendu : l'aperçu du carnet et le message publié
--  sortent de la même fonction, sinon l'aperçu mentirait un jour.
--
--  `fiche_en_bbcode` reste le nom qu'appellent `fiche_a_publier` et
--  `fiche_est_publiee` ; elle rend `fiche_rendue(joueur, '{}')`.
--
--  ── CE QUI NE SORT TOUJOURS PAS ─────────────────────────────────────
--
--  La règle de la 0034 tient : un bloc éteint ne sort pas, une ligne
--  éteinte non plus. Les deux chiffres du dresseur (palier, badges,
--  espèces, équipe) sont ceux que la carte dresseur montre déjà à tout
--  le forum, et le joueur peut les éteindre (`stats_affiche`).
--
--  « À toi d'écrire » et « il y a 2 jours » NE SONT PAS dans le message
--  publié : il est figé au moment où on le poste, et ces deux mentions
--  seraient fausses le lendemain. Ils restent dans le carnet.
--
--  ── SANS JAVASCRIPT, TOUT SE LIT À LA SUITE ─────────────────────────
--
--  Le message porte les trois parties l'une sous l'autre et une barre
--  d'onglets que la feuille cache. Le module `fiche-en-onglets.ts`
--  allume les onglets quand il tourne. Une page où il ne tourne pas
--  montre une fiche complète, pas une fiche à moitié.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · la forme de la fiche ───────────────────────────────────────

create table if not exists fiche_forme (
  joueur_id        uuid    primary key references joueur(id) on delete cascade,
  --  L'IDENTITÉ PUIS DEUX ONGLETS PAR DÉFAUT : on sait tout de suite
  --  qui est le personnage, et la fiche ne s'allonge pas avec les
  --  liens. C'est le choix retenu le 24 décembre.
  mise_en_page     text    not null default 'identite-onglets'
                     check (mise_en_page in ('onglets', 'suite', 'identite-onglets')),
  onglet           text    not null default 'liens'
                     check (onglet in ('identite', 'liens', 'rp')),
  --  L'AVATAR PAR DÉFAUT : il est déjà sur le profil, le joueur n'a
  --  rien à coller.
  bandeau          text    not null default 'avatar'
                     check (bandeau in ('avatar', 'gifs', 'icone')),
  gif_un           text    not null default '' check (
                     gif_un = '' or (gif_un ~ '^https://' and length(gif_un) <= 400)),
  gif_deux         text    not null default '' check (
                     gif_deux = '' or (gif_deux ~ '^https://' and length(gif_deux) <= 400)),
  icone            text    not null default '' check (
                     icone = '' or (icone ~ '^https://' and length(icone) <= 400)),
  --  UNE TEINTE PARMI SIX, et pas une couleur libre : la teinte devient
  --  une classe, parce qu'un attribut `style` écrit dans un message
  --  serait à la merci de ce que Forumactif garde ou retire.
  teinte           text    not null default 'lac'
                     check (teinte in ('lac', 'brique', 'mousse', 'ecorce', 'braise', 'nuit')),
  citation         text    not null default '' check (length(citation) <= 200),
  citation_affiche boolean not null default true,
  stats_affiche    boolean not null default true,
  liens_affichage  text    not null default 'cartes'
                     check (liens_affichage in ('cartes', 'liste')),
  liens_rangement  text    not null default 'categorie'
                     check (liens_rangement in ('categorie', 'bloc')),
  liens_ronde      boolean not null default false,
  rp_affichage     text    not null default 'lignes'
                     check (rp_affichage in ('lignes', 'cartes'))
);

alter table fiche_forme enable row level security;

drop policy if exists "sa forme se lit" on fiche_forme;
create policy "sa forme se lit" on fiche_forme
  for select using (joueur_id in (select mes_joueurs()));

drop policy if exists "sa forme s'écrit" on fiche_forme;
create policy "sa forme s'écrit" on fiche_forme
  for all using (joueur_id in (select mes_joueurs()))
  with check (joueur_id in (select mes_joueurs()));

grant select, insert, update, delete on fiche_forme to authenticated;

comment on table fiche_forme is
  'La forme de la fiche de liens entière (0158) : mise en page, '
  'bandeau, teinte, citation, onglet d''arrivée, allure des liens et '
  'des RP. Une ligne par joueur ; absente, les défauts de la table.';

-- ── 2 · ce qui manquait aux liens et aux dates ─────────────────────

/*  LA CATÉGORIE D'UN LIEN : « La famille », « Les proches ». Nommée
    par le joueur, comme sur les fiches des forums RPG. Vide, le lien
    va avec les autres sans catégorie.  */
alter table lien add column if not exists categorie text not null default ''
  check (length(categorie) <= 40);

comment on column lien.categorie is
  'Le groupe où ranger ce lien dans la fiche publiée (0158), nommé par '
  'le joueur. Vide : avec les liens sans groupe.';

/*  UN MOMENT, PLUSIEURS RP. « on peut associer un rp ou plusieurs à
    chaque moment de la chronologie ». La table ne vérifie pas que le
    RP est à ce joueur : la fabrique ne joint que SES RP, donc un sujet
    étranger écrit à la main ne sortirait pas.  */
create table if not exists fiche_moment_rp (
  moment_id uuid    not null references fiche_moment(id) on delete cascade,
  sujet_id  integer not null check (sujet_id > 0),
  primary key (moment_id, sujet_id)
);

alter table fiche_moment_rp enable row level security;

drop policy if exists "ses moments liés se lisent" on fiche_moment_rp;
create policy "ses moments liés se lisent" on fiche_moment_rp
  for select using (moment_id in (
    select m.id from fiche_moment m where m.joueur_id in (select mes_joueurs())));

drop policy if exists "ses moments liés s'écrivent" on fiche_moment_rp;
create policy "ses moments liés s'écrivent" on fiche_moment_rp
  for all using (moment_id in (
    select m.id from fiche_moment m where m.joueur_id in (select mes_joueurs())))
  with check (moment_id in (
    select m.id from fiche_moment m where m.joueur_id in (select mes_joueurs())));

grant select, insert, delete on fiche_moment_rp to authenticated;

comment on table fiche_moment_rp is
  'Les RP rattachés à un moment de la chronologie (0158). Plusieurs '
  'par moment. La fabrique ne publie que ceux qui sont au joueur.';

-- ── 3 · les petits morceaux ────────────────────────────────────────

/*  L'ICÔNE D'UN CHAMP, devinée de son intitulé. Les champs sont libres
    (« Âge », « Âge du perso », « age ») : on retire les accents et la
    casse, et on cherche le mot. Rien de reconnu : un point.  */
create or replace function fiche_icone_du_champ(p_champ text) returns text as $$
  select case
    when n ~ '(^| )age|naissance|ne le|anniv' then 'gateau'
    when n ~ 'origine|ville|lieu|habite|region|pays' then 'repere'
    when n ~ 'metier|travail|emploi|profession|etude' then 'mallette'
    when n ~ 'nature|temperament' then 'feuille'
    when n ~ 'caract|personnal|qualit|defaut' then 'coeur'
    when n ~ 'joue|joueu|pseudo' then 'personne'
    when n ~ 'rythme|disponib|reponse|frequence' then 'horloge'
    when n ~ 'groupe|clan|equipe' then 'groupe'
    when n ~ 'orientation|amour|couple|statut' then 'coeur'
    else 'point'
  end
  from (select translate(lower(coalesce(p_champ, '')),
                         'àâäáãéèêëíìîïóòôöõúùûüçñ',
                         'aaaaaeeeeiiiiooooouuuucn') as n) t;
$$ language sql immutable;

/*  UN NOMBRE TOUT SEUL VA DANS UNE BULLE — « pareil pour les petits
    numéros tout seul, entoure les dans une bulle ».  */
create or replace function fiche_bulle(p_nombre text) returns text as $$
  select '<span class="wm-fdl__bulle">' || html_echappe(p_nombre) || '</span>';
$$ language sql immutable;

/*  UNE ICÔNE EST UNE CLASSE, et la feuille la dessine. Un `<svg>` dans
    un message de forum est une balise de plus à espérer que l'éditeur
    garde.  */
create or replace function fiche_ic(p_nom text) returns text as $$
  select '<span class="wm-fdl__ic wm-fdl__ic--' || p_nom || '"></span>';
$$ language sql immutable;

-- ── 4 · la fabrique ────────────────────────────────────────────────

/*  `p_essai` corrige la forme enregistrée, clé par clé, avec les noms
    des colonnes de `fiche_forme` — plus `colonnes`, qui vit dans les
    réglages du bloc des liens depuis la 0110. Une valeur qui ne passe
    pas le `check` de la table retombe sur ce qui est enregistré : un
    essai ne peut pas publier ce que la table refuserait.  */
create or replace function fiche_rendue(p_joueur uuid, p_essai jsonb)
returns text as $$
declare
  v_j        record;
  f          fiche_forme%rowtype;
  v_essai    jsonb := coalesce(p_essai, '{}'::jsonb);
  v_bloc     record;
  v_bout     text;
  v_dedans   text;
  v_combien  integer;
  v_premiere boolean;
  v_image    text;
  v_bandeau  text;
  v_mode     text;
  v_qui      text;
  v_soustitre text;
  v_tete     text := '';
  v_identite text := '';
  v_liens    text := '';
  v_rp       text := '';
  v_suite    text := '';
  v_nb_liens integer := 0;
  v_nb_rp    integer := 0;
  v_colonnes integer;
  v_cat      record;
  v_avec_cat boolean;
  v_groupe   record;
  v_sous     text;
  v_presente record;
  v_onglets  text;
  v_tout     text;
begin
  select j.pseudo, coalesce(j.avatar, '') as avatar, j.forum_user_id,
         j.palier, j.carte_sujet_id
    into v_j
    from joueur j where j.id = p_joueur;
  if v_j.pseudo is null then
    raise exception 'JOUEUR_INTROUVABLE';
  end if;

  --  LA FORME : l'enregistrée, ou les défauts de la table.
  select * into f from fiche_forme where joueur_id = p_joueur;
  if f.joueur_id is null then
    f.joueur_id := p_joueur;
    f.mise_en_page := 'identite-onglets'; f.onglet := 'liens';
    f.bandeau := 'avatar'; f.gif_un := ''; f.gif_deux := ''; f.icone := '';
    f.teinte := 'lac'; f.citation := ''; f.citation_affiche := true;
    f.stats_affiche := true; f.liens_affichage := 'cartes';
    f.liens_rangement := 'categorie'; f.liens_ronde := false;
    f.rp_affichage := 'lignes';
  end if;

  --  L'ESSAI, borné par les mêmes listes que la table.
  if v_essai ->> 'mise_en_page' in ('onglets', 'suite', 'identite-onglets') then
    f.mise_en_page := v_essai ->> 'mise_en_page'; end if;
  if v_essai ->> 'onglet' in ('identite', 'liens', 'rp') then
    f.onglet := v_essai ->> 'onglet'; end if;
  if v_essai ->> 'bandeau' in ('avatar', 'gifs', 'icone') then
    f.bandeau := v_essai ->> 'bandeau'; end if;
  if v_essai ->> 'teinte' in ('lac', 'brique', 'mousse', 'ecorce', 'braise', 'nuit') then
    f.teinte := v_essai ->> 'teinte'; end if;
  if v_essai ->> 'liens_affichage' in ('cartes', 'liste') then
    f.liens_affichage := v_essai ->> 'liens_affichage'; end if;
  if v_essai ->> 'liens_rangement' in ('categorie', 'bloc') then
    f.liens_rangement := v_essai ->> 'liens_rangement'; end if;
  if v_essai ->> 'rp_affichage' in ('lignes', 'cartes') then
    f.rp_affichage := v_essai ->> 'rp_affichage'; end if;
  if jsonb_typeof(v_essai -> 'liens_ronde') = 'boolean' then
    f.liens_ronde := (v_essai ->> 'liens_ronde')::boolean; end if;
  if jsonb_typeof(v_essai -> 'citation_affiche') = 'boolean' then
    f.citation_affiche := (v_essai ->> 'citation_affiche')::boolean; end if;
  if jsonb_typeof(v_essai -> 'stats_affiche') = 'boolean' then
    f.stats_affiche := (v_essai ->> 'stats_affiche')::boolean; end if;
  --  LES ADRESSES ET LA CITATION D'UN ESSAI passent par les mêmes
  --  filtres que le reste : `fiche_image` et `html_echappe`.
  if v_essai ? 'gif_un'   then f.gif_un   := fiche_image(v_essai ->> 'gif_un');   end if;
  if v_essai ? 'gif_deux' then f.gif_deux := fiche_image(v_essai ->> 'gif_deux'); end if;
  if v_essai ? 'icone'    then f.icone    := fiche_image(v_essai ->> 'icone');    end if;
  if v_essai ? 'citation' then f.citation := left(coalesce(v_essai ->> 'citation', ''), 200); end if;

  -- ── le bandeau ───────────────────────────────────────────────────
  --
  --  L'IMAGE DU PERSONNAGE : celle de sa description, sinon l'avatar.
  select case when d.image_mode = 'lien' then fiche_image(d.image_lien)
              else fiche_image(v_j.avatar) end
    into v_image
    from fiche_description d where d.joueur_id = p_joueur;
  v_image := coalesce(nullif(v_image, ''), fiche_image(v_j.avatar));

  --  LE BANDEAU RETOMBE SUR CE QUI EXISTE : deux gifs, sinon l'avatar,
  --  sinon l'icône, sinon la teinte seule. Une fiche n'est jamais
  --  cassée par une image qui manque.
  v_mode := f.bandeau;
  if v_mode = 'gifs' and (fiche_image(f.gif_un) = '' or fiche_image(f.gif_deux) = '') then
    v_mode := 'avatar';
  end if;
  if v_mode = 'icone' and fiche_image(f.icone) = '' then
    v_mode := 'avatar';
  end if;
  if v_mode = 'avatar' and v_image = '' then
    v_mode := case when fiche_image(f.icone) <> '' then 'icone' else 'teinte' end;
  end if;

  select string_agg(html_echappe(mot), ' · ' order by ordre, mot)
    into v_soustitre from fiche_trait where joueur_id = p_joueur;
  v_soustitre := concat_ws(' · ', v_soustitre,
                           case when v_j.palier is not null
                                then 'Palier ' || v_j.palier end);

  v_qui := '<div class="wm-fdl__qui"><div class="wm-fdl__nom">' ||
           html_echappe(v_j.pseudo) || '</div>' ||
           case when coalesce(v_soustitre, '') <> ''
                then '<div class="wm-fdl__sous">' || v_soustitre || '</div>' else '' end ||
           case when f.citation_affiche and btrim(f.citation) <> ''
                then '<div class="wm-fdl__citation">« ' || html_echappe(btrim(f.citation)) ||
                     ' »</div>' else '' end ||
           '</div>';

  v_bandeau := case v_mode
    when 'avatar' then
      '<img class="wm-fdl__flou" src="' || v_image || '" alt="">' ||
      '<img class="wm-fdl__portrait" src="' || v_image || '" alt="">' || v_qui
    when 'gifs' then
      '<img class="wm-fdl__gif" src="' || fiche_image(f.gif_un) || '" alt="">' || v_qui ||
      '<img class="wm-fdl__gif" src="' || fiche_image(f.gif_deux) || '" alt="">'
    when 'icone' then
      '<img class="wm-fdl__flou" src="' || fiche_image(f.icone) || '" alt="">' ||
      '<img class="wm-fdl__icone" src="' || fiche_image(f.icone) || '" alt="">' || v_qui
    else v_qui
  end;
  v_tete := '<div class="wm-fdl__bandeau wm-fdl__bandeau--' || v_mode || '">' ||
            v_bandeau || '</div>';

  -- ── les blocs ────────────────────────────────────────────────────
  select count(*) into v_combien from fiche_bloc where joueur_id = p_joueur;

  for v_bloc in
    select * from (
      select b.genre, b.titre, b.texte, b.reglages, b.ordre, b.id
        from fiche_bloc b
       where b.joueur_id = p_joueur and b.affiche
      union all
      select g.genre, '', '', g.reglages, g.ordre, null::uuid
        from (values
          ('identite',    0::smallint, '{}'::jsonb),
          ('histoire',    1::smallint, '{}'::jsonb),
          ('chronologie', 2::smallint, '{}'::jsonb),
          ('liens',       3::smallint, '{"colonnes": 2}'::jsonb),
          ('rp',          4::smallint, '{"etats": ["prevu", "en-cours"]}'::jsonb)
        ) as g(genre, ordre, reglages)
       where v_combien = 0
    ) t order by t.ordre, t.genre
  loop
    v_dedans := '';

    -- ── l'identité : les champs, les chiffres, deux portes ─────────
    if v_bloc.genre = 'identite' then
      select string_agg(
               '<div class="wm-fdl__champ">' || fiche_ic(fiche_icone_du_champ(champ)) ||
               '<span class="wm-fdl__champ-nom">' || html_echappe(champ) || '</span>' ||
               '<span class="wm-fdl__champ-val">' || html_lignes(valeur) || '</span></div>',
               '' order by ordre, champ)
        into v_bout
        from fiche_champ where joueur_id = p_joueur and affiche and valeur <> '';

      v_sous := '';
      if f.stats_affiche then
        v_sous := '<div class="wm-fdl__chiffres">' ||
          '<div class="wm-fdl__chiffre">' || fiche_ic('palier') ||
            '<span class="wm-fdl__chiffre-val">' || coalesce(v_j.palier, 1) ||
            '</span><span class="wm-fdl__chiffre-mot">palier</span></div>' ||
          '<div class="wm-fdl__chiffre">' || fiche_ic('etoile') ||
            '<span class="wm-fdl__chiffre-val">' ||
            (select count(*) from badge where joueur_id = p_joueur) || '/8' ||
            '</span><span class="wm-fdl__chiffre-mot">badges</span></div>' ||
          '<div class="wm-fdl__chiffre">' || fiche_ic('ball') ||
            '<span class="wm-fdl__chiffre-val">' ||
            (select count(*) from pokedex where joueur_id = p_joueur and attrape_le is not null) ||
            '</span><span class="wm-fdl__chiffre-mot">espèces</span></div>' ||
          '<div class="wm-fdl__chiffre">' || fiche_ic('groupe') ||
            '<span class="wm-fdl__chiffre-val">' ||
            (select count(*) from pokemon where joueur_id = p_joueur and emplacement = 'equipe') ||
            '</span><span class="wm-fdl__chiffre-mot">équipe</span></div>' ||
          '</div>';
      end if;

      --  DEUX PORTES : la carte dresseur et la présentation. La plus
      --  ancienne présentation de ce compte, validée ou en cours.
      if v_j.carte_sujet_id is not null then
        v_sous := v_sous || '<a class="wm-fdl__porte wm-fdl__porte--carte" href="/t' ||
                  v_j.carte_sujet_id || '-">' || fiche_ic('carte') ||
                  '<span class="wm-fdl__porte-mots"><span class="wm-fdl__porte-nom">Carte dresseur</span>' ||
                  '<span class="wm-fdl__porte-dit">équipe, sac, badges, Pokédex</span></span>' ||
                  fiche_ic('fleche') || '</a>';
      end if;
      select s.sujet_id, s.validee into v_presente
        from presentation_suivie s
       where s.forum_user_id = v_j.forum_user_id
       order by s.sujet_id limit 1;
      if v_presente.sujet_id is not null then
        v_sous := v_sous || '<a class="wm-fdl__porte wm-fdl__porte--presentation" href="/t' ||
                  v_presente.sujet_id || '-">' || fiche_ic('page') ||
                  '<span class="wm-fdl__porte-mots"><span class="wm-fdl__porte-nom">Présentation</span>' ||
                  '<span class="wm-fdl__porte-dit">' ||
                  case when v_presente.validee then 'validée' else 'en cours de validation' end ||
                  '</span></span>' || fiche_ic('fleche') || '</a>';
      end if;

      if v_bout is not null or v_sous <> '' then
        v_dedans := '<div class="wm-fdl__identite">' ||
                    case when v_bout is not null
                         then '<div class="wm-fdl__champs">' || v_bout || '</div>' else '' end ||
                    case when v_sous <> ''
                         then '<div class="wm-fdl__colonne">' || v_sous || '</div>' else '' end ||
                    '</div>';
      end if;

    -- ── l'histoire : son texte, ou celui de la description ─────────
    elsif v_bloc.genre = 'histoire' then
      v_bout := nullif(v_bloc.texte, '');
      if v_bout is null then
        select nullif(texte, '') into v_bout
          from fiche_description where joueur_id = p_joueur and affiche;
      end if;
      if v_bout is not null then
        v_dedans := '<div class="wm-fdl__texte">' || html_lignes(v_bout) || '</div>';
      end if;

    -- ── une chronologie : les dates de CE bloc, et leurs RP ────────
    --
    --  LA PREMIÈRE CHRONOLOGIE ADOPTE LES DATES ORPHELINES (0111) : les
    --  dates écrites avant les blocs n'ont pas de `bloc_id`.
    elsif v_bloc.genre = 'chronologie' then
      select (v_bloc.id is null) or v_bloc.id = (
               select b.id from fiche_bloc b
                where b.joueur_id = p_joueur and b.genre = 'chronologie'
                order by b.ordre, b.id limit 1)
        into v_premiere;
      select string_agg(
               '<li class="wm-fdl__moment' ||
               case when m.vif then ' wm-fdl__moment--vif' else '' end || '">' ||
               '<span class="wm-fdl__quand">' ||
               html_echappe(to_char(m.quand, 'DD/MM/YYYY')) || '</span>' ||
               '<span class="wm-fdl__date-titre">' || html_echappe(m.titre) || '</span>' ||
               case when m.texte <> ''
                    then '<span class="wm-fdl__date-dit">' || html_lignes(m.texte) || '</span>'
                    else '' end ||
               case when m.puces is not null
                    then '<span class="wm-fdl__lies">' || fiche_ic('lien') ||
                         '<span class="wm-fdl__lies-mot">liés</span>' || m.puces || '</span>'
                    else '' end ||
               '</li>', '' order by m.quand, m.titre)
        into v_bout
        from (
          select fm.quand, fm.titre, fm.texte,
                 (select string_agg(
                           '<a class="wm-fdl__puce-rp wm-fdl__puce-rp--' || r.etat ||
                           '" href="/t' || r.sujet_id || '-">' || fiche_ic('plume') ||
                           html_echappe(coalesce(nullif(r.titre, ''), 'Sujet ' || r.sujet_id)) ||
                           '</a>', '' order by r.dernier_le nulls last, r.sujet_id)
                    from fiche_moment_rp l
                    join rp r on r.sujet_id = l.sujet_id and r.joueur_id = p_joueur
                   where l.moment_id = fm.id) as puces,
                 exists (select 1 from fiche_moment_rp l
                           join rp r on r.sujet_id = l.sujet_id and r.joueur_id = p_joueur
                          where l.moment_id = fm.id and r.etat = 'en-cours') as vif
            from fiche_moment fm
           where fm.joueur_id = p_joueur and fm.affiche
             and (fm.bloc_id = v_bloc.id or (fm.bloc_id is null and v_premiere))
        ) m;
      if v_bout is not null then
        v_dedans := '<ol class="wm-fdl__dates">' || v_bout || '</ol>';
      end if;

    -- ── les liens : par catégorie ou en un bloc, cartes ou liste ───
    elsif v_bloc.genre = 'liens' then
      v_colonnes := greatest(1, least(3, coalesce(
                      case when jsonb_typeof(v_essai -> 'colonnes') = 'number'
                           then (v_essai ->> 'colonnes')::integer end,
                      (v_bloc.reglages ->> 'colonnes')::integer, 2)));
      select count(*) into v_nb_liens from lien where joueur_id = p_joueur;
      select f.liens_rangement = 'categorie' and exists (
               select 1 from lien where joueur_id = p_joueur and categorie <> '')
        into v_avec_cat;

      for v_groupe in
        select g.cat, g.rang, g.nb from (
          select case when v_avec_cat then l.categorie else '' end as cat,
                 min(l.ordre) as rang, count(*) as nb
            from lien l where l.joueur_id = p_joueur
           group by 1
        ) g
         --  LES LIENS SANS GROUPE VONT À LA FIN : ce sont les autres.
         order by g.cat = '', g.rang, g.cat
      loop
        select string_agg(
                 '<li class="wm-fdl__lien">' ||
                 case when fiche_image(l.image) <> ''
                      then '<span class="wm-fdl__lien-cadre">' ||
                           '<img src="' || fiche_image(l.image) || '" alt="">' ||
                           case when l.credit <> ''
                                then '<span class="wm-fdl__lien-credit">' ||
                                     html_echappe(l.credit) || '</span>'
                                else '' end ||
                           '</span>'
                      else '' end ||
                 '<span class="wm-fdl__lien-mots">' ||
                 '<span class="wm-fdl__lien-nom">' ||
                 html_echappe(coalesce(nullif(l.cible_pseudo, ''),
                              'Membre ' || l.cible_forum_id)) || '</span>' ||
                 case when l.ensemble > 0
                      then '<span class="wm-fdl__lien-rp">' || fiche_ic('plume') ||
                           fiche_bulle(l.ensemble::text) || '</span>'
                      else '' end ||
                 case when l.court <> ''
                      then '<span class="wm-fdl__lien-court">' ||
                           html_echappe(l.court) || '</span>'
                      else '' end ||
                 case when l.long <> ''
                      then '<span class="wm-fdl__lien-long">' ||
                           html_lignes(l.long) || '</span>'
                      else '' end ||
                 '</span></li>', '' order by l.ordre, l.cible_forum_id)
          into v_bout
          from (
            select x.*,
                   --  LES RP ÉCRITS ENSEMBLE : ceux du joueur où l'autre
                   --  a posté. Une bulle, pas une phrase.
                   (select count(*) from rp r
                      join rp_participant q on q.sujet_id = r.sujet_id
                     where r.joueur_id = p_joueur
                       and q.forum_user_id = x.cible_forum_id) as ensemble
              from lien x
             where x.joueur_id = p_joueur
               and (not v_avec_cat or x.categorie = v_groupe.cat)
          ) l;

        v_dedans := v_dedans || '<div class="wm-fdl__groupe">' ||
          case when v_avec_cat
               then '<div class="wm-fdl__groupe-titre">' ||
                    html_echappe(coalesce(nullif(v_groupe.cat, ''), 'Les autres')) ||
                    fiche_bulle(v_groupe.nb::text) || '</div>'
               else '' end ||
          '<ul class="wm-fdl__liens wm-fdl__liens--' || v_colonnes ||
          ' wm-fdl__liens--' || f.liens_affichage ||
          case when f.liens_ronde and f.liens_affichage = 'liste'
               then ' wm-fdl__liens--ronde' else '' end ||
          '">' || coalesce(v_bout, '') || '</ul></div>';
      end loop;

    -- ── les RP : rangés par état, en lignes ou en cartes ───────────
    elsif v_bloc.genre = 'rp' then
      for v_groupe in
        select g.mot, g.etats, g.rang
          from (values
            ('En cours', array['en-cours', 'en-pause'], 0),
            ('Prévus',   array['prevu'],                1),
            ('Terminés', array['cloture'],              2)
          ) as g(mot, etats, rang)
         order by g.rang
      loop
        select string_agg(
                 '<li class="wm-fdl__rp-ligne">' ||
                 '<a class="wm-fdl__rp-titre" href="/t' || r.sujet_id || '-">' ||
                 html_echappe(coalesce(nullif(r.titre, ''), 'Sujet ' || r.sujet_id)) ||
                 '</a>' ||
                 '<span class="wm-fdl__rp-etat wm-fdl__rp-etat--' || r.etat || '">' ||
                 html_echappe(fiche_mot_de_l_etat(r.etat)) || '</span>' ||
                 '<span class="wm-fdl__rp-ou">' ||
                 concat_ws(' · ',
                   case when r.forum_nom <> '' then html_echappe(r.forum_nom) end,
                   case when r.avec <> '' then 'avec ' || html_echappe(r.avec) else 'solo' end) ||
                 '</span>' ||
                 case when r.description <> ''
                      then '<span class="wm-fdl__rp-dit">' ||
                           html_lignes(r.description) || '</span>'
                      else '' end ||
                 '</li>', '' order by r.ordre, r.dernier_le desc nulls last),
               count(*)
          into v_bout, v_combien
          from (
            select p.sujet_id, p.titre, p.etat, p.description, p.ordre,
                   p.dernier_le, p.forum_nom,
                   coalesce((
                     select string_agg(q.pseudo, ', ' order by q.pseudo)
                       from rp_participant q
                      where q.sujet_id = p.sujet_id
                        and q.forum_user_id <> v_j.forum_user_id
                   ), '') as avec
              from rp p
             where p.joueur_id = p_joueur
               and p.etat = any (v_groupe.etats)
               and p.etat = any (
                 select jsonb_array_elements_text(
                   case when jsonb_typeof(v_bloc.reglages -> 'etats') = 'array'
                        then v_bloc.reglages -> 'etats'
                        else '["prevu", "en-cours"]'::jsonb end))
          ) r;
        if v_bout is not null then
          if v_groupe.rang = 0 then v_nb_rp := v_combien; end if;
          v_dedans := v_dedans || '<div class="wm-fdl__groupe">' ||
            '<div class="wm-fdl__groupe-titre">' || v_groupe.mot ||
            fiche_bulle(v_combien::text) || '</div>' ||
            '<ul class="wm-fdl__rp wm-fdl__rp--' || f.rp_affichage || '">' ||
            v_bout || '</ul></div>';
        end if;
      end loop;

    -- ── un bloc de texte libre ─────────────────────────────────────
    elsif v_bloc.genre = 'texte' then
      if v_bloc.texte <> '' then
        v_dedans := '<div class="wm-fdl__texte">' || html_lignes(v_bloc.texte) || '</div>';
      end if;
    end if;

    --  UN BLOC VIDE NE S'ÉCRIT PAS (0111).
    if v_dedans <> '' then
      v_bout := fiche_titre_du_bloc(v_bloc.genre, v_bloc.titre);
      v_dedans := '<div class="wm-fdl__bloc wm-fdl__bloc--' || v_bloc.genre || '">' ||
                  case when v_bout <> ''
                       then '<div class="wm-fdl__titre">' || fiche_ic(case v_bloc.genre
                              when 'chronologie' then 'livre' when 'histoire' then 'livre'
                              when 'liens' then 'lien' when 'rp' then 'plume'
                              else 'point' end) ||
                            '<span>' || html_echappe(v_bout) || '</span>' ||
                            case when v_bloc.genre = 'liens' then fiche_bulle(v_nb_liens::text)
                                 else '' end ||
                            '</div>'
                       else '' end ||
                  v_dedans || '</div>';
      --  TOUT À LA SUITE garde l'ordre du joueur, bloc par bloc. Les
      --  mises en onglets rangent chaque bloc dans sa partie, et
      --  gardent l'ordre du joueur à l'intérieur.
      v_suite := v_suite || v_dedans;
      if v_bloc.genre = 'liens' then v_liens := v_liens || v_dedans;
      elsif v_bloc.genre = 'rp' then v_rp := v_rp || v_dedans;
      else v_identite := v_identite || v_dedans;
      end if;
    end if;
  end loop;

  -- ── la mise en page ──────────────────────────────────────────────
  --
  --  LA BARRE D'ONGLETS EST DANS LE MESSAGE, mais la feuille la cache
  --  tant que `fiche-en-onglets.ts` n'a pas allumé la fiche : sans
  --  JavaScript, on lit les trois parties à la suite.
  if f.mise_en_page = 'suite' then
    v_tout := v_tete || '<div class="wm-fdl__corps">' || v_suite || '</div>';
  else
    v_onglets := '<div class="wm-fdl__onglets">' ||
      case when f.mise_en_page = 'onglets' and v_identite <> ''
           then '<span class="wm-fdl__onglet" data-wm-vers="identite">' ||
                fiche_ic('personne') || '<span>Identité</span></span>' else '' end ||
      case when v_liens <> ''
           then '<span class="wm-fdl__onglet" data-wm-vers="liens">' || fiche_ic('lien') ||
                '<span>Liens</span>' || fiche_bulle(v_nb_liens::text) || '</span>' else '' end ||
      case when v_rp <> ''
           then '<span class="wm-fdl__onglet" data-wm-vers="rp">' || fiche_ic('plume') ||
                '<span>RP</span>' ||
                case when v_nb_rp > 0 then fiche_bulle(v_nb_rp::text) else '' end ||
                '</span>' else '' end ||
      '</div>';
    v_tout := v_tete ||
      case when f.mise_en_page = 'identite-onglets' and v_identite <> ''
           then '<div class="wm-fdl__fixe">' || v_identite || '</div>' else '' end ||
      v_onglets ||
      '<div class="wm-fdl__corps">' ||
      case when f.mise_en_page = 'onglets' and v_identite <> ''
           then '<div class="wm-fdl__panneau" data-wm-panneau="identite">' ||
                v_identite || '</div>' else '' end ||
      case when v_liens <> ''
           then '<div class="wm-fdl__panneau" data-wm-panneau="liens">' ||
                v_liens || '</div>' else '' end ||
      case when v_rp <> ''
           then '<div class="wm-fdl__panneau" data-wm-panneau="rp">' ||
                v_rp || '</div>' else '' end ||
      '</div>';
  end if;

  return '<div class="wm-fdl wm-fdl--' || f.mise_en_page || ' wm-fdl--' || f.teinte ||
         '" data-wm-onglet="' || f.onglet || '">' || v_tout || '</div>';
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function fiche_rendue(uuid, jsonb) from public;
revoke all on function fiche_rendue(uuid, jsonb) from anon;

comment on function fiche_rendue(uuid, jsonb) is
  'Le HTML de la fiche de liens (0158), avec la forme enregistrée '
  'corrigée par un essai. Seul moteur de rendu : le message publié et '
  'l''aperçu du carnet en sortent tous les deux. NE LIT QUE CE QUI EST '
  'ALLUMÉ. Tout sur une seule ligne.';

--  LE CORPS DE LA 0111 A DÉMÉNAGÉ DANS `fiche_rendue`, juste au-dessus,
--  avec ses cinq genres par défaut. Rien n'est perdu : il est ailleurs.
--  retire : fiche_en_bbcode.identite
--  retire : fiche_en_bbcode.histoire
--  retire : fiche_en_bbcode.chronologie
--  retire : fiche_en_bbcode.liens
--  retire : fiche_en_bbcode.rp
--  repart de la 0111
create or replace function fiche_en_bbcode(p_joueur uuid) returns text as $$
begin
  return fiche_rendue(p_joueur, '{}'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function fiche_en_bbcode(uuid) from public;
revoke all on function fiche_en_bbcode(uuid) from anon;

comment on function fiche_en_bbcode(uuid) is
  'Le modèle HTML de la fiche de liens, celui qu''on publie (0110, '
  '0111, 0158). Rend fiche_rendue(joueur, ''{}''). Le nom dit encore '
  'BBCODE parce que fiche_a_publier et fiche_est_publiee l''appellent.';

-- ── 5 · l'aperçu du carnet ─────────────────────────────────────────

/*  « Survoler pour essayer » : le carnet demande la fiche avec un essai
    et l'affiche tout de suite. Rien n'est écrit. Seulement pour ses
    propres personnages — `mes_joueurs()`, comme `fiche_a_publier`.  */
create or replace function fiche_apercu(p jsonb) returns text as $$
declare
  v_joueur uuid;
begin
  select j.id into v_joueur
    from joueur j
   where j.forum_user_id = (p ->> 'forumUserId')::integer
     and j.id in (select mes_joueurs());
  if v_joueur is null then
    return null;
  end if;
  return fiche_rendue(v_joueur,
    case when jsonb_typeof(p -> 'essai') = 'object' then p -> 'essai' else '{}'::jsonb end);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function fiche_apercu(jsonb) from public;
revoke all on function fiche_apercu(jsonb) from anon;
grant execute on function fiche_apercu(jsonb) to authenticated, service_role;

comment on function fiche_apercu(jsonb) is
  'La fiche de liens d''un de ses personnages, avec un essai de forme '
  'qui n''est pas enregistré (0158). Pour l''aperçu en direct du carnet.';
