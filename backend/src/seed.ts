import { BADGE_CATALOG, SKILL_SEED } from '@skillswap/shared';
import { prisma } from './db';
import { hashPassword } from './lib/security';

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000);
const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60 * 1000);
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

async function main(): Promise<void> {
  console.log('🌱 Réinitialisation des données SkillSwap…');

  await prisma.$transaction([
    prisma.report.deleteMany(),
    prisma.favorite.deleteMany(),
    prisma.pointsLog.deleteMany(),
    prisma.userBadge.deleteMany(),
    prisma.sessionMessage.deleteMany(),
    prisma.sosOffer.deleteMany(),
    prisma.helpSession.deleteMany(),
    prisma.sosSkill.deleteMany(),
    prisma.sosRequest.deleteMany(),
    prisma.userSkill.deleteMany(),
    prisma.authToken.deleteMany(),
    prisma.refreshToken.deleteMany(),
    prisma.appNotification.deleteMany(),
    prisma.user.deleteMany(),
    prisma.badge.deleteMany(),
    prisma.skill.deleteMany(),
  ]);

  /* ── Référentiels ────────────────────────────────────────── */
  await prisma.skill.createMany({ data: SKILL_SEED.map((skill) => ({ ...skill })) });
  await prisma.badge.createMany({
    data: BADGE_CATALOG.map((badge) => ({ ...badge })),
  });

  const skills = await prisma.skill.findMany();
  const badges = await prisma.badge.findMany();
  const skill = (slug: string) => {
    const found = skills.find((entry) => entry.slug === slug);
    if (!found) throw new Error(`Compétence manquante dans le seed : ${slug}`);
    return found;
  };
  const badge = (code: string) => {
    const found = badges.find((entry) => entry.code === code);
    if (!found) throw new Error(`Badge manquant dans le seed : ${code}`);
    return found;
  };

  /* ── Comptes de démonstration ────────────────────────────── */
  const passwordHash = await hashPassword('Skillswap123!');

  const amina = await prisma.user.create({
    data: {
      email: 'amina@skillswap.dev',
      passwordHash,
      username: 'Amina Mansouri',
      bio: 'Je débloque surtout du SQL, du Python et les bugs React Native. Toujours partante pour 15 minutes d’entraide.',
      studyLevel: 'M1',
      studyField: 'Génie logiciel',
      pointsBalance: 128,
      isAvailable: true,
      emailVerified: true,
      seekingSkills: ['Docker', 'Architecture logicielle'],
    },
  });

  const nora = await prisma.user.create({
    data: {
      email: 'nora@skillswap.dev',
      passwordHash,
      username: 'Nora Laurent',
      bio: 'L2 Informatique. Je progresse en SQL et en algo, un blocage à la fois.',
      studyLevel: 'L2',
      studyField: 'Informatique',
      pointsBalance: 32,
      isAvailable: true,
      emailVerified: true,
      seekingSkills: ['SQL', 'Algorithmique'],
    },
  });

  const yanis = await prisma.user.create({
    data: {
      email: 'yanis@skillswap.dev',
      passwordHash,
      username: 'Yanis Thomas',
      bio: 'L3 Informatique. Python, C et beaucoup de cafés avant les rendus.',
      studyLevel: 'L3',
      studyField: 'Informatique',
      pointsBalance: 54,
      isAvailable: true,
      emailVerified: true,
      seekingSkills: ['Python', 'Structures de données'],
    },
  });

  const lea = await prisma.user.create({
    data: {
      email: 'lea@skillswap.dev',
      passwordHash,
      username: 'Léa Chen',
      bio: 'M1 Réseaux & Sécurité. Je peux expliquer les sous-réseaux, Linux et Wireshark.',
      studyLevel: 'M1',
      studyField: 'Réseaux & Sécurité',
      pointsBalance: 96,
      isAvailable: true,
      emailVerified: true,
      seekingSkills: ['Git & GitHub'],
    },
  });

  const samir = await prisma.user.create({
    data: {
      email: 'samir@skillswap.dev',
      passwordHash,
      username: 'Samir Benali',
      bio: 'M1 Data & IA. Python, statistiques et premiers modèles scikit-learn.',
      studyLevel: 'M1',
      studyField: 'Data & IA',
      pointsBalance: 18,
      isAvailable: true,
      emailVerified: true,
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: 'admin@skillswap.dev',
      passwordHash,
      username: 'Lina Moreau',
      bio: 'Référente pédagogique et modération SkillSwap.',
      studyLevel: 'Staff',
      studyField: 'Pédagogie',
      role: 'ADMIN',
      pointsBalance: 0,
      isAvailable: false,
      emailVerified: true,
    },
  });

  /* ── Portefeuilles de compétences ────────────────────────── */
  await prisma.userSkill.createMany({
    data: [
      { userId: amina.id, skillId: skill('python').id, proficiency: 'ADVANCED' },
      { userId: amina.id, skillId: skill('sql').id, proficiency: 'ADVANCED' },
      { userId: amina.id, skillId: skill('react-native').id, proficiency: 'INTERMEDIATE' },
      { userId: amina.id, skillId: skill('git-github').id, proficiency: 'INTERMEDIATE' },
      { userId: amina.id, skillId: skill('linux').id, proficiency: 'BEGINNER' },

      { userId: nora.id, skillId: skill('sql').id, proficiency: 'BEGINNER' },
      { userId: nora.id, skillId: skill('python').id, proficiency: 'BEGINNER' },
      { userId: nora.id, skillId: skill('algorithme').id, proficiency: 'BEGINNER' },

      { userId: yanis.id, skillId: skill('python').id, proficiency: 'INTERMEDIATE' },
      { userId: yanis.id, skillId: skill('algorithme').id, proficiency: 'INTERMEDIATE' },
      { userId: yanis.id, skillId: skill('c').id, proficiency: 'BEGINNER' },

      { userId: lea.id, skillId: skill('reseaux').id, proficiency: 'ADVANCED' },
      { userId: lea.id, skillId: skill('linux').id, proficiency: 'ADVANCED' },
      { userId: lea.id, skillId: skill('securite').id, proficiency: 'INTERMEDIATE' },
      { userId: lea.id, skillId: skill('git-github').id, proficiency: 'BEGINNER' },

      { userId: samir.id, skillId: skill('python').id, proficiency: 'INTERMEDIATE' },
      { userId: samir.id, skillId: skill('intelligence-artificielle').id, proficiency: 'INTERMEDIATE' },
      { userId: samir.id, skillId: skill('mathematiques').id, proficiency: 'INTERMEDIATE' },

      { userId: admin.id, skillId: skill('git-github').id, proficiency: 'INTERMEDIATE' },
    ],
  });

  /* ── Badges de démonstration ─────────────────────────────── */
  await prisma.userBadge.createMany({
    data: [
      { userId: amina.id, badgeId: badge('FIRST_HELP').id, awardedAt: daysAgo(12) },
      { userId: amina.id, badgeId: badge('FAST_RESPONDER').id, awardedAt: daysAgo(8) },
      { userId: amina.id, badgeId: badge('SQL_FIXER').id, awardedAt: daysAgo(2) },
      { userId: amina.id, badgeId: badge('RECIPROCAL').id, awardedAt: daysAgo(4) },
      { userId: lea.id, badgeId: badge('FIRST_HELP').id, awardedAt: daysAgo(9) },
      { userId: lea.id, badgeId: badge('HELPER_5').id, awardedAt: daysAgo(3) },
      { userId: yanis.id, badgeId: badge('RECIPROCAL').id, awardedAt: daysAgo(5) },
    ],
  });

  /* ── Session active (écran Chat de la maquette) ──────────── */
  const activeSos = await prisma.sosRequest.create({
    data: {
      authorId: nora.id,
      title: 'Bloqué sur une jointure SQL complexe — Il me faut 10 min',
      description:
        'Je dois afficher tous les étudiants, même ceux qui n’ont pas de note. Avec ma jointure, certains disparaissent du résultat. Je ne comprends pas pourquoi…',
      codeSnippet:
        'SELECT e.nom, n.note\nFROM etudiants e\nINNER JOIN notes n\nON e.id = n.etudiant_id;',
      language: 'sql',
      urgency: 'NORMAL',
      status: 'IN_PROGRESS',
      durationMinutes: 10,
      createdAt: minutesAgo(2),
      expiresAt: minutesFromNow(43),
      skills: { create: [{ skillId: skill('sql').id }] },
    },
  });

  const activeSession = await prisma.helpSession.create({
    data: {
      sosId: activeSos.id,
      requesterId: nora.id,
      helperId: amina.id,
      startedAt: minutesAgo(1),
      endsAt: minutesFromNow(9),
      durationMinutes: 10,
      status: 'ACTIVE',
    },
  });

  await prisma.sosOffer.create({
    data: {
      sosId: activeSos.id,
      helperId: amina.id,
      message: 'Je peux t’expliquer la différence entre INNER et LEFT JOIN.',
      status: 'ACCEPTED',
      createdAt: minutesAgo(3),
    },
  });

  await prisma.sessionMessage.createMany({
    data: [
      {
        sessionId: activeSession.id,
        senderId: nora.id,
        type: 'TEXT',
        content:
          'Salut ! Merci d’être là ! Ma requête ne garde que les étudiants qui ont une note.',
        sentAt: minutesAgo(1),
      },
      {
        sessionId: activeSession.id,
        senderId: amina.id,
        type: 'TEXT',
        content:
          'Salut Nora ! INNER JOIN ne garde que les correspondances. Essaie un LEFT JOIN :',
        sentAt: new Date(minutesAgo(1).getTime() + 15_000),
      },
      {
        sessionId: activeSession.id,
        senderId: amina.id,
        type: 'CODE',
        codeBlock:
          'SELECT e.nom, n.note\nFROM etudiants e\nLEFT JOIN notes n\n  ON e.id = n.etudiant_id;',
        language: 'sql',
        sentAt: new Date(minutesAgo(1).getTime() + 30_000),
      },
      {
        sessionId: activeSession.id,
        senderId: nora.id,
        type: 'TEXT',
        content:
          'Ça marche ! Je vois bien les étudiants sans note maintenant. Merci beaucoup !',
        sentAt: new Date(minutesAgo(1).getTime() + 50_000),
      },
    ],
  });

  /* ── SOS ouverts du fil ──────────────────────────────────── */
  const yanisSos = await prisma.sosRequest.create({
    data: {
      authorId: yanis.id,
      title: 'Besoin d’aide pour comprendre les boucles en Python',
      description:
        'Je comprends les boucles simples mais je me perds dès qu’il y a un accumulateur et un `break`. Mon exercice demande de compter les nombres pairs d’une liste sans utiliser `sum()`.',
      codeSnippet:
        'total = 0\nfor nombre in nombres:\n    if nombre % 2 = 0:\n        total += 1\nprint(total)',
      language: 'python',
      urgency: 'NORMAL',
      durationMinutes: 15,
      createdAt: minutesAgo(8),
      expiresAt: minutesFromNow(37),
      skills: {
        create: [{ skillId: skill('python').id }, { skillId: skill('algorithme').id }],
      },
    },
  });

  const leaSos = await prisma.sosRequest.create({
    data: {
      authorId: lea.id,
      title: 'Sous-réseaux : je bloque sur le masque de 192.168.10.0/24',
      description:
        'Je dois découper 192.168.10.0/24 en 4 sous-réseaux de 64 hôtes et je ne retrouve pas le bon masque. Mon prof parle de /26 mais je bloque sur le calcul des plages utilisables.',
      language: 'text',
      urgency: 'HIGH',
      durationMinutes: 15,
      createdAt: minutesAgo(12),
      expiresAt: minutesFromNow(33),
      skills: { create: [{ skillId: skill('reseaux').id }] },
    },
  });

  const samirSos = await prisma.sosRequest.create({
    data: {
      authorId: samir.id,
      title: 'Comprendre la régression linéaire avec scikit-learn',
      description:
        'Mon modèle renvoie un score négatif alors que mes données semblent correctes. J’aimerais comprendre comment interpréter `model.score` et vérifier la séparation train/test.',
      codeSnippet:
        'from sklearn.linear_model import LinearRegression\n\nmodel = LinearRegression()\nmodel.fit(X_train, y_train)\nprint(model.score(X_test, y_test))',
      language: 'python',
      urgency: 'LOW',
      durationMinutes: 15,
      createdAt: minutesAgo(18),
      expiresAt: minutesFromNow(27),
      skills: {
        create: [
          { skillId: skill('intelligence-artificielle').id },
          { skillId: skill('python').id },
        ],
      },
    },
  });

  await prisma.sosOffer.create({
    data: {
      sosId: yanisSos.id,
      helperId: amina.id,
      message: 'Je peux te montrer comment dérouler la boucle pas à pas.',
      status: 'PENDING',
      createdAt: minutesAgo(5),
    },
  });

  /* ── Historique : Python avec Yanis ──────────────────────── */
  const historySos1 = await prisma.sosRequest.create({
    data: {
      authorId: yanis.id,
      title: 'Comprendre les boucles et les accumulateurs en Python',
      description:
        'Mon compteur reste à zéro à la fin de la boucle. Je crois que je réinitialise la variable au mauvais endroit.',
      codeSnippet:
        'for nombre in nombres:\n    total = 0\n    if nombre % 2 == 0:\n        total += 1',
      language: 'python',
      urgency: 'NORMAL',
      status: 'RESOLVED',
      durationMinutes: 15,
      createdAt: daysAgo(2),
      expiresAt: new Date(daysAgo(2).getTime() + 45 * 60 * 1000),
      skills: { create: [{ skillId: skill('python').id }] },
    },
  });

  const historySession1 = await prisma.helpSession.create({
    data: {
      sosId: historySos1.id,
      requesterId: yanis.id,
      helperId: amina.id,
      startedAt: new Date(daysAgo(2).getTime() + 3 * 60 * 1000),
      endsAt: new Date(daysAgo(2).getTime() + 18 * 60 * 1000),
      durationMinutes: 15,
      status: 'CLOSED',
      endedAt: new Date(daysAgo(2).getTime() + 16 * 60 * 1000),
      resolved: true,
      rating: 5,
      resolutionNote:
        'L’accumulateur doit être initialisé avant la boucle. J’ai déroulé l’itération à la main et c’est clair.',
    },
  });

  /* ── Historique : SQL avec Nora ──────────────────────────── */
  const historySos2 = await prisma.sosRequest.create({
    data: {
      authorId: nora.id,
      title: 'Requête SQL : compter les étudiants par note',
      description:
        'Je veux le nombre d’étudiants par note, mais les étudiants sans note n’apparaissent pas dans mon GROUP BY.',
      language: 'sql',
      urgency: 'NORMAL',
      status: 'RESOLVED',
      durationMinutes: 15,
      createdAt: daysAgo(4),
      expiresAt: new Date(daysAgo(4).getTime() + 45 * 60 * 1000),
      skills: { create: [{ skillId: skill('sql').id }] },
    },
  });

  const historySession2 = await prisma.helpSession.create({
    data: {
      sosId: historySos2.id,
      requesterId: nora.id,
      helperId: amina.id,
      startedAt: new Date(daysAgo(4).getTime() + 6 * 60 * 1000),
      endsAt: new Date(daysAgo(4).getTime() + 21 * 60 * 1000),
      durationMinutes: 15,
      status: 'CLOSED',
      endedAt: new Date(daysAgo(4).getTime() + 19 * 60 * 1000),
      resolved: true,
      rating: 5,
      resolutionNote: 'LEFT JOIN puis COUNT(n.id) : les étudiants sans note sortent bien à zéro.',
    },
  });

  /* ── Historique : Linux demandé par Amina ────────────────── */
  const historySos3 = await prisma.sosRequest.create({
    data: {
      authorId: amina.id,
      title: 'Permission refusée sur un script bash exécutable',
      description:
        'Mon script se lance avec `bash script.sh` mais pas avec `./script.sh`. Je ne comprends pas la différence.',
      language: 'bash',
      urgency: 'LOW',
      status: 'RESOLVED',
      durationMinutes: 10,
      createdAt: daysAgo(6),
      expiresAt: new Date(daysAgo(6).getTime() + 45 * 60 * 1000),
      skills: { create: [{ skillId: skill('linux').id }] },
    },
  });

  const historySession3 = await prisma.helpSession.create({
    data: {
      sosId: historySos3.id,
      requesterId: amina.id,
      helperId: lea.id,
      startedAt: new Date(daysAgo(6).getTime() + 2 * 60 * 1000),
      endsAt: new Date(daysAgo(6).getTime() + 12 * 60 * 1000),
      durationMinutes: 10,
      status: 'CLOSED',
      endedAt: new Date(daysAgo(6).getTime() + 11 * 60 * 1000),
      resolved: true,
      rating: 4,
      resolutionNote: 'chmod +x manquait, et le shebang était absent. Compris !',
    },
  });

  await prisma.sessionMessage.createMany({
    data: [
      {
        sessionId: historySession1.id,
        senderId: yanis.id,
        type: 'TEXT',
        content: 'Mon total reste à zéro, je ne vois pas pourquoi.',
        sentAt: new Date(daysAgo(2).getTime() + 4 * 60 * 1000),
      },
      {
        sessionId: historySession1.id,
        senderId: amina.id,
        type: 'TEXT',
        content: 'Regarde où est placée l’initialisation de `total` : elle est dans la boucle.',
        sentAt: new Date(daysAgo(2).getTime() + 5 * 60 * 1000),
      },
      {
        sessionId: historySession2.id,
        senderId: nora.id,
        type: 'TEXT',
        content: 'Pourquoi les étudiants sans note ne sortent pas ?',
        sentAt: new Date(daysAgo(4).getTime() + 7 * 60 * 1000),
      },
      {
        sessionId: historySession2.id,
        senderId: amina.id,
        type: 'TEXT',
        content: 'Parce que le COUNT porte sur une colonne NULL. Utilise COUNT(n.id).',
        sentAt: new Date(daysAgo(4).getTime() + 8 * 60 * 1000),
      },
    ],
  });

  /* ── Journal de points ───────────────────────────────────── */
  await prisma.pointsLog.createMany({
    data: [
      { userId: amina.id, sessionId: historySession1.id, deltaPoints: 10, reason: 'SESSION_HELP', createdAt: daysAgo(2) },
      { userId: yanis.id, sessionId: historySession1.id, deltaPoints: 2, reason: 'SESSION_REQUEST', createdAt: daysAgo(2) },
      { userId: amina.id, sessionId: historySession2.id, deltaPoints: 10, reason: 'SESSION_HELP', createdAt: daysAgo(4) },
      { userId: nora.id, sessionId: historySession2.id, deltaPoints: 2, reason: 'SESSION_REQUEST', createdAt: daysAgo(4) },
      { userId: lea.id, sessionId: historySession3.id, deltaPoints: 10, reason: 'SESSION_HELP', createdAt: daysAgo(6) },
      { userId: amina.id, sessionId: historySession3.id, deltaPoints: 2, reason: 'SESSION_REQUEST', createdAt: daysAgo(6) },
    ],
  });

  /* ── Fiche personnelle & notifications ───────────────────── */
  await prisma.favorite.create({
    data: {
      userId: amina.id,
      sessionId: historySession2.id,
      title: 'LEFT JOIN + COUNT(colonne) pour garder les zéros',
      content:
        'LEFT JOIN notes n ON e.id = n.etudiant_id, puis COUNT(n.id) : les étudiants sans note restent dans le résultat avec 0.',
    },
  });

  await prisma.appNotification.createMany({
    data: [
      {
        userId: amina.id,
        type: 'WELCOME',
        title: 'Bienvenue sur SkillSwap',
        body: 'Trois SOS correspondent à tes compétences aujourd’hui. Ouvre l’œil !',
        read: false,
        createdAt: minutesAgo(20),
      },
      {
        userId: amina.id,
        type: 'SOS_ALERT',
        title: 'Un SOS pour toi',
        body: 'Yanis Thomas a besoin d’aide : « Besoin d’aide pour comprendre les boucles en Python ».',
        data: { sosId: yanisSos.id },
        read: false,
        createdAt: minutesAgo(8),
      },
      {
        userId: amina.id,
        type: 'SOS_ALERT',
        title: 'Un SOS pour toi',
        body: 'Léa Chen a besoin d’aide : « Sous-réseaux : je bloque sur le masque de 192.168.10.0/24 ».',
        data: { sosId: leaSos.id },
        read: false,
        createdAt: minutesAgo(12),
      },
      {
        userId: nora.id,
        type: 'SOS_ACCEPTED',
        title: 'Ton aide est acceptée !',
        body: 'Amina Mansouri t’attend dans la salle de session.',
        data: { sessionId: activeSession.id, sosId: activeSos.id },
        read: false,
        createdAt: minutesAgo(1),
      },
      {
        userId: samir.id,
        type: 'SOS_ALERT',
        title: 'Ton SOS est en ligne',
        body: 'Les aidants disponibles sur Python et IA viennent d’être prévenus.',
        data: { sosId: samirSos.id },
        read: true,
        createdAt: minutesAgo(18),
      },
    ],
  });

  await prisma.report.create({
    data: {
      reporterId: yanis.id,
      reportedUserId: samir.id,
      reason: 'SPAM',
      details: 'Message publicitaire reçu après une session (exemple de démonstration).',
      status: 'OPEN',
      createdAt: minutesAgo(120),
    },
  });

  console.log('\n✅ Seed terminé.');
  console.log('   Comptes de démonstration (mot de passe : Skillswap123!)');
  console.log('   • amina@skillswap.dev  — étudiante aidante, session active avec Nora');
  console.log('   • nora@skillswap.dev   — demandeuse du SOS SQL');
  console.log('   • yanis@skillswap.dev  — SOS Python ouvert');
  console.log('   • lea@skillswap.dev    — SOS Réseaux ouvert');
  console.log('   • admin@skillswap.dev  — modération / administration');
  console.log(`   • Session active : ${activeSession.id}`);
  console.log(`   • SOS ouverts : ${yanisSos.id}, ${leaSos.id}, ${samirSos.id}`);
  console.log(`   • Admin : ${admin.email}\n`);
}

main()
  .catch((error) => {
    console.error('❌ Seed impossible :', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
