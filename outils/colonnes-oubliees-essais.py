#!/usr/bin/env python3
#  ════════════════════════════════════════════════════════════════
#  LES ESSAIS DE colonnes-oubliees.py
#  ════════════════════════════════════════════════════════════════
#
#  Une règle de garde-fou qui n'est pas elle-même essayée ne garde
#  rien : elle peut se taire pour la mauvaise raison pendant des mois,
#  et on la croira sur parole parce qu'elle est verte.
#
#  Chaque essai monte un petit jeu de migrations dans un dossier
#  temporaire et vérifie ce que le script en dit. On essaie les deux
#  sens : qu'il CRIE quand il faut, et surtout qu'il SE TAISE quand il
#  faut — c'est le deuxième qui l'a fait passer de 40 fautes à 3.

import importlib.util
import io
import sys
import tempfile
from contextlib import redirect_stdout
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "colonnes_oubliees", Path(__file__).with_name("colonnes-oubliees.py"))
co = importlib.util.module_from_spec(spec)
spec.loader.exec_module(co)

FONCTION_BIDON = """
create or replace function remplissage_{n}()
returns void as $$
begin
  perform 1;
end $$ language plpgsql;
"""


def juge(nom, fichiers, attendu, minimum=0):
    """Monte les migrations, lance le script, compare au verdict attendu."""
    with tempfile.TemporaryDirectory() as d:
        for i, (fichier, contenu) in enumerate(fichiers):
            (Path(d) / fichier).write_text(contenu, encoding="utf-8")
        sortie = io.StringIO()
        with redirect_stdout(sortie):
            code = co.main(d, minimum=minimum)
        obtenu = "crie" if code else "se tait"
        if obtenu != attendu:
            print(f"  ✗ {nom}")
            print(f"      attendu : {attendu} · obtenu : {obtenu}")
            for ligne in sortie.getvalue().strip().splitlines():
                print(f"      {ligne}")
            return False
        print(f"  ✓ {nom} ({obtenu})")
        return True


def main():
    print("colonnes-oubliées, essais :")
    ok = []

    #  1. LE CAS DU 22 DÉCEMBRE. Colonne not null à défaut, rattrapée au
    #  niveau de la migration, et une fonction qui insère sans la nommer.
    ok.append(juge("une colonne rattrapée qu'un insert oublie", [
        ("0001_socle.sql", """
create table truc (id int primary key, joueur_id int);
create or replace function pose_un_truc() returns void as $$
begin
  insert into truc (id, joueur_id) values (1, 2);
end $$ language plpgsql;
"""),
        ("0002_la_provenance.sql", """
alter table truc add column if not exists origine text not null default 'autre';
update truc set origine = 'capture' where origine = 'autre' and joueur_id is not null;
"""),
    ], attendu="crie"))

    #  2. LA MÊME, RÉPARÉE DANS LE CORPS. L'insert nomme la colonne.
    ok.append(juge("la même, une fois la colonne nommée dans l'insert", [
        ("0001_socle.sql", """
create table truc (id int primary key, joueur_id int);
"""),
        ("0002_la_provenance.sql", """
alter table truc add column if not exists origine text not null default 'autre';
update truc set origine = 'capture' where origine = 'autre';
create or replace function pose_un_truc() returns void as $$
begin
  insert into truc (id, joueur_id, origine) values (1, 2, 'capture');
end $$ language plpgsql;
"""),
    ], attendu="se tait"))

    #  3. LE DÉFAUT RÉPARÉ, PAS LE DONNÉ. `joueur.boites` passe de 1 à
    #  15 : la migration change le défaut ET rattrape. Les lignes
    #  suivantes reçoivent la bonne valeur sans que personne l'écrive.
    #  C'est ce qui séparait trois faux positifs des vraies fautes.
    ok.append(juge("un défaut corrigé par la migration elle-même", [
        ("0001_socle.sql", """
create table truc (id int primary key, boites int not null default 1);
create or replace function pose_un_truc() returns void as $$
begin
  insert into truc (id) values (1);
end $$ language plpgsql;
"""),
        ("0002_quinze.sql", """
alter table truc add column if not exists boites int not null default 1;
alter table truc alter column boites set default 15;
update truc set boites = 15 where boites = 1;
"""),
    ], attendu="se tait"))

    #  4. LE DÉCLENCHEUR. La solution retenue le 22 décembre : l'origine
    #  s'écrit `before insert`, donc aucune réécriture de fonction ne
    #  peut l'effacer. Sans cette lecture, le script rendrait quatre
    #  fautes pour un problème résolu — et une règle qui crie au loup
    #  sur du code juste finit par être ignorée quand elle a raison.
    ok.append(juge("une colonne posée par déclencheur", [
        ("0001_socle.sql", """
create table truc (id int primary key, capture_dans bigint);
create or replace function pose_un_truc() returns void as $$
begin
  insert into truc (id, capture_dans) values (1, 90000);
end $$ language plpgsql;
"""),
        ("0002_la_provenance.sql", """
alter table truc add column if not exists origine text not null default 'autre';
update truc set origine = 'capture' where origine = 'autre';
create or replace function origine_a_la_creation()
returns trigger as $$
begin
  if new.capture_dans is not null then
    new.origine := 'capture';
  end if;
  return new;
end $$ language plpgsql;
create trigger truc_origine before insert on truc
  for each row execute function origine_a_la_creation();
"""),
    ], attendu="se tait"))

    #  5. LE DÉCLENCHEUR QUI FAIT AUTRE CHOSE. Se contenter de « un
    #  déclencheur existe » suffirait à se taire sur n'importe quoi.
    ok.append(juge("un déclencheur qui ne touche pas la colonne", [
        ("0001_socle.sql", """
create table truc (id int primary key, vu_le timestamptz);
create or replace function pose_un_truc() returns void as $$
begin
  insert into truc (id) values (1);
end $$ language plpgsql;
"""),
        ("0002_la_provenance.sql", """
alter table truc add column if not exists origine text not null default 'autre';
update truc set origine = 'capture' where origine = 'autre';
create or replace function horodate()
returns trigger as $$
begin
  new.vu_le := now();
  return new;
end $$ language plpgsql;
create trigger truc_horodate before insert on truc
  for each row execute function horodate();
"""),
    ], attendu="crie"))

    #  6. LA FONCTION SUPPRIMÉE. `cloturer()`, du socle, a été remplacée
    #  dès la 0004. Demander de réparer du code mort noierait les vraies
    #  fautes dans du bruit qu'on apprend à ignorer.
    ok.append(juge("une fonction supprimée depuis", [
        ("0001_socle.sql", """
create table truc (id int primary key, joueur_id int);
create or replace function pose_un_truc() returns void as $$
begin
  insert into truc (id, joueur_id) values (1, 2);
end $$ language plpgsql;
"""),
        ("0002_la_provenance.sql", """
alter table truc add column if not exists origine text not null default 'autre';
update truc set origine = 'capture' where origine = 'autre';
"""),
        ("0003_on_la_retire.sql", "drop function if exists pose_un_truc();\n"),
    ], attendu="se tait"))

    #  7. UN UPDATE DANS UNE FONCTION N'EST PAS UN RATTRAPAGE. C'est le
    #  jeu qui tourne. Vingt faux positifs venaient de là.
    ok.append(juge("un update à l'intérieur d'une fonction", [
        ("0001_socle.sql", """
create table truc (id int primary key, etoiles smallint not null default 0);
create or replace function pose_un_truc() returns void as $$
begin
  insert into truc (id) values (1);
  update truc set etoiles = 3 where id = 1;
end $$ language plpgsql;
"""),
    ], attendu="se tait"))

    #  8. LE REFUS DE CONCLURE. Sous le minimum de fonctions lues, le
    #  script échoue au lieu de se déclarer content. Un contrôle vide
    #  qui passe au vert est pire que pas de contrôle : c'est ce qui
    #  m'a fait dire à Callista, à tort, que Rosabyss n'était dans
    #  aucune table de zone.
    ok.append(juge("une lecture cassée ne conclut pas", [
        ("0001_socle.sql", "create table truc (id int primary key);\n"),
    ], attendu="crie", minimum=5))

    #  9. ET QU'IL LIT VRAIMENT LES VRAIES MIGRATIONS. Les huit essais
    #  du dessus passeraient tous sur un script qui ne sait lire que des
    #  fichiers jouets.
    sortie = io.StringIO()
    with redirect_stdout(sortie):
        code = co.main()
    texte = sortie.getvalue()
    lu = code == 0 and "fonctions" in texte
    print(f"  {'✓' if lu else '✗'} les migrations du dépôt : "
          f"{texte.strip() or 'rien'}")
    ok.append(lu)

    rates = len([x for x in ok if not x])
    print(f"colonnes-oubliées, essais : {len(ok)} essais, {rates} raté(s).")
    return 1 if rates else 0


if __name__ == "__main__":
    sys.exit(main())
