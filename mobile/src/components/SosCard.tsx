import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { SosDto } from '@skillswap/shared';
import { STATUS_LABELS, timeAgo } from '@skillswap/shared';
import { colors, radii, shadows, spacing } from '../theme';
import { AppText, Avatar, Pill } from './ui';

interface SosCardProps {
  sos: SosDto;
  onPress: () => void;
}

const urgencyConfig: Record<
  SosDto['urgency'],
  { label: string; variant: 'danger' | 'default' | 'muted' }
> = {
  HIGH: { label: 'Urgent', variant: 'danger' },
  NORMAL: { label: 'Aujourd’hui', variant: 'default' },
  LOW: { label: 'Sans urgence', variant: 'muted' },
};

export function SosCard({ sos, onPress }: SosCardProps) {
  const urgency = urgencyConfig[sos.urgency];
  const isExpired = sos.status === 'EXPIRED' || (sos.status === 'OPEN' && new Date(sos.expiresAt) < new Date());

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <Avatar name={sos.author.username} uri={sos.author.avatarUrl} size={36} />
        <View style={styles.author}>
          <AppText variant="label" numberOfLines={1} style={styles.authorName}>
            {sos.author.username}
          </AppText>
          <AppText variant="micro" color={colors.muted}>
            {timeAgo(sos.createdAt)}
            {sos.author.studyLevel ? ` · ${sos.author.studyLevel}` : ''}
          </AppText>
        </View>
        <Pill label={urgency.label} variant={urgency.variant} />
      </View>

      <AppText variant="headline" numberOfLines={2} style={styles.title}>
        {sos.title}
      </AppText>

      {sos.skills.length > 0 ? (
        <View style={styles.skills}>
          {sos.skills.slice(0, 3).map((skill) => (
            <View key={skill.id} style={styles.skillTag}>
              <AppText style={styles.skillText}>{skill.name}</AppText>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.bottomRow}>
        <View style={styles.meta}>
          <Ionicons name="time-outline" size={14} color={colors.muted} />
          <AppText variant="micro" color={colors.muted}>
            {sos.durationMinutes} min
          </AppText>
          <View style={styles.separator} />
          <Ionicons name="chatbubble-ellipses-outline" size={13} color={colors.muted} />
          <AppText variant="micro" color={colors.muted}>
            {sos.offerCount} {sos.offerCount > 1 ? 'propositions' : 'proposition'}
          </AppText>
        </View>
        <View style={styles.action}>
          <AppText variant="micro" color={isExpired ? colors.muted : colors.ink}>
            {isExpired ? STATUS_LABELS.EXPIRED : 'Voir le SOS'}
          </AppText>
          <Ionicons
            name="arrow-forward"
            size={14}
            color={isExpired ? colors.muted : colors.ink}
          />
        </View>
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
  pressed: { opacity: 0.82, transform: [{ scale: 0.995 }] },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  author: { flex: 1, gap: 1 },
  authorName: { fontSize: 13 },
  title: { fontSize: 17, lineHeight: 22, letterSpacing: -0.35 },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  skillTag: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  skillText: {
    fontSize: 11.5,
    color: colors.inkSoft,
    fontFamily: 'Inter_500Medium',
  },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 },
  separator: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.borderStrong, marginHorizontal: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
