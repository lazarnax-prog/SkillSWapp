import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, shadows, spacing } from '../../theme';
import { AppText, Button, Logo, Pill, Screen } from '../../components/ui';

export default function WelcomeScreen() {
  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <Logo size="md" />
        <Pill label="BÊTA ÉTUDIANTE" variant="outline" />
      </View>

      <View style={styles.hero}>
        <AppText style={styles.title}>Quelques minutes pour débloquer quelqu’un.</AppText>
        <AppText variant="body" color={colors.muted} style={styles.subtitle}>
          SkillSwap met en relation un étudiant bloqué et un camarade qui sait — le temps
          d’une micro-session de 10 à 15 minutes.
        </AppText>
      </View>

      <View style={styles.preview}>
        <View style={styles.previewTop}>
          <View style={styles.avatar}>
            <AppText style={styles.avatarText}>NL</AppText>
          </View>
          <View style={styles.previewTitles}>
            <AppText variant="label" style={styles.previewName}>
              Nora, L2 Informatique
            </AppText>
            <AppText variant="micro" color={colors.muted}>
              Bloquée sur une jointure SQL
            </AppText>
          </View>
          <View style={styles.timer}>
            <Ionicons name="time-outline" size={12} color={colors.ink} />
            <AppText style={styles.timerText}>10 min</AppText>
          </View>
        </View>
        <AppText variant="headline" style={styles.previewTitle}>
          « Ma requête ne garde que les étudiants qui ont une note. »
        </AppText>
        <View style={styles.previewTags}>
          {['SQL', 'Bases de données'].map((tag) => (
            <View key={tag} style={styles.tag}>
              <AppText style={styles.tagText}>{tag}</AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.points}>
        {[
          { icon: 'flash-outline', label: 'SOS ciblés' },
          { icon: 'chatbubbles-outline', label: 'Chat + code' },
          { icon: 'ribbon-outline', label: 'Points & badges' },
        ].map((item) => (
          <View key={item.label} style={styles.point}>
            <Ionicons
              name={item.icon as keyof typeof Ionicons.glyphMap}
              size={16}
              color={colors.inkSoft}
            />
            <AppText variant="caption" color={colors.inkSoft} style={styles.pointText}>
              {item.label}
            </AppText>
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        <Button
          label="Créer mon compte"
          iconRight="arrow-forward"
          onPress={() => router.push('/inscription')}
        />
        <Button
          label="J’ai déjà un compte"
          variant="secondary"
          onPress={() => router.push('/connexion')}
        />
        <AppText variant="micro" color={colors.muted} align="center" style={styles.legal}>
          Entraide pédagogique uniquement. Pas de devoir fait à ta place — promis, la charte
          veille au grain.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.sm },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xxl,
  },
  hero: { gap: spacing.md, marginBottom: spacing.xl },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -1.6,
    color: colors.ink,
  },
  subtitle: { fontSize: 15, lineHeight: 23, maxWidth: 340 },
  preview: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.xl,
    ...shadows.card,
  },
  previewTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.surface,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
  },
  previewTitles: { flex: 1, gap: 1 },
  previewName: { fontSize: 12.5 },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  timerText: { fontFamily: 'Inter_600SemiBold', fontSize: 10.5, color: colors.ink },
  previewTitle: { fontSize: 17, lineHeight: 23, letterSpacing: -0.35 },
  previewTags: { flexDirection: 'row', gap: spacing.xs },
  tag: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  tagText: { fontFamily: 'Inter_500Medium', fontSize: 10.5, color: colors.inkSoft },
  points: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xxl,
    gap: spacing.sm,
  },
  point: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pointText: { fontSize: 10, letterSpacing: 0.1 },
  footer: { gap: spacing.sm, marginTop: 'auto' },
  legal: { fontSize: 10, lineHeight: 14, marginTop: spacing.sm },
});
