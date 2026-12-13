import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { loginSchema, type LoginInput } from '@skillswap/shared';
import { colors, radii, spacing } from '../../theme';
import {
  AppText,
  Button,
  Field,
  Logo,
  Screen,
  ScreenHeader,
  useToast,
} from '../../components/ui';
import { ApiError } from '../../lib/api';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../../lib/env';
import { useAuth } from '../../store/auth';

export default function LoginScreen() {
  const signIn = useAuth((state) => state.signIn);
  const busy = useAuth((state) => state.busy);
  const { showToast } = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const finish = (skillsCount: number) => {
    showToast('Content de te revoir !', 'success');
    router.replace(skillsCount === 0 ? '/competences' : '/');
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const user = await signIn(values.email, values.password);
      finish(user.skills.length);
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Connexion impossible. Réessaie.';
      setFormError(message);
      showToast(message, 'error');
    }
  });

  const loginDemo = async (email: string) => {
    setFormError(null);
    setDemoLoading(email);
    setValue('email', email);
    setValue('password', DEMO_PASSWORD);
    try {
      const user = await signIn(email, DEMO_PASSWORD);
      finish(user.skills.length);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Connexion démo impossible.';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <Screen keyboard>
      <ScreenHeader title="" />

      <View style={styles.head}>
        <Logo size="sm" />
        <AppText style={styles.title}>Ravi de te revoir.</AppText>
        <AppText variant="body" color={colors.muted}>
          Reprends là où tu t’étais arrêté — ou tends la main à quelqu’un.
        </AppText>
      </View>

      <View style={styles.form}>
        <Field
          label="E-mail"
          placeholder="prenom@ecole.fr"
          icon="mail-outline"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Field
          label="Mot de passe"
          placeholder="Ton mot de passe"
          icon="lock-closed-outline"
          secureTextEntry
          autoComplete="password"
          error={errors.password?.message}
          {...register('password')}
        />

        <Pressable onPress={() => router.push('/mot-de-passe-oublie')} style={styles.forgot}>
          <AppText variant="caption" color={colors.inkSoft}>
            Mot de passe oublié ?
          </AppText>
        </Pressable>

        {formError ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <AppText variant="caption" color={colors.danger} style={styles.errorText}>
              {formError}
            </AppText>
          </View>
        ) : null}

        <Button label="Se connecter" onPress={onSubmit} loading={busy} />
      </View>

      <View style={styles.divider}>
        <View style={styles.line} />
        <AppText variant="micro" color={colors.mutedSoft}>
          OU ESSAYER UN COMPTE DÉMO
        </AppText>
        <View style={styles.line} />
      </View>

      <View style={styles.demoList}>
        {DEMO_ACCOUNTS.map((account) => (
          <Pressable
            key={account.email}
            onPress={() => void loginDemo(account.email)}
            disabled={Boolean(demoLoading)}
            style={({ pressed }) => [styles.demoRow, pressed && { opacity: 0.7 }]}
          >
            <View style={styles.demoIcon}>
              <Ionicons name="person-outline" size={16} color={colors.inkSoft} />
            </View>
            <View style={styles.demoText}>
              <AppText variant="label" style={styles.demoLabel}>
                {account.label}
              </AppText>
              <AppText variant="micro" color={colors.muted}>
                {account.email}
              </AppText>
            </View>
            {demoLoading === account.email ? (
              <Ionicons name="sync-outline" size={16} color={colors.muted} />
            ) : (
              <Ionicons name="arrow-forward" size={16} color={colors.muted} />
            )}
          </Pressable>
        ))}
        <AppText variant="micro" color={colors.muted} style={styles.demoNote}>
          Mot de passe commun : {DEMO_PASSWORD}
        </AppText>
      </View>

      <View style={styles.bottom}>
        <AppText variant="caption" color={colors.muted}>
          Pas encore de compte ?
        </AppText>
        <Pressable onPress={() => router.replace('/inscription')}>
          <AppText variant="label" style={styles.link}>
            Créer un compte
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.xxl },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1.2,
    marginTop: spacing.lg,
  },
  form: { gap: spacing.lg },
  forgot: { alignSelf: 'flex-end', marginTop: -4 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  errorText: { flex: 1, lineHeight: 16 },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.xxl,
  },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  demoList: { gap: spacing.sm },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  demoIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoText: { flex: 1, gap: 1 },
  demoLabel: { fontSize: 13 },
  demoNote: { textAlign: 'center', marginTop: spacing.xs },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 'auto',
    paddingTop: spacing.xxl,
  },
  link: { color: colors.ink, textDecorationLine: 'underline', fontSize: 13 },
});
