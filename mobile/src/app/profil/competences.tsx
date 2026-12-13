import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { SkillDto, UserDto } from '@skillswap/shared';
import { colors, spacing } from '../../theme';
import { AppText, Button, Screen, ScreenHeader, useToast } from '../../components/ui';
import { SkillPicker, type SelectedSkill } from '../../components/SkillPicker';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../store/auth';

export default function ProfileSkillsScreen() {
  const user = useAuth((state) => state.user);
  const setUser = useAuth((state) => state.setUser);
  const { showToast } = useToast();
  const [selected, setSelected] = useState<SelectedSkill[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setSelected(
        user.skills.map((entry) => ({ skillId: entry.skillId, proficiency: entry.proficiency })),
      );
    }
  }, [user]);

  const skillsQuery = useQuery({
    queryKey: ['skills', 'all'],
    queryFn: () => api.get<SkillDto[]>('/skills?limit=100'),
    staleTime: 10 * 60 * 1000,
  });

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api.put<UserDto>('/users/me/skills', { skills: selected });
      setUser(updated);
      showToast('Compétences mises à jour.', 'success');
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
    <Screen>
      <ScreenHeader
        title="Mes compétences"
        subtitle="Celles que tu peux expliquer aux autres."
      />

      <View style={styles.intro}>
        <AppText variant="body" color={colors.muted}>
          Un SOS ciblé part vers toi uniquement si l’auteur cherche une de ces compétences.
          Sois honnête sur ton niveau : mieux vaut 5 compétences solides que 20 approximatives.
        </AppText>
      </View>

      {skillsQuery.isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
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
          label={`Enregistrer (${selected.length})`}
          onPress={() => void save()}
          loading={saving}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { paddingBottom: spacing.lg },
  loading: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  footer: { marginTop: spacing.xxl, paddingBottom: spacing.lg },
});
