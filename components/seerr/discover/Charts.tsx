import { useInfiniteQuery } from "@tanstack/react-query";
import axios from "axios";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, View } from "react-native";
import { CardRowSkeleton } from "@/components/cards/CardRowSkeleton";
import { Text } from "@/components/common/Text";
import { GAP, usePosterLayout } from "@/hooks/usePosterLayout";
import type { Kind, PickItem } from "@/utils/diskovarr/model";
import { mergeCharts } from "@/utils/seerr/charts";
import { Row } from "./PosterRow";

const endpoint = process.env.EXPO_PUBLIC_DISCOVER_CHARTS_URL;
const charts = ["weekly", "popular", "top_rated"] as const;
type Chart = (typeof charts)[number];
type Filter = Kind | "all";
type Page = { items: PickItem[]; pages: number };
const sixHours = 6 * 60 * 60 * 1000;

function useChart(chart: Chart, kind: Filter | undefined, language: string) {
  return useInfiniteQuery({
    queryKey: ["search", "charts", endpoint, chart, kind, language],
    enabled: !!kind,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await axios.get<Page>(endpoint!, {
        params: { chart, kind, language, page: pageParam },
        timeout: 12000,
        signal,
      });
      if (!Array.isArray(data?.items)) throw new Error("Invalid chart response");
      return data;
    },
    getNextPageParam: (last, pages) =>
      chart !== "weekly" && pages.length < last.pages
        ? pages.length + 1
        : undefined,
    staleTime: sixHours,
    refetchInterval: chart === "weekly" ? sixHours : false,
    gcTime: sixHours,
    retry: 1,
  });
}

function ChartRow({ chart, filter }: { chart: Chart; filter: Filter }) {
  const { t, i18n } = useTranslation();
  const { columns, posterWidth } = usePosterLayout(true);
  const language = (i18n.resolvedLanguage || i18n.language || "en")
    .replace("_", "-")
    .match(/^[a-z]{2}(?:-[A-Z]{2})?/)?.[0] ?? "en";
  const weekly = chart === "weekly";
  const mixed = filter === "all" && !weekly;
  const first = useChart(chart, mixed ? "movie" : filter, language);
  const second = useChart(chart, mixed ? "tv" : undefined, language);
  const active = mixed ? [first, second] : [first];
  const title = t(`diskovarr.${chart}`);
  const all = useMemo(
    () =>
      mergeCharts(
        first.data?.pages.flatMap((page) => page.items) ?? [],
        second.data?.pages.flatMap((page) => page.items),
      ),
    [first.data, second.data],
  );
  const items = useMemo(() => all.slice(0, weekly ? 10 : 20), [all, weekly]);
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
        {t("diskovarr.charts_error", { title })}
      </Text>
    </Pressable>
  );
  if (active.some((query) => query.isLoading))
    return (
      <CardRowSkeleton kind='portrait' count={columns} width={posterWidth} gap={GAP} />
    );
  if (active.some((query) => query.isError && !query.data)) return retry;
  const failed = active.some((query) => query.isFetchNextPageError);
  const loading = active.some((query) => query.isFetching);
  return (
    <Row
      title={title}
      ranked={weekly}
      items={items}
      all={weekly ? undefined : all}
      loadMore={() => {
        if (loading || failed) return;
        for (const query of active) {
          if (query.hasNextPage) void query.fetchNextPage();
        }
      }}
      footer={failed ? retry : loading ? <ActivityIndicator /> : undefined}
    />
  );
}

export function Charts({ filter }: { filter: Filter }) {
  const { t } = useTranslation();
  if (!endpoint)
    return (
      <Text className='px-4 text-neutral-400'>{t("diskovarr.charts_setup")}</Text>
    );
  return (
    <View style={{ gap: GAP }}>
      {charts.map((chart) => (
        <ChartRow key={chart} chart={chart} filter={filter} />
      ))}
    </View>
  );
}
