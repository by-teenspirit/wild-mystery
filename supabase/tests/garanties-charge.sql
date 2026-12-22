-- ════════════════════════════════════════════════════════════════════
--  La charge : ce qui grossit quand les carnets se remplissent
--
--  ── CE QUE CETTE SUITE N'EST PAS ────────────────────────────────────
--
--  Un essai de charge au sens habituel — mille visiteurs à la seconde —
--  n'a aucun sens pour ce forum : il a cinq joueurs. Mesurer un débit
--  qu'il n'atteindra jamais ne dirait rien, et un contrôle qui ne dit
--  rien finit par être ignoré avec les autres.
--
--  ── CE QUI GROSSIT VRAIMENT, EN REVANCHE ────────────────────────────
--
--  Les DONNÉES. Un joueur ouvre quinze boîtes de trente cases : quatre
--  cent cinquante Pokémon, et chacun porte son espèce, son surnom, ses
--  quatre capacités. Ce n'est pas le trafic qui monte, c'est le carnet
--  d'une seule personne — et une requête en N² ne se voit pas à dix
--  Pokémon.
--
--  ── DEUX PROPRIÉTÉS, PAS UN CHRONOMÈTRE ─────────────────────────────
--
--  1. Le temps croît AU PLUS linéairement. On ne compare pas à un
--     nombre de millisecondes — un coureur de CI partagé n'en donne
--     jamais deux fois le même — mais le temps à 450 au temps à 50, sur
--     la même machine, dans la même seconde. Mesuré le 16 décembre :
--     1,22 ms et 9,45 ms, soit 7,7× pour 9× de données. La marge est
--     large exprès : elle n'attrape qu'un changement d'ORDRE DE
--     GRANDEUR, ce qui est précisément ce qu'on veut voir.
--
--  2. La réponse reste proportionnée. 289 octets par Pokémon, et c'est
--     stable à l'octet près entre 50 et 450. Un carnet plein fait donc
--     130 Ko — c'est ce qu'un joueur télécharge en ouvrant son sac sur
--     son téléphone, et le jour où ce chiffre double, il faut le savoir.
--     22 décembre : 358 octets, avec `enAttente`, `ctPossibles` et
--     `origine` en plus. Limite portée de 350 à 400.
--
--  PLAGE 9500-9519. La voisine : 9460-9479 pour RLS.
-- ════════════════════════════════════════════════════════════════════

begin;

select plan(4);

insert into espece (id, nom_fr, types, stade, pv_base)
values (9500, 'Charge', array['normal'], 1, 40)
  on conflict (id) do nothing;

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le, boites)
values ('dddd9500-0000-0000-0000-000000000001', 9501, 'Lourde', 'hardi',
        'dddd9500-0000-0000-0000-0000000000f1', 'lourde@exemple.fr', now(), 15)
  on conflict (id) do nothing;

create temporary table mesure (combien int primary key, ms numeric, octets int);

do $$
declare
  v_cle text;
  v_t timestamptz;
  n int;
begin
  foreach n in array array[50, 450] loop
    delete from pokemon where joueur_id = 'dddd9500-0000-0000-0000-000000000001';
    insert into pokemon (joueur_id, espece_id, emplacement, boite_no, position)
    select 'dddd9500-0000-0000-0000-000000000001', 9500, 'boite', 1 + (i / 30), 1 + (i % 30)
      from generate_series(0, n - 1) i;
    analyze pokemon;

    --  LA CLÉ EST TIRÉE ICI, pour un joueur créé ici : elle n'appartient
    --  à personne et meurt au `rollback`.
    v_cle := carnet_nouvelle_cle(jsonb_build_object('forumUserId', 9501)) ->> 'cle';

    --  UN TOUR À BLANC D'ABORD. Le premier appel paie la compilation du
    --  plan PL/pgSQL, et ce coût-là est le même à 50 qu'à 450 : le
    --  compter fausserait le rapport dans le sens rassurant.
    perform carnet(jsonb_build_object('forumUserId', 9501, 'cle', v_cle));

    v_t := clock_timestamp();
    insert into mesure
    values (n,
            null,
            length(carnet(jsonb_build_object('forumUserId', 9501, 'cle', v_cle))::text));
    update mesure set ms = extract(epoch from clock_timestamp() - v_t) * 1000
     where combien = n;
  end loop;
end $$;

-- ────────────────────────────────────────────────────────────────────
--  1 · LE TEMPS NE CHANGE PAS D'ORDRE DE GRANDEUR
-- ────────────────────────────────────────────────────────────────────

select cmp_ok(
  (select round(m450.ms / greatest(m50.ms, 0.01), 1)
     from mesure m450, mesure m50
    where m450.combien = 450 and m50.combien = 50),
  '<', 25::numeric,
  'NEUF FOIS PLUS DE POKÉMON NE COÛTE PAS VINGT-CINQ FOIS PLUS DE TEMPS'
);

-- ────────────────────────────────────────────────────────────────────
--  2 · LA RÉPONSE RESTE PROPORTIONNÉE
-- ────────────────────────────────────────────────────────────────────

select cmp_ok(
  (select octets / 450 from mesure where combien = 450),
  '<', 400,
  'UN POKÉMON PÈSE MOINS DE 400 OCTETS DANS LE CARNET'
);

select cmp_ok(
  (select octets from mesure where combien = 450),
  '<', 200000,
  'UN CARNET PLEIN RESTE SOUS 200 Ko — c''est ce qu''un joueur télécharge sur son téléphone'
);

--  ET LA MESURE A VRAIMENT EU LIEU.
--
--  J'avais écrit ici que `cmp_ok` passait un NULL au vert. C'EST FAUX,
--  vérifié : une boucle vidée fait tomber les quatre contrôles, celui-ci
--  compris. Il reste quand même, pour une raison meilleure que celle que
--  je croyais — il DIT ce qui s'est passé. « Les deux mesures ont eu
--  lieu » en rouge envoie droit vers la boucle ; trois seuils en rouge
--  envoient chercher une lenteur qui n'existe pas.
select is(
  (select count(*)::int from mesure where ms is not null and octets > 0),
  2,
  'LES DEUX MESURES ONT EU LIEU — sans quoi tout ce qui précède compare du vide'
);

select * from finish();

rollback;
