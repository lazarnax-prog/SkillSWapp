import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { colors, radii, spacing } from '../theme';
import { AppText } from './ui';

interface AvailabilityToggleProps {
  value: boolean;
  onChange: (value: boolean) => void;
  loading?: boolean;
  compact?: boolean;
}

export function AvailabilityToggle({ value, onChange, loading, compact }: AvailabilityToggleProps) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={loading}
      style={[styles.container, compact && styles.compact]}
    >
      <View style={styles.texts}>
        <View style={styles.titleRow}>
          <View style={[styles.dot, value ? styles.dotOn : styles.dotOff]} />
          <AppText variant="label" style={styles.title}>
            {value ? 'Disponible pour aider' : 'Tu es en pause'}
          </AppText>
        </View>
        {!compact ? (
          <AppText variant="micro" color={colors.muted}>
            {value
              ? 'Tu recevras les SOS qui correspondent à tes compétences.'
              : 'Active ta disponibilité pour recevoir des SOS ciblés.'}
          </AppText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={loading}
        trackColor={{ false: colors.surfaceSunken, true: colors.ink }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.surfaceSunken}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  compact: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  texts: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  dotOn: { backgroundColor: colors.success },
  dotOff: { backgroundColor: colors.mutedSoft },
  title: { fontSize: 13 },
});
