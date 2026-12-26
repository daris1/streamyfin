import { atom } from "jotai";
import type { Connection } from "./serverAddresses";

// JellyfinProvider also consumes Seerr, above NetworkStatusProvider.
export const connectionModeAtom = atom<Connection>("local");

export function pluginAddress(
  mode: Connection,
  local?: string,
  tailscale?: string,
) {
  return (mode === "tailscale" ? tailscale : local) || local || tailscale || "";
}
