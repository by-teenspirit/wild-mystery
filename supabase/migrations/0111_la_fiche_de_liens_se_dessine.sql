-- ════════════════════════════════════════════════════════════════════
--  0111 · La fiche de liens se dessine
--
--  « faire comme la présentation, un modèle de base » — 3 décembre.
--
--  La 0110 a posé les blocs ; celle-ci les dessine. Elle remplace le
--  corps de `fiche_en_bbcode`, qui rendait du texte nu dans un ordre
--  fixe, par un modèle HTML qui suit l'ordre des blocs.
--
--  ── POURQUOI DU HTML, ET POURQUOI SUR UNE SEULE LIGNE ───────────────
--
--  DU HTML, parce que « 1 par colonne, 2 par colonne, 3 par colonnes »
--  ne s'écrit pas en `[b]`. La fiche de présentation en pose depuis le
--  23 novembre et le forum l'accepte : c'est mesuré, pas supposé.
--
--  SUR UNE SEULE LIGNE, parce que l'éditeur de Forumactif transforme
--  chaque retour à la ligne du code en `<br>`. Un modèle écrit en
--  vingt lignes arrive avec vingt sauts de ligne entre ses balises, et
--  la fiche s'étire sur trois écrans de vide. C'est la règle des
--  gabarits `.min.html` du dépôt, et elle vaut ici.
--
--  AUCUN `<p>` NON PLUS, et c'est le piège de spécificité du
--  10 novembre : `#modernbb .postbody .content p` pose une marge basse
--  de seize pixels, et il gagne contre une règle à un identifiant et
--  une classe. La carte dresseur l'évite depuis le 1er décembre en
--  n'employant que `div` et `span` dans ce qu'elle poste ; la fiche
--  fait pareil.
--
--  LES RETOURS À LA LIGNE DU JOUEUR, eux, DOIVENT PASSER : « des
--  descriptions en plusieurs lignes ». `html_lignes` les change en
--  `<br>`, ce qui est la seule façon de les garder quand le reste du
--  code n'en a aucun.
--
--  ── CE QUE LA FABRIQUE REFUSE TOUJOURS DE FAIRE ─────────────────────
--
--  Elle ne lit que ce qui est allumé. C'est la raison d'être de la
--  0034 — « un défaut d'une ligne publierait une orientation sexuelle
--  que quelqu'un avait éteinte » — et les blocs ajoutent un second
--  interrupteur, pas une porte dérobée : un bloc éteint ne sort pas,
--  et dans un bloc allumé, une ligne éteinte ne sort pas non plus.
--
--  ── UNE FICHE SANS BLOC SE PUBLIE QUAND MÊME ────────────────────────
--
--  Tous ceux qui ont rempli « Mon histoire » et « Mes liens » avant
--  aujourd'hui n'ont aucun bloc. Leur fiche rend alors l'ordre de la
--  0034 — identité, histoire, chronologie, liens, RP — sans qu'ils
--  aient rien à faire, et `fiche_blocs_par_defaut` les pose au premier
--  rangement.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · échapper, et garder les lignes ─────────────────────────────

create or replace function html_echappe(p_texte text) returns text as $$
  select replace(replace(replace(replace(coalesce(p_texte, ''),
           '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
$$ language sql immutable;

comment on function html_echappe(text) is
  'Neutralise le texte d''un joueur avant qu''il entre dans le HTML de '
  'sa fiche (0111). Quatre caractères : & en premier, sinon les trois '
  'autres se réécrivent eux-mêmes.';

/*  LE TEXTE D'UN JOUEUR, AVEC SES LIGNES. Le modèle n'a aucun retour à
    la ligne — l'éditeur de Forumactif les changerait en `<br>` — donc
    ceux du joueur doivent devenir des `<br>` explicites, sinon ses
    paragraphes arrivent collés.

    `\r\n` AVANT `\n` : un texte collé depuis Word porte les deux, et
    traiter `\n` d'abord laisserait un `\r` dans chaque ligne.  */
create or replace function html_lignes(p_texte text) returns text as $$
  select replace(replace(replace(html_echappe(p_texte),
           E'\r\n', '<br>'), E'\n', '<br>'), E'\r', '<br>');
$$ language sql immutable;

comment on function html_lignes(text) is
  'Comme html_echappe, mais garde les retours à la ligne du joueur en '
  '<br> (0111). Le modèle, lui, n''en a aucun : l''éditeur de '
  'Forumactif en ferait des sauts de ligne.';

-- ── 2 · les morceaux ───────────────────────────────────────────────

/*  L'ADRESSE D'UNE IMAGE, ou rien. On ne publie pas une balise `img`
    dont la source vient d'un champ libre sans regarder à quoi elle
    ressemble : `https://` et rien d'autre. Le `check` de la 0034 le
    tient déjà sur `lien.image`, mais `fiche_description.image_lien`
    n'en a pas, et une fiche est lue par tout le forum.  */
create or replace function fiche_image(p_adresse text) returns text as $$
  select case
    when coalesce(p_adresse, '') ~ '^https://[^"''<>\s]+$' then p_adresse
    else ''
  end;
$$ language sql immutable;

/*  LE TITRE D'UN BLOC : celui du joueur, ou celui du genre. Vide, on
    n'écrit pas un en-tête vide au milieu des autres.  */
create or replace function fiche_titre_du_bloc(p_genre text, p_titre text)
returns text as $$
  select case
    when coalesce(p_titre, '') <> '' then p_titre
    when p_genre = 'histoire'    then 'Mon histoire'
    when p_genre = 'chronologie' then 'Quelques dates'
    when p_genre = 'liens'       then 'Mes liens'
    when p_genre = 'rp'          then 'Mes RP'
    else ''
  end;
$$ language sql immutable;

/*  LE MOT D'UN ÉTAT DE RP. Les mêmes que le tableau du carnet
    (`tableau-des-rp.ts`), parce que c'est le même état : deux
    vocabulaires pour une même colonne, et la personne croit que ce
    sont deux choses.  */
create or replace function fiche_mot_de_l_etat(p_etat text) returns text as $$
  select case p_etat
    when 'prevu'     then 'prévu'
    when 'en-cours'  then 'en cours'
    when 'en-pause'  then 'en pause'
    when 'cloture'   then 'terminé'
    when 'abandonne' then 'abandonné'
    when 'solo'      then 'solo'
    else coalesce(p_etat, '')
  end;
$$ language sql immutable;

-- ── 3 · la fabrique ────────────────────────────────────────────────

create or replace function fiche_en_bbcode(p_joueur uuid) returns text as $$
declare
  v_pseudo  text;
  v_avatar  text;
  v_bloc    record;
  v_bout    text;
  v_dedans  text;
  v_tout    text := '';
  v_combien integer;
  v_premiere boolean;
begin
  select pseudo, coalesce(avatar, '') into v_pseudo, v_avatar
    from joueur where id = p_joueur;
  if v_pseudo is null then
    raise exception 'JOUEUR_INTROUVABLE';
  end if;

  select count(*) into v_combien from fiche_bloc where joueur_id = p_joueur;

  --  ── UNE FICHE SANS BLOC GARDE L'ORDRE DE LA 0034 ────────────────
  --
  --  Et surtout : elle se publie. Tous ceux qui ont rempli leur fiche
  --  avant aujourd'hui sont dans ce cas, et leur demander d'aller
  --  cliquer quelque part avant de pouvoir republier serait leur faire
  --  payer une migration.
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

    -- ── l'identité : l'avatar, le nom, les traits, les champs ──────
    if v_bloc.genre = 'identite' then
      select case
               when d.image_mode = 'lien' then fiche_image(d.image_lien)
               else fiche_image(v_avatar)
             end
        into v_bout
        from fiche_description d where d.joueur_id = p_joueur;
      v_bout := coalesce(v_bout, fiche_image(v_avatar));
      if v_bout <> '' then
        v_dedans := v_dedans || '<div class="wm-fdl__portrait">' ||
                    '<img src="' || v_bout || '" alt=""></div>';
      end if;

      v_dedans := v_dedans || '<div class="wm-fdl__qui">' ||
                  '<div class="wm-fdl__surtitre">Fiche de liens</div>' ||
                  '<div class="wm-fdl__nom">' || html_echappe(v_pseudo) || '</div>';

      select string_agg(html_echappe(mot), ' · ' order by ordre, mot)
        into v_bout from fiche_trait where joueur_id = p_joueur;
      if v_bout is not null then
        v_dedans := v_dedans || '<div class="wm-fdl__traits">' || v_bout || '</div>';
      end if;

      select string_agg('<dt>' || html_echappe(champ) || '</dt><dd>' ||
                        html_lignes(valeur) || '</dd>', '' order by ordre, champ)
        into v_bout
        from fiche_champ where joueur_id = p_joueur and affiche and valeur <> '';
      if v_bout is not null then
        v_dedans := v_dedans || '<dl class="wm-fdl__champs">' || v_bout || '</dl>';
      end if;
      v_dedans := v_dedans || '</div>';

      v_tout := v_tout || '<div class="wm-fdl__tete">' || v_dedans || '</div>';
      continue;
    end if;

    -- ── l'histoire : son texte, ou celui de la description ─────────
    if v_bloc.genre = 'histoire' then
      v_bout := nullif(v_bloc.texte, '');
      if v_bout is null then
        select nullif(texte, '') into v_bout
          from fiche_description where joueur_id = p_joueur and affiche;
      end if;
      if v_bout is not null then
        v_dedans := '<div class="wm-fdl__texte">' || html_lignes(v_bout) || '</div>';
      end if;

    -- ── une chronologie : les dates de CE bloc ─────────────────────
    --
    --  ── LA PREMIÈRE CHRONOLOGIE ADOPTE LES DATES ORPHELINES ──────
    --
    --  `fiche_moment.bloc_id` est nul pour tout ce qui a été écrit
    --  avant la 0110 — c'est-à-dire pour toutes les dates de tout le
    --  monde. Si chaque bloc ne lisait que LES SIENNES, ces dates-là
    --  ne seraient plus publiées nulle part : un joueur qui range sa
    --  fiche verrait sa chronologie disparaître, sans rien avoir
    --  effacé.
    --
    --  C'EST LA PREMIÈRE QUI LES PREND, et une seule : les mettre
    --  dans toutes les chronologies les publierait trois fois chez
    --  qui en a trois.
    elsif v_bloc.genre = 'chronologie' then
      select (v_bloc.id is null) or v_bloc.id = (
               select b.id from fiche_bloc b
                where b.joueur_id = p_joueur and b.genre = 'chronologie'
                order by b.ordre, b.id limit 1)
        into v_premiere;
      select string_agg(
               '<li><span class="wm-fdl__quand">' ||
               html_echappe(to_char(quand, 'DD/MM/YYYY')) || '</span>' ||
               '<span class="wm-fdl__date-titre">' || html_echappe(titre) || '</span>' ||
               case when texte <> ''
                    then '<span class="wm-fdl__date-dit">' || html_lignes(texte) || '</span>'
                    else '' end ||
               '</li>', '' order by quand, titre)
        into v_bout
        from fiche_moment
       where joueur_id = p_joueur and affiche
         and (bloc_id = v_bloc.id or (bloc_id is null and v_premiere));
      if v_bout is not null then
        v_dedans := '<ul class="wm-fdl__dates">' || v_bout || '</ul>';
      end if;

    -- ── les liens, en une, deux ou trois colonnes ──────────────────
    elsif v_bloc.genre = 'liens' then
      select string_agg(
               '<li class="wm-fdl__lien">' ||
               case when fiche_image(image) <> ''
                    then '<span class="wm-fdl__lien-cadre">' ||
                         '<img src="' || fiche_image(image) || '" alt="">' ||
                         case when credit <> ''
                              then '<span class="wm-fdl__lien-credit">' ||
                                   html_echappe(credit) || '</span>'
                              else '' end ||
                         '</span>'
                    else '' end ||
               '<span class="wm-fdl__lien-nom">' ||
               html_echappe(coalesce(nullif(cible_pseudo, ''),
                            'Membre ' || cible_forum_id)) || '</span>' ||
               case when court <> ''
                    then '<span class="wm-fdl__lien-court">' ||
                         html_echappe(court) || '</span>'
                    else '' end ||
               case when long <> ''
                    then '<span class="wm-fdl__lien-long">' ||
                         html_lignes(long) || '</span>'
                    else '' end ||
               '</li>', '' order by ordre, cible_forum_id)
        into v_bout
        from lien where joueur_id = p_joueur;
      if v_bout is not null then
        --  UNE À TROIS COLONNES, et pas ce que le réglage dit : un
        --  `colonnes: 40` écrit à la main dans le JSON ferait une
        --  grille illisible dans le sujet de quelqu'un d'autre.
        v_dedans := '<ul class="wm-fdl__liens wm-fdl__liens--' ||
                    greatest(1, least(3,
                      coalesce((v_bloc.reglages ->> 'colonnes')::integer, 2))) ||
                    '">' || v_bout || '</ul>';
      end if;

    -- ── les RP, selon les états qu'on a choisi de montrer ──────────
    elsif v_bloc.genre = 'rp' then
      select string_agg(
               '<li class="wm-fdl__rp-ligne">' ||
               '<span class="wm-fdl__rp-etat">' ||
               html_echappe(fiche_mot_de_l_etat(r.etat)) || '</span>' ||
               '<a class="wm-fdl__rp-titre" href="/t' || r.sujet_id || '-">' ||
               html_echappe(coalesce(nullif(r.titre, ''), 'Sujet ' || r.sujet_id)) ||
               '</a>' ||
               case when r.avec <> ''
                    then '<span class="wm-fdl__rp-avec">avec ' ||
                         html_echappe(r.avec) || '</span>'
                    else '' end ||
               case when r.description <> ''
                    then '<span class="wm-fdl__rp-dit">' ||
                         html_lignes(r.description) || '</span>'
                    else '' end ||
               '</li>', '' order by r.ordre, r.dernier_le desc nulls last)
        into v_bout
        from (
          select p.sujet_id, p.titre, p.etat, p.description, p.ordre, p.dernier_le,
                 coalesce((
                   select string_agg(q.pseudo, ', ' order by q.pseudo)
                     from rp_participant q
                    where q.sujet_id = p.sujet_id
                      and q.forum_user_id <> (
                        select forum_user_id from joueur where id = p_joueur)
                 ), '') as avec
            from rp p
           where p.joueur_id = p_joueur
             and p.etat = any (
               select jsonb_array_elements_text(
                 case when jsonb_typeof(v_bloc.reglages -> 'etats') = 'array'
                      then v_bloc.reglages -> 'etats'
                      else '["prevu", "en-cours"]'::jsonb end)
             )
        ) r;
      if v_bout is not null then
        v_dedans := '<ul class="wm-fdl__rp">' || v_bout || '</ul>';
      end if;

    -- ── un bloc de texte libre ─────────────────────────────────────
    elsif v_bloc.genre = 'texte' then
      if v_bloc.texte <> '' then
        v_dedans := '<div class="wm-fdl__texte">' || html_lignes(v_bloc.texte) || '</div>';
      end if;
    end if;

    --  UN BLOC VIDE NE S'ÉCRIT PAS. « Mes RP » suivi de rien apprend
    --  au lecteur qu'il manque quelque chose, ce qui est faux.
    if v_dedans <> '' then
      v_bout := fiche_titre_du_bloc(v_bloc.genre, v_bloc.titre);
      v_tout := v_tout || '<div class="wm-fdl__bloc">' ||
                case when v_bout <> ''
                     then '<div class="wm-fdl__titre">' || html_echappe(v_bout) || '</div>'
                     else '' end ||
                v_dedans || '</div>';
    end if;
  end loop;

  --  LE CONTENEUR PORTE LA CLASSE QUI HABILLE TOUT. Sans lui, la fiche
  --  publiée hériterait du style des messages, et les deux colonnes de
  --  liens n'existeraient pas.
  return '<div class="wm-fdl">' || v_tout || '</div>';
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function fiche_en_bbcode(uuid) from public;
revoke all on function fiche_en_bbcode(uuid) from anon;

comment on function fiche_en_bbcode(uuid) is
  'Le modèle HTML complet de la fiche de liens, dans l''ordre des '
  'blocs du joueur (0110, 0111). SON NOM DIT ENCORE BBCODE et c''est '
  'volontaire : fiche_a_publier et fiche_est_publiee l''appellent, et '
  'les renommer dans la même migration qu''on change leur sortie '
  'ferait deux changements à démêler. NE LIT QUE CE QUI EST ALLUMÉ — '
  'bloc éteint, ligne éteinte, rien ne sort. Tout sur une seule '
  'ligne : l''éditeur de Forumactif change les retours en <br>.';
