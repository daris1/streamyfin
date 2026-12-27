import type { Tmdb } from "@/hooks/useTmdb";
import type { Kind, PickItem } from "@/utils/diskovarr/model";
import { categories, loadGenrePage, matchingGenres, rankedGenre } from "./genres";

test("joins only shared IDs and matches localized and combined genres to taste", () => {
  const drama = { id: 18, name: "Drama" };
  const history = { id: 36, name: "Geschichte" };
  const action = { id: 10759, name: "Action & Abenteuer" };
  const movies = [drama, history];
  const series = [drama, action];
  expect(categories(movies, series)).toContainEqual({
    ...drama,
    kinds: ["movie", "tv"],
  });
  const selected = categories(
    movies,
    series,
    [
      { kind: "genre", entity_name: "Drama", sentiment: "avoid" },
      { kind: "genre", entity_name: "History", sentiment: "love" },
      { kind: "genre", entity_name: "Adventure", sentiment: "love" },
    ],
    [
      { id: 36, name: "History" },
      { id: 10759, name: "Action & Adventure" },
    ],
  );
  expect(selected).toEqual([
    { ...action, kinds: ["tv"] },
    { ...history, kinds: ["movie"] },
  ]);
  expect(matchingGenres(selected, " ABENT ")).toEqual([
    { ...action, kinds: ["tv"] },
  ]);
  expect(matchingGenres(selected, "Drama")).toEqual([]);
  expect(matchingGenres(selected, "History")).toEqual([]);
  expect(matchingGenres(selected, " ")).toEqual(selected);
  expect(categories(movies, series, [])).toEqual([]);
});

test("holds back lower ratings until the other feed catches up", () => {
  const item = (
    mediaType: Kind,
    tmdbId: number,
    voteAverage: number,
  ): PickItem => ({
    mediaType,
    tmdbId,
    voteAverage,
    title: "Title",
    genres: [],
  });
  const movie = item("movie", 1, 8);
  const series = item("tv", 1, 9);
  const tail = item("movie", 2, 7);
  const next = item("tv", 2, 7.5);
  expect(rankedGenre([movie, tail], [series], false, true)).toEqual({
    items: [series],
    next: 1,
  });
  expect(
    rankedGenre([movie, tail], [series, series, next], false, false).items,
  ).toEqual([series, movie, next, tail]);
});

test("requests vote-ranked TV titles with both thresholds and checks them locally", async () => {
  const request = jest.fn().mockResolvedValue({
    total_pages: 2,
    results: [
      { id: 1, name: "Few votes", vote_average: 10, vote_count: 99 },
      { id: 2, name: "At threshold", vote_average: 7.5, vote_count: 100 },
      { id: 3, name: "Below threshold", vote_average: 7.49, vote_count: 101 },
    ],
  });
  const signal = new AbortController().signal;
  const page = await loadGenrePage(
    { request } as unknown as Tmdb,
    10759,
    "tv",
    "de",
    2,
    signal,
    7.5,
  );
  expect(request).toHaveBeenCalledWith(
    "discover/tv",
    expect.objectContaining({
      with_genres: "10759",
      sort_by: "vote_average.desc",
      page: "2",
      "vote_count.gte": "100",
      "vote_average.gte": "7.5",
    }),
    signal,
  );
  expect(page.items.map((item) => item.tmdbId)).toEqual([2]);
});
