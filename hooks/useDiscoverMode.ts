import { useMMKVString } from "react-native-mmkv";
import { storage } from "@/utils/mmkv";

export type DiscoverMode = "for_you" | "charts";

export function useDiscoverMode() {
  const [value, setMode] = useMMKVString("discover.mode", storage);
  const mode: DiscoverMode = value === "charts" ? value : "for_you";
  return { mode, setMode };
}
