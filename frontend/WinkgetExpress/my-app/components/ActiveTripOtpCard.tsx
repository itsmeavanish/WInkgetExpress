/**
 * ActiveTripOtpCard — isolated OTP entry for the active-trip drawer.
 *
 * Why isolated: this card lives inside the home screen's tree, but its
 * keystrokes must never re-render (or queue behind re-renders of) the
 * ~4,700-line home component. During active trips, GPS/route events used to
 * re-render that tree constantly, starving the JS thread so OTP digits and
 * button presses were dropped ("OTP entry not efficient", "buttons work by
 * clicking multiple times" — device reports). The card owns its OTP state
 * locally and talks to the parent only through onSubmit(otp); the button
 * locks itself while the async submit is in flight, so one tap is always
 * enough.
 */
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';

interface ActiveTripOtpCardProps {
  heading: string;
  buttonLabel: string;
  /** Async trip action; receives the entered 4-digit code. */
  onSubmit: (otp: string) => void | Promise<void>;
  isDark?: boolean;
}

function ActiveTripOtpCard({
  heading,
  buttonLabel,
  onSubmit,
  isDark = false,
}: ActiveTripOtpCardProps) {
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const handleSubmit = useCallback(async () => {
    if (otp.length !== 4 || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {}
      await onSubmit(otp);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [otp, onSubmit]);

  const styles = isDark ? darkStyles : lightStyles;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{heading}</Text>
      <TextInput
        style={styles.entry}
        value={otp}
        onChangeText={(t) => setOtp(t.replace(/[^0-9]/g, '').slice(0, 4))}
        keyboardType="number-pad"
        maxLength={4}
        placeholder="0000"
        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
        editable={!busy}
      />
      <TouchableOpacity
        style={[styles.button, otp.length === 4 && !busy ? styles.buttonEnabled : styles.buttonDisabled]}
        onPress={handleSubmit}
        disabled={otp.length !== 4 || busy}
        activeOpacity={0.85}
      >
        {busy ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>{buttonLabel}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const base = {
  card: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    marginBottom: 12,
    alignItems: 'center' as const,
  },
  heading: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: '#B8860B',
    letterSpacing: 1.0,
    marginBottom: 14,
  },
  entry: {
    height: 52,
    width: 140,
    borderWidth: 1,
    borderRadius: 12,
    fontSize: 22,
    fontWeight: '700' as const,
    textAlign: 'center' as const,
    letterSpacing: 4.0,
    marginBottom: 16,
  },
  button: {
    height: 50,
    borderRadius: 12,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    width: '100%' as const,
    backgroundColor: '#1A73E8',
    shadowColor: '#1A73E8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  buttonEnabled: {
    opacity: 1,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '800' as const,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
};

const lightStyles = StyleSheet.create({
  ...base,
  card: { ...base.card, borderColor: '#EAEAEA', backgroundColor: '#FFFFFF' },
  entry: { ...base.entry, borderColor: '#EAEAEA', color: '#121212', backgroundColor: '#FFFFFF' },
});

const darkStyles = StyleSheet.create({
  ...base,
  card: { ...base.card, borderColor: '#1F2E4D', backgroundColor: '#0B0F19' },
  entry: { ...base.entry, borderColor: '#1F2E4D', color: '#E2E8F0', backgroundColor: '#131926' },
});

export default React.memo(ActiveTripOtpCard);
