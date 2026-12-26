# SmartCampus

## Démarrage local sous Ubuntu et Windows

Utilisez Node.js 22 dans les deux terminaux. Sous Ubuntu avec nvm,
exécutez `nvm install` puis `nvm use` à la racine du dépôt.
Vérifiez avec `node -v` et `npm -v`. Chaque système doit installer ses
propres modules, car SQLite utilise un composant natif.

Dans le premier terminal, depuis la racine du dépôt, lancez l’API avec SQLite.

```sh
cd backend
npm ci
npm test -- --runInBand
npm run dev
```

Dans le deuxième terminal, depuis la racine, lancez le site.

```sh
cd frontend
npm ci
npm run dev
```

Vérifiez http://localhost:8080/api/health puis ouvrez http://localhost:3000.
Si npm doit compiler SQLite sous Ubuntu et signale un compilateur ou Python
manquant, installez les outils avec `sudo apt install build-essential python3`
puis relancez `npm ci` dans le dossier backend.

Plateforme universitaire de réservation de salles — MVP.

- `backend/` : API REST **Node.js / Express / SQLite ou PostgreSQL** (JWT)
- `frontend/` : application **Next.js (App Router) + Tailwind CSS**

## Architecture

```
smartcampus/
├── backend/
│   ├── src/
│   │   ├── app.js              # Application Express (routes + health)
│   │   ├── server.js           # Point d'entrée (init DB + listen)
│   │   ├── config.js           # Config via variables d'environnement
│   │   ├── db.js               # Double driver SQLite / PostgreSQL + schéma + seed
│   │   ├── middleware/auth.js  # Vérification du JWT (Bearer)
│   │   ├── routes/             # auth.js, rooms.js, bookings.js
│   │   └── services/           # authService.js (login + JWT)
│   ├── tests/auth.test.js      # Tests Jest (login) + simulation d'échec CI
│   └── .env.example
├── frontend/
│   ├── app/                    # /login, /dashboard, /rooms (App Router)
│   ├── components/             # Navbar, RoomCard, BookingForm
│   ├── lib/                    # api.ts (Axios + JWT), types.ts
│   ├── middleware.ts           # Protection des routes (cookie token)
│   └── next.config.mjs         # Rewrites /api -> backend
├── Dockerfile                  # Image de l'API (multi-stage, non-root)
├── .dockerignore
├── compose.yaml                # API + PostgreSQL + volumes + healthchecks
└── Jenkinsfile                 # Pipeline CI/CD
```

## API REST

| Méthode | Route                         | Auth  | Description                                                  |
| ------- | ----------------------------- | ----- | ------------------------------------------------------------ |
| GET     | `/api/health`                 | Non   | État du service                                              |
| POST    | `/api/auth/login`             | Non   | Connexion, renvoie un JWT                                    |
| POST    | `/api/auth/register`          | Non   | Inscription (rôle `student`)                                 |
| GET/PUT | `/api/users/me`               | Oui   | Consulter / modifier son profil                              |
| GET     | `/api/rooms`                  | Oui   | Salles actives (`?all=1` : admin, inclut les désactivées)    |
| GET     | `/api/rooms/available`        | Oui   | Salles libres (`date`, `heure_debut`, `heure_fin`, `capacity`, `building`) |
| GET     | `/api/rooms/:id`              | Oui   | Fiche : équipements + planning du jour (`?date=`)            |
| POST/PUT/DELETE | `/api/rooms[/:id]`    | Admin | Gestion des salles (`requires_approval` = salle sensible)    |
| GET/POST/DELETE | `/api/equipments[/:id]` | Oui / Admin | Équipements                                       |
| GET     | `/api/bookings`               | Oui   | Historique paginé : `page`, `limit`, `status`, `from`, `to` (total dans `X-Total-Count`) ; `all=1` admin |
| POST    | `/api/bookings`               | Oui   | Réserver (conflit 409, règles métier 422, `purpose`)         |
| PUT     | `/api/bookings/:id`           | Oui   | Modifier date / horaire / motif (re-vérifie les conflits)    |
| DELETE  | `/api/bookings/:id`           | Oui   | Annuler (statut `cancelled`, créneau libéré)                 |
| PATCH   | `/api/bookings/:id/status`    | Admin | Valider (`approved`) ou refuser (`rejected`)                 |
| GET     | `/api/bookings/calendar`      | Oui   | Planning d'une période (`from`, `to`, `room_id`)             |

Règles métier (modifiables par variables d'environnement) : ouverture `BOOKING_OPEN=08:00` –
`BOOKING_CLOSE=20:00`, durée max `BOOKING_MAX_HOURS=4`, quota `BOOKING_MAX_ACTIVE=5`
réservations actives par étudiant. Statuts : `pending`, `approved`, `rejected`, `cancelled`.

## Démarrage

### Backend

```bash
cd backend
cp .env.example .env
npm install
npm start        # http://localhost:8080
npm test         # suite Jest
```

### Frontend

```bash
cd frontend
npm install
npm run dev      # http://localhost:3000
```

Le frontend proxie `/api/*` vers `http://localhost:8080` (modifiable via `API_URL`).

### Comptes de démo (seed)

| Email                      | Mot de passe  | Rôle    |
| -------------------------- | ------------- | ------- |
| `admin@smartcampus.com`    | `password123` | admin   |
| `etudiant@smartcampus.com` | `password123` | student |

## Tests & CI

```bash
cd backend && npm test
```

- Tests unitaires et d'intégration du login dans `backend/tests/auth.test.js`.
- **Simulation d'échec CI** : la ligne marquée `[CI-FAIL]` permet de faire échouer
  volontairement le pipeline (ex. `expect(res.status).toBe(500)`).
- Le `Jenkinsfile` enchaîne : installation, tests backend, build frontend, puis
  archivage des artefacts.

## Docker

L'image est construite à partir de l'artefact CI `smartcampus-build.tar.gz` (produit
par Jenkins) et peut tourner seule (SQLite) ou avec PostgreSQL via Compose.

```bash
# 1) Artefact (même commande que le Jenkinsfile)
tar --exclude=node_modules -czf smartcampus-build.tar.gz backend frontend

# 2) Image
docker build -t smartcampus:1.0 .

# 3a) Conteneur seul — SQLite persistée dans un volume
docker run -d --name smartcampus -p 8080:8080 -v smartcampus-data:/data smartcampus:1.0

# 3b) Ou pile complète — API + PostgreSQL
docker compose up -d
docker compose ps
docker compose logs -f api
```

Le driver de base est choisi par variables d'environnement : `DB_DRIVER=sqlite`
(défaut) ou `DB_DRIVER=postgres` + `DATABASE_URL` (voir `backend/.env.example`).
Dans Compose, l'API joint PostgreSQL par le **nom du service** (`postgres`).

## Kubernetes

Manifests dans `k8s/` : API (2 réplicas), frontend, PostgreSQL (volume persistant),
ConfigMap et Secrets. Les images doivent exister localement
(`smartcampus:1.0`, `smartcampus-front:v1`, voir section Docker).

```bash
# Docker Desktop : Settings > Kubernetes > Enable Kubernetes
kubectl apply -f k8s/
kubectl get pods -w                       # tous « Running » / « 1/1 »
kubectl port-forward svc/smartcampus 8080:80   # API  -> http://localhost:8080
# Frontend (NodePort)                      -> http://localhost:30300
kubectl delete -f k8s/                    # nettoyage
```

Les secrets de `k8s/app-secret.yaml` sont des valeurs de **développement** : les
remplacer (voir le commentaire du fichier) pour tout autre usage.

## Jenkins : webhook GitHub

Le `Jenkinsfile` déclare `githubPush()`. Dans Jenkins : plugin *GitHub*, job
`smartcampus-pipeline` > Build Triggers > *GitHub hook trigger for GITScm polling*
(décocher Poll SCM). Dans GitHub : Settings > Webhooks > Payload URL
`https://<url-jenkins>/github-webhook/`, type `application/json`, événement *push*.
L'étape `Docker` du pipeline est ignorée si l'agent n'a pas Docker.

**Jenkins en local (WSL) :** exposer le port 8090 avec un tunnel sans compte :

```bash
winget install --id Cloudflare.cloudflared -e
cloudflared tunnel --url http://localhost:8090   # affiche https://xxxx.trycloudflare.com
```

Payload URL du webhook : `https://xxxx.trycloudflare.com/github-webhook/`. L'adresse change à
chaque démarrage du tunnel : mettre à jour le webhook (Settings > Webhooks) quand elle change.
Vérification : *Recent Deliveries* doit afficher `200`, et un push sur `main` lance un build en
quelques secondes (Poll SCM désactivé).

## Déclenchement automatique

Le job Jenkins `smartcampus-pipeline` est configuré avec un trigger **Poll SCM**
(`* * * * *`) : Jenkins interroge le dépôt toutes les minutes et lance le
pipeline dès qu'un nouveau commit apparaît sur `main`.

Polling vérifié toutes les minutes (`* * * * *`).

## Sprint 5/6 : sécurité, récupération et démonstration

- `POST /api/auth/forgot-password` et `/api/auth/reset-password` : jeton aléatoire
  à usage unique, stocké haché, valable une heure. L’envoi réel requiert `RESEND_API_KEY`,
  `MAIL_FROM` et `FRONTEND_URL` dans l’environnement du backend.
- `GET /api/notifications` : historique privé des notifications de réservation.
- `POST /api/bookings/recurring` : réservations hebdomadaires pour le personnel,
  2 à 12 occurrences et annulation complète de la série en cas de conflit.
- `POST /api/bookings/:id/check-in-code` / `POST /api/bookings/check-in` : QR
  temporaire à usage unique; staff/admin valide l’arrivée. Les no-shows sont
  annulés et le créneau libéré après 15 minutes.
- En-têtes de sécurité, CORS configurable et limites de requêtes sont appliqués côté API.
- Le Jenkinsfile publie le rapport Jest, audite les dépendances de production et
  peut lancer Compose sur `main` lorsque `COMPOSE_DEPLOY=true` et que Docker Compose
  est disponible sur l’agent.

Documents pour la présentation : [guide oral et démonstration](PRESENTATION.md),
[référence API](docs/OPENAPI.md) et [contrat OpenAPI](docs/openapi.yaml).
