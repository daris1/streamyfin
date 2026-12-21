import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { PLAY_QUEUE_MAX_ITEMS } from "@/constants/Playback";
import { makeApi } from "@/test-utils/jellyfinApi";
import {
  buildLibraryItemsQuery,
  buildLibraryQueueQuery,
  fetchVideoGenres,
  getLibraryItemTypes,
  hiddenVideoIds,
  isQueueableLibrary,
  type LibraryItemsFilter,
  serverSortBy,
  visibleVideos,
} from "./libraryItemsQuery";

const horrorMovies: LibraryItemsFilter = {
  userId: "user-1",
  libraryId: "library-1",
  collectionType: "movies",
  sortBy: "CommunityRating",
  sortOrder: "Descending",
  filterBy: ["IsUnplayed"],
  genres: ["Horror"],
  officialRatings: ["R", "NC-17"],
  years: ["1999"],
  tags: ["4K"],
};

describe("library items query", () => {
  test("search keeps the view and filters and leaves ranking to Jellyfin", () => {
    const filter = { ...horrorMovies, searchTerm: "Alien", favoritesOnly: true };
    const request = buildLibraryItemsQuery({ ...filter, videoView: "movies" });
    expect(request).toMatchObject({
      searchTerm: "Alien",
      includeItemTypes: ["Movie"],
      filters: ["IsUnplayed", "IsFavorite"],
      genres: ["Horror"],
    });
    expect(request.sortBy).toBeUndefined();
    expect(request.sortOrder).toBeUndefined();
    expect(request.parentId).toBeUndefined();
    expect(
      buildLibraryItemsQuery({ ...filter, videoView: "all" }).includeItemTypes,
    ).toEqual(expect.arrayContaining(["Series", "Episode", "BoxSet", "Audio"]));
    expect(
      visibleVideos([{ Id: "episode", SeriesId: "hidden" }], new Set(["hidden"])),
    ).toEqual([]);
  });

  // The grid and the rating choices ask for the same kind of item.
  test.each([
    ["movies", ["Movie"]],
    ["tvshows", ["Series"]],
    ["boxsets", ["BoxSet"]],
    [undefined, undefined],
  ] as const)("a %s library lists %s", (collectionType, expected) => {
    expect(getLibraryItemTypes(collectionType)).toEqual(expected);
    expect(
      buildLibraryItemsQuery({ ...horrorMovies, collectionType })
        .includeItemTypes,
    ).toEqual(expected);
  });

  test("lists only the kind of item the library is for, with the filters applied", () => {
    expect(buildLibraryItemsQuery(horrorMovies)).toEqual({
      userId: "user-1",
      parentId: "library-1",
      sortBy: ["CommunityRating", "SortName", "ProductionYear"],
      sortOrder: ["Descending"],
      filters: ["IsUnplayed"],
      recursive: true,
      genres: ["Horror"],
      officialRatings: ["R", "NC-17"],
      tags: ["4K"],
      years: [1999],
      includeItemTypes: ["Movie"],
    });
  });

  test("Play All queues the list on screen, minus what cannot be played, up to the cap", () => {
    const queue = buildLibraryQueueQuery(horrorMovies, { shuffle: false });

    expect(queue).toMatchObject({
      ...buildLibraryItemsQuery(horrorMovies),
      filters: ["IsUnplayed", "IsNotFolder"],
      mediaTypes: ["Video"],
      collapseBoxSetItems: false,
      excludeLocationTypes: ["Virtual"],
      limit: PLAY_QUEUE_MAX_ITEMS,
    });
  });

  // Play All must not queue a title the ratings filter hides on screen.
  test("Play All keeps the official ratings of the list on screen", () => {
    const queue = buildLibraryQueueQuery(horrorMovies, { shuffle: false });

    expect(queue.officialRatings).toEqual(["R", "NC-17"]);
  });

  // The screen passes an empty list when nothing is picked: the request that
  // leaves the SDK must not carry the parameter at all.
  test("leaves the ratings out of the request when none are selected", async () => {
    const api = makeApi({ Items: [] });

    await getLibraryApi(api).getItems(
      buildLibraryItemsQuery({ ...horrorMovies, officialRatings: [] }),
    );

    const url = new URL(api.mock.history.get[0].url ?? "");
    expect(url.searchParams.has("officialRatings")).toBe(false);
    expect(url.searchParams.getAll("genres")).toEqual(["Horror"]);
  });

  test("Shuffle asks the server for a random order of the same filtered list", () => {
    const queue = buildLibraryQueueQuery(horrorMovies, { shuffle: true });

    expect(queue.sortBy).toEqual(["Random"]);
    expect(queue.sortOrder).toBeUndefined();
    expect(queue).toMatchObject({
      parentId: "library-1",
      filters: ["IsUnplayed", "IsNotFolder"],
      genres: ["Horror"],
      officialRatings: ["R", "NC-17"],
      years: [1999],
      tags: ["4K"],
      includeItemTypes: ["Movie"],
      limit: PLAY_QUEUE_MAX_ITEMS,
    });
  });

  // The filters of a series library select series, not episodes, so there is
  // no list of videos to hand to the player.
  test.each([
    ["movies", true],
    ["homevideos", true],
    ["musicvideos", true],
    [undefined, true],
    ["tvshows", false],
    ["boxsets", false],
    ["playlists", false],
    ["music", false],
  ] as const)("a %s library can be queued: %s", (collectionType, expected) => {
    expect(isQueueableLibrary(collectionType)).toBe(expected);
  });

  // Playback writes played state on the episodes, so a show's own DatePlayed
  // never changes; the series-level key reads the episodes' dates.
  test("sorts a Shows library by the series date played", () => {
    expect(
      buildLibraryItemsQuery({
        ...horrorMovies,
        collectionType: "tvshows",
        sortBy: "DatePlayed",
        serverVersion: "12.2.0",
      }).sortBy,
    ).toEqual(["SeriesDatePlayed", "SortName", "ProductionYear"]);
  });

  // The library page and the collections screen both send their sort through
  // serverSortBy: only Date Played in a Shows library or view changes, and
  // only on a server that sorts by the series key quickly (not 10.11).
  test.each([
    ["tvshows", "DatePlayed", "12.2.0", "SeriesDatePlayed"],
    ["tvshows", "DatePlayed", "10.10.7", "SeriesDatePlayed"],
    ["tvshows", "DatePlayed", "10.11.6", "DatePlayed"],
    ["tvshows", "DatePlayed", undefined, "DatePlayed"],
    ["tvshows", "DateLastContentAdded", "12.2.0", "DateLastContentAdded"],
    ["movies", "DatePlayed", "12.2.0", "DatePlayed"],
    ["boxsets", "DatePlayed", "12.2.0", "DatePlayed"],
    [undefined, "DatePlayed", "12.2.0", "DatePlayed"],
  ] as const)(
    "a %s view asks a %s sort of a %s server as %s",
    (collectionType, sortBy, serverVersion, expected) => {
      expect(serverSortBy(sortBy, collectionType, serverVersion)).toBe(
        expected,
      );
    },
  );
});

it.each([
  ["all", ["Movie", "Series"]],
  ["movies", ["Movie"]],
  ["series", ["Series"]],
] as const)(
  "combines %s with genres, favorites and watch state",
  async (videoView, types) => {
    const api = makeApi({
      Items: [{ Name: "Horror" }, {}, { Name: "Drama" }, { Name: "Horror" }],
    });
    expect(await fetchVideoGenres(api, videoView, "user-1")).toEqual([
      "Drama",
      "Horror",
    ]);
    const url = new URL(api.mock.history.get[0].url ?? "");
    expect(url.pathname).toBe("/Genres");
    expect(url.searchParams.get("userId")).toBe("user-1");
    expect(url.searchParams.getAll("includeItemTypes")).toEqual(types);
    expect(url.searchParams.has("parentId")).toBe(false);
    const filter = { ...horrorMovies, videoView, favoritesOnly: true };
    for (const query of [
      buildLibraryItemsQuery(filter),
      buildLibraryQueueQuery(filter, { shuffle: true }),
    ]) {
      expect(query.parentId).toBeUndefined();
      expect(query.includeItemTypes).toEqual(types);
      expect(query.filters).toEqual(
        expect.arrayContaining(["IsFavorite", "IsUnplayed"]),
      );
      expect(query.genres).toEqual(["Horror"]);
      if (videoView !== "movies")
        expect(query.filters).not.toContain("IsNotFolder");
    }
  },
);

test("hidden library filtering ignores stale IDs and preserves combined title order", async () => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews/i).reply(200, {
    Items: [
      { Id: "private", CollectionType: "movies" },
      { Id: "public", CollectionType: "movies" },
    ],
  });
  api.mock
    .onGet(/\/Items/)
    .reply(200, { Items: [{ Id: "hidden" }], TotalRecordCount: 1 });
  const ids = await hiddenVideoIds(api, "user", ["private", "deleted"]);
  expect(api.mock.history.get).toHaveLength(2);
  expect(
    new URL(api.mock.history.get[1].url!).searchParams.get("parentId"),
  ).toBe("private");
  expect(
    visibleVideos([{ Id: "b" }, { Id: "hidden" }, { Id: "a" }], new Set(ids)),
  ).toEqual([{ Id: "b" }, { Id: "a" }]);
});

test("only visible libraries supply video genres when views are hidden", async () => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews/i).reply(200, {
    Items: [
      { Id: "private", CollectionType: "movies" },
      { Id: "public", CollectionType: "tvshows" },
    ],
  });
  api.mock.onGet(/\/Genres/).reply(200, { Items: [{ Name: "Adventure" }] });
  expect(await fetchVideoGenres(api, "series", "user", ["private"])).toEqual([
    "Adventure",
  ]);
  expect(api.mock.history.get).toHaveLength(2);
  expect(
    new URL(api.mock.history.get[1].url!).searchParams.get("parentId"),
  ).toBe("public");
});
