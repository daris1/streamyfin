import type { BaseItemDto, MediaSourceInfo } from "@jellyfin/sdk/lib/generated-client";
import type { OpenSubtitlesResult, OpenSubtitlesSearchParams } from "./api";

// Jellyfin's ETag and media source ID are not OpenSubtitles movie hashes.
// Some servers extend the media source with the precomputed file hash.
export function movieHash(source?: MediaSourceInfo | null) {
  const extra = source as (MediaSourceInfo & {
    OpenSubtitlesHash?: string;
    MovieHash?: string;
  }) | null | undefined;
  const hash = extra?.OpenSubtitlesHash ?? extra?.MovieHash;
  return typeof hash === "string" && /^[a-f0-9]{16}$/i.test(hash)
    ? hash.toLowerCase()
    : undefined;
}

function normalize(value?: string | null) {
  return (value ?? "").normalize("NFKD").toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function stem(path?: string | null) {
  return normalize(path?.split(/[?#]/)[0].split(/[/\\]/).pop()
    ?.replace(/\.(mkv|mp4|avi|m4v|ts|mov|srt|ass|vtt|sub)$/i, "")
    .replace(/[._-](en|de|eng|ger|deu)$/i, ""));
}

function videoSource(text: string) {
  if (/\b(blu ray|bluray|bd rip|bdrip|brrip|bdremux)\b/.test(text)) return "blu";
  if (/\b(web dl|webdl|web rip|webrip|web)\b/.test(text)) return "web";
  if (/\b(dvd|dvd rip|dvdrip|dvdr)\b/.test(text)) return "dvd";
  if (/\bhdtv\b/.test(text)) return "tv";
}

function edition(text: string) {
  if (/\bdirector(?:s| s)? cut\b/.test(text)) return "directors cut";
  return text.match(/\b(extended|theatrical|unrated|final cut)\b/)?.[0];
}

// Compare evidence in order. Popularity can break ties but can never
// compensate for a different title, episode or release.
export function bestMatch(
  results: OpenSubtitlesResult[],
  item: BaseItemDto,
  source: MediaSourceInfo | null | undefined,
  params: OpenSubtitlesSearchParams,
): OpenSubtitlesResult | undefined {
  const episode = item.Type === "Episode";
  const names = (episode ? [item.SeriesName] : [item.Name, item.OriginalTitle])
    .map(normalize).filter(Boolean);
  const local = stem(source?.Path || ((item.MediaSources?.length ?? 0) > 1 ? undefined : item.Path));
  const version = stem(source?.Name);
  const media = [local, version].join(" ");
  const origin = videoSource(media);
  const cut = edition(media);
  const tokens = new Set(media.split(" ").filter((word) => word.length > 1));
  let winner: OpenSubtitlesResult | undefined;
  let best: number[] = [];

  for (const result of results) {
    const a = result.attributes;
    if (a.language !== params.languages) continue;
    const hash = !!params.moviehash && a.moviehash_match === true;
    const details = a.feature_details;
    const imdb = Number(details?.imdb_id);
    const idMatch = !!params.imdbId && Number(params.imdbId) === imdb;
    const year = details?.year;
    const yearMatch = !!item.ProductionYear && item.ProductionYear === year;
    const season = details?.season_number;
    const number = details?.episode_number;
    const pair =
      episode && season != null && number != null &&
      season === params.seasonNumber && number === params.episodeNumber;
    if (!hash) {
      if (params.imdbId && imdb > 0 && !idMatch) continue;
      if (!episode && year && item.ProductionYear && !yearMatch) continue;
      if (episode && (
        (season != null && params.seasonNumber != null && season !== params.seasonNumber) ||
        (number != null && params.episodeNumber != null && number !== params.episodeNumber)
      )) continue;
    }

    const title = normalize(episode ? details?.parent_title : details?.title);
    const titleMatch = names.includes(title);
    const release = stem(a.release);
    for (const file of a.files ?? []) {
      if (!Number.isSafeInteger(file.file_id) || file.file_id <= 0) continue;
      const filename = stem(file.file_name);
      const text = [filename, release].join(" ");
      const exact = [local, version].some(
        (name) => name.length > 0 && (name === filename || name === release),
      );
      const named = titleMatch || names.some((name) =>
        (` ${text} `).includes(` ${name} `),
      );
      const candidateSource = videoSource(text);
      const candidateCut = edition(text);
      const tag = text.match(/\bs(\d+)e(\d+)\b/);
      if (episode && tag && (
        (params.seasonNumber != null && Number(tag[1]) !== params.seasonNumber) ||
        (params.episodeNumber != null && Number(tag[2]) !== params.episodeNumber)
      )) continue;

      const episodeMatch = pair || (episode && !!tag &&
        Number(tag[1]) === params.seasonNumber &&
        Number(tag[2]) === params.episodeNumber);
      const words = new Set(text.split(" "));
      const releaseYear = !!item.ProductionYear && words.has(String(item.ProductionYear));
      if (!hash) {
        if (cut && candidateCut && cut !== candidateCut) continue;
        if (origin && candidateSource && origin !== candidateSource) continue;
        // A text search alone can return unrelated popular releases.
        const supported = episode ? episodeMatch : yearMatch || releaseYear || exact;
        if (!idMatch && !(named && supported)) continue;
      }
      const overlap = [...tokens].filter((word) => words.has(word)).length;
      const rank = [
        +hash, +idMatch, +episodeMatch, +yearMatch, +exact,
        +(!!cut && cut === candidateCut),
        +(!!origin && origin === candidateSource),
        overlap, +titleMatch, Number(a.download_count) || 0, Number(a.ratings) || 0,
      ];
      const diff = rank.findIndex((value, i) => value !== best[i]);
      if (!winner || (diff >= 0 && rank[diff] > best[diff])) {
        best = rank;
        winner = { ...result, attributes: { ...a, files: [file] } };
      }
    }
  }
  return winner;
}
