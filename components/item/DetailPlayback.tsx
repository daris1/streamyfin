import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useEffect, useState } from "react";
import { View } from "react-native";
import type { SelectedOptions } from "@/components/ItemContent";
import { MediaSourceButton } from "@/components/MediaSourceButton";
import { PlayButton } from "@/components/PlayButton";
import { SyncPlayQueueButton } from "@/components/syncplay/SyncPlayQueueButton";
import useDefaultPlaySettings from "@/hooks/useDefaultPlaySettings";
import {
  type ThemeColors,
  useImageColorsReturn,
} from "@/hooks/useImageColorsReturn";
import { useDownload } from "@/providers/DownloadProvider";
import { useOfflineMode } from "@/providers/OfflineModeProvider";
import { useSettings } from "@/utils/atoms/settings";

export function useDetailPlayback(item?: BaseItemDto | null) {
  const { settings } = useSettings();
  const isOffline = useOfflineMode();
  const { getDownloadedItemById } = useDownload();
  // Local files may contain different tracks from the server version.
  const tracks =
    isOffline && item?.Id
      ? getDownloadedItemById(item.Id)?.userData
      : undefined;
  const {
    defaultAudioIndex,
    defaultBitrate,
    defaultMediaSource,
    defaultSubtitleIndex,
  } = useDefaultPlaySettings(item, settings);
  const [selectedOptions, setSelectedOptions] = useState<SelectedOptions>();

  useEffect(() => {
    setSelectedOptions({
      bitrate: defaultBitrate,
      mediaSource: defaultMediaSource ?? undefined,
      subtitleIndex: tracks?.subtitleStreamIndex ?? defaultSubtitleIndex ?? -1,
      audioIndex: tracks?.audioStreamIndex ?? defaultAudioIndex,
    });
  }, [
    defaultAudioIndex,
    defaultBitrate,
    defaultSubtitleIndex,
    defaultMediaSource,
    tracks,
  ]);

  return { selectedOptions, setSelectedOptions };
}

export function DetailPlayback({
  item,
  playItem = item,
  source,
  colors,
  disabled,
  selectedOptions,
  setSelectedOptions,
}: ReturnType<typeof useDetailPlayback> & {
  item: BaseItemDto;
  playItem?: BaseItemDto;
  source?: BaseItemDto | null;
  colors: ThemeColors;
  disabled?: boolean;
}) {
  const isOffline = useOfflineMode();
  if (!selectedOptions) return null;
  return (
    <View className='flex flex-row px-0 mb-2 justify-between space-x-2'>
      <PlayButton
        selectedOptions={selectedOptions}
        item={playItem}
        colors={colors}
        disabled={disabled}
      />
      <View className='w-1' />
      <SyncPlayQueueButton
        items={[item]}
        color={colors.primary}
        iconColor={colors.text}
        trailingGap={12}
      />
      {!isOffline && (
        <MediaSourceButton
          selectedOptions={selectedOptions}
          setSelectedOptions={setSelectedOptions}
          item={source}
          colors={colors}
        />
      )}
    </View>
  );
}

export function SeriesPlayback({ episode }: { episode: BaseItemDto }) {
  const playback = useDetailPlayback(episode);
  const colors = useImageColorsReturn({ item: episode });
  return (
    <View className='px-4'>
      <DetailPlayback
        {...playback}
        item={episode}
        source={episode}
        colors={colors}
      />
    </View>
  );
}
