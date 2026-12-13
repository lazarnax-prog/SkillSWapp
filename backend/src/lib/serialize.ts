import type { Prisma } from '@prisma/client';
import type {
  BadgeDto,
  MessageDto,
  NotificationDto,
  OfferDto,
  ReportDto,
  SessionDto,
  SkillDto,
  SosDto,
  UserDto,
  UserSkillDto,
  UserSummaryDto,
} from '@skillswap/shared';

export const userSummarySelect = {
  id: true,
  username: true,
  avatarUrl: true,
  studyLevel: true,
  studyField: true,
  pointsBalance: true,
  isAvailable: true,
  badges: {
    include: { badge: true },
    orderBy: { awardedAt: 'desc' },
  },
} satisfies Prisma.UserSelect;

type UserSummaryPayload = Prisma.UserGetPayload<{ select: typeof userSummarySelect }>;

export const userFullSelect = {
  ...userSummarySelect,
  email: true,
  bio: true,
  role: true,
  emailVerified: true,
  dnd: true,
  alertsPerHour: true,
  seekingSkills: true,
  createdAt: true,
  skills: {
    include: { skill: true },
    orderBy: { proficiency: 'desc' },
  },
} satisfies Prisma.UserSelect;

type UserFullPayload = Prisma.UserGetPayload<{ select: typeof userFullSelect }>;

export function serializeBadge(userBadge: UserSummaryPayload['badges'][number]): BadgeDto {
  return {
    code: userBadge.badge.code,
    label: userBadge.badge.label,
    description: userBadge.badge.description,
    icon: userBadge.badge.icon,
    awardedAt: userBadge.awardedAt.toISOString(),
  };
}

export function serializeSkill(skill: {
  id: string;
  name: string;
  slug: string;
  category: string;
  icon: string | null;
}): SkillDto {
  return {
    id: skill.id,
    name: skill.name,
    slug: skill.slug,
    category: skill.category,
    icon: skill.icon,
  };
}

export function serializeUserSkill(userSkill: {
  proficiency: string;
  skill: { id: string; name: string; slug: string; category: string; icon: string | null };
}): UserSkillDto {
  return {
    skillId: userSkill.skill.id,
    proficiency: userSkill.proficiency as UserSkillDto['proficiency'],
    skill: serializeSkill(userSkill.skill),
  };
}

export function serializeUserSummary(user: UserSummaryPayload): UserSummaryDto {
  return {
    id: user.id,
    username: user.username,
    avatarUrl: user.avatarUrl,
    studyLevel: user.studyLevel,
    studyField: user.studyField,
    pointsBalance: user.pointsBalance,
    isAvailable: user.isAvailable,
    badges: user.badges.map(serializeBadge),
  };
}

export function serializeUser(user: UserFullPayload): UserDto {
  return {
    ...serializeUserSummary(user),
    email: user.email,
    bio: user.bio,
    role: user.role,
    emailVerified: user.emailVerified,
    dnd: user.dnd,
    alertsPerHour: user.alertsPerHour,
    seekingSkills: user.seekingSkills,
    skills: user.skills.map(serializeUserSkill),
    createdAt: user.createdAt.toISOString(),
  };
}

/* ───────────────────────────── SOS ───────────────────────────── */

export function sosListInclude(currentUserId: string) {
  return {
    author: { select: userSummarySelect },
    skills: { include: { skill: true } },
    session: { select: { id: true } },
    _count: { select: { offers: true } },
    offers: {
      where: { helperId: currentUserId },
      include: { helper: { select: userSummarySelect } },
    },
  } satisfies Prisma.SosRequestInclude;
}

export const sosDetailInclude = {
  author: { select: userSummarySelect },
  skills: { include: { skill: true } },
  session: { select: { id: true } },
  offers: {
    include: { helper: { select: userSummarySelect } },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.SosRequestInclude;

type SosListPayload = Prisma.SosRequestGetPayload<{ include: ReturnType<typeof sosListInclude> }>;
type SosDetailPayload = Prisma.SosRequestGetPayload<{ include: typeof sosDetailInclude }>;

type SosBase = SosListPayload | SosDetailPayload;

function serializeSosBase(sos: SosBase): Omit<SosDto, 'offerCount' | 'myOffer' | 'offers'> {
  return {
    id: sos.id,
    title: sos.title,
    description: sos.description,
    codeSnippet: sos.codeSnippet,
    language: sos.language,
    attachmentUrl: sos.attachmentUrl,
    urgency: sos.urgency,
    status: sos.status,
    durationMinutes: sos.durationMinutes,
    createdAt: sos.createdAt.toISOString(),
    expiresAt: sos.expiresAt.toISOString(),
    author: serializeUserSummary(sos.author),
    skills: sos.skills.map((entry) => serializeSkill(entry.skill)),
    sessionId: sos.session?.id ?? null,
  };
}

export function serializeOffer(offer: {
  id: string;
  sosId: string;
  message: string | null;
  status: string;
  createdAt: Date;
  helper: UserSummaryPayload;
}): OfferDto {
  return {
    id: offer.id,
    sosId: offer.sosId,
    helper: serializeUserSummary(offer.helper),
    message: offer.message,
    status: offer.status as OfferDto['status'],
    createdAt: offer.createdAt.toISOString(),
  };
}

export function serializeSosList(sos: SosListPayload): SosDto {
  const myOffer = sos.offers[0] ?? null;
  return {
    ...serializeSosBase(sos),
    offerCount: sos._count.offers,
    myOffer: myOffer ? serializeOffer(myOffer) : null,
  };
}

export function serializeSosDetail(sos: SosDetailPayload, currentUserId?: string): SosDto {
  const myOffer = currentUserId
    ? (sos.offers.find((offer) => offer.helper.id === currentUserId) ?? null)
    : null;
  return {
    ...serializeSosBase(sos),
    offerCount: sos.offers.length,
    myOffer: myOffer ? serializeOffer(myOffer) : null,
    offers: sos.offers.map(serializeOffer),
  };
}

/* ─────────────────────────── SESSIONS ─────────────────────────── */

const sessionBaseInclude = {
  sos: {
    include: {
      author: { select: userSummarySelect },
      skills: { include: { skill: true } },
    },
  },
  requester: { select: userSummarySelect },
  helper: { select: userSummarySelect },
} satisfies Prisma.HelpSessionInclude;

export const sessionWithMessagesInclude = {
  ...sessionBaseInclude,
  messages: {
    include: { sender: { select: userSummarySelect } },
    orderBy: { sentAt: 'asc' as const },
  },
} satisfies Prisma.HelpSessionInclude;

export const sessionListInclude = {
  ...sessionBaseInclude,
  _count: { select: { messages: true } },
} satisfies Prisma.HelpSessionInclude;

export function sessionInclude(withMessages?: true): typeof sessionWithMessagesInclude;
export function sessionInclude(withMessages: false): typeof sessionListInclude;
export function sessionInclude(withMessages = true) {
  return withMessages ? sessionWithMessagesInclude : sessionListInclude;
}

export type SessionWithMessages = Prisma.HelpSessionGetPayload<{
  include: typeof sessionWithMessagesInclude;
}>;

type SessionListPayload = Prisma.HelpSessionGetPayload<{
  include: typeof sessionListInclude;
}>;

type SessionPayload = SessionWithMessages | SessionListPayload;

export function serializeMessage(message: {
  id: string;
  sessionId: string;
  type: string;
  content: string | null;
  codeBlock: string | null;
  language: string | null;
  attachmentUrl: string | null;
  sentAt: Date;
  sender: UserSummaryPayload;
}): MessageDto {
  return {
    id: message.id,
    sessionId: message.sessionId,
    type: message.type as MessageDto['type'],
    content: message.content,
    codeBlock: message.codeBlock,
    language: message.language,
    attachmentUrl: message.attachmentUrl,
    sentAt: message.sentAt.toISOString(),
    sender: serializeUserSummary(message.sender),
  };
}

export function serializeSession(session: SessionPayload): SessionDto {
  const extensionRequestedByName = session.extensionRequestedBy
    ? session.extensionRequestedBy === session.requester.id
      ? session.requester.username
      : session.extensionRequestedBy === session.helper.id
        ? session.helper.username
        : null
    : null;

  const nestedSos: SosDto = {
    id: session.sos.id,
    title: session.sos.title,
    description: session.sos.description,
    codeSnippet: session.sos.codeSnippet,
    language: session.sos.language,
    attachmentUrl: session.sos.attachmentUrl,
    urgency: session.sos.urgency,
    status: session.sos.status,
    durationMinutes: session.sos.durationMinutes,
    createdAt: session.sos.createdAt.toISOString(),
    expiresAt: session.sos.expiresAt.toISOString(),
    author: serializeUserSummary(session.sos.author),
    skills: session.sos.skills.map((entry) => serializeSkill(entry.skill)),
    offerCount: 0,
    myOffer: null,
    sessionId: session.id,
  };

  const base: SessionDto = {
    id: session.id,
    sosId: session.sosId,
    sos: nestedSos,
    requester: serializeUserSummary(session.requester),
    helper: serializeUserSummary(session.helper),
    startedAt: session.startedAt.toISOString(),
    endsAt: session.endsAt.toISOString(),
    durationMinutes: session.durationMinutes,
    extended: session.extended,
    extensionRequestedBy: session.extensionRequestedBy,
    extensionRequestedByName,
    status: session.status,
    endedAt: session.endedAt ? session.endedAt.toISOString() : null,
    resolutionNote: session.resolutionNote,
    rating: session.rating,
    resolved: session.resolved,
  };

  if ('messages' in session && Array.isArray(session.messages)) {
    base.messages = session.messages.map(serializeMessage);
    base.messageCount = session.messages.length;
  } else if ('_count' in session && session._count) {
    base.messageCount = session._count.messages;
  }

  return base;
}

export function serializeNotification(notification: {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Prisma.JsonValue | null;
  read: boolean;
  createdAt: Date;
}): NotificationDto {
  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    data:
      notification.data && typeof notification.data === 'object' && !Array.isArray(notification.data)
        ? (notification.data as Record<string, unknown>)
        : null,
    read: notification.read,
    createdAt: notification.createdAt.toISOString(),
  };
}

/* ─────────────────────────── SIGNALEMENTS ─────────────────────────── */

export const reportInclude = {
  reporter: { select: userSummarySelect },
  reportedUser: { select: userSummarySelect },
} satisfies Prisma.ReportInclude;

type ReportPayload = Prisma.ReportGetPayload<{ include: typeof reportInclude }>;

export function serializeReport(report: ReportPayload): ReportDto {
  return {
    id: report.id,
    reason: report.reason,
    details: report.details,
    status: report.status,
    createdAt: report.createdAt.toISOString(),
    reporter: serializeUserSummary(report.reporter),
    reportedUser: report.reportedUser ? serializeUserSummary(report.reportedUser) : null,
    sosId: report.sosId,
    sessionId: report.sessionId,
  };
}
