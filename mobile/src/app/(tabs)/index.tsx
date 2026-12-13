import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  NotificationDto,
  Paginated,
  SkillDto,
  SosDto,
} from '@skillswap/shared';
import { colors, radii, shadows, spacing, typography } from '../../theme';
import {
  AppText,
  Avatar,
  EmptyState,
  Field,
  Logo,
  Screen,
  useToast,
} from '../../components/ui';
import { AvailabilityToggle } from '../../components/AvailabilityToggle';
import { SosCard } from '../../components/SosCard';
import { SectionLabel } from '../../components/SectionLabel';
import { api, buildQuery } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useAuth } from '../../store/auth';

export default function SosFeedScreen() {
  const user = useAuth((state) => state.user);
  const setAvailability = useAuth((state) => state.setAvailability);
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();

  const [search, setSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [matchedOnly, setMatchedOnly] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setSearchTerm(search.trim()), 320);
    return () => clearTimeout(timeout);
  }, [search]);

  const feedQuery = useQuery({
    queryKey: ['sos', { q: searchTerm, skill: selectedSkill, matched: matchedOnly }],
    queryFn: () =>
      api.get<Paginated<SosDto>>(
        `/sos${buildQuery({
          status: 'OPEN',
          q: searchTerm,
          skill: selectedSkill ?? undefined,
          matched: matchedOnly ? 'true' : undefined,
          limit: 30,
        })}`,
      ),
  });

  const skillsQuery = useQuery({
    queryKey: ['skills', 'popular'],
    queryFn: () => api.get<SkillDto[]>('/skills?popular=true&limit=7'),
    staleTime: 5 * 60 * 1000,
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => api.get<{ count: number }>('/notifications/unread-count'),
    refetchInterval: 60_000,
  });

  const availabilityMutation = useMutation({
    mutationFn: (next: boolean) => setAvailability(next),
    onSuccess: (_, next) => {
      showToast(
        next ? 'Tu es dispo. Les SOS ciblés vont arriver.' : 'Mode pause activé. Repose-toi.',
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['sos'] });
    },
    onError: () => showToast('Impossible de changer ta disponibilité.', 'error'),
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const refreshFeed = () => {
      void queryClient.invalidateQueries({ queryKey: ['sos'] });
    };
    const onCreated = (sos: SosDto) => {
      refreshFeed();
      if (sos.author.id !== user?.id) {
        showToast(`Nouveau SOS de ${sos.author.username}`, 'info');
      }
    };
    const onNotification = (notification: NotificationDto) => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      showToast(notification.title, 'info');
    };

    socket.on('sos:created', onCreated);
    socket.on('sos:accepted', refreshFeed);
    socket.on('sos:expired', refreshFeed);
    socket.on('notification:new', onNotification);

    return () => {
      socket.off('sos:created', onCreated);
      socket.off('sos:accepted', refreshFeed);
      socket.off('sos:expired', refreshFeed);
      socket.off('notification:new', onNotification);
    };
  }, [queryClient, showToast, user?.id]);

  const items = feedQuery.data?.items ?? [];
  const unread = notificationsQuery.data?.count ?? 0;
  const popular = useMemo(() => skillsQuery.data ?? [], [skillsQuery.data]);

  return (
    <View style={styles.root}>
      <Screen
        onRefresh={() => void feedQuery.refetch()}
        refreshing={feedQuery.isRefetching}
        contentStyle={styles.content}
      >
        <View style={styles.topBar}>
          <Logo size="sm" />
          <View style={styles.topActions}>
            <Pressable onPress={() => router.push('/notifications')} style={styles.iconButton}>
              <Ionicons name="notifications-outline" size={19} color={colors.ink} />
              {unread > 0 ? <View style={styles.unreadDot} /> : null}
            </Pressable>
            {user ? (
              <Pressable onPress={() => router.push('/entraide')}>
                <Avatar name={user.username} uri={user.avatarUrl} size={36} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.hero}>
          <AppText style={styles.heroTitle}>Un coup de main ?</AppText>
          <AppText variant="body" color={colors.muted} style={styles.heroSubtitle}>
            Quelques minutes pour débloquer quelqu’un.
          </AppText>
        </View>

        <AvailabilityToggle
          value={Boolean(user?.isAvailable)}
          onChange={(next) => availabilityMutation.mutate(next)}
          loading={availabilityMutation.isPending}
          compact
        />

        <Field
          placeholder="Chercher un blocage, une techno…"
          icon="search-outline"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          autoCapitalize="none"
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Pressable
            onPress={() => {
              setMatchedOnly((value) => !value);
              setSelectedSkill(null);
            }}
            style={[styles.chip, matchedOnly && styles.chipActive]}
          >
            <Ionicons
              name="sparkles-outline"
              size={13}
              color={matchedOnly ? colors.surface : colors.inkSoft}
            />
            <AppText
              variant="caption"
              color={matchedOnly ? colors.surface : colors.inkSoft}
              style={styles.chipText}
            >
              Pour moi
            </AppText>
          </Pressable>
          {popular.map((skill) => {
            const active = selectedSkill === skill.slug;
            return (
              <Pressable
                key={skill.id}
                onPress={() => {
                  setSelectedSkill(active ? null : skill.slug);
                  setMatchedOnly(false);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <AppText
                  variant="caption"
                  color={active ? colors.surface : colors.inkSoft}
                  style={styles.chipText}
                >
                  {skill.name}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.listHeader}>
          <SectionLabel label={`SOS ouverts${items.length ? ` · ${items.length}` : ''}`} />
          {feedQuery.isFetching ? (
            <ActivityIndicator size="small" color={colors.muted} />
          ) : null}
        </View>

        {feedQuery.isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.ink} />
            <AppText variant="caption" color={colors.muted}>
              On regarde qui a besoin d’aide…
            </AppText>
          </View>
        ) : feedQuery.isError ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Impossible de charger le fil"
            body="Vérifie que l’API est lancée puis réessaie."
            actionLabel="Réessayer"
            onAction={() => void feedQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={matchedOnly ? 'sparkles-outline' : 'checkmark-done-outline'}
            title={matchedOnly ? 'Aucun SOS pour tes compétences' : 'Le calme plat'}
            body={
              matchedOnly
                ? 'Ajoute des compétences à ton profil pour recevoir plus de SOS ciblés.'
                : 'Personne ne bloque pour l’instant. Publie un SOS ou reviens dans quelques minutes.'
            }
            actionLabel="Publier un SOS"
            onAction={() => router.push('/sos/nouveau')}
          />
        ) : (
          <View style={styles.list}>
            {items.map((sos) => (
              <SosCard key={sos.id} sos={sos} onPress={() => router.push(`/sos/${sos.id}`)} />
            ))}
          </View>
        )}

        <View style={styles.bottomNote}>
          <Ionicons name="shield-checkmark-outline" size={14} color={colors.muted} />
          <AppText variant="micro" color={colors.muted} style={styles.bottomText}>
            Entraide entre étudiants · 10 à 15 minutes · un coup de main, pas un devoir tout fait.
          </AppText>
        </View>
      </Screen>

      <Pressable
        onPress={() => router.push('/sos/nouveau')}
        style={({ pressed }) => [
          styles.fab,
          { maxWidth: Math.min(width - 40, 360) },
          pressed && { transform: [{ scale: 0.98 }] },
        ]}
      >
        <Ionicons name="add" size={20} color={colors.surface} />
        <AppText style={styles.fabText}>Publier un SOS</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: 120 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  unreadDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.danger,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  hero: { gap: 3, marginBottom: spacing.lg },
  heroTitle: { ...typography.display, fontSize: 34, lineHeight: 38 },
  heroSubtitle: { fontSize: 14.5 },
  chips: { gap: spacing.xs, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  chipActive: { backgroundColor: colors.ink },
  chipText: { fontSize: 11.5 },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  list: { gap: spacing.md },
  loading: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxxl },
  bottomNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  bottomText: { textAlign: 'center', fontSize: 10, lineHeight: 14 },
  fab: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    bottom: spacing.lg,
    height: 54,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    ...shadows.floating,
  },
  fabText: {
    color: colors.surface,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15.5,
    letterSpacing: -0.1,
  },
});
