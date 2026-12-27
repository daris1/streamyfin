import type { Tmdb } from "@/hooks/useTmdb";
import {
  genreNames,
  type Kind,
  meetsRating,
  type PickItem,
  type Taste,
} from "@/utils/diskovarr/model";
import { type Filter, loadTitles, mergeCharts } from "./charts";

export type Genre = { id: number; name: string; kinds: Kind[] };
type Entry = Pick<Genre, "id" | "name">;
const MIN_VOTES = 100;

export async function loadGenres(
  tmdb: Tmdb,
  kind: Kind,
  language: string,
  signal: AbortSignal,
) {
  const { genres } = await tmdb.request<{ genres: Entry[] }>(
    `genre/${kind}/list`,
    { language },
    signal,
  );
  return genres.filter((g) => Number.isSafeInteger(g.id) && g.id > 0 && g.name);
}

// Join by TMDB ID, never by translated label. Keep the lists separate for
// discovery requests: TV's combined genres have no matching movie ID.
export function categories(
  movies: Entry[],
  series: Entry[],
  taste?: Taste[],
  english: Entry[] = [],
) {
  const preferred = new Set(
    taste
      ?.filter((e) => e.kind === "genre" && e.sentiment === "love")
      .flatMap((e) => {
        const name = e.entity_name.trim();
        return [name, ...genreNames(name)].map((value) => value.toLowerCase());
      }),
  );
  const labels = new Map(english.map((g) => [g.id, g.name]));
  const result = new Map<number, Genre>();
  for (const [kind, entries] of [
    ["movie", movies],
    ["tv", series],
  ] as const) {
    for (const { id, name } of entries) {
      const label = labels.get(id) ?? name;
      if (
        taste &&
        ![name, label, ...genreNames(label)].some((value) =>
          preferred.has(value.toLowerCase()),
        )
      )
        continue;
      const genre = result.get(id);
      if (genre) genre.kinds.push(kind);
      else result.set(id, { id, name, kinds: [kind] });
    }
  }
  return [...result.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function matchingGenres(genres: Genre[], search: string) {
  const query = search.trim().toLocaleLowerCase();
  return query
    ? genres.filter(({ name }) => name.toLocaleLowerCase().includes(query))
    : genres;
}

// Virtualized rows can mount in bursts. Reserve at most two requests across
// the list and skip queued work that has since scrolled out of the window.
let active = 0;
const waiting: Array<() => void> = [];
export async function loadGenrePage(
  tmdb: Tmdb,
  id: number,
  kind: Filter,
  language: string,
  page: number,
  signal: AbortSignal,
  minimum?: number,
) {
  if (kind === "all") throw new Error("Missing genre media type");
  if (active >= 2) await new Promise<void>((resolve) => waiting.push(resolve));
  else active++;
  try {
    if (signal.aborted) throw new Error("Genre request cancelled");
    const result = await loadTitles(
      tmdb,
      `discover/${kind}`,
      kind,
      {
        language,
        page: String(page),
        with_genres: String(id),
        sort_by: "vote_average.desc",
        "vote_count.gte": String(MIN_VOTES),
        ...(minimum === undefined
          ? {}
          : { "vote_average.gte": String(minimum) }),
        include_adult: "false",
      },
      signal,
    );
    return {
      ...result,
      items: result.items.filter(
        (item) =>
          (item.voteCount ?? 0) >= MIN_VOTES && meetsRating(item, minimum ?? 0),
      ),
    };
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

// An unseen page can still outrank the tail of the other list. Only show
// the sorted prefix that is final and page the feed limiting that prefix.
export function rankedGenre(
  first: PickItem[],
  second: PickItem[],
  moreFirst: boolean,
  moreSecond: boolean,
) {
  const boundary = (items: PickItem[], more: boolean) =>
    more ? (items.at(-1)?.voteAverage ?? 10) : -1;
  const a = boundary(first, moreFirst);
  const b = boundary(second, moreSecond);
  const items = mergeCharts(first, second)
    .filter((item) => (item.voteAverage ?? 0) >= Math.max(a, b))
    .sort((x, y) => (y.voteAverage ?? 0) - (x.voteAverage ?? 0));
  return { items, next: a >= b ? 0 : 1 };
}
