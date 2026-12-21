import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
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
  images?: Parameters<typeof selectArtwork>[0];
  videos?: { results?: Parameters<typeof officialTrailer>[0] };
};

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
  const thumb = getItemImageUrl(d.api, item, "thumb", size);
  const local = officialTrailer(details?.relatedVideos, language);
  const valid = Number.isSafeInteger(id) && id > 0 && !!details;

  const gallery = !thumb && !library.isLoading;
  const tmdb = useQuery({
    ...cache,
    queryKey: [
      "discover", "tmdb", client.version, mediaType, id, language, original,
      gallery, !!local,
    ],
    enabled: valid && !!client.ready && !library.isLoading && (gallery || !local),
    queryFn: async ({ signal }) => {
      const result = await client.request<Metadata>(
        `${mediaType}/${id}`,
        {
          language,
          append_to_response: gallery ? (local ? "images" : "images,videos") : "videos",
          include_image_language: [...languages, "null"].join(","),
          include_video_language: languages.join(","),
        },
        signal,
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
      "discover",
      "trailer",
      mediaType,
      id,
      language,
      original,
      seerrApi?.axios.defaults.baseURL,
    ],
    enabled:
      valid &&
      !trailer &&
      !tmdb.isLoading &&
      !client.pending &&
      !(client.ready && library.isLoading) &&
      !!seerrApi,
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
