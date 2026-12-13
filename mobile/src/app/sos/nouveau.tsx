import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { createSosSchema, URGENCY_LABELS, type SkillDto, type SosDto } from '@skillswap/shared';
import { z } from 'zod';
import { colors, radii, spacing } from '../../theme';
import {
  AppText,
  Button,
  Field,
  Screen,
  ScreenHeader,
  useToast,
} from '../../components/ui';
import { SkillSelector } from '../../components/SkillSelector';
import { SectionLabel } from '../../components/SectionLabel';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../store/auth';

type SosFormValues = z.infer<typeof createSosSchema>;

const LANGUAGES = ['text', 'sql', 'python', 'javascript', 'java', 'c', 'bash'] as const;

export default function NewSosScreen() {
  const { showToast } = useToast();
  const refreshMe = useAuth((state) => state.refreshMe);
  const [attachment, setAttachment] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [skillIds, setSkillIds] = useState<string[]>([]);
  const [urgency, setUrgency] = useState<'LOW' | 'NORMAL' | 'HIGH'>('NORMAL');
  const [duration, setDuration] = useState<10 | 15>(15);
  const [language, setLanguage] = useState<string>('text');

  const skillsQuery = useQuery({
    queryKey: ['skills', 'all'],
    queryFn: () => api.get<SkillDto[]>('/skills?limit=100'),
    staleTime: 10 * 60 * 1000,
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SosFormValues>({
    resolver: zodResolver(createSosSchema) as unknown as Resolver<SosFormValues>,
    defaultValues: {
      title: '',
      description: '',
      skillIds: [],
      urgency: 'NORMAL',
      durationMinutes: 15,
      codeSnippet: '',
      language: 'text',
    },
  });

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast('Autorise l’accès aux photos pour joindre une capture.', 'error');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsEditing: false,
    });
    if (result.canceled || result.assets.length === 0) return;

    const asset = result.assets[0];
    setUploading(true);
    try {
      const formData = new FormData();
      const name = asset.fileName ?? `capture-${Date.now()}.jpg`;
      formData.append('file', {
        uri: asset.uri,
        name,
        type: asset.mimeType ?? 'image/jpeg',
      } as unknown as Blob);
      const uploaded = await api.upload<{ url: string }>('/uploads', formData);
      setAttachment(uploaded.url);
      showToast('Capture ajoutée.', 'success');
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : 'Upload impossible. Réessaie.',
        'error',
      );
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    if (skillIds.length === 0) {
      setFormError('Choisis au moins une compétence.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const sos = await api.post<SosDto & { alertedHelpers?: number }>('/sos', {
        title: values.title,
        description: values.description,
        skillIds,
        urgency,
        durationMinutes: duration,
        codeSnippet: values.codeSnippet?.trim() || undefined,
        language: values.codeSnippet?.trim() ? language : undefined,
        attachmentUrl: attachment ?? undefined,
      });
      showToast(
        sos.alertedHelpers
          ? `SOS publié · ${sos.alertedHelpers} aidant${sos.alertedHelpers > 1 ? 's' : ''} prévenu${sos.alertedHelpers > 1 ? 's' : ''}.`
          : 'SOS publié. On te prévient dès qu’un aidant répond.',
        'success',
      );
      void refreshMe();
      router.replace(`/sos/${sos.id}`);
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Publication impossible. Réessaie.';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Screen keyboard>
      <ScreenHeader title="Nouveau SOS" subtitle="Un blocage précis, 10 à 15 minutes." />

      <View style={styles.form}>
        <Field
          label="Titre du blocage"
          placeholder="Ex. Comprendre une jointure SQL complexe"
          error={errors.title?.message}
          maxLength={90}
          {...register('title')}
        />
        <Field
          label="Là où je bloque"
          placeholder="Décris ce que tu essaies de faire, le message d’erreur, ce que tu as déjà tenté…"
          multiline
          numberOfLines={5}
          maxLength={1200}
          error={errors.description?.message}
          {...register('description')}
        />

        <SectionLabel label="Compétences concernées" />
        {skillsQuery.isLoading ? (
          <AppText variant="caption" color={colors.muted}>
            Chargement des compétences…
          </AppText>
        ) : (
          <SkillSelector
            skills={skillsQuery.data ?? []}
            selectedIds={skillIds}
            onChange={setSkillIds}
            max={3}
          />
        )}

        <SectionLabel label="Urgence" />
        <View style={styles.segmented}>
          {(['LOW', 'NORMAL', 'HIGH'] as const).map((option) => {
            const active = urgency === option;
            return (
              <Pressable
                key={option}
                onPress={() => setUrgency(option)}
                style={[styles.segment, active && styles.segmentActive]}
              >
                <AppText
                  variant="caption"
                  color={active ? colors.surface : colors.muted}
                  style={styles.segmentText}
                >
                  {URGENCY_LABELS[option]}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <SectionLabel label="Durée de la session" />
        <View style={styles.durationRow}>
          {[10, 15].map((minutes) => {
            const active = duration === minutes;
            return (
              <Pressable
                key={minutes}
                onPress={() => setDuration(minutes as 10 | 15)}
                style={[styles.duration, active && styles.durationActive]}
              >
                <AppText
                  style={{
                    fontFamily: 'Inter_700Bold',
                    fontSize: 22,
                    color: active ? colors.surface : colors.ink,
                    letterSpacing: -0.6,
                  }}
                >
                  {minutes}
                </AppText>
                <AppText
                  variant="micro"
                  color={active ? colors.surfaceMuted : colors.muted}
                  style={styles.durationLabel}
                >
                  MINUTES
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <SectionLabel label="Extrait de code (optionnel)" />
        <Field
          placeholder={'SELECT e.nom, n.note\nFROM etudiants e\nINNER JOIN notes n ON e.id = n.etudiant_id;'}
          multiline
          numberOfLines={5}
          maxLength={6000}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.codeInput}
          error={errors.codeSnippet?.message}
          {...register('codeSnippet')}
        />
        <View style={styles.languages}>
          {LANGUAGES.map((entry) => {
            const active = language === entry;
            return (
              <Pressable
                key={entry}
                onPress={() => setLanguage(entry)}
                style={[styles.language, active && styles.languageActive]}
              >
                <AppText
                  variant="micro"
                  color={active ? colors.surface : colors.muted}
                  style={styles.languageText}
                >
                  {entry}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <SectionLabel label="Capture d’écran (optionnel)" />
        {attachment ? (
          <View style={styles.attachment}>
            <Image source={{ uri: attachment }} style={styles.attachmentImage} />
            <Pressable onPress={() => setAttachment(null)} style={styles.removeAttachment}>
              <Ionicons name="close" size={14} color={colors.surface} />
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => void pickImage()} style={styles.uploadButton}>
            {uploading ? (
              <Ionicons name="cloud-upload-outline" size={19} color={colors.muted} />
            ) : (
              <Ionicons name="image-outline" size={19} color={colors.muted} />
            )}
            <AppText variant="caption" color={colors.muted}>
              {uploading ? 'Envoi en cours…' : 'Joindre une capture du blocage'}
            </AppText>
          </Pressable>
        )}

        <View style={styles.tip}>
          <Ionicons name="bulb-outline" size={16} color={colors.warning} />
          <AppText variant="micro" color={colors.warning} style={styles.tipText}>
            Une question précise et un extrait de code = un déblocage plus rapide. Évite de
            demander le devoir complet.
          </AppText>
        </View>

        {formError ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <AppText variant="caption" color={colors.danger} style={styles.errorText}>
              {formError}
            </AppText>
          </View>
        ) : null}

        <Button
          label="Publier mon SOS"
          onPress={onSubmit}
          loading={submitting}
          icon="flash-outline"
        />
        <AppText variant="micro" color={colors.muted} align="center">
          Ton SOS reste visible 45 minutes. Tu peux en avoir 3 ouverts maximum.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md, marginTop: spacing.sm, paddingBottom: spacing.xxl },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    padding: 4,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: radii.pill,
  },
  segmentActive: { backgroundColor: colors.ink },
  segmentText: { fontSize: 10.5 },
  durationRow: { flexDirection: 'row', gap: spacing.sm },
  duration: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 1,
  },
  durationActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  durationLabel: { fontSize: 8.5, letterSpacing: 1 },
  codeInput: { fontFamily: 'monospace', fontSize: 12.5, lineHeight: 18 },
  languages: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  language: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  languageActive: { backgroundColor: colors.ink },
  languageText: { fontSize: 10, letterSpacing: 0.2 },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceMuted,
  },
  attachment: { borderRadius: radii.lg, overflow: 'hidden' },
  attachmentImage: { width: '100%', height: 170 },
  removeAttachment: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  tipText: { flex: 1, lineHeight: 15 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  errorText: { flex: 1, lineHeight: 16 },
});
