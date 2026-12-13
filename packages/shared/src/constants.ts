/**
 * Constantes métier partagées entre l'API et l'application mobile.
 */

export const SESSION_DURATIONS = [10, 15] as const;
export type SessionDuration = (typeof SESSION_DURATIONS)[number];

export const DEFAULT_SESSION_DURATION = 15;
export const MAX_SKILLS_PER_SOS = 3;
export const MAX_SKILLS_PER_USER = 24;
export const SOS_TTL_MINUTES = 45;
export const EXTENSION_MINUTES = 5;
export const TIMER_WARNING_SECONDS = 120;

export const POINTS = {
  HELPER_RESOLVED: 10,
  HELPER_UNRESOLVED: 3,
  REQUESTER_CLOSED: 2,
  WELCOME: 0,
} as const;

export const SKILL_CATEGORIES = [
  'Langages',
  'Bases de données',
  'Réseaux',
  'Algorithmique',
  'Web & Mobile',
  'Systèmes',
  'Outils',
  'Sécurité',
  'Mathématiques',
  'Data & IA',
  'Design',
] as const;

export const PROFIENCY_LABELS: Record<string, string> = {
  BEGINNER: 'Débutant',
  INTERMEDIATE: 'Intermédiaire',
  ADVANCED: 'Avancé',
};

export const PROFICIENCY_LABELS = PROFIENCY_LABELS;

export const STATUS_LABELS = {
  OPEN: "En attente d'un coup de main",
  IN_PROGRESS: 'Session en cours',
  RESOLVED: 'Résolu',
  CANCELLED: 'Annulé',
  EXPIRED: 'Expiré',
} as const;

export const URGENCY_LABELS = {
  LOW: 'Je peux attendre',
  NORMAL: 'Dans la journée',
  HIGH: 'C’est urgent',
} as const;

export const REPORT_REASONS = [
  'INAPPROPRIATE',
  'SPAM',
  'HOMEWORK_DUMP',
  'NO_SHOW',
  'OTHER',
] as const;

export const REPORT_REASON_LABELS: Record<string, string> = {
  INAPPROPRIATE: 'Comportement inapproprié',
  SPAM: 'Spam ou sollicitation abusive',
  HOMEWORK_DUMP: 'Demande de devoir fait à ma place',
  NO_SHOW: 'Absence / session fantôme',
  OTHER: 'Autre',
};

export const SKILL_SEED = [
  { name: 'Python', slug: 'python', category: 'Langages', icon: 'code' },
  { name: 'Java', slug: 'java', category: 'Langages', icon: 'coffee' },
  { name: 'JavaScript', slug: 'javascript', category: 'Langages', icon: 'code' },
  { name: 'TypeScript', slug: 'typescript', category: 'Langages', icon: 'code' },
  { name: 'C', slug: 'c', category: 'Langages', icon: 'cpu' },
  { name: 'SQL', slug: 'sql', category: 'Bases de données', icon: 'database' },
  { name: 'PostgreSQL', slug: 'postgresql', category: 'Bases de données', icon: 'database' },
  { name: 'Modélisation BDD', slug: 'modelisation-bdd', category: 'Bases de données', icon: 'layers' },
  { name: 'Réseaux', slug: 'reseaux', category: 'Réseaux', icon: 'wifi' },
  { name: 'Linux', slug: 'linux', category: 'Systèmes', icon: 'terminal' },
  { name: 'Docker', slug: 'docker', category: 'Systèmes', icon: 'box' },
  { name: 'Git & GitHub', slug: 'git-github', category: 'Outils', icon: 'git-branch' },
  { name: 'Algorithmique', slug: 'algorithme', category: 'Algorithmique', icon: 'git-merge' },
  { name: 'Structures de données', slug: 'structures-de-donnees', category: 'Algorithmique', icon: 'grid' },
  { name: 'React Native', slug: 'react-native', category: 'Web & Mobile', icon: 'smartphone' },
  { name: 'React', slug: 'react', category: 'Web & Mobile', icon: 'layout' },
  { name: 'HTML / CSS', slug: 'html-css', category: 'Web & Mobile', icon: 'layout' },
  { name: 'API REST', slug: 'api-rest', category: 'Web & Mobile', icon: 'server' },
  { name: 'Sécurité', slug: 'securite', category: 'Sécurité', icon: 'shield' },
  { name: 'Mathématiques', slug: 'mathematiques', category: 'Mathématiques', icon: 'hash' },
  { name: 'Intelligence artificielle', slug: 'intelligence-artificielle', category: 'Data & IA', icon: 'cpu' },
  { name: 'UI / UX', slug: 'ui-ux', category: 'Design', icon: 'pen-tool' },
] as const;

export const POPULAR_SKILL_SLUGS = ['python', 'sql', 'reseaux', 'algorithme', 'react-native'];

export const BADGE_CATALOG = [
  {
    code: 'FIRST_HELP',
    label: 'Premier coup de main',
    description: 'Une première session d’entraide clôturée.',
    icon: 'trophy',
  },
  {
    code: 'HELPER_5',
    label: 'Copain fiable',
    description: 'Cinq camarades aidés — la confiance s’installe.',
    icon: 'heart',
  },
  {
    code: 'HELPER_10',
    label: 'Pilier de l’entraide',
    description: 'Dix sessions d’aide menées à bien.',
    icon: 'shield',
  },
  {
    code: 'SQL_FIXER',
    label: 'Dépanneur SQL',
    description: 'Trois jointures ou requêtes SQL débloquées.',
    icon: 'server',
  },
  {
    code: 'FAST_RESPONDER',
    label: 'Réactif',
    description: 'Trois prises en charge en moins de dix minutes.',
    icon: 'flash',
  },
  {
    code: 'PEDAGOGUE',
    label: 'Pédagogue',
    description: 'Une note moyenne d’au moins 4,5 / 5 sur cinq sessions.',
    icon: 'star',
  },
  {
    code: 'RECIPROCAL',
    label: 'Boucle vertueuse',
    description: 'Avoir été aidé et avoir aidé à son tour.',
    icon: 'repeat',
  },
] as const;

export type BadgeCode = (typeof BADGE_CATALOG)[number]['code'];

export const HELP_CHARTER = [
  {
    title: 'Poser une question précise',
    body: 'Un titre court, le message d’erreur exact et ce que tu as déjà tenté. On débloque plus vite avec du contexte.',
  },
  {
    title: 'Montrer, ne pas seulement décrire',
    body: 'Colle l’extrait de code concerné ou une capture de l’erreur. L’aidant doit pouvoir reproduire le blocage.',
  },
  {
    title: 'Respecter le temps de l’aidant',
    body: 'La session dure 10 à 15 minutes. Une seule prolongation de 5 minutes est possible, sur accord mutuel.',
  },
  {
    title: 'Comprendre, pas copier',
    body: 'SkillSwap sert à débloquer et à expliquer. Demander la réalisation complète d’un devoir est interdit.',
  },
  {
    title: 'Dire merci et clôturer',
    body: 'Un résumé en une phrase et une note rapide aident toute la communauté à progresser.',
  },
] as const;
