import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BADGE_CATALOG, type BadgeDto } from '@skillswap/shared';
import { colors, radii, spacing } from '../theme';
import { AppText } from './ui';

interface BadgeGridProps {
  earned: BadgeDto[];
}

export function BadgeGrid({ earned }: BadgeGridProps) {
  const earnedCodes = new Set(earned.map((badge) => badge.code));

  return (
    <View style={styles.grid}>
      {BADGE_CATALOG.map((badge) => {
        const unlocked = earnedCodes.has(badge.code);
        const earnedBadge = earned.find((entry) => entry.code === badge.code);
        return (
          <View key={badge.code} style={[styles.badge, !unlocked && styles.badgeLocked]}>
            <View style={[styles.iconWrap, !unlocked && styles.iconLocked]}>
              <Ionicons
                name={badge.icon as keyof typeof Ionicons.glyphMap}
                size={19}
                color={unlocked ? colors.ink : colors.mutedSoft}
              />
            </View>
            <AppText
              variant="label"
              color={unlocked ? colors.ink : colors.mutedSoft}
              style={styles.label}
              numberOfLines={2}
            >
              {badge.label}
            </AppText>
            <AppText variant="micro" color={colors.muted} numberOfLines={2} style={styles.description}>
              {unlocked ? badge.description : 'À débloquer'}
            </AppText>
            {earnedBadge?.awardedAt ? (
              <AppText variant="micro" color={colors.mutedSoft} style={styles.date}>
                {new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(
                  new Date(earnedBadge.awardedAt),
                )}
              </AppText>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  badge: {
    width: '48.4%',
    minHeight: 140,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 5,
  },
  badgeLocked: { backgroundColor: colors.surfaceMuted, borderColor: colors.surfaceMuted },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  iconLocked: { backgroundColor: colors.surfaceSunken },
  label: { fontSize: 12.5, lineHeight: 16 },
  description: { lineHeight: 14, fontSize: 10 },
  date: { marginTop: 'auto', fontSize: 9, letterSpacing: 0.2 },
});
