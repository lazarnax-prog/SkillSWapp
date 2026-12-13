import { StyleSheet, View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import type { UserDto, UserStatsDto } from '@skillswap/shared';
import { colors, radii, shadows, spacing } from '../../theme';
import {
  AppText,
  Avatar,
  EmptyState,
  Pill,
  Screen,
  ScreenHeader,
  StarRating,
} from '../../components/ui';
import { BadgeGrid } from '../../components/BadgeGrid';
import { SectionLabel } from '../../components/SectionLabel';
import { api } from '../../lib/api';

interface PublicProfileResponse {
  user: Omit<UserDto, 'email'>;
  stats: UserStatsDto;
}

export default function PublicProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const profileQuery = useQuery({
    queryKey: ['users', id],
    queryFn: () => api.get<PublicProfileResponse>(`/users/${id}`),
    enabled: Boolean(id),
  });

  if (profileQuery.isLoading) {
    return (
      <Screen>
        <ScreenHeader title="Profil" />
        <AppText variant="caption" color={colors.muted} align="center">
          Chargement du profil…
        </AppText>
      </Screen>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <Screen>
        <ScreenHeader title="Profil" />
        <EmptyState
          icon="person-outline"
          title="Profil introuvable"
          body="Ce compte n’existe plus ou a été suspendu."
          actionLabel="Retour"
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  const { user, stats } = profileQuery.data;

  return (
    <Screen onRefresh={() => void profileQuery.refetch()} refreshing={profileQuery.isRefetching}>
      <ScreenHeader title="" />

      <View style={styles.hero}>
        <Avatar name={user.username} uri={user.avatarUrl} size={76} online={user.isAvailable} />
        <View style={styles.heroText}>
          <AppText style={styles.name}>{user.username}</AppText>
          <AppText variant="caption" color={colors.muted}>
            {[user.studyLevel, user.studyField].filter(Boolean).join(' · ') || 'Étudiant·e'}
          </AppText>
          <View style={styles.heroPills}>
            <Pill label={`${user.pointsBalance} pts`} variant="dark" />
            <Pill
              label={user.isAvailable ? 'Disponible' : 'En pause'}
              variant={user.isAvailable ? 'success' : 'muted'}
            />
          </View>
        </View>
      </View>

      {user.bio ? (
        <AppText variant="body" color={colors.inkSoft} style={styles.bio}>
          {user.bio}
        </AppText>
      ) : null}

      <View style={styles.ratingRow}>
        <StarRating value={Math.round(stats.averageRating ?? 0)} size={16} />
        <AppText variant="micro" color={colors.muted}>
          {stats.averageRating
            ? `${stats.averageRating.toFixed(1)} / 5 · ${stats.ratingCount} avis`
            : 'Pas encore évalué'}
        </AppText>
      </View>

      <View style={styles.statsGrid}>
        {[
          { label: 'Sessions aidées', value: String(stats.sessionsHelped) },
          { label: 'Résolution', value: `${stats.resolutionRate}%` },
          { label: 'Minutes données', value: String(stats.totalMinutes) },
          { label: 'Badges', value: String(stats.badges.length) },
        ].map((item) => (
          <View key={item.label} style={styles.statCard}>
            <AppText style={styles.statValue}>{item.value}</AppText>
            <AppText variant="micro" color={colors.muted}>
              {item.label}
            </AppText>
          </View>
        ))}
      </View>

      <SectionLabel label="Compétences" style={styles.section} />
      <View style={styles.skills}>
        {user.skills.length === 0 ? (
          <AppText variant="caption" color={colors.muted}>
            Aucune compétence déclarée.
          </AppText>
        ) : (
          user.skills.map((entry) => (
            <Pill key={entry.skillId} label={entry.skill.name} variant="outline" />
          ))
        )}
      </View>

      {stats.topSkills.length > 0 ? (
        <>
          <SectionLabel label="Ses points forts" style={styles.section} />
          <View style={styles.strongList}>
            {stats.topSkills.map((entry) => (
              <View key={entry.skill.id} style={styles.strongRow}>
                <AppText variant="label">{entry.skill.name}</AppText>
                <AppText variant="micro" color={colors.muted}>
                  {entry.count} déblocage{entry.count > 1 ? 's' : ''}
                </AppText>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <SectionLabel label="Badges" style={styles.section} />
      <BadgeGrid earned={stats.badges} />

      <Pressable
        onPress={() => router.push(`/signaler?reportedUserId=${user.id}`)}
        style={styles.report}
      >
        <Ionicons name="flag-outline" size={14} color={colors.muted} />
        <AppText variant="micro" color={colors.muted}>
          Signaler ce profil
        </AppText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.sm },
  heroText: { flex: 1, gap: 3 },
  name: {
    fontFamily: 'Inter_700Bold',
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.8,
  },
  heroPills: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  bio: { marginTop: spacing.lg, fontSize: 14, lineHeight: 21 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  statCard: {
    width: '48.4%',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 2,
    ...shadows.card,
  },
  statValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
    letterSpacing: -0.8,
    lineHeight: 28,
  },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  strongList: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  strongRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  report: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.xxl,
  },
});
