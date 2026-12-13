import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radii, spacing } from '../../theme';
import { AppText } from './AppText';

interface CodeBlockProps {
  code: string;
  language?: string | null;
  compact?: boolean;
}

export function CodeBlock({ code, language, compact = false }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.windowDots}>
          <View style={styles.dot} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>
        <AppText style={styles.language} numberOfLines={1}>
          {(language ?? 'code').toUpperCase()}
        </AppText>
        <Pressable onPress={copy} hitSlop={8} style={styles.copyButton}>
          <Ionicons
            name={copied ? 'checkmark' : 'copy-outline'}
            size={13}
            color={colors.codeMuted}
          />
          <AppText style={styles.copyText}>{copied ? 'Copié' : 'Copier'}</AppText>
        </Pressable>
      </View>
      <View style={[styles.body, compact && styles.bodyCompact]}>
        <AppText style={styles.code} selectable>
          {code}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.codeBg,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2B2B28',
  },
  windowDots: { flexDirection: 'row', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4A4A45' },
  language: {
    flex: 1,
    color: colors.codeMuted,
    fontFamily: fonts.medium,
    fontSize: 9.5,
    letterSpacing: 1.1,
  },
  copyButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  copyText: {
    color: colors.codeMuted,
    fontFamily: fonts.medium,
    fontSize: 10,
    letterSpacing: 0.2,
  },
  body: { padding: spacing.lg },
  bodyCompact: { padding: spacing.md },
  code: {
    color: colors.codeText,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 19,
    letterSpacing: 0.1,
  },
});
