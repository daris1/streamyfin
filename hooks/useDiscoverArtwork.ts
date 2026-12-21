import { useQuery } from "@tanstack/react-query";
import type { Kind } from "@/utils/diskovarr/model";
import type { Gallery } from "@/utils/tmdb/artwork";
import type { Tmdb } from "./useTmdb";

const sixHours = 6 * 60 * 60 * 1000;

export function useDiscoverArtwork(
  client: Tmdb,
  mediaType: Kind,
  id: number,
  enabled: boolean,
) {
  const gallery = useQuery({
    queryKey: ["discover", "images", client.version, mediaType, id],
    enabled:
      enabled &&
      client.ready &&
      (mediaType === "movie" || mediaType === "tv") &&
      Number.isSafeInteger(id) &&
      id > 0,
    // No language parameter. Rows and details share all languages, including
    // untagged images, even when the original language is not known yet.
    queryFn: ({ signal }) =>
      client.request<Gallery>(`${mediaType}/${id}/images`, {}, signal),
    staleTime: sixHours,
    gcTime: sixHours,
    retry: false,
  });
  return { images: gallery.data, loading: client.pending || gallery.isLoading };
}
