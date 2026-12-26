import {
  connectionModeAtom,
  pluginAddress,
} from "@/utils/jellyfin/pluginAddresses";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useMMKVString } from "react-native-mmkv";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { createDiskovarr, serverAddress } from "@/utils/diskovarr/client";
import {
  type Kind,
  keyOf,
  type Target,
  windowMs,
} from "@/utils/diskovarr/model";
import { savedAddresses } from "@/utils/jellyfin/serverAddresses";
import { storage } from "@/utils/mmkv";

const cache = {
  staleTime: windowMs,
  gcTime: windowMs,
  refetchInterval: windowMs,
  retry: false,
  networkMode: "always" as const,
};

// Older Jellyfin users without a ServerId used the API base path as the
// account key. Keep the existing key (including its SecureStore session)
// even if the other Jellyfin endpoint is active on the next launch.
function diskovarrAccount(
  serverId?: string | null,
  userId?: string | null,
  basePath?: string,
) {
  const key = (server?: string) => JSON.stringify([server, userId]);
  if (serverId) return key(serverId);
  const primary = storage.getString("serverUrl") || basePath;
  if (!primary || !userId) return key(primary);
  const pair = savedAddresses(primary);
  for (const address of [primary, pair?.local, pair?.tailscale, basePath]) {
    if (
      address &&
      storage.getString(`diskovarr.url.${key(address)}`) !== undefined
    )
      return key(address);
  }
  return key(primary);
}

export function useDiskovarr() {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const account = diskovarrAccount(user?.ServerId, user?.Id, api?.basePath);
  const [url, setUrl] = useMMKVString(`diskovarr.url.${account}`, storage);
  const [tailscale, setTailscale] = useMMKVString(
    `diskovarr.tailscale.${account}`,
    storage,
  );
  const mode = useAtomValue(connectionModeAtom);
  const [toggle, setToggle] = useMMKVString(
    `diskovarr.enabled.${account}`,
    storage,
  );
  const local = serverAddress(url ?? "");
  const address = pluginAddress(mode, local, serverAddress(tailscale ?? ""));
  const enabled = toggle === "1";
  const configured = !!(address && enabled && user?.Id && user.Name);
  const forServer = (server: string) =>
    createDiskovarr(server, account, user?.Name ?? "", user?.Id ?? "");
  const client = forServer(address);
  const qc = useQueryClient();
  const root = ["diskovarr", account, address];
  const session = useQuery({
    ...cache,
    queryKey: [...root, "session"],
    enabled: configured,
    queryFn: client.connected,
    staleTime: 60000,
    refetchOnReconnect: "always",
    refetchInterval: (q) => (q.state.error ? 60000 : windowMs),
  });
  const ready = configured && session.data === true && !session.isError;
  const feed = [...root, "feed"];
  const poolOptions = {
    ...cache,
    queryKey: [...feed, "pool"],
    queryFn: client.pool,
  };
  async function refresh() {
    await qc.invalidateQueries({ queryKey: feed, refetchType: "none" });
    const [pool] = await Promise.all([
      qc.fetchQuery(poolOptions),
      qc.refetchQueries(
        { queryKey: feed, type: "active", stale: true },
        { cancelRefetch: false, throwOnError: true },
      ),
    ]);
    return pool;
  }
  return {
    api,
    user,
    enabled,
    setToggle,
    address,
    mode,
    local,
    tailscale: tailscale ?? "",
    setTailscale,
    setUrl,
    configured,
    session,
    ready,
    client,
    forServer,
    qc,
    feed,
    poolOptions,
    refresh,
  };
}
type Disk = ReturnType<typeof useDiskovarr>;
export function useTaste(d: Disk) {
  return useQuery({
    ...cache,
    queryKey: [...d.feed, "taste"],
    queryFn: d.client.taste,
    enabled: d.ready,
  });
}
export function useHidden(d: Disk) {
  return useQuery({
    ...cache,
    queryKey: [...d.feed, "hidden"],
    queryFn: d.client.blacklist,
    enabled: d.ready,
  });
}
export function useSimilar(d: Disk, target?: Target) {
  return useQuery({
    ...cache,
    queryKey: [...d.feed, "similar", target && keyOf(target)],
    enabled: d.ready && !!target,
    queryFn: () => (target ? d.client.similar(target) : []),
  });
}
export function useHistory(d: Disk) {
  const { api, user } = d;
  const history = useQuery({
    ...cache,
    queryKey: [...d.feed, "history"],
    enabled: d.ready && !!api,
    queryFn: async ({ signal }) => {
      if (!api) return [];
      const library = getLibraryApi(api);
      const options = { signal, timeout: 10000 };
      const { data } = await library.getItems(
        {
          userId: user?.Id,
          recursive: true,
          isPlayed: true,
          includeItemTypes: ["Movie", "Series", "Episode"],
          fields: ["ProviderIds"],
          sortBy: ["DatePlayed"],
          sortOrder: ["Descending"],
          limit: 40,
          enableImages: false,
        },
        options,
      );
      const recent = data.Items ?? [];
      const ids = [
        ...new Set(recent.flatMap((i) => (i.SeriesId ? [i.SeriesId] : []))),
      ];
      const series = ids.length
        ? (
            await library.getItems(
              {
                ids,
                userId: user?.Id,
                fields: ["ProviderIds"],
                enableImages: false,
              },
              options,
            )
          ).data.Items
        : [];
      const seen = new Set<string>();
      for (const item of recent) {
        const i =
          item.Type === "Episode"
            ? series?.find((s) => s.Id === item.SeriesId)
            : item;
        const tmdbId = Number(i?.ProviderIds?.Tmdb);
        if (!i?.Name || !Number.isSafeInteger(tmdbId) || tmdbId <= 0) continue;
        const mediaType: Kind = i.Type === "Movie" ? "movie" : "tv";
        seen.add(keyOf({ tmdbId, mediaType }));
      }
      return [...seen];
    },
  });
  return history.data ?? [];
}
