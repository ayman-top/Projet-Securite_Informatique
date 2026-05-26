# projet_SI — Gestionnaire de mots de passe sécurisé

## Structure du projet

```
projet_SI/
├── index.html                  ← Page principale (HTML pur, sans CSS/JS inline)
├── css/
│   └── styles.css              ← Tous les styles de l'application
├── js/
│   ├── chiffrement_binaire.js  ← Algorithme de chiffrement (port JS du .py)
│   ├── app.js                  ← État global, helper API, utilitaires, init
│   ├── auth.js                 ← Connexion, inscription, déconnexion
│   ├── vault.js                ← Coffre : chargement et gestion des entrées
│   └── admin.js                ← Panneau d'administration
└── backend/
    ├── server.js               ← API Express (Node.js)
    ├── schema.sql              ← Schéma de la base MySQL
    ├── package.json            ← Dépendances Node.js
    ├── .env.example            ← Configuration à copier en .env
    └── chiffrement_binaire.py  ← Algorithme de chiffrement (Python original)
```

---

## Installation

### 1. Prérequis

- **Node.js 18+** : https://nodejs.org
- **MySQL 8+** : https://dev.mysql.com/downloads/

### 2. Créer la base de données

```bash
mysql -u root -p < backend/schema.sql
```

### 3. Configurer l'environnement

```bash
cp backend/.env.example backend/.env
# Éditer .env : DB_PASS, JWT_SECRET, ADMIN_PASSWORD
```

### 4. Installer les dépendances et démarrer le backend

```bash
cd backend
npm install
node server.js
# Ou en développement :
# npx nodemon server.js
```

Le serveur démarre sur **http://localhost:3001**

### 5. Ouvrir le frontend

Ouvrir `index.html` dans un navigateur.

> **Recommandé** : utiliser l'extension **Live Server** de VS Code pour éviter les
> problèmes CORS, ou configurer `FRONTEND_URL` dans `.env`.

---

## Compte admin par défaut

| Champ        | Valeur              |
| ------------ | ------------------- |
| Email        | admin@projet_SI.com |
| Mot de passe | Admin1234!          |

⚠️ Modifier ces valeurs dans `.env` avant toute mise en production.

---

## Routes API

| Méthode | Route                     | Description              | Auth  |
| ------- | ------------------------- | ------------------------ | ----- |
| POST    | /api/auth/register        | Créer un compte          | Non   |
| POST    | /api/auth/login           | Se connecter             | Non   |
| GET     | /api/entries              | Mes entrées              | JWT   |
| POST    | /api/entries              | Ajouter une entrée       | JWT   |
| PUT     | /api/entries/:id          | Modifier une entrée      | JWT   |
| DELETE  | /api/entries/:id          | Supprimer une entrée     | JWT   |
| GET     | /api/admin/users          | Tous les utilisateurs    | Admin |
| GET     | /api/admin/entries        | Toutes les entrées       | Admin |
| DELETE  | /api/admin/users/:id      | Supprimer un utilisateur | Admin |
| PATCH   | /api/admin/users/:id/role | Changer le rôle          | Admin |

---

## Sécurité

- **Chiffrement des mots de passe stockés** : algorithme binaire custom (`chiffrement_binaire`)
- **Hash des mots de passe utilisateurs** : SHA-256 + sel `projet_SI_salt`
- **Authentification** : JWT (expire en 8h)
- **Rate limiting** : 10 tentatives de login / 10 min, 100 req. / 15 min global
- **Headers sécurisés** : Helmet.js

---

## Algorithme de chiffrement (`chiffrement_binaire`)

Le même algorithme est implémenté en Python (`chiffrement_binaire.py`) et en JavaScript
(`chiffrement_binaire.js`), garantissant la compatibilité frontend ↔ backend.

**Étapes :**

1. Texte clair → binaire ASCII (8 bits / caractère)
2. Permutation pseudo-aléatoire des bits (LCG avec graine aléatoire)
3. Complément à 1 de chaque bit

**Format stocké en BD :** `<graine_32bits>:<complement1(permutation(binaire))>`

Le déchiffrement applique les opérations inverses dans l'ordre inverse.
