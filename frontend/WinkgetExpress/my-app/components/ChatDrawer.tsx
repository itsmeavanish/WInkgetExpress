import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  ActivityIndicator,
  Linking,
  Modal,
  TouchableWithoutFeedback,
  Keyboard,
  Dimensions,
} from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captainTripApi } from '../lib/api';
import { getSocket, connectSocket } from '../lib/socket';
import { useAppTheme } from '@/context/ThemeContext';

interface ChatMsg {
  _id: string;
  text: string;
  senderModel: string;
  createdAt: string;
  mine: boolean;
}

interface ChatDrawerProps {
  visible: boolean;
  onClose: () => void;
  tripId: string | null;
  name?: string | null;
  phone?: string | null;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

function ChatDrawer({ visible, onClose, tripId, name, phone }: ChatDrawerProps) {
  const insets = useSafeAreaInsets();
  const { isDark } = useAppTheme();
  const styles = getStyles(isDark);

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  const markMine = (m: any): ChatMsg => ({ ...m, mine: m.senderModel === 'Captain' });

  const loadHistory = useCallback(async () => {
    if (!tripId || !visible) return;
    setLoading(true);
    try {
      const res = await captainTripApi.getChatHistory(tripId);
      const msgs = (res.data?.messages || []).map(markMine);
      setMessages(msgs);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [tripId, visible]);

  useEffect(() => {
    if (visible) {
      loadHistory();
    }
  }, [loadHistory, visible]);

  // Real-time incoming messages. If the socket isn't connected yet when the
  // drawer opens, connect once and attach then (otherwise live messages would
  // only arrive after a close/reopen).
  useEffect(() => {
    if (!tripId || !visible) return;
    let cancelled = false;
    let detach: (() => void) | null = null;
    const attach = (socket: any) => {
      if (!socket || cancelled) return;
      const handler = (msg: any) => {
        if (!msg || String(msg.rideId) !== String(tripId)) return;
        setMessages((prev) =>
          prev.some((m) => m._id === msg._id) ? prev : [...prev, markMine(msg)]
        );
      };
      socket.on('chat:message', handler);
      detach = () => socket.off('chat:message', handler);
    };
    const existing = getSocket();
    if (existing) {
      attach(existing);
    } else {
      connectSocket()
        .then(attach)
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      detach?.();
    };
  }, [tripId, visible]);

  // Scroll to newest message
  useEffect(() => {
    if (messages.length > 0 && visible) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [messages.length, visible]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending || !tripId) return;
    setSending(true);
    setInput('');
    const tempId = `temp_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { _id: tempId, text, senderModel: 'Captain', createdAt: new Date().toISOString(), mine: true },
    ]);
    try {
      await captainTripApi.sendChatMessage(tripId, text);
    } catch {
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const renderItem = ({ item, index }: { item: ChatMsg; index: number }) => {
    const prev = messages[index - 1];
    const showTime = !prev || new Date(item.createdAt).getTime() - new Date(prev.createdAt).getTime() > 5 * 60 * 1000;
    return (
      <View>
        {showTime && (
          <Text style={styles.timeChip}>
            {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        )}
        <View style={[styles.bubbleRow, item.mine ? styles.bubbleRowMine : styles.bubbleRowTheirs]}>
          <View style={[styles.bubble, item.mine ? styles.bubbleMine : styles.bubbleTheirs]}>
            <Text style={[styles.bubbleText, item.mine ? styles.bubbleTextMine : styles.bubbleTextTheirs]}>
              {item.text}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const title = name || 'Customer';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.modalContainer}
      >
        {/* Transparent background dismissable area */}
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>

        {/* Drawer Content */}
        <View style={[styles.drawer, { paddingBottom: (insets.bottom || 12) + 8 }]}>
          {/* Handle */}
          <View style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerCenter}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{title.charAt(0).toUpperCase()}</Text>
              </View>
              <View>
                <Text style={styles.headerName} numberOfLines={1}>{title}</Text>
                <Text style={styles.headerStatus}>Online</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {phone ? (
                <TouchableOpacity style={styles.iconBtn} onPress={() => Linking.openURL(`tel:${phone}`)}>
                  <Ionicons name="call" size={20} color="#16A34A" />
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity style={styles.iconBtn} onPress={onClose}>
                <Ionicons name="close" size={24} color={isDark ? '#F1F5F9' : '#0F172A'} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Messages List */}
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m._id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            keyboardShouldPersistTaps="never"
            keyboardDismissMode="interactive"
            ListEmptyComponent={
              loading ? (
                <ActivityIndicator style={{ marginTop: 40 }} color="#2563EB" />
              ) : (
                <Text style={styles.emptyText}>No messages yet. Say hi to start the conversation.</Text>
              )
            }
          />

          {/* Composer */}
          <View style={styles.composer}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Message…"
              placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
              multiline
              maxLength={1000}
              editable={!sending}
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
              onPress={send}
              disabled={!input.trim() || sending}
            >
              {sending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="send" size={18} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Memoized: props are stable primitives/callbacks from the home screen, so
// the drawer (and its TextInput state) must not re-render on every GPS fix.
export default React.memo(ChatDrawer);

const getStyles = (isDark: boolean) =>
  StyleSheet.create({
    modalContainer: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.4)',
    },
    drawer: {
      backgroundColor: isDark ? '#0B0F19' : '#F4F6F9',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      height: SCREEN_HEIGHT * 0.75, // 75% of screen height
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -2 },
      shadowOpacity: 0.1,
      shadowRadius: 10,
      elevation: 10,
    },
    handleContainer: {
      alignItems: 'center',
      paddingVertical: 12,
      backgroundColor: isDark ? '#131926' : '#FFFFFF',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? '#334155' : '#CBD5E1',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 12,
      backgroundColor: isDark ? '#131926' : '#FFFFFF',
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#1F2E4D' : '#E2E8F0',
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerCenter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#2563EB',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      color: '#fff',
      fontSize: 18,
      fontWeight: '800',
    },
    headerName: {
      color: isDark ? '#F1F5F9' : '#0F172A',
      fontSize: 16,
      fontWeight: '700',
      maxWidth: 150,
    },
    headerStatus: {
      color: '#22C55E',
      fontSize: 12,
      fontWeight: '600',
    },
    list: {
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 16,
    },
    timeChip: {
      alignSelf: 'center',
      color: isDark ? '#64748B' : '#94A3B8',
      fontSize: 11,
      marginVertical: 10,
      fontWeight: '600',
    },
    bubbleRow: {
      flexDirection: 'row',
      marginVertical: 3,
    },
    bubbleRowMine: {
      justifyContent: 'flex-end',
    },
    bubbleRowTheirs: {
      justifyContent: 'flex-start',
    },
    bubble: {
      maxWidth: '78%',
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 16,
    },
    bubbleMine: {
      backgroundColor: '#2563EB',
      borderBottomRightRadius: 4,
    },
    bubbleTheirs: {
      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
      borderBottomLeftRadius: 4,
    },
    bubbleText: {
      fontSize: 14.5,
      lineHeight: 19,
    },
    bubbleTextMine: {
      color: '#FFFFFF',
    },
    bubbleTextTheirs: {
      color: isDark ? '#E2E8F0' : '#0F172A',
    },
    emptyText: {
      textAlign: 'center',
      color: isDark ? '#64748B' : '#94A3B8',
      fontSize: 13,
      marginTop: 40,
    },
    composer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
      paddingHorizontal: 12,
      paddingTop: 8,
      backgroundColor: isDark ? '#131926' : '#FFFFFF',
      borderTopWidth: 1,
      borderTopColor: isDark ? '#1F2E4D' : '#E2E8F0',
    },
    input: {
      flex: 1,
      minHeight: 42,
      maxHeight: 120,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 21,
      backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
      color: isDark ? '#F1F5F9' : '#0F172A',
      fontSize: 15,
    },
    sendBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#2563EB',
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendBtnDisabled: {
      opacity: 0.5,
    },
  });
