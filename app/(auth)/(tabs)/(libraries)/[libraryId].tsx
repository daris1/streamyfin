import type {
  BaseItemDto,
  BaseItemDtoQueryResult,
  ItemFilter,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getFilterApi, getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import {
  type InfiniteData,
  keepPreviousData,
  useInfiniteQuery,
  useIsFetching,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
} from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Platform, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import type { CardData } from "@/components/cards/CardData";
import { SearchHeader } from "@/components/search/SearchHeader";
import { posterGridColumns } from "@/components/cards/posterGridColumns";
import { useCardGrid } from "@/components/cards/useCardGrid";
import { HeaderButton } from "@/components/common/HeaderButton";
import { prefetchServerImage } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { ActiveLibraryFilters } from "@/components/filters/ActiveLibraryFilters";
import { FilterButton } from "@/components/filters/FilterButton";
import { Loader } from "@/components/Loader";
import { AlphabetRail } from "@/components/library/AlphabetRail";
import { LibraryPlayButtons } from "@/components/library/LibraryPlayButtons";
import { LibraryTabs } from "@/components/library/LibraryTabs";
import {
  TVLibraryContent,
  TVLibraryNotFound,
} from "@/components/library/TVLibraryContent";
import useRouter from "@/hooks/useAppRouter";
import {
  combinedId,
  pageOptions,
  savedVideoFilters,
  videoGenresQuery,
  videoKey,
  videoPage,
  VIEW_STALE_TIME,
} from "@/hooks/libraryQueries";
import { useHiddenVideoIds } from "@/hooks/useHiddenVideoIds";
import { useLanguageFilters } from "@/hooks/useLanguageFilters";
import { useLibraryFilters } from "@/hooks/useLibraryFilters";
import { useLibraryPlayQueue } from "@/hooks/useLibraryPlayQueue";
import { useLibraryTabs } from "@/hooks/useLibraryTabs";
import { useOrientation } from "@/hooks/useOrientation";
import { useRefreshLibraryOnFocus } from "@/hooks/useRefreshLibraryOnFocus";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useServerVersion } from "@/hooks/useServerVersion";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import {
  audioLanguageFilterAtom,
  audioLanguagePreferenceAtom,
  FilterByOption,
  FilterByPreferenceAtom,
  filterByAtom,
  filterOwnerAtom,
  genreFilterAtom,
  genrePreferenceAtom,
  getFilterByPreference,
  getMultiFilterPreference,
  getSortByPreference,
  getSortOrderPreference,
  officialRatingFilterAtom,
  officialRatingPreferenceAtom,
  SortByOption,
  SortOrderOption,
  sortByAtom,
  sortByPreferenceAtom,
  sortOptionsFor,
  sortOrderAtom,
  sortOrderOptions,
  sortOrderPreferenceAtom,
  subtitleLanguageFilterAtom,
  subtitleLanguagePreferenceAtom,
  tagPreferenceAtom,
  tagsFilterAtom,
  useFilterOptions,
  videoSortOptions,
  yearFilterAtom,
  yearPreferenceAtom,
} from "@/utils/atoms/filters";
import { useSettings } from "@/utils/atoms/settings";
import { alphabetJumpParams } from "@/utils/jellyfin/alphabetJump";
import { describeValueShape, isJellyfinId } from "@/utils/jellyfin/itemId";
import { withSelectedLanguages } from "@/utils/jellyfin/languageFilters";
import { nextStartIndex } from "@/utils/jellyfin/search";
import { supportsNameBounds } from "@/utils/jellyfin/serverVersion";
import {
  buildLibraryItemsQuery,
  isQueueableLibrary,
  type LibraryItemsFilter,
  libraryLanguageOptions,
  VIDEO_VIEWS,
  type VideoView,
  visibleVideos,
} from "@/utils/library/libraryItemsQuery";
import {
  getLibraryTabFilters,
  getLibraryTabQuery,
  isLibraryTabCountQueryKey,
  libraryTabUsesFilterBar,
} from "@/utils/library/libraryTabs";
import {
  selectedVideoGenres,
  videoGenreGroups,
} from "@/utils/library/videoGenres";
import { writeToLog } from "@/utils/log";

const OUTGOING_LIST_OPACITY = 0.4;
/**
 * The room between the phone list's header and its first row. The filter bar
 * brings it as its own padding; a tab without one has to leave it itself.
 */
const LIST_HEADER_GAP = 16;

export const LibraryPage = ({ combined = false }: { combined?: boolean }) => {
  const queryClient = useQueryClient();
  const [browseView, setBrowseView] = useState<VideoView>("all");
  const [browseFavorites, setBrowseFavorites] = useState(false);
  // Search edits a private copy. Even changing tabs or opening a detail
  // screen must never write these selections to the saved Library filters.
  const [search, setSearch] = useState<{
    view: VideoView;
    favorites: boolean;
    genres: string[];
    filterBy: FilterByOption[];
  } | null>(null);
  const [query, setQuery] = useState("");
  const searching = search !== null;
  const view = search?.view ?? browseView;
  const favoritesOnly = search?.favorites ?? browseFavorites;
  const list = useRef<FlashListRef<CardData>>(null);
  const browseOffset = useRef(0);
  const restoreOffset = useRef(0);
  const closeSearch = useCallback(() => {
    restoreOffset.current = browseOffset.current;
    setSearch(null);
    setQuery("");
  }, []);
  const searchParams = useLocalSearchParams() as {
    libraryId: string;
    sortBy?: string;
    sortOrder?: string;
    filterBy?: string;
    fromSeeAll?: string;
  };
  const { fromSeeAll } = searchParams;
  const libraryId = combined ? combinedId : searchParams.libraryId;

  const [api] = useAtom(apiAtom);
  const [user] = useAtom(userAtom);
  const { settings } = useSettings();
  const hidden = combined ? settings.hiddenLibraries : undefined;
  const exclusions = useHiddenVideoIds(hidden);
  const hiddenIds = useMemo(
    () => (exclusions.data ? new Set(exclusions.data) : undefined),
    [exclusions.data],
  );
  const resolvingHidden = !!hidden?.length && !hiddenIds;
  const { width: windowWidth } = useWindowDimensions();

  const setSelectedGenres = useSetAtom(genreFilterAtom);
  const [selectedOfficialRatings, setSelectedOfficialRatings] = useAtom(
    officialRatingFilterAtom,
  );
  const [selectedYears, setSelectedYears] = useAtom(yearFilterAtom);
  const [selectedTags, setSelectedTags] = useAtom(tagsFilterAtom);
  const [selectedAudioLanguages, setSelectedAudioLanguages] = useAtom(
    audioLanguageFilterAtom,
  );
  const [selectedSubtitleLanguages, setSelectedSubtitleLanguages] = useAtom(
    subtitleLanguageFilterAtom,
  );
  const _setSortBy = useSetAtom(sortByAtom);
  const _setFilterBy = useSetAtom(filterByAtom);
  const _setSortOrder = useSetAtom(sortOrderAtom);
  const setFilterOwner = useSetAtom(filterOwnerAtom);
  // Only the combined grid has a known initial selection before focus.
  // Never borrow the filter atoms from a different library.
  const savedFilters = useAtomValue(savedVideoFilters);
  const browseFilters =
    useLibraryFilters(libraryId) ?? (combined ? savedFilters : null);
  const ownFilters = useMemo(
    () =>
      search && browseFilters
        ? { ...browseFilters, genres: search.genres, filterBy: search.filterBy }
        : browseFilters,
    [browseFilters, search],
  );
  // The header and the query must describe the same selection even before
  // the preloaded screen owns the shared atoms.
  const { genres: selectedGenres, filterBy, sortBy, sortOrder } =
    ownFilters ?? savedFilters;
  const [sortByPreference, setSortByPreference] = useAtom(sortByPreferenceAtom);
  const [filterByPreference, setFilterByPreference] = useAtom(
    FilterByPreferenceAtom,
  );
  const [sortOrderPreference, setOrderByPreference] = useAtom(
    sortOrderPreferenceAtom,
  );
  const [genrePreference, setGenrePreference] = useAtom(genrePreferenceAtom);
  const [officialRatingPreference, setOfficialRatingPreference] = useAtom(
    officialRatingPreferenceAtom,
  );
  const [yearPreference, setYearPreference] = useAtom(yearPreferenceAtom);
  const [tagPreference, setTagPreference] = useAtom(tagPreferenceAtom);
  const [audioLanguagePreference, setAudioLanguagePreference] = useAtom(
    audioLanguagePreferenceAtom,
  );
  const [subtitleLanguagePreference, setSubtitleLanguagePreference] = useAtom(
    subtitleLanguagePreferenceAtom,
  );

  const { orientation } = useOrientation();

  // Fallback refresh for newly added content when returning to the library
  // (primary path is the LibraryChanged WebSocket event).
  useRefreshLibraryOnFocus({ preloaded: combined });

  const { t } = useTranslation();
  const router = useRouter();

  // The "See All" params describe how to open the screen, not a state to hold:
  // once applied, a reset (or any later run of this effect) has to be free to
  // move away from them, so they only win on the run that first sees them.
  const appliedUrlParamsRef = useRef<string | null>(null);

  // Restoring on focus rather than on mount: every filter atom is global and
  // shared by all library screens, so a sibling library that mounts on top
  // overwrites them. The stack keeps this screen mounted, so a mount effect
  // never runs again and the wrong library's filters stay applied.
  useFocusEffect(
    useCallback(() => {
      const urlParamsKey = `${searchParams.sortBy ?? ""}|${
        searchParams.sortOrder ?? ""
      }|${searchParams.filterBy ?? ""}`;
      const urlParamsAreNew = appliedUrlParamsRef.current !== urlParamsKey;
      appliedUrlParamsRef.current = urlParamsKey;

      const urlSortBy = urlParamsAreNew
        ? (searchParams.sortBy as SortByOption | undefined)
        : undefined;
      const urlSortOrder = urlParamsAreNew
        ? (searchParams.sortOrder as SortOrderOption | undefined)
        : undefined;
      const urlFilterBy = urlParamsAreNew
        ? (searchParams.filterBy as FilterByOption | undefined)
        : undefined;

      // Reuse the arrays used before focus. Jotai skips unchanged writes
      // on tab focus, while still restoring ownership after a nested library.
      if (combined && !urlSortBy && !urlSortOrder && !urlFilterBy) {
        _setSortOrder(savedFilters.sortOrder);
        _setSortBy(savedFilters.sortBy);
        _setFilterBy(savedFilters.filterBy);
        setSelectedGenres(savedFilters.genres);
        setSelectedOfficialRatings(savedFilters.officialRatings);
        setSelectedYears(savedFilters.years);
        setSelectedTags(savedFilters.tags);
        setSelectedAudioLanguages(savedFilters.audioLanguages);
        setSelectedSubtitleLanguages(savedFilters.subtitleLanguages);
        setFilterOwner(libraryId);
        return;
      }

      // Apply sortOrder: URL param > saved preference > default
      if (
        urlSortOrder &&
        Object.values(SortOrderOption).includes(urlSortOrder)
      ) {
        _setSortOrder([urlSortOrder]);
      } else {
        const sop = getSortOrderPreference(libraryId, sortOrderPreference);
        _setSortOrder([sop || SortOrderOption.Ascending]);
      }

      // Apply sortBy: URL param > saved preference > default
      const requestedSort =
        urlSortBy && Object.values(SortByOption).includes(urlSortBy)
          ? urlSortBy
          : getSortByPreference(libraryId, sortByPreference);
      _setSortBy([
        requestedSort &&
        (!combined || videoSortOptions.some(({ key }) => key === requestedSort))
          ? requestedSort
          : SortByOption.SortName,
      ]);

      // Apply filterBy: URL param > saved preference > default
      if (urlFilterBy && Object.values(FilterByOption).includes(urlFilterBy)) {
        _setFilterBy([urlFilterBy]);
      } else {
        const fp = getFilterByPreference(libraryId, filterByPreference);
        _setFilterBy(
          fp && (Platform.isTV || fp !== FilterByOption.IsFavorite) ? [fp] : [],
        );
      }

      // Genres / ratings / years / tags / languages have no URL params, only the
      // per-library memory.
      setSelectedGenres(getMultiFilterPreference(libraryId, genrePreference));
      setSelectedOfficialRatings(
        Platform.isTV
          ? getMultiFilterPreference(libraryId, officialRatingPreference)
          : [],
      );
      setSelectedYears(
        Platform.isTV
          ? getMultiFilterPreference(libraryId, yearPreference)
          : [],
      );
      setSelectedTags(
        Platform.isTV ? getMultiFilterPreference(libraryId, tagPreference) : [],
      );
      setSelectedAudioLanguages(
        Platform.isTV
          ? getMultiFilterPreference(libraryId, audioLanguagePreference)
          : [],
      );
      setSelectedSubtitleLanguages(
        Platform.isTV
          ? getMultiFilterPreference(libraryId, subtitleLanguagePreference)
          : [],
      );

      // Last, and in the same batch: from here on the atoms are this library's.
      setFilterOwner(libraryId);
    }, [
      libraryId,
      combined,
      savedFilters,
      sortOrderPreference,
      sortByPreference,
      _setSortOrder,
      _setSortBy,
      filterByPreference,
      _setFilterBy,
      genrePreference,
      officialRatingPreference,
      yearPreference,
      tagPreference,
      audioLanguagePreference,
      subtitleLanguagePreference,
      setSelectedGenres,
      setSelectedOfficialRatings,
      setSelectedYears,
      setSelectedTags,
      setSelectedAudioLanguages,
      setSelectedSubtitleLanguages,
      setFilterOwner,
      searchParams.sortBy,
      searchParams.sortOrder,
      searchParams.filterBy,
    ]),
  );

  const setSortBy = useCallback(
    (sortBy: SortByOption[]) => {
      const sop = getSortByPreference(libraryId, sortByPreference);
      if (sortBy[0] !== sop) {
        setSortByPreference({ ...sortByPreference, [libraryId]: sortBy[0] });
      }
      _setSortBy(sortBy);
    },
    [libraryId, sortByPreference, setSortByPreference, _setSortBy],
  );

  const setSortOrder = useCallback(
    (sortOrder: SortOrderOption[]) => {
      const sop = getSortOrderPreference(libraryId, sortOrderPreference);
      if (sortOrder[0] !== sop) {
        setOrderByPreference({
          ...sortOrderPreference,
          [libraryId]: sortOrder[0],
        });
      }
      _setSortOrder(sortOrder);
    },
    [libraryId, sortOrderPreference, setOrderByPreference, _setSortOrder],
  );

  const setFilter = useCallback(
    (filterBy: FilterByOption[]) => {
      if (searching) {
        setSearch((current) => current && { ...current, filterBy });
        return;
      }
      const fp = getFilterByPreference(libraryId, filterByPreference);
      if (filterBy[0] !== fp) {
        setFilterByPreference({
          ...filterByPreference,
          [libraryId]: filterBy[0],
        });
      }
      _setFilterBy(filterBy);
    },
    [searching, libraryId, filterByPreference, setFilterByPreference, _setFilterBy],
  );

  // Genres / years / tags: save the per-library memory then update the active
  // atom (mirrors setSortBy, and avoids a save-effect that would write the
  // outgoing library's selection onto the incoming one).
  const setGenres = useCallback(
    (genres: string[]) => {
      if (searching) {
        setSearch((current) => current && { ...current, genres });
        return;
      }
      setGenrePreference({ ...genrePreference, [libraryId]: genres });
      setSelectedGenres(genres);
    },
    [searching, libraryId, genrePreference, setGenrePreference, setSelectedGenres],
  );

  const setYears = useCallback(
    (years: string[]) => {
      setYearPreference({ ...yearPreference, [libraryId]: years });
      setSelectedYears(years);
    },
    [libraryId, yearPreference, setYearPreference, setSelectedYears],
  );

  const setTags = useCallback(
    (tags: string[]) => {
      setTagPreference({ ...tagPreference, [libraryId]: tags });
      setSelectedTags(tags);
    },
    [libraryId, tagPreference, setTagPreference, setSelectedTags],
  );

  // A functional update, unlike the setters above: the language sheet stays
  // open across picks and keeps calling the setter of the render that opened
  // it, so nothing here may be read from that render.
  const setAudioLanguages = useCallback(
    (languages: string[]) => {
      setAudioLanguagePreference((saved) => ({
        ...saved,
        [libraryId]: languages,
      }));
      setSelectedAudioLanguages(languages);
    },
    [libraryId, setAudioLanguagePreference, setSelectedAudioLanguages],
  );

  const setSubtitleLanguages = useCallback(
    (languages: string[]) => {
      setSubtitleLanguagePreference((saved) => ({
        ...saved,
        [libraryId]: languages,
      }));
      setSelectedSubtitleLanguages(languages);
    },
    [libraryId, setSubtitleLanguagePreference, setSelectedSubtitleLanguages],
  );

  // Functional, like the language setters: the phone chip's sheet stays open
  // across picks and keeps calling the setter of the render that opened it.
  const setOfficialRatings = useCallback(
    (ratings: string[]) => {
      setOfficialRatingPreference((saved) => ({
        ...saved,
        [libraryId]: ratings,
      }));
      setSelectedOfficialRatings(ratings);
    },
    [libraryId, setOfficialRatingPreference, setSelectedOfficialRatings],
  );

  const nrOfCols = posterGridColumns(windowWidth);

  const { data: folder, isLoading: isLibraryLoading } = useQuery({
    queryKey: ["library", libraryId],
    queryFn: async () => {
      if (!api) return null;
      const response = await getLibraryApi(api).getItem({
        itemId: libraryId,
        userId: user?.Id,
      });
      return response.data;
    },
    enabled: !combined && !!api && !!user?.Id && !!libraryId,
    staleTime: 60 * 1000,
  });

  const library = useMemo<BaseItemDto | null | undefined>(
    () =>
      combined
        ? {
            Name: t("tabs.library"),
            CollectionType:
              view === "movies"
                ? "movies"
                : view === "series"
                  ? "tvshows"
                  : undefined,
          }
        : folder,
    [combined, view, t, folder],
  );

  // Collections and playlists that hold items of this library (Jellyfin 12).
  // The policy is covered by utils/library/libraryTabs.test.ts, the counts by
  // hooks/useLibraryTabs.test.tsx.
  const tabState = useLibraryTabs(folder);
  const { tabs, activeTab, setActiveTab } = tabState;
  const hasTabs = tabs.length > 1;
  const hasFilterBar = libraryTabUsesFilterBar(activeTab);

  // Offered on Jellyfin 12+ and on movie, show or mixed libraries only. That
  // gates the buttons and the Filters2 call, not what is sent below: a
  // selection can only have been made through those buttons, an older server
  // ignores the parameters, and waiting for the version would send a first,
  // unfiltered request on a cold cache.
  const languageFilters = useLanguageFilters(
    Platform.isTV ? folder : undefined,
  );
  // Shared with the language filters above: one request for both.
  const serverVersion = useServerVersion();

  // Only a TV library has episodes still to air. `/Shows/Upcoming` answers for
  // any parent, with nothing.
  const showUpcoming = !combined && library?.CollectionType === "tvshows";
  const openUpcoming = useCallback(() => {
    router.push({
      pathname: "/(auth)/(tabs)/(libraries)/upcoming",
      params: { parentId: libraryId },
    } as any);
  }, [router, libraryId]);

  const sortOptions = combined
    ? videoSortOptions
    : sortOptionsFor(library?.CollectionType);

  const navigation = useNavigation();
  useLayoutEffect(() => {
    if (!combined) return;
    navigation.setOptions({
      headerTransparent: !searching && Platform.OS === "ios",
      header: searching
        ? () => <SearchHeader onQuery={setQuery} onClose={closeSearch} />
        : undefined,
    });
  }, [combined, navigation, searching, closeSearch]);
  useEffect(() => {
    navigation.setOptions({
      title: library?.Name || "",
    });
  }, [library]);

  const { data: genreNames, isPending: loadingGenres } = useQuery({
    ...videoGenresQuery(api, user?.Id, view, hidden),
    enabled: combined && !!api && !!user?.Id,
  });
  const groups = useMemo(() => videoGenreGroups(genreNames), [genreNames]);
  const queryGenres = useMemo(() => {
    const values = ownFilters?.genres ?? [];
    return combined
      ? selectedVideoGenres(values, groups).flatMap(
          (key) => groups.get(key) ?? [],
        )
      : values;
  }, [combined, ownFilters?.genres, groups]);

  // The filter atoms are global, and the collection or playlist opened from a
  // tab rewrites them while this screen stays mounted underneath. So the query
  // runs on the selection this library holds for itself, and a tab that
  // ignores the filter bar leaves even that out: it would refetch what it
  // already has and lose its scroll position.
  const filterKey =
    hasFilterBar && ownFilters
      ? [
          [view, String(favoritesOnly)],
          queryGenres,
          ownFilters.officialRatings,
          ownFilters.years,
          ownFilters.tags,
          ownFilters.audioLanguages,
          ownFilters.subtitleLanguages,
          ownFilters.sortBy,
          ownFilters.sortOrder,
          ownFilters.filterBy,
        ]
      : [];

  // Identifies the result set on screen. A change of tab, filters or sort,
  // reset included, has to show its results from the top instead of staying
  // deep in the previous set, so the list is keyed by it and starts over.
  //
  // Scrolling the existing list to the top does not work on iOS: the header is
  // transparent and the system insets the list under it, React Native clamps
  // a scroll to offset 0, which is behind the header, and a list that has just
  // mounted has no inset yet to aim at.
  const filterSignature = [
    activeTab,
    ...filterKey.map((values) => values.join(",")),
  ].join("|");

  // The alphabet picker. A letter is a place in the list the tab and the
  // filters describe, so it is remembered with their signature and only
  // applies while they match it: another tab, or a list under other filters,
  // opens at its top. It belongs to the items tab, next to the sort it
  // depends on. The logic is covered by utils/jellyfin/alphabetJump.test.ts.
  const canJumpToLetter =
    !searching &&
    hasFilterBar &&
    sortBy[0] === SortByOption.SortName &&
    supportsNameBounds(serverVersion);
  // `serial` tells one jump from the next, the same letter again included:
  // that is the way back to the first of its titles, so every jump starts the
  // list over the way a filter change does, through its key.
  const [jump, setJump] = useState<{
    letter: string;
    scope: string;
    serial: number;
  } | null>(null);
  const jumpLetter =
    !searching && jump?.scope === filterSignature ? jump.letter : null;
  const jumpTo = useCallback(
    (letter: string) =>
      setJump((previous) => ({
        letter,
        scope: filterSignature,
        serial: (previous?.serial ?? 0) + 1,
      })),
    [filterSignature],
  );
  const jumpParams = useMemo(
    () =>
      alphabetJumpParams(
        jumpLetter,
        ownFilters?.sortOrder[0] === SortOrderOption.Descending,
      ),
    [jumpLetter, ownFilters?.sortOrder],
  );

  // What the filter bar selects. The grid and the Play All / Shuffle queue
  // are both built from it, so they cannot drift apart. Null until the
  // library has a selection of its own: nothing is asked for before that.
  const libraryFilter = useMemo(
    (): LibraryItemsFilter | null =>
      ownFilters && {
        userId: user?.Id,
        libraryId,
        hiddenVideoIds: hiddenIds,
        videoView: combined ? view : undefined,
        searchTerm: query || undefined,
        favoritesOnly,
        collectionType: library?.CollectionType,
        sortBy: ownFilters.sortBy[0],
        sortOrder: ownFilters.sortOrder[0],
        filterBy: ownFilters.filterBy as ItemFilter[],
        genres: queryGenres,
        officialRatings: ownFilters.officialRatings,
        years: ownFilters.years,
        tags: ownFilters.tags,
        audioLanguages: ownFilters.audioLanguages,
        subtitleLanguages: ownFilters.subtitleLanguages,
        serverVersion,
      },
    [
      combined,
      hiddenIds,
      query,
      view,
      favoritesOnly,
      user?.Id,
      libraryId,
      library?.CollectionType,
      ownFilters,
      queryGenres,
      serverVersion,
    ],
  );

  const fetchItems = useCallback(
    async ({
      pageParam,
      signal,
    }: {
      pageParam: number;
      signal?: AbortSignal;
    }): Promise<BaseItemDtoQueryResult | null> => {
      if (!api || !library || !libraryFilter) return null;

      if (combined)
        return videoPage(api, libraryFilter, pageParam, jumpParams, signal);

      // The filter bar's part comes from the filter Play All queues from, so
      // the two cannot drift apart. A collections or playlists tab swaps it,
      // and the item type, for its own.
      const itemsQuery = buildLibraryItemsQuery(libraryFilter);
      const response = await getLibraryApi(api).getItems(
        {
          userId: itemsQuery.userId,
          parentId: itemsQuery.parentId,
          recursive: itemsQuery.recursive,
          ...getLibraryTabFilters(activeTab, itemsQuery),
          ...getLibraryTabQuery(activeTab, library, Platform.isTV),
          ...jumpParams,
          ...pageOptions,
          startIndex: pageParam,
        },
        // The language filters are part of the filter bar: off the items tab
        // they apply as little as its genres do.
        hasFilterBar ? libraryLanguageOptions(libraryFilter) : undefined,
      );

      return response.data || null;
    },
    [
      combined,
      api,
      library,
      libraryFilter,
      activeTab,
      hasFilterBar,
      jumpParams,
    ],
  );

  const itemsKey = (target: VideoView) =>
    combined && ownFilters
      ? videoKey(
          api?.basePath,
          user?.Id,
          target,
          favoritesOnly,
          ownFilters,
          queryGenres,
          jumpParams,
          serverVersion,
        )
      : [
          "library-items",
          libraryId,
          activeTab,
          ...filterKey,
          jumpParams,
          serverVersion,
        ];
  const itemsQueryKey = searching
    ? [...itemsKey(view), "search", query]
    : itemsKey(view);
  const waitingForGenres =
    combined && !!ownFilters?.genres.length && loadingGenres;
  // A partial All page can preview a narrower view, but its offsets and
  // totals must never drive pagination for the server-filtered list.
  const previewType = view === "movies" ? "Movie" : "Series";
  const canPreview =
    !searching &&
    combined &&
    view !== "all" &&
    !jumpLetter &&
    !waitingForGenres &&
    ownFilters?.sortBy[0] !== SortByOption.DatePlayed;
  const allKey = itemsKey("all");
  type VideoPages = InfiniteData<BaseItemDtoQueryResult | null, number>;
  const pagination = useInfiniteQuery({
    queryKey: itemsQueryKey,
    queryFn: async (context): Promise<BaseItemDtoQueryResult | null> => {
      const { pageParam } = context;
      // A small library may fit in a single All page. Only a fresh, complete
      // response can supply the exact count without another trip to Jellyfin.
      if (canPreview && pageParam === 0) {
        const cached = queryClient.getQueryState<VideoPages>(allKey);
        const first = cached?.data?.pages[0];
        if (
          cached &&
          !cached.isInvalidated &&
          Date.now() - cached.dataUpdatedAt < VIEW_STALE_TIME &&
          first?.Items &&
          first.Items.length === first.TotalRecordCount
        ) {
          const items = first.Items.filter((item) => item.Type === previewType);
          return { ...first, Items: items, TotalRecordCount: items.length };
        }
      }
      return fetchItems({
        pageParam,
        signal: searching ? context.signal : undefined,
      });
    },
    // A jump moves within the list already on screen, so that list stays up
    // until the new page lands. Falling back to the loader would unmount the
    // page, and on TV take the focus off the letter that was just pressed.
    placeholderData: jumpLetter
      ? keepPreviousData
      : canPreview
        ? () => queryClient.getQueryData<VideoPages>(allKey)
        : undefined,
    staleTime: combined ? VIEW_STALE_TIME : 0,
    getNextPageParam: (_lastPage, pages) => nextStartIndex(pages),
    initialPageParam: 0,
    enabled:
      (!searching || !!query) &&
      !!api && !!user?.Id && !!library && !!libraryFilter && !waitingForGenres,
  });
  const { data, fetchNextPage, hasNextPage, isLoading } = pagination;

  // A list of this library on its way for the first time. With a letter
  // chosen and a list still on screen that is a jump landing, and the list
  // being left is dimmed until then. A tab loading for the first time is not:
  // it has no list to dim, only its loader. The tab counts share the key
  // prefix and are no list at all.
  const isFirstFetch =
    useIsFetching({
      queryKey: ["library-items", libraryId],
      predicate: (query) =>
        jumpLetter !== null &&
        query.state.data === undefined &&
        !isLibraryTabCountQueryKey(query.queryKey),
    }) > 0;
  const isJumpLanding = jumpLetter !== null && isFirstFetch;

  const previewing = pagination.isPlaceholderData && !jumpLetter;
  const flatData = useMemo(() => {
    if (resolvingHidden || waitingForGenres) return [];
    const items = data?.pages.flatMap((page) => page?.Items ?? []) ?? [];
    return visibleVideos(
      previewing ? items.filter((item) => item.Type === previewType) : items,
      hiddenIds,
    );
  }, [
    data,
    resolvingHidden,
    hiddenIds,
    previewing,
    previewType,
    waitingForGenres,
  ]);
  const gridExtra = useMemo(
    () => [orientation, nrOfCols],
    [orientation, nrOfCols],
  );
  // The view switch is in the scrolling header, so it is already at the top
  // when tapped. Keep FlashList mounted and reuse its cells across views.
  const gridKey = combined
    ? [searching, query, favoritesOnly, ...filterKey.slice(1)].join("|")
    : filterSignature;
  // An entirely hidden page may not move the scroll edge. If FlashList
  // also signals the edge in this render, both callers join the same fetch.
  const lastPage = data?.pages.at(-1)?.Items;
  const skipHiddenPage =
    !pagination.isPlaceholderData &&
    !!hiddenIds?.size &&
    !!lastPage?.length &&
    !visibleVideos(lastPage, hiddenIds).length;
  useEffect(() => {
    if (
      skipHiddenPage &&
      hasNextPage &&
      !pagination.isFetching &&
      !pagination.isFetchNextPageError
    )
      void fetchNextPage({ cancelRefetch: false });
  }, [
    skipHiddenPage,
    hasNextPage,
    pagination.isFetching,
    pagination.isFetchNextPageError,
    fetchNextPage,
  ]);

  // A playlist normally opens the music playlist screen, which plays its
  // entries through the music player. The ones listed under a library hold that
  // library's videos, so they open as a grid, the way TV opens every playlist.
  const openPlaylistAsGrid = useCallback(
    (item: BaseItemDto) => {
      router.push({
        pathname: "/(auth)/(tabs)/(libraries)/[libraryId]",
        params: { libraryId: item.Id! },
      });
    },
    [router],
  );

  const grid = useCardGrid({
    items: Platform.isTV ? [] : flatData,
    columns: nrOfCols,
    enableActionSheet: true,
    onPressItem: activeTab === "playlists" ? openPlaylistAsGrid : undefined,
  });

  const options = useFilterOptions();
  const generalFilters = useMemo(
    () =>
      Platform.isTV
        ? options
        : options.filter((option) => option.key !== FilterByOption.IsFavorite),
    [options],
  );
  // TV keeps the language filters in its toolbar.
  const languageFilterEntries = useMemo(
    () =>
      languageFilters.enabled
        ? [
            {
              key: "audioLanguageFilter",
              title: t("library.filters.audio_languages"),
              options: withSelectedLanguages(
                languageFilters.audio,
                selectedAudioLanguages,
              ),
              selected: selectedAudioLanguages,
              set: setAudioLanguages,
            },
            {
              key: "subtitleLanguageFilter",
              title: t("library.filters.subtitle_languages"),
              options: withSelectedLanguages(
                languageFilters.subtitle,
                selectedSubtitleLanguages,
              ),
              selected: selectedSubtitleLanguages,
              set: setSubtitleLanguages,
            },
          ]
        : [],
    [
      languageFilters.enabled,
      languageFilters.audio,
      languageFilters.subtitle,
      selectedAudioLanguages,
      setAudioLanguages,
      selectedSubtitleLanguages,
      setSubtitleLanguages,
      t,
    ],
  );
  const genreKeys = useMemo(
    () =>
      combined ? selectedVideoGenres(selectedGenres, groups) : selectedGenres,
    [combined, selectedGenres, groups],
  );
  const genreLabel = useCallback(
    (item: string) =>
      combined ? t(`library.filters.video_genres.${item}`) : item,
    [combined, t],
  );
  const filterLabel =
    generalFilters.find(({ key }) => key === filterBy[0])?.value ?? filterBy[0];
  const hasActiveFilters =
    genreKeys.length > 0 || !!filterLabel || favoritesOnly;
  const FilterBar = useCallback(
    () => (
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          display: "flex",
          paddingHorizontal: 15,
          paddingTop: LIST_HEADER_GAP,
          paddingBottom: hasActiveFilters
            ? LIST_HEADER_GAP / 2
            : LIST_HEADER_GAP,
          flexDirection: "row",
        }}
        data={[
          {
            key: "genre",
            component: (
              <FilterButton
                className='mr-1'
                id={libraryId}
                queryKey='genreFilter'
                {...(combined
                  ? {
                      options: genreNames ? [...groups.keys()] : [],
                      multiple: true,
                    }
                  : {
                      queryFn: async () => {
                        if (!api || !user?.Id) return null;
                        const response = await getFilterApi(
                          api,
                        ).getQueryFiltersLegacy({
                          userId: user.Id,
                          parentId: libraryId,
                        });
                        return response.data.Genres || [];
                      },
                    })}
                set={setGenres}
                values={genreKeys}
                clearable
                title={t("library.filters.genres")}
                renderItemLabel={genreLabel}
              />
            ),
          },
          {
            key: "sortBy",
            component: (
              <FilterButton
                className='mr-1'
                id={libraryId}
                // The options depend on the library's type, which can arrive
                // after the button has cached the list for this id.
                queryKey={`sortBy:${library?.CollectionType ?? ""}`}
                queryFn={async () => sortOptions.map((s) => s.key)}
                compact={combined}
                set={setSortBy}
                values={sortBy}
                title={t("library.filters.sort_by")}
                renderItemLabel={(item) =>
                  sortOptions.find((i) => i.key === item)?.value || ""
                }
              />
            ),
          },
          {
            key: "sortOrder",
            component: (
              <FilterButton
                className='mr-1'
                id={libraryId}
                queryKey='sortOrder'
                queryFn={async () => sortOrderOptions.map((s) => s.key)}
                set={setSortOrder}
                values={sortOrder}
                title={t("library.filters.sort_order")}
                renderItemLabel={(item) =>
                  sortOrderOptions.find((i) => i.key === item)?.value || ""
                }
              />
            ),
          },
          {
            key: "filterOptions",
            component: (
              <FilterButton
                className='mr-1'
                id={libraryId}
                queryKey='filters'
                options={generalFilters.map((s) => s.key)}
                clearable
                set={setFilter}
                values={filterBy}
                title={t("library.filters.filter_by")}
                renderItemLabel={(item) =>
                  generalFilters.find((i) => i.key === item)?.value || ""
                }
              />
            ),
          },
        ].filter(
          ({ key }) => !searching || (key !== "sortBy" && key !== "sortOrder"),
        )}
        renderItem={({ item }) => item.component}
        keyExtractor={(item) => item.key}
      />
    ),
    [
      libraryId,
      api,
      user?.Id,
      genreKeys,
      searching,
      hasActiveFilters,
      genreLabel,
      setGenres,
      combined,
      genreNames,
      groups,
      t,
      sortBy,
      setSortBy,
      sortOrder,
      setSortOrder,
      filterBy,
      setFilter,
      generalFilters,
      sortOptions,
      library?.CollectionType,
    ],
  );

  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  // The tabs and the filter bar, which the letter rail has to start below.
  const [listHeaderHeight, setListHeaderHeight] = useState(0);

  // Inactive screens can stay detached until first focus. If the grid has no
  // layout yet, FlashList cannot mount image cells. Warm only the first
  // rows from the already filtered cards, stopping as soon as layout runs.
  useEffect(() => {
    if (!combined || listHeaderHeight || !grid.data.length || !api) return;
    let detached = true;
    const cards = grid.data.slice(0, nrOfCols * 3);
    const warmRows = async () => {
      for (let i = 0; detached && i < cards.length; i += nrOfCols) {
        await Promise.allSettled(
          cards.slice(i, i + nrOfCols).map(({ imageUrl }) =>
            imageUrl ? prefetchServerImage(imageUrl, api.basePath) : false,
          ),
        );
      }
    };
    void warmRows();
    return () => {
      detached = false;
    };
  }, [combined, listHeaderHeight, grid.data, api, nrOfCols]);

  // Play All and Shuffle. Covered by hooks/useLibraryPlayQueue.test.tsx.
  const { playAll, shuffle, isStarting } = useLibraryPlayQueue(libraryFilter);
  // The queue is the items tab's list: a collections or playlists tab lists
  // containers, which no player opens one after another.
  const canQueue =
    hasFilterBar &&
    !!library &&
    (combined || isQueueableLibrary(library.CollectionType));
  const isEmpty = flatData.length === 0;
  // The header has one right-hand slot, so everything that goes there is set
  // in one place. A show library gets Upcoming and is never queueable, so the
  // two do not compete. TV has no header: its buttons sit by the filter bar.
  useEffect(() => {
    if (Platform.isTV || searching) return;
    navigation.setOptions({
      headerRight: showUpcoming
        ? () => (
            <HeaderButton variant='text' onPress={openUpcoming}>
              <Text>{t("upcoming.title")}</Text>
            </HeaderButton>
          )
        : canQueue
          ? () => (
              <LibraryPlayButtons
                onSearch={
                  combined
                    ? () =>
                        setSearch({
                          view,
                          favorites: favoritesOnly,
                          genres: selectedGenres,
                          filterBy,
                        })
                    : undefined
                }
                favoritesOnly={favoritesOnly}
                onToggleFavorites={() => setBrowseFavorites((value) => !value)}
                onShuffle={shuffle}
                disabled={isEmpty || isStarting}
              />
            )
          : undefined,
    });
  }, [
    navigation,
    searching,
    combined,
    view,
    selectedGenres,
    filterBy,
    showUpcoming,
    openUpcoming,
    t,
    canQueue,
    favoritesOnly,
    shuffle,
    isEmpty,
    isStarting,
  ]);

  const posterOpacity = isJumpLanding ? OUTGOING_LIST_OPACITY : 1;
  if (Platform.isTV) {
    return (
      <TVLibraryContent
        libraryId={libraryId}
        library={library}
        fromSeeAll={fromSeeAll}
        ready={!isLibraryLoading && !!ownFilters}
        tabState={tabState}
        flatData={flatData}
        pagination={pagination}
        resultKey={JSON.stringify([...itemsQueryKey, jump?.serial ?? 0])}
        filters={{
          genres: [selectedGenres, setGenres],
          years: [selectedYears, setYears],
          tags: [selectedTags, setTags],
          officialRatings: [selectedOfficialRatings, setOfficialRatings],
          languages: languageFilterEntries,
          sortBy: [sortBy, setSortBy],
          sortOrder: [sortOrder, setSortOrder],
          filterBy: [filterBy, setFilter],
          options: generalFilters,
        }}
        queue={canQueue ? { playAll, shuffle } : undefined}
        openUpcoming={showUpcoming ? openUpcoming : undefined}
        jumpLetter={jumpLetter}
        jumpTo={canJumpToLetter ? jumpTo : undefined}
        posterOpacity={posterOpacity}
      />
    );
  }

  // Keep tabs mounted while their new list loads. Without its own filters
  // the query has not started, which is not an empty library.
  const skeleton = combined && !grid.data.length && (
    <Animated.View
      entering={FadeIn.duration(150)}
      className='flex-row flex-wrap px-4 gap-2'
    >
      {Array.from({ length: nrOfCols * 3 }, (_, index) => (
        <View
          key={index}
          className='rounded-xl bg-neutral-900'
          style={{
            width:
              (windowWidth -
                insets.left -
                insets.right -
                32 -
                (nrOfCols - 1) * 8) /
              nrOfCols,
            aspectRatio: 2 / 3,
          }}
        />
      ))}
    </Animated.View>
  );
  if (isLibraryLoading || !ownFilters || (isLoading && !hasTabs && !combined))
    return (
      <View className='w-full h-full flex items-center justify-center'>
        <Loader />
      </View>
    );

  return (
    <>
      <FlashList
        ref={list}
        onScroll={
          combined && !searching
            ? (event) => {
                browseOffset.current = event.nativeEvent.contentOffset.y;
              }
            : undefined
        }
        onLoad={() => {
          if (!searching && restoreOffset.current > 0) {
            list.current?.scrollToOffset({
              offset: restoreOffset.current,
              animated: false,
            });
            restoreOffset.current = 0;
          }
        }}
        keyboardDismissMode='on-drag'
        keyboardShouldPersistTaps='handled'
        key={`${orientation}|${gridKey}|${jump?.serial ?? 0}`}
        style={{ opacity: posterOpacity }}
        ListEmptyComponent={
          <View className='flex flex-col items-center justify-center h-full'>
            {searching && !query ? null : exclusions.isError ? (
              <Text onPress={() => exclusions.refetch()}>
                {t("home.retry")}
              </Text>
            ) : isLoading ||
              previewing ||
              waitingForGenres ||
              resolvingHidden ||
              (skipHiddenPage && hasNextPage) ? (
              skeleton || <Loader />
            ) : (
              <Text className='font-bold text-xl text-neutral-500'>
                {t("library.no_results")}
              </Text>
            )}
          </View>
        }
        contentInsetAdjustmentBehavior='automatic'
        data={grid.data}
        renderItem={grid.renderItem}
        extraData={gridExtra}
        keyExtractor={grid.keyExtractor}
        numColumns={nrOfCols}
        onEndReached={() => {
          if (
            hasNextPage &&
            !pagination.isFetching &&
            !pagination.isPlaceholderData
          ) {
            void fetchNextPage({ cancelRefetch: false });
          }
        }}
        onEndReachedThreshold={1}
        ListHeaderComponent={
          <View
            onLayout={(event) =>
              setListHeaderHeight(event.nativeEvent.layout.height)
            }
          >
            {combined && (
              <LibraryTabs
                tabs={VIDEO_VIEWS}
                activeTab={view}
                onSelect={(next) => {
                  if (search) setSearch({ ...search, view: next });
                  else setBrowseView(next);
                }}
              />
            )}
            {hasTabs && (
              <LibraryTabs
                tabs={tabs}
                activeTab={activeTab}
                onSelect={setActiveTab}
              />
            )}
            {hasFilterBar ? (
              <>
                <FilterBar />
                <ActiveLibraryFilters
                  genres={genreKeys}
                  genreLabel={genreLabel}
                  setGenres={setGenres}
                  filterLabel={filterLabel}
                  clearFilter={() => setFilter([])}
                  favorites={favoritesOnly}
                  clearFavorites={() => {
                    if (search) setSearch({ ...search, favorites: false });
                    else setBrowseFavorites(false);
                  }}
                />
              </>
            ) : (
              <View style={{ height: LIST_HEADER_GAP }} />
            )}
          </View>
        }
        contentContainerStyle={{
          paddingBottom: 24,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        ItemSeparatorComponent={() => <View style={{ height: grid.rowGap }} />}
      />
      {canJumpToLetter && (
        <AlphabetRail
          active={jumpLetter}
          onSelect={jumpTo}
          style={{
            top: Platform.OS === "ios" ? headerHeight : 0,
            bottom: 0,
            right: insets.right,
          }}
          clearTop={listHeaderHeight}
        />
      )}
      {grid.actionSheet}
    </>
  );
};

/** What the route shows for a link that does not name a library. */
const LibraryNotFound = () => {
  const { t } = useTranslation();
  return (
    <View className='w-full h-full flex items-center justify-center px-8'>
      {Platform.isTV ? (
        <TVLibraryNotFound />
      ) : (
        <Text className='font-bold text-xl text-neutral-500 text-center'>
          {t("not_found.title")}
        </Text>
      )}
    </View>
  );
};

/**
 * The route answers any one-word link, so its id is checked before anything is
 * asked of the server: the music notification's link on Android reached it as
 * the library "notification.click" (Sentry REACT-NATIVE-EM and EN). Covered by
 * components/library/libraryPage.test.tsx.
 */
const Page = () => {
  const { libraryId } = useLocalSearchParams<{
    libraryId?: string | string[];
  }>();
  const isLibraryId = isJellyfinId(libraryId);
  // The link is the user's or another app's, so the log gets its shape only.
  const refusedShape = isLibraryId ? null : describeValueShape(libraryId);

  useEffect(() => {
    if (!refusedShape) return;
    writeToLog(
      "WARN",
      `Did not open a library: its libraryId (${refusedShape}) is not a Jellyfin id`,
    );
  }, [refusedShape]);

  if (!isLibraryId) return <LibraryNotFound />;
  return <LibraryPage />;
};

export default React.memo(Page);
