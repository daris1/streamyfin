import { atom } from "jotai";
import type { Bitrate } from "@/constants/Playback";
import { AUTO_BITRATE, isAutoBitrate, MAX_BITRATE } from "@/utils/bitrate";
import type { Connection, ServerAddresses } from "./serverAddresses";

export type Profiles = Record<Connection, Bitrate>;

// Only the active profile feeds new play requests. Never write it over the
// legacy setting, which is also the migration source for other servers.
export const connectionQualityAtom = atom<Bitrate | null>(null);

export function profilesFor(
  pair: ServerAddresses | undefined,
  legacy?: Bitrate,
): Profiles {
  return (
    pair?.profiles ?? {
      local: legacy && !isAutoBitrate(legacy) ? legacy : MAX_BITRATE,
      tailscale: legacy ?? AUTO_BITRATE,
    }
  );
}

export function endpoint(input: string): string | undefined {
  const clean = input.trim().replace(/\/+$/, "");
  if (!input.trim()) return "";
  if (!/^https?:\/\/[^/]/i.test(clean) || /[\s\\?#]/.test(clean)) return;
  try {
    const url = new URL(clean);
    if (!url.hostname || url.username || url.password || url.port === "0")
      return;
    return clean;
  } catch {
    return;
  }
}
