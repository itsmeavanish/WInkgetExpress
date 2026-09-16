import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius } from '../constants/colors';

/**
 * CancelTripModal — Rapido-style cancellation sheet.
 *
 * Lets the user cancel a booking at ANY active stage while capturing a
 * proper reason (preset chips + custom text). The reason is persisted on
 * the booking server-side and surfaced to the captain in real time.
 *
 * Props:
 *   visible        - modal visibility
 *   onClose        - dismiss without cancelling
 *   onSubmit       - (reason: string) => void — receives the chosen reason
 *   status         - current booking status (drives the in-progress warning)
 *   serviceName    - display name used in copy ("ride", "delivery", …)
 *   loading        - disables the submit button while the API call runs
 */
const PRESET_REASONS = [
  'Captain is taking too long',
  'Captain asked me to cancel',
  'Wrong pickup location',
  'Booked by mistake',
  'Plans changed',
  'Found another option',
  'Other',
];

// Stages where the captain is already engaged — cancelling here deserves a
// firmer warning (matching Rapido/Uber behaviour).
const IN_PROGRESS_STATUSES = [
  'reached_pickup',
  'picked_up',
  'in_progress',
  'in_transit',
  'reached_destination',
];

export default function CancelTripModal({
  visible,
  onClose,
  onSubmit,
  status,
  serviceName = 'booking',
  loading = false,
}) {
  const [selected, setSelected] = useState(null);
  const [customReason, setCustomReason] = useState('');

  useEffect(() => {
    if (visible) {
      setSelected(null);
      setCustomReason('');
    }
  }, [visible]);

  const isInProgress = IN_PROGRESS_STATUSES.includes(status);
  const isOther = selected === 'Other';
  const customTrimmed = customReason.trim();
  const canSubmit =
    !loading &&
    selected !== null &&
    (!isOther || customTrimmed.length >= 3);

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit(isOther ? customTrimmed : selected);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.overlay}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <View style={styles.headerIcon}>
              <Ionicons name="close-circle" size={24} color="#FF3B30" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Cancel this {serviceName}?</Text>
              <Text style={styles.subtitle}>
                {isInProgress
                  ? 'Your captain is already on the way. Cancelling now may inconvenience them.'
                  : 'Tell us why so we can improve and inform your captain.'}
              </Text>
            </View>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.reasonsWrap}
            keyboardShouldPersistTaps="handled"
          >
            {PRESET_REASONS.map((reason) => {
              const active = selected === reason;
              return (
                <TouchableOpacity
                  key={reason}
                  style={[styles.reasonChip, active && styles.reasonChipActive]}
                  onPress={() => setSelected(reason)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.reasonText, active && styles.reasonTextActive]}>
                    {reason}
                  </Text>
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active && <View style={styles.radioDot} />}
                  </View>
                </TouchableOpacity>
              );
            })}

            {isOther && (
              <TextInput
                style={styles.customInput}
                placeholder="Tell us what went wrong…"
                placeholderTextColor={Colors.mutedText}
                value={customReason}
                onChangeText={setCustomReason}
                multiline
                maxLength={300}
                autoFocus
              />
            )}
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.keepBtn} onPress={onClose} disabled={loading}>
              <Text style={styles.keepBtnText}>Keep {serviceName}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.cancelBtn, !canSubmit && { opacity: 0.5 }]}
              onPress={handleSubmit}
              disabled={!canSubmit}
            >
              <Text style={styles.cancelBtnText}>
                {loading ? 'Cancelling…' : `Cancel ${serviceName}`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '78%',
    // Full-width bottom sheet on phones; centered column on tablets.
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingBottom: 28,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
    marginTop: 10,
    marginBottom: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFE6E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text || '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: Colors.mutedText,
    marginTop: 2,
    lineHeight: 18,
  },
  reasonsWrap: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
  },
  reasonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: Radius.md || 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
    backgroundColor: '#F8FAFC',
  },
  reasonChipActive: {
    borderColor: '#FF3B30',
    backgroundColor: '#FFF5F5',
  },
  reasonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text || '#0F172A',
    flex: 1,
    marginRight: 10,
  },
  reasonTextActive: {
    color: '#FF3B30',
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: '#FF3B30',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FF3B30',
  },
  customInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.text || '#0F172A',
    minHeight: 84,
    textAlignVertical: 'top',
    marginBottom: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  keepBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.primary || '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepBtnText: {
    color: Colors.primary || '#2563EB',
    fontWeight: '700',
    fontSize: 14,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#FF3B30',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
});
