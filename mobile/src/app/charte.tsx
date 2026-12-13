import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { HELP_CHARTER } from '@skillswap/shared';
import { colors, radii, spacing } from '../theme';
import { AppText, Button, Screen, ScreenHeader } from '../components/ui';

export default function CharterScreen() {
  return (
    <Screen>
      <ScreenHeader title="Charte d’entraide" subtitle="Six règles simples, une communauté saine." />

      <View style={styles.intro}>
        <AppText variant="body" color={colors.inkSoft}>
          SkillSwap est un espace d’entraide entre étudiants. On y débloque, on explique, on
          progresse — on n’y fait pas le travail à la place de quelqu’un.
        </AppText>
      </View>

      <View style={styles.list}>
        {HELP_CHARTER.map((rule, index) => (
          <View key={rule.title} style={styles.card}>
            <View style={styles.index}>
              <AppText style={styles.indexText}>{String(index + 1).padStart(2, '0')}</AppText>
            </View>
            <View style={styles.texts}>
              <AppText variant="headline" style={styles.title}>
                {rule.title}
              </AppText>
              <AppText variant="body" color={colors.muted} style={styles.body}>
                {rule.body}
              </AppText>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.note}>
        <Ionicons name="shield-checkmark-outline" size={17} color={colors.inkSoft} />
        <AppText variant="micro" color={colors.inkSoft} style={styles.noteText}>
          Un comportement contraire à la charte peut être signalé depuis un SOS, une session ou un
          profil. Les modérateurs traitent chaque signalement.
        </AppText>
      </View>

      <Button label="J’ai compris" onPress={() => router.back()} />
      <View style={{ height: spacing.xxl }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: spacing.xl },
  list: { gap: spacing.md },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  index: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    color: colors.inkSoft,
    letterSpacing: -0.2,
  },
  texts: { flex: 1, gap: 4 },
  title: { fontSize: 15, lineHeight: 20 },
  body: { fontSize: 12.5, lineHeight: 18 },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    marginVertical: spacing.xl,
  },
  noteText: { flex: 1, lineHeight: 15 },
});
