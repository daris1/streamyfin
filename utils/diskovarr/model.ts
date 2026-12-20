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
  const ranked = [
    ...pool.topPicks,
    ...pool.movies,
    ...pool.tvShows,
    ...pool.anime,
  ].filter(visible(entries, hidden, filter));
  const best = ranked.slice(0, 16);
  const used = new Set(best.map(keyOf));
  // Prefer unseen titles, but keep a sparse row useful. The full grids
  // retain every eligible result in Diskovarr order.
  function preview(items: PickItem[], limit: number) {
    const fresh = items.filter((item) => !used.has(keyOf(item)));
    const picks = fresh.slice(0, limit);
    if (picks.length < 3) {
      picks.push(
        ...items
          .filter((item) => used.has(keyOf(item)))
          .slice(0, 3 - picks.length),
      );
    }
    for (const item of picks) used.add(keyOf(item));
    return picks;
  }
  const related = similar.filter(visible(entries, hidden, filter));
  const watched = preview(related, 16);
  const genres = new Map<string, PickItem[]>();
  for (const entry of entries) {
    if (entry.kind === "genre" && entry.sentiment === "love")
      genres.set(entry.entity_name, []);
  }
  for (const item of ranked) {
    for (const genre of new Set(names(item))) {
      if (!genre.trim()) continue;
      const list = genres.get(genre) ?? [];
      list.push(item);
      genres.set(genre, list);
    }
  }
  const grouped: { genre: string; items: PickItem[]; all: PickItem[] }[] = [];
  for (const [genre, all] of genres) {
    if (all.length < 3) continue;
    grouped.push({ genre, items: preview(all, 12), all });
    if (grouped.length === 5) break;
  }
  return { best, watched, grouped, ranked, related };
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
