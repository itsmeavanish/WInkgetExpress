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
  Modal,
  TouchableWithoutFeedback,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getChatHistory, sendChatMessage } from '../services/chatService';
import { getSocket } from '../services/socket';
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
      // ignore
    } finally {
      setLoading(false);
    }
  }, [tripId, visible]);

  useEffect(() => {
    if (visible) {
      loadHistory();
      const socket = getSocket();
      if (socket && tripId) socket.emit('user:subscribe-ride', { rideId: String(tripId) });
    }
  }, [loadHistory, visible, tripId]);

  useEffect(() => {
    if (!tripId || !visible) return;
    const socket = getSocket();
    if (!socket) return;
    const handler = (msg) => {
      if (!msg || String(msg.rideId) !== String(tripId)) return;
      setMessages((prev) =>
        prev.some((m) => m._id === msg._id) ? prev : [...prev, markMine(msg)]
      );
    };
    socket.on('chat:message', handler);
    return () => {
      socket.off('chat:message', handler);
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
    const text = String(overrideText ?? input).trim();
    if (!text || sending || !tripId) return;
    setSending(true);
    setInput('');
    const tempId = `temp_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { _id: tempId, text, senderModel: 'User', createdAt: new Date().toISOString(), mine: true },
    ]);
    try {
      await sendChatMessage(tripId, text);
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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalContainer}
      >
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
          </View>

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
              <Ionicons name="send" size={16} color="#3B82F6" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickChatBtn} onPress={() => { send('Waiting at pickup 📍'); }}>
              <Text style={styles.quickChatText}>Waiting at pickup 📍</Text>
              <Ionicons name="send" size={16} color="#3B82F6" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickChatBtn} onPress={() => { send('My location is as per map 🗺️'); }}>
              <Text style={styles.quickChatText}>My location is as per map 🗺️</Text>
              <Ionicons name="send" size={16} color="#3B82F6" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickChatBtn} onPress={() => { send('Message when reached 💬'); }}>
              <Text style={styles.quickChatText}>Message when reached 💬</Text>
              <Ionicons name="send" size={16} color="#3B82F6" />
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
              onSubmitEditing={send}
            />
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
    paddingTop: 24,
    paddingBottom: 16,
    gap: 12,
  },
  avatarImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  headerName: { 
    color: '#0F172A', 
    fontSize: 18, 
    fontWeight: '800', 
    flex: 1, 
    lineHeight: 22 
  },
  list: { paddingHorizontal: 16, paddingBottom: 16 },
  timeChip: { alignSelf: 'flex-end', color: '#64748B', fontSize: 10, fontWeight: '600', marginTop: 4, marginRight: 8 },
  bubbleRow: { flexDirection: 'row', marginVertical: 3 },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubbleRowTheirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  bubbleMine: { backgroundColor: '#F1F5F9' },
  bubbleTheirs: { backgroundColor: '#F1F5F9' },
  bubbleText: { fontSize: 15, lineHeight: 20, color: '#0F172A', fontWeight: '500' },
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
    paddingHorizontal: 16, 
    paddingTop: 8,
    backgroundColor: '#FFFFFF',
  },
  input: {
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
    fontWeight: '600'
  },
});
