import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { UserDto } from '@skillswap/shared';
import { colors, radii, spacing } from '../../theme';
import {
  AppText,
  Avatar,
  Button,
  Field,
  Screen,
  ScreenHeader,
  useToast,
} from '../../components/ui';
import { SectionLabel } from '../../components/SectionLabel';
import { api, ApiError } from '../../lib/api';
import { pickAndUploadImage } from '../../lib/upload';
import { useAuth } from '../../store/auth';

export default function EditProfileScreen() {
  const user = useAuth((state) => state.user);
  const setUser = useAuth((state) => state.setUser);
  const { showToast } = useToast();

  const [username, setUsername] = useState(user?.username ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [studyLevel, setStudyLevel] = useState(user?.studyLevel ?? '');
  const [studyField, setStudyField] = useState(user?.studyField ?? '');
  const [seeking, setSeeking] = useState((user?.seekingSkills ?? []).join(', '));
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [dnd, setDnd] = useState(user?.dnd ?? false);
  const [alertsPerHour, setAlertsPerHour] = useState(user?.alertsPerHour ?? 6);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  if (!user) return null;

  const pickAvatar = async () => {
    setUploading(true);
    try {
      const url = await pickAndUploadImage();
      if (url) {
        setAvatarUrl(url);
        showToast('Avatar prêt. Pense à enregistrer.', 'success');
      }
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Upload impossible.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api.patch<UserDto>('/users/me', {
        username: username.trim(),
        bio: bio.trim(),
        studyLevel: studyLevel.trim(),
        studyField: studyField.trim(),
        avatarUrl: avatarUrl ?? '',
        seekingSkills: seeking
          .split(',')
          .map((entry) => entry.trim())
          .filter(Boolean)
          .slice(0, 12),
        dnd,
        alertsPerHour,
      });
      setUser(updated);
      showToast('Profil mis à jour.', 'success');
      router.back();
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : 'Enregistrement impossible.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen keyboard>
      <ScreenHeader title="Mon profil" subtitle="Ce que les autres voient de toi." />

      <View style={styles.avatarSection}>
        <Pressable onPress={() => void pickAvatar()} style={styles.avatarWrap}>
          <Avatar name={user.username} uri={avatarUrl} size={84} />
          <View style={styles.cameraBadge}>
            <Ionicons name="camera-outline" size={14} color={colors.surface} />
          </View>
        </Pressable>
        <View style={styles.avatarText}>
          <AppText variant="label">Photo de profil</AppText>
          <AppText variant="micro" color={colors.muted}>
            {uploading ? 'Envoi en cours…' : 'JPG, PNG ou WebP · 5 Mo max'}
          </AppText>
          {avatarUrl ? (
            <Pressable onPress={() => setAvatarUrl(null)}>
              <AppText variant="micro" color={colors.danger} style={styles.removeAvatar}>
                Retirer la photo
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.form}>
        <Field
          label="Prénom ou pseudo"
          value={username}
          onChangeText={setUsername}
          maxLength={30}
        />
        <Field
          label="Bio"
          value={bio}
          onChangeText={setBio}
          multiline
          numberOfLines={4}
          maxLength={280}
          hint={`${bio.length}/280 — une phrase sur toi et ce que tu aimes expliquer.`}
        />
        <View style={styles.row}>
          <View style={styles.half}>
            <Field label="Niveau" value={studyLevel} onChangeText={setStudyLevel} maxLength={60} />
          </View>
          <View style={styles.half}>
            <Field
              label="Filière"
              value={studyField}
              onChangeText={setStudyField}
              maxLength={90}
            />
          </View>
        </View>
        <Field
          label="Ce que tu aimerais apprendre"
          value={seeking}
          onChangeText={setSeeking}
          placeholder="SQL, Docker, architecture…"
          hint="Sépare par des virgules (12 maximum)."
        />

        <SectionLabel label="Notifications & disponibilité" />
        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <AppText variant="label">Ne pas déranger</AppText>
            <AppText variant="micro" color={colors.muted}>
              Coupe les alertes SOS sans passer en mode pause.
            </AppText>
          </View>
          <Switch
            value={dnd}
            onValueChange={setDnd}
            trackColor={{ false: colors.surfaceSunken, true: colors.ink }}
            thumbColor={colors.surface}
          />
        </View>

        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <AppText variant="label">Alertes par heure</AppText>
            <AppText variant="micro" color={colors.muted}>
              Plafond de SOS reçus chaque heure.
            </AppText>
          </View>
          <View style={styles.stepper}>
            <Pressable
              onPress={() => setAlertsPerHour((value) => Math.max(0, value - 1))}
              style={styles.stepperButton}
            >
              <Ionicons name="remove" size={15} color={colors.ink} />
            </Pressable>
            <AppText variant="bodyStrong" style={styles.stepperValue}>
              {alertsPerHour}
            </AppText>
            <Pressable
              onPress={() => setAlertsPerHour((value) => Math.min(20, value + 1))}
              style={styles.stepperButton}
            >
              <Ionicons name="add" size={15} color={colors.ink} />
            </Pressable>
          </View>
        </View>

        <Button label="Enregistrer" onPress={() => void save()} loading={saving} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.lg,
    marginBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  avatarWrap: { position: 'relative' },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  avatarText: { flex: 1, gap: 2 },
  removeAvatar: { textDecorationLine: 'underline', marginTop: 2 },
  form: { gap: spacing.lg, paddingBottom: spacing.xxl },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  settingText: { flex: 1, gap: 1 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    padding: 3,
    gap: spacing.sm,
  },
  stepperButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: { minWidth: 18, textAlign: 'center' },
});
