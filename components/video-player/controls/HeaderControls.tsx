import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import { type FC } from "react";
import { useTranslation } from "react-i18next";
import { Platform, TouchableOpacity, View } from "react-native";
import useRouter from "@/hooks/useAppRouter";
import { useControlsSafeAreaInsets } from "@/hooks/useControlsSafeAreaInsets";
import { useHaptic } from "@/hooks/useHaptic";
import { HEADER_LAYOUT, ICON_SIZES } from "./constants";
import DropdownView, { menuRowSize } from "./dropdown/DropdownView";
import { PlaybackSpeedScope } from "./utils/playback-speed-settings";
import { shouldShowPlayerMenu } from "./utils/shouldShowPlayerMenu";
import { type AspectRatio } from "./VideoScalingModeSelector";
import { ZoomToggle } from "./ZoomToggle";

interface HeaderControlsProps {
  item: BaseItemDto;
  showControls: boolean;
  startPictureInPicture?: () => Promise<void>;
  switchOnEpisodeMode: () => void;
  goToPreviousItem: () => void;
  goToNextItem: (options: { isAutoPlay?: boolean }) => void;
  previousItem?: BaseItemDto | null;
  nextItem?: BaseItemDto | null;
  aspectRatio?: AspectRatio;
  isZoomedToFill?: boolean;
  onZoomToggle?: () => void;
  // Playback speed props
  playbackSpeed?: number;
  setPlaybackSpeed?: (speed: number, scope: PlaybackSpeedScope) => void;
  subtitleDelay?: number;
  onSubtitleDelayChange?: (seconds: number) => void;
  // Technical info props
  showTechnicalInfo?: boolean;
  onToggleTechnicalInfo?: () => void;
}

export const HeaderControls: FC<HeaderControlsProps> = ({
  item,
  showControls,
  startPictureInPicture,
  switchOnEpisodeMode,
  goToPreviousItem,
  goToNextItem,
  previousItem,
  nextItem,
  aspectRatio: _aspectRatio = "default",
  isZoomedToFill = false,
  onZoomToggle,
  playbackSpeed = 1.0,
  setPlaybackSpeed,
  subtitleDelay = 0,
  onSubtitleDelayChange,
  showTechnicalInfo = false,
  onToggleTechnicalInfo,
}) => {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useControlsSafeAreaInsets();
  const lightHapticFeedback = useHaptic("light");

  const onClose = async () => {
    lightHapticFeedback();
    router.back();
  };

  const showMenu = shouldShowPlayerMenu({ isTV: Platform.isTV });
  return (
    <>
      <View
        style={[
          {
            position: "absolute",
            top: insets.top,
            left: insets.left,
            right: insets.right,
            padding: HEADER_LAYOUT.CONTAINER_PADDING,
          },
        ]}
        pointerEvents={showControls ? "box-none" : "none"}
        className='flex flex-row flex-wrap justify-between'
      >
        {/* Reserve the quick buttons’ space so episode controls wrap on narrow screens. */}
        {showMenu && <View pointerEvents='none' style={menuRowSize} />}
        <View className='flex flex-row items-center flex-wrap ml-auto'>
          {!Platform.isTV && startPictureInPicture && (
            <TouchableOpacity
              onPress={startPictureInPicture}
              className='aspect-square flex flex-col rounded-xl items-center justify-center p-2'
            >
              <MaterialIcons
                name='picture-in-picture'
                size={ICON_SIZES.HEADER}
                color='white'
              />
            </TouchableOpacity>
          )}
          {item?.Type === "Episode" && (
            <TouchableOpacity
              onPress={switchOnEpisodeMode}
              className='aspect-square flex flex-col rounded-xl items-center justify-center p-2'
            >
              <Ionicons name='list' size={ICON_SIZES.HEADER} color='white' />
            </TouchableOpacity>
          )}
          {previousItem && (
            <TouchableOpacity
              onPress={goToPreviousItem}
              className='aspect-square flex flex-col rounded-xl items-center justify-center p-2'
            >
              <Ionicons
                name='play-skip-back'
                size={ICON_SIZES.HEADER}
                color='white'
              />
            </TouchableOpacity>
          )}
          {nextItem && (
            <TouchableOpacity
              onPress={() => goToNextItem({ isAutoPlay: false })}
              className='aspect-square flex flex-col rounded-xl items-center justify-center p-2'
            >
              <Ionicons
                name='play-skip-forward'
                size={ICON_SIZES.HEADER}
                color='white'
              />
            </TouchableOpacity>
          )}
          {/* MPV Zoom Toggle */}
          <ZoomToggle
            isZoomedToFill={isZoomedToFill}
            onToggle={onZoomToggle ?? (() => {})}
            disabled={!onZoomToggle}
          />
          <TouchableOpacity
            accessibilityLabel={t("common.close")}
            onPress={onClose}
            className='aspect-square flex flex-col rounded-xl items-center justify-center p-2'
          >
            <Ionicons name='close' size={ICON_SIZES.HEADER} color='white' />
          </TouchableOpacity>
        </View>
      </View>
      {showMenu && showControls && (
        <DropdownView
          playbackSpeed={playbackSpeed}
          setPlaybackSpeed={setPlaybackSpeed}
          subtitleDelay={subtitleDelay}
          onSubtitleDelayChange={onSubtitleDelayChange}
          showTechnicalInfo={showTechnicalInfo}
          onToggleTechnicalInfo={onToggleTechnicalInfo}
        />
      )}
    </>
  );
};
