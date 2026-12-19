import { LOCAL_PROBE_TIMEOUT_MS } from "@/constants/Jellyfin";
import type { CustomHeader } from "@/utils/customHeaders";
import { getPreviousServers } from "@/utils/secureCredentials";
import { checkJellyfinServer, ServerTooOldError } from "./checkServer";

export interface ServerAddresses {
  local: string;
  tailscale: string;
  id: string;
}

export function savedAddresses(address: string) {
  return getPreviousServers().find((server) => server.address === address)
    ?.addresses;
}

// Keep untried inputs as entered so a bare IP can still negotiate its scheme.
export async function connectServer(
  localInput: string,
  tailscaleInput = "",
  headers?: CustomHeader[],
  expectedId?: string,
) {
  const local = localInput.trim().replace(/\/+$/, "");
  const tailscale = tailscaleInput.trim().replace(/\/+$/, "");
  const paired = Boolean(local && tailscale);
  for (const input of new Set([local, tailscale])) {
    if (!input) continue;
    try {
      const result = await checkJellyfinServer(
        input,
        headers,
        paired && input === local ? LOCAL_PROBE_TIMEOUT_MS : undefined,
      );
      if (
        !result ||
        (paired && !result.id) ||
        (expectedId && expectedId !== result.id)
      )
        continue;
      return {
        ...result,
        isLocal: input === local,
        addresses:
          paired && result.id
            ? {
                local: input === local ? result.url : local,
                tailscale: input === tailscale ? result.url : tailscale,
                id: result.id,
              }
            : undefined,
      };
    } catch (error) {
      if (!(expectedId && error instanceof ServerTooOldError)) throw error;
    }
  }
}

export async function resolveServer(address: string) {
  const pair = savedAddresses(address);
  if (!pair) return address;
  const result = await connectServer(
    pair.local,
    pair.tailscale,
    undefined,
    pair.id,
  );
  return result?.url;
}
