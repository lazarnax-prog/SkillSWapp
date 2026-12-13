import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type {
  MessageDto,
  SessionClosedPayload,
  SessionDto,
  SessionExtendRequestedPayload,
  SessionTimerPayload,
  TypingPayload,
} from '@skillswap/shared';
import { formatClock, formatDateTime, remainingSeconds, timeAgo } from '@skillswap/shared';
import { colors, fonts, radii, shadows, spacing } from '../../theme';
import {
  AppText,
  Avatar,
  Button,
  CodeBlock,
  Field,
  Pill,
  Screen,
  ScreenHeader,
  StarRating,
  useToast,
} from '../../components/ui';
import { SectionLabel } from '../../components/SectionLabel';
import { api, ApiError } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useAuth } from '../../store/auth';

const LANGUAGES = ['text', 'sql', 'python', 'javascript', 'java', 'c', 'bash'];

interface Rewards {
  helperPoints: number;
  requesterPoints: number;
  newBadges: Array<{ code: string; label: string; icon: string }>;
}

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuth((state) => state.user);
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'chat' | 'sos'>('chat');
  const [endsAt, setEndsAt] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [typingName, setTypingName] = useState<string | null>(null);
  const [pendingExtensionBy, setPendingExtensionBy] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [codeMode, setCodeMode] = useState(false);
  const [language, setLanguage] = useState('sql');
  const [sending, setSending] = useState(false);
  const [extending, setExtending] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [resolved, setResolved] = useState(true);
  const [resolutionNote, setResolutionNote] = useState('');
  const [rating, setRating] = useState(0);
  const [closing, setClosing] = useState(false);
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const [favoriteSaved, setFavoriteSaved] = useState(false);
  const [ratingSent, setRatingSent] = useState(false);

  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSent = useRef(0);

  const sessionQuery = useQuery({
    queryKey: ['session', id],
    queryFn: () => api.get<SessionDto>(`/sessions/${id}`),
    enabled: Boolean(id),
  });

  const session = sessionQuery.data;
  const isRequester = Boolean(session && user && session.requester.id === user.id);
  const isHelper = Boolean(session && user && session.helper.id === user.id);
  const other = session ? (isRequester ? session.helper : session.requester) : null;
  const isActive = session?.status === 'ACTIVE';
  const messages = useMemo(() => session?.messages ?? [], [session?.messages]);

  useEffect(() => {
    if (session) {
      setEndsAt(session.endsAt);
      setRating(session.rating ?? 0);
      setPendingExtensionBy(
        session.extensionRequestedBy && session.extensionRequestedBy !== user?.id
          ? session.extensionRequestedByName ?? 'Ton binôme'
          : null,
      );
    }
  }, [session?.id, session?.endsAt, session?.extensionRequestedBy, session?.extensionRequestedByName, session?.rating, user?.id]);

  useEffect(() => {
    if (!endsAt) return;
    const tick = () => setRemaining(remainingSeconds(endsAt));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  const updateSession = (updater: (current: SessionDto) => SessionDto) => {
    queryClient.setQueryData<SessionDto>(['session', id], (current) =>
      current ? updater(current) : current,
    );
  };

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !id) return;

    socket.emit('session:join', { sessionId: id }, () => undefined);

    const onMessage = (message: MessageDto) => {
      updateSession((current) => {
        const existing = current.messages ?? [];
        if (existing.some((entry) => entry.id === message.id)) return current;
        return { ...current, messages: [...existing, message] };
      });
      setTypingName(null);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    };

    const onTimer = (payload: SessionTimerPayload) => {
      if (payload.sessionId !== id) return;
      setEndsAt(payload.endsAt);
      updateSession((current) => ({ ...current, endsAt: payload.endsAt, extended: payload.extended }));
    };

    const onWarning = (payload: { sessionId: string; remainingSeconds: number }) => {
      if (payload.sessionId !== id) return;
      showToast('Il reste 2 minutes. Pense à clôturer ou à prolonger.', 'info');
    };

    const onExtendRequested = (payload: SessionExtendRequestedPayload) => {
      if (payload.sessionId !== id) return;
      setPendingExtensionBy(payload.requestedByName);
      showToast(`${payload.requestedByName} demande 5 minutes de plus.`, 'info');
    };

    const onTyping = (payload: TypingPayload) => {
      if (payload.sessionId !== id || payload.userId === user?.id) return;
      setTypingName(payload.isTyping ? payload.username : null);
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
      if (payload.isTyping) {
        typingTimeout.current = setTimeout(() => setTypingName(null), 2600);
      }
    };

    const onClosed = (payload: SessionClosedPayload) => {
      if (payload.sessionId !== id) return;
      queryClient.setQueryData<SessionDto>(['session', id], payload.session);
      setEndsAt(payload.session.endsAt);
      setCloseModal(false);
      showToast(
        payload.session.resolved ? 'Problème résolu. Session clôturée 🎉' : 'Session clôturée.',
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    };

    socket.on('session:message', onMessage);
    socket.on('session:timer_sync', onTimer);
    socket.on('session:warning', onWarning);
    socket.on('session:extend_requested', onExtendRequested);
    socket.on('session:typing', onTyping);
    socket.on('session:closed', onClosed);

    return () => {
      socket.emit('session:leave', { sessionId: id });
      socket.off('session:message', onMessage);
      socket.off('session:timer_sync', onTimer);
      socket.off('session:warning', onWarning);
      socket.off('session:extend_requested', onExtendRequested);
      socket.off('session:typing', onTyping);
      socket.off('session:closed', onClosed);
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, queryClient, user?.id]);

  const notifyTyping = (value: string) => {
    setText(value);
    const socket = getSocket();
    if (!socket || !isActive) return;
    const now = Date.now();
    if (now - lastTypingSent.current > 1400) {
      lastTypingSent.current = now;
      socket.emit('session:typing', { sessionId: id, isTyping: value.trim().length > 0 });
    }
  };

  const sendMessage = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      const message = await api.post<MessageDto>(`/sessions/${id}/messages`, {
        type: codeMode ? 'CODE' : 'TEXT',
        ...(codeMode ? { codeBlock: trimmed, language } : { content: trimmed }),
      });
      updateSession((current) => {
        const existing = current.messages ?? [];
        if (existing.some((entry) => entry.id === message.id)) return current;
        return { ...current, messages: [...existing, message] };
      });
      setText('');
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : 'Message non envoyé. Réessaie.',
        'error',
      );
    } finally {
      setSending(false);
    }
  };

  const extend = async () => {
    setExtending(true);
    try {
      const response = await api.post<{
        accepted?: boolean;
        pending?: boolean;
        endsAt?: string;
        remainingSeconds?: number;
      }>(`/sessions/${id}/extend`);
      if (response.accepted && response.endsAt) {
        setEndsAt(response.endsAt);
        setPendingExtensionBy(null);
        updateSession((current) => ({ ...current, endsAt: response.endsAt ?? current.endsAt, extended: true }));
        showToast('Session prolongée de 5 minutes.', 'success');
      } else if (response.pending) {
        showToast('Demande envoyée. Il faut l’accord de ton binôme.', 'info');
      }
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Prolongation impossible.', 'error');
    } finally {
      setExtending(false);
    }
  };

  const closeSession = async () => {
    setClosing(true);
    try {
      const response = await api.post<{
        session: SessionDto;
        rewards: Rewards | null;
        alreadyClosed: boolean;
      }>(`/sessions/${id}/close`, {
        resolved,
        resolutionNote: resolutionNote.trim() || undefined,
        ...(isRequester && rating > 0 ? { rating } : {}),
      });
      queryClient.setQueryData<SessionDto>(['session', id], response.session);
      setRewards(response.rewards);
      setCloseModal(false);
      setEndsAt(response.session.endsAt);
      showToast(resolved ? 'Session clôturée. Merci !' : 'Session clôturée.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['users', 'me', 'stats'] });
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : 'Impossible de clôturer la session.',
        'error',
      );
    } finally {
      setClosing(false);
    }
  };

  const saveFavorite = async () => {
    try {
      await api.post(`/sessions/${id}/favorite`);
      setFavoriteSaved(true);
      showToast('Fiche enregistrée dans tes solutions.', 'success');
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : 'Impossible d’enregistrer la fiche.',
        'error',
      );
    }
  };

  const sendRating = async () => {
    if (rating < 1) return;
    try {
      const updated = await api.post<SessionDto>(`/sessions/${id}/rating`, { rating });
      queryClient.setQueryData<SessionDto>(['session', id], updated);
      setRatingSent(true);
      showToast('Merci pour ta note !', 'success');
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Note non envoyée.', 'error');
    }
  };

  if (sessionQuery.isLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  if (sessionQuery.isError || !session) {
    return (
      <Screen>
        <ScreenHeader title="Session" />
        <AppText variant="body" color={colors.muted} align="center" style={styles.errorText}>
          Cette session est privée ou n’existe plus.
        </AppText>
        <Button label="Retour aux échanges" onPress={() => router.replace('/echanges')} />
      </Screen>
    );
  }

  const timerDanger = remaining <= 120;
  const participant = other ?? session.helper;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/echanges'))}
            style={styles.headerButton}
          >
            <Ionicons name="chevron-down" size={20} color={colors.ink} />
          </Pressable>
          <Avatar name={participant.username} uri={participant.avatarUrl} size={34} online={isActive} />
          <View style={styles.headerText}>
            <AppText variant="label" numberOfLines={1}>
              {participant.username}
            </AppText>
            <AppText variant="micro" color={isActive ? colors.success : colors.muted}>
              {isActive ? 'En ligne · session en cours' : 'Session clôturée'}
            </AppText>
          </View>
          <View style={[styles.timer, timerDanger && isActive && styles.timerDanger]}>
            <Ionicons
              name="timer-outline"
              size={13}
              color={timerDanger && isActive ? colors.danger : colors.ink}
            />
            <AppText
              style={[
                styles.timerText,
                timerDanger && isActive && { color: colors.danger },
              ]}
            >
              {isActive ? formatClock(remaining) : '—'}
            </AppText>
          </View>
          <Pressable
            onPress={() => router.push(`/signaler?sessionId=${session.id}`)}
            style={styles.headerButton}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.muted} />
          </Pressable>
        </View>

        <View style={styles.tabs}>
          {(
            [
              { key: 'chat', label: 'Chat Express' },
              { key: 'sos', label: 'SOS · détail' },
            ] as const
          ).map((entry) => {
            const active = tab === entry.key;
            return (
              <Pressable
                key={entry.key}
                onPress={() => setTab(entry.key)}
                style={[styles.tab, active && styles.tabActive]}
              >
                <AppText
                  variant="label"
                  color={active ? colors.ink : colors.muted}
                  style={styles.tabText}
                >
                  {entry.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {tab === 'sos' ? (
          <ScrollView contentContainerStyle={styles.sosContent} showsVerticalScrollIndicator={false}>
            <Pill
              label={isHelper ? 'Tu aides sur ce SOS' : 'On t’aide sur ce SOS'}
              variant="dark"
            />
            <AppText style={styles.sosTitle}>{session.sos.title}</AppText>
            <AppText variant="body" color={colors.inkSoft} style={styles.sosDescription}>
              {session.sos.description}
            </AppText>
            {session.sos.codeSnippet ? (
              <CodeBlock code={session.sos.codeSnippet} language={session.sos.language} />
            ) : null}
            <View style={styles.sosMeta}>
              <View style={styles.sosMetaItem}>
                <AppText variant="micro" color={colors.muted}>
                  DURÉE
                </AppText>
                <AppText variant="bodyStrong">{session.durationMinutes} min</AppText>
              </View>
              <View style={styles.sosMetaItem}>
                <AppText variant="micro" color={colors.muted}>
                  DÉMARRÉE
                </AppText>
                <AppText variant="bodyStrong">{formatDateTime(session.startedAt)}</AppText>
              </View>
              <View style={styles.sosMetaItem}>
                <AppText variant="micro" color={colors.muted}>
                  PROLONGATION
                </AppText>
                <AppText variant="bodyStrong">{session.extended ? 'Utilisée' : 'Disponible'}</AppText>
              </View>
            </View>
            <View style={styles.participants}>
              {[
                { role: 'Demandeur', member: session.requester },
                { role: 'Aidant', member: session.helper },
              ].map((entry) => (
                <Pressable
                  key={entry.role}
                  onPress={() => router.push(`/utilisateur/${entry.member.id}`)}
                  style={styles.participant}
                >
                  <Avatar name={entry.member.username} uri={entry.member.avatarUrl} size={36} />
                  <View style={styles.participantText}>
                    <AppText variant="micro" color={colors.muted}>
                      {entry.role.toUpperCase()}
                    </AppText>
                    <AppText variant="label">{entry.member.username}</AppText>
                  </View>
                  <Ionicons name="chevron-forward" size={15} color={colors.mutedSoft} />
                </Pressable>
              ))}
            </View>
            <View style={styles.charterNote}>
              <Ionicons name="shield-checkmark-outline" size={15} color={colors.inkSoft} />
              <AppText variant="micro" color={colors.inkSoft} style={styles.charterText}>
                On explique, on ne fait pas à la place. La session se clôture avec un résumé et une
                note.
              </AppText>
            </View>
          </ScrollView>
        ) : (
          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={styles.messages}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
          >
            <View style={styles.datePill}>
              <AppText variant="micro" color={colors.muted}>
                {formatDateTime(session.startedAt)}
              </AppText>
            </View>

            {!isActive ? (
              <View style={[styles.closedBanner, session.resolved ? styles.closedResolved : null]}>
                <Ionicons
                  name={session.resolved ? 'checkmark-circle' : 'close-circle-outline'}
                  size={20}
                  color={session.resolved ? colors.success : colors.muted}
                />
                <View style={styles.closedText}>
                  <AppText variant="label">
                    {session.resolved ? 'Problème résolu !' : 'Session clôturée'}
                  </AppText>
                  <AppText variant="micro" color={colors.muted}>
                    {session.endedAt ? formatDateTime(session.endedAt) : ''} ·{' '}
                    {session.durationMinutes} min
                    {rewards
                      ? ` · +${isRequester ? rewards.requesterPoints : rewards.helperPoints} pts`
                      : ''}
                  </AppText>
                </View>
                {session.rating ? <StarRating value={session.rating} size={13} /> : null}
              </View>
            ) : null}

            {pendingExtensionBy && isActive ? (
              <View style={styles.extensionBanner}>
                <Ionicons name="add-circle-outline" size={18} color={colors.warning} />
                <View style={styles.extensionText}>
                  <AppText variant="label">{pendingExtensionBy} demande 5 min de plus</AppText>
                  <AppText variant="micro" color={colors.muted}>
                    Une seule prolongation possible. Accepte si tu as le temps.
                  </AppText>
                </View>
                <Pressable onPress={() => void extend()} style={styles.extensionAccept}>
                  <AppText variant="caption" color={colors.surface}>
                    Accepter
                  </AppText>
                </Pressable>
              </View>
            ) : null}

            {messages.length === 0 ? (
              <View style={styles.emptyChat}>
                <AppText variant="body" color={colors.muted} align="center">
                  Dis bonjour et explique où tu bloques. Les extraits de code sont les bienvenus.
                </AppText>
              </View>
            ) : null}

            {messages.map((message) => {
              if (message.type === 'SYSTEM') {
                return (
                  <View key={message.id} style={styles.systemRow}>
                    <AppText variant="micro" color={colors.muted} align="center">
                      {message.content}
                    </AppText>
                  </View>
                );
              }
              const mine = message.sender.id === user?.id;
              return (
                <View key={message.id} style={[styles.messageRow, mine && styles.messageRowMine]}>
                  {!mine ? (
                    <Avatar
                      name={message.sender.username}
                      uri={message.sender.avatarUrl}
                      size={26}
                    />
                  ) : null}
                  <View style={[styles.bubbleWrap, mine && styles.bubbleWrapMine]}>
                    <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                      {!mine ? (
                        <AppText style={styles.senderName}>{message.sender.username}</AppText>
                      ) : null}
                      {message.type === 'CODE' && message.codeBlock ? (
                        <CodeBlock
                          code={message.codeBlock}
                          language={message.language}
                          compact
                        />
                      ) : message.type === 'IMAGE' && message.attachmentUrl ? (
                        <AppText variant="caption" color={mine ? colors.surfaceMuted : colors.muted}>
                          Pièce jointe
                        </AppText>
                      ) : (
                        <AppText
                          style={[
                            styles.messageText,
                            mine ? styles.messageTextMine : styles.messageTextOther,
                          ]}
                        >
                          {message.content}
                        </AppText>
                      )}
                    </View>
                    <AppText
                      variant="micro"
                      color={colors.mutedSoft}
                      style={[styles.messageTime, mine && { textAlign: 'right' }]}
                    >
                      {new Date(message.sentAt).toLocaleTimeString('fr-FR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </AppText>
                  </View>
                </View>
              );
            })}

            {typingName ? (
              <View style={styles.typing}>
                <View style={styles.typingDot} />
                <AppText variant="micro" color={colors.muted}>
                  {typingName} écrit…
                </AppText>
              </View>
            ) : null}

            {!isActive ? (
              <View style={styles.closedActions}>
                {isRequester && !session.rating ? (
                  <View style={styles.ratingCard}>
                    <AppText variant="headline" style={styles.ratingTitle}>
                      Comment était ton aide ?
                    </AppText>
                    <StarRating
                      value={rating}
                      onChange={setRating}
                      size={30}
                    />
                    <Button
                      label={rating > 0 ? 'Envoyer ma note' : 'Choisis une note'}
                      size="sm"
                      disabled={rating === 0}
                      onPress={() => void sendRating()}
                    />
                    {ratingSent ? (
                      <AppText variant="micro" color={colors.success}>
                        Note envoyée, merci !
                      </AppText>
                    ) : null}
                  </View>
                ) : null}
                {rewards && rewards.newBadges.length > 0 ? (
                  <View style={styles.rewardCard}>
                    <Ionicons name="ribbon-outline" size={18} color={colors.ink} />
                    <View style={styles.closedText}>
                      <AppText variant="label">Nouveau badge !</AppText>
                      <AppText variant="micro" color={colors.muted}>
                        {rewards.newBadges.map((badge) => badge.label).join(', ')}
                      </AppText>
                    </View>
                  </View>
                ) : null}
                <Button
                  label={favoriteSaved ? 'Fiche enregistrée' : 'Enregistrer la fiche solution'}
                  variant="secondary"
                  icon="bookmark-outline"
                  onPress={() => void saveFavorite()}
                  disabled={favoriteSaved}
                />
                <Button
                  label="Retour aux échanges"
                  onPress={() => router.replace('/echanges')}
                />
              </View>
            ) : null}
          </ScrollView>
        )}

        {isActive ? (
          <View style={styles.composerZone}>
            {pendingExtensionBy && !isRequester ? null : remaining <= 120 && !session.extended ? (
              <View style={styles.warningRow}>
                <Ionicons name="alarm-outline" size={14} color={colors.warning} />
                <AppText variant="micro" color={colors.warning} style={styles.warningText}>
                  Il reste moins de 2 minutes.
                </AppText>
                {!pendingExtensionBy ? (
                  <Pressable onPress={() => void extend()} disabled={extending}>
                    <AppText variant="micro" style={styles.extendLink}>
                      +5 min
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {!session.extended && remaining > 120 && !pendingExtensionBy ? (
              <Pressable onPress={() => void extend()} disabled={extending} style={styles.extendRow}>
                <Ionicons name="add-circle-outline" size={13} color={colors.muted} />
                <AppText variant="micro" color={colors.muted}>
                  Besoin de plus de temps ? Prolonger de 5 min (accord mutuel)
                </AppText>
              </Pressable>
            ) : null}

            {codeMode ? (
              <View style={styles.languages}>
                {LANGUAGES.map((entry) => {
                  const active = language === entry;
                  return (
                    <Pressable
                      key={entry}
                      onPress={() => setLanguage(entry)}
                      style={[styles.language, active && styles.languageActive]}
                    >
                      <AppText
                        variant="micro"
                        color={active ? colors.surface : colors.muted}
                        style={styles.languageText}
                      >
                        {entry}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <View style={styles.composer}>
              <Pressable
                onPress={() => setCodeMode((value) => !value)}
                style={[styles.composerButton, codeMode && styles.composerButtonActive]}
              >
                <Ionicons
                  name="code-slash"
                  size={18}
                  color={codeMode ? colors.surface : colors.inkSoft}
                />
              </Pressable>
              <TextInput
                value={text}
                onChangeText={notifyTyping}
                placeholder={codeMode ? 'Colle ton extrait de code…' : 'Écris un message…'}
                placeholderTextColor={colors.mutedSoft}
                style={[styles.input, codeMode && styles.inputCode]}
                multiline
                maxLength={codeMode ? 6000 : 2000}
                onBlur={() => getSocket()?.emit('session:typing', { sessionId: id, isTyping: false })}
              />
              <Pressable
                onPress={() => void sendMessage()}
                disabled={!text.trim() || sending}
                style={[
                  styles.sendButton,
                  (!text.trim() || sending) && styles.sendButtonDisabled,
                ]}
              >
                <Ionicons name="arrow-up" size={18} color={colors.surface} />
              </Pressable>
            </View>

            <Pressable onPress={() => setCloseModal(true)} style={styles.closeLink}>
              <Ionicons name="checkmark-circle-outline" size={15} color={colors.ink} />
              <AppText variant="caption" style={styles.closeText}>
                Problème résolu ! Clôturer la session
              </AppText>
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <Modal
        visible={closeModal}
        transparent
        animationType="slide"
        onRequestClose={() => setCloseModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setCloseModal(false)} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <AppText variant="headline" style={styles.modalTitle}>
            Clôturer la session
          </AppText>
          <AppText variant="body" color={colors.muted}>
            Un petit résumé aide à capitaliser — et à laisser une trace dans vos fiches.
          </AppText>

          <View style={styles.resolvedToggle}>
            {[
              { value: true, label: 'Problème résolu', icon: 'checkmark-circle-outline' as const },
              { value: false, label: 'Pas encore', icon: 'ellipse-outline' as const },
            ].map((option) => {
              const active = resolved === option.value;
              return (
                <Pressable
                  key={String(option.value)}
                  onPress={() => setResolved(option.value)}
                  style={[styles.resolvedOption, active && styles.resolvedOptionActive]}
                >
                  <Ionicons
                    name={option.icon}
                    size={17}
                    color={active ? colors.surface : colors.muted}
                  />
                  <AppText
                    variant="caption"
                    color={active ? colors.surface : colors.muted}
                    style={styles.resolvedText}
                  >
                    {option.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <Field
            label="Résumé de la solution (optionnel)"
            placeholder="Ex. LEFT JOIN + COUNT(n.id) pour garder les étudiants sans note."
            multiline
            numberOfLines={3}
            maxLength={500}
            value={resolutionNote}
            onChangeText={setResolutionNote}
          />

          {isRequester ? (
            <View style={styles.ratingBox}>
              <AppText variant="label">Note ton aidant</AppText>
              <StarRating value={rating} onChange={setRating} size={30} />
              <AppText variant="micro" color={colors.muted}>
                {rating > 0 ? `${rating}/5` : 'Optionnel, mais très utile.'}
              </AppText>
            </View>
          ) : null}

          <Button
            label="Clôturer la session"
            onPress={() => void closeSession()}
            loading={closing}
          />
          <Button label="Annuler" variant="ghost" size="sm" onPress={() => setCloseModal(false)} />
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  errorText: { marginTop: spacing.xxl, marginBottom: spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, gap: 1 },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  timerDanger: { backgroundColor: colors.dangerSoft },
  timerText: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: colors.ink },
  tabText: { fontSize: 12 },
  messages: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  datePill: {
    alignSelf: 'center',
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.pill,
    marginBottom: spacing.sm,
  },
  closedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  closedResolved: { backgroundColor: colors.successSoft },
  closedText: { flex: 1, gap: 1 },
  extensionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  extensionText: { flex: 1, gap: 1 },
  extensionAccept: {
    backgroundColor: colors.ink,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  emptyChat: { paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl },
  systemRow: { paddingVertical: spacing.sm, paddingHorizontal: spacing.lg },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  messageRowMine: { justifyContent: 'flex-end' },
  bubbleWrap: { maxWidth: '82%', gap: 2 },
  bubbleWrapMine: { alignItems: 'flex-end' },
  bubble: { borderRadius: radii.lg, paddingHorizontal: spacing.md, paddingVertical: 9 },
  bubbleOther: { backgroundColor: colors.surfaceMuted, borderTopLeftRadius: 5 },
  bubbleMine: { backgroundColor: colors.ink, borderTopRightRadius: 5 },
  senderName: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    color: colors.muted,
    marginBottom: 3,
  },
  messageText: { fontSize: 14, lineHeight: 20 },
  messageTextOther: { color: colors.ink },
  messageTextMine: { color: colors.surface },
  messageTime: { fontSize: 9, marginHorizontal: 4 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 32 },
  typingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.mutedSoft },
  closedActions: { gap: spacing.sm, marginTop: spacing.lg },
  ratingCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  ratingTitle: { fontSize: 16 },
  rewardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  composerZone: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  warningRow: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingBottom: 6 },
  warningText: { flex: 1 },
  extendLink: { fontFamily: fonts.semibold, color: colors.ink, textDecorationLine: 'underline' },
  extendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingBottom: 6,
    paddingLeft: 2,
  },
  languages: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingBottom: 6 },
  language: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  languageActive: { backgroundColor: colors.ink },
  languageText: { fontSize: 9 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  composerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  composerButtonActive: { backgroundColor: colors.ink },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 10,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.ink,
  },
  inputCode: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 12.5 },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  sendButtonDisabled: { opacity: 0.35 },
  closeLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
  },
  closeText: { fontSize: 11.5 },
  sosContent: { padding: spacing.xl, gap: spacing.md, paddingBottom: spacing.xxl },
  sosTitle: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.8,
  },
  sosDescription: { fontSize: 14.5, lineHeight: 22 },
  sosMeta: { gap: spacing.sm, marginTop: spacing.sm },
  sosMetaItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingVertical: spacing.sm,
  },
  participants: { gap: spacing.sm, marginTop: spacing.sm },
  participant: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  participantText: { flex: 1, gap: 1 },
  charterNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  charterText: { flex: 1, lineHeight: 15 },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay },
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
  resolvedToggle: { flexDirection: 'row', gap: spacing.sm },
  resolvedOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  resolvedOptionActive: { backgroundColor: colors.ink },
  resolvedText: { fontSize: 10.5 },
  ratingBox: { gap: spacing.xs, alignItems: 'flex-start' },
});
