import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useTranslation } from "react-i18next";
import { useDiskovarr } from "@/hooks/useDiskovarr";
import { useItemQuery } from "@/hooks/useItemQuery";
import { useSeerr } from "@/hooks/useSeerr";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { officialTrailer, selectArtwork } from "@/utils/seerr/discoverDetails";
import {
  MediaType,
  type MovieDetails,
  type TvDetails,
} from "@/utils/seerr/types";

const sixHours = 6 * 60 * 60 * 1000;
const cache = { staleTime: sixHours, gcTime: sixHours, retry: false };
const token = process.env.EXPO_PUBLIC_TMDB_READ_TOKEN;

export function useDiscoverMedia(
  id: number,
  mediaType: MediaType,
  details?: MovieDetails | TvDetails,
) {
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage || i18n.language || "en")
    .split("-")[0]
    .toLowerCase();
  const original = details?.originalLanguage || "en";
  const languages = [...new Set([language, "en", original])];
  const { seerrApi } = useSeerr();
  const d = useDiskovarr();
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
  const thumb = getItemImageUrl(d.api, item, "thumb", size);
  const local = officialTrailer(details?.relatedVideos, language);
  const valid = Number.isSafeInteger(id) && id > 0 && !!details;

  // Seerr and Diskovarr do not expose TMDB's image gallery. An optional
  // public build credential allows one combined metadata request.
  const galleryEnabled = valid && !!token && !thumb && !library.isLoading;
  const tmdb = useQuery({
    ...cache,
    queryKey: ["discover", "tmdb", mediaType, id, language, original],
    enabled: galleryEnabled,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        language,
        append_to_response: local ? "images" : "images,videos",
        include_image_language: [...languages, "null"].join(","),
        include_video_language: languages.join(","),
      });
      const { data: result } = await axios.get(
        `https://api.themoviedb.org/3/${mediaType}/${id}?${params}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal,
          timeout: 8000,
        },
      );
      return {
        ...selectArtwork(result.images ?? {}, languages),
        trailer: officialTrailer(result.videos?.results, language),
      };
    },
  });
  const trailer = local ?? tmdb.data?.trailer;
  const fallback = useQuery({
    ...cache,
    queryKey: [
      ...d.feed,
      "trailer",
      mediaType,
      id,
      language,
      original,
      d.ready,
      seerrApi?.axios.defaults.baseURL,
    ],
    enabled:
      valid &&
      !trailer &&
      !tmdb.isLoading &&
      !(token && library.isLoading) &&
      !d.session.isLoading &&
      !!seerrApi,
    queryFn: async () => {
      // Diskovarr's authenticated /trailer reads TMDB's videos endpoint.
      let checkedEnglish = false;
      if (d.ready) {
        const key = await d.client
          .trailer({ tmdbId: id, mediaType })
          .catch(() => undefined);
        if (key) return key;
        checkedEnglish = key === null;
      }
      // Older servers and standalone Seerr installations can still ask
      // TMDB for a specific locale through the existing detail endpoint.
      for (const locale of languages) {
        if (locale === "en" && checkedEnglish) continue;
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
  const image = (path?: string) =>
    path ? seerrApi?.imageProxy(path, "w1280") : undefined;
  return {
    diskovarr: d,
    trailer: trailer ?? fallback.data,
    cover: thumb || image(tmdb.data?.cover),
    logo:
      getItemImageUrl(d.api, item, "logo", { width: 640, pixels: true }) ||
      (tmdb.data?.logo
        ? seerrApi?.imageProxy(tmdb.data.logo, "original")
        : undefined),
    background:
      image(tmdb.data?.backdrop) ||
      (item?.BackdropImageTags?.length
        ? getItemImageUrl(d.api, item, "backdrop", size)
        : undefined),
    poster: getItemImageUrl(d.api, item, "poster", {
      width: 780,
      pixels: true,
    }),
  };
}
