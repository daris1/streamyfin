import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { toast } from "sonner-native";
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
  type Pool,
  sections,
  seerrParams,
  type Target,
  visible,
  windowMs,
} from "@/utils/diskovarr/model";

function Row({ title, items }: { title: string; items: PickItem[] }) {
  const router = useRouter();
  const { seerrApi } = useSeerr();
  if (!items.length) return null;
  return (
    <View>
      <Text className='font-bold text-lg mb-2 px-4'>{title}</Text>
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
              className='rounded-xl bg-neutral-900 overflow-hidden w-28 h-44 justify-center'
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
  const dismiss = useMutation({
    networkMode: "always",
    gcTime: 0,
    mutationFn: () => d.client.dismiss(target),
    onSuccess: async () => {
      const queryKey = [...d.feed, "hidden"];
      await d.qc.cancelQueries({ queryKey });
      d.qc.setQueryData<string[]>(queryKey, (old) => [...(old ?? []), id]);
    },
    onError: () => toast.error(t("diskovarr.failed")),
  });
  if (!d.ready || !hidden.data || !taste.data) return null;
  const pool = d.qc.getQueryData<Pool>(d.poolOptions.queryKey);
  const reasons =
    pool &&
    Object.values(pool)
      .flat()
      .find((i: PickItem) => i && keyOf(i) === id)?.reasons;
  const reason = Array.isArray(reasons) ? reasons[0] : undefined;
  const items =
    similar.data?.filter(
      visible(taste.data, [...hidden.data, ...watched, id], "all"),
    ) ?? [];
  return (
    <View style={{ gap: 12, marginVertical: 12 }}>
      {!hidden.data.includes(id) && (
        <>
          {typeof reason === "string" && reason.length > 0 && (
            <View>
              <Text className='font-semibold'>{t("diskovarr.why")}</Text>
              <Text className='text-neutral-400'>{reason}</Text>
            </View>
          )}
          <Pressable
            accessibilityRole='button'
            disabled={dismiss.isPending}
            onPress={() => dismiss.mutate()}
            className='py-3'
          >
            <Text className='text-purple-400'>{t("diskovarr.dismiss")}</Text>
          </Pressable>
        </>
      )}
      <Row title={t("diskovarr.more")} items={items} />
    </View>
  );
}
