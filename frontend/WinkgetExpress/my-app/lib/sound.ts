import { Audio } from "expo-av";
import { Platform } from "react-native";
import { API_CONFIG } from "../config/api";

let playbackInstance: Audio.Sound | null = null;
let htmlAudio: any = null;

let isRingtoneRequested = false;
let isPlaying = false;
let playLock = false;

const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE?.trim() ||
  API_CONFIG.BASE_URL;

// Bundled with the app — the old remote URL hit the backend's public folder,
// which on a cold-startable free-tier server could take 30-60s to respond
// and left ride requests silent exactly when the sound mattered.
const LOCAL_RINGTONE = require("../assets/ringtone.wav");
const REMOTE_RINGTONE = `${API_BASE}/public/ringtone.wav`;
const ALERT_SOUND_URL = REMOTE_RINGTONE;

export async function playRingtone() {
  isRingtoneRequested = true;

  if (isPlaying || playLock) {
    return;
  }

  try {
    playLock = true;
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
      const audio = new window.Audio(ALERT_SOUND_URL);

      audio.loop = true;
      audio.volume = 0.8;

      if (!isRingtoneRequested) {
        isPlaying = false;
        return;
      }

      htmlAudio = audio;

      await audio.play();
      playLock = false;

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
      LOCAL_RINGTONE,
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
    playLock = false;
  } catch (e) {
    console.error("[SOUND] Failed to play ringtone:", e);

    try {
      if (playbackInstance) {
        await playbackInstance.unloadAsync();
      }
    } catch { }

    playbackInstance = null;
    htmlAudio = null;
    isPlaying = false;
    playLock = false;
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

    // console.log("[SOUND] Notification ringtone stopped");
  } catch (e) {
    console.error("[SOUND] Failed to stop ringtone:", e);
  }
}