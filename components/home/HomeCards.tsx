import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { FlashList } from "@shopify/flash-list";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { CardArtwork } from "@/components/cards/CardArtwork";
import type { CardData } from "@/components/cards/CardData";
import { useItemCardBehavior } from "@/components/cards/useItemCardBehavior";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { usePlayMedia } from "@/hooks/usePlayMedia";
import {
  GAP,
  GRID_COLUMNS,
  GRID_GAP,
  INSET,
  POSTER_ASPECT_RATIO,
  POSTER_RADIUS,
  usePosterLayout,
} from "@/hooks/usePosterLayout";
import { useSettings } from "@/utils/atoms/settings";
import { formatTimeLeft } from "@/utils/audiobooks/format";

const RESUME_FOOTER_HEIGHT = 56;

interface Props {
  title: string;
  items: BaseItemDto[];
  onResume?: (item: BaseItemDto) => void;
  grid?: boolean;
  largePosters?: boolean;
  loading: boolean;
  loadingMore?: boolean;
  onEndReached?: () => void;
  onPressSeeAll?: () => void;
}

export function ContinueWatching(props: Props) {
  const play = usePlayMedia();
  const start = useCallback(
    (item: BaseItemDto) => {
      if (item.Id)
        void play(
          {
            itemId: item.Id,
            offline: false,
            playbackPositionTicks:
              item.UserData?.PlaybackPositionTicks ?? undefined,
          },
          { item },
        );
    },
    [play],
  );
  return <HomeCards {...props} onResume={start} />;
}

export function HomeCards({
  title,
  items,
  onResume,
  grid,
  largePosters,
  loading,
  loadingMore,
  onEndReached,
  onPressSeeAll,
}: Props) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const resume = !!onResume;
  const { insets, available, columns, posterWidth, gridWidth } =
    usePosterLayout(largePosters);
  const width = resume
    ? Math.min(
        settings.showHeroCarousel === false ? 124 : 294,
        Math.round(available * 0.59),
      )
    : grid
      ? gridWidth
      : posterWidth;
  const height = resume ? width * (9 / 16) : width / POSTER_ASPECT_RATIO;
  const { cards, handlePress, handleLongPress, actionSheet } =
    useItemCardBehavior({
      items,
      kind: resume ? "wide" : "portrait",
      cardWidth: width,
      showParentTitle: true,
      useEpisodePoster: settings.useEpisodeImagesForNextUp,
      onPressItem: onResume,
      enableActionSheet: true,
    });
  const displayCards = useMemo(
    () =>
      !resume
        ? cards
        : cards.map((card, index) => {
            const item = items[index];
            const duration = item.RunTimeTicks ?? 0;
            const position =
              item.UserData?.PlaybackPositionTicks ??
              duration * (card.progress ?? 0);
            return {
              ...card,
              progress:
                duration > 0
                  ? Math.min(1, Math.max(0, position / duration))
                  : card.progress,
              subtitle:
                item.Type === "Movie"
                  ? duration
                    ? formatTimeLeft((duration - position) / 10_000_000, t)
                    : null
                  : card.subtitle,
            };
          }),
    [cards, items, resume, t],
  );

  const renderItem = useCallback(
    ({ item }: { item: CardData }) => (
      <TouchableOpacity
        accessibilityRole='button'
        accessibilityLabel={
          resume
            ? [item.title, item.subtitle].filter(Boolean).join(", ")
            : item.title
        }
        activeOpacity={0.72}
        onPress={() => handlePress(item.id)}
        onLongPress={() => handleLongPress?.(item.id)}
        style={{
          width,
          marginRight: grid ? 0 : GAP,
          marginBottom: grid ? GRID_GAP : 0,
          borderRadius: resume ? 12 : POSTER_RADIUS,
          overflow: "hidden",
          backgroundColor: "#161616",
        }}
      >
        <CardArtwork
          card={{ id: item.id, title: item.title, imageUrl: item.imageUrl }}
          width={width}
          height={height}
          cornerRadius={0}
        />
        {resume && (
          <View
            className='px-2 py-1.5 justify-between'
            style={{ height: RESUME_FOOTER_HEIGHT }}
          >
            <Text numberOfLines={1} className='text-sm font-medium'>
              {item.title}
            </Text>
            <Text
              numberOfLines={1}
              className='text-[11px] leading-4 text-neutral-400'
            >
              {item.subtitle}
            </Text>
            <View className='mt-1 h-[2px] rounded-full bg-neutral-700'>
              <View
                style={{
                  height: "100%",
                  borderRadius: 2,
                  backgroundColor: Colors.primary,
                  width: `${(item.progress ?? 0) * 100}%`,
                }}
              />
            </View>
          </View>
        )}
      </TouchableOpacity>
    ),
    [width, height, resume, grid, handlePress, handleLongPress],
  );

  if (!loading && !cards.length && !grid) return null;
  const placeholderCount = resume ? 2 : grid ? GRID_COLUMNS : columns;
  const placeholder = {
    width,
    height: height + (resume ? RESUME_FOOTER_HEIGHT : 0),
    borderRadius: 8,
    backgroundColor: "#191919",
  };
  return (
    <View
      style={
        grid
          ? {
              flex: 1,
              backgroundColor: "#000",
              paddingLeft: insets.left,
              paddingRight: insets.right,
            }
          : { marginBottom: resume || largePosters ? GAP : 12 }
      }
    >
      {!grid && (
        <TouchableOpacity
          disabled={!onPressSeeAll || loading}
          accessibilityRole={onPressSeeAll ? "button" : "header"}
          accessibilityLabel={
            onPressSeeAll ? `${title}, ${t("common.seeAll")}` : title
          }
          onPress={onPressSeeAll}
          className='px-4 flex-row items-center justify-between'
          style={{ minHeight: resume || largePosters ? 44 : 48 }}
        >
          <Text className='text-xl font-medium'>{title}</Text>
          {onPressSeeAll && (
            <Ionicons name='chevron-forward' size={18} color='#aaa' />
          )}
        </TouchableOpacity>
      )}
      {loading ? (
        <View
          style={{
            flexDirection: "row",
            gap: grid ? GRID_GAP : GAP,
            paddingHorizontal: INSET,
          }}
        >
          {Array.from({ length: placeholderCount }, (_, i) => (
            <View key={i} style={placeholder} />
          ))}
        </View>
      ) : (
        <View style={grid ? { flex: 1 } : { height: placeholder.height }}>
          <FlashList
            key={grid ? "grid" : "row"}
            horizontal={!grid}
            numColumns={grid ? GRID_COLUMNS : undefined}
            showsHorizontalScrollIndicator={false}
            data={displayCards}
            renderItem={renderItem}
            keyExtractor={(card) => card.id}
            contentContainerStyle={{
              paddingLeft: INSET,
              // FlashList divides the inner width equally, including each
              // column's trailing gap. Keep the last poster at the same inset.
              paddingRight: grid ? INSET - GRID_GAP : INSET,
              paddingVertical: grid ? GRID_GAP : 0,
            }}
            snapToInterval={resume ? width + GAP : undefined}
            decelerationRate={resume ? "fast" : "normal"}
            onEndReached={onEndReached}
            onEndReachedThreshold={0.5}
            ListFooterComponent={
              loadingMore ? <View style={placeholder} /> : null
            }
            ListEmptyComponent={grid ? <Text>{t("home.no_items")}</Text> : null}
          />
        </View>
      )}
      {actionSheet}
    </View>
  );
}
