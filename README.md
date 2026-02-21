# Documentation de Déploiement - EcoRide

## Prérequis
- Node.js v14+ installé
- NPM installé

## Installation
1. Cloner le dépôt.
2. Ouvrir un terminal à la racine du projet.
3. Initialiser et installer les dépendances :
   ```bash
   npm init -y
   npm install express sqlite3
   ```

## Lancement
1. Démarrer le serveur :
   ```bash
   node server/server.js
   ```
2. Ouvrir le navigateur à l'adresse : `http://localhost:3000`

## Architecture
- **Front-end** : HTML5, CSS3, Vanilla JS (Fetch API).
- **Back-end** : Node.js, Express.
- **Base de données** : SQLite (SQL standard).