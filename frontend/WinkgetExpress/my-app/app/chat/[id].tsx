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
import { captainTripApi } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useAppTheme } from '@/context/ThemeContext';

interface ChatMsg {
  _id: string;
  text: string;
  senderModel: string;
  createdAt: string;
  mine: boolean;
}

export default function CaptainChatScreen() {
  const { id, name, phone } = useLocalSearchParams<{ id: string; name?: string; phone?: string }>();
  const router = useRouter();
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
    try {
      const res = await captainTripApi.getChatHistory(id);
      const msgs = (res.data?.messages || []).map(markMine);
      setMessages(msgs);
    } catch {
      // ignore — user can still type
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Real-time incoming messages over the captain namespace.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const handler = (msg: any) => {
      if (!msg || String(msg.rideId) !== String(id)) return;
      setMessages((prev) =>
        prev.some((m) => m._id === msg._id) ? prev : [...prev, markMine(msg)]
      );
    };
    socket.on('chat:message', handler);
    return () => {
      socket.off('chat:message', handler);
    };
  }, [id]);

  // Scroll to newest message.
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
      { _id: tempId, text, senderModel: 'Captain', createdAt: new Date().toISOString(), mine: true },
    ]);
    try {
      await captainTripApi.sendChatMessage(id, text);
    } catch {
      // Roll back the optimistic bubble on failure.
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
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: (insets.top || 44) + 8 }]}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={isDark ? '#F1F5F9' : '#0F172A'} />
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

      {/* Messages */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m._id}
        renderItem={renderItem}
        contentContainerStyle={[styles.list, { paddingBottom: 16 }]}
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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={8}
      >
        <View style={[styles.composer, { paddingBottom: (insets.bottom || 12) + 8 }]}>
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
      </KeyboardAvoidingView>
    </View>
  );
}

const getStyles = (isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: isDark ? '#0B0F19' : '#F4F6F9' },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingBottom: 12,
      backgroundColor: isDark ? '#131926' : '#FFFFFF',
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#1F2E4D' : '#E2E8F0',
    },
    iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 4 },
    avatar: {
      width: 40, height: 40, borderRadius: 20, backgroundColor: '#2563EB',
      alignItems: 'center', justifyContent: 'center',
    },
    avatarText: { color: '#fff', fontSize: 16, fontWeight: '800' },
    headerName: { color: isDark ? '#F1F5F9' : '#0F172A', fontSize: 15, fontWeight: '700' },
    headerStatus: { color: '#22C55E', fontSize: 11, fontWeight: '600' },
    list: { paddingHorizontal: 14, paddingTop: 12 },
    timeChip: {
      alignSelf: 'center', color: isDark ? '#64748B' : '#94A3B8', fontSize: 11,
      marginVertical: 10, fontWeight: '600',
    },
    bubbleRow: { flexDirection: 'row', marginVertical: 3 },
    bubbleRowMine: { justifyContent: 'flex-end' },
    bubbleRowTheirs: { justifyContent: 'flex-start' },
    bubble: { maxWidth: '78%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
    bubbleMine: { backgroundColor: '#2563EB', borderBottomRightRadius: 4 },
    bubbleTheirs: { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderBottomLeftRadius: 4 },
    bubbleText: { fontSize: 14.5, lineHeight: 19 },
    bubbleTextMine: { color: '#FFFFFF' },
    bubbleTextTheirs: { color: isDark ? '#E2E8F0' : '#0F172A' },
    emptyText: { textAlign: 'center', color: isDark ? '#64748B' : '#94A3B8', fontSize: 13, marginTop: 40 },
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
      backgroundColor: isDark ? '#0B0F19' : '#F1F5F9',
      color: isDark ? '#F1F5F9' : '#0F172A',
      fontSize: 15,
    },
    sendBtn: {
      width: 44, height: 44, borderRadius: 22, backgroundColor: '#2563EB',
      alignItems: 'center', justifyContent: 'center',
    },
    sendBtnDisabled: { opacity: 0.5 },
  });
