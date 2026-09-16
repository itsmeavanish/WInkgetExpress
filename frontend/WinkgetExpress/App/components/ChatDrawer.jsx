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
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getChatHistory, sendChatMessage } from '../services/chatService';
import { getSocket, getSocketAsync } from '../services/socket';
import { Colors } from '../constants/colors';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function ChatDrawer({ visible, onClose, tripId, name, phone }) {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef();

  const markMine = (m) => ({ ...m, mine: m.senderModel === 'User' });

  const loadHistory = useCallback(async () => {
    if (!tripId || !visible) return;
    setLoading(true);
    try {
      const data = await getChatHistory(tripId);
      const msgs = (data.messages || []).map(markMine);
      setMessages(msgs);
    } catch {
      // ignore — empty state is shown
    } finally {
      setLoading(false);
    }
  }, [tripId, visible]);

  // Load history + make sure we're in the ride room. The socket may not be
  // connected yet when the drawer opens — connect then subscribe.
  useEffect(() => {
    if (!visible || !tripId) return;
    let cancelled = false;
    loadHistory();
    const subscribe = (socket) => {
      if (!socket || cancelled) return;
      socket.emit('user:subscribe-ride', { rideId: String(tripId) });
      // Re-join the room on every reconnect — the server loses room state
      // across socket disconnects.
      socket.on('connect', () => {
        if (!cancelled) socket.emit('user:subscribe-ride', { rideId: String(tripId) });
      });
    };
    const existing = getSocket();
    if (existing) {
      subscribe(existing);
    } else {
      getSocketAsync().then(subscribe).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [visible, tripId, loadHistory]);

  // Real-time incoming messages (attach even if the socket connects late).
  useEffect(() => {
    if (!tripId || !visible) return;
    let cancelled = false;
    let detach = null;
    const attach = (socket) => {
      if (!socket || cancelled) return;
      const handler = (msg) => {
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
      getSocketAsync().then(attach).catch(() => {});
    }
    return () => {
      cancelled = true;
      detach?.();
    };
  }, [tripId, visible]);

  useEffect(() => {
    if (messages.length > 0 && visible) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [messages.length, visible]);

  // Accepts an optional override so quick-chat buttons pass their text
  // directly (reading `input` state in the same tick was a stale no-op).
  const send = async (overrideText) => {
    const text = String(overrideText ?? input ?? '').trim();
    if (!text || sending || !tripId) return;
    if (text === '[object Object]') return; // onSubmitEditing event guard
    setSending(true);
    setInput('');
    const tempId = `temp_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { _id: tempId, text, senderModel: 'User', createdAt: new Date().toISOString(), mine: true },
    ]);
    try {
      const data = await sendChatMessage(tripId, text);
      // Reconcile the optimistic bubble with the server's saved message so
      // the socket echo of our own message dedupes by _id (was: duplicate).
      const savedId = data && data.message && data.message._id;
      if (savedId) {
        setMessages((prev) =>
          prev.map((m) => (m._id === tempId ? { ...m, _id: savedId } : m))
        );
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const renderItem = ({ item, index }) => {
    const prev = messages[index - 1];
    const showTime =
      !prev ||
      new Date(item.createdAt).getTime() - new Date(prev.createdAt).getTime() > 5 * 60 * 1000;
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

  const title = name || 'Captain';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      {/* padding behavior on Android too — RN Modals don't inherit the
          activity's softInputMode, so the composer otherwise hides behind
          the keyboard. */}
      <KeyboardAvoidingView behavior="padding" style={styles.modalContainer}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>

        <View style={styles.closeBtnContainer}>
          <TouchableOpacity style={styles.closeBtnFloat} onPress={onClose}>
            <Ionicons name="close" size={24} color="#0F172A" />
          </TouchableOpacity>
        </View>

        <View style={[styles.drawer, { paddingBottom: (insets.bottom || 12) + 8 }]}>
          <View style={styles.header}>
            <Image
              source={{ uri: 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png' }}
              style={styles.avatarImg}
            />
            <Text style={styles.headerName} numberOfLines={2}>
              Captain {title} says
            </Text>
            {phone ? (
              <TouchableOpacity style={styles.callBtn} onPress={() => Linking.openURL(`tel:${phone}`)}>
                <Ionicons name="call" size={18} color="#16A34A" />
              </TouchableOpacity>
            ) : null}
          </View>

          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m._id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            ListEmptyComponent={
              loading ? (
                <ActivityIndicator style={{ marginTop: 40 }} color={Colors.primary} />
              ) : (
                <Text style={styles.emptyText}>No messages yet. Say hi to your captain.</Text>
              )
            }
          />

          <View style={styles.quickChatSection}>
            <View style={styles.quickChatHeader}>
              <View style={styles.lightningIconContainer}>
                <Ionicons name="flash" size={12} color="#F59E0B" />
              </View>
              <Text style={styles.quickChatTitle}>Quick chat</Text>
            </View>
            <TouchableOpacity style={styles.quickChatBtn} onPress={() => { send('Are you coming ❓'); }}>
              <Text style={styles.quickChatText}>Are you coming ❓</Text>
              <Ionicons name="send" size={16} color={Colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickChatBtn} onPress={() => { send('Waiting at pickup 📍'); }}>
              <Text style={styles.quickChatText}>Waiting at pickup 📍</Text>
              <Ionicons name="send" size={16} color={Colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickChatBtn} onPress={() => { send('My location is as per map 🗺️'); }}>
              <Text style={styles.quickChatText}>My location is as per map 🗺️</Text>
              <Ionicons name="send" size={16} color={Colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickChatBtn} onPress={() => { send('Message when reached 💬'); }}>
              <Text style={styles.quickChatText}>Message when reached 💬</Text>
              <Ionicons name="send" size={16} color={Colors.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.composer}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Send reply"
              placeholderTextColor="#94A3B8"
              multiline
              maxLength={1000}
              editable={!sending}
              onSubmitEditing={() => send()}
            />
            {/* Explicit send button — a multiline input's onSubmitEditing
                never fires on Android, so free-typed text previously could
                not be sent at all. */}
            <TouchableOpacity
              style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
              onPress={() => send()}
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

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  closeBtnContainer: {
    alignItems: 'flex-end',
    paddingRight: 16,
    marginBottom: -20,
    zIndex: 10,
  },
  closeBtnFloat: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  drawer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    height: SCREEN_HEIGHT * 0.75,
    // Full-width bottom sheet on phones; centered column on tablets.
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 14,
    gap: 12,
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  headerName: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
    flex: 1,
    lineHeight: 22,
  },
  callBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingHorizontal: 16, paddingBottom: 16 },
  timeChip: { alignSelf: 'center', color: '#94A3B8', fontSize: 10, fontWeight: '600', marginTop: 6, marginBottom: 2 },
  bubbleRow: { flexDirection: 'row', marginVertical: 3 },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubbleRowTheirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  bubbleMine: { backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: '#F1F5F9', borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  bubbleTextMine: { color: '#FFFFFF' },
  bubbleTextTheirs: { color: '#0F172A' },
  emptyText: { textAlign: 'center', color: '#94A3B8', fontSize: 13, marginTop: 40 },
  quickChatSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    backgroundColor: '#F8FAFC',
    marginHorizontal: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  quickChatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  lightningIconContainer: {
    backgroundColor: '#FEF3C7',
    padding: 4,
    borderRadius: 4,
  },
  quickChatTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  quickChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickChatText: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '600',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    fontWeight: '600',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
});
