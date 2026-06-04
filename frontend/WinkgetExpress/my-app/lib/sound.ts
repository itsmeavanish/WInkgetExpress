import { Audio } from 'expo-av';
import { Platform } from 'react-native';
import { API_CONFIG } from '../config/api';

let playbackInstance: Audio.Sound | null = null;
let htmlAudio: any = null;
let isRingtoneRequested = false;
let isPlaying = false;

const API_BASE = (process.env.EXPO_PUBLIC_API_BASE && process.env.EXPO_PUBLIC_API_BASE.trim()) || API_CONFIG.BASE_URL;

// Serve standard alarm sound statically from our local backend
const ALERT_SOUND_URL = `${API_BASE}/public/ringtone.wav`;

export async function playRingtone() {
  isRingtoneRequested = true;

  // If already playing, don't start a second one
  if (isPlaying) {
    // // console.log('[SOUND] Ringtone is already playing, skipping new play request');
    return;
  }

  try {
    isPlaying = true;

    // Clean up any existing instances first
    if (Platform.OS === 'web') {
      if (htmlAudio) {
        try {
          htmlAudio.pause();
        } catch (e) {}
        htmlAudio = null;
      }
    } else {
      if (playbackInstance) {
        try {
          await playbackInstance.stopAsync();
          await playbackInstance.unloadAsync();
        } catch (e) {}
        playbackInstance = null;
      }
    }

    // Check if it was requested to stop while we were clearing
    if (!isRingtoneRequested) {
      isPlaying = false;
      return;
    }

    if (Platform.OS === 'web') {
      htmlAudio = new (window as any).Audio(ALERT_SOUND_URL);
      htmlAudio.loop = false;
      htmlAudio.volume = 0.8;
      
      // Re-verify request flag before actual play
      if (!isRingtoneRequested) {
        htmlAudio = null;
        isPlaying = false;
        return;
      }
      await htmlAudio.play();
    } else {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });

      if (!isRingtoneRequested) {
        isPlaying = false;
        return;
      }

      const { sound } = await Audio.Sound.createAsync(
        { uri: ALERT_SOUND_URL },
        { shouldPlay: false, isLooping: false, volume: 1.0 }
      );

      if (!isRingtoneRequested) {
        try {
          await sound.unloadAsync();
        } catch (e) {}
        isPlaying = false;
        return;
      }

      playbackInstance = sound;
      await playbackInstance.playAsync();
    }
    // // console.log('[SOUND] Notification ringtone started');
  } catch (e) {
    // console.warn('[SOUND] Failed to play ringtone:', e);
    isPlaying = false;
  }
}

export async function stopRingtone() {
  isRingtoneRequested = false;
  isPlaying = false;
  try {
    if (Platform.OS === 'web') {
      if (htmlAudio) {
        try {
          htmlAudio.pause();
        } catch (e) {}
        htmlAudio = null;
      }
    } else {
      if (playbackInstance) {
        try {
          await playbackInstance.stopAsync();
          await playbackInstance.unloadAsync();
        } catch (e) {}
        playbackInstance = null;
      }
    }
    // // console.log('[SOUND] Notification ringtone stopped');
  } catch (e) {
    // console.warn('[SOUND] Failed to stop ringtone:', e);
  }
}
