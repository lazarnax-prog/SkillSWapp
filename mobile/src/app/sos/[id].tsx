import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import type { OfferDto, SessionDto, SosDto } from '@skillswap/shared';
import { STATUS_LABELS, URGENCY_LABELS, timeAgo } from '@skillswap/shared';
import { colors, radii, shadows, spacing } from '../../theme';
import {
  AppText,
  Avatar,
  Button,
  CodeBlock,
  EmptyState,
  Field,
  Pill,
  Screen,
  ScreenHeader,
  useToast,
} from '../../components/ui';
import { SectionLabel } from '../../components/SectionLabel';
import { api, ApiError } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useAuth } from '../../store/auth';

const statusVariant: Record<
  SosDto['status'],
  'default' | 'success' | 'warning' | 'danger' | 'dark' | 'muted'
> = {
  OPEN: 'default',
  IN_PROGRESS: 'warning',
  RESOLVED: 'success',
  CANCELLED: 'muted',
  EXPIRED: 'muted',
};

export default function SosDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuth((state) => state.user);
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [offerModal, setOfferModal] = useState(false);
  const [message, setMessage] = useState('');
  const [sendingOffer, setSendingOffer] = useState(false);
  const [accepting, setAccepting] = useState<string | null>(null);

  const sosQuery = useQuery({
    queryKey: ['sos', id],
    queryFn: () => api.get<SosDto>(`/sos/${id}`),
    enabled: Boolean(id),
  });

  const sos = sosQuery.data;
  const isAuthor = Boolean(sos && user && sos.author.id === user.id);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !id) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['sos', id] });
    };
    const onOffer = (payload: { sosId: string; offer: OfferDto }) => {
      if (payload.sosId === id) {
        refresh();
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }
    };
    const onAccepted = (payload: { sosId: string }) => {
      if (payload.sosId === id) refresh();
    };
    const onExpired = (payload: { sosId: string }) => {
      if (payload.sosId === id) refresh();
    };

    socket.on('sos:offer', onOffer);
    socket.on('sos:accepted', onAccepted);
    socket.on('sos:expired', onExpired);
    return () => {
      socket.off('sos:offer', onOffer);
      socket.off('sos:accepted', onAccepted);
      socket.off('sos:expired', onExpired);
    };
  }, [id, queryClient]);

  const sendOffer = async () => {
    setSendingOffer(true);
    try {
      await api.post<OfferDto>(`/sos/${id}/offers`, { message: message.trim() || undefined });
      setOfferModal(false);
      setMessage('');
      showToast('Proposition envoyée. L’auteur va être prévenu.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['sos', id] });
      void queryClient.invalidateQueries({ queryKey: ['sos'] });
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : 'Impossible d’envoyer la proposition.',
        'error',
      );
    } finally {
      setSendingOffer(false);
    }
  };

  const acceptOffer = async (offer: OfferDto) => {
    setAccepting(offer.id);
    try {
      const session = await api.post<SessionDto>(`/sos/${id}/accept`, { offerId: offer.id });
      showToast('Aide acceptée. La session démarre !', 'success');
      void queryClient.invalidateQueries({ queryKey: ['sos'] });
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      router.replace(`/session/${session.id}`);
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : 'Impossible d’accepter cette proposition.',
        'error',
      );
    } finally {
      setAccepting(null);
    }
  };

  const cancelMut = useMutation({
    mutationFn: () => api.post<SosDto>(`/sos/${id}/cancel`),
    onSuccess: () => {
      showToast('SOS annulé.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['sos'] });
      sosQuery.refetch();
    },
    onError: (error) =>
      showToast(error instanceof ApiError ? error.message : 'Annulation impossible.', 'error'),
  });

  const confirmCancel = () => {
    if (Platform.OS === 'web') {
      cancelMut.mutate();
      return;
    }
    Alert.alert('Annuler ce SOS ?', 'Les aidants ayant proposé leur aide seront prévenus.', [
      { text: 'Garder', style: 'cancel' },
      { text: 'Annuler le SOS', style: 'destructive', onPress: () => cancelMut.mutate() },
    ]);
  };

  if (sosQuery.isLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  if (sosQuery.isError || !sos) {
    return (
      <Screen>
        <ScreenHeader title="SOS" />
        <EmptyState
          icon="help-circle-outline"
          title="Ce SOS n’est plus disponible"
          body="Il a peut-être été résolu ou retiré entre-temps."
          actionLabel="Retour au fil"
          onAction={() => router.replace('/')}
        />
      </Screen>
    );
  }

  const openSession = () => {
    if (sos.sessionId) router.push(`/session/${sos.sessionId}`);
  };
  const canOpenSession =
    Boolean(sos.sessionId) && (isAuthor || sos.myOffer?.status === 'ACCEPTED');
  const canOffer = !isAuthor && sos.status === 'OPEN' && !sos.myOffer;
  const pendingOffer = !isAuthor && sos.myOffer?.status === 'PENDING';
  const declinedOffer = !isAuthor && sos.myOffer?.status === 'DECLINED';

  return (
    <View style={styles.root}>
      <Screen
        onRefresh={() => void sosQuery.refetch()}
        refreshing={sosQuery.isRefetching}
        contentStyle={styles.content}
      >
        <ScreenHeader
          title=""
          right={
            <Pressable
              onPress={() => router.push(`/signaler?sosId=${sos.id}`)}
              style={styles.headerButton}
            >
              <Ionicons name="flag-outline" size={17} color={colors.muted} />
            </Pressable>
          }
        />

        <View style={styles.statusRow}>
          <Pill label={STATUS_LABELS[sos.status]} variant={statusVariant[sos.status]} />
          <AppText variant="micro" color={colors.muted}>
            {timeAgo(sos.createdAt)} · {sos.durationMinutes} min
          </AppText>
        </View>

        <AppText style={styles.title}>{sos.title}</AppText>

        <Pressable
          onPress={() => router.push(`/utilisateur/${sos.author.id}`)}
          style={styles.authorRow}
        >
          <Avatar name={sos.author.username} uri={sos.author.avatarUrl} size={38} />
          <View style={styles.authorText}>
            <AppText variant="label">{sos.author.username}</AppText>
            <AppText variant="micro" color={colors.muted}>
              {[sos.author.studyLevel, sos.author.studyField].filter(Boolean).join(' · ') ||
                'Étudiant·e'}
            </AppText>
          </View>
          <Pill label={`${sos.author.pointsBalance} pts`} variant="muted" />
          <Ionicons name="chevron-forward" size={15} color={colors.mutedSoft} />
        </Pressable>

        <View style={styles.section}>
          <SectionLabel label="Là où je bloque" />
          <AppText variant="body" color={colors.inkSoft} style={styles.description}>
            {sos.description}
          </AppText>
        </View>

        {sos.codeSnippet ? (
          <View style={styles.section}>
            <SectionLabel label={`Extrait ${sos.language ? `· ${sos.language}` : 'de code'}`} />
            <CodeBlock code={sos.codeSnippet} language={sos.language} />
          </View>
        ) : null}

        {sos.attachmentUrl ? (
          <View style={styles.section}>
            <SectionLabel label="Capture du blocage" />
            <Image source={{ uri: sos.attachmentUrl }} style={styles.attachment} />
          </View>
        ) : null}

        <View style={styles.metaCard}>
          <View style={styles.metaColumn}>
            <AppText variant="micro" color={colors.muted}>
              DURÉE
            </AppText>
            <AppText variant="bodyStrong">{sos.durationMinutes} minutes</AppText>
          </View>
          <View style={styles.metaDivider} />
          <View style={styles.metaColumn}>
            <AppText variant="micro" color={colors.muted}>
              URGENCE
            </AppText>
            <AppText variant="bodyStrong">{URGENCY_LABELS[sos.urgency]}</AppText>
          </View>
        </View>

        <View style={styles.skills}>
          {sos.skills.map((skill) => (
            <Pill key={skill.id} label={skill.name} variant="outline" />
          ))}
        </View>

        {isAuthor && sos.status === 'OPEN' ? (
          <View style={styles.section}>
            <View style={styles.offersHeader}>
              <SectionLabel label={`Propositions reçues · ${sos.offers?.length ?? 0}`} />
            </View>
            {sos.offers && sos.offers.length > 0 ? (
              <View style={styles.offerList}>
                {sos.offers.map((offer) => (
                  <View key={offer.id} style={styles.offerCard}>
                    <View style={styles.offerTop}>
                      <Avatar
                        name={offer.helper.username}
                        uri={offer.helper.avatarUrl}
                        size={34}
                      />
                      <View style={styles.offerText}>
                        <AppText variant="label">{offer.helper.username}</AppText>
                        <AppText variant="micro" color={colors.muted}>
                          {timeAgo(offer.createdAt)}
                          {offer.helper.studyLevel ? ` · ${offer.helper.studyLevel}` : ''}
                        </AppText>
                      </View>
                      {offer.status === 'ACCEPTED' ? (
                        <Pill label="Acceptée" variant="success" />
                      ) : null}
                    </View>
                    {offer.message ? (
                      <AppText variant="body" color={colors.inkSoft} style={styles.offerMessage}>
                        « {offer.message} »
                      </AppText>
                    ) : null}
                    {offer.status === 'PENDING' ? (
                      <Button
                        label="Accepter son aide"
                        size="sm"
                        onPress={() => void acceptOffer(offer)}
                        loading={accepting === offer.id}
                        icon="checkmark"
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.waitingCard}>
                <Ionicons name="radio-outline" size={18} color={colors.muted} />
                <View style={styles.waitingText}>
                  <AppText variant="label">Les aidants sont prévenus</AppText>
                  <AppText variant="micro" color={colors.muted}>
                    Dès qu’un camarade propose son aide, tu pourras accepter ici.
                  </AppText>
                </View>
              </View>
            )}
          </View>
        ) : null}

        {!isAuthor && sos.status === 'OPEN' && sos.myOffer ? (
          <View
            style={[
              styles.offerState,
              sos.myOffer.status === 'DECLINED' ? styles.offerDeclined : null,
            ]}
          >
            <Ionicons
              name={
                sos.myOffer.status === 'PENDING'
                  ? 'hourglass-outline'
                  : sos.myOffer.status === 'DECLINED'
                    ? 'close-circle-outline'
                    : 'checkmark-circle-outline'
              }
              size={18}
              color={sos.myOffer.status === 'DECLINED' ? colors.muted : colors.success}
            />
            <View style={styles.waitingText}>
              <AppText variant="label">
                {sos.myOffer.status === 'PENDING'
                  ? 'Ton aide est proposée'
                  : sos.myOffer.status === 'DECLINED'
                    ? 'Proposition non retenue'
                    : 'Ton aide a été acceptée'}
              </AppText>
              <AppText variant="micro" color={colors.muted}>
                {sos.myOffer.status === 'PENDING'
                  ? 'L’auteur du SOS va être notifié. Tu peux encore préciser ton approche.'
                  : sos.myOffer.status === 'DECLINED'
                    ? 'Un autre aidant a été choisi, ou le SOS a été retiré. Garde un œil au fil.'
                    : 'Ouvre la session pour commencer.'}
              </AppText>
            </View>
          </View>
        ) : null}

        <View style={styles.infoBox}>
          <View style={styles.infoRow}>
            <Ionicons name="time-outline" size={15} color={colors.inkSoft} />
            <AppText variant="micro" color={colors.inkSoft} style={styles.infoText}>
              Session de {sos.durationMinutes} min, prolongeable une fois de 5 min sur accord
              mutuel.
            </AppText>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="chatbubbles-outline" size={15} color={colors.inkSoft} />
            <AppText variant="micro" color={colors.inkSoft} style={styles.infoText}>
              Chat express, extraits de code synchronisés et minuteur partagé.
            </AppText>
          </View>
        </View>

        {isAuthor && sos.status === 'OPEN' ? (
          <Pressable onPress={confirmCancel} style={styles.cancelLink}>
            <AppText variant="caption" color={colors.danger}>
              Annuler mon SOS
            </AppText>
          </Pressable>
        ) : null}
      </Screen>

      <View style={styles.bottomBar}>
        {canOpenSession ? (
          <Button label="Ouvrir la session" icon="chatbubbles-outline" onPress={openSession} />
        ) : canOffer ? (
          <Button
            label={`Proposer mon aide (${sos.durationMinutes} min)`}
            icon="hand-left-outline"
            onPress={() => setOfferModal(true)}
          />
        ) : pendingOffer ? (
          <Button
            label="Modifier mon message d’aide"
            variant="secondary"
            onPress={() => {
              setMessage(sos.myOffer?.message ?? '');
              setOfferModal(true);
            }}
          />
        ) : declinedOffer ? (
          <Button label="Retour au fil" variant="secondary" onPress={() => router.replace('/')} />
        ) : sos.status === 'OPEN' && isAuthor ? (
          <View style={styles.waitingBar}>
            <ActivityIndicator size="small" color={colors.muted} />
            <AppText variant="caption" color={colors.muted}>
              En attente d’une proposition…
            </AppText>
          </View>
        ) : (
          <Button label="Publier un nouveau SOS" onPress={() => router.push('/sos/nouveau')} />
        )}
      </View>

      <Modal
        visible={offerModal}
        transparent
        animationType="slide"
        onRequestClose={() => setOfferModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setOfferModal(false)} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <AppText variant="headline" style={styles.modalTitle}>
            Proposer mon aide
          </AppText>
          <AppText variant="body" color={colors.muted}>
            Explique en une phrase comment tu comptes débloquer {sos.author.username}. Ça aide à
            choisir.
          </AppText>
          <Field
            label="Ton message (optionnel)"
            placeholder="Ex. Je peux t’expliquer INNER vs LEFT JOIN avec un exemple."
            multiline
            numberOfLines={3}
            maxLength={280}
            value={message}
            onChangeText={setMessage}
          />
          <Button
            label="Envoyer ma proposition"
            onPress={() => void sendOffer()}
            loading={sendingOffer}
            icon="paper-plane-outline"
          />
          <Button label="Annuler" variant="ghost" size="sm" onPress={() => setOfferModal(false)} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  content: { paddingBottom: 120 },
  headerButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 30,
    lineHeight: 35,
    letterSpacing: -1.1,
    marginBottom: spacing.lg,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  authorText: { flex: 1, gap: 1 },
  section: { marginTop: spacing.xl },
  description: { marginTop: spacing.sm, fontSize: 15, lineHeight: 23 },
  attachment: { marginTop: spacing.sm, width: '100%', height: 190, borderRadius: radii.lg },
  metaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginTop: spacing.xl,
  },
  metaColumn: { flex: 1, gap: 3 },
  metaDivider: { width: 1, height: 34, backgroundColor: colors.borderStrong, marginHorizontal: spacing.lg },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.md },
  offersHeader: { marginBottom: spacing.sm },
  offerList: { gap: spacing.sm },
  offerCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  offerTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  offerText: { flex: 1, gap: 1 },
  offerMessage: { fontSize: 13.5, lineHeight: 19 },
  waitingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  waitingText: { flex: 1, gap: 2 },
  offerState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.successSoft,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginTop: spacing.xl,
  },
  offerDeclined: { backgroundColor: colors.surfaceMuted },
  infoBox: {
    marginTop: spacing.xxl,
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  infoText: { flex: 1, lineHeight: 16 },
  cancelLink: { alignSelf: 'center', paddingVertical: spacing.lg, marginTop: spacing.sm },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  waitingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 54,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xxl,
    borderTopRightRadius: radii.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
    ...shadows.floating,
  },
  modalHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  modalTitle: { fontSize: 21 },
});
