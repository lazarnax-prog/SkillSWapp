import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { REPORT_REASON_LABELS, REPORT_REASONS } from '@skillswap/shared';
import { colors, radii, spacing } from '../theme';
import {
  AppText,
  Button,
  Field,
  Screen,
  ScreenHeader,
  useToast,
} from '../components/ui';
import { SectionLabel } from '../components/SectionLabel';
import { api, ApiError } from '../lib/api';

type ReportReason = (typeof REPORT_REASONS)[number];

const reasonIcons: Record<ReportReason, keyof typeof Ionicons.glyphMap> = {
  INAPPROPRIATE: 'alert-circle-outline',
  SPAM: 'mail-unread-outline',
  HOMEWORK_DUMP: 'document-text-outline',
  NO_SHOW: 'time-outline',
  OTHER: 'ellipsis-horizontal-circle-outline',
};

export default function ReportScreen() {
  const params = useLocalSearchParams<{
    sosId?: string;
    sessionId?: string;
    reportedUserId?: string;
  }>();
  const { showToast } = useToast();

  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const targetLabel = params.sessionId
    ? 'cette session'
    : params.sosId
      ? 'ce SOS'
      : params.reportedUserId
        ? 'ce profil'
        : 'cet élément';

  const submit = async () => {
    if (!reason) {
      setError('Choisis un motif de signalement.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      await api.post('/reports', {
        reason,
        details: details.trim() || undefined,
        ...(params.sosId ? { sosId: params.sosId } : {}),
        ...(params.sessionId ? { sessionId: params.sessionId } : {}),
        ...(params.reportedUserId ? { reportedUserId: params.reportedUserId } : {}),
      });
      showToast('Signalement envoyé. Merci de veiller sur la communauté.', 'success');
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Envoi impossible. Réessaie dans un instant.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen keyboard>
      <ScreenHeader
        title="Signaler"
        subtitle="Les modérateurs examinent chaque signalement."
      />

      <View style={styles.intro}>
        <View style={styles.introIcon}>
          <Ionicons name="shield-outline" size={20} color={colors.ink} />
        </View>
        <AppText variant="body" color={colors.inkSoft} style={styles.introText}>
          Tu signales {targetLabel}. Décris factuellement ce qui s’est passé : ça nous aide à
          traiter le signalement rapidement et équitablement.
        </AppText>
      </View>

      <SectionLabel label="Motif" style={styles.section} />
      <View style={styles.reasons}>
        {REPORT_REASONS.map((entry) => {
          const active = reason === entry;
          return (
            <Pressable
              key={entry}
              onPress={() => {
                setReason(entry);
                setError(null);
              }}
              style={({ pressed }) => [
                styles.reason,
                active && styles.reasonActive,
                pressed && { opacity: 0.75 },
              ]}
            >
              <View style={[styles.reasonIcon, active && styles.reasonIconActive]}>
                <Ionicons
                  name={reasonIcons[entry]}
                  size={17}
                  color={active ? colors.ink : colors.muted}
                />
              </View>
              <AppText
                variant="bodyStrong"
                color={active ? colors.ink : colors.inkSoft}
                style={styles.reasonText}
              >
                {REPORT_REASON_LABELS[entry]}
              </AppText>
              <View style={[styles.radio, active && styles.radioActive]}>
                {active ? <View style={styles.radioDot} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <SectionLabel label="Précisions (optionnel)" style={styles.section} />
      <Field
        placeholder="Ex. La personne a demandé que je fasse tout l’exercice à sa place malgré mes explications."
        value={details}
        onChangeText={setDetails}
        multiline
        numberOfLines={5}
        maxLength={600}
        hint={`${details.length}/600 caractères.`}
      />

      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
          <AppText variant="caption" color={colors.danger} style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : null}

      <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={15} color={colors.muted} />
        <AppText variant="micro" color={colors.muted} style={styles.noteText}>
          Un signalement abusif peut être pris en compte dans la modération de ton propre compte.
        </AppText>
      </View>

      <View style={styles.footer}>
        <Button
          label="Envoyer le signalement"
          onPress={() => void submit()}
          loading={sending}
          disabled={!reason}
          icon="flag-outline"
        />
        <Button
          label="Annuler"
          variant="ghost"
          size="sm"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  introIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introText: { flex: 1, fontSize: 13.5, lineHeight: 20 },
  section: { marginTop: spacing.xxl, marginBottom: spacing.md },
  reasons: { gap: spacing.sm },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  reasonActive: { borderColor: colors.ink, backgroundColor: colors.surfaceMuted },
  reasonIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reasonIconActive: { backgroundColor: colors.surface },
  reasonText: { flex: 1, fontSize: 13.5 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: colors.ink },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  errorText: { flex: 1, lineHeight: 16 },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xs,
  },
  noteText: { flex: 1, lineHeight: 15 },
  footer: { gap: spacing.sm, marginTop: spacing.xxl, paddingBottom: spacing.lg },
});
