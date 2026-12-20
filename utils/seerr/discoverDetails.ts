import {
  type MediaInfo,
  MediaRequestStatus,
  MediaStatus,
  type RelatedVideo,
} from "./types";

export function discoverAction(
  info: MediaInfo | undefined,
  offersRequest: boolean,
) {
  const statuses = [info?.status, info?.status4k];
  const jellyfinId = info?.jellyfinMediaId || info?.jellyfinMediaId4k;
  if (jellyfinId) return "play";
  if (statuses.includes(MediaStatus.AVAILABLE)) return "available";
  if (statuses.includes(MediaStatus.PARTIALLY_AVAILABLE)) return "partial";
  if (info?.status === MediaStatus.BLOCKLISTED) return "blocklisted";
  if (statuses.includes(MediaStatus.PROCESSING)) return "processing";
  if (statuses.includes(MediaStatus.PENDING)) return "requested";
  if (info?.requests?.some((r) => r.status === MediaRequestStatus.APPROVED))
    return "processing";
  if (info?.requests?.some((r) => r.status === MediaRequestStatus.PENDING))
    return "requested";
  return offersRequest ? "request" : undefined;
}

// Seerr versions that omit TMDB's official flag still expose the video name.
export function officialTrailer(
  videos?: (RelatedVideo & { official?: boolean })[],
) {
  let named: string | undefined;
  for (const video of videos ?? []) {
    if (video.type !== "Trailer" || video.official === false) continue;
    const urlKey = video.url?.match(
      /^https?:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})(?:[/?&#]|$)/i,
    )?.[1];
    const key = video.site === "YouTube" ? video.key || urlKey : urlKey;
    if (!key || !/^[\w-]{11}$/.test(key)) continue;
    if (video.official) return key;
    if (
      /\b(official|offiziell(?:er|es)?|officiel|oficial|ufficiale)\b/i.test(
        video.name ?? "",
      )
    )
      named ??= key;
  }
  return named;
}
