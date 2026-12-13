import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { AppText } from './AppText';

type PillVariant = 'default' | 'dark' | 'muted' | 'success' | 'warning' | 'danger' | 'outline';

const backgrounds: Record<PillVariant, string> = {
  default: colors.surfaceMuted,
  dark: colors.ink,
  muted: colors.surfaceSunken,
  success: colors.successSoft,
  warning: colors.warningSoft,
  danger: colors.dangerSoft,
  outline: 'transparent',
};

const foregrounds: Record<PillVariant, string> = {
  default: colors.inkSoft,
  dark: '#FFFFFF',
  muted: colors.muted,
  success: colors.success,
  warning: colors.warning,
  danger: colors.danger,
  outline: colors.inkSoft,
};

interface PillProps {
  label: string;
  variant?: PillVariant;
  icon?: ReactNode;
  style?: ViewStyle;
}

export function Pill({ label, variant = 'default', icon, style }: PillProps) {
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: backgrounds[variant],
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor: colors.borderStrong,
        },
        style,
      ]}
    >
      {icon}
      <AppText
        variant="caption"
        color={foregrounds[variant]}
        style={styles.text}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  text: { letterSpacing: 0.1, fontSize: 11 },
});
