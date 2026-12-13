import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '../../theme';
import { AppText, Button, Field, Screen, ScreenHeader, useToast } from '../../components/ui';
import { api, ApiError } from '../../lib/api';

const emailSchema = z.object({ email: z.email('Adresse e-mail invalide.') });
const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8, '8 caractères minimum.')
      .regex(/[A-Za-z]/, 'Ajoute au moins une lettre.')
      .regex(/[0-9]/, 'Ajoute au moins un chiffre.'),
    confirm: z.string().min(1, 'Confirme le mot de passe.'),
  })
  .refine((data) => data.password === data.confirm, {
    path: ['confirm'],
    message: 'Les mots de passe ne correspondent pas.',
  });

type EmailValues = z.infer<typeof emailSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;

export default function ForgotPasswordScreen() {
  const { showToast } = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [resetToken, setResetToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailForm = useForm<EmailValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  });
  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '', confirm: '' },
  });

  const requestReset = emailForm.handleSubmit(async (values) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<{ message: string; devResetToken?: string }>(
        '/auth/forgot-password',
        { email: values.email.toLowerCase() },
        { auth: false },
      );
      if (response.devResetToken) {
        setResetToken(response.devResetToken);
        setStep(2);
        showToast('Lien de réinitialisation prêt (mode développement).', 'success');
      } else {
        showToast('Si un compte existe, un e-mail a été envoyé.', 'info');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Demande impossible. Réessaie.');
    } finally {
      setLoading(false);
    }
  });

  const resetPassword = passwordForm.handleSubmit(async (values) => {
    if (!resetToken) {
      setError('Jeton manquant. Recommence la demande.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.post(
        '/auth/reset-password',
        { token: resetToken, password: values.password },
        { auth: false },
      );
      showToast('Mot de passe mis à jour. Connecte-toi.', 'success');
      router.replace('/connexion');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Réinitialisation impossible.');
    } finally {
      setLoading(false);
    }
  });

  return (
    <Screen keyboard>
      <ScreenHeader title="" />
      <View style={styles.head}>
        <View style={styles.iconWrap}>
          <Ionicons
            name={step === 1 ? 'key-outline' : 'lock-open-outline'}
            size={21}
            color={colors.ink}
          />
        </View>
        <AppText style={styles.title}>
          {step === 1 ? 'Mot de passe oublié ?' : 'Nouveau mot de passe'}
        </AppText>
        <AppText variant="body" color={colors.muted}>
          {step === 1
            ? 'Indique ton e-mail : on prépare un lien de réinitialisation.'
            : 'En développement, le lien est appliqué directement. Choisis un nouveau mot de passe.'}
        </AppText>
      </View>

      {step === 1 ? (
        <View style={styles.form}>
          <Field
            label="E-mail"
            placeholder="prenom@ecole.fr"
            icon="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            error={emailForm.formState.errors.email?.message}
            {...emailForm.register('email')}
          />
          <Button label="Recevoir le lien" onPress={requestReset} loading={loading} />
        </View>
      ) : (
        <View style={styles.form}>
          <Field
            label="Nouveau mot de passe"
            placeholder="8 caractères, une lettre, un chiffre"
            icon="lock-closed-outline"
            secureTextEntry
            error={passwordForm.formState.errors.password?.message}
            {...passwordForm.register('password')}
          />
          <Field
            label="Confirmer"
            placeholder="Encore une fois"
            icon="lock-closed-outline"
            secureTextEntry
            error={passwordForm.formState.errors.confirm?.message}
            {...passwordForm.register('confirm')}
          />
          <Button label="Mettre à jour" onPress={resetPassword} loading={loading} />
          <Pressable onPress={() => setStep(1)} style={styles.backLink}>
            <AppText variant="caption" color={colors.muted}>
              Utiliser un autre e-mail
            </AppText>
          </Pressable>
        </View>
      )}

      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
          <AppText variant="caption" color={colors.danger} style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : null}

      <View style={styles.footer}>
        <AppText variant="micro" color={colors.muted} align="center">
          Aucun e-mail réel n’est envoyé en V1 : le lien est affiché dans la console de l’API et
          appliqué ici en développement.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.sm, marginBottom: spacing.xxl, marginTop: spacing.sm },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -1.1,
  },
  form: { gap: spacing.lg },
  backLink: { alignSelf: 'center', paddingVertical: spacing.sm },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  errorText: { flex: 1 },
  footer: { marginTop: 'auto', paddingTop: spacing.xxl, paddingHorizontal: spacing.lg },
});
