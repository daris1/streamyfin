import {
  changeTaste,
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
test("combines preferred genres in server order and skips visible posters when possible", () => {
  const tv = item(1, { mediaType: "tv", genres: ["Sci-Fi & Fantasy"] });
  const mixed = item(17, { genres: ["Drama", "Fantasy"] });
  const blocked = item(18, { genres: ["Drama", "Horror"] });
  const pool = {
    topPicks: Array.from({ length: 16 }, (_, i) => item(i + 1)),
    movies: [mixed, blocked, item(19)],
    anime: [mixed],
    tvShows: [tv],
  };
  const taste = changeTaste([excluded], "History", "love");
  const drama = changeTaste(taste, "Drama", "love");
  const entries = changeTaste(drama, "Fantasy", "love");
  const rows = sections(pool, entries, [], "all");
  expect(rows.best).toEqual(pool.topPicks);
  expect(rows.preview).toEqual([mixed, item(19), tv]);
  expect(rows.favorites).toEqual([...pool.topPicks, mixed, item(19), tv]);
  expect(sections(pool, entries, [], "movie").preview).toEqual([mixed, item(19)]);
  expect(sections(pool, entries, [], "tv").preview).toEqual([tv]);
  expect(sections(pool, taste, [], "all").preview).toEqual([item(19)]);
  expect(sections(pool, [], [], "all").preview).toEqual([]);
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
