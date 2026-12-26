-- ════════════════════════════════════════════════════════════════════
--  0168 · La fiche se remplit comme la présentation
--
--  Retours du 26 décembre sur la fiche de liens :
--  « le nom doit pouvoir être modifiable · nomme plutôt ça "titre" » ·
--  « dans identité, où sont les champs de la présentation ? » · « il
--  faudrait aussi afficher le faceclaim et les trigger warning » ·
--  « on doit pouvoir, comme la présentation, ajouter une image à
--  l'histoire. ou à la chronologie » · « on a souvent pas la date
--  exacte donc le champ date doit partir » · « proposer un nouveau
--  format, celui de pouvoir tenir un journal » · « on a rarement le
--  numéro du membre […] Propose plutôt une recherche intuitive » ·
--  « on doit pouvoir utiliser l'avatar de la personne […] ou une image
--  carrée, ou une image ronde, ou un gif » · « on peut ajouter une
--  description de nos rps si on le souhaite ».
--
--  · `fiche_forme` : le titre, les trigger warnings et le faceclaim
--    (chacun avec son interrupteur), une image pour l'histoire, une
--    pour la chronologie ;
--  · `fiche_champ.valeur` porte 1500 signes : les traits de caractère
--    de la présentation ne tenaient pas en 300 ;
--  · `fiche_moment` : une époque en mots, une image, et un ordre qu'on
--    règle à la main. La date reste pour les moments du jeu et pour
--    départager ;
--  · `fiche_journal` et le genre `journal` ;
--  · `lien.image_forme` : portrait, carrée, ronde ou gif ; sans image
--    collée, c'est l'avatar de la personne ;
--  · `membres_a_lier` : chercher quelqu'un par son pseudo ;
--  · `ma_presentation` : le sujet de sa présentation et son faceclaim,
--    pour que le carnet la relise ;
--  · le rendu : tout ce qui précède, et les six colonnes de « Mes RP ».
-- ════════════════════════════════════════════════════════════════════

alter table fiche_forme
  add column if not exists titre text not null default ''
    check (length(titre) <= 80),
  add column if not exists tw text not null default ''
    check (length(tw) <= 600),
  add column if not exists tw_affiche boolean not null default true,
  add column if not exists faceclaim text not null default ''
    check (length(faceclaim) <= 120),
  add column if not exists faceclaim_affiche boolean not null default true,
  add column if not exists histoire_image text not null default '' check (
    histoire_image = '' or (histoire_image ~ '^https://' and length(histoire_image) <= 400)),
  add column if not exists chronologie_image text not null default '' check (
    chronologie_image = '' or (chronologie_image ~ '^https://' and length(chronologie_image) <= 400));

alter table fiche_champ drop constraint if exists fiche_champ_valeur_check;
alter table fiche_champ add constraint fiche_champ_valeur_check
  check (length(valeur) <= 1500);

--  L'ORDRE DES MOMENTS : un nombre, pour qu'on glisse un moment entre
--  deux sans renuméroter les autres. Les moments existants le tirent
--  de leur date ; un moment neuf se pose à la fin.
alter table fiche_moment
  add column if not exists epoque text not null default ''
    check (length(epoque) <= 60),
  add column if not exists image text not null default '' check (
    image = '' or (image ~ '^https://' and length(image) <= 400)),
  add column if not exists ordre double precision;
update fiche_moment set ordre = extract(epoch from quand::timestamp) / 86400
 where ordre is null;
alter table fiche_moment
  alter column ordre set default (extract(epoch from now()) / 86400),
  alter column ordre set not null;

--  LE JOURNAL : des pages, la plus récente d'abord. `jour` est libre
--  (« Jour 12 », « le soir de la crue ») ; vide, c'est la date où la
--  page a été écrite.
create table if not exists fiche_journal (
  id        uuid primary key default gen_random_uuid(),
  joueur_id uuid not null references joueur(id) on delete cascade,
  ecrit_le  timestamptz not null default now(),
  jour      text not null default '' check (length(jour) <= 60),
  titre     text not null default '' check (length(titre) <= 80),
  texte     text not null default '' check (length(texte) <= 8000),
  image     text not null default '' check (
              image = '' or (image ~ '^https://' and length(image) <= 400)),
  affiche   boolean not null default true
);
create index if not exists fiche_journal_du_joueur on fiche_journal (joueur_id, ecrit_le desc);

drop trigger if exists fiche_journal_pas_trop on fiche_journal;
create trigger fiche_journal_pas_trop before insert on fiche_journal
  for each row execute function fiche_pas_trop_de_lignes(200);

alter table fiche_journal enable row level security;
alter table fiche_journal force row level security;
drop policy if exists fiche_journal_lecture on fiche_journal;
create policy fiche_journal_lecture on fiche_journal for select to authenticated
  using (joueur_id in (select mes_joueurs()));
drop policy if exists fiche_journal_ecriture on fiche_journal;
create policy fiche_journal_ecriture on fiche_journal for insert to authenticated
  with check (joueur_id in (select mes_joueurs()));
drop policy if exists fiche_journal_reecriture on fiche_journal;
create policy fiche_journal_reecriture on fiche_journal for update to authenticated
  using (joueur_id in (select mes_joueurs()))
  with check (joueur_id in (select mes_joueurs()));
drop policy if exists fiche_journal_effacement on fiche_journal;
create policy fiche_journal_effacement on fiche_journal for delete to authenticated
  using (joueur_id in (select mes_joueurs()));
grant select, insert, update, delete on fiche_journal to authenticated;
revoke all on fiche_journal from anon;

comment on table fiche_journal is
  'Les pages du journal d''un personnage, dans sa fiche de liens (0168).';

alter table fiche_bloc drop constraint if exists fiche_bloc_genre_check;
alter table fiche_bloc add constraint fiche_bloc_genre_check
  check (genre in ('identite', 'histoire', 'chronologie', 'journal', 'liens', 'rp', 'texte'));

alter table lien
  add column if not exists image_forme text not null default 'portrait'
    check (image_forme in ('portrait', 'carre', 'rond', 'gif'));

--  repart de la 0111
create or replace function fiche_titre_du_bloc(p_genre text, p_titre text)
returns text as $$
  select case
    when coalesce(p_titre, '') <> '' then p_titre
    when p_genre = 'histoire'    then 'Mon histoire'
    when p_genre = 'chronologie' then 'Quelques dates'
    when p_genre = 'journal'     then 'Mon journal'
    when p_genre = 'liens'       then 'Mes liens'
    when p_genre = 'rp'          then 'Mes RP'
    else ''
  end;
$$ language sql immutable;

-- ── chercher quelqu'un à lier ────────────────────────────────────────
--
--  « on a rarement le numéro du membre et c'est chiant d'aller le
--  chercher. Propose plutôt une recherche intuitive. » Le pseudo et
--  l'avatar, ce que la liste des membres du forum montre déjà à tout le
--  monde : rien de plus. Ceux qui commencent par ce qu'on tape d'abord,
--  puis ceux qui le contiennent. Huit au plus, et soi-même jamais.
create or replace function membres_a_lier(p jsonb) returns jsonb as $$
declare
  v_texte text := btrim(coalesce(p ->> 'texte', ''));
  v_moi   integer := (p ->> 'forumUserId')::integer;
begin
  if joueur_courant() is null or length(v_texte) < 2 then
    return '[]'::jsonb;
  end if;
  v_texte := replace(replace(replace(v_texte, '\', '\\'), '%', '\%'), '_', '\_');
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'forum_user_id', m.forum_user_id,
             'pseudo', m.pseudo,
             'avatar', coalesce(fiche_image(m.avatar), '')) order by m.rang, m.pseudo)
      from (
        select distinct on (j.forum_user_id) j.forum_user_id, j.pseudo, j.avatar,
               case when j.pseudo ilike v_texte || '%' then 0 else 1 end as rang
          from joueur j
         where j.forum_user_id is not null
           and j.forum_user_id is distinct from v_moi
           and j.pseudo ilike '%' || v_texte || '%'
         order by j.forum_user_id, j.id
         limit 8
      ) m
  ), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function membres_a_lier(jsonb) from public;
revoke all on function membres_a_lier(jsonb) from anon;
grant execute on function membres_a_lier(jsonb) to authenticated;

-- ── relire sa présentation ───────────────────────────────────────────
--
--  « dans identité, où sont les champs de la présentation ? » Le carnet
--  relit le sujet lui-même, sur le forum ; il lui faut son numéro, que
--  la relève connaît. Pour ses propres personnages seulement.
create or replace function ma_presentation(p jsonb) returns jsonb as $$
  select coalesce((
    select jsonb_build_object('sujet_id', s.sujet_id,
                              'faceclaim', coalesce(s.faceclaim, ''))
      from joueur j
      join presentation_suivie s on s.forum_user_id = j.forum_user_id
     where j.forum_user_id = (p ->> 'forumUserId')::integer
       and j.id in (select mes_joueurs())
     order by s.sujet_id
     limit 1
  ), '{}'::jsonb);
$$ language sql stable security definer set search_path = public, pg_temp;

revoke all on function ma_presentation(jsonb) from public;
revoke all on function ma_presentation(jsonb) from anon;
grant execute on function ma_presentation(jsonb) to authenticated;

--  repart de la 0167
--  retire : fiche_rendue.Terminés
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
  v_apercu   boolean := coalesce((p_essai ->> 'apercu')::boolean, false);
  v_icone    text;
  v_gif_un   text;
  v_gif_deux text;
  v_fond     text;
  v_cote     text := '';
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
    f.gif_cote := 'gauche'; f.fond := 'image'; f.fond_image := ''; f.fond_flou := true;
    f.portrait := '';
    f.porte_carte := true; f.porte_presentation := true;
    f.titre := ''; f.tw := ''; f.tw_affiche := true;
    f.faceclaim := ''; f.faceclaim_affiche := true;
    f.histoire_image := ''; f.chronologie_image := '';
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
  if v_essai ->> 'bandeau' in ('avatar', 'gifs', 'gif', 'icone') then
    f.bandeau := v_essai ->> 'bandeau'; end if;
  if v_essai ->> 'gif_cote' in ('gauche', 'droite') then
    f.gif_cote := v_essai ->> 'gif_cote'; end if;
  if v_essai ->> 'fond' in ('image', 'teinte') then
    f.fond := v_essai ->> 'fond'; end if;
  if jsonb_typeof(v_essai -> 'fond_flou') = 'boolean' then
    f.fond_flou := (v_essai ->> 'fond_flou')::boolean; end if;
  if jsonb_typeof(v_essai -> 'porte_carte') = 'boolean' then
    f.porte_carte := (v_essai ->> 'porte_carte')::boolean; end if;
  if jsonb_typeof(v_essai -> 'porte_presentation') = 'boolean' then
    f.porte_presentation := (v_essai ->> 'porte_presentation')::boolean; end if;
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
  if v_essai ? 'fond_image' then f.fond_image := fiche_image(v_essai ->> 'fond_image'); end if;
  if v_essai ? 'portrait' then f.portrait := fiche_image(v_essai ->> 'portrait'); end if;
  if v_essai ? 'citation' then f.citation := left(coalesce(v_essai ->> 'citation', ''), 200); end if;

  -- ── le bandeau ───────────────────────────────────────────────────
  --
  --  L'IMAGE DU PERSONNAGE : l'autre avatar s'il est collé, sinon celui
  --  du profil (0167). L'image de la description n'entre plus : la 0167
  --  l'a recopiée dans `portrait`, le seul endroit où on la choisit.
  v_image := coalesce(nullif(fiche_image(f.portrait), ''), fiche_image(v_j.avatar));

  --  LE BANDEAU RETOMBE SUR CE QUI EXISTE (0158), mais :
  --
  --  · L'ICÔNE SANS ADRESSE PREND L'AVATAR, en rond (0162) — « pareil
  --    pour l'avatar rond » : choisir l'icône sans rien coller doit
  --    déjà montrer un rond, pas retomber sur le grand portrait.
  --  · DANS L'APERÇU, DEUX GIFS DEMANDÉS SE MONTRENT, même vides : une
  --    case « ton gif ici » à leur place (0162) — « quand je veux
  --    mettre 2 gifs, le visuel reste sur l'avatar ». Le message publié,
  --    lui, retombe toujours sur l'avatar : une case vide n'a rien à
  --    faire dans le sujet de quelqu'un.
  v_icone := coalesce(nullif(fiche_image(f.icone), ''), v_image);
  v_gif_un := fiche_image(f.gif_un);
  v_gif_deux := fiche_image(f.gif_deux);
  v_mode := f.bandeau;
  if v_mode = 'gifs' and (v_gif_un = '' or v_gif_deux = '') and not v_apercu then
    v_mode := 'avatar';
  end if;
  if v_mode = 'gif' and v_gif_un = '' and not v_apercu then
    v_mode := 'avatar';
  end if;
  if v_mode = 'icone' and v_icone = '' then
    v_mode := 'avatar';
  end if;
  if v_mode = 'avatar' and v_image = '' then
    v_mode := case when v_icone <> '' then 'icone' else 'teinte' end;
  end if;

  --  EN HAUT, LE NOM ET LA CITATION, C'EST TOUT (0167) — « Tout en haut,
  --  tu as le nom du perso et la citation, c'est tout. » Les traits et le
  --  palier quittent le bandeau ; le palier reste dans les chiffres.

  --  LE TITRE SE RÉÉCRIT (0168) — « le nom doit pouvoir être
  --  modifiable · nomme plutôt ça "titre" ». Vide, c'est le pseudo.
  v_qui := '<div class="wm-fdl__qui"><div class="wm-fdl__nom">' ||
           html_echappe(coalesce(nullif(btrim(f.titre), ''), v_j.pseudo)) || '</div>' ||
           case when f.citation_affiche and btrim(f.citation) <> ''
                then '<div class="wm-fdl__citation">« ' || html_echappe(btrim(f.citation)) ||
                     ' »</div>' else '' end ||
           '</div>';

  --  LE FOND (0163) — « pour chaque type de proposer de changer le
  --  fond et de le rendre flou ou non » : une image (celle collée,
  --  sinon celle du bandeau) ou la teinte unie ; floue ou nette.
  v_fond := case when f.fond = 'teinte' then ''
                 else coalesce(nullif(fiche_image(f.fond_image), ''),
                               case v_mode when 'avatar' then v_image
                                           when 'icone'  then v_icone
                                           when 'gifs'   then v_gif_un
                                           when 'gif'    then v_gif_un
                                           else '' end, '') end;
  if v_mode = 'gif' then
    v_cote := ' wm-fdl__bandeau--' || f.gif_cote;
  end if;

  v_bandeau := case when v_fond <> ''
                    then '<img class="wm-fdl__flou' ||
                         case when f.fond_flou then '' else ' wm-fdl__flou--net' end ||
                         '" src="' || v_fond || '" alt="">'
                    else '' end ||
    case v_mode
    when 'avatar' then
      '<img class="wm-fdl__portrait" src="' || v_image || '" alt="">' || v_qui
    when 'gifs' then
      case when v_gif_un <> ''
           then '<img class="wm-fdl__gif" src="' || v_gif_un || '" alt="">'
           else '<span class="wm-fdl__gif wm-fdl__gif--vide">ton premier gif</span>' end ||
      v_qui ||
      case when v_gif_deux <> ''
           then '<img class="wm-fdl__gif" src="' || v_gif_deux || '" alt="">'
           else '<span class="wm-fdl__gif wm-fdl__gif--vide">ton second gif</span>' end
    --  UN SEUL GIF (0163), à gauche ou à droite : le texte se range du
    --  même côté que lui — `--droite` retourne la rangée en CSS.
    when 'gif' then
      case when v_gif_un <> ''
           then '<img class="wm-fdl__gif" src="' || v_gif_un || '" alt="">'
           else '<span class="wm-fdl__gif wm-fdl__gif--vide">ton gif</span>' end ||
      v_qui
    when 'icone' then
      '<img class="wm-fdl__icone" src="' || v_icone || '" alt="">' || v_qui
    else v_qui
  end;
  v_tete := '<div class="wm-fdl__bandeau wm-fdl__bandeau--' || v_mode || v_cote ||
            case when v_fond <> '' then ' wm-fdl__bandeau--sur-image' else '' end || '">' ||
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
         --  UNE FICHE JAMAIS RANGÉE GARDE SON INTERRUPTEUR D'AVANT :
         --  l'histoire n'y paraissait que si la description était
         --  affichée (0167).
         and (g.genre <> 'histoire' or exists (
               select 1 from fiche_description d
                where d.joueur_id = p_joueur and d.affiche))
    --  L'ORDRE EST CELUI DE LA FICHE, plus celui du joueur (0167) :
    --  « Plus d'ordre des blocs » — 25 décembre. Les blocs de texte
    --  d'avant restent, après l'histoire.
    ) t order by case t.genre when 'identite' then 0 when 'histoire' then 1
                              when 'chronologie' then 2 when 'journal' then 3
                              when 'texte' then 4 when 'liens' then 5 else 6 end,
                 t.ordre, t.genre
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
      --  LE FACECLAIM, avec les champs (0168) — « il faudrait aussi
      --  afficher le faceclaim et les trigger warnings ».
      if f.faceclaim_affiche and btrim(f.faceclaim) <> '' then
        v_bout := coalesce(v_bout, '') ||
          '<div class="wm-fdl__champ wm-fdl__champ--fc">' || fiche_ic('personne') ||
          '<span class="wm-fdl__champ-nom">Faceclaim</span>' ||
          '<span class="wm-fdl__champ-val">' || html_echappe(btrim(f.faceclaim)) ||
          '</span></div>';
      end if;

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
      if v_j.carte_sujet_id is not null and f.porte_carte then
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
      if v_presente.sujet_id is not null and f.porte_presentation then
        v_sous := v_sous || '<a class="wm-fdl__porte wm-fdl__porte--presentation" href="/t' ||
                  v_presente.sujet_id || '-">' || fiche_ic('page') ||
                  '<span class="wm-fdl__porte-mots"><span class="wm-fdl__porte-nom">Présentation</span>' ||
                  '<span class="wm-fdl__porte-dit">' ||
                  case when v_presente.validee then 'validée' else 'en cours de validation' end ||
                  '</span></span>' || fiche_ic('fleche') || '</a>';
      end if;

      --  LES TRIGGER WARNINGS EN TÊTE, dans leur encadré : un
      --  avertissement qui ressemble à un champ n'avertit personne.
      if f.tw_affiche and btrim(f.tw) <> '' then
        v_dedans := '<div class="wm-fdl__tw" role="note">' || fiche_ic('point') ||
                    '<span class="wm-fdl__tw-mot">Trigger warnings</span>' ||
                    '<span class="wm-fdl__tw-dit">' || html_lignes(btrim(f.tw)) ||
                    '</span></div>';
      end if;
      if v_bout is not null or v_sous <> '' then
        v_dedans := v_dedans || '<div class="wm-fdl__identite">' ||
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
          from fiche_description where joueur_id = p_joueur;
      end if;
      --  UNE IMAGE POUR L'HISTOIRE (0168), comme dans la présentation.
      if fiche_image(f.histoire_image) <> '' then
        v_dedans := '<img class="wm-fdl__histoire-image" src="' ||
                    fiche_image(f.histoire_image) || '" alt="">';
      end if;
      if v_bout is not null then
        v_dedans := v_dedans || '<div class="wm-fdl__texte">' || html_lignes(v_bout) || '</div>';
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
               --  LA DATE N'EST PLUS DEMANDÉE (0168) : « on a souvent pas
               --  la date exacte ». Un moment du joueur dit son époque,
               --  en mots, s'il en dit une ; un moment du jeu garde sa
               --  date.
               case when m.auto
                    then '<span class="wm-fdl__quand">' ||
                         html_echappe(to_char(m.quand, 'DD/MM/YYYY')) || '</span>'
                    when btrim(m.epoque) <> ''
                    then '<span class="wm-fdl__quand">' || html_echappe(btrim(m.epoque)) ||
                         '</span>'
                    else '' end ||
               case when fiche_image(m.image) <> ''
                    then '<img class="wm-fdl__moment-image" src="' || fiche_image(m.image) ||
                         '" alt="">'
                    else '' end ||
               '<span class="wm-fdl__date-titre">' || html_echappe(m.titre) || '</span>' ||
               case when m.texte <> ''
                    then '<span class="wm-fdl__date-dit">' || html_lignes(m.texte) || '</span>'
                    else '' end ||
               case when m.puces is not null
                    then '<span class="wm-fdl__lies">' || fiche_ic('lien') ||
                         '<span class="wm-fdl__lies-mot">liés</span>' || m.puces || '</span>'
                    else '' end ||
               '</li>', '' order by m.ordre, m.quand, m.titre)
        into v_bout
        from (
          select fm.quand, fm.titre, fm.texte, fm.auto, fm.epoque, fm.image, fm.ordre,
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
        v_dedans := case when v_premiere and fiche_image(f.chronologie_image) <> ''
                         then '<img class="wm-fdl__histoire-image" src="' ||
                              fiche_image(f.chronologie_image) || '" alt="">'
                         else '' end ||
                    '<ol class="wm-fdl__dates">' || v_bout || '</ol>';
      end if;

    -- ── le journal (0168) : les pages, la plus récente d'abord ─────
    --
    --  « j'aimerai bien proposer un nouveau format, celui de pouvoir
    --  tenir un journal » — 26 décembre.
    elsif v_bloc.genre = 'journal' then
      select string_agg(
               '<li class="wm-fdl__page">' ||
               '<span class="wm-fdl__quand">' ||
               html_echappe(coalesce(nullif(btrim(p.jour), ''),
                                     to_char(p.ecrit_le, 'DD/MM/YYYY'))) || '</span>' ||
               case when btrim(p.titre) <> ''
                    then '<span class="wm-fdl__date-titre">' || html_echappe(btrim(p.titre)) ||
                         '</span>'
                    else '' end ||
               case when fiche_image(p.image) <> ''
                    then '<img class="wm-fdl__moment-image" src="' || fiche_image(p.image) ||
                         '" alt="">'
                    else '' end ||
               case when p.texte <> ''
                    then '<span class="wm-fdl__date-dit">' || html_lignes(p.texte) || '</span>'
                    else '' end ||
               '</li>', '' order by p.ecrit_le desc, p.id)
        into v_bout
        from fiche_journal p
       where p.joueur_id = p_joueur and p.affiche;
      if v_bout is not null then
        v_dedans := '<ol class="wm-fdl__journal">' || v_bout || '</ol>';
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
                 --  L'IMAGE DU LIEN (0168) : celle collée, sinon l'avatar de
                 --  la personne ; en portrait 200×320, carrée, ronde ou
                 --  en gif.
                 case when l.src <> ''
                      then '<span class="wm-fdl__lien-cadre wm-fdl__lien-cadre--' ||
                           l.image_forme || '">' ||
                           '<img src="' || l.src || '" alt="">' ||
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
                   coalesce(nullif(fiche_image(x.image), ''), fiche_image((
                     select a.avatar from joueur a
                      where a.forum_user_id = x.cible_forum_id
                      order by a.id limit 1)), '') as src,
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
      --  UNE DESCRIPTION DES RP, si le joueur en écrit une (0168).
      if btrim(v_bloc.texte) <> '' then
        v_dedans := '<div class="wm-fdl__texte wm-fdl__rp-mot">' ||
                    html_lignes(btrim(v_bloc.texte)) || '</div>';
      end if;
      --  LES COLONNES DU FORUM (0168) — « on doit afficher les mêmes
      --  colonnes que dans le forum ». Avant, solo et abandonné ne
      --  sortaient jamais, même cochés.
      for v_groupe in
        select g.mot, g.etats, g.rang
          from (values
            ('Prévus',     array['prevu'],     1),
            ('En cours',   array['en-cours'],  0),
            ('Solo',       array['solo'],      2),
            ('En pause',   array['en-pause'],  3),
            ('Abandonnés', array['abandonne'], 4),
            ('Clôturés',   array['cloture'],   5)
          ) as g(mot, etats, rang)
         order by case g.rang when 1 then 0 when 0 then 1 else g.rang end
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
      --  LES TITRES NE SE RÉÉCRIVENT PLUS (0167) — « pourquoi on peut
      --  changer le titre ». Les blocs d'avant qui se répètent — un
      --  texte, une seconde chronologie — gardent le leur : sans lui, on
      --  ne les distinguerait plus.
      v_bout := fiche_titre_du_bloc(v_bloc.genre,
                  case when v_bloc.genre = 'texte'
                         or (v_bloc.genre = 'chronologie' and not coalesce(v_premiere, true))
                       then v_bloc.titre else '' end);
      v_dedans := '<div class="wm-fdl__bloc wm-fdl__bloc--' || v_bloc.genre || '">' ||
                  case when v_bout <> ''
                       then '<div class="wm-fdl__titre">' || fiche_ic(case v_bloc.genre
                              when 'chronologie' then 'livre' when 'histoire' then 'livre'
                              when 'journal' then 'plume'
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
