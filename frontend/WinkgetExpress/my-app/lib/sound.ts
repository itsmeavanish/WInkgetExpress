import { Audio } from "expo-av";
import { Platform } from "react-native";
import { API_CONFIG } from "../config/api";

let playbackInstance: Audio.Sound | null = null;
let htmlAudio: HTMLAudioElement | null = null;

let isRingtoneRequested = false;
let isPlaying = false;

const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE?.trim() ||
  API_CONFIG.BASE_URL;

const ALERT_SOUND_URL = `${API_BASE}/public/ringtone.wav`;

export async function playRingtone() {
  isRingtoneRequested = true;

  if (isPlaying) {
    return;
  }

  try {
    isPlaying = true;

    // Cleanup existing instances
    if (Platform.OS === "web") {
      if (htmlAudio) {
        try {
          htmlAudio.pause();
          htmlAudio.currentTime = 0;
        } catch { }
        htmlAudio = null;
      }
    } else {
      if (playbackInstance) {
        try {
          await playbackInstance.stopAsync();
          await playbackInstance.unloadAsync();
        } catch { }
        playbackInstance = null;
      }
    }

    if (!isRingtoneRequested) {
      isPlaying = false;
      return;
    }

    // WEB
    if (Platform.OS === "web") {
      const audio = new Audio(ALERT_SOUND_URL);

      audio.loop = true;
      audio.volume = 0.8;

      if (!isRingtoneRequested) {
        isPlaying = false;
        return;
      }

      htmlAudio = audio;
      await audio.play();

      return;
    }

    // ANDROID / IOS
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      shouldDuckAndroid: false,
    });

    if (!isRingtoneRequested) {
      isPlaying = false;
      return;
    }

    const { sound } = await Audio.Sound.createAsync(
      {
        uri: `${API_BASE}/public/ringtone.wav`,
      },
      {
        shouldPlay: false,
        isLooping: true,
        volume: 1.0,
      }
    );
    if (!isRingtoneRequested) {
      await sound.unloadAsync();
      isPlaying = false;
      return;
    }

    playbackInstance = sound;

    await playbackInstance.playAsync();
  } catch (error) {
    console.error("[RINGTONE ERROR]", error);
    isPlaying = false;
  }
}

export async function stopRingtone() {
  isRingtoneRequested = false;
  isPlaying = false;

  try {
    if (Platform.OS === "web") {
      if (htmlAudio) {
        try {
          htmlAudio.pause();
          htmlAudio.currentTime = 0;
        } catch { }

        htmlAudio = null;
      }

      return;
    }

    if (playbackInstance) {
      try {
        await playbackInstance.stopAsync();
        await playbackInstance.unloadAsync();
      } catch { }

      playbackInstance = null;
    }
  } catch (error) {
    console.error("[STOP RINGTONE ERROR]", error);
  }
}