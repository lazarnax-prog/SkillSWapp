import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Paginated, SessionDto } from '@skillswap/shared';
import { colors, radii, spacing } from '../../theme';
import { AppText, EmptyState, Logo, Screen, useToast } from '../../components/ui';
import { SessionCard } from '../../components/SessionCard';
import { api, buildQuery } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useAuth } from '../../store/auth';

type Filter = 'active' | 'closed';

export default function SessionsScreen() {
  const user = useAuth((state) => state.user);
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>('active');

  const sessionsQuery = useQuery({
    queryKey: ['sessions', filter],
    queryFn: () =>
      api.get<Paginated<SessionDto>>(
        `/sessions${buildQuery({ status: filter, role: 'all', limit: 30 })}`,
      ),
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    };
    const onClosed = () => {
      refresh();
      showToast('Une session vient d’être clôturée.', 'info');
    };
    socket.on('session:closed', onClosed);
    socket.on('sos:accepted', refresh);
    return () => {
      socket.off('session:closed', onClosed);
      socket.off('sos:accepted', refresh);
    };
  }, [queryClient, showToast]);

  const items = sessionsQuery.data?.items ?? [];

  return (
    <Screen
      onRefresh={() => void sessionsQuery.refetch()}
      refreshing={sessionsQuery.isRefetching}
    >
      <View style={styles.topBar}>
        <Logo size="sm" />
        <Pressable style={styles.iconButton} onPress={() => router.push('/notifications')}>
          <Ionicons name="notifications-outline" size={19} color={colors.ink} />
        </Pressable>
      </View>

      <View style={styles.head}>
        <AppText style={styles.title}>Tes échanges</AppText>
        <AppText variant="body" color={colors.muted}>
          Les sessions où tu as donné — ou reçu — un coup de main.
        </AppText>
      </View>

      <View style={styles.segments}>
        {(
          [
            { key: 'active', label: 'En cours' },
            { key: 'closed', label: 'Historique' },
          ] as const
        ).map((segment) => {
          const active = filter === segment.key;
          return (
            <Pressable
              key={segment.key}
              onPress={() => setFilter(segment.key)}
              style={[styles.segment, active && styles.segmentActive]}
            >
              <AppText
                variant="label"
                color={active ? colors.surface : colors.muted}
                style={styles.segmentText}
              >
                {segment.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {sessionsQuery.isLoading ? (
        <View style={styles.loading}>
          <AppText variant="caption" color={colors.muted}>
            Chargement de tes échanges…
          </AppText>
        </View>
      ) : sessionsQuery.isError ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Impossible de charger l’historique"
          body="Vérifie ta connexion puis réessaie."
          actionLabel="Réessayer"
          onAction={() => void sessionsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={filter === 'active' ? 'chatbubbles-outline' : 'time-outline'}
          title={filter === 'active' ? 'Aucune session en cours' : 'Pas encore d’historique'}
          body={
            filter === 'active'
              ? 'Accepte une proposition d’aide ou propose la tienne depuis le fil des SOS.'
              : 'Tes sessions clôturées apparaîtront ici, avec la note et le résumé.'
          }
          actionLabel={filter === 'active' ? 'Voir les SOS' : undefined}
          onAction={filter === 'active' ? () => router.push('/') : undefined}
        />
      ) : (
        <View style={styles.list}>
          {items.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              meId={user?.id ?? ''}
              onPress={() => router.push(`/session/${session.id}`)}
            />
          ))}
        </View>
      )}

      <View style={styles.note}>
        <Ionicons name="timer-outline" size={14} color={colors.muted} />
        <AppText variant="micro" color={colors.muted} style={styles.noteText}>
          Chaque session dure 10 ou 15 minutes, prolongeable une fois de 5 minutes si vous êtes
          deux à le vouloir.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  head: { gap: 4, marginBottom: spacing.xl },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1.2,
  },
  segments: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    padding: 4,
    marginBottom: spacing.xl,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: radii.pill,
  },
  segmentActive: { backgroundColor: colors.ink },
  segmentText: { fontSize: 12.5 },
  list: { gap: spacing.md },
  loading: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  noteText: { textAlign: 'center', fontSize: 10, lineHeight: 14 },
});
