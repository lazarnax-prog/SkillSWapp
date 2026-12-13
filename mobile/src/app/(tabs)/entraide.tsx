import { Platform, Pressable, Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import type { UserStatsDto } from '@skillswap/shared';
import { colors, radii, shadows, spacing } from '../../theme';
import {
  AppText,
  Avatar,
  EmptyState,
  Logo,
  Pill,
  Screen,
  StarRating,
  useToast,
} from '../../components/ui';
import { AvailabilityToggle } from '../../components/AvailabilityToggle';
import { BadgeGrid } from '../../components/BadgeGrid';
import { SectionLabel } from '../../components/SectionLabel';
import { api } from '../../lib/api';
import { useAuth } from '../../store/auth';

interface MenuRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint?: string;
  onPress: () => void;
  danger?: boolean;
  last?: boolean;
}

function MenuRow({ icon, label, hint, onPress, danger, last }: MenuRowProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, last && styles.menuRowLast, pressed && { opacity: 0.65 }]}
    >
      <View style={[styles.menuIcon, danger && { backgroundColor: colors.dangerSoft }]}>
        <Ionicons name={icon} size={17} color={danger ? colors.danger : colors.inkSoft} />
      </View>
      <View style={styles.menuText}>
        <AppText variant="bodyStrong" color={danger ? colors.danger : colors.ink} style={styles.menuLabel}>
          {label}
        </AppText>
        {hint ? (
          <AppText variant="micro" color={colors.muted}>
            {hint}
          </AppText>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.mutedSoft} />
    </Pressable>
  );
}

export default function HelpProfileScreen() {
  const user = useAuth((state) => state.user);
  const setAvailability = useAuth((state) => state.setAvailability);
  const signOut = useAuth((state) => state.signOut);
  const { showToast } = useToast();

  const statsQuery = useQuery({
    queryKey: ['users', 'me', 'stats'],
    queryFn: () => api.get<UserStatsDto>('/users/me/stats'),
  });

  const stats = statsQuery.data;
  const earnedBadges = stats?.badges ?? [];
  const isModerator = user?.role === 'ADMIN' || user?.role === 'MODERATOR';

  const handleSignOut = () => {
    if (Platform.OS === 'web') {
      void signOut();
      return;
    }
    Alert.alert('Se déconnecter ?', 'Tu pourras te reconnecter à tout moment.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => void signOut() },
    ]);
  };

  const changeAvailability = async (next: boolean) => {
    try {
      await setAvailability(next);
      showToast(next ? 'Tu es disponible pour aider.' : 'Mode pause activé.', 'success');
    } catch {
      showToast('Impossible de changer ta disponibilité.', 'error');
    }
  };

  if (!user) return null;

  const statItems = [
    { label: 'Sessions aidées', value: stats ? String(stats.sessionsHelped) : '—' },
    { label: 'Résolution', value: stats ? `${stats.resolutionRate}%` : '—' },
    {
      label: 'Note moyenne',
      value: stats?.averageRating ? `${stats.averageRating.toFixed(1)}` : '—',
      suffix: '/5',
    },
    { label: 'Minutes données', value: stats ? String(stats.totalMinutes) : '—' },
  ];

  return (
    <Screen
      onRefresh={() => void statsQuery.refetch()}
      refreshing={statsQuery.isRefetching}
    >
      <View style={styles.topBar}>
        <Logo size="sm" />
        <Pressable style={styles.iconButton} onPress={() => router.push('/notifications')}>
          <Ionicons name="notifications-outline" size={19} color={colors.ink} />
        </Pressable>
      </View>

      <View style={styles.head}>
        <AppText style={styles.title}>Ton entraide</AppText>
        <AppText variant="body" color={colors.muted}>
          Ce que tu as donné, ce que tu as appris.
        </AppText>
      </View>

      <View style={styles.profileCard}>
        <View style={styles.profileTop}>
          <Avatar name={user.username} uri={user.avatarUrl} size={62} online={user.isAvailable} />
          <View style={styles.profileTitles}>
            <AppText variant="title" style={styles.name} numberOfLines={1}>
              {user.username}
            </AppText>
            <AppText variant="caption" color={colors.muted}>
              {[user.studyLevel, user.studyField].filter(Boolean).join(' · ') || 'Étudiant·e'}
            </AppText>
          </View>
          <Pill label={`${user.pointsBalance} pts`} variant="dark" />
        </View>

        {user.bio ? (
          <AppText variant="body" color={colors.inkSoft} style={styles.bio}>
            {user.bio}
          </AppText>
        ) : null}

        <View style={styles.ratingRow}>
          <StarRating value={Math.round(stats?.averageRating ?? 0)} size={15} />
          <AppText variant="micro" color={colors.muted}>
            {stats && stats.ratingCount > 0
              ? `${stats.averageRating?.toFixed(1)} / 5 · ${stats.ratingCount} avis`
              : 'Pas encore d’évaluation'}
          </AppText>
        </View>

        <AvailabilityToggle
          value={user.isAvailable}
          onChange={(next) => void changeAvailability(next)}
        />
      </View>

      {statsQuery.isLoading ? (
        <View style={styles.loading}>
          <AppText variant="caption" color={colors.muted}>
            Calcul de ta progression…
          </AppText>
        </View>
      ) : statsQuery.isError ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Statistiques indisponibles"
          body="Tire vers le bas pour réessayer."
          actionLabel="Réessayer"
          onAction={() => void statsQuery.refetch()}
        />
      ) : (
        <>
          <View style={styles.statsGrid}>
            {statItems.map((item) => (
              <View key={item.label} style={styles.statCard}>
                <View style={styles.statValueRow}>
                  <AppText style={styles.statValue}>{item.value}</AppText>
                  {item.suffix ? (
                    <AppText variant="caption" color={colors.muted}>
                      {item.suffix}
                    </AppText>
                  ) : null}
                </View>
                <AppText variant="micro" color={colors.muted} style={styles.statLabel}>
                  {item.label}
                </AppText>
              </View>
            ))}
          </View>

          <SectionLabel label="Tes compétences" style={styles.section} />
          <View style={styles.skillChips}>
            {user.skills.length === 0 ? (
              <AppText variant="caption" color={colors.muted}>
                Aucune compétence déclarée pour l’instant.
              </AppText>
            ) : (
              user.skills.map((entry) => (
                <Pill key={entry.skillId} label={entry.skill.name} variant="outline" />
              ))
            )}
          </View>

          <View style={styles.badgeHeader}>
            <SectionLabel label="Badges" />
            <AppText variant="caption" color={colors.muted}>
              {earnedBadges.length} / 7 débloqués
            </AppText>
          </View>
          <BadgeGrid earned={earnedBadges} />
        </>
      )}

      <SectionLabel label="Réglages" style={styles.section} />
      <View style={styles.menu}>
        <MenuRow
          icon="person-outline"
          label="Modifier mon profil"
          hint="Nom, bio, avatar, notifications"
          onPress={() => router.push('/profil/modifier')}
        />
        <MenuRow
          icon="ribbon-outline"
          label="Mes compétences"
          hint="Ce sur quoi tu peux aider"
          onPress={() => router.push('/profil/competences')}
        />
        <MenuRow
          icon="bookmark-outline"
          label="Mes fiches solutions"
          hint="Les pépites gardées après une session"
          onPress={() => router.push('/profil/fiches')}
        />
        <MenuRow
          icon="document-text-outline"
          label="Charte d’entraide"
          onPress={() => router.push('/charte')}
        />
        {isModerator ? (
          <MenuRow
            icon="shield-checkmark-outline"
            label="Administration"
            hint="Signalements, utilisateurs, indicateurs"
            onPress={() => router.push('/admin')}
          />
        ) : null}
        <MenuRow
          icon="log-out-outline"
          label="Se déconnecter"
          onPress={handleSignOut}
          danger
          last
        />
      </View>

      <AppText variant="micro" color={colors.mutedSoft} align="center" style={styles.version}>
        SkillSwap · entraide entre étudiants · v1.0
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  head: { gap: 3, marginBottom: spacing.lg },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1.2,
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.card,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  profileTitles: { flex: 1, gap: 2 },
  name: { fontSize: 19, letterSpacing: -0.4 },
  bio: { fontSize: 13.5, lineHeight: 19 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  statCard: {
    width: '48.4%',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 2,
  },
  statValueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  statValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 26,
    letterSpacing: -1,
    color: colors.ink,
    lineHeight: 30,
  },
  statLabel: { fontSize: 10.5 },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  skillChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  badgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  loading: { paddingVertical: spacing.xxl, alignItems: 'center' },
  menu: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  menuRowLast: { borderBottomWidth: 0 },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: { flex: 1, gap: 1 },
  menuLabel: { fontSize: 14 },
  version: { marginTop: spacing.xxl, fontSize: 10 },
});
