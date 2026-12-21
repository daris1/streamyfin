import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Row } from "@/components/seerr/discover/PosterRow";
import { Text } from "@/components/common/Text";
import { CardRowSkeleton } from "@/components/cards/CardRowSkeleton";
import { GAP, INSET, usePosterLayout } from "@/hooks/usePosterLayout";
import useRouter from "@/hooks/useAppRouter";
import {
  useDiskovarr,
  useHidden,
  useHistory,
  useSimilar,
  useTaste,
} from "@/hooks/useDiskovarr";
import {
  keyOf,
  type Kind,
  type PickItem,
  sections,
  type Target,
  visible,
  windowMs,
} from "@/utils/diskovarr/model";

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
export function DiskovarrFeed({ filter }: { filter: Kind | "all" }) {
  const d = useDiskovarr();
  const { t } = useTranslation();
  const { posterWidth, columns } = usePosterLayout(true);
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
      <Row
        key={filter}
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
      {!!rows.grouped.length && <Genres filter={filter} groups={rows.grouped} />}
      {!rows.best.length && !rows.watched.length && (
        <Text className='px-4 text-neutral-400'>{t("diskovarr.empty")}</Text>
      )}
    </View>
  );
}

function Genres({
  filter,
  groups,
}: {
  filter: Kind | "all";
  groups: ReturnType<typeof sections>["grouped"];
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole='button'
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((open) => !open)}
        className='border-neutral-800 flex-row items-center justify-between'
        style={{
          marginHorizontal: INSET,
          marginTop: GAP,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingVertical: INSET,
        }}
      >
        <Text className='text-2xl font-bold flex-shrink'>
          {t("diskovarr.explore")}
        </Text>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color='#aaa'
        />
      </Pressable>
      {expanded && (
        <Animated.View entering={FadeInDown.duration(180)} style={{ gap: GAP }}>
          {groups.map((row) => (
            <Row
              key={`${filter}-${row.genre}`}
              genre
              title={row.genre}
              items={row.items}
              all={row.all}
            />
          ))}
        </Animated.View>
      )}
    </>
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
