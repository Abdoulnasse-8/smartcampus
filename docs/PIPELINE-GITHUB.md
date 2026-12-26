# Pipeline GitHub de SmartCampus

## Ce qui se lance automatiquement

- `SmartCampus CI` démarre sur les pushes vers `main`, `fix/ubuntu-pr8` et
  `feature/sprint5-admin-notifications-ci`, ainsi que sur les PR vers `main`
  ou `fix/ubuntu-pr8`. Il lance Jest sur Ubuntu et Windows, conserve les
  rapports de couverture, puis construit le frontend.
- `TP Terraform et Ansible` démarre quand `infra/` change, ou manuellement
  depuis **Actions**. Il vérifie les fichiers du TP, exécute Terraform et
  Ansible dans un runner Ubuntu temporaire, puis archive les preuves.

## Lancer le TP sur son poste

Depuis la racine du dépôt, avec Docker Desktop en mode conteneurs Linux,
Terraform et Python installés :

```bash
python infra/lab.py validation
python -m unittest discover -s infra -p 'test_*.py'
python infra/lab.py tout
```

Le TP crée des conteneurs Nginx de laboratoire. Sur GitHub Actions, le runner
est jetable et les conteneurs sont nettoyés à la fin du job.

## Ce qu’il reste pour un déploiement public

Le TP fourni travaille avec le fournisseur Terraform Docker et configure des
nœuds de démonstration Nginx. Il ne crée pas encore d’hébergement public pour
SmartCampus. Pour publier le vrai frontend, l’API et PostgreSQL, il faut choisir
la cible cloud/serveur, adapter Terraform et Ansible à cette cible, puis placer
les clés et mots de passe dans les secrets d’un environnement GitHub.

Le pipeline de production devra construire et publier des images Docker après
la réussite de CI, puis déployer une version identifiée depuis `main`. Garder
la mise en production derrière l’environnement GitHub `production` permettra
de limiter les branches autorisées et de protéger les secrets.
