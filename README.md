# SmartCampus

Plateforme universitaire de réservation de salles — MVP.

- `backend/` : API REST **Node.js / Express / SQLite ou PostgreSQL** (JWT)
- `frontend/` : application **Next.js (App Router) + Tailwind CSS**

## Architecture

```
smartcampus/
├── backend/
│   ├── Dockerfile              # Image de l'API (multi-stage, non-root)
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
├── k8s/                        # Deployment, Service, ConfigMap, Secret
├── infra/
│   ├── terraform/              # TP6 : module web Nginx appelé deux fois
│   └── tp-ansible/             # TP7 : serveurs créés par Terraform, configurés par Ansible
├── .dockerignore
├── compose.yaml                # Frontend + API + PostgreSQL
└── Jenkinsfile                 # Pipeline CI/CD
```

## API REST

| Méthode | Route             | Auth | Description                          |
| ------- | ----------------- | ---- | ------------------------------------ |
| GET     | `/api/health`     | Non  | État du service                      |
| POST    | `/api/auth/login` | Non  | Connexion, renvoie un JWT            |
| GET     | `/api/rooms`      | Oui  | Liste des salles                     |
| GET     | `/api/bookings`   | Oui  | Réservations de l'utilisateur        |
| POST    | `/api/bookings`   | Oui  | Réserve une salle (détection conflit)|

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
docker build -f backend/Dockerfile -t smartcampus:1.0 .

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

## Terraform (TP6)

```bash
cd infra/terraform
terraform init
terraform fmt -check -recursive
terraform validate
terraform plan -out=tfplan
terraform apply tfplan
terraform output
terraform state list
```

Deux conteneurs Nginx, `smartcampus-dev-front` (http://localhost:8081) et
`smartcampus-dev-demo` (http://localhost:8082), créés par le même module `modules/web`.
Le socket Docker se change avec `-var="docker_host=..."`
(par exemple `npipe:////.//pipe//docker_engine` sous Windows).

Nettoyage : `terraform destroy`.

## Ansible (TP7)

Terraform crée deux serveurs Ubuntu vierges (`web1`, `web2`) joignables en SSH ;
Ansible y installe Nginx, déploie la page d'accueil et le fichier de secrets.

| Serveur | SSH  | HTTP                  |
| ------- | ---- | --------------------- |
| web1    | 2221 | http://localhost:8081 |
| web2    | 2222 | http://localhost:8082 |

```bash
ssh-keygen -t ed25519 -f ~/.ssh/smartcampus_tp -N ""
cp ~/.ssh/smartcampus_tp.pub infra/tp-ansible/terraform/noeud/cle.pub

cd infra/tp-ansible/terraform
terraform init
terraform apply
terraform output -raw inventaire > ../ansible/inventaire/hosts.ini

cd ../ansible
echo "mot-de-passe-vault" > .vault_pass && chmod 600 .vault_pass
ansible all -m ping
ansible-playbook site.yml
```

Le mot de passe de la base est chiffré dans `group_vars/web/vault.yml`
(`ansible-vault view group_vars/web/vault.yml`). `.vault_pass` et `hosts.ini` ne sont
pas versionnés. Les ports 8081/8082 sont les mêmes que ceux du TP6 : détruire l'un
avant de lancer l'autre.

Le pipeline `infra/tp-ansible/Jenkinsfile` enchaîne les deux étapes ; il attend les
identifiants Jenkins `smartcampus-ssh` (clé SSH, compte `deploy`) et `vault-pass`
(fichier secret).

## Déclenchement automatique

Le job Jenkins `smartcampus-pipeline` est configuré avec un trigger **Poll SCM**
(`* * * * *`) : Jenkins interroge le dépôt toutes les minutes et lance le
pipeline dès qu'un nouveau commit apparaît sur `main`.

Polling vérifié toutes les minutes (`* * * * *`).
Testing GitHub Webhook with Jenkins
Testing GitHub Webhook with Jenkins AFTER FIXING NGROK SHUTDOWN

# REACT VS NEXT 
# CLIENT SERVER RENDERING VS SERVER SIDE RENDERING 
# CSR :
      USER BROWSER
             |
             | HTTP Request
             v
       WEB SERVER
             |
             | Sends HTML + JS
             v
        USER BROWSER
             |
             | Executes JavaScript
             v
       React generates UI
             |
             v
       DISPLAY DASHBOARD
# SSR : Next js generate the html instead of the browser 
      USER BROWSER
                |
                | GET /dashboard
                v
          NEXT.JS SERVER
                |
                | Executes React components
                |
                | Generates HTML
                v
          HTML RESPONSE
                |
                v
          USER BROWSER
                |
                | Hydration (JavaScript)
                v
          INTERACTIVE PAGE
# difference between scripts npm run dev , npm run build , npm run start 
# npm run dev : run the app for developement mode using intalled dependencies using npm install 
# npm run build : build application in .next for production 
# npm run start : start the production server 

# Kubernetes Understanding
# apiVersion: API_GROUP / API_VERSION
