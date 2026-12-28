# Pipeline GitHub et deploiement Azure

## Ce que fait le pipeline

- `SmartCampus CI` execute les tests backend sur Ubuntu et Windows, construit le frontend, puis construit les deux images Docker.
- Sur une poussee dans `main` ou `feature/sprint5-admin-notifications-ci`, le pipeline publie les images API et frontend dans GHCR, etiquetees par SHA et `latest`, apres les tests et les builds.
- Une PR execute les tests et les builds, sans publier les images.
- `TP Terraform et Ansible` valide les fichiers Terraform Azure sans creer de ressources, puis execute les TPs Docker du professeur dans un runner Ubuntu jetable.

## Deploiement Azure etudiant

Le module `infra/azure/terraform` prepare un groupe de ressources, un reseau, une IP publique, un NSG et une VM Ubuntu. Le role Ansible installe Docker, lance PostgreSQL et SmartCampus avec Compose, puis configure Nginx.

Avant toute creation, verifier la region, le quota, le credit restant et l'estimation. Les VM, disques et adresses IP peuvent etre factures. Apres la demonstration, lancer `terraform destroy`; arreter la VM seule ne supprime pas tous les elements facturables.

Les images GHCR doivent etre publiques pour que la VM les telecharge sans authentification. Apres leur premiere publication, regler la visibilite des deux packages dans les parametres Packages de GitHub. Pour un domaine, configurer ensuite DNS et HTTPS.

## Secrets et fichiers locaux

Ne jamais committer `terraform.tfvars`, l'inventaire Ansible, `vault.yml`, la cle SSH privee ou les mots de passe. Le `.gitignore` les exclut. Le guide complet etape par etape est dans `infra/azure/README.md`.

## TP local du professeur

Depuis la racine du depot, avec Docker Desktop en mode Linux, Terraform et Python :

```bash
python infra/lab.py validation
python -m unittest discover -s infra -p 'test_*.py'
python infra/lab.py tout
```

