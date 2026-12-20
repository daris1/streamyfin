import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { Segments } from "@/components/search/SearchTabButtons";
import useRouter from "@/hooks/useAppRouter";
import {
  useDiskovarr,
  useHidden,
  useHistory,
  useSimilar,
  useTaste,
} from "@/hooks/useDiskovarr";
import { useSeerr } from "@/hooks/useSeerr";
import {
  type Kind,
  keyOf,
  type PickItem,
  sections,
  seerrParams,
  type Target,
  visible,
  windowMs,
} from "@/utils/diskovarr/model";

function Row({
  title,
  items,
  captions = false,
}: {
  title: string;
  items: PickItem[];
  captions?: boolean;
}) {
  const router = useRouter();
  const { seerrApi } = useSeerr();
  if (!items.length) return null;
  return (
    <View>
      {captions ? (
        <View className='mx-4 border-t border-neutral-800 pt-5 mb-3'>
          <Text className='text-2xl'>{title}</Text>
        </View>
      ) : (
        <Text className='font-bold text-lg mb-2 px-4'>{title}</Text>
      )}
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={items}
        keyExtractor={keyOf}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
        renderItem={({ item }) => {
          const params = seerrParams(item);
          const posterSrc = params.posterPath
            ? seerrApi?.imageProxy(params.posterPath, "w342")
            : undefined;
          return (
            <Pressable
              accessibilityRole='button'
              accessibilityLabel={item.title}
              onPress={() =>
                router.push({
                  pathname: "/(auth)/(tabs)/(search)/seerr/page",
                  params: { ...params, posterSrc },
                })
              }
              className='w-28'
            >
              <View
                className='rounded-xl bg-neutral-900 overflow-hidden justify-center'
                style={captions ? { aspectRatio: 2 / 3 } : { height: 176 }}
              >
                {posterSrc ? (
                  <Image
                    source={{ uri: posterSrc }}
                    contentFit='cover'
                    style={{ width: "100%", height: "100%" }}
                  />
                ) : (
                  <Text className='px-2 text-center'>{item.title}</Text>
                )}
              </View>
              {captions && posterSrc && (
                <Text className='mt-2 text-sm' numberOfLines={2}>
                  {item.title}
                </Text>
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}
export function Connect() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole='button'
      className='p-4'
      onPress={() => router.push("/settings/plugins/diskovarr/page")}
    >
      <Text className='text-purple-400'>{t("diskovarr.connect")}</Text>
    </Pressable>
  );
}
const filters = ["all", "movie", "tv"] as const;
export function DiskovarrFeed() {
  const d = useDiskovarr();
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Kind | "all">("all");
  const pool = useQuery({
    ...d.poolOptions,
    enabled: d.ready,
    refetchInterval: (q) =>
      q.state.data === null && q.state.dataUpdateCount < 4 && !q.state.error
        ? 5000
        : windowMs,
  });
  const taste = useTaste(d);
  const hidden = useHidden(d);
  const { seed, watched } = useHistory(d, filter);
  const similar = useSimilar(d, seed);
  if (!d.ready)
    return d.session.isLoading ? <ActivityIndicator /> : <Connect />;
  if (pool.isError || taste.isError || hidden.isError)
    return (
      <View>
        <Text className='px-4 text-neutral-400'>
          {t("diskovarr.unavailable")}
        </Text>
        <Connect />
      </View>
    );
  if (!pool.data || !taste.data || !hidden.data)
    return pool.data === null ? (
      <Pressable className='px-4' onPress={() => pool.refetch()}>
        <Text className='text-neutral-400'>{t("diskovarr.building")}</Text>
      </Pressable>
    ) : (
      <ActivityIndicator />
    );
  const rows = sections(
    pool.data,
    similar.data ?? [],
    taste.data,
    [...hidden.data, ...watched],
    filter,
  );
  return (
    <View style={{ gap: 20 }}>
      <View className='px-4'>
        <Segments
          labels={[t("diskovarr.all"), t("search.movies"), t("search.series")]}
          index={filters.indexOf(filter)}
          select={(i) => setFilter(filters[i])}
        />
      </View>
      <Row title={t("diskovarr.for_you")} items={rows.best} />
      {seed && (
        <Row
          title={t("diskovarr.watched", { title: seed.title })}
          items={rows.watched}
        />
      )}
      {!!rows.grouped.length && (
        <Text className='px-4 text-xl font-bold'>{t("diskovarr.explore")}</Text>
      )}
      {rows.grouped.map((row) => (
        <Row key={row.genre} title={row.genre} items={row.items} />
      ))}
      {!rows.best.length && !rows.watched.length && (
        <Text className='px-4 text-neutral-400'>{t("diskovarr.empty")}</Text>
      )}
    </View>
  );
}

export function DiskovarrDetails({ target }: { target: Target }) {
  const d = useDiskovarr();
  const { t } = useTranslation();
  const similar = useSimilar(d, target);
  const hidden = useHidden(d);
  const taste = useTaste(d);
  const { watched } = useHistory(d, "all");
  const id = keyOf(target);
  // Observe a feed refresh without starting a pool request from a detail page.
  const pool = useQuery({
    ...d.poolOptions,
    enabled: false,
    refetchInterval: false,
  });
  if (
    !d.ready ||
    !hidden.data ||
    !taste.data ||
    hidden.isError ||
    taste.isError
  )
    return null;

  function reasonFor(items: PickItem[]) {
    for (const item of items) {
      if (!item || keyOf(item) !== id || !Array.isArray(item.reasons)) continue;
      const reason = item.reasons.find(
        (r) => typeof r === "string" && r.trim(),
      );
      if (reason) return reason.trim();
    }
  }

  let reason: string | undefined;
  if (!hidden.data.includes(id)) {
    if (pool.data) reason = reasonFor(Object.values(pool.data).flat());
    // A poster opened from a similar row may only have a reason in that row.
    if (!reason) {
      for (const [, row] of d.qc.getQueriesData<PickItem[]>({
        queryKey: [...d.feed, "similar"],
      })) {
        if (row) reason = reasonFor(row);
        if (reason) break;
      }
    }
  }
  const items =
    similar.data?.filter(
      visible(taste.data, [...hidden.data, ...watched, id], "all"),
    ) ?? [];
  if (!reason && !items.length) return null;
  return (
    <View style={{ gap: 22, marginTop: 16 }}>
      {reason && (
        <View
          className='mx-4 rounded-2xl p-4'
          style={{ backgroundColor: "#18141f", gap: 10 }}
        >
          <View className='flex-row items-center' style={{ gap: 8 }}>
            <Ionicons name='sparkles-outline' color='#c4a5fa' size={17} />
            <Text className='text-base text-purple-300'>
              {t("diskovarr.why")}
            </Text>
          </View>
          <Text className='text-neutral-300 text-base'>{reason}</Text>
        </View>
      )}
      <Row title={t("diskovarr.more")} items={items} captions />
    </View>
  );
}
