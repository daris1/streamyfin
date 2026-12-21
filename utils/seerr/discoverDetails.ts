import { artworkPaths, type Artwork, type Gallery } from "@/utils/tmdb/artwork";
import { type MediaInfo, MediaRequestStatus, MediaStatus } from "./types";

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

type Video = {
  type?: string;
  key?: string;
  site?: string;
  name?: string;
  official?: boolean;
  url?: string;
  iso_639_1?: string;
  iso6391?: string;
  language?: string;
};

export function officialTrailer(videos?: Video[], language = "en") {
  let best: string | undefined;
  let score = -1;
  if (!Array.isArray(videos)) return;
  for (const video of videos) {
    if (video?.type?.toLowerCase() !== "trailer") continue;
    const urlKey = video.url?.match(
      /^https?:\/\/(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})(?:[/?&#]|$)/i,
    )?.[1];
    const key =
      video.site?.toLowerCase() === "youtube" &&
      video.key &&
      /^[\w-]{11}$/.test(video.key)
        ? video.key
        : urlKey;
    if (!key) continue;
    const locale = video.iso_639_1 ?? video.iso6391 ?? video.language;
    const preferred = locale?.toLowerCase().split("-")[0] === language;
    const named =
      video.official === undefined &&
      /\b(official|offiziell(?:er|es)?|officiel|oficial|ufficiale)\b/i.test(
        video.name ?? "",
      );
    const rank =
      (preferred ? 4 : 0) +
      (video.official ? 3 : named ? 2 : video.official === false ? 0 : 1);
    if (rank > score) {
      best = key;
      score = rank;
    }
  }
  return best;
}

export function selectArtwork(
  images: Gallery,
  languages: string[],
  usable: (path: string, size: string) => boolean = () => true,
) {
  const paths = artworkPaths(languages);
  // Prefer wide title art and clean backdrops. Smaller, otherwise usable
  // images are still better than an empty header.
  const wide = (image: Artwork) =>
    image.width >= 1280 && Math.abs(image.width / image.height - 16 / 9) < 0.08;
  const backdrops = (plain: boolean) => {
    const matches = (image: Artwork) =>
      plain ? !image.iso_639_1 : !!image.iso_639_1;
    return [
      ...paths(images.backdrops, (image) => matches(image) && wide(image)),
      ...paths(images.backdrops, (image) => matches(image) && !wide(image)),
    ];
  };
  return {
    cover: backdrops(false).find((path) => usable(path, "w1280")),
    backdrop: backdrops(true).find((path) => usable(path, "w1280")),
    logo: paths(
      images.logos,
      (image) => image.width >= 300 && /\.png$/i.test(image.file_path),
    ).find((path) => usable(path, "original")),
  };
}
