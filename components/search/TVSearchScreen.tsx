import {
  type BaseItemDto,
  type BaseItemKind,
  ItemFields,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useLocalSearchParams, useSegments } from "expo-router";
import { useAtom } from "jotai";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import {
  LIBRARY_SORTS,
  SeerrSearchSort,
  type LibrarySort,
  type SortOrder,
  sortLibraryResults,
  sortSeerrResults,
} from "@/components/search/searchSort";
import type { SearchType } from "@/components/search/TVSearchTabBadges";
import { TVSearchPage } from "@/components/search/TVSearchPage";
import { SEARCH_RESULT_LIMIT } from "@/constants/Search";
import useRouter from "@/hooks/useAppRouter";
import { useSeerr } from "@/hooks/useSeerr";
import { useTVItemActionModal } from "@/hooks/useTVItemActionModal";
import { useTVOptionModal } from "@/hooks/useTVOptionModal";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { useSettings } from "@/utils/atoms/settings";
import { getIntegrationHeaders } from "@/utils/customHeaders";
import { isAbortLikeError } from "@/utils/errors";
import { logAndCaptureError } from "@/utils/log";
import { searchSeerr } from "@/utils/seerr/search";
import { loadDiscoverSliders } from "@/utils/seerr/sliders";
import type { MovieResult, TvResult } from "@/utils/seerr/types";
import { MediaType } from "@/utils/seerr/types";
import { createStreamystatsApi } from "@/utils/streamystats";

export default function TVSearchScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { showItemActions } = useTVItemActionModal();
  const { showOptions } = useTVOptionModal();
  const segments = useSegments();
  const from = (segments as string[])[2] || "(search)";

  const [user] = useAtom(userAtom);

  const { t } = useTranslation();

  const { q } = params as { q: string };

  const [searchType, setSearchType] = useState<SearchType>("Library");

  const [search, setSearch] = useState<string>("");

  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(timeout);
  }, [search]);

  const [api] = useAtom(apiAtom);

  const { settings } = useSettings();
  const { seerrApi } = useSeerr();
  const [seerrOrderBy, setSeerrOrderBy] = useState<SeerrSearchSort>(
    SeerrSearchSort[SeerrSearchSort.DEFAULT] as unknown as SeerrSearchSort,
  );
  const [seerrSortOrder, setSeerrSortOrder] = useState<SortOrder>("desc");
  // Relevance is the order the search engine answered with. Ascending, as
  // the library pages start.
  const [librarySort, setLibrarySort] = useState<LibrarySort>("Relevance");
  const [librarySortOrder, setLibrarySortOrder] = useState<SortOrder>("asc");

  const searchEngine = useMemo(() => {
    return settings?.searchEngine || "Jellyfin";
  }, [settings]);

  useEffect(() => {
    if (q && q.length > 0) {
      setSearch(q);
    }
  }, [q]);

  const searchFn = useCallback(
    async ({
      types,
      music = false,
      query,
      signal,
    }: {
      types: BaseItemKind[];
      music?: boolean;
      query: string;
      signal?: AbortSignal;
    }): Promise<BaseItemDto[]> => {
      if (!api || !query) {
        return [];
      }

      try {
        // The optional video search engines cannot search music.
        if (searchEngine === "Jellyfin" || music) {
          const searchApi = await getLibraryApi(api).getItems(
            {
              searchTerm: query,
              limit: SEARCH_RESULT_LIMIT,
              includeItemTypes: types,
              recursive: true,
              userId: user?.Id,
              // For the sort by date added.
              fields: [ItemFields.DateCreated],
            },
            { signal },
          );

          return (searchApi.data.Items as BaseItemDto[]) || [];
        }

        if (searchEngine === "Streamystats") {
          if (!settings?.streamyStatsServerUrl || !api.accessToken) {
            return [];
          }

          const streamyStatsApi = createStreamystatsApi({
            serverUrl: settings.streamyStatsServerUrl,
            jellyfinToken: api.accessToken,
          });

          const typeMap: Record<BaseItemKind, string> = {
            Movie: "movies",
            Series: "series",
            Episode: "episodes",
            BoxSet: "movies",
            Audio: "audio",
          } as Record<BaseItemKind, string>;

          const searchType = types.length === 1 ? typeMap[types[0]] : "media";
          const response = await streamyStatsApi.searchIds(
            query,
            searchType as "movies" | "series" | "episodes" | "media",
            SEARCH_RESULT_LIMIT,
            signal,
          );

          // searchIds answers with every list, empty when the server's body has
          // none: covered by utils/streamystats/api.test.ts.
          const allIds: string[] = [
            ...response.data.movies,
            ...response.data.series,
            ...response.data.episodes,
            ...response.data.audio,
          ];

          if (!allIds.length) {
            return [];
          }

          const itemsResponse = await getLibraryApi(api).getItems(
            {
              ids: allIds,
              enableImageTypes: ["Primary", "Backdrop", "Thumb"],
              fields: [ItemFields.DateCreated],
            },
            { signal },
          );

          return (itemsResponse.data.Items as BaseItemDto[]) || [];
        }

        // Marlin search
        if (!settings?.marlinServerUrl) {
          return [];
        }

        const url = `${settings.marlinServerUrl}/search?q=${encodeURIComponent(query)}&includeItemTypes=${types
          .map((type) => encodeURIComponent(type))
          .join("&includeItemTypes=")}`;

        const response1 = await axios.get(url, {
          signal,
          headers: getIntegrationHeaders("marlin"),
        });

        const ids = response1.data.ids;

        if (!ids?.length) {
          return [];
        }

        const response2 = await getLibraryApi(api).getItems(
          {
            ids,
            enableImageTypes: ["Primary", "Backdrop", "Thumb"],
            fields: [ItemFields.DateCreated],
          },
          { signal },
        );

        return (response2.data.Items as BaseItemDto[]) || [];
      } catch (error) {
        // Aborted requests are routine; anything else used to render as
        // "no results" with no trace of the failure.
        if (!isAbortLikeError(error)) {
          logAndCaptureError("Search request failed", error);
        }
        return [];
      }
    },
    [api, searchEngine, settings, user?.Id],
  );

  const librarySearchEnabled =
    searchType === "Library" && debouncedSearch.trim().length > 0;
  const { data: moviesFound, isFetching: l1 } = useQuery({
    queryKey: ["search", "movies", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        query: debouncedSearch,
        types: ["Movie"],
        signal,
      }),
    enabled: librarySearchEnabled,
  });

  const { data: seriesFound, isFetching: l2 } = useQuery({
    queryKey: ["search", "series", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        query: debouncedSearch,
        types: ["Series"],
        signal,
      }),
    enabled: librarySearchEnabled,
  });

  const { data: episodesFound, isFetching: l3 } = useQuery({
    queryKey: ["search", "episodes", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        query: debouncedSearch,
        types: ["Episode"],
        signal,
      }),
    enabled: librarySearchEnabled,
  });

  const { data: collectionsFound, isFetching: l7 } = useQuery({
    queryKey: ["search", "collections", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        query: debouncedSearch,
        types: ["BoxSet"],
        signal,
      }),
    enabled: librarySearchEnabled,
  });

  // Music search queries - always use Jellyfin since Streamystats doesn't support music
  const { data: artistsFound, isFetching: l9 } = useQuery({
    queryKey: ["search", "artists", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        music: true,
        query: debouncedSearch,
        types: ["MusicArtist"],
        signal,
      }),
    enabled: librarySearchEnabled,
  });

  const { data: albumsFound, isFetching: l10 } = useQuery({
    queryKey: ["search", "albums", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        music: true,
        query: debouncedSearch,
        types: ["MusicAlbum"],
        signal,
      }),
    enabled: librarySearchEnabled,
  });

  const { data: songsFound, isFetching: l11 } = useQuery({
    queryKey: ["search", "songs", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        music: true,
        query: debouncedSearch,
        types: ["Audio"],
        signal,
      }),
    enabled: librarySearchEnabled,
  });

  const { data: playlistsFound, isFetching: l12 } = useQuery({
    queryKey: ["search", "playlists", debouncedSearch],
    queryFn: ({ signal }) =>
      searchFn({
        music: true,
        query: debouncedSearch,
        types: ["Playlist"],
        signal,
      }),
    enabled: librarySearchEnabled,
  });

  // The Library results in the order picked, on TV.
  const {
    movies,
    series,
    episodes,
    collections,
    artists,
    albums,
    songs,
    playlists,
  } = useMemo(() => {
    const sorted = (items?: BaseItemDto[]) =>
      sortLibraryResults(items, librarySort, librarySortOrder);
    return {
      movies: sorted(moviesFound),
      series: sorted(seriesFound),
      episodes: sorted(episodesFound),
      collections: sorted(collectionsFound),
      artists: sorted(artistsFound),
      albums: sorted(albumsFound),
      songs: sorted(songsFound),
      playlists: sorted(playlistsFound),
    };
  }, [
    moviesFound,
    seriesFound,
    episodesFound,
    collectionsFound,
    artistsFound,
    albumsFound,
    songsFound,
    playlistsFound,
    librarySort,
    librarySortOrder,
  ]);

  const noResults = useMemo(() => {
    return !(
      movies?.length ||
      episodes?.length ||
      series?.length ||
      collections?.length ||
      artists?.length ||
      albums?.length ||
      songs?.length ||
      playlists?.length
    );
  }, [
    episodes,
    movies,
    series,
    collections,
    artists,
    albums,
    songs,
    playlists,
  ]);

  const loading = useMemo(() => {
    return l1 || l2 || l3 || l7 || l9 || l10 || l11 || l12;
  }, [l1, l2, l3, l7, l9, l10, l11, l12]);

  // TV item press handler
  const handleItemPress = useCallback(
    (item: BaseItemDto) => {
      const navigation = getItemNavigation(item, from);
      router.push(navigation as any);
    },
    [from, router],
  );

  // Seerr search for TV
  const { data: seerrTVResults, isFetching: seerrTVLoading } = useQuery({
    queryKey: ["search", "seerr", "tv", debouncedSearch],
    queryFn: async () => {
      return await searchSeerr(seerrApi, debouncedSearch);
    },
    enabled:
      !!seerrApi &&
      searchType === "Discover" &&
      debouncedSearch.length > 0,
  });

  // Seerr's results for TV, sorted as the phone sorts them.
  const seerrMovieResults = useMemo(
    () =>
      sortSeerrResults(
        seerrTVResults?.filter(
          (r) => r.mediaType === MediaType.MOVIE,
        ) as MovieResult[],
        seerrOrderBy,
        seerrSortOrder,
        (m) => m?.title,
        debouncedSearch,
      ),
    [seerrTVResults, seerrOrderBy, seerrSortOrder, debouncedSearch],
  );

  const seerrTvResults = useMemo(
    () =>
      sortSeerrResults(
        seerrTVResults?.filter(
          (r) => r.mediaType === MediaType.TV,
        ) as TvResult[],
        seerrOrderBy,
        seerrSortOrder,
        (t) => t?.name,
        debouncedSearch,
      ),
    [seerrTVResults, seerrOrderBy, seerrSortOrder, debouncedSearch],
  );

  const seerrTVNoResults =
    !seerrMovieResults?.length && !seerrTvResults?.length;

  // Fetch discover settings for TV (when no search query in Discover mode)
  const { data: discoverSliders } = useQuery({
    queryKey: ["search", "seerr", "discoverSettings", "tv"],
    queryFn: () => loadDiscoverSliders(seerrApi),
    enabled:
      !!seerrApi &&
      searchType === "Discover" &&
      debouncedSearch.length === 0,
  });

  // TV Seerr press handlers
  const handleSeerrMoviePress = useCallback(
    (item: MovieResult) => {
      router.push({
        pathname: "/(auth)/(tabs)/(search)/seerr/page",
        params: {
          mediaTitle: item.title,
          releaseYear: String(new Date(item.releaseDate || "").getFullYear()),
          canRequest: "true",
          posterSrc:
            seerrApi?.imageProxy(item.posterPath, "w600_and_h900_bestv2") || "",
          mediaType: MediaType.MOVIE,
          id: String(item.id),
          backdropPath: item.backdropPath || "",
          overview: item.overview || "",
        },
      });
    },
    [router, seerrApi],
  );

  const handleSeerrTvPress = useCallback(
    (item: TvResult) => {
      router.push({
        pathname: "/(auth)/(tabs)/(search)/seerr/page",
        params: {
          mediaTitle: item.name,
          releaseYear: String(new Date(item.firstAirDate || "").getFullYear()),
          canRequest: "true",
          posterSrc:
            seerrApi?.imageProxy(item.posterPath, "w600_and_h900_bestv2") || "",
          mediaType: MediaType.TV,
          id: String(item.id),
          backdropPath: item.backdropPath || "",
          overview: item.overview || "",
        },
      });
    },
    [router, seerrApi],
  );

  // The sort of the tab on screen: Seerr's for Discover, the Library's
  // otherwise. Relevance has no order to pick.
  const seerrSorts = useMemo(
    () =>
      Object.keys(SeerrSearchSort)
        .filter((v) => Number.isNaN(Number(v)))
        .map((value) => ({
          value,
          label: t(`home.settings.plugins.seerr.order_by.${value}`),
        })),
    [t],
  );
  const librarySorts = useMemo(
    () =>
      LIBRARY_SORTS.map((value) => ({
        value: value as string,
        label: t(`search.library_sort.${value}`),
      })),
    [t],
  );
  const sortMenu =
    searchType === "Discover"
      ? {
          sorts: seerrSorts,
          sort: seerrOrderBy as unknown as string,
          onSort: (value: string) =>
            setSeerrOrderBy(value as unknown as SeerrSearchSort),
          order: seerrSortOrder as SortOrder | undefined,
          onOrder: setSeerrSortOrder,
        }
      : {
          sorts: librarySorts,
          sort: librarySort as string,
          onSort: (value: string) => setLibrarySort(value as LibrarySort),
          order: librarySort === "Relevance" ? undefined : librarySortOrder,
          onOrder: setLibrarySortOrder,
        };

  // On TV, as on the TV library page: a sheet for the sort, one for the order.
  const tvSortButtons = debouncedSearch.length > 0
    ? {
        sortValue:
          sortMenu.sorts.find((s) => s.value === sortMenu.sort)?.label ?? "",
        onSortPress: () =>
          showOptions({
            title: t("library.filters.sort_by"),
            options: sortMenu.sorts.map((s) => ({
              label: s.label,
              value: s.value,
              selected: s.value === sortMenu.sort,
            })),
            onSelect: sortMenu.onSort,
          }),
        orderValue: sortMenu.order
          ? t(`library.filters.${sortMenu.order}`)
          : undefined,
        onOrderPress: () =>
          showOptions({
            title: t("library.filters.sort_order"),
            options: (["asc", "desc"] as const).map((order) => ({
              label: t(`library.filters.${order}`),
              value: order,
              selected: order === sortMenu.order,
            })),
            onSelect: sortMenu.onOrder,
          }),
      }
    : undefined;

  return (
    <TVSearchPage
      search={search}
      setSearch={setSearch}
      debouncedSearch={debouncedSearch}
      movies={movies}
      series={series}
      episodes={episodes}
      collections={collections}
      artists={artists}
      albums={albums}
      songs={songs}
      playlists={playlists}
      loading={loading}
      noResults={noResults}
      onItemPress={handleItemPress}
      onItemLongPress={showItemActions}
      searchType={searchType}
      setSearchType={setSearchType}
      showDiscover={!!seerrApi}
      sortButtons={tvSortButtons}
      seerrMovies={seerrMovieResults}
      seerrTv={seerrTvResults}
      seerrLoading={seerrTVLoading}
      seerrNoResults={seerrTVNoResults}
      onSeerrMoviePress={handleSeerrMoviePress}
      onSeerrTvPress={handleSeerrTvPress}
      discoverSliders={discoverSliders}
    />
  );
}
