import { z } from 'zod';

export const roleSchema = z.enum(['STUDENT', 'MODERATOR', 'ADMIN']);
export const proficiencySchema = z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']);
export const sosStatusSchema = z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED', 'EXPIRED']);
export const urgencySchema = z.enum(['LOW', 'NORMAL', 'HIGH']);
export const sessionStatusSchema = z.enum(['ACTIVE', 'CLOSED']);
export const messageTypeSchema = z.enum(['TEXT', 'CODE', 'IMAGE', 'SYSTEM']);
export const offerStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'DECLINED']);
export const reportReasonSchema = z.enum([
  'INAPPROPRIATE',
  'SPAM',
  'HOMEWORK_DUMP',
  'NO_SHOW',
  'OTHER',
]);
export const reportStatusSchema = z.enum(['OPEN', 'REVIEWED', 'DISMISSED']);

const passwordSchema = z
  .string()
  .min(8, 'Le mot de passe doit contenir au moins 8 caractères.')
  .max(72, 'Le mot de passe ne peut pas dépasser 72 caractères.')
  .regex(/[A-Za-z]/, 'Ajoute au moins une lettre.')
  .regex(/[0-9]/, 'Ajoute au moins un chiffre.');

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Le prénom ou pseudo doit contenir au moins 3 caractères.')
    .max(30, '30 caractères maximum.')
    .regex(/^[\p{L}0-9 ._-]+$/u, 'Lettres, chiffres, espaces, points et tirets uniquement.'),
  email: z.email('Adresse e-mail invalide.'),
  password: passwordSchema,
  studyLevel: z.string().trim().max(60).optional(),
  studyField: z.string().trim().max(90).optional(),
});

export const loginSchema = z.object({
  email: z.email('Adresse e-mail invalide.'),
  password: z.string().min(1, 'Renseigne ton mot de passe.'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10, 'Jeton de rafraîchissement manquant.'),
});

export const forgotPasswordSchema = z.object({
  email: z.email('Adresse e-mail invalide.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10),
});

export const updateProfileSchema = z
  .object({
    username: z.string().trim().min(3).max(30).optional(),
    bio: z.string().trim().max(280, '280 caractères maximum.').optional(),
    studyLevel: z.string().trim().max(60).optional(),
    studyField: z.string().trim().max(90).optional(),
    avatarUrl: z.url('URL d’avatar invalide.').or(z.literal('')).optional(),
    seekingSkills: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
    pushToken: z.string().max(255).optional(),
    dnd: z.boolean().optional(),
    alertsPerHour: z.number().int().min(0).max(20).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Aucune modification fournie.',
  });

export const availabilitySchema = z.object({
  isAvailable: z.boolean(),
});

export const userSkillsSchema = z
  .object({
    skills: z
      .array(
        z.object({
          skillId: z.uuid('Compétence invalide.'),
          proficiency: proficiencySchema,
        }),
      )
      .max(24, '24 compétences maximum.')
      .refine((skills) => new Set(skills.map((skill) => skill.skillId)).size === skills.length, {
        message: 'Une compétence est présente plusieurs fois.',
      }),
  })
  .strict();

export const createSosSchema = z.object({
  title: z
    .string()
    .trim()
    .min(8, 'Le titre doit être un peu plus précis (8 caractères minimum).')
    .max(90, '90 caractères maximum.'),
  description: z
    .string()
    .trim()
    .min(20, 'Décris ton blocage en quelques mots (20 caractères minimum).')
    .max(1200, '1200 caractères maximum.'),
  skillIds: z
    .array(z.uuid('Compétence invalide.'))
    .min(1, 'Choisis au moins une compétence.')
    .max(3, 'Choisis 3 compétences maximum.')
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'Une compétence est présente plusieurs fois.',
    }),
  urgency: urgencySchema.default('NORMAL'),
  durationMinutes: z.union([z.literal(10), z.literal(15)]).default(15),
  codeSnippet: z.string().trim().max(6000, 'Extrait de code trop long.').optional(),
  language: z.string().trim().max(30).optional(),
  attachmentUrl: z.string().trim().max(500).optional(),
});

export const listSosQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  skill: z.string().trim().max(60).optional(),
  status: sosStatusSchema.or(z.literal('all')).default('OPEN'),
  sort: z.enum(['recent', 'urgent']).default('recent'),
  mine: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  matched: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createOfferSchema = z.object({
  message: z.string().trim().max(280, '280 caractères maximum.').optional(),
});

export const acceptOfferSchema = z.object({
  offerId: z.uuid('Proposition invalide.'),
});

export const sendSessionMessageSchema = z
  .object({
    type: z.enum(['TEXT', 'CODE', 'IMAGE']).default('TEXT'),
    content: z.string().trim().max(2000, 'Message trop long.').optional(),
    codeBlock: z.string().trim().max(6000, 'Extrait de code trop long.').optional(),
    language: z.string().trim().max(30).optional(),
    attachmentUrl: z.string().trim().max(500).optional(),
  })
  .refine((data) => (data.type === 'CODE' ? Boolean(data.codeBlock) : Boolean(data.content)), {
    message: 'Le message est vide.',
  });

export const closeSessionSchema = z.object({
  resolved: z.boolean(),
  resolutionNote: z.string().trim().max(500, '500 caractères maximum.').optional(),
  rating: z.number().int().min(1).max(5).optional(),
});

export const rateSessionSchema = z.object({
  rating: z.number().int().min(1).max(5, 'Note entre 1 et 5.'),
  resolutionNote: z.string().trim().max(500).optional(),
});

export const reportSchema = z
  .object({
    reason: reportReasonSchema,
    details: z.string().trim().max(600, '600 caractères maximum.').optional(),
    reportedUserId: z.uuid().optional(),
    sosId: z.uuid().optional(),
    sessionId: z.uuid().optional(),
  })
  .refine(
    (data) => Boolean(data.reportedUserId || data.sosId || data.sessionId),
    'Précise l’élément signalé.',
  );

export const adminSkillSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Slug en minuscules, chiffres et tirets uniquement.')
    .optional(),
  category: z.string().trim().min(2).max(60),
  icon: z.string().trim().max(40).optional(),
});

export const adminSkillUpdateSchema = adminSkillSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'Aucune modification fournie.',
);

export const adminReportSchema = z.object({
  status: reportStatusSchema,
});

export const adminSuspendSchema = z.object({
  isSuspended: z.boolean(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreateSosInput = z.infer<typeof createSosSchema>;
export type ListSosQuery = z.infer<typeof listSosQuerySchema>;
export type SendSessionMessageInput = z.infer<typeof sendSessionMessageSchema>;
export type CloseSessionInput = z.infer<typeof closeSessionSchema>;
export type ReportInput = z.infer<typeof reportSchema>;
