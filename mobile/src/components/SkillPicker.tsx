import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Proficiency, SkillDto } from '@skillswap/shared';
import { PROFICIENCY_LABELS } from '@skillswap/shared';
import { colors, fonts, radii, spacing } from '../theme';
import { AppText, EmptyState, Field } from './ui';

export interface SelectedSkill {
  skillId: string;
  proficiency: Proficiency;
}

interface SkillPickerProps {
  skills: SkillDto[];
  value: SelectedSkill[];
  onChange: (next: SelectedSkill[]) => void;
  max?: number;
}

const proficiencyOptions: Proficiency[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

export function SkillPicker({ skills, value, onChange, max = 24 }: SkillPickerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Toutes');

  const categories = useMemo(
    () => ['Toutes', ...Array.from(new Set(skills.map((skill) => skill.category)))],
    [skills],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return skills.filter((skill) => {
      const matchesCategory = category === 'Toutes' || skill.category === category;
      const matchesQuery = !normalized || skill.name.toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [skills, query, category]);

  const selectedMap = useMemo(
    () => new Map(value.map((entry) => [entry.skillId, entry.proficiency])),
    [value],
  );

  const toggle = (skill: SkillDto) => {
    if (selectedMap.has(skill.id)) {
      onChange(value.filter((entry) => entry.skillId !== skill.id));
      return;
    }
    if (value.length >= max) return;
    onChange([...value, { skillId: skill.id, proficiency: 'INTERMEDIATE' }]);
  };

  const setProficiency = (skillId: string, proficiency: Proficiency) => {
    onChange(value.map((entry) => (entry.skillId === skillId ? { ...entry, proficiency } : entry)));
  };

  return (
    <View style={styles.container}>
      <Field
        placeholder="Rechercher une compétence…"
        icon="search-outline"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        returnKeyType="search"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categories}
      >
        {categories.map((entry) => {
          const active = entry === category;
          return (
            <Pressable
              key={entry}
              onPress={() => setCategory(entry)}
              style={[styles.category, active && styles.categoryActive]}
            >
              <AppText
                variant="caption"
                color={active ? colors.surface : colors.inkSoft}
                style={styles.categoryText}
              >
                {entry}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      <AppText variant="micro" color={colors.muted} style={styles.counter}>
        {value.length} / {max} compétence{max > 1 ? 's' : ''} sélectionnée{value.length > 1 ? 's' : ''}
      </AppText>

      {filtered.length === 0 ? (
        <EmptyState icon="search-outline" title="Aucune compétence trouvée" body="Essaie un autre mot-clé." />
      ) : (
        <View style={styles.list}>
          {filtered.map((skill) => {
            const selected = selectedMap.has(skill.id);
            return (
              <View key={skill.id} style={styles.skillBlock}>
                <Pressable
                  onPress={() => toggle(skill)}
                  style={({ pressed }) => [
                    styles.skillRow,
                    selected && styles.skillRowSelected,
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <View style={[styles.check, selected && styles.checkSelected]}>
                    {selected ? <Ionicons name="checkmark" size={13} color={colors.surface} /> : null}
                  </View>
                  <View style={styles.skillLabel}>
                    <AppText variant="bodyStrong" style={styles.skillName}>
                      {skill.name}
                    </AppText>
                    <AppText variant="micro" color={colors.muted}>
                      {skill.category}
                    </AppText>
                  </View>
                  {value.length >= max && !selected ? (
                    <AppText variant="micro" color={colors.mutedSoft}>
                      max
                    </AppText>
                  ) : null}
                </Pressable>

                {selected ? (
                  <View style={styles.proficiencyRow}>
                    {proficiencyOptions.map((option) => {
                      const active = selectedMap.get(skill.id) === option;
                      return (
                        <Pressable
                          key={option}
                          onPress={() => setProficiency(skill.id, option)}
                          style={[styles.proficiency, active && styles.proficiencyActive]}
                        >
                          <AppText
                            variant="micro"
                            color={active ? colors.surface : colors.muted}
                            style={styles.proficiencyText}
                          >
                            {PROFICIENCY_LABELS[option]}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  categories: { gap: spacing.xs, paddingVertical: 2 },
  category: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  categoryActive: { backgroundColor: colors.ink },
  categoryText: { fontSize: 11, letterSpacing: 0.1 },
  counter: { fontSize: 10.5 },
  list: { gap: spacing.sm },
  skillBlock: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  skillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  skillRowSelected: { backgroundColor: colors.surfaceMuted },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  skillLabel: { flex: 1, gap: 1 },
  skillName: { fontSize: 14 },
  proficiencyRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  proficiency: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  proficiencyActive: { backgroundColor: colors.ink },
  proficiencyText: { fontFamily: fonts.medium, fontSize: 9.5 },
});
