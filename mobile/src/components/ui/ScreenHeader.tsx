import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radii, spacing } from '../../theme';
import { AppText } from './AppText';

interface ScreenHeaderProps {
  title?: string;
  subtitle?: string;
  back?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  transparent?: boolean;
}

export function ScreenHeader({
  title,
  subtitle,
  back = true,
  onBack,
  right,
  transparent = false,
}: ScreenHeaderProps) {
  return (
    <View style={[styles.header, transparent && styles.transparent]}>
      <View style={styles.row}>
        {back ? (
          <Pressable
            onPress={
              onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))
            }
            hitSlop={12}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
        ) : null}
        <View style={styles.titles}>
          {title ? (
            <AppText variant="headline" numberOfLines={1} style={styles.title}>
              {title}
            </AppText>
          ) : null}
          {subtitle ? (
            <AppText variant="caption" color={colors.muted} numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
  },
  transparent: { backgroundColor: 'transparent' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 40 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  titles: { flex: 1, gap: 1 },
  title: { fontSize: 17, fontFamily: fonts.semibold },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
