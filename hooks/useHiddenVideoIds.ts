import type { Api } from "@jellyfin/sdk";
import { getUserViewApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { hiddenVideoIds } from "@/utils/library/libraryItemsQuery";

export function homeViewsQuery(
  api: Api | null | undefined,
  userId?: string | null,
) {
  return {
    queryKey: ["home", "userViews", userId, api?.basePath],
    queryFn: async () => {
      if (!api || !userId) return [];
      return (
        (await getUserViewApi(api).getUserViews({ userId })).data.Items ?? []
      );
    },
    staleTime: 60_000,
  };
}

// Reuse Home's in-flight view lookup, even if Library mounted first.
export function useHiddenVideoIds(hidden?: string[]) {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const client = useQueryClient();
  return useQuery({
    queryKey: ["hidden-video-ids", api?.basePath, user?.Id, hidden],
    queryFn: async () => {
      if (!api || !user?.Id || !hidden?.length) return [];
      const views = await client.fetchQuery(homeViewsQuery(api, user.Id));
      return hiddenVideoIds(api, user.Id, hidden, views);
    },
    enabled: !!api && !!user?.Id && !!hidden?.length,
    staleTime: 60_000,
  });
}
