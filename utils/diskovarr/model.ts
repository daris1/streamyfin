export type Kind = "movie" | "tv";
export type Target = { tmdbId: number; mediaType: Kind };
export type PickItem = Target & {
  title: string;
  posterUrl?: string | null;
  year?: number;
  genres: string[];

  reasons?: string[];
  inLibrary?: boolean;
  isWatched?: boolean;
  restricted?: boolean;
  adult?: boolean;
};
export type Taste = {
  kind: string;
  entity_name: string;
  sentiment: "love" | "avoid";
};
export const keyOf = (item: Target) => `${item.mediaType}-${item.tmdbId}`;
export const windowMs = 30 * 60 * 1000;
export function changeTaste(
  entries: Taste[],
  name?: string,
  sentiment?: Taste["sentiment"],
) {
  const keep = entries.filter(
    (e) => e.kind !== "genre" || (name && e.entity_name !== name),
  );
  if (
    name &&
    sentiment &&
    !entries.some(
      (e) =>
        e.kind === "genre" &&
        e.entity_name === name &&
        e.sentiment === sentiment,
    )
  )
    keep.push({ kind: "genre", entity_name: name, sentiment });
  return keep;
}

// TMDB combines several Diskovarr quiz choices into one TV genre.
const aliases = new Map(
  Object.entries({
    "Action & Adventure": ["Action", "Adventure", "Thriller"],
    "Sci-Fi & Fantasy": ["Science Fiction", "Fantasy"],
    "War & Politics": ["War"],
    "Sci-Fi": ["Science Fiction"],
  }),
);
const names = (item: PickItem) =>
  item.genres.flatMap((g) => aliases.get(g) ?? [g]);
export function visible(
  entries: Taste[],
  hidden: string[],
  filter: Kind | "all",
) {
  const excluded = new Set(
    entries
      .filter((e) => e.kind === "genre" && e.sentiment === "avoid")
      .map((e) => e.entity_name),
  );
  const seen = new Set(hidden);
  return (item: PickItem) => {
    if (
      !item ||
      !["movie", "tv"].includes(item.mediaType) ||
      !Number.isSafeInteger(item.tmdbId) ||
      item.tmdbId <= 0 ||
      typeof item.title !== "string" ||
      !item.title ||
      item.restricted ||
      item.inLibrary ||
      item.isWatched ||
      item.adult ||
      (filter !== "all" && filter !== item.mediaType) ||
      seen.has(keyOf(item)) ||
      !Array.isArray(item.genres) ||
      !item.genres.every((g) => typeof g === "string") ||
      (excluded.size &&
        (!item.genres.length || names(item).some((g) => excluded.has(g))))
    )
      return false;
    seen.add(keyOf(item));
    return true;
  };
}
export type Pool = {
  topPicks: PickItem[];
  movies: PickItem[];
  tvShows: PickItem[];
  anime: PickItem[];
};
export function sections(
  pool: Pool,
  similar: PickItem[],
  entries: Taste[],
  hidden: string[],
  filter: Kind | "all",
) {
  const allow = visible(entries, hidden, filter);
  const top = pool.topPicks.filter(
    (item) => item && (filter === "all" || filter === item.mediaType),
  );
  const best: PickItem[] = [];
  for (const item of [...top, ...pool.movies, ...pool.tvShows, ...pool.anime]) {
    if (allow(item)) best.push(item);
    if (best.length === 16) break;
  }
  const watched: PickItem[] = [];
  for (const item of similar) {
    if (allow(item)) watched.push(item);
    if (watched.length === 16) break;
  }
  const rest = [...top, ...pool.movies, ...pool.tvShows, ...pool.anime].filter(
    allow,
  );
  // Preserve the backend's order, including its personalised top picks.
  const genres = new Set([
    ...entries
      .filter((e) => e.kind === "genre" && e.sentiment === "love")
      .map((e) => e.entity_name),
    ...best.flatMap(names),
    ...rest.flatMap(names),
  ]);
  const grouped: { genre: string; items: PickItem[] }[] = [];
  const used = new Set<PickItem>();
  for (const genre of genres) {
    const items = rest
      .filter((i) => !used.has(i) && names(i).includes(genre))
      .slice(0, 12);
    if (items.length) {
      grouped.push({ genre, items });
      for (const item of items) used.add(item);
    }
    if (grouped.length === 6) break;
  }
  return { best, watched, grouped };
}

export function seerrParams(item: PickItem) {
  const posterPath =
    typeof item.posterUrl === "string"
      ? item.posterUrl.match(/\/[\w.-]+\.\w+$/)?.[0]
      : undefined;
  return {
    id: String(item.tmdbId),
    mediaType: item.mediaType,
    mediaTitle: item.title,
    releaseYear: String(item.year ?? ""),
    posterPath,
  };
}
