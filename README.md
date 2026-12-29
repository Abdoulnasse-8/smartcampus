# SmartCampus

**Réservation de salles universitaires · Projet DevOps**

Université Sultan Moulay Slimane — École Nationale des Sciences Appliquées de Khouribga

[**Rapport final (PDF, 47 pages)**](docs/Rapport-SmartCampus.pdf) · [Application sur Azure](https://smartcampus.abdoul-nasser.me/) · [Contrat OpenAPI](docs/openapi.yaml) · [Déploiement AKS](https://github.com/MohammedBentimzal/smart-campus-project-)

SmartCampus aide les étudiants et les enseignants à trouver une salle disponible, à la réserver et à confirmer leur arrivée. L’administration traite les demandes soumises à validation et suit l’occupation des locaux.

## Parcours de démonstration

| Étape | Action | Résultat attendu |
| --- | --- | --- |
| 1 · Étudiant | Consulter le prochain créneau proposé, puis filtrer les salles par date et capacité. | Les salles disponibles apparaissent avec leurs équipements. |
| 2 · Réservation | Choisir une salle soumise à validation et envoyer la demande. | La réservation apparaît dans l’historique avec le statut « En attente ». |
| 3 · Administration | Ouvrir les demandes en attente et valider la réservation. | Le titulaire retrouve la décision dans ses notifications. |
| 4 · Présence | Présenter le QR code au personnel ou à un administrateur. | La confirmation enregistre l’arrivée. Le même code ne peut plus servir. |

Le personnel peut réserver chaque semaine sur 2 à 12 occurrences. Un conflit empêche la création de toute la série. Pour les demandes en attente, la priorité du personnel détermine l’ordre d’examen. La décision reste à l’administrateur.

## Deux déploiements sur Azure

Le rapport retrace le travail en six sprints dans Jira et compare deux façons de livrer le même produit.

| | A · Kubernetes et GitOps | B · Machine virtuelle et Compose |
| --- | --- | --- |
| Infrastructure | Terraform et Azure Kubernetes Service en Belgique centrale | Terraform et VM Ubuntu en Espagne centrale |
| Intégration | Jenkins exécute les tests et construit les images Docker. | GitHub Actions teste l’application et construit les images Docker. |
| Registre | Azure Container Registry (ACR) | GitHub Container Registry (GHCR) |
| Livraison | Jenkins met à jour les versions dans Git. Argo CD synchronise le cluster à partir des manifestes Kustomize. | L’équipe choisit un tag de commit et lance Ansible. Docker Compose met à jour les services derrière Nginx. |
| Vérification | État de synchronisation dans Argo CD et test du catalogue | État des conteneurs et réponse HTTPS de `/api/health` |
| Sources | [Dépôt de l’approche AKS](https://github.com/MohammedBentimzal/smart-campus-project-) | [Workflow](.github/workflows/compatibility.yml) · [Terraform et Ansible](infra/azure/) · [Compose de production](compose.production.yaml) |

## Lancer le projet en local

### Avec Docker Compose et PostgreSQL

Depuis la racine du dépôt, avec Docker et Compose installés, exécutez les commandes suivantes.

```sh
docker compose up -d --build
docker compose ps
```

Ouvrez [SmartCampus](http://localhost:3000) et vérifiez [la santé de l’API](http://localhost:8080/api/health). Pour arrêter les services en conservant les volumes, utilisez `docker compose down`.

### Avec Node.js 22 et SQLite

Utilisez deux terminaux ouverts à la racine du dépôt. Sous WSL, vérifiez que `node -p "process.platform"` renvoie `linux`. Installez les dépendances dans l’environnement qui les exécutera, car SQLite utilise un module natif.

**Terminal 1 · API Express**

```sh
cd backend
npm ci
npm run dev
```

**Terminal 2 · Interface Next.js**

```sh
cd frontend
npm ci
npm run dev
```

Si la compilation de SQLite sous Ubuntu réclame Python ou un compilateur, installez `build-essential` et `python3`, puis relancez `npm ci` dans `backend/`.

## Vérifier une modification

Après installation des dépendances, lancez les contrôles depuis la racine.

```sh
npm --prefix backend run test:ci
npm --prefix frontend run build
```

Jest produit le rapport de couverture dans `backend/coverage/`. Le build Next.js vérifie la compilation de l’interface.

## Repères dans le dépôt

- [Interface](frontend/app/) et [composants](frontend/components/) — tableaux de bord, calendrier, salles et administration.
- [Routes de l’API](backend/src/routes/) et [tests](backend/tests/) — comptes, réservations, autorisations et notifications.
- [Documentation API](docs/OPENAPI.md) et [configuration locale](backend/.env.example).
- [Infrastructure Azure](infra/azure/README.md) et [configuration de la VM](infra/azure/ansible/).

Les paramètres de développement sont réservés aux essais locaux. Les secrets de production sont gérés avec Ansible Vault. Conservez les clés privées, les fichiers d’environnement et les états Terraform hors du dépôt.

## Équipe

Mohammed Bentimzal · Abdul Nasser Hamma Tinni · Aymen El Abdi

Encadrement — Bouchera Karroum
