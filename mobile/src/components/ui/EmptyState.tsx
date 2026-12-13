import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '../../theme';
import { AppText } from './AppText';
import { Button } from './AppText';

interface EmptyStateProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon = 'sparkles-outline',
  title,
  body,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={24} color={colors.inkSoft} />
      </View>
      <AppText variant="headline" align="center" style={styles.title}>
        {title}
      </AppText>
      {body ? (
        <AppText variant="body" color={colors.muted} align="center" style={styles.body}>
          {body}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} size="sm" fullWidth={false} style={styles.action} />
      ) : null}
    </View>
  );
}

interface StarRatingProps {
  value?: number | null;
  onChange?: (value: number) => void;
  size?: number;
  showValue?: boolean;
}

export function StarRating({ value, onChange, size = 26, showValue = false }: StarRatingProps) {
  const readonly = !onChange;
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = (value ?? 0) >= star;
        return (
          <Pressable
            key={star}
            disabled={readonly}
            onPress={() => onChange?.(star)}
            hitSlop={6}
          >
            <Ionicons
              name={filled ? 'star' : 'star-outline'}
              size={size}
              color={filled ? colors.ink : colors.mutedSoft}
            />
          </Pressable>
        );
      })}
      {showValue && value ? (
        <AppText variant="label" color={colors.inkSoft} style={styles.starsValue}>
          {value}/5
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  title: { fontSize: 17 },
  body: { fontSize: 14, lineHeight: 20, maxWidth: 280 },
  action: { marginTop: spacing.md, paddingHorizontal: spacing.xl },
  stars: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  starsValue: { marginLeft: spacing.sm },
});
