import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Modal, Pressable, View } from "react-native";
import Svg, { Text as RankText } from "react-native-svg";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import useRouter from "@/hooks/useAppRouter";
import { GAP, INSET, POSTER_ASPECT_RATIO, POSTER_RADIUS, usePosterLayout } from "@/hooks/usePosterLayout";
import { useSeerr } from "@/hooks/useSeerr";
import { keyOf, type PickItem, seerrParams } from "@/utils/diskovarr/model";

export function Row({
  title,
  items,
  all,
  ranked = false,
  loadMore,
  footer,
  genre = false,
  captions = false,
}: {
  title: string;
  items: PickItem[];
  all?: PickItem[];
  ranked?: boolean;
  loadMore?: () => void;
  footer?: React.ReactElement;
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

  function renderPoster({ item }: { item: PickItem }, width: number, rank?: number) {
    const params = seerrParams(item);
    const posterSrc = params.posterPath
      ? seerrApi?.imageProxy(params.posterPath, "w342")
      : undefined;
    return (
      <Pressable
        accessibilityRole='button'
        accessibilityLabel={rank ? `${rank}. ${item.title}` : item.title}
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
      {ranked ? (
        <Text accessibilityRole='header' className='px-4 py-2 text-xl font-medium'>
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
            <FlatList
              key={columns}
              numColumns={columns}
              columnWrapperStyle={{ gap: GAP }}
              contentContainerStyle={{ gap: GAP }}
              data={all}
              onEndReached={loadMore}
              onEndReachedThreshold={0.5}
              ListFooterComponent={footer}
              keyExtractor={keyOf}
              renderItem={(info) => renderPoster(info, gridWidth)}
            />
          </View>
        </Modal>
      )}
    </View>
  );
}
