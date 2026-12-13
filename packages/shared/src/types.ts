export type Role = 'STUDENT' | 'MODERATOR' | 'ADMIN';
export type Proficiency = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type SosStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CANCELLED' | 'EXPIRED';
export type Urgency = 'LOW' | 'NORMAL' | 'HIGH';
export type SessionStatus = 'ACTIVE' | 'CLOSED';
export type MessageType = 'TEXT' | 'CODE' | 'IMAGE' | 'SYSTEM';
export type OfferStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export type ReportReason = 'INAPPROPRIATE' | 'SPAM' | 'HOMEWORK_DUMP' | 'NO_SHOW' | 'OTHER';
export type ReportStatus = 'OPEN' | 'REVIEWED' | 'DISMISSED';

export interface BadgeDto {
  code: string;
  label: string;
  description: string;
  icon: string;
  awardedAt?: string;
}

export interface SkillDto {
  id: string;
  name: string;
  slug: string;
  category: string;
  icon: string | null;
}

export interface UserSkillDto {
  skillId: string;
  proficiency: Proficiency;
  skill: SkillDto;
}

export interface UserSummaryDto {
  id: string;
  username: string;
  avatarUrl: string | null;
  studyLevel: string | null;
  studyField: string | null;
  pointsBalance: number;
  isAvailable: boolean;
  badges: BadgeDto[];
}

export interface UserDto extends UserSummaryDto {
  email: string;
  bio: string | null;
  role: Role;
  emailVerified: boolean;
  dnd: boolean;
  alertsPerHour: number;
  seekingSkills: string[];
  skills: UserSkillDto[];
  createdAt: string;
}

export interface AuthResponse {
  user: UserDto;
  accessToken: string;
  refreshToken: string;
}

export interface OfferDto {
  id: string;
  sosId: string;
  helper: UserSummaryDto;
  message: string | null;
  status: OfferStatus;
  createdAt: string;
}

export interface SosDto {
  id: string;
  title: string;
  description: string;
  codeSnippet: string | null;
  language: string | null;
  attachmentUrl: string | null;
  urgency: Urgency;
  status: SosStatus;
  durationMinutes: number;
  createdAt: string;
  expiresAt: string;
  author: UserSummaryDto;
  skills: SkillDto[];
  offerCount: number;
  myOffer: OfferDto | null;
  offers?: OfferDto[];
  sessionId: string | null;
}

export interface MessageDto {
  id: string;
  sessionId: string;
  type: MessageType;
  content: string | null;
  codeBlock: string | null;
  language: string | null;
  attachmentUrl: string | null;
  sentAt: string;
  sender: UserSummaryDto;
}

export interface SessionDto {
  id: string;
  sosId: string;
  sos: SosDto;
  requester: UserSummaryDto;
  helper: UserSummaryDto;
  startedAt: string;
  endsAt: string;
  durationMinutes: number;
  extended: boolean;
  extensionRequestedBy: string | null;
  extensionRequestedByName?: string | null;
  status: SessionStatus;
  endedAt: string | null;
  resolutionNote: string | null;
  rating: number | null;
  resolved: boolean | null;
  messages?: MessageDto[];
  messageCount?: number;
}

export interface UserStatsDto {
  pointsBalance: number;
  sessionsHelped: number;
  sessionsRequested: number;
  resolvedSessions: number;
  resolutionRate: number;
  averageRating: number | null;
  ratingCount: number;
  totalMinutes: number;
  badges: BadgeDto[];
  topSkills: Array<{ skill: SkillDto; count: number }>;
}

export interface ReportDto {
  id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
  reporter: UserSummaryDto;
  reportedUser: UserSummaryDto | null;
  sosId: string | null;
  sessionId: string | null;
}

export interface NotificationDto {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  read: boolean;
  createdAt: string;
}

export interface AdminStatsDto {
  users: number;
  availableUsers: number;
  openSos: number;
  sessionsToday: number;
  closedSessions: number;
  resolutionRate: number;
  medianTakeoverMinutes: number | null;
  reportsOpen: number;
  topSkills: Array<{ skill: SkillDto; count: number }>;
  daily: Array<{ date: string; sos: number; sessions: number }>;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    issues?: Array<{ path: string; message: string }>;
  };
}

/** Payloads temps réel (Socket.io). */
export interface PresenceUpdatePayload {
  userId: string;
  isAvailable: boolean;
  online: boolean;
}

export interface SosOfferPayload {
  sosId: string;
  offer: OfferDto;
}

export interface SosAcceptedPayload {
  sosId: string;
  sessionId: string;
  session: SessionDto;
}

export interface SessionTimerPayload {
  sessionId: string;
  endsAt: string;
  remainingSeconds: number;
  extended: boolean;
}

export interface SessionExtendRequestedPayload {
  sessionId: string;
  requestedBy: string;
  requestedByName: string;
}

export interface SessionClosedPayload {
  sessionId: string;
  session: SessionDto;
}

export interface TypingPayload {
  sessionId: string;
  userId: string;
  username: string;
  isTyping: boolean;
}

export interface ServerToClientEvents {
  'presence:update': (payload: PresenceUpdatePayload) => void;
  'sos:created': (sos: SosDto) => void;
  'sos:offer': (payload: SosOfferPayload) => void;
  'sos:accepted': (payload: SosAcceptedPayload) => void;
  'sos:expired': (payload: { sosId: string }) => void;
  'session:message': (message: MessageDto) => void;
  'session:timer_sync': (payload: SessionTimerPayload) => void;
  'session:warning': (payload: { sessionId: string; remainingSeconds: number }) => void;
  'session:extend_requested': (payload: SessionExtendRequestedPayload) => void;
  'session:closed': (payload: SessionClosedPayload) => void;
  'session:typing': (payload: TypingPayload) => void;
  'notification:new': (notification: NotificationDto) => void;
}

export interface ClientToServerEvents {
  'session:join': (payload: { sessionId: string }, ack?: (ok: boolean) => void) => void;
  'session:leave': (payload: { sessionId: string }) => void;
  'session:typing': (payload: { sessionId: string; isTyping: boolean }) => void;
}
