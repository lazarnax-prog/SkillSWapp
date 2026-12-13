import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { SkillDto } from '@skillswap/shared';
import { colors, radii, spacing } from '../theme';
import { AppText, EmptyState, Field } from './ui';

interface SkillSelectorProps {
  skills: SkillDto[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  max?: number;
}

export function SkillSelector({ skills, selectedIds, onChange, max = 3 }: SkillSelectorProps) {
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

  const toggle = (skill: SkillDto) => {
    if (selectedIds.includes(skill.id)) {
      onChange(selectedIds.filter((id) => id !== skill.id));
      return;
    }
    if (selectedIds.length >= max) return;
    onChange([...selectedIds, skill.id]);
  };

  return (
    <View style={styles.container}>
      <Field
        placeholder="Chercher parmi 20+ compétences…"
        icon="search-outline"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>
        {categories.map((entry) => {
          const active = entry === category;
          return (
            <Pressable
              key={entry}
              onPress={() => setCategory(entry)}
              style={[styles.category, active && styles.categoryActive]}
            >
              <AppText variant="caption" color={active ? colors.surface : colors.inkSoft} style={styles.categoryText}>
                {entry}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.chips}>
        {skills
          .filter((skill) => selectedIds.includes(skill.id))
          .map((skill) => (
            <Pressable key={skill.id} onPress={() => toggle(skill)} style={styles.selectedChip}>
              <AppText variant="caption" color={colors.surface} style={styles.selectedText}>
                {skill.name}
              </AppText>
              <Ionicons name="close" size={12} color={colors.surface} />
            </Pressable>
          ))}
        {selectedIds.length === 0 ? (
          <AppText variant="micro" color={colors.muted}>
            Choisis 1 à {max} compétences ({selectedIds.length}/{max}).
          </AppText>
        ) : null}
      </View>

      {filtered.length === 0 ? (
        <EmptyState icon="search-outline" title="Aucune compétence" body="Essaie un autre mot-clé." />
      ) : (
        <View style={styles.list}>
          {filtered.map((skill) => {
            const selected = selectedIds.includes(skill.id);
            return (
              <Pressable
                key={skill.id}
                onPress={() => toggle(skill)}
                style={({ pressed }) => [
                  styles.row,
                  selected && styles.rowSelected,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <View style={[styles.check, selected && styles.checkSelected]}>
                  {selected ? <Ionicons name="checkmark" size={12} color={colors.surface} /> : null}
                </View>
                <AppText variant="bodyStrong" style={styles.name} numberOfLines={1}>
                  {skill.name}
                </AppText>
                <AppText variant="micro" color={colors.muted}>
                  {skill.category}
                </AppText>
              </Pressable>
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
  categoryText: { fontSize: 11 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.ink,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  selectedText: { fontSize: 11 },
  list: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowSelected: { backgroundColor: colors.surfaceMuted },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  name: { flex: 1, fontSize: 13.5 },
});
