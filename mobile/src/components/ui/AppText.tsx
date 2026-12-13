import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type TextProps,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radii, shadows, spacing, typography } from '../../theme';

type Variant = keyof typeof typography;

interface AppTextProps extends TextProps {
  variant?: Variant;
  color?: string;
  align?: 'auto' | 'left' | 'center' | 'right';
  children?: ReactNode;
}

export function AppText({
  variant = 'body',
  color = colors.ink,
  align,
  style,
  children,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[typography[variant], { color, textAlign: align }, style]}
    >
      {children}
    </Text>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: object;
}

const buttonBackgrounds: Record<ButtonVariant, string> = {
  primary: colors.ink,
  secondary: colors.surface,
  ghost: 'transparent',
  danger: colors.danger,
  success: colors.success,
};

const buttonTextColors: Record<ButtonVariant, string> = {
  primary: colors.accentInk,
  secondary: colors.ink,
  ghost: colors.inkSoft,
  danger: '#FFFFFF',
  success: '#FFFFFF',
};

const buttonHeights: Record<ButtonSize, number> = { sm: 38, md: 48, lg: 54 };
const buttonFontSizes: Record<ButtonSize, number> = { sm: 13, md: 15, lg: 16 };

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={isDisabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: buttonBackgrounds[variant],
          height: buttonHeights[size],
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: colors.borderStrong,
          opacity: isDisabled ? 0.55 : pressed ? 0.82 : 1,
          width: fullWidth ? '100%' : undefined,
        },
        variant === 'primary' && shadows.card,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={buttonTextColors[variant]} size="small" />
      ) : (
        <View style={styles.buttonInner}>
          {icon ? (
            <Ionicons name={icon} size={buttonFontSizes[size] + 3} color={buttonTextColors[variant]} />
          ) : null}
          <Text
            style={{
              fontFamily: fonts.semibold,
              fontSize: buttonFontSizes[size],
              color: buttonTextColors[variant],
              letterSpacing: -0.1,
            }}
          >
            {label}
          </Text>
          {iconRight ? (
            <Ionicons
              name={iconRight}
              size={buttonFontSizes[size] + 3}
              color={buttonTextColors[variant]}
            />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
