import {
  useMMKVBoolean,
  useMMKVNumber,
  useMMKVString,
} from "react-native-mmkv";
import { storage } from "@/utils/mmkv";

export type DiscoverMode = "for_you" | "charts";

export function useDiscoverMode() {
  const [value, setMode] = useMMKVString("discover.mode", storage);
  const mode: DiscoverMode = value === "charts" ? value : "for_you";
  return { mode, setMode };
}

export function useRatingFilter() {
  const [enabled = false, setEnabled] = useMMKVBoolean(
    "discover.rating.enabled",
    storage,
  );
  const [rating = 7.5, setRating] = useMMKVNumber("discover.rating", storage);
  return { enabled, setEnabled, rating, setRating };
}
