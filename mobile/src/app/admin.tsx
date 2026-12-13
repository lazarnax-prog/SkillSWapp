import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminStatsDto,
  Paginated,
  ReportDto,
  UserSummaryDto,
} from '@skillswap/shared';
import { REPORT_REASON_LABELS, formatDateTime, timeAgo } from '@skillswap/shared';
import { colors, radii, shadows, spacing } from '../theme';
import {
  AppText,
  Avatar,
  Button,
  EmptyState,
  Field,
  Pill,
  Screen,
  ScreenHeader,
  useToast,
} from '../components/ui';
import { SectionLabel } from '../components/SectionLabel';
import { api, buildQuery, ApiError } from '../lib/api';
import { useAuth } from '../store/auth';

type Tab = 'stats' | 'reports' | 'users';
type ReportFilter = 'OPEN' | 'REVIEWED' | 'DISMISSED' | 'ALL';

interface AdminUserDto extends UserSummaryDto {
  email: string;
  role: 'STUDENT' | 'MODERATOR' | 'ADMIN';
  isSuspended: boolean;
  emailVerified: boolean;
  createdAt: string;
}

const reportStatusVariant: Record<
  ReportDto['status'],
  'warning' | 'success' | 'muted'
> = {
  OPEN: 'warning',
  REVIEWED: 'success',
  DISMISSED: 'muted',
};

export default function AdminScreen() {
  const user = useAuth((state) => state.user);
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<Tab>('stats');
  const [reportFilter, setReportFilter] = useState<ReportFilter>('OPEN');
  const [userSearch, setUserSearch] = useState('');
  const [userSearchTerm, setUserSearchTerm] = useState('');

  const isModerator = user?.role === 'ADMIN' || user?.role === 'MODERATOR';

  const statsQuery = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => api.get<AdminStatsDto>('/admin/stats'),
    enabled: isModerator,
  });

  const reportsQuery = useQuery({
    queryKey: ['admin', 'reports', reportFilter],
    queryFn: () =>
      api.get<Paginated<ReportDto>>(
        `/admin/reports${buildQuery({ status: reportFilter, limit: 30 })}`,
      ),
    enabled: isModerator,
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', userSearchTerm],
    queryFn: () =>
      api.get<Paginated<AdminUserDto>>(
        `/admin/users${buildQuery({ q: userSearchTerm || undefined, limit: 30 })}`,
      ),
    enabled: isModerator,
  });

  const reportMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReportDto['status'] }) =>
      api.patch<ReportDto>(`/admin/reports/${id}`, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      showToast('Signalement mis à jour.', 'success');
    },
    onError: (error) =>
      showToast(
        error instanceof ApiError ? error.message : 'Mise à jour impossible.',
        'error',
      ),
  });

  const suspendMut = useMutation({
    mutationFn: ({ id, isSuspended }: { id: string; isSuspended: boolean }) =>
      api.patch<{ id: string; username: string; isSuspended: boolean }>(
        `/admin/users/${id}/suspend`,
        { isSuspended },
      ),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      showToast(
        updated.isSuspended
          ? `${updated.username} est suspendu.`
          : `${updated.username} est réactivé.`,
        'success',
      );
    },
    onError: (error) =>
      showToast(
        error instanceof ApiError ? error.message : 'Action impossible.',
        'error',
      ),
  });

  if (!isModerator) {
    return (
      <Screen>
        <ScreenHeader title="Administration" />
        <EmptyState
          icon="shield-outline"
          title="Accès réservé"
          body="Cet espace est réservé aux modérateurs et administrateurs de SkillSwap."
          actionLabel="Retour"
          onAction={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </Screen>
    );
  }

  const confirmSuspend = (entry: AdminUserDto) => {
    const next = !entry.isSuspended;
    const run = () => suspendMut.mutate({ id: entry.id, isSuspended: next });
    if (Platform.OS === 'web') {
      run();
      return;
    }
    Alert.alert(
      next ? 'Suspendre ce compte ?' : 'Réactiver ce compte ?',
      next
        ? `${entry.username} ne pourra plus se connecter ni publier de SOS.`
        : `${entry.username} pourra de nouveau utiliser SkillSwap.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: next ? 'Suspendre' : 'Réactiver',
          style: next ? 'destructive' : 'default',
          onPress: run,
        },
      ],
    );
  };

  const runUserSearch = () => setUserSearchTerm(userSearch.trim());

  const stats = statsQuery.data;

  return (
    <Screen
      onRefresh={() => {
        void statsQuery.refetch();
        void reportsQuery.refetch();
        void usersQuery.refetch();
      }}
      refreshing={
        statsQuery.isRefetching || reportsQuery.isRefetching || usersQuery.isRefetching
      }
    >
      <ScreenHeader
        title="Administration"
        subtitle={user?.role === 'ADMIN' ? 'Vue administrateur' : 'Vue modérateur'}
      />

      <View style={styles.segments}>
        {(
          [
            { key: 'stats', label: 'Aperçu' },
            { key: 'reports', label: 'Signalements' },
            { key: 'users', label: 'Utilisateurs' },
          ] as const
        ).map((segment) => {
          const active = tab === segment.key;
          return (
            <Pressable
              key={segment.key}
              onPress={() => setTab(segment.key)}
              style={[styles.segment, active && styles.segmentActive]}
            >
              <AppText
                variant="caption"
                color={active ? colors.surface : colors.muted}
                style={styles.segmentText}
              >
                {segment.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {tab === 'stats' ? (
        statsQuery.isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.ink} />
          </View>
        ) : statsQuery.isError || !stats ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Indicateurs indisponibles"
            body="Impossible de charger le tableau de bord."
            actionLabel="Réessayer"
            onAction={() => void statsQuery.refetch()}
          />
        ) : (
          <View style={styles.tabContent}>
            <View style={styles.statsGrid}>
              {[
                { label: 'SOS ouverts', value: String(stats.openSos), icon: 'flash-outline' as const },
                {
                  label: 'Sessions aujourd’hui',
                  value: String(stats.sessionsToday),
                  icon: 'chatbubbles-outline' as const,
                },
                {
                  label: 'Taux de résolution',
                  value: `${stats.resolutionRate}%`,
                  icon: 'checkmark-circle-outline' as const,
                },
                {
                  label: 'Signalements ouverts',
                  value: String(stats.reportsOpen),
                  icon: 'flag-outline' as const,
                },
                { label: 'Membres', value: String(stats.users), icon: 'people-outline' as const },
                {
                  label: 'Disponibles',
                  value: String(stats.availableUsers),
                  icon: 'radio-outline' as const,
                },
              ].map((item) => (
                <View key={item.label} style={styles.statCard}>
                  <Ionicons name={item.icon} size={16} color={colors.muted} />
                  <AppText style={styles.statValue}>{item.value}</AppText>
                  <AppText variant="micro" color={colors.muted} style={styles.statLabel}>
                    {item.label}
                  </AppText>
                </View>
              ))}
            </View>

            <View style={styles.medianCard}>
              <View style={styles.medianIcon}>
                <Ionicons name="stopwatch-outline" size={18} color={colors.ink} />
              </View>
              <View style={styles.medianText}>
                <AppText variant="label">Délai médian de prise en charge</AppText>
                <AppText variant="micro" color={colors.muted}>
                  Entre la publication d’un SOS et le démarrage de la session.
                </AppText>
              </View>
              <AppText style={styles.medianValue}>
                {stats.medianTakeoverMinutes === null
                  ? '—'
                  : `${stats.medianTakeoverMinutes} min`}
              </AppText>
            </View>

            <SectionLabel label="Activité des 7 derniers jours" style={styles.section} />
            <View style={styles.chart}>
              {stats.daily.map((day) => {
                const max = Math.max(1, ...stats.daily.map((entry) => Math.max(entry.sos, entry.sessions)));
                return (
                  <View key={day.date} style={styles.chartColumn}>
                    <View style={styles.bars}>
                      <View
                        style={[
                          styles.bar,
                          {
                            height: Math.max(3, (day.sos / max) * 64),
                            backgroundColor: colors.ink,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.bar,
                          {
                            height: Math.max(3, (day.sessions / max) * 64),
                            backgroundColor: colors.borderStrong,
                          },
                        ]}
                      />
                    </View>
                    <AppText variant="micro" color={colors.muted} style={styles.chartLabel}>
                      {new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' }).format(
                        new Date(`${day.date}T12:00:00`),
                      )}
                    </AppText>
                  </View>
                );
              })}
            </View>
            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.ink }]} />
                <AppText variant="micro" color={colors.muted}>
                  SOS publiés
                </AppText>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.borderStrong }]} />
                <AppText variant="micro" color={colors.muted}>
                  Sessions démarrées
                </AppText>
              </View>
            </View>

            {stats.topSkills.length > 0 ? (
              <>
                <SectionLabel label="Compétences les plus demandées" style={styles.section} />
                <View style={styles.topSkills}>
                  {stats.topSkills.map((entry, index) => (
                    <View key={entry.skill.id} style={styles.topSkillRow}>
                      <AppText style={styles.topSkillIndex}>
                        {String(index + 1).padStart(2, '0')}
                      </AppText>
                      <AppText variant="bodyStrong" style={styles.topSkillName}>
                        {entry.skill.name}
                      </AppText>
                      <Pill label={`${entry.count}`} variant="muted" />
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </View>
        )
      ) : tab === 'reports' ? (
        <View style={styles.tabContent}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
          >
            {(
              [
                { key: 'OPEN', label: 'À traiter' },
                { key: 'REVIEWED', label: 'Traités' },
                { key: 'DISMISSED', label: 'Classés' },
                { key: 'ALL', label: 'Tous' },
              ] as const
            ).map((filter) => {
              const active = reportFilter === filter.key;
              return (
                <Pressable
                  key={filter.key}
                  onPress={() => setReportFilter(filter.key)}
                  style={[styles.filter, active && styles.filterActive]}
                >
                  <AppText
                    variant="caption"
                    color={active ? colors.surface : colors.inkSoft}
                    style={styles.filterText}
                  >
                    {filter.label}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          {reportsQuery.isLoading ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.ink} />
            </View>
          ) : reportsQuery.isError ? (
            <EmptyState
              icon="cloud-offline-outline"
              title="Impossible de charger les signalements"
              actionLabel="Réessayer"
              onAction={() => void reportsQuery.refetch()}
            />
          ) : (reportsQuery.data?.items ?? []).length === 0 ? (
            <EmptyState
              icon="shield-checkmark-outline"
              title="Aucun signalement"
              body={
                reportFilter === 'OPEN'
                  ? 'Rien à traiter pour l’instant. La communauté se tient bien.'
                  : 'Aucun signalement dans cette catégorie.'
              }
            />
          ) : (
            <View style={styles.list}>
              {(reportsQuery.data?.items ?? []).map((report) => (
                <View key={report.id} style={styles.reportCard}>
                  <View style={styles.reportTop}>
                    <Pill
                      label={REPORT_REASON_LABELS[report.reason] ?? report.reason}
                      variant="default"
                    />
                    <Pill
                      label={
                        report.status === 'OPEN'
                          ? 'À traiter'
                          : report.status === 'REVIEWED'
                            ? 'Traité'
                            : 'Classé'
                      }
                      variant={reportStatusVariant[report.status]}
                    />
                  </View>
                  <View style={styles.reportPeople}>
                    <Avatar
                      name={report.reporter.username}
                      uri={report.reporter.avatarUrl}
                      size={28}
                    />
                    <AppText variant="micro" color={colors.muted}>
                      {report.reporter.username} · {timeAgo(report.createdAt)}
                    </AppText>
                  </View>
                  {report.reportedUser ? (
                    <Pressable
                      onPress={() => router.push(`/utilisateur/${report.reportedUser?.id}`)}
                      style={styles.reportedRow}
                    >
                      <Ionicons name="person-outline" size={14} color={colors.inkSoft} />
                      <AppText variant="caption" color={colors.inkSoft}>
                        Mis en cause : {report.reportedUser.username}
                      </AppText>
                      <Ionicons name="chevron-forward" size={13} color={colors.mutedSoft} />
                    </Pressable>
                  ) : null}
                  {report.sosId ? (
                    <Pressable
                      onPress={() => router.push(`/sos/${report.sosId}`)}
                      style={styles.reportedRow}
                    >
                      <Ionicons name="flash-outline" size={14} color={colors.inkSoft} />
                      <AppText variant="caption" color={colors.inkSoft}>
                        SOS concerné
                      </AppText>
                      <Ionicons name="chevron-forward" size={13} color={colors.mutedSoft} />
                    </Pressable>
                  ) : null}
                  {report.details ? (
                    <AppText variant="body" color={colors.inkSoft} style={styles.reportDetails}>
                      « {report.details} »
                    </AppText>
                  ) : null}
                  {report.status === 'OPEN' ? (
                    <View style={styles.reportActions}>
                      <View style={styles.reportAction}>
                        <Button
                          label="Marquer traité"
                          size="sm"
                          icon="checkmark"
                          onPress={() =>
                            reportMut.mutate({ id: report.id, status: 'REVIEWED' })
                          }
                          loading={reportMut.isPending}
                        />
                      </View>
                      <View style={styles.reportAction}>
                        <Button
                          label="Classer"
                          size="sm"
                          variant="secondary"
                          onPress={() =>
                            reportMut.mutate({ id: report.id, status: 'DISMISSED' })
                          }
                          disabled={reportMut.isPending}
                        />
                      </View>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </View>
      ) : (
        <View style={styles.tabContent}>
          <View style={styles.searchRow}>
            <View style={styles.searchField}>
              <Field
                placeholder="Nom ou e-mail…"
                icon="search-outline"
                value={userSearch}
                onChangeText={setUserSearch}
                autoCapitalize="none"
                returnKeyType="search"
                onSubmitEditing={runUserSearch}
              />
            </View>
            <Pressable onPress={runUserSearch} style={styles.searchButton}>
              <Ionicons name="arrow-forward" size={17} color={colors.surface} />
            </Pressable>
          </View>

          {usersQuery.isLoading ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.ink} />
            </View>
          ) : usersQuery.isError ? (
            <EmptyState
              icon="cloud-offline-outline"
              title="Impossible de charger les membres"
              actionLabel="Réessayer"
              onAction={() => void usersQuery.refetch()}
            />
          ) : (usersQuery.data?.items ?? []).length === 0 ? (
            <EmptyState icon="people-outline" title="Aucun membre trouvé" />
          ) : (
            <View style={styles.list}>
              {(usersQuery.data?.items ?? []).map((entry) => (
                <View key={entry.id} style={styles.userCard}>
                  <View style={styles.userTop}>
                    <Avatar
                      name={entry.username}
                      uri={entry.avatarUrl}
                      size={40}
                      online={entry.isAvailable}
                    />
                    <View style={styles.userText}>
                      <View style={styles.userNameRow}>
                        <AppText variant="label" numberOfLines={1} style={styles.userName}>
                          {entry.username}
                        </AppText>
                        {entry.role !== 'STUDENT' ? (
                          <Pill
                            label={entry.role === 'ADMIN' ? 'Admin' : 'Modo'}
                            variant="dark"
                          />
                        ) : null}
                        {entry.isSuspended ? <Pill label="Suspendu" variant="danger" /> : null}
                      </View>
                      <AppText variant="micro" color={colors.muted} numberOfLines={1}>
                        {entry.email}
                      </AppText>
                      <AppText variant="micro" color={colors.mutedSoft}>
                        {entry.pointsBalance} pts · inscrit le {formatDateTime(entry.createdAt)}
                      </AppText>
                    </View>
                  </View>
                  <View style={styles.userActions}>
                    <Pressable
                      onPress={() => router.push(`/utilisateur/${entry.id}`)}
                      style={styles.userActionGhost}
                    >
                      <Ionicons name="eye-outline" size={14} color={colors.inkSoft} />
                      <AppText variant="micro" color={colors.inkSoft}>
                        Profil
                      </AppText>
                    </Pressable>
                    {entry.id !== user?.id ? (
                      <Pressable
                        onPress={() => confirmSuspend(entry)}
                        style={[
                          styles.userAction,
                          entry.isSuspended ? styles.userActionSuccess : styles.userActionDanger,
                        ]}
                      >
                        <Ionicons
                          name={entry.isSuspended ? 'refresh-outline' : 'ban-outline'}
                          size={14}
                          color={entry.isSuspended ? colors.success : colors.danger}
                        />
                        <AppText
                          variant="micro"
                          color={entry.isSuspended ? colors.success : colors.danger}
                        >
                          {entry.isSuspended ? 'Réactiver' : 'Suspendre'}
                        </AppText>
                      </Pressable>
                    ) : (
                      <AppText variant="micro" color={colors.mutedSoft}>
                        Ton compte
                      </AppText>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={14} color={colors.muted} />
        <AppText variant="micro" color={colors.muted} style={styles.noteText}>
          Les signalements sont anonymes pour le membre mis en cause. Chaque décision est
          journalisée côté API.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  segments: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    padding: 4,
    marginBottom: spacing.lg,
  },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radii.pill },
  segmentActive: { backgroundColor: colors.ink },
  segmentText: { fontSize: 11.5 },
  tabContent: { gap: spacing.md },
  loading: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statCard: {
    width: '31.5%',
    minHeight: 96,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 3,
  },
  statValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.8,
  },
  statLabel: { fontSize: 9.5, lineHeight: 12 },
  medianCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginTop: spacing.sm,
    ...shadows.card,
  },
  medianIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medianText: { flex: 1, gap: 2 },
  medianValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 18,
    letterSpacing: -0.5,
  },
  section: { marginTop: spacing.xl, marginBottom: spacing.sm },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    height: 120,
  },
  chartColumn: { alignItems: 'center', gap: 6, flex: 1 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 64 },
  bar: { width: 7, borderRadius: 3 },
  chartLabel: { fontSize: 9, textTransform: 'uppercase' },
  legend: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  topSkills: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  topSkillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  topSkillIndex: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 11,
    color: colors.mutedSoft,
    width: 20,
  },
  topSkillName: { flex: 1, fontSize: 13.5 },
  filters: { gap: spacing.xs, paddingVertical: 2 },
  filter: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  filterActive: { backgroundColor: colors.ink },
  filterText: { fontSize: 10.5 },
  list: { gap: spacing.md, marginTop: spacing.sm },
  reportCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  reportTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  reportPeople: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reportedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  reportDetails: { fontSize: 13, lineHeight: 19 },
  reportActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  reportAction: { flex: 1 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchField: { flex: 1 },
  searchButton: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
  },
  userCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  userTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  userText: { flex: 1, gap: 2 },
  userNameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  userName: { flexShrink: 1, fontSize: 13.5 },
  userActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  userActionGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  userAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  userActionDanger: { backgroundColor: colors.dangerSoft },
  userActionSuccess: { backgroundColor: colors.successSoft },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.xs,
  },
  noteText: { flex: 1, lineHeight: 15 },
});
