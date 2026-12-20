import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useAtomValue } from "jotai";
import { memo, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/common/Text";
import useRouter from "@/hooks/useAppRouter";
import { useHiddenVideoIds } from "@/hooks/useHiddenVideoIds";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { useSettings } from "@/utils/atoms/settings";
import { visibleVideos } from "@/utils/library/libraryItemsQuery";
import { HomeCards } from "./HomeCards";

const posterTitles = {
  movies: "home.new_movies",
  series: "home.new_series",
  favorites: "tabs.favorites",
} as const;
type Shelf = keyof typeof posterTitles;
const PAGE = 24;

// The row and its full grid subscribe to the same pages, including any
// additional pages loaded by scrolling in either direction.
export const HomePosters = memo(function HomePosters({
  shelf,
  grid = false,
}: {
  shelf: Shelf;
  grid?: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { settings } = useSettings();
  const favorites = shelf === "favorites";
  const title = t(posterTitles[shelf]);
  const hidden = useMemo(
    () =>
      favorites
        ? settings.hiddenLibraries
        : [
            ...new Set([
              ...(settings.hiddenLibraries ?? []),
              ...(user?.Configuration?.LatestItemsExcludes ?? []),
            ]),
          ],
    [
      favorites,
      settings.hiddenLibraries,
      user?.Configuration?.LatestItemsExcludes,
    ],
  );
  const exclusions = useHiddenVideoIds(hidden);
  const ids = useMemo(() => new Set(exclusions.data), [exclusions.data]);
  const query = useInfiniteQuery({
    queryKey: [
      "home",
      favorites ? "favorites" : "latestMedia",
      api?.basePath,
      user?.Id,
      shelf,
    ],
    enabled: !!api && !!user?.Id,
    staleTime: 60_000,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data } = await getLibraryApi(api!).getItems({
        userId: user!.Id!,
        recursive: true,
        collapseBoxSetItems: false,
        includeItemTypes: favorites
          ? ["Movie", "Series"]
          : [shelf === "movies" ? "Movie" : "Series"],
        filters: favorites ? ["IsFavorite"] : undefined,
        excludeLocationTypes: ["Virtual"],
        sortBy: [favorites ? "SortName" : "DateCreated"],
        sortOrder: [favorites ? "Ascending" : "Descending"],
        enableImageTypes: ["Primary"],
        imageTypeLimit: 1,
        enableTotalRecordCount: false,
        startIndex: pageParam,
        limit: PAGE,
      });
      return data.Items ?? [];
    },
    getNextPageParam: (last, _pages, start) =>
      last.length === PAGE ? start + PAGE : undefined,
  });
  const waiting = !!hidden?.length && !exclusions.data;
  const items = useMemo(() => {
    const seen = new Set<string>();
    if (waiting) return [];
    return visibleVideos(query.data?.pages.flat() ?? [], ids).filter(
      ({ Id }) => {
        if (!Id || seen.has(Id)) return false;
        seen.add(Id);
        return true;
      },
    );
  }, [query.data, ids, waiting]);
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } =
    query;
  const last = query.data?.pages.at(-1);
  const skipHidden =
    !waiting &&
    hasNextPage &&
    !!last?.length &&
    !visibleVideos(last, ids).length;
  useEffect(() => {
    if (skipHidden && !isFetching && !isFetchNextPageError)
      void fetchNextPage();
  }, [skipHidden, isFetching, isFetchNextPageError, fetchNextPage]);

  return (
    <>
      {grid && (
        <Stack.Screen
          options={{
            title,
            headerTransparent: false,
            headerStyle: { backgroundColor: "#000" },
          }}
        />
      )}
      {(exclusions.isError || query.isError) && !items.length ? (
        <Text
          className='p-4'
          onPress={() =>
            exclusions.isError ? exclusions.refetch() : query.refetch()
          }
        >
          {title} · {t("home.retry")}
        </Text>
      ) : (
        <HomeCards
          grid={grid}
          largePosters={!grid}
          title={title}
          items={items}
          loading={query.isLoading || waiting || (!items.length && skipHidden)}
          loadingMore={query.isFetchingNextPage}
          onEndReached={() => {
            if (hasNextPage && !isFetching) void fetchNextPage();
          }}
          onPressSeeAll={() =>
            router.push({
              pathname: "/(auth)/(tabs)/(home)/posters",
              params: { shelf },
            })
          }
        />
      )}
    </>
  );
});
