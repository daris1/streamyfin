import {
  changeTaste,
  keyOf,
  type PickItem,
  sections,
  seerrParams,
  type Taste,
  visible,
} from "./model";

const item = (tmdbId: number, changes: Partial<PickItem> = {}): PickItem => ({
  tmdbId,
  mediaType: "movie",
  title: String(tmdbId),
  genres: ["History"],
  ...changes,
});
const excluded: Taste = {
  kind: "genre",
  entity_name: "Horror",
  sentiment: "avoid",
};
test("one sentiment per genre, toggle and reset leave other quiz data intact", () => {
  const person: Taste = {
    kind: "person",
    entity_name: "Horror",
    sentiment: "love",
  };
  const next = changeTaste([person, excluded], "Horror", "love");
  expect(next).toEqual([person, { ...excluded, sentiment: "love" }]);
  expect(changeTaste(next, "Horror", "love")).toEqual([person]);
  expect(changeTaste(next)).toEqual([person]);
});
test("blocks excluded multi-genre titles, unknown genres, hidden, owned and watched", () => {
  const data = [
    item(1, { genres: ["Drama", "Horror"] }),
    item(2, { genres: [] }),
    item(3, { inLibrary: true }),
    item(4, { isWatched: true }),
    item(5, { restricted: true }),
    item(6),
    item(7),
  ];
  expect(data.filter(visible([excluded], ["movie-6"], "all"))).toEqual([
    item(7),
  ]);
  expect(
    [item(1, { mediaType: "tv", genres: ["Sci-Fi & Fantasy"] })].filter(
      visible([{ ...excluded, entity_name: "Fantasy" }], [], "tv"),
    ),
  ).toEqual([]);
});
test("preserves ranking, filters by type and keeps sparse rows while filtering duplicates within them", () => {
  const tv = item(1, { mediaType: "tv" });
  const pool = {
    topPicks: Array.from({ length: 16 }, (_, i) => item(i + 1)),
    movies: [item(17), item(18, { genres: ["History", "Drama"] })],
    anime: [],
    tvShows: [tv],
  };
  const similar = [item(1), item(17), item(17)];
  const rows = sections(
    pool,
    similar,
    [{ kind: "genre", entity_name: "Drama", sentiment: "love" }],
    [],
    "all",
  );
  expect(rows.best).toEqual(pool.topPicks);
  expect(rows.watched).toEqual([item(17), item(1)]);
  expect(rows.grouped.map((r) => r.genre)).toEqual(["History"]);
  const ids = [
    ...rows.best,
    ...rows.watched,
    ...rows.grouped.flatMap((r) => r.items),
  ].map(keyOf);
  expect(new Set(ids).size).toBe(19);
  expect(sections(pool, similar, [], [], "tv")).toMatchObject({
    best: [tv],
    watched: [],
    grouped: [],
  });
  expect(
    sections(pool, similar, [], [], "movie").grouped.flatMap((r) => r.items),
  ).not.toContainEqual(tv);
});
test("Seerr receives the typed TMDB id and poster path only", () => {
  expect(
    seerrParams(
      item(23, {
        mediaType: "tv",
        posterUrl: "https://image.tmdb.org/t/p/w342/a.jpg",
      }),
    ),
  ).toMatchObject({ id: "23", mediaType: "tv", posterPath: "/a.jpg" });
});

test("genre previews require three unique picks and prioritize favorites", () => {
  const genres = ["A", "B", "C", "D", "E", "F"];
  const movies = [1, 2, 3].map((id) => item(id, { genres }));
  const rows = sections(
    {
      movies: [...movies, item(4, { genres: ["Small", "Small"] })],
      topPicks: [],
      anime: [],
      tvShows: [],
    },
    [],
    [{ kind: "genre", sentiment: "love", entity_name: "F" }],
    [],
    "all",
  );
  expect(rows.grouped.map((row) => row.genre)).toEqual([
    "F",
    "A",
    "B",
    "C",
    "D",
  ]);
  expect(rows.grouped[0].items).toEqual(movies);
});
