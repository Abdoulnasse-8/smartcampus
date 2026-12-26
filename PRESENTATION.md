# SmartCampus — guide de démonstration

## Pitch (30 secondes)

SmartCampus est une application web de réservation de salles universitaires. Les
étudiants consultent les disponibilités et suivent leurs demandes. Le personnel peut
planifier des créneaux hebdomadaires. Les administrateurs gèrent les salles et les
comptes, valident les réservations sensibles et consultent les statistiques.

## Démarrer sur Windows

Prérequis : Node.js 22. Ouvrir deux fenêtres PowerShell depuis le dossier `mine`.

Terminal API :

```powershell
cd backend
Copy-Item .env.example .env   # première fois seulement
npm ci
npm start
```

Terminal interface :

```powershell
cd frontend
npm ci
npm run dev
```

Ouvrir http://localhost:3000. Vérifier http://localhost:8080/api/health.
Compte de démonstration : `admin@smartcampus.com` / `password123`.
Compte étudiant : `etudiant@smartcampus.com` / `password123`.

## Parcours conseillé (5 minutes)

1. **Étudiant** : montrer les salles, filtrer par date/capacité, ouvrir une fiche et
   créer une réservation. Montrer l’historique, les statuts et le calendrier.
2. **Admin** : ouvrir les demandes, approuver/refuser, puis afficher les comptes,
   statistiques d’occupation et l’export CSV.
3. **Sécurité** : montrer l’accès protégé, la page « mot de passe oublié » et le
   centre de notifications. Le message de récupération reste générique afin de ne
   pas révéler si une adresse est inscrite.
4. **Personnel** : avec un compte staff, créer une série de 2 à 12 réservations
   hebdomadaires. La création entière est annulée si un créneau entre en conflit.
5. **Arrivée** : ouvrir une réservation approuvée pendant la fenêtre de 15 minutes,
   afficher son QR, puis l’ouvrir avec une session staff/admin pour enregistrer
   l’arrivée. Les QR expirent après usage; un no-show est libéré après 15 minutes.
6. **Qualité** : depuis `backend`, lancer `npm run test:ci` et montrer le rapport
   Jest et le seuil de couverture dans `backend/coverage/`.

## Architecture à expliquer

```text
Navigateur (Next.js) ── REST/JSON + JWT ──> Express API ──> SQLite en local
                                                   └──────> PostgreSQL avec Compose
```

Le backend applique les rôles, valide les créneaux, protège les routes, limite les
requêtes et stocke les réservations/notifications. Les mots de passe sont hachés.
Les jetons de récupération sont aléatoires, hachés en base et à usage unique.

## Résultats vérifiés

- Backend : 74 tests sur 5 suites, tous passés.
- Couverture : 87,74 % lignes, 80,89 % branches, 87,80 % fonctions, 85,67 % instructions.
- Frontend : build de production Next.js terminé avec succès.

## À annoncer honnêtement

- E-mails réels : il faut fournir `RESEND_API_KEY` et `MAIL_FROM` dans `backend/.env`.
- Le QR s’affiche pour les réservations approuvées du jour, dans les 15 minutes
  avant/après le début. Il faut être connecté en staff/admin sur l’appareil qui
  ouvre le lien QR; l’URL affichée doit être joignable depuis cet appareil.
- Le déploiement Compose automatisé doit être activé sur un agent Jenkins ayant
  accès à Docker et à l’environnement cible.

## Questions probables

**Comment éviter les doubles réservations ?** L’API vérifie le chevauchement avant
la création; les conflits répondent `409`. Les créneaux adjacents sont autorisés.

**Qui peut approuver une salle sensible ?** Un utilisateur avec le rôle `admin`;
les contrôles RBAC sont appliqués côté API.

**Comment envoyer les e-mails ?** Configurer les variables Resend côté backend.
Les tests mockent le fournisseur pour rester reproductibles.

**Que reste-t-il ?** Étape ESLint dans Jenkins,
déploiement Compose automatique sur un runner configuré et validation de la
configuration de messagerie de démonstration.
