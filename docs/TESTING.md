# Tester SkillSwap

## 1. Préparer l'environnement

```bash
npm install
cp backend/.env.example backend/.env
npm run setup          # docker compose + db push + seed
```

Sans Docker, démarre ton PostgreSQL puis renseigne `DATABASE_URL` dans `backend/.env`,
puis :

```bash
npm run db:push
npm run db:seed
```

Démarrage :

```bash
npm run dev:api        # terminal 1
npm run dev:mobile     # terminal 2
```

Vérifications automatiques déjà passées sur ce dépôt :

```bash
npm run typecheck                   # shared + API + mobile
cd mobile && npx expo-doctor        # 20/20
cd mobile && npx expo export --platform web
```

## 2. Vérifier l'API à la main

### Santé

```bash
curl http://localhost:4000/health
```

```powershell
Invoke-RestMethod http://127.0.0.1:4000/health
```

### Connexion et fil

```bash
TOKEN=$(curl -s -X POST http://localhost:4000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"amina@skillswap.dev","password":"Skillswap123!"}' \
  | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).accessToken))" 2>/dev/null || true)

curl -s http://localhost:4000/users/me -H "Authorization: Bearer $TOKEN"
curl -s "http://localhost:4000/sos?status=OPEN&limit=5" -H "Authorization: Bearer $TOKEN"
curl -s "http://localhost:4000/sessions?status=all&role=all" -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:4000/users/me/stats -H "Authorization: Bearer $TOKEN"
```

PowerShell (sans jq) :

```powershell
$base = 'http://127.0.0.1:4000'
$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" `
  -ContentType 'application/json' `
  -Body '{"email":"amina@skillswap.dev","password":"Skillswap123!"}'
$h = @{ Authorization = "Bearer $($login.accessToken)" }
Invoke-RestMethod "$base/sos?status=OPEN" -Headers $h | ConvertTo-Json -Depth 4
Invoke-RestMethod "$base/users/me/stats" -Headers $h | ConvertTo-Json -Depth 4
```

### Cycle complet SOS → session

```powershell
$base = 'http://127.0.0.1:4000'
function Login($email) {
  $r = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' `
    -Body (@{ email = $email; password = 'Skillswap123!' } | ConvertTo-Json)
  @{ Authorization = "Bearer $($r.accessToken)" }
}
$hN = Login 'nora@skillswap.dev'
$hY = Login 'yanis@skillswap.dev'

$skill = (Invoke-RestMethod "$base/skills?q=sql" -Headers $hN)[0]
$sos = Invoke-RestMethod -Method Post -Uri "$base/sos" -Headers $hN -ContentType 'application/json' `
  -Body (@{ title = 'Test jointure SQL'; description = 'INNER vs LEFT JOIN'; skillIds = @($skill.id); urgency = 'NORMAL'; durationMinutes = 10 } | ConvertTo-Json)

$offer = Invoke-RestMethod -Method Post -Uri "$base/sos/$($sos.id)/offers" -Headers $hY `
  -ContentType 'application/json' -Body '{"message":"Je peux expliquer avec un exemple."}'

$session = Invoke-RestMethod -Method Post -Uri "$base/sos/$($sos.id)/accept" -Headers $hN `
  -ContentType 'application/json' -Body (@{ offerId = $offer.id } | ConvertTo-Json)

Invoke-RestMethod -Method Post -Uri "$base/sessions/$($session.id)/messages" -Headers $hY `
  -ContentType 'application/json' -Body '{"type":"TEXT","content":"Salut, on regarde ta requête ?"}'

# Prolongation : Yanis demande, Nora accepte
Invoke-RestMethod -Method Post -Uri "$base/sessions/$($session.id)/extend" -Headers $hY `
  -ContentType 'application/json' -Body '{}'
Invoke-RestMethod -Method Post -Uri "$base/sessions/$($session.id)/extend" -Headers $hN `
  -ContentType 'application/json' -Body '{}'

# Clôture + note
Invoke-RestMethod -Method Post -Uri "$base/sessions/$($session.id)/close" -Headers $hN `
  -ContentType 'application/json' `
  -Body '{"resolved":true,"resolutionNote":"LEFT JOIN + COUNT(n.id).","rating":5}'
```

> Sans corps JSON, envoie `{}` avec `Content-Type: application/json` : certains clients
> PowerShell refusent sinon le POST vide (`Unsupported Media Type`).

### Temps réel

```bash
node -e "
const { io } = require('socket.io-client');
(async () => {
  const r = await fetch('http://localhost:4000/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'amina@skillswap.dev', password: 'Skillswap123!' })
  });
  const { accessToken } = await r.json();
  const socket = io('http://localhost:4000', { auth: { token: accessToken } });
  socket.on('connect', () => console.log('connecté', socket.id));
  socket.on('notification:new', (n) => console.log('notif', n.title));
  setTimeout(() => process.exit(0), 5000);
})();
"
```

## 3. Scénario de démo (deux comptes)

Ouvre deux onglets web (`npx expo start` puis `w`) ou deux appareils/émulateurs.

1. **Nora** se connecte (`nora@skillswap.dev`) et ouvre le SOS SQL du seed.
2. **Amina** se connecte (`amina@skillswap.dev`) :
   - l'onglet SOS affiche le fil et les cartes ;
   - elle ouvre le SOS de Nora et clique **Proposer mon aide**.
3. **Nora** rafraîchit le détail (mise à jour Socket.io), voit la proposition et l'accepte.
4. Les deux arrivent dans la session :
   - envoie un message texte puis un bloc `sql` (bouton `</>`) ;
   - vérifie l'indicateur « écrit… », l'heure des messages et le minuteur identique ;
   - attends moins de 2 min : bandeau d'alerte, puis **+5 min** (Amina demande, Nora accepte).
5. **Nora** clique **Problème résolu ! Clôturer la session**, choisit 5 étoiles et un résumé.
6. Vérifie :
   - bandeau de session clôturée, note, points (`+2` demandeuse / `+10` aidante) ;
   - badge éventuel ;
   - **Échanges → Historique** contient la session ;
   - **Entraide** : compteurs, note moyenne, badges ;
   - notifications chez les deux comptes ;
   - **Enregistrer la fiche solution**, puis **Mes fiches**.

### Modération

1. Connecte-toi avec `admin@skillswap.dev`.
2. **Entraide → Administration** (ou `/admin`).
3. **Signalements** : le seed contient un signalement ouvert ; marque-le traité.
4. **Utilisateurs** : recherche `samir`, suspend puis réactive le compte.
5. **Aperçu** : vérifie SOS ouverts, sessions du jour, taux de résolution, délai médian,
   activité des 7 jours et top compétences.

### Signalements

Depuis un SOS, une session ou un profil, clique l'icône drapeau → choisis un motif →
envoie. Le signalement apparaît côté modération et une notification part aux modérateurs.

## 4. Checklist fonctionnelle

- [ ] Inscription puis onboarding des compétences (obligatoire si 0 compétence).
- [ ] Connexion / déconnexion, session restaurée au redémarrage.
- [ ] Mot de passe oublié (le jeton dev est renvoyé et appliqué).
- [ ] Modification du profil + avatar + disponibilité.
- [ ] Création de SOS : compétences, urgence, durée, code, capture.
- [ ] Filtres du fil : recherche, « Pour moi », compétence.
- [ ] Proposition d'aide, acceptation, refus/annulation.
- [ ] Chat texte + code, saisie, minuteur, prolongation, clôture, note.
- [ ] Points, badges, historique, fiches solutions.
- [ ] Notifications in-app et temps réel.
- [ ] Signalement et traitement modérateur.
- [ ] Expiration automatique d'un SOS après 45 min (ou clôture auto d'une session).

## 5. Dépannage

| Symptôme | Piste |
| --- | --- |
| `Impossible de joindre le serveur` | API arrêtée, mauvaise `EXPO_PUBLIC_API_URL`, ou pare-feu |
| Android émulateur | utiliser `http://10.0.2.2:4000`, pas `localhost` |
| Appareil physique | mettre l'IP LAN de la machine, même Wi-Fi |
| Socket.io ne se connecte pas | `EXPO_PUBLIC_SOCKET_URL`, CORS, jeton expiré (refresh) |
| `preHandler hook should be a function` | plugin d'auth non enveloppé par `fastify-plugin` |
| Connexion PostgreSQL refusée | service arrêté, `DATABASE_URL` incorrecte, mot de passe |
| Données incohérentes | `npm run db:seed` (réinitialise la base) |
| Écran blanc web | `npx expo export --platform web` pour voir l'erreur de bundle |

Le fichier `backend/.env` est ignoré par Git. En développement local, un cluster PostgreSQL
dédié peut être utilisé (ex. port `5433`) : adapte simplement `DATABASE_URL`.
