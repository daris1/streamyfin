import { imagePath } from "@/utils/tmdb/artwork";

export type Kind = "movie" | "tv";
export type Target = { tmdbId: number; mediaType: Kind };
export type PickItem = Target & {
  title: string;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  year?: number;
  voteAverage?: number | null;
  voteCount?: number | null;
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
export const genreNames = (genre: string) => aliases.get(genre) ?? [genre];
const names = (item: PickItem) => item.genres.flatMap(genreNames);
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
export function meetsRating(item: PickItem, minimum?: number) {
  if (minimum === undefined) return true;
  const { voteAverage, voteCount } = item;
  return (
    typeof voteAverage === "number" &&
    voteAverage >= minimum &&
    voteAverage <= 10 &&
    (voteCount == null || voteCount > 0)
  );
}

export function sections(
  pool: Pool,
  entries: Taste[],
  hidden: string[],
  filter: Kind | "all",
  minimum?: number,
) {
  const eligible = visible(entries, hidden, filter);
  const ranked = [
    ...pool.topPicks,
    ...pool.movies,
    ...pool.tvShows,
    ...pool.anime,
  ].filter((item) => item && meetsRating(item, minimum) && eligible(item));
  const best = ranked.slice(0, 16);
  const preferred = new Set(
    entries
      .filter((e) => e.kind === "genre" && e.sentiment === "love")
      .map((e) => e.entity_name),
  );
  const favorites = ranked.filter((item) =>
    names(item).some((genre) => preferred.has(genre)),
  );
  const shown = new Set(best.map(keyOf));
  const fresh = favorites.filter((item) => !shown.has(keyOf(item)));
  // Only repeat posters if every matching title is already in For you.
  const preview = (fresh.length ? fresh : favorites).slice(0, 16);
  return { best, ranked, preview, favorites };
}

export function seerrParams(item: PickItem) {
  return {
    id: String(item.tmdbId),
    mediaType: item.mediaType,
    mediaTitle: item.title,
    releaseYear: String(item.year ?? ""),
    posterPath: imagePath(item.posterUrl),
    backdropPath: imagePath(item.backdropUrl),
  };
}
