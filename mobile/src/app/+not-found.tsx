import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../theme';
import { AppText, Button, Screen } from '../components/ui';

export default function NotFoundScreen() {
  return (
    <Screen scroll={false}>
      <View style={styles.container}>
        <View style={styles.iconWrap}>
          <Ionicons name="compass-outline" size={30} color={colors.ink} />
        </View>
        <AppText style={styles.code}>404</AppText>
        <AppText style={styles.title}>Cette page n’existe pas.</AppText>
        <AppText variant="body" color={colors.muted} align="center" style={styles.body}>
          Le lien est peut-être obsolète, ou la page a été déplacée. Reviens au fil des SOS
          pour continuer l’entraide.
        </AppText>
        <View style={styles.actions}>
          <Button
            label="Retour à l’accueil"
            icon="home-outline"
            onPress={() => router.replace('/')}
          />
          <Button
            label="Voir les échanges"
            variant="secondary"
            onPress={() => router.replace('/echanges')}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  code: {
    fontFamily: 'Inter_700Bold',
    fontSize: 46,
    lineHeight: 50,
    letterSpacing: -2,
    color: colors.ink,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  body: { fontSize: 14, lineHeight: 21, maxWidth: 300, marginTop: spacing.xs },
  actions: { width: '100%', gap: spacing.sm, marginTop: spacing.xxl },
});
