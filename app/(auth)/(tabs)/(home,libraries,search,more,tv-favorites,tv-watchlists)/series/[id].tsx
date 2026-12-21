import { useLocalSearchParams, useNavigation } from "expo-router";
import { useAtom } from "jotai";
import type React from "react";
import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Platform, useWindowDimensions, View } from "react-native";
import { AddToFavorites } from "@/components/AddToFavorites";
import { OutputButton } from "@/components/cast/OutputButton";
import {
  HeaderButton,
  HeaderButtonGroup,
} from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { SeriesPlayback } from "@/components/item/DetailPlayback";
import { useDetailCover } from "@/hooks/useDetailCover";
import { DetailActions } from "@/components/item/DetailActions";
import { ItemCredits } from "@/components/item/ItemCredits";
import { ParallaxScrollView } from "@/components/ParallaxPage";

import { NextUp } from "@/components/series/NextUp";
import {
  SeasonPicker,
  seasonIndexAtom,
} from "@/components/series/SeasonPicker";
import { SeriesHeader } from "@/components/series/SeriesHeader";
import { TVSeriesPage } from "@/components/series/TVSeriesPage";
import { useSeriesQueries } from "@/components/series/useSeriesQueries";
import { LOGO_HEIGHT } from "@/constants/Images";
import { useLeaveWhenGone } from "@/hooks/useLeaveWhenGone";
import { playableQueueItems, useShuffleQueue } from "@/hooks/useShuffleQueue";
import { apiAtom } from "@/providers/JellyfinProvider";
import { OfflineModeProvider } from "@/providers/OfflineModeProvider";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { storage } from "@/utils/mmkv";
import { getSeriesPlaybackTarget } from "@/utils/seriesPlaybackTarget";

// Height of the backdrop header, in layout points.
const HEADER_HEIGHT = 400;

const page: React.FC = () => {
  const cover = useDetailCover();
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const params = useLocalSearchParams();
  const {
    id: seriesId,
    seasonIndex,
    offline: offlineParam,
  } = params as {
    id: string;
    seasonIndex?: string;
    offline?: string;
  };

  const isOffline = offlineParam === "true";
  const [, setSeasonIndexState] = useAtom(seasonIndexAtom);
  const processedSeasonRequest = useRef<string | null>(null);
  const requestedSeasonIndex = useMemo(() => {
    if (seasonIndex === undefined) return undefined;
    const requested = Number(seasonIndex);
    return Number.isFinite(requested) ? requested : undefined;
  }, [seasonIndex]);

  const [api] = useAtom(apiAtom);
  const { startShuffle } = useShuffleQueue();

  // The series and its episodes, from the server or, offline, from the
  // downloads. Covered by components/series/useSeriesQueries.test.tsx.
  const { item, allEpisodes, isLoading } = useSeriesQueries(
    seriesId,
    isOffline,
  );

  // Offline, the series is nothing but its downloaded episodes, so the series
  // query answers null once the last one is deleted. There is nothing left to
  // show here: go back to the downloads instead of leaving an empty screen.
  useLeaveWhenGone(isOffline && item === null);

  // For offline mode, use stored base64 image
  const base64Image = useMemo(() => {
    if (isOffline) {
      return storage.getString(seriesId);
    }
    return null;
  }, [isOffline, seriesId]);

  const backdropUrl = useMemo(() => {
    if (isOffline && base64Image) {
      return `data:image/jpeg;base64,${base64Image}`;
    }
    return getItemImageUrl(api, item, "backdrop", {
      width: windowWidth,
      height: HEADER_HEIGHT,
    });
  }, [isOffline, base64Image, api, item, windowWidth]);

  const logoUrl = useMemo(() => {
    if (isOffline) {
      return null; // No logo in offline mode
    }
    return getItemImageUrl(api, item, "logo", {
      height: LOGO_HEIGHT,
    });
  }, [isOffline, api, item]);

  useEffect(() => {
    if (requestedSeasonIndex === undefined) {
      processedSeasonRequest.current = null;
      return;
    }
    if (allEpisodes === undefined) return;

    const requestKey = `${seriesId}:${requestedSeasonIndex}`;
    if (processedSeasonRequest.current === requestKey) return;
    processedSeasonRequest.current = requestKey;

    const seasonExists = allEpisodes.some(
      (episode) => episode.ParentIndexNumber === requestedSeasonIndex,
    );
    if (!seasonExists) return;

    setSeasonIndexState((state) => {
      if (state[seriesId] === requestedSeasonIndex) return state;
      return { ...state, [seriesId]: requestedSeasonIndex };
    });
  }, [allEpisodes, requestedSeasonIndex, seriesId, setSeasonIndexState]);

  const initialSeasonIndex = useMemo(() => {
    if (requestedSeasonIndex !== undefined) return requestedSeasonIndex;
    return (
      getSeriesPlaybackTarget(allEpisodes ?? [])?.ParentIndexNumber ?? undefined
    );
  }, [allEpisodes, requestedSeasonIndex]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        isOffline ? null : (
          <HeaderButtonGroup>
            {Platform.isTV ? (
              !isLoading && item && allEpisodes?.length ? (
                <AddToFavorites item={item} />
              ) : null
            ) : (
              <OutputButton offline={isOffline} />
            )}
          </HeaderButtonGroup>
        ),
    });
  }, [navigation, allEpisodes, isLoading, item, isOffline]);

  if (!item) return null;

  // TV version
  if (Platform.isTV) {
    return (
      <OfflineModeProvider isOffline={isOffline}>
        <TVSeriesPage
          item={item}
          allEpisodes={allEpisodes}
          isLoading={isLoading}
          initialSeasonIndex={initialSeasonIndex}
        />
      </OfflineModeProvider>
    );
  }

  // Counted the way the queue is built: a series of placeholders for
  // missing episodes has nothing to shuffle, and one episode is no shuffle.
  const playable = playableQueueItems(allEpisodes ?? []);
  const target = getSeriesPlaybackTarget(playable);
  const shuffleButton =
    allEpisodes && playable.length > 1 ? (
      <HeaderButton
        onPress={() => startShuffle(allEpisodes, { isOffline })}
        accessibilityRole='button'
        accessibilityLabel={t("player.shuffle")}
      >
        <HeaderIcon name='shuffle' />
      </HeaderButton>
    ) : null;

  return (
    <OfflineModeProvider isOffline={isOffline}>
      <ParallaxScrollView
        headerHeight={cover.headerHeight}
        artworkHeight={HEADER_HEIGHT}
        logoHeight={cover.logoHeight}
        headerImage={
          backdropUrl ? (
            <Image
              source={{
                uri: backdropUrl,
              }}
              contentFit='cover'
              contentPosition='bottom'
              style={{
                width: "100%",
                height: "100%",
              }}
            />
          ) : (
            <View
              style={{
                width: "100%",
                height: "100%",
                backgroundColor: "#1a1a1a",
              }}
            />
          )
        }
        logo={
          logoUrl ? (
            <Image
              source={{
                uri: logoUrl,
              }}
              style={{
                height: cover.logoHeight,
                width: "100%",
              }}
              contentFit='contain'
            />
          ) : undefined
        }
      >
        <View className='flex flex-col'>
          <View className='pt-4' onLayout={cover.measureActions}>
            <SeriesHeader item={item}>{shuffleButton}</SeriesHeader>
            {target && <SeriesPlayback key={target.Id} episode={target} />}
            {!isOffline && !isLoading && (
              <DetailActions
                item={item}
                download={allEpisodes?.length ? allEpisodes : null}
              />
            )}
          </View>
          {!isOffline && (
            <View className='mb-4'>
              <NextUp seriesId={seriesId} />
            </View>
          )}
          <View className='px-4 mb-4'>
            <Text>{item.Overview}</Text>
            <ItemCredits people={item.People} className='mt-4' />
          </View>
          {allEpisodes !== undefined && (
            <SeasonPicker item={item} initialSeasonIndex={initialSeasonIndex} />
          )}
        </View>
      </ParallaxScrollView>
    </OfflineModeProvider>
  );
};

export default page;
