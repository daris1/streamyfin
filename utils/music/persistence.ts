import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type { MusicRepeatMode } from "@/utils/jellyfin/playbackModes";
import { storage } from "@/utils/mmkv";

// Storage keys
const STORAGE_KEYS = {
  QUEUE: "music_player_queue",
  QUEUE_INDEX: "music_player_queue_index",
  REPEAT_MODE: "music_player_repeat_mode",
  SHUFFLE_ENABLED: "music_player_shuffle_enabled",
  CURRENT_PROGRESS: "music_player_progress",
  // Which account the persisted queue belongs to, as `serverId:userId`.
  QUEUE_OWNER: "music_player_queue_owner",
} as const;

export const saveQueueToStorage = (
  queue: BaseItemDto[],
  queueIndex: number,
  owner: string | null,
) => {
  try {
    storage.set(STORAGE_KEYS.QUEUE, JSON.stringify(queue));
    storage.set(STORAGE_KEYS.QUEUE_INDEX, queueIndex.toString());
    if (owner) storage.set(STORAGE_KEYS.QUEUE_OWNER, owner);
  } catch {
    // Silently fail
  }
};

export const loadQueueFromStorage = (): {
  queue: BaseItemDto[];
  queueIndex: number;
} | null => {
  try {
    const queueJson = storage.getString(STORAGE_KEYS.QUEUE);
    const indexStr = storage.getString(STORAGE_KEYS.QUEUE_INDEX);

    if (queueJson && indexStr) {
      const queue = JSON.parse(queueJson) as BaseItemDto[];
      const queueIndex = parseInt(indexStr, 10);
      if (queue.length > 0 && queueIndex >= 0 && queueIndex < queue.length) {
        return { queue, queueIndex };
      }
    }
  } catch {
    // Silently fail
  }
  return null;
};

export const clearPersistedQueue = () => {
  // Per key: one failing removal must not leave the others behind.
  for (const key of [
    STORAGE_KEYS.QUEUE,
    STORAGE_KEYS.QUEUE_INDEX,
    STORAGE_KEYS.CURRENT_PROGRESS,
    STORAGE_KEYS.QUEUE_OWNER,
  ]) {
    try {
      storage.remove(key);
    } catch {
      // Silently fail
    }
  }
};

export const loadQueueOwner = (): string | null => {
  try {
    return storage.getString(STORAGE_KEYS.QUEUE_OWNER) ?? null;
  } catch {
    return null;
  }
};

export const loadRepeatMode = (): MusicRepeatMode => {
  try {
    const mode = storage.getString(STORAGE_KEYS.REPEAT_MODE);
    if (mode === "off" || mode === "all" || mode === "one") {
      return mode;
    }
  } catch {
    // Silently fail
  }
  return "off";
};

export const loadShuffleEnabled = (): boolean => {
  try {
    return storage.getBoolean(STORAGE_KEYS.SHUFFLE_ENABLED) ?? false;
  } catch {
    return false;
  }
};

export const saveProgress = (progress: number) => {
  try {
    storage.set(STORAGE_KEYS.CURRENT_PROGRESS, progress.toString());
  } catch {
    // Silently fail
  }
};

export const loadProgress = (): number => {
  try {
    const progressStr = storage.getString(STORAGE_KEYS.CURRENT_PROGRESS);
    if (progressStr) {
      return parseFloat(progressStr);
    }
  } catch {
    // Silently fail
  }
  return 0;
};

export const saveRepeatMode = (mode: MusicRepeatMode) =>
  storage.set(STORAGE_KEYS.REPEAT_MODE, mode);

export const saveShuffleEnabled = (enabled: boolean) =>
  storage.set(STORAGE_KEYS.SHUFFLE_ENABLED, enabled);
