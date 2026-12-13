import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import type { SkillDto, UserDto } from '@skillswap/shared';
import { colors, radii, spacing } from '../../theme';
import { AppText, Button, Screen, ScreenHeader, useToast } from '../../components/ui';
import { SkillPicker, type SelectedSkill } from '../../components/SkillPicker';
import { api } from '../../lib/api';
import { useAuth } from '../../store/auth';

export default function OnboardingSkillsScreen() {
  const user = useAuth((state) => state.user);
  const setUser = useAuth((state) => state.setUser);
  const { showToast } = useToast();
  const [selected, setSelected] = useState<SelectedSkill[]>(
    user?.skills.map((entry) => ({ skillId: entry.skillId, proficiency: entry.proficiency })) ?? [],
  );
  const [saving, setSaving] = useState(false);

  const skillsQuery = useQuery({
    queryKey: ['skills', 'all'],
    queryFn: () => api.get<SkillDto[]>('/skills?limit=100'),
    staleTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (user) {
      setSelected(
        user.skills.map((entry) => ({ skillId: entry.skillId, proficiency: entry.proficiency })),
      );
    }
  }, [user]);

  const save = async () => {
    if (selected.length === 0) return;
    setSaving(true);
    try {
      const updated = await api.put<UserDto>('/users/me/skills', { skills: selected });
      setUser(updated);
      showToast('Compétences enregistrées. Tu es prêt·e !', 'success');
      router.replace('/');
    } catch {
      showToast('Impossible d’enregistrer tes compétences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader back={false} right={<View />} />
      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <View style={styles.progressFill} />
        </View>
        <AppText variant="micro" color={colors.muted}>
          ÉTAPE 2 / 2
        </AppText>
      </View>

      <View style={styles.head}>
        <View style={styles.iconWrap}>
          <Ionicons name="sparkles-outline" size={20} color={colors.ink} />
        </View>
        <AppText style={styles.title}>Sur quoi peux-tu aider ?</AppText>
        <AppText variant="body" color={colors.muted}>
          Choisis les compétences que tu maîtrises assez pour les expliquer. Tu pourras les
          ajuster à tout moment.
        </AppText>
      </View>

      {skillsQuery.isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : skillsQuery.isError ? (
        <View style={styles.errorBox}>
          <Ionicons name="cloud-offline-outline" size={17} color={colors.danger} />
          <AppText variant="caption" color={colors.danger} style={styles.errorText}>
            Impossible de charger les compétences.
          </AppText>
          <Button
            label="Réessayer"
            size="sm"
            variant="secondary"
            fullWidth={false}
            onPress={() => void skillsQuery.refetch()}
          />
        </View>
      ) : (
        <SkillPicker
          skills={skillsQuery.data ?? []}
          value={selected}
          onChange={setSelected}
          max={24}
        />
      )}

      <View style={styles.footer}>
        <Button
          label={selected.length > 0 ? `Continuer (${selected.length})` : 'Choisis une compétence'}
          onPress={save}
          loading={saving}
          disabled={selected.length === 0}
          iconRight="arrow-forward"
        />
        <Button
          label="Plus tard"
          variant="ghost"
          size="sm"
          onPress={() => router.replace('/')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  progressRow: { gap: 6, marginTop: spacing.sm, marginBottom: spacing.xl },
  progressTrack: { height: 3, borderRadius: 2, backgroundColor: colors.surfaceMuted },
  progressFill: { width: '100%', height: 3, borderRadius: 2, backgroundColor: colors.ink },
  head: { gap: spacing.sm, marginBottom: spacing.xl },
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
  loading: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    flexWrap: 'wrap',
  },
  errorText: { flex: 1, minWidth: 120 },
  footer: { gap: spacing.sm, marginTop: spacing.xxl, paddingBottom: spacing.lg },
});
