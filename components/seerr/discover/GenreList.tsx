import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable } from "react-native";
import { Text } from "@/components/common/Text";
import { Connect } from "@/components/diskovarr/Feed";
import useRouter from "@/hooks/useAppRouter";
import { useRatingFilter } from "@/hooks/useDiscoverMode";
import { useDiskovarr, useTaste } from "@/hooks/useDiskovarr";
import { GAP } from "@/hooks/usePosterLayout";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import type { Tmdb } from "@/hooks/useTmdb";
import type { Kind, Taste } from "@/utils/diskovarr/model";
import type { Filter } from "@/utils/tmdb/charts";
import { categories, loadGenres, matchingGenres } from "@/utils/tmdb/genres";
import { ChartRow, sixHours, useChartLanguage } from "./Charts";

type Props = { tmdb: Tmdb; filter: Filter; search: string };

function useGenres(tmdb: Tmdb, kind: Kind, language: string, enabled: boolean) {
  return useQuery({
    queryKey: ["search", "genre-list", tmdb.version, kind, language],
    queryFn: ({ signal }) => loadGenres(tmdb, kind, language, signal),
    staleTime: sixHours,
    gcTime: sixHours,
    retry: false,
    enabled,
  });
}

function TasteHint({ empty }: { empty: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      className='p-4 gap-2'
      accessibilityRole='button'
      onPress={() => router.push("/settings/plugins/diskovarr/taste")}
    >
      <Text className='text-neutral-400'>
        {empty ? t("tmdb.no_preferences") : t("tmdb.no_genres")}
      </Text>
      <Text className='text-purple-400'>{t("diskovarr.taste")}</Text>
    </Pressable>
  );
}

// Only Selected genres needs Diskovarr. Taste saves update this query directly.
export function PreferredGenres(props: Props) {
  const { t } = useTranslation();
  const disk = useDiskovarr();
  const taste = useTaste(disk);
  if (disk.session.isLoading || taste.isLoading) return <ActivityIndicator />;
  if (!disk.ready) return <Connect />;
  if (!taste.data)
    return (
      <Pressable
        className='p-4'
        accessibilityRole='button'
        onPress={() => void taste.refetch()}
      >
        <Text className='text-neutral-400'>
          {t("tmdb.charts_error", { title: t("diskovarr.taste") })}
        </Text>
      </Pressable>
    );
  if (!taste.data.some((e) => e.kind === "genre" && e.sentiment === "love"))
    return <TasteHint empty />;
  return <GenreList {...props} taste={taste.data} />;
}

export function GenreList({
  tmdb,
  filter,
  search,
  taste,
}: Props & { taste?: Taste[] }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { enabled, rating } = useRatingFilter();
  const language = useChartLanguage();
  const movies = filter !== "tv";
  const series = filter !== "movie";
  const translate = !!taste && !language.startsWith("en");
  const movie = useGenres(tmdb, "movie", language, movies);
  const tv = useGenres(tmdb, "tv", language, series);
  const englishMovie = useGenres(tmdb, "movie", "en", movies && translate);
  const englishTv = useGenres(tmdb, "tv", "en", series && translate);
  const lists = [
    ...(movies ? [movie] : []),
    ...(series ? [tv] : []),
    ...(translate && movies ? [englishMovie] : []),
    ...(translate && series ? [englishTv] : []),
  ];
  if (lists.some((q) => q.isLoading)) return <ActivityIndicator />;
  if (lists.some((q) => q.isError && !q.data))
    return (
      <Pressable
        accessibilityRole='button'
        className='p-4'
        onPress={() => {
          for (const q of lists) if (q.isError) void q.refetch();
        }}
      >
        <Text className='text-neutral-400'>
          {t("tmdb.charts_error", { title: t("tmdb.explore") })}
        </Text>
      </Pressable>
    );
  const data = categories(
    movies ? (movie.data ?? []) : [],
    series ? (tv.data ?? []) : [],
    taste,
    [...(englishMovie.data ?? []), ...(englishTv.data ?? [])],
  );
  if (!data.length && taste) return <TasteHint empty={false} />;
  return (
    <FlatList
      keyboardShouldPersistTaps='handled'
      keyboardDismissMode='on-drag'
      data={matchingGenres(data, search)}
      keyExtractor={(item) => String(item.id)}
      initialNumToRender={3}
      maxToRenderPerBatch={2}
      windowSize={3}
      contentContainerStyle={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
        paddingBottom: 60,
        gap: GAP,
      }}
      ListEmptyComponent={
        <Text className='p-4 text-neutral-400'>{t("diskovarr.empty")}</Text>
      }
      renderItem={({ item }) => (
        <ChartRow
          tmdb={tmdb}
          chart={item}
          filter={filter}
          minimum={enabled ? rating : undefined}
        />
      )}
    />
  );
}
