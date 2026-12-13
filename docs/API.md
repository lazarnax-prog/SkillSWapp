# API SkillSwap

Base locale : `http://localhost:4000`
Toutes les routes sont servies **à la racine** (pas de préfixe `/api`).
Contenu JSON, sauf upload (`multipart/form-data`) et vérification d'e-mail (HTML).

## Authentification

Les routes protégées attendent :

```
Authorization: Bearer <accessToken>
```

- `accessToken` : JWT, durée 15 min (`ACCESS_TOKEN_TTL`).
- `refreshToken` : opaque, 30 jours, haché en base, **rotatif** à chaque refresh.

### Erreurs

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Certains champs sont invalides.",
    "issues": [{ "path": "title", "message": "Titre trop court." }]
  }
}
```

Codes fréquents : `TOKEN_MISSING`, `TOKEN_INVALID`, `SESSION_EXPIRED`,
`ACCOUNT_SUSPENDED`, `ROLE_FORBIDDEN`, `VALIDATION_ERROR`, `SOS_LIMIT_REACHED`,
`SOS_NOT_OPEN`, `OFFER_ALREADY_EXISTS`, `SESSION_CLOSED`, `EXTENSION_ALREADY_USED`.

---

## Auth

| Méthode | Route | Corps | Réponse |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{ username, email, password, studyLevel?, studyField? }` | `{ user, accessToken, refreshToken }` |
| POST | `/auth/login` | `{ email, password }` | `{ user, accessToken, refreshToken }` |
| POST | `/auth/refresh` | `{ refreshToken }` | nouveaux jetons + `user` |
| POST | `/auth/logout` | `{ refreshToken }` | `204` |
| POST | `/auth/forgot-password` | `{ email }` | `{ message, devResetToken? }` |
| POST | `/auth/reset-password` | `{ token, password }` | `{ message }` |
| POST | `/auth/verify-email` | `{ token }` | `{ message }` |
| GET | `/auth/verify-email?token=…` | — | page HTML |
| POST | `/auth/resend-verification` | — (auth) | `{ message, devVerificationToken? }` |

En développement (`AUTO_VERIFY_EMAIL=true`), les comptes sont vérifiés immédiatement et les
jetons de reset sont renvoyés dans la réponse (`devResetToken`).

---

## Profils & compétences

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/users/me` | Profil complet du compte connecté |
| PATCH | `/users/me` | `username`, `bio`, `studyLevel`, `studyField`, `avatarUrl`, `seekingSkills[]`, `dnd`, `alertsPerHour` |
| PATCH | `/users/me/availability` | `{ isAvailable: boolean }` |
| PUT | `/users/me/skills` | `{ skills: [{ skillId, proficiency }] }` (max 24) |
| GET | `/users/me/stats` | Points, sessions, résolution, note moyenne, badges, top compétences |
| GET | `/users/me/helpers` | Aidants suggérés (compétences de mes SOS ouverts, sinon `seekingSkills`), disponibles uniquement |
| GET | `/users/me/notifications` | Alias de `GET /notifications` (50 dernières) |
| POST | `/users/me/test-notification` | Envoie une notification `TEST` à soi-même (vérification push) |
| GET | `/users/:id` | Profil public + stats (sans e-mail) |
| GET | `/users/me/favorites` | Fiches solutions personnelles |
| POST | `/users/me/favorites` | `{ title, content, sessionId?, sosId? }` |
| DELETE | `/users/me/favorites/:id` | Supprime une fiche |

`proficiency` : `BEGINNER` · `INTERMEDIATE` · `ADVANCED`.

### Catalogue

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/skills?q=&category=&popular=true&limit=` | Liste/recherche de compétences |
| GET | `/skills/categories` | Catégories disponibles |

---

## SOS

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/sos?status=OPEN&q=&skill=&matched=true&mine=true&page=&limit=` | Fil paginé |
| GET | `/sos/:id` | Détail + propositions (auteur) + ma proposition |
| POST | `/sos` | Création |
| POST | `/sos/:id/offers` | `{ message? }` — proposer son aide |
| POST | `/sos/:id/accept` | `{ offerId }` — accepte une offre et crée la session |
| POST | `/sos/:id/cancel` | Annule un SOS ouvert |

Création :

```json
{
  "title": "Comprendre une jointure SQL complexe",
  "description": "Ma requête ne garde que les étudiants qui ont une note…",
  "skillIds": ["<uuid-sql>"],
  "urgency": "NORMAL",
  "durationMinutes": 10,
  "codeSnippet": "SELECT e.nom, n.note FROM etudiants e INNER JOIN notes n …",
  "language": "sql",
  "attachmentUrl": "http://localhost:4000/uploads/…"
}
```

Règles : 1 à 3 compétences, 3 SOS ouverts maximum par utilisateur, durée `10` ou `15`,
urgence `LOW | NORMAL | HIGH`, expiration après `SOS_TTL_MINUTES` (45). La création renvoie
aussi `alertedHelpers` (nombre d'aidants ciblés).

`status` accepte `OPEN | IN_PROGRESS | RESOLVED | CANCELLED | EXPIRED | all`.
`matched=true` ne garde que les SOS qui correspondent aux compétences du compte connecté.

---

## Sessions

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/sessions?status=active\|closed\|all&role=helper\|requester\|all` | Journal paginé |
| GET | `/sessions/:id` | Session complète (messages inclus) |
| POST | `/sessions/:id/messages` | `{ type: TEXT\|CODE, content?, codeBlock?, language? }` |
| POST | `/sessions/:id/extend` | Demande **ou** accepte la prolongation de 5 min |
| POST | `/sessions/:id/close` | `{ resolved, resolutionNote?, rating? }` |
| POST | `/sessions/:id/rating` | `{ rating, resolutionNote? }` |
| POST | `/sessions/:id/favorite` | Enregistre la fiche solution de la session |

- Prolongation : une seule fois, accord mutuel. Le premier appel renvoie `{ pending: true }`,
  le second (par l'autre participant) renvoie `{ accepted: true, endsAt, remainingSeconds }`.
- Clôture : le demandeur peut noter l'aidant (1–5). Réponse :
  `{ session, rewards: { helperPoints, requesterPoints, newBadges }, alreadyClosed }`.
- Points : aidant +10 si résolu, +3 sinon ; demandeur +2.
- Les sessions sont privées : seuls demandeur et aidant y accèdent.
- Fiche solution : `POST /sessions/:id/favorite` est **idempotent**. La première fois renvoie
  `201` avec la fiche créée ; les appels suivants renvoient `200` avec la fiche existante
  (aucun doublon, contrainte `(userId, sessionId)` en base).

---

## Notifications

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/notifications?limit=` | Liste (max 100) |
| GET | `/notifications/unread-count` | `{ count }` |
| POST | `/notifications/:id/read` | Marque une notification comme lue |
| POST | `/notifications/read-all` | Tout marquer comme lu |

---

## Signalements & modération

| Méthode | Route | Rôle | Description |
| --- | --- | --- | --- |
| POST | `/reports` | auth | `{ reason, details?, reportedUserId?, sosId?, sessionId? }` |
| GET | `/reports/me` | auth | Mes signalements |
| GET | `/admin/stats` | MOD/ADMIN | Indicateurs + activité 7 jours |
| GET | `/admin/reports?status=OPEN` | MOD/ADMIN | Signalements paginés |
| PATCH | `/admin/reports/:id` | MOD/ADMIN | `{ status: REVIEWED \| DISMISSED }` |
| GET | `/admin/users?q=` | MOD/ADMIN | Recherche de membres |
| PATCH | `/admin/users/:id/suspend` | MOD/ADMIN | `{ isSuspended: boolean }` |
| POST | `/admin/skills` | MOD/ADMIN | Crée une compétence |
| PATCH | `/admin/skills/:id` | MOD/ADMIN | Met à jour une compétence |
| DELETE | `/admin/skills/:id` | MOD/ADMIN | Supprime une compétence non utilisée |

Motifs : `INAPPROPRIATE`, `SPAM`, `HOMEWORK_DUMP`, `NO_SHOW`, `OTHER`.
Un signalement doit cibler au moins un profil, un SOS ou une session. On ne peut pas se
signaler soi-même, signaler son propre SOS, ni signaler une session à laquelle on ne participe
pas (`403`).

### Erreurs Prisma mappées

Les identifiants UUID malformés (`/sos/pas-un-uuid`), les doublons de contrainte et les
références inexistantes ne renvoient plus `500` :

| Code | Statut | Cause |
| --- | --- | --- |
| `INVALID_ID` | 400 | UUID/identifiant mal formé (Prisma `P2023`) |
| `INVALID_REFERENCE` | 400 | Clé étrangère invalide (`P2003`) |
| `DUPLICATE` | 409 | Contrainte d'unicité violée (`P2002`) |
| `NOT_FOUND` | 404 | Enregistrement introuvable (`P2025`) |

---

## Uploads

| Méthode | Route | Description |
| --- | --- | --- |
| POST | `/uploads` | `multipart/form-data`, champ `file` (image ≤ 5 Mo) |

Réponse : `{ url, filename, size, mimeType }`. Le fichier est servi sur `/uploads/<nom>`.

---

## Temps réel (Socket.io)

Connexion :

```js
io('http://localhost:4000', { auth: { token: accessToken } });
```

### Client → serveur

| Événement | Payload |
| --- | --- |
| `session:join` | `{ sessionId }` + ack `(ok: boolean)` |
| `session:leave` | `{ sessionId }` |
| `session:typing` | `{ sessionId, isTyping }` |

### Serveur → client

| Événement | Payload |
| --- | --- |
| `presence:update` | `{ userId, isAvailable, online }` |
| `sos:created` | `SosDto` |
| `sos:offer` | `{ sosId, offer }` |
| `sos:accepted` | `{ sosId, sessionId, session }` |
| `sos:expired` | `{ sosId }` |
| `session:message` | `MessageDto` |
| `session:timer_sync` | `{ sessionId, endsAt, remainingSeconds, extended }` |
| `session:warning` | `{ sessionId, remainingSeconds }` (≈ 2 min) |
| `session:extend_requested` | `{ sessionId, requestedBy, requestedByName }` |
| `session:closed` | `{ sessionId, session }` |
| `session:typing` | `{ sessionId, userId, username, isTyping }` |
| `notification:new` | `NotificationDto` |

Les événements de notification sont aussi émis en salle personnelle `user:<id>` ; les
événements de session en salle `session:<id>`.

---

## Pagination

Les listes renvoient :

```json
{ "items": [], "page": 1, "limit": 20, "total": 0, "hasMore": false }
```

`limit` est plafonné à 50 (100 pour les notifications et `/skills`).
