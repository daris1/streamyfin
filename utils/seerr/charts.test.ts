import type { PickItem } from "@/utils/diskovarr/model";
import { mergeCharts } from "./charts";

test("alternates ranks, keeps cross-media IDs and skips page duplicates", () => {
  const movie: PickItem = {
    mediaType: "movie",
    tmdbId: 1,
    title: "Movie",
    genres: [],
  };
  const series: PickItem = { ...movie, mediaType: "tv" };
  const next = { ...movie, tmdbId: 2 };
  expect(mergeCharts([movie, next, movie], [series])).toEqual([
    movie,
    series,
    next,
  ]);
  expect(mergeCharts([series, next, movie])).toEqual([series, next, movie]);
});
