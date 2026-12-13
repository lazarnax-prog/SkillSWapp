import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { SessionDto } from '@skillswap/shared';
import { formatDateTime, timeAgo } from '@skillswap/shared';
import { colors, radii, shadows, spacing } from '../theme';
import { AppText, Avatar, Pill, StarRating } from './ui';

interface SessionCardProps {
  session: SessionDto;
  meId: string;
  onPress: () => void;
}

export function SessionCard({ session, meId, onPress }: SessionCardProps) {
  const isHelper = session.helper.id === meId;
  const other = isHelper ? session.requester : session.helper;
  const active = session.status === 'ACTIVE';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        <Avatar name={other.username} uri={other.avatarUrl} size={40} online={active} />
        <View style={styles.main}>
          <View style={styles.titleRow}>
            <AppText variant="label" style={styles.name} numberOfLines={1}>
              {other.username}
            </AppText>
            <Pill label={isHelper ? 'Tu aides' : 'On t’aide'} variant={isHelper ? 'dark' : 'default'} />
          </View>
          <AppText variant="micro" color={colors.muted}>
            {active
              ? `Session en cours · ${timeAgo(session.startedAt)}`
              : `${formatDateTime(session.endedAt ?? session.startedAt)} · ${session.durationMinutes} min`}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.mutedSoft} />
      </View>

      <AppText variant="bodyStrong" numberOfLines={2} style={styles.sosTitle}>
        {session.sos.title}
      </AppText>

      <View style={styles.footer}>
        <View style={styles.skills}>
          {session.sos.skills.slice(0, 2).map((skill) => (
            <View key={skill.id} style={styles.skillTag}>
              <AppText style={styles.skillText}>{skill.name}</AppText>
            </View>
          ))}
        </View>
        {active ? (
          <View style={styles.live}>
            <View style={styles.liveDot} />
            <AppText variant="micro" color={colors.success} style={styles.liveText}>
              EN DIRECT
            </AppText>
          </View>
        ) : session.rating ? (
          <StarRating value={session.rating} size={13} />
        ) : session.resolved ? (
          <Pill label="Résolu" variant="success" />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.card,
  },
  pressed: { opacity: 0.82 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  main: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
  sosTitle: { fontSize: 15, lineHeight: 21 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  skills: { flexDirection: 'row', gap: spacing.xs, flex: 1 },
  skillTag: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  skillText: { fontSize: 10.5, color: colors.inkSoft, fontFamily: 'Inter_500Medium' },
  live: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  liveText: { letterSpacing: 0.8, fontSize: 9 },
});
