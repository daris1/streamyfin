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

type Artwork = {
  file_path: string;
  iso_639_1: string | null;
  width: number;
  height: number;
  vote_average?: number;
};

export function selectArtwork(
  images: { backdrops?: Artwork[]; logos?: Artwork[] },
  languages: string[],
) {
  // TMDB tags localized (text-bearing) backdrops with their language.
  // Untagged backdrops are suitable for overlaying a separate title logo.
  function choose(list: Artwork[] = [], logo = false, plain = false) {
    const priority = (image: Artwork) => {
      const index = languages.indexOf(image.iso_639_1 ?? "");
      return index < 0 ? languages.length : index;
    };
    return list
      .filter(
        (image) =>
          /^\/[\w.-]+$/.test(image.file_path) &&
          (logo
            ? image.width >= 300 && /\.png$/i.test(image.file_path)
            : image.width >= 1280 &&
              Math.abs(image.width / image.height - 16 / 9) < 0.08 &&
              (plain ? !image.iso_639_1 : !!image.iso_639_1)),
      )
      .sort(
        (a, b) =>
          priority(a) - priority(b) ||
          (b.vote_average ?? 0) - (a.vote_average ?? 0) ||
          b.width - a.width,
      )[0]?.file_path;
  }
  return {
    cover: choose(images.backdrops),
    backdrop: choose(images.backdrops, false, true),
    logo: choose(images.logos, true),
  };
}
