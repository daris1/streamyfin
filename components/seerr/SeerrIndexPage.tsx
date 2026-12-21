import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { sortSeerrResults } from "@/components/search/searchSort";
import { useSeerr } from "@/hooks/useSeerr";
import { searchSeerr } from "@/utils/seerr/search";
import type { MovieResult, TvResult } from "@/utils/seerr/types";
import { MediaType } from "@/utils/seerr/types";
import { useReactNavigationQuery } from "@/utils/useReactNavigationQuery";
import { Text } from "../common/Text";
import SeerrPoster from "../posters/SeerrPoster";
import { LoadingSkeleton } from "../search/LoadingSkeleton";
import { SearchItemWrapper } from "../search/SearchItemWrapper";

export function SeerrIndexPage({ searchQuery }: { searchQuery: string }) {
  const { seerrApi } = useSeerr();
  const { t } = useTranslation();

  const {
    data: seerrResults,
    isFetching,
    isLoading,
  } = useReactNavigationQuery({
    queryKey: ["search", "seerr", "results", searchQuery],
    queryFn: async () => {
      return await searchSeerr(seerrApi, searchQuery);
    },
    staleTime: 60_000,
    enabled: !!seerrApi && searchQuery.length > 0,
  });

  const seerrMovieResults = useMemo(
    () =>
      sortSeerrResults(
        seerrResults?.filter(
          (r) => r.mediaType === MediaType.MOVIE,
        ) as MovieResult[],
        undefined,
        undefined,
        (m) => m.title,
        searchQuery,
      ),
    [seerrResults, searchQuery],
  );

  const seerrTvResults = useMemo(
    () =>
      sortSeerrResults(
        seerrResults?.filter((r) => r.mediaType === MediaType.TV) as TvResult[],
        undefined,
        undefined,
        (t) => t.name,
        searchQuery,
      ),
    [seerrResults, searchQuery],
  );

  return (
    <View>
      <LoadingSkeleton isLoading={isFetching || isLoading} />

      {!seerrMovieResults?.length &&
        !seerrTvResults?.length &&
        !isFetching &&
        !isLoading && (
          <View>
            <Text className='text-center text-lg font-bold mt-4'>
              {t("search.no_results_found_for")}
            </Text>
            <Text className='text-xs text-purple-600 text-center'>
              "{searchQuery}"
            </Text>
          </View>
        )}

      <View className={isFetching || isLoading ? "opacity-0" : "opacity-100"}>
        <SearchItemWrapper
          header={t("search.request_movies")}
          items={seerrMovieResults}
          renderItem={(item: MovieResult) => (
            <SeerrPoster item={item} key={item.id} />
          )}
        />
        <SearchItemWrapper
          header={t("search.request_series")}
          items={seerrTvResults}
          renderItem={(item: TvResult) => (
            <SeerrPoster item={item} key={item.id} />
          )}
        />
      </View>
    </View>
  );
}
