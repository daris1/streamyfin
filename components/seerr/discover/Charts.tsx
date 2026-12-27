import { Ionicons } from "@expo/vector-icons";
import { DISCOVER_TAB } from "@/utils/seerr/navigation";
import { type Genre, loadGenrePage, rankedGenre } from "@/utils/tmdb/genres";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, View } from "react-native";
import { CardRowSkeleton } from "@/components/cards/CardRowSkeleton";
import { Text } from "@/components/common/Text";
import { GAP, usePosterLayout } from "@/hooks/usePosterLayout";
import useRouter from "@/hooks/useAppRouter";
import { type Tmdb, useTmdb } from "@/hooks/useTmdb";
import { keyOf, meetsRating } from "@/utils/diskovarr/model";
import {
  type Chart,
  type Filter,
  loadChart,
  mergeCharts,
} from "@/utils/tmdb/charts";
import { InvalidTmdbKey } from "@/utils/tmdb/client";
import { Row, useRecommendationPosters } from "./PosterRow";

const charts = ["weekly", "popular", "top_rated"] as const;
export const sixHours = 6 * 60 * 60 * 1000;

function useChart(
  tmdb: Tmdb,
  chart: Chart | Genre,
  kind: Filter | undefined,
  language: string,
  minimum?: number,
) {
  return useInfiniteQuery({
    queryKey:
      typeof chart === "string"
        ? ["search", "charts", tmdb.version, chart, kind, language]
        : ["search", "genres", tmdb.version, chart.id, kind, language, minimum],
    enabled: !!kind,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      typeof chart === "string"
        ? loadChart(tmdb, chart, kind!, language, pageParam, signal)
        : loadGenrePage(
            tmdb,
            chart.id,
            kind!,
            language,
            pageParam,
            signal,
            minimum,
          ),
    getNextPageParam: (last, pages) =>
      chart !== "weekly" && pages.length < last.pages
        ? pages.length + 1
        : undefined,
    staleTime: sixHours,
    refetchInterval: chart === "weekly" ? sixHours : false,
    gcTime: sixHours,
    retry: (count, error) => !(error instanceof InvalidTmdbKey) && count < 1,
  });
}

// Bound automatic requests even when no title can meet the threshold.
function useRefill(query: ReturnType<typeof useChart>, needed: boolean) {
  const { data, fetchNextPage, hasNextPage, isFetching, isError } = query;
  const pages = data?.pages.length ?? 0;
  useEffect(() => {
    if (needed && pages < 5 && hasNextPage && !isFetching && !isError)
      void fetchNextPage({ cancelRefetch: false });
  }, [needed, pages, hasNextPage, isFetching, isError, fetchNextPage]);
}

export function useChartLanguage() {
  const { i18n } = useTranslation();
  return (
    (i18n.resolvedLanguage || i18n.language || "en")
      .replace("_", "-")
      .match(/^[a-z]{2}(?:-[A-Z]{2})?/)?.[0] ?? "en"
  );
}

export function ChartRow({
  chart,
  filter,
  tmdb,
  minimum,
  grid = false,
}: {
  grid?: boolean;
  chart: Chart | Genre;
  filter: Filter;
  tmdb: Tmdb;
  minimum?: number;
}) {
  const { t } = useTranslation();
  const { columns, posterWidth } = usePosterLayout(true);
  const language = useChartLanguage();
  const genre = typeof chart !== "string";
  const weekly = chart === "weekly";
  const mixed = genre ? chart.kinds.length > 1 : filter === "all" && !weekly;
  const firstKind = genre ? chart.kinds[0] : mixed ? "movie" : filter;
  const first = useChart(tmdb, chart, firstKind, language, minimum);
  const second = useChart(
    tmdb,
    chart,
    mixed ? "tv" : undefined,
    language,
    minimum,
  );
  const active = mixed ? [first, second] : [first];
  const title = genre ? chart.name : t(`tmdb.${chart}`);
  const posters = useRecommendationPosters(
    Math.max(first.dataUpdatedAt, second.dataUpdatedAt),
  );
  const { all, next } = useMemo(() => {
    const a = first.data?.pages.flatMap((page) => page.items) ?? [];
    const b = second.data?.pages.flatMap((page) => page.items) ?? [];
    const ranked = genre
      ? rankedGenre(a, b, first.hasNextPage, second.hasNextPage)
      : undefined;
    return {
      all: (ranked?.items ?? mergeCharts(a, b)).filter(
        (item) =>
          meetsRating(item, minimum) && !posters.missing?.has(keyOf(item)),
      ),
      next: ranked?.next,
    };
  }, [
    first.data,
    second.data,
    first.hasNextPage,
    second.hasNextPage,
    genre,
    posters.missing,
    minimum,
  ]);
  const items = useMemo(() => all.slice(0, weekly ? 10 : 20), [all, weekly]);
  const needsMore = genre
    ? !items.length
    : minimum !== undefined && items.length < 20;
  useRefill(first, needsMore && next !== 1 && (!mixed || !!second.data));
  useRefill(second, needsMore && next !== 0 && mixed && !!first.data);
  const retry = (
    <Pressable
      accessibilityRole='button'
      className='p-4'
      onPress={() => {
        for (const query of active) {
          if (query.isFetchNextPageError) void query.fetchNextPage();
          else if (query.isError) void query.refetch();
        }
      }}
    >
      <Text className='text-neutral-400'>
        {t("tmdb.charts_error", { title })}
      </Text>
    </Pressable>
  );
  if (active.some((query) => query.isLoading))
    return (
      <CardRowSkeleton
        kind='portrait'
        count={columns}
        width={posterWidth}
        gap={GAP}
      />
    );
  if (active.some((query) => query.isError && !query.data)) return retry;
  const failed = active.some((query) => query.isFetchNextPageError);
  const loading = active.some((query) => query.isFetching);
  function loadMore() {
    if (loading || failed) return;
    for (const query of next === undefined ? active : [active[next]]) {
      if (query.hasNextPage) void query.fetchNextPage({ cancelRefetch: false });
    }
  }
  const more =
    (genre || minimum !== undefined) && active.some((q) => q.hasNextPage) ? (
      <Pressable accessibilityRole='button' className='p-4' onPress={loadMore}>
        <Text className='text-purple-400'>
          {title} · {t("diskovarr.load_more")}
        </Text>
      </Pressable>
    ) : null;
  const footer = failed ? retry : loading ? <ActivityIndicator /> : more;
  if (!items.length && genre)
    return (
      footer ?? (
        <View className='px-4 py-3 gap-1'>
          <Text className='text-xl font-medium'>{title}</Text>
          <Text className='text-neutral-400'>{t("diskovarr.empty")}</Text>
        </View>
      )
    );
  if (!items.length && minimum !== undefined) return footer;
  return (
    <Row
      posters={posters}
      title={title}
      ranked={weekly}
      grid={grid}
      genre={genre ? chart : undefined}
      items={items}
      all={weekly ? undefined : all}
      loadMore={loadMore}
      footer={footer ?? undefined}
    />
  );
}

export function TmdbContent({
  children,
}: {
  children: (tmdb: Tmdb) => React.ReactNode;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const tmdb = useTmdb();
  const { columns, posterWidth } = usePosterLayout(true);
  if (tmdb.pending)
    return (
      <CardRowSkeleton
        kind='portrait'
        count={columns}
        width={posterWidth}
        gap={GAP}
      />
    );
  if (!tmdb.ready)
    return (
      <Pressable
        className='p-4 gap-2'
        accessibilityRole='button'
        onPress={() => router.push("/settings/plugins/tmdb/page")}
      >
        <Text className='text-neutral-400'>
          {tmdb.storageError
            ? t("tmdb.storage")
            : tmdb.invalid
              ? t("tmdb.invalid")
              : t("tmdb.setup")}
        </Text>
        <Text className='text-purple-400'>{t("tmdb.open")}</Text>
      </Pressable>
    );
  return <>{children(tmdb)}</>;
}

export function Charts({
  filter,
  minimum,
}: {
  filter: Filter;
  minimum?: number;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <TmdbContent>
      {(tmdb) => (
        <View style={{ gap: GAP }}>
          {charts.map((chart) => (
            <ChartRow
              tmdb={tmdb}
              key={chart}
              chart={chart}
              filter={filter}
              minimum={chart === "weekly" ? undefined : minimum}
            />
          ))}
          <Pressable
            accessibilityRole='button'
            className='mx-4 mt-2 py-4 flex-row items-center justify-between border-t border-neutral-800'
            onPress={() =>
              router.push({
                pathname: `/(auth)/(tabs)/${DISCOVER_TAB}/explore-genres`,
              })
            }
          >
            <Text className='text-xl font-medium'>{t("tmdb.explore")}</Text>
            <Ionicons name='chevron-forward' size={18} color='#aaa' />
          </Pressable>
        </View>
      )}
    </TmdbContent>
  );
}
