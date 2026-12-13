import { Pressable, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';
import { AppText } from './ui';

interface SectionLabelProps {
  label: string;
  action?: string;
  onAction?: () => void;
  style?: object;
}

export function SectionLabel({ label, action, onAction, style }: SectionLabelProps) {
  return (
    <View style={[styles.row, style]}>
      <AppText variant="caption" color={colors.muted} style={styles.label}>
        {label.toUpperCase()}
      </AppText>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <AppText variant="caption" style={styles.action}>
            {action}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 10, letterSpacing: 1.1, fontFamily: 'Inter_600SemiBold' },
  action: { fontSize: 10.5, letterSpacing: 0.2, color: colors.ink },
});
