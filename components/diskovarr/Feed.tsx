import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Modal, Pressable, StyleSheet, View } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { LibraryTabs } from "@/components/library/LibraryTabs";
import { CardRowSkeleton } from "@/components/cards/CardRowSkeleton";
import {
  GAP,
  INSET,
  POSTER_ASPECT_RATIO,
  POSTER_RADIUS,
  usePosterLayout,
} from "@/hooks/usePosterLayout";
import { VIDEO_VIEWS, type VideoView } from "@/utils/library/libraryItemsQuery";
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
  all,
  genre = false,
  captions = false,
}: {
  title: string;
  items: PickItem[];
  all?: PickItem[];
  genre?: boolean;
  captions?: boolean;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const { seerrApi } = useSeerr();
  const { posterWidth } = usePosterLayout(true);
  const { posterWidth: gridWidth, columns, insets } = usePosterLayout();
  const [expanded, setExpanded] = useState(false);
  if (!items.length) return null;

  function renderPoster({ item }: { item: PickItem }, width: number) {
    const params = seerrParams(item);
    const posterSrc = params.posterPath
      ? seerrApi?.imageProxy(params.posterPath, "w342")
      : undefined;
    return (
      <Pressable
        accessibilityRole='button'
        accessibilityLabel={item.title}
        style={{ width: captions ? 112 : width }}
        onPress={() => {
          setExpanded(false);
          router.push({
            pathname: "/(auth)/(tabs)/(search)/seerr/page",
            params: { ...params, posterSrc },
          });
        }}
      >
        <View
          className='bg-neutral-900 overflow-hidden justify-center'
          style={{
            aspectRatio: POSTER_ASPECT_RATIO,
            borderRadius: captions ? 12 : POSTER_RADIUS,
          }}
        >
          {posterSrc ? (
            <Image
              source={{ uri: posterSrc }}
              contentFit='cover'
              transition={180}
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
  }
  return (
    <View>
      {captions ? (
        <View className='mx-4 border-t border-neutral-800 pt-5 mb-3'>
          <Text className='text-2xl'>{title}</Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole='button'
          accessibilityLabel={`${title}, ${t("common.seeAll")}`}
          className='px-4 flex-row items-center justify-between'
          style={{ minHeight: 44 }}
          hitSlop={{ top: 4 }}
          onPress={() => setExpanded(true)}
        >
          <Text
            className={
              genre
                ? "text-lg font-medium flex-shrink"
                : "text-xl font-medium flex-shrink"
            }
          >
            {title}
          </Text>
          <Ionicons name='chevron-forward' size={18} color='#aaa' />
        </Pressable>
      )}
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={items}
        keyExtractor={keyOf}
        contentContainerStyle={{
          paddingHorizontal: INSET,
          gap: captions ? 10 : GAP,
        }}
        renderItem={(info) => renderPoster(info, posterWidth)}
      />
      {expanded && all && (
        <Modal animationType='slide' onRequestClose={() => setExpanded(false)}>
          <View
            className='flex-1 bg-black'
            style={{
              paddingTop: insets.top,
              paddingLeft: insets.left + INSET,
              paddingRight: insets.right + INSET,
              paddingBottom: insets.bottom,
            }}
          >
            <View className='flex-row items-center justify-between py-3'>
              <Text className='flex-1 text-xl font-medium'>{title}</Text>
              <Pressable
                accessibilityRole='button'
                accessibilityLabel={t("common.close")}
                hitSlop={10}
                onPress={() => setExpanded(false)}
              >
                <Ionicons name='close' color='white' size={26} />
              </Pressable>
            </View>
            <FlatList
              key={columns}
              numColumns={columns}
              columnWrapperStyle={{ gap: GAP }}
              contentContainerStyle={{ gap: GAP }}
              data={all}
              keyExtractor={keyOf}
              renderItem={(info) => renderPoster(info, gridWidth)}
            />
          </View>
        </Modal>
      )}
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
const filters = { all: "all", movies: "movie", series: "tv" } as const;
export function DiskovarrFeed() {
  const d = useDiskovarr();
  const { t } = useTranslation();
  const { posterWidth, columns } = usePosterLayout(true);
  const [view, setView] = useState<VideoView>("all");
  const filter = filters[view];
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
  const rows = useMemo(() => {
    if (!pool.data || !taste.data || !hidden.data) return null;
    return sections(
      pool.data,
      similar.data ?? [],
      taste.data,
      [...hidden.data, ...watched],
      filter,
    );
  }, [pool.data, similar.data, taste.data, hidden.data, watched, filter]);
  const skeleton = (
    <CardRowSkeleton
      kind='portrait'
      count={columns}
      width={posterWidth}
      gap={GAP}
    />
  );
  if (!d.ready) return d.session.isLoading ? skeleton : <Connect />;
  if (pool.isError || taste.isError || hidden.isError)
    return (
      <View>
        <Text className='px-4 text-neutral-400'>
          {t("diskovarr.unavailable")}
        </Text>
        <Connect />
      </View>
    );
  if (!rows)
    return pool.data === null ? (
      <Pressable className='px-4' onPress={() => pool.refetch()}>
        <Text className='text-neutral-400'>{t("diskovarr.building")}</Text>
      </Pressable>
    ) : (
      skeleton
    );
  return (
    <View style={{ gap: GAP }}>
      <LibraryTabs tabs={VIDEO_VIEWS} activeTab={view} onSelect={setView} />
      <Row
        key={view}
        title={t("diskovarr.for_you")}
        items={rows.best}
        all={rows.ranked}
      />
      {seed && (
        <Row
          title={t("diskovarr.watched", { title: seed.title })}
          key={keyOf(seed)}
          items={rows.watched}
          all={rows.related}
        />
      )}
      {!!rows.grouped.length && (
        <View
          className='border-neutral-800'
          style={{
            marginHorizontal: INSET,
            marginTop: GAP,
            borderTopWidth: StyleSheet.hairlineWidth,
            paddingTop: INSET,
          }}
        >
          <Text accessibilityRole='header' className='text-2xl font-bold'>
            {t("diskovarr.explore")}
          </Text>
        </View>
      )}
      {rows.grouped.map((row) => (
        <Row
          key={`${view}-${row.genre}`}
          genre
          title={row.genre}
          items={row.items}
          all={row.all}
        />
      ))}
      {!rows.best.length && !rows.watched.length && (
        <Text className='px-4 text-neutral-400'>{t("diskovarr.empty")}</Text>
      )}
    </View>
  );
}

export function DiskovarrDetails({
  target,
  diskovarr: d,
}: {
  target: Target;
  diskovarr: ReturnType<typeof useDiskovarr>;
}) {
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
