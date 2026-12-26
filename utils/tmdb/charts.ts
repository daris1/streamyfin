import type { Tmdb } from "@/hooks/useTmdb";
import { keyOf, type Kind, type PickItem } from "@/utils/diskovarr/model";

export type Chart = "weekly" | "popular" | "top_rated";
export type Filter = Kind | "all";

type Result = {
  id: number;
  vote_average?: number;
  vote_count?: number;
  media_type?: string;
  adult?: boolean;
  title?: string;
  name?: string;
  poster_path?: string;
  release_date?: string;
  first_air_date?: string;
};

export async function loadChart(
  tmdb: Tmdb,
  chart: Chart,
  kind: Filter,
  language: string,
  page: number,
  signal: AbortSignal,
) {
  const path =
    chart === "weekly" ? `trending/${kind}/week` : `${kind}/${chart}`;
  return loadTitles(tmdb, path, kind, { language, page: String(page) }, signal);
}

export async function loadTitles(
  tmdb: Tmdb,
  path: string,
  kind: Filter,
  params: Record<string, string>,
  signal: AbortSignal,
) {
  const data = await tmdb.request<{ results: Result[]; total_pages: number }>(
    path,
    params,
    signal,
  );
  const items: PickItem[] = [];
  for (const result of data.results) {
    const mediaType = kind === "all" ? result.media_type : kind;
    const title = result.title || result.name;
    if (
      (mediaType !== "movie" && mediaType !== "tv") ||
      result.adult ||
      !title ||
      !Number.isSafeInteger(result.id)
    )
      continue;
    items.push({
      mediaType,
      title,
      tmdbId: result.id,
      voteAverage: result.vote_average,
      voteCount: result.vote_count,
      posterUrl: result.poster_path,
      year:
        Number((result.release_date || result.first_air_date)?.slice(0, 4)) ||
        undefined,
      genres: [],
    });
  }
  return { items, pages: Math.min(data.total_pages, 500) };
}

// Alternate equal ranks without comparing scores across media types.
export function mergeCharts(first: PickItem[], second: PickItem[] = []) {
  const seen = new Set<string>();
  const result: PickItem[] = [];
  for (let index = 0; index < Math.max(first.length, second.length); index++) {
    for (const item of [first[index], second[index]]) {
      if (!item || seen.has(keyOf(item))) continue;
      seen.add(keyOf(item));
      result.push(item);
    }
  }
  return result;
}
