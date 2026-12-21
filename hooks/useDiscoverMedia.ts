import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useDiscoverArtwork } from "@/hooks/useDiscoverArtwork";
import { artworkPaths, imagePath } from "@/utils/tmdb/artwork";
import { useDiskovarr } from "@/hooks/useDiskovarr";
import { useItemQuery } from "@/hooks/useItemQuery";
import { useSeerr } from "@/hooks/useSeerr";
import { useTmdb } from "@/hooks/useTmdb";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { officialTrailer, selectArtwork } from "@/utils/seerr/discoverDetails";
import {
  MediaType,
  type MovieDetails,
  type TvDetails,
} from "@/utils/seerr/types";

const sixHours = 6 * 60 * 60 * 1000;
const cache = { staleTime: sixHours, gcTime: sixHours, retry: false };
type Metadata = {
  videos?: { results?: Parameters<typeof officialTrailer>[0] };
};

export function useDiscoverMedia(
  id: number,
  mediaType: MediaType,
  details: MovieDetails | TvDetails | undefined,
  {
    failed,
    poster,
    backdrop,
    busy,
  }: {
    failed: string[];
    poster?: string;
    backdrop?: string | null;
    busy: boolean;
  },
) {
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage || i18n.language || "en")
    .split(/[-_]/)[0]
    .toLowerCase();
  const original = details?.originalLanguage || "en";
  const languages = useMemo(
    () => [...new Set([language, "en", original])],
    [language, original],
  );
  const { seerrApi } = useSeerr();
  const d = useDiskovarr();
  const client = useTmdb();
  const info = details?.mediaInfo;
  const library = useItemQuery(
    info?.jellyfinMediaId || info?.jellyfinMediaId4k || undefined,
    false,
    undefined,
    undefined,
    cache,
  );
  const item = library.data;
  const size = { width: 1280, pixels: true };
  const usable = (url?: string | null) =>
    url && !failed.includes(url) ? url : undefined;
  const thumb = usable(getItemImageUrl(d.api, item, "thumb", size));
  const { images } = useDiscoverArtwork(
    client,
    mediaType,
    id,
    !thumb && !library.isLoading && (!!details || !busy),
  );
  const local = officialTrailer(details?.relatedVideos, language);
  const valid = Number.isSafeInteger(id) && id > 0 && !!details;
  const tmdb = useQuery({
    ...cache,
    queryKey: [
      "discover",
      "videos",
      client.version,
      mediaType,
      id,
      language,
      original,
    ],
    enabled: valid && client.ready && !local,
    queryFn: async ({ signal }) => {
      const result = await client.request<Metadata>(
        `${mediaType}/${id}`,
        {
          language,
          append_to_response: "videos",
          include_video_language: languages.join(","),
        },
        signal,
      );
      return officialTrailer(result.videos?.results, language) ?? null;
    },
  });
  const trailer = local ?? tmdb.data;
  const fallback = useQuery({
    ...cache,
    queryKey: [
      "discover",
      "trailer",
      mediaType,
      id,
      language,
      original,
      seerrApi?.axios.defaults.baseURL,
    ],
    enabled:
      valid && !trailer && !tmdb.isLoading && !client.pending && !!seerrApi,
    queryFn: async () => {
      for (const locale of languages) {
        const result = await (mediaType === MediaType.MOVIE
          ? seerrApi?.movieDetails(id, locale)
          : seerrApi?.tvDetails(id, locale)
        )?.catch(() => null);
        const key = officialTrailer(result?.relatedVideos, locale);
        if (key) return key;
      }
      return null;
    },
  });
  const image = (path?: string, width = "w1280") =>
    path ? usable(seerrApi?.imageProxy(path, width)) : undefined;
  const art = useMemo(() => {
    const available = (path: string, width: string) => {
      const url = seerrApi?.imageProxy(path, width);
      return !!url && !failed.includes(url);
    };
    return {
      ...selectArtwork(images ?? {}, languages, available),
      poster: artworkPaths(languages)(images?.posters).find((path) =>
        available(path, "w780"),
      ),
    };
  }, [images, languages, failed, seerrApi]);
  return {
    diskovarr: d,
    trailer: trailer ?? fallback.data,
    cover: thumb || image(art.cover),
    logo:
      usable(
        getItemImageUrl(d.api, item, "logo", { width: 640, pixels: true }),
      ) || image(art.logo, "original"),
    background:
      image(art.backdrop) ||
      (item?.BackdropImageTags?.length
        ? usable(getItemImageUrl(d.api, item, "backdrop", size))
        : undefined) ||
      image(imagePath(backdrop)) ||
      image(imagePath(details?.backdropPath)),
    poster:
      image(imagePath(details?.posterPath), "w780") ||
      usable(poster) ||
      usable(
        getItemImageUrl(d.api, item, "poster", {
          width: 780,
          pixels: true,
        }),
      ) ||
      image(art.poster, "w780"),
  };
}
