import { atom } from "jotai";
import type { Bitrate } from "@/constants/Playback";
import { streamQuality } from "@/utils/bitrate";
import type { Connection, ServerAddresses } from "./serverAddresses";

export type Profiles = Record<Connection, Bitrate>;

// Only the active profile feeds new play requests. Never write it over the
// legacy setting, which is also the migration source for other servers.
export const connectionQualityAtom = atom<Bitrate | null>(null);

export function profilesFor(
  pair: ServerAddresses | undefined,
  legacy?: Bitrate,
): Profiles {
  return {
    local: streamQuality(pair?.profiles?.local ?? legacy),
    tailscale: streamQuality(pair?.profiles?.tailscale ?? legacy),
  };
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
