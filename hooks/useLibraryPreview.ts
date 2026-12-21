import type { Api } from "@jellyfin/sdk";
import type { LibraryApiGetItemsRequest } from "@jellyfin/sdk/lib/generated-client/api/library-api";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import {
  type QueryFunctionContext,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { atom, useAtomValue, useStore } from "jotai";
import { useCallback } from "react";
import { useWindowDimensions } from "react-native";
import { buildItemCards, gridCardWidth } from "@/components/cards/CardData";
import { posterGridColumns } from "@/components/cards/posterGridColumns";
import { prefetchServerImage } from "@/components/common/ServerImage";
import {
  FilterByOption,
  FilterByPreferenceAtom,
  genrePreferenceAtom,
  getFilterByPreference,
  getMultiFilterPreference,
  getSortByPreference,
  getSortOrderPreference,
  SortByOption,
  sortByPreferenceAtom,
  SortOrderOption,
  sortOrderPreferenceAtom,
  videoSortOptions,
} from "@/utils/atoms/filters";
import type { AlphabetJumpParams } from "@/utils/jellyfin/alphabetJump";
import { nextStartIndex } from "@/utils/jellyfin/search";
import {
  buildLibraryItemsQuery,
  fetchVideoGenres,
  libraryLanguageOptions,
  type LibraryItemsFilter,
  type VideoView,
  visibleVideos,
} from "@/utils/library/libraryItemsQuery";
import {
  selectedVideoGenres,
  videoGenreGroups,
} from "@/utils/library/videoGenres";
import { homeViewsQuery, useHiddenVideoIds } from "./useHiddenVideoIds";
import type { LibraryFilters } from "./useLibraryFilters";
import { useSafeAreaInsets } from "./useSafeAreaInsets";

export const combinedId = "combined-video";
export const VIEW_STALE_TIME = 60_000;
export const pageOptions = {
  limit: 36,
  enableImageTypes: ["Primary", "Backdrop", "Banner", "Thumb"],
  imageTypeLimit: 1,
  fields: ["PrimaryImageAspectRatio", "SortName"],
} satisfies LibraryApiGetItemsRequest;

export const savedVideoFilters = atom<LibraryFilters>((get) => {
  const sort = getSortByPreference(combinedId, get(sortByPreferenceAtom));
  const filter = getFilterByPreference(combinedId, get(FilterByPreferenceAtom));
  return {
    sortBy: [
      sort && videoSortOptions.some(({ key }) => key === sort)
        ? sort
        : SortByOption.SortName,
    ],
    sortOrder: [
      getSortOrderPreference(combinedId, get(sortOrderPreferenceAtom)) ||
        SortOrderOption.Ascending,
    ],
    filterBy: filter && filter !== FilterByOption.IsFavorite ? [filter] : [],
    genres: getMultiFilterPreference(combinedId, get(genrePreferenceAtom)),
    officialRatings: [],
    years: [],
    tags: [],
    audioLanguages: [],
    subtitleLanguages: [],
  };
});

export function videoKey(
  basePath: string | undefined,
  userId: string | undefined,
  view: VideoView,
  favorites: boolean,
  filters: LibraryFilters,
  genres: string[],
  jump: AlphabetJumpParams,
  version?: string | null,
) {
  return [
    "library-items",
    combinedId,
    "items",
    basePath,
    userId,
    view,
    favorites,
    genres,
    filters.officialRatings,
    filters.years,
    filters.tags,
    filters.audioLanguages,
    filters.subtitleLanguages,
    filters.sortBy,
    filters.sortOrder,
    filters.filterBy,
    jump,
    view === "series" && filters.sortBy[0] === SortByOption.DatePlayed
      ? version
      : undefined,
  ];
}

export async function videoPage(
  api: Api,
  filter: LibraryItemsFilter,
  startIndex: number,
  jump: AlphabetJumpParams,
  signal?: AbortSignal,
) {
  const response = await getLibraryApi(api).getItems(
    {
      ...buildLibraryItemsQuery(filter),
      ...jump,
      ...pageOptions,
      startIndex,
    },
    signal
      ? { ...libraryLanguageOptions(filter), signal }
      : libraryLanguageOptions(filter),
  );
  return response.data || null;
}

export function videoGenresQuery(
  api: Api | null | undefined,
  userId: string | undefined,
  view: VideoView,
  hidden?: string[],
) {
  return {
    queryKey: ["video-genres", api?.basePath, userId, view, hidden],
    staleTime: 300_000,
    queryFn: async ({ client }: QueryFunctionContext) => {
      const views = hidden?.length
        ? await client.fetchQuery(homeViewsQuery(api, userId))
        : undefined;
      return fetchVideoGenres(api!, view, userId!, hidden, views);
    },
  };
}

export function useLibraryPreview(
  api: Api | null | undefined,
  userId: string | undefined,
  hidden?: string[],
) {
  const client = useQueryClient();
  const store = useStore();
  const filters = useAtomValue(savedVideoFilters);
  const { width } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const columns = posterGridColumns(width);
  const cardWidth = gridCardWidth(width - left - right, columns, "portrait");
  const { data: excluded } = useHiddenVideoIds(
    api && userId ? hidden : undefined,
  );
  const needsExclusions = !!hidden?.length;
  const { data: names } = useQuery({
    ...videoGenresQuery(api, userId, "all", hidden),
    enabled: !!api && !!userId && !!filters.genres.length,
  });
  useFocusEffect(
    useCallback(() => {
      if (!api || !userId || (filters.genres.length && !names)) return;
      // MMKV-backed atoms can hydrate between render and focus. The new
      // snapshot will rerun this effect, so skip the obsolete default key.
      if (store.get(savedVideoFilters) !== filters) return;
      const groups = videoGenreGroups(names);
      const genres = selectedVideoGenres(filters.genres, groups).flatMap(
        (key) => groups.get(key) ?? [],
      );
      const queryKey = videoKey(
        api.basePath,
        userId,
        "all",
        false,
        filters,
        genres,
        {},
      );
      const filter: LibraryItemsFilter = {
        ...filters,
        userId,
        libraryId: combinedId,
        videoView: "all",
        genres,
        sortBy: filters.sortBy[0],
        sortOrder: filters.sortOrder[0],
      };
      let focused = true;
      const preload = async () => {
        // Join an in-flight request or read existing pages, even when stale.
        // Only the grid should revalidate a long scroll history.
        const { pages } = await client.ensureInfiniteQueryData({
          queryKey,
          staleTime: VIEW_STALE_TIME,
          initialPageParam: 0,
          queryFn: ({ pageParam }) => videoPage(api, filter, pageParam, {}),
          getNextPageParam: (_, pages) => nextStartIndex(pages),
        });
        if (!focused || (needsExclusions && !excluded)) return;
        const hiddenIds = excluded && new Set(excluded);
        const items = [];
        for (const page of pages) {
          items.push(...visibleVideos(page?.Items ?? [], hiddenIds));
          if (items.length >= columns * 3) break;
        }
        const cards = buildItemCards(items.slice(0, columns * 3), {
          api,
          kind: "portrait",
          cardWidth,
        });
        // Use the grid's tagged URLs and proxy headers. Limit concurrent
        // downloads while Home is still loading its own artwork.
        for (let i = 0; focused && i < cards.length; i += columns) {
          await Promise.allSettled(
            cards.slice(i, i + columns).map(({ imageUrl }) =>
              imageUrl ? prefetchServerImage(imageUrl, api.basePath) : false,
            ),
          );
        }
      };
      // React Query reports request errors. Library can retry on mount.
      void preload().catch(() => {});
      return () => {
        focused = false;
      };
    }, [
      api,
      userId,
      client,
      store,
      filters,
      names,
      needsExclusions,
      excluded,
      columns,
      cardWidth,
    ]),
  );
}
