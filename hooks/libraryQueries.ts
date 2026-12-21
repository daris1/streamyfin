import type { Api } from "@jellyfin/sdk";
import type { LibraryApiGetItemsRequest } from "@jellyfin/sdk/lib/generated-client/api/library-api";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import type { QueryFunctionContext } from "@tanstack/react-query";
import { atom } from "jotai";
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
import {
  buildLibraryItemsQuery,
  fetchVideoGenres,
  libraryLanguageOptions,
  type LibraryItemsFilter,
  type VideoView,
} from "@/utils/library/libraryItemsQuery";
import { homeViewsQuery } from "./useHiddenVideoIds";
import type { LibraryFilters } from "./useLibraryFilters";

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
