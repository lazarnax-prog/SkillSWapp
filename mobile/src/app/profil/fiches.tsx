import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '../../theme';
import {
  AppText,
  Button,
  EmptyState,
  Field,
  Pill,
  Screen,
  ScreenHeader,
  useToast,
} from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { formatDateTime } from '@skillswap/shared';

interface FavoriteDto {
  id: string;
  title: string;
  content: string;
  sessionId: string | null;
  createdAt: string;
}

export default function FavoritesScreen() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  const favoritesQuery = useQuery({
    queryKey: ['favorites'],
    queryFn: () => api.get<FavoriteDto[]>('/users/me/favorites'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/users/me/favorites/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['favorites'] });
      showToast('Fiche supprimée.', 'success');
    },
    onError: () => showToast('Suppression impossible.', 'error'),
  });

  const confirmDelete = (favorite: FavoriteDto) => {
    if (Platform.OS === 'web') {
      deleteMut.mutate(favorite.id);
      return;
    }
    Alert.alert('Supprimer cette fiche ?', favorite.title, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => deleteMut.mutate(favorite.id) },
    ]);
  };

  const create = async () => {
    if (title.trim().length < 2 || content.trim().length < 2) {
      showToast('Titre et contenu sont requis.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post('/users/me/favorites', {
        title: title.trim(),
        content: content.trim(),
      });
      setTitle('');
      setContent('');
      setShowForm(false);
      void queryClient.invalidateQueries({ queryKey: ['favorites'] });
      showToast('Fiche ajoutée.', 'success');
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Ajout impossible.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const items = favoritesQuery.data ?? [];

  return (
    <Screen
      keyboard
      onRefresh={() => void favoritesQuery.refetch()}
      refreshing={favoritesQuery.isRefetching}
    >
      <ScreenHeader
        title="Mes fiches"
        subtitle="Les solutions à garder sous la main."
        right={
          <Pressable onPress={() => setShowForm((value) => !value)} style={styles.addButton}>
            <Ionicons name={showForm ? 'close' : 'add'} size={18} color={colors.ink} />
          </Pressable>
        }
      />

      {showForm ? (
        <View style={styles.form}>
          <Field
            label="Titre"
            placeholder="Ex. LEFT JOIN + COUNT pour garder les zéros"
            value={title}
            onChangeText={setTitle}
            maxLength={120}
          />
          <Field
            label="La solution"
            placeholder="Deux phrases, un extrait, le déclic…"
            value={content}
            onChangeText={setContent}
            multiline
            numberOfLines={4}
            maxLength={4000}
          />
          <Button label="Ajouter la fiche" onPress={() => void create()} loading={saving} />
        </View>
      ) : null}

      {favoritesQuery.isLoading ? (
        <View style={styles.loading}>
          <AppText variant="caption" color={colors.muted}>
            Chargement…
          </AppText>
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="bookmark-outline"
          title="Aucune fiche pour l’instant"
          body="À la fin d’une session, enregistre la solution pour la retrouver en deux secondes."
          actionLabel="Créer une fiche"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <View style={styles.list}>
          {items.map((favorite) => (
            <View key={favorite.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.cardIcon}>
                  <Ionicons name="bookmark-outline" size={16} color={colors.inkSoft} />
                </View>
                <View style={styles.cardTitles}>
                  <AppText variant="bodyStrong" style={styles.cardTitle} numberOfLines={2}>
                    {favorite.title}
                  </AppText>
                  <AppText variant="micro" color={colors.muted}>
                    {formatDateTime(favorite.createdAt)}
                  </AppText>
                </View>
                <Pressable onPress={() => confirmDelete(favorite)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={16} color={colors.muted} />
                </Pressable>
              </View>
              <AppText variant="body" color={colors.inkSoft} style={styles.content}>
                {favorite.content}
              </AppText>
              {favorite.sessionId ? (
                <Pill label="Issue d’une session" variant="muted" />
              ) : null}
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: {
    gap: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  loading: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  list: { gap: spacing.md, paddingBottom: spacing.xxl },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitles: { flex: 1, gap: 1 },
  cardTitle: { fontSize: 14.5, lineHeight: 19 },
  content: { fontSize: 13.5, lineHeight: 20 },
});
