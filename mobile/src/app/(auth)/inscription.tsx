import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Ionicons } from '@expo/vector-icons';
import { registerSchema } from '@skillswap/shared';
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
import { useAuth } from '../../store/auth';

const registerFormSchema = registerSchema
  .extend({
    confirmPassword: z.string().min(1, 'Confirme ton mot de passe.'),
    studyLevel: z.string().trim().max(60).optional(),
    studyField: z.string().trim().max(90).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Les deux mots de passe ne correspondent pas.',
  });

type RegisterFormValues = z.infer<typeof registerFormSchema>;

export default function RegisterScreen() {
  const signUp = useAuth((state) => state.signUp);
  const busy = useAuth((state) => state.busy);
  const { showToast } = useToast();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
      studyLevel: '',
      studyField: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signUp({
        username: values.username,
        email: values.email,
        password: values.password,
        studyLevel: values.studyLevel || undefined,
        studyField: values.studyField || undefined,
      });
      showToast('Compte créé. Choisis tes compétences !', 'success');
      router.replace('/competences');
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Inscription impossible. Réessaie.';
      setFormError(message);
      showToast(message, 'error');
    }
  });

  return (
    <Screen keyboard>
      <ScreenHeader title="" />

      <View style={styles.head}>
        <Logo size="sm" />
        <AppText style={styles.title}>Rejoins l’entraide.</AppText>
        <AppText variant="body" color={colors.muted}>
          Un compte, tes compétences, et tu peux débloquer quelqu’un dès aujourd’hui.
        </AppText>
      </View>

      <View style={styles.form}>
        <Field
          label="Prénom ou pseudo"
          placeholder="Amina"
          icon="person-outline"
          autoCapitalize="words"
          error={errors.username?.message}
          {...register('username')}
        />
        <Field
          label="E-mail étudiant"
          placeholder="prenom@ecole.fr"
          icon="mail-outline"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />

        <View style={styles.row}>
          <View style={styles.half}>
            <Field
              label="Niveau"
              placeholder="L2, M1…"
              error={errors.studyLevel?.message}
              {...register('studyLevel')}
            />
          </View>
          <View style={styles.half}>
            <Field
              label="Filière"
              placeholder="Informatique"
              error={errors.studyField?.message}
              {...register('studyField')}
            />
          </View>
        </View>

        <Field
          label="Mot de passe"
          placeholder="8 caractères, une lettre, un chiffre"
          icon="lock-closed-outline"
          secureTextEntry
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Field
          label="Confirmer le mot de passe"
          placeholder="Encore une fois"
          icon="lock-closed-outline"
          secureTextEntry
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        {formError ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <AppText variant="caption" color={colors.danger} style={styles.errorText}>
              {formError}
            </AppText>
          </View>
        ) : null}

        <Button label="Créer mon compte" onPress={onSubmit} loading={busy} />

        <Pressable onPress={() => router.push('/charte')} style={styles.charterLink}>
          <Ionicons name="document-text-outline" size={13} color={colors.muted} />
          <AppText variant="micro" color={colors.muted} style={styles.charterText}>
            En créant un compte, tu t’engages à respecter la charte d’entraide.
          </AppText>
        </Pressable>
      </View>

      <View style={styles.bottom}>
        <AppText variant="caption" color={colors.muted}>
          Déjà inscrit ?
        </AppText>
        <Pressable onPress={() => router.replace('/connexion')}>
          <AppText variant="label" style={styles.link}>
            Se connecter
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xxl },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1.2,
    marginTop: spacing.lg,
  },
  form: { gap: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  errorText: { flex: 1, lineHeight: 16 },
  charterLink: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.lg,
  },
  charterText: { textAlign: 'center', lineHeight: 14, flexShrink: 1 },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  link: { color: colors.ink, textDecorationLine: 'underline', fontSize: 13 },
});
