import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getChatHistory, sendChatMessage } from '../../services/chatService';
import { getSocket, getSocketAsync } from '../../services/socket';
import { Colors } from '../../constants/colors';
import ResponsiveScreen from '../../components/ResponsiveScreen';

export default function UserChatScreen() {
  const { id, name, phone } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef();

  const markMine = (m) => ({ ...m, mine: m.senderModel === 'User' });

  const loadHistory = useCallback(async () => {
    try {
      const data = await getChatHistory(id);
      const msgs = (data.messages || []).map(markMine);
      setMessages(msgs);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    loadHistory();
    // Ensure we're in the ride room so realtime messages arrive; the socket
    // may connect after this screen mounts — connect then subscribe, and
    // re-join on every reconnect (server loses rooms on disconnect).
    const subscribe = (socket) => {
      if (!socket || cancelled) return;
      socket.emit('user:subscribe-ride', { rideId: String(id) });
      socket.on('connect', () => {
        if (!cancelled) socket.emit('user:subscribe-ride', { rideId: String(id) });
      });
    };
    const existing = getSocket();
    if (existing) subscribe(existing);
    else getSocketAsync().then(subscribe).catch(() => {});
    return () => { cancelled = true; };
  }, [loadHistory, id]);

  useEffect(() => {
    let cancelled = false;
    let detach = null;
    const attach = (socket) => {
      if (!socket || cancelled) return;
      const handler = (msg) => {
        if (!msg || String(msg.rideId) !== String(id)) return;
        setMessages((prev) =>
          prev.some((m) => m._id === msg._id) ? prev : [...prev, markMine(msg)]
        );
      };
      socket.on('chat:message', handler);
      detach = () => socket.off('chat:message', handler);
    };
    const existing = getSocket();
    if (existing) attach(existing);
    else getSocketAsync().then(attach).catch(() => {});
    return () => {
      cancelled = true;
      detach?.();
    };
  }, [id]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [messages.length]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setInput('');
    const tempId = `temp_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { _id: tempId, text, senderModel: 'User', createdAt: new Date().toISOString(), mine: true },
    ]);
    try {
      const data = await sendChatMessage(id, text);
      // Reconcile the optimistic bubble with the saved message so the
      // socket echo of our own message dedupes by _id.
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
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: (insets.top || 44) + 8 }]}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{title.charAt(0).toUpperCase()}</Text>
          </View>
          <View>
            <Text style={styles.headerName} numberOfLines={1}>{title}</Text>
            <Text style={styles.headerStatus}>Online</Text>
          </View>
        </View>
        {phone ? (
          <TouchableOpacity style={styles.iconBtn} onPress={() => Linking.openURL(`tel:${phone}`)}>
            <Ionicons name="call" size={20} color="#16A34A" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      <ResponsiveScreen style={styles.chatColumn}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m._id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 16 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          keyboardShouldPersistTaps="never"
          keyboardDismissMode="interactive"
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator style={{ marginTop: 40 }} color={Colors.primary} />
            ) : (
              <Text style={styles.emptyText}>No messages yet. Say hi to your captain.</Text>
            )
          }
        />

        <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={8}>
        <View style={[styles.composer, { paddingBottom: (insets.bottom || 12) + 8 }]}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Message…"
            placeholderTextColor="#94A3B8"
            multiline
            maxLength={1000}
            editable={!sending}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
            onPress={send}
            disabled={!input.trim() || sending}
          >
            {sending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={18} color="#fff" />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
      </ResponsiveScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  chatColumn: { backgroundColor: '#F4F6F9' },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 12,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 4 },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  headerName: { color: Colors.text, fontSize: 15, fontWeight: '700' },
  headerStatus: { color: '#22C55E', fontSize: 11, fontWeight: '600' },
  timeChip: { alignSelf: 'center', color: '#94A3B8', fontSize: 11, marginVertical: 10, fontWeight: '600' },
  bubbleRow: { flexDirection: 'row', marginVertical: 3 },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubbleRowTheirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '78%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  bubbleMine: { backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: '#FFFFFF', borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 14.5, lineHeight: 19 },
  bubbleTextMine: { color: '#FFFFFF' },
  bubbleTextTheirs: { color: '#0F172A' },
  emptyText: { textAlign: 'center', color: '#94A3B8', fontSize: 13, marginTop: 40 },
  composer: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8,
    backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E2E8F0',
  },
  input: {
    flex: 1, minHeight: 42, maxHeight: 120, paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 21, backgroundColor: '#F1F5F9', color: '#0F172A', fontSize: 15,
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.5 },
});
