import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../theme';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  refreshControl?: ScrollViewProps['refreshControl'];
  onRefresh?: () => void;
  refreshing?: boolean;
  contentStyle?: ViewStyle;
  keyboard?: boolean;
  bottomInset?: boolean;
  edges?: Array<'top' | 'bottom' | 'left' | 'right'>;
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  refreshControl,
  onRefresh,
  refreshing = false,
  contentStyle,
  keyboard = false,
  bottomInset = true,
  edges = ['top'],
}: ScreenProps) {
  const content = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.content,
        padded && styles.padded,
        bottomInset && styles.bottom,
        contentStyle,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        refreshControl ??
        (onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.ink}
            colors={[colors.ink]}
          />
        ) : undefined)
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[styles.flex, padded && styles.padded, bottomInset && styles.bottom, contentStyle]}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      {keyboard ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  padded: { paddingHorizontal: spacing.xl },
  bottom: { paddingBottom: spacing.xxl },
});
