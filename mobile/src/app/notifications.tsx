import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationDto } from '@skillswap/shared';
import { timeAgo } from '@skillswap/shared';
import { colors, radii, spacing } from '../theme';
import {
  AppText,
  Button,
  EmptyState,
  Screen,
  ScreenHeader,
  useToast,
} from '../components/ui';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';

const iconForType: Record<string, keyof typeof Ionicons.glyphMap> = {
  SOS_ALERT: 'flash-outline',
  SOS_OFFER: 'hand-left-outline',
  SOS_ACCEPTED: 'checkmark-circle-outline',
  SOS_EXPIRED: 'time-outline',
  SESSION_CLOSED: 'chatbubbles-outline',
  SESSION_TIMEOUT: 'alarm-outline',
  SESSION_EXTENDED: 'add-circle-outline',
  EXTENSION_REQUEST: 'hourglass-outline',
  RATING: 'star-outline',
  BADGE: 'ribbon-outline',
  POINTS: 'sparkles-outline',
  REPORT: 'flag-outline',
  REPORT_UPDATE: 'shield-checkmark-outline',
  WELCOME: 'hand-left-outline',
  TEST: 'notifications-outline',
};

export default function NotificationsScreen() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const notificationsQuery = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: () => api.get<NotificationDto[]>('/notifications?limit=60'),
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onNew = (notification: NotificationDto) => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      showToast(notification.title, 'info');
    };
    socket.on('notification:new', onNew);
    return () => {
      socket.off('notification:new', onNew);
    };
  }, [queryClient, showToast]);

  const readAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      showToast('Toutes les notifications sont lues.', 'success');
    },
  });

  const openNotification = async (notification: NotificationDto) => {
    if (!notification.read) {
      try {
        await api.post(`/notifications/${notification.id}/read`);
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      } catch {
        // la navigation reste prioritaire
      }
    }

    const data = notification.data ?? {};
    const sessionId = typeof data.sessionId === 'string' ? data.sessionId : null;
    const sosId = typeof data.sosId === 'string' ? data.sosId : null;

    if (sessionId) router.push(`/session/${sessionId}`);
    else if (sosId) router.push(`/sos/${sosId}`);
  };

  const items = notificationsQuery.data ?? [];
  const unread = items.filter((item) => !item.read).length;

  return (
    <Screen
      onRefresh={() => void notificationsQuery.refetch()}
      refreshing={notificationsQuery.isRefetching}
    >
      <ScreenHeader
        title="Notifications"
        subtitle={unread > 0 ? `${unread} non lue${unread > 1 ? 's' : ''}` : 'Tout est à jour.'}
      />

      {unread > 0 ? (
        <View style={styles.markAll}>
          <Button
            label="Tout marquer comme lu"
            variant="secondary"
            size="sm"
            onPress={() => readAll.mutate()}
            loading={readAll.isPending}
          />
        </View>
      ) : null}

      {notificationsQuery.isLoading ? (
        <View style={styles.loading}>
          <AppText variant="caption" color={colors.muted}>
            Chargement…
          </AppText>
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          title="Aucune notification"
          body="Les SOS ciblés, propositions et badges apparaîtront ici."
          actionLabel="Retour au fil"
          onAction={() => router.replace('/')}
        />
      ) : (
        <View style={styles.list}>
          {items.map((notification) => (
            <Pressable
              key={notification.id}
              onPress={() => void openNotification(notification)}
              style={({ pressed }) => [
                styles.row,
                !notification.read && styles.rowUnread,
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.iconWrap, !notification.read && styles.iconUnread]}>
                <Ionicons
                  name={iconForType[notification.type] ?? 'notifications-outline'}
                  size={17}
                  color={colors.ink}
                />
              </View>
              <View style={styles.texts}>
                <View style={styles.titleRow}>
                  <AppText variant="label" numberOfLines={1} style={styles.title}>
                    {notification.title}
                  </AppText>
                  {!notification.read ? <View style={styles.dot} /> : null}
                </View>
                <AppText variant="micro" color={colors.inkSoft} style={styles.body}>
                  {notification.body}
                </AppText>
                <AppText variant="micro" color={colors.mutedSoft}>
                  {timeAgo(notification.createdAt)}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={15} color={colors.mutedSoft} />
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  markAll: { alignSelf: 'flex-end', marginBottom: spacing.md },
  loading: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  list: { gap: spacing.sm, paddingBottom: spacing.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  rowUnread: { backgroundColor: colors.surfaceMuted, borderColor: colors.surfaceMuted },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconUnread: { backgroundColor: colors.surface },
  texts: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { flexShrink: 1, fontSize: 13 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger },
  body: { lineHeight: 17, fontSize: 11.5 },
});
