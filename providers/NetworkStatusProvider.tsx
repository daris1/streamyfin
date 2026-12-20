import NetInfo from "@react-native-community/netinfo";
import { useQueryClient } from "@tanstack/react-query";
import { useAtom } from "jotai";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { apiAtom, useJellyfin, userAtom } from "@/providers/JellyfinProvider";
import {
  customHeadersVersionAtom,
  getJellyfinHeaders,
} from "@/utils/customHeaders";
import {
  type Connection,
  resolveServer,
  savedAddresses,
  selectedConnection,
  switchConnection,
} from "@/utils/jellyfin/serverAddresses";
import { storage } from "@/utils/mmkv";
import { jellyfinProbe } from "@/utils/serverUrl/probes/jellyfin";

interface NetworkStatusContextType {
  isConnected: boolean;
  serverConnected: boolean | null;
  loading: boolean;
  selected?: Connection;
  switchAddress: () => Promise<void>;
  retryCheck: () => Promise<void>;
}

const NetworkStatusContext = createContext<NetworkStatusContextType | null>(
  null,
);

// Probe the canonical unauthenticated endpoint (/System/Info/Public) instead
// of a HEAD on the server root: subpath reverse proxies, auth-gated web roots
// and HEAD-blocking setups made the root check report the server offline
// while the API worked fine, leaving the home screen empty (#1257).
export async function checkApiReachable(basePath?: string): Promise<boolean> {
  if (!basePath) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const outcome = await jellyfinProbe(
      basePath,
      controller.signal,
      getJellyfinHeaders(basePath),
    );
    return outcome.status === "ok";
  } finally {
    clearTimeout(timer);
  }
}

export function NetworkStatusProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState(true);
  const [serverConnected, setServerConnected] = useState<boolean | null>(true);
  const [loading, setLoading] = useState(false);
  const [api, setApi] = useAtom(apiAtom);
  const [customHeadersVersion] = useAtom(customHeadersVersionAtom);
  const queryClient = useQueryClient();
  const wasServerConnected = useRef<boolean | null>(null);

  const [user] = useAtom(userAtom);
  const { switchServerUrl, checkingSavedServer } = useJellyfin();
  const generation = useRef(0);
  const key = user?.Id ? storage.getString("serverUrl") : undefined;
  const pair = key ? savedAddresses(key) : undefined;
  const selected = key && pair ? selectedConnection(key, pair) : undefined;

  const paired = !!selected;
  const validateConnection = useCallback(
    async (manual = false, change = false) => {
      const attempt = ++generation.current;
      const current = () =>
        attempt === generation.current &&
        (!key || storage.getString("serverUrl") === key);
      if (manual) setLoading(true);
      try {
        if (key && paired && manual) {
          if (change) switchConnection(key);
          const url = await resolveServer(key);
          if (!current()) return;
          // A failed switch leaves the session offline. Other tabs must
          // not continue using the previous endpoint if it recovers.
          if (change && !url) setApi(null);
          if (url && url !== api?.basePath) switchServerUrl(url);
          setServerConnected(!!url);
          return;
        }
        if (!api?.basePath) {
          if (paired) setServerConnected(false);
          return;
        }
        if (key && paired) {
          const url = await resolveServer(key);
          if (current()) setServerConnected(url === api.basePath);
        } else {
          const reachable = await checkApiReachable(api.basePath);
          if (current()) setServerConnected(reachable);
        }
      } catch {
        if (current()) {
          if (change) setApi(null);
          setServerConnected(false);
        }
      } finally {
        if (attempt === generation.current) setLoading(false);
      }
    },
    [api?.basePath, setApi, key, paired, switchServerUrl, customHeadersVersion],
  );

  const retryCheck = useCallback(
    () => validateConnection(true),
    [validateConnection],
  );
  const switchAddress = useCallback(
    () => validateConnection(true, true),
    [validateConnection],
  );

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(!!state.isConnected);
      if (state.isConnected) {
        void validateConnection();
      } else {
        generation.current++;
        setLoading(false);
        setServerConnected(false);
      }
    });

    return () => {
      generation.current++;
      unsubscribe();
    };
  }, [validateConnection]);

  // Refetch active queries when server becomes reachable
  useEffect(() => {
    if (serverConnected && wasServerConnected.current === false) {
      queryClient.refetchQueries({ type: "active" });
    }
    wasServerConnected.current = serverConnected;
  }, [serverConnected, queryClient]);

  // NetInfo may deliver its first event after startup has already failed.
  const status =
    paired && checkingSavedServer
      ? null
      : paired && !api
        ? false
        : serverConnected;
  const value = useMemo<NetworkStatusContextType>(
    () => ({
      isConnected,
      serverConnected: status,
      loading,
      retryCheck,
      selected,
      switchAddress,
    }),
    [isConnected, status, loading, retryCheck, selected, switchAddress],
  );

  return (
    <NetworkStatusContext.Provider value={value}>
      {children}
    </NetworkStatusContext.Provider>
  );
}

export function useNetworkStatus(): NetworkStatusContextType {
  const context = useContext(NetworkStatusContext);
  if (!context) {
    throw new Error(
      "useNetworkStatus must be used within NetworkStatusProvider",
    );
  }
  return context;
}
