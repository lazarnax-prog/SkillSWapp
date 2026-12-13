# SkillSwap

**Entraide technique instantanée entre étudiants, par micro-sessions de 10 à 15 minutes.**

SkillSwap met en relation un étudiant bloqué et un camarade qui sait : SOS ciblé par
compétence, proposition d'aide, session avec chat/code et minuteur synchronisé, puis note,
points et badges.

Monorepo npm workspaces :

| Dossier | Rôle | Stack |
| --- | --- | --- |
| `packages/shared` | Contrats partagés (Zod, DTO, constantes, utilitaires) | TypeScript, Zod |
| `backend` | API REST + temps réel + base de données | Fastify 5, Prisma 6, PostgreSQL, Socket.io, JWT, bcrypt |
| `mobile` | Application mobile (iOS / Android / web) | Expo SDK 58, React Native 0.88, Expo Router, TanStack Query, Zustand, React Hook Form, Socket.io-client |

---

## Démarrage rapide

Prérequis : **Node.js ≥ 20**, **npm**, **Docker Desktop** (ou un PostgreSQL local).

```bash
# 1. Installer les dépendances
npm install

# 2. Configurer l'API
cp backend/.env.example backend/.env
#    → adapter JWT_* et DATABASE_URL si besoin

# 3. Démarrer PostgreSQL + schéma + données de démo
npm run setup

# 4. Lancer l'API (terminal 1)
npm run dev:api

# 5. Lancer l'application Expo (terminal 2)
npm run dev:mobile
```

L'API écoute sur `http://localhost:4000` (santé : `GET /health`).
Expo affiche un QR code / un menu (`w` pour le web, `a` pour Android, `i` pour iOS).

### Sans Docker

Un PostgreSQL local fonctionne aussi :

```bash
createdb skillswap
# backend/.env
DATABASE_URL=postgresql://user:password@127.0.0.1:5432/skillswap?schema=public
```

Puis `npm run db:push && npm run db:seed`.

### Variables d'environnement mobile

L'application déduit l'URL de l'API :

- Android émulateur : `http://10.0.2.2:4000`
- iOS / web : `http://localhost:4000`

Pour un appareil physique, crée `mobile/.env` :

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.20:4000
# facultatif, si le temps réel passe par une autre URL
EXPO_PUBLIC_SOCKET_URL=http://192.168.1.20:4000
```

> Les routes de l'API sont servies **à la racine** (`/sos`, `/sessions`, …), sans préfixe `/api`.

---

## Comptes de démonstration

Mot de passe commun : **`Skillswap123!`**

| Compte | Profil |
| --- | --- |
| `amina@skillswap.dev` | Étudiante aidante, session active avec Nora, badges et historique |
| `nora@skillswap.dev` | Demandeuse du SOS SQL (jointure) |
| `yanis@skillswap.dev` | SOS Python ouvert |
| `lea@skillswap.dev` | SOS Réseaux ouvert |
| `samir@skillswap.dev` | SOS Docker ouvert |
| `admin@skillswap.dev` | Modération / administration |

Le seed réinitialise la base et recrée ces comptes, 3 SOS ouverts, une session active, un
historique, des notifications et un signalement. Les identifiants exacts sont affichés à la
fin de `npm run db:seed`.

La session active du seed dure 10 minutes : pour une démo, relance `npm run db:seed` juste
avant de présenter le chat et le minuteur.

---

## Fonctionnalités

- **Authentification** : inscription, connexion, refresh token rotatif, déconnexion,
  vérification d'e-mail (auto-vérifiée en dev), mot de passe oublié.
- **Profils & compétences** : édition du profil, avatar, bio, niveau/filière, disponibilité,
  compétences avec niveau, centre de notifications, charte.
- **SOS** : création (titre, description, 1 à 3 compétences, urgence, durée 10/15 min,
  extrait de code, capture), fil filtrable/recherche, détail, annulation, expiration 45 min.
- **Propositions** : offre d'aide avec message, acceptation par l'auteur, notification des
  aidants ciblés.
- **Session** : chat texte/code, indicateur de saisie, minuteur synchronisé, alerte à 2 min,
  prolongation unique de 5 min sur accord mutuel, clôture avec résumé, note et fiche solution.
- **Gamification** : points aidant/demandeur, badges (premier coup de main, régularité,
  SQL, rapidité, pédagogie, réciprocité).
- **Modération** : signalements (SOS, session, profil), tableau de bord, revue des
  signalements, suspension/réactivation de comptes.
- **Temps réel** : SOS créés/expirés/acceptés, propositions, messages, minuteur, saisie,
  clôture, présence, notifications.

---

## Scripts

| Commande | Description |
| --- | --- |
| `npm run setup` | PostgreSQL + `prisma db push` + seed |
| `npm run dev:api` | Compile `shared` puis lance l'API en watch |
| `npm run dev:mobile` | Compile `shared` puis lance Expo |
| `npm run db:push` | Applique le schéma Prisma |
| `npm run db:seed` | Réinitialise et remplit les données de démo |
| `npm run db:studio` | Ouvre Prisma Studio |
| `npm run typecheck` | Typecheck shared + API + mobile |
| `npm run build:shared` | Compile les contrats partagés |

Dans `mobile/` : `npx tsc --noEmit`, `npx expo-doctor`, `npx expo export --platform web`.

---

## Structure

```
.
├── backend/
│   ├── prisma/schema.prisma
│   └── src/
│       ├── routes/        # auth, users, skills, sos, sessions, reports,
│       │                  # notifications, uploads, admin
│       ├── lib/           # serialize, tokens, sécurité, gamification, stats…
│       ├── plugins/       # authentification Fastify
│       ├── app.ts         # assemblage Fastify
│       ├── server.ts      # HTTP + Socket.io
│       ├── socket.ts      # handlers temps réel
│       ├── jobs.ts        # expiration SOS, minuteur, clôture auto
│       └── seed.ts
├── mobile/
│   ├── app.json
│   └── src/
│       ├── app/           # routes Expo Router
│       ├── components/    # UI (boutons, champs, cartes, pickers…)
│       ├── lib/           # API, socket, stockage, query client
│       ├── store/         # Zustand (auth)
│       └── theme.ts
├── packages/shared/src/   # schemas.ts, types.ts, constants.ts, utils.ts
├── docs/API.md
└── docs/TESTING.md
```

---

## Notes d'implémentation

- **Jetons** : access JWT 15 min, refresh 30 jours haché en base et rotatif. En cas de 401,
  le client tente un refresh transparent puis rejoue la requête.
- **Sécurité** : mots de passe bcrypt, validation Zod systématique, contrôle des rôles,
  signalements anonymes côté mis en cause, comptes suspendus bloqués à l'authentification.
- **Expiration** : les SOS expirent après 45 min ; les sessions actives sont clôturées
  automatiquement à la fin du minuteur (job périodique).
- **Uploads** : images stockées dans `backend/uploads/` et servies sur `/uploads/…`
  (`@fastify/multipart`, 5 Mo max). En production, brancher un stockage objet.
- **Push** : désactivés par défaut (`EXPO_PUSH_ENABLED=false`) ; les notifications in-app et
  Socket.io restent actifs.
- **Base de données** : le schéma Prisma couvre utilisateurs, compétences, SOS, offres,
  sessions, messages, points, badges, favoris, signalements, notifications, jetons.

Voir [docs/API.md](docs/API.md) et [docs/TESTING.md](docs/TESTING.md).
