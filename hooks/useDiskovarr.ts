import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { useMMKVString } from "react-native-mmkv";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { createDiskovarr, serverAddress } from "@/utils/diskovarr/client";
import {
  type Kind,
  keyOf,
  type Target,
  windowMs,
} from "@/utils/diskovarr/model";
import { storage } from "@/utils/mmkv";

const cache = {
  staleTime: windowMs,
  gcTime: windowMs,
  refetchInterval: windowMs,
  retry: false,
  networkMode: "always" as const,
};
export function useDiskovarr() {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const account = JSON.stringify([user?.ServerId || api?.basePath, user?.Id]);
  const [url, setUrl] = useMMKVString(`diskovarr.url.${account}`, storage);
  const [toggle, setToggle] = useMMKVString(
    `diskovarr.enabled.${account}`,
    storage,
  );
  const address = serverAddress(url ?? "");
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
export function useHistory(d: Disk, filter: Kind | "all") {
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
      return recent.flatMap((item) => {
        const i =
          item.Type === "Episode"
            ? series?.find((s) => s.Id === item.SeriesId)
            : item;
        const tmdbId = Number(i?.ProviderIds?.Tmdb);
        if (!i?.Name || !Number.isSafeInteger(tmdbId) || tmdbId <= 0) return [];
        const mediaType: Kind = i.Type === "Movie" ? "movie" : "tv";
        const key = keyOf({ tmdbId, mediaType });
        if (seen.has(key)) return [];
        seen.add(key);
        return [{ mediaType, tmdbId, title: i.Name }];
      });
    },
  });
  const list =
    history.data?.filter((i) => filter === "all" || filter === i.mediaType) ??
    [];
  return {
    watched: useMemo(() => history.data?.map(keyOf) ?? [], [history.data]),
    seed: list.length
      ? list[Math.floor(history.dataUpdatedAt / windowMs) % list.length]
      : undefined,
  };
}
