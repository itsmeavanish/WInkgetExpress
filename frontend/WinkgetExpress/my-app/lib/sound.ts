import { Audio } from 'expo-av';
import { Platform } from 'react-native';

let playbackInstance: Audio.Sound | null = null;
let htmlAudio: any = null;

// Digital alarm clock ringtone from a public CDN
const ALERT_SOUND_URL = 'https://assets.mixkit.co/active_storage/sfx/911/911-200.wav';

export async function playRingtone() {
  try {
    // Prevent duplicate triggers by stopping any running instances first
    await stopRingtone();
    
    if (Platform.OS === 'web') {
      htmlAudio = new (window as any).Audio(ALERT_SOUND_URL);
      htmlAudio.loop = true;
      htmlAudio.volume = 0.8;
      await htmlAudio.play();
    } else {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });
      const { sound } = await Audio.Sound.createAsync(
        { uri: ALERT_SOUND_URL },
        { shouldPlay: true, isLooping: true, volume: 1.0 }
      );
      playbackInstance = sound;
      await playbackInstance.playAsync();
    }
    console.log('[SOUND] Notification ringtone started');
  } catch (e) {
    console.warn('[SOUND] Failed to play ringtone:', e);
  }
}

export async function stopRingtone() {
  try {
    if (Platform.OS === 'web') {
      if (htmlAudio) {
        htmlAudio.pause();
        htmlAudio = null;
      }
    } else {
      if (playbackInstance) {
        await playbackInstance.stopAsync();
        await playbackInstance.unloadAsync();
        playbackInstance = null;
      }
    }
    console.log('[SOUND] Notification ringtone stopped');
  } catch (e) {
    console.warn('[SOUND] Failed to stop ringtone:', e);
  }
}
