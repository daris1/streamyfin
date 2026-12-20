import type { CustomHeader } from "@/utils/customHeaders";
import { addServerToList, getPreviousServers } from "@/utils/secureCredentials";
import { checkJellyfinServer, ServerTooOldError } from "./checkServer";
import type { Profiles } from "./connectionProfiles";

export interface ServerAddresses {
  local: string;
  tailscale: string;
  id: string;
  selected?: Connection;
  profiles?: Profiles;
}

export function savedAddresses(address: string) {
  return getPreviousServers().find((server) => server.address === address)
    ?.addresses;
}

export type Connection = "local" | "tailscale";

export function selectedConnection(
  address: string,
  pair: ServerAddresses,
): Connection {
  // Older entries used their first working URL as the account key.
  return pair.selected ?? (address === pair.tailscale ? "tailscale" : "local");
}

export function switchConnection(address: string) {
  const pair = savedAddresses(address);
  if (!pair?.local || !pair.tailscale) return;
  const selected =
    selectedConnection(address, pair) === "local" ? "tailscale" : "local";
  addServerToList(address, undefined, { ...pair, selected });
}

export async function connectServer(
  localInput: string,
  tailscaleInput = "",
  headers?: CustomHeader[],
  choice?: Connection,
) {
  const local = localInput.trim().replace(/\/+$/, "");
  const tailscale = tailscaleInput.trim().replace(/\/+$/, "");
  const selected = choice ?? (local ? "local" : "tailscale");
  const input = selected === "local" ? local : tailscale;
  if (!input) return;
  const result = await checkJellyfinServer(input, headers);
  if (!result || (local && tailscale && !result.id)) return;
  return {
    ...result,
    addresses:
      result.id && (tailscale || local)
        ? { local, tailscale, [selected]: result.url, id: result.id, selected }
        : undefined,
  };
}

export async function resolveServer(address: string) {
  const pair = savedAddresses(address);
  if (!pair) return address;
  const selected = selectedConnection(address, pair);
  try {
    const result = await checkJellyfinServer(pair[selected], undefined, 3000);
    if (result && result.id === pair.id) return result.url;
  } catch (error) {
    if (!(error instanceof ServerTooOldError)) throw error;
  }
}
