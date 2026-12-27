import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Modal, Pressable, View } from "react-native";
import Svg, { Text as RankText } from "react-native-svg";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import useRouter from "@/hooks/useAppRouter";
import { DISCOVER_TAB } from "@/utils/seerr/navigation";
import {
  GAP,
  INSET,
  POSTER_ASPECT_RATIO,
  POSTER_RADIUS,
  usePosterLayout,
} from "@/hooks/usePosterLayout";
import { useDiscoverArtwork } from "@/hooks/useDiscoverArtwork";
import { type Tmdb, useTmdb } from "@/hooks/useTmdb";
import { artworkPaths } from "@/utils/tmdb/artwork";
import { useSeerr } from "@/hooks/useSeerr";
import { keyOf, type PickItem, seerrParams } from "@/utils/diskovarr/model";
import type { Genre } from "@/utils/tmdb/genres";

const GRID_COLUMNS = 3;
const GRID_GAP = 12;

// Keep failures local to this recommendation sample. A refresh or a new
// credential can recover a temporarily unavailable title.
export function useRecommendationPosters(revision: number) {
  const client = useTmdb();
  const scope = `${revision}-${client.version}`;
  const [state, setState] = useState({ scope, ids: new Set<string>() });
  const skip = useCallback(
    (id: string) => {
      setState((old) => {
        if (old.scope === scope && old.ids.has(id)) return old;
        const ids = new Set(old.scope === scope ? old.ids : []);
        ids.add(id);
        return { scope, ids };
      });
    },
    [scope],
  );
  return {
    client,
    skip,
    missing: state.scope === scope ? state.ids : undefined,
  };
}

function Poster({
  item,
  width,
  rank,
  captions,
  client,
  skip,
  seerrApi,
  close,
  router,
}: {
  item: PickItem;
  width: number;
  rank?: number;
  captions: boolean;
  client: Tmdb;
  skip: (id: string) => void;
  seerrApi: ReturnType<typeof useSeerr>["seerrApi"];
  close: () => void;
  router: ReturnType<typeof useRouter>;
}) {
  const { i18n } = useTranslation();
  const params = seerrParams(item);
  const [failed, setFailed] = useState<string[]>([]);
  const primary =
    params.posterPath && !failed.includes(params.posterPath)
      ? params.posterPath
      : undefined;
  const { images, loading } = useDiscoverArtwork(
    client,
    item.mediaType,
    item.tmdbId,
    !primary,
  );
  const language = (i18n?.resolvedLanguage || i18n?.language || "en")
    .split(/[-_]/)[0]
    .toLowerCase();
  const alternatives = useMemo(
    () => (primary ? [] : artworkPaths([language, "en"])(images?.posters)),
    [primary, language, images],
  );
  const posterPath =
    primary || alternatives.find((path) => !failed.includes(path));
  const posterSrc = posterPath
    ? seerrApi?.imageProxy(posterPath, "w342")
    : undefined;
  const id = keyOf(item);
  useEffect(() => {
    if (!loading && !posterPath) skip(id);
  }, [loading, posterPath, skip, id]);

  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={rank ? `${rank}. ${item.title}` : item.title}
      style={{ width: captions ? 112 : width }}
      onPress={() => {
        close();
        router.push({
          pathname: `/(auth)/(tabs)/${DISCOVER_TAB}/seerr/page`,
          params: { ...params, posterPath, posterSrc },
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
        {posterSrc && posterPath ? (
          <Image
            source={{ uri: posterSrc }}
            onError={() => setFailed((old) => [...old, posterPath])}
            contentFit='cover'
            transition={180}
            style={{ width: "100%", height: "100%" }}
          />
        ) : null}
      </View>
      {captions && posterSrc && (
        <Text className='mt-2 text-sm' numberOfLines={2}>
          {item.title}
        </Text>
      )}
    </Pressable>
  );
}

export function Row({
  posters,
  title,
  items,
  all,
  ranked = false,
  genre,
  grid = false,
  loadMore,
  footer,
  captions = false,
}: {
  posters: ReturnType<typeof useRecommendationPosters>;
  title: string;
  items: PickItem[];
  all?: PickItem[];
  ranked?: boolean;
  genre?: Genre;
  grid?: boolean;
  loadMore?: () => void;
  footer?: React.ReactElement;
  captions?: boolean;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const { seerrApi } = useSeerr();
  const { posterWidth } = usePosterLayout(true);
  const { available, columns, insets } = usePosterLayout();
  const gridWidth = (available - (GRID_COLUMNS - 1) * GRID_GAP) / GRID_COLUMNS;
  const [expanded, setExpanded] = useState(false);
  if (!items.length) return null;

  function renderPoster(
    { item }: { item: PickItem },
    width: number,
    rank?: number,
  ) {
    return (
      <Poster
        item={item}
        width={width}
        rank={rank}
        captions={captions}
        client={posters.client}
        skip={posters.skip}
        seerrApi={seerrApi}
        close={() => setExpanded(false)}
        router={router}
      />
    );
  }
  const posterGrid = all && (grid || expanded) && (
    <FlatList
      numColumns={GRID_COLUMNS}
      columnWrapperStyle={{ gap: GRID_GAP }}
      contentContainerStyle={{ gap: GRID_GAP, paddingBottom: INSET }}
      data={all}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={footer}
      keyExtractor={keyOf}
      renderItem={(info) => renderPoster(info, gridWidth)}
    />
  );
  if (grid)
    return (
      <View
        className='flex-1'
        style={{
          paddingLeft: insets.left + INSET,
          paddingRight: insets.right + INSET,
        }}
      >
        {posterGrid}
      </View>
    );

  function openGrid() {
    if (!genre) return setExpanded(true);
    router.push({
      pathname: `/(auth)/(tabs)/${DISCOVER_TAB}/genre-grid`,
      params: {
        id: String(genre.id),
        name: genre.name,
        kind: genre.kinds.length > 1 ? "all" : genre.kinds[0],
      },
    });
  }

  return (
    <View>
      {ranked ? (
        <Text
          accessibilityRole='header'
          className='px-4 py-2 text-xl font-medium'
        >
          {title}
        </Text>
      ) : captions ? (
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
          onPress={openGrid}
        >
          <Text className='text-xl font-medium flex-shrink'>{title}</Text>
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
        initialNumToRender={columns + 1}
        renderItem={(info) => {
          if (!ranked) return renderPoster(info, posterWidth);
          const rank = info.index + 1;
          const width = posterWidth * (rank === 10 ? 1.36 : 0.71);
          return (
            <View className='flex-row items-end'>
              <View style={{ width }}>
                <Svg width={width + 10} height={posterWidth * 1.35}>
                  <RankText
                    x={width + 8}
                    y={posterWidth * 1.29}
                    textAnchor='end'
                    fontWeight='900'
                    fontSize={posterWidth * 1.25}
                    stroke='#aaa'
                    strokeWidth={2}
                    fill='#101010'
                  >
                    {String(rank)}
                  </RankText>
                </Svg>
              </View>
              {renderPoster(info, posterWidth, rank)}
            </View>
          );
        }}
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
            {posterGrid}
          </View>
        </Modal>
      )}
    </View>
  );
}
