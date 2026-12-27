import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { Text } from "@/components/common/Text";
import { Stepper } from "@/components/inputs/Stepper";
import { PLAYBACK_SPEEDS } from "@/components/PlaybackSpeedSelector";
import useRouter from "@/hooks/useAppRouter";
import { useControlsSafeAreaInsets } from "@/hooks/useControlsSafeAreaInsets";
import { useOfflineMode } from "@/providers/OfflineModeProvider";
import { useSettings } from "@/utils/atoms/settings";
import { playerQualityOptions } from "@/utils/bitrate";
import { resolveRouteTrackIndexes } from "@/utils/directPlayer/routeTrackIndexes";
import { subtitleDelayQuery } from "@/utils/directPlayer/subtitleDelayParam";
import { HEADER_LAYOUT } from "../constants";
import { usePlayerContext } from "../contexts/PlayerContext";
import { useVideoContext } from "../contexts/VideoContext";
import { PlaybackSpeedScope } from "../utils/playback-speed-settings";

const SUBTITLE_SYNC_OFFSETS = [
  -3, -2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3,
];
const SUBTITLE_SCALE_MIN = 0.1;
const SUBTITLE_SCALE_MAX = 3;

const menus = ["speed", "audio", "subtitles", "quality"] as const;
type Menu = (typeof menus)[number];
const BUTTON_SIZE = 40;
const GAP = 6;
const STRIDE = BUTTON_SIZE + GAP;
export const menuRowSize = {
  width: STRIDE * menus.length - GAP,
  height: BUTTON_SIZE,
};
const PANEL_WIDTH = { speed: 140, audio: 260, subtitles: 260, quality: 232 };
const PANEL_HEIGHT = 300;
const enter = FadeInDown.duration(150);
const exit = FadeOutUp.duration(110);

interface DropdownViewProps {
  playbackSpeed?: number;
  setPlaybackSpeed?: (speed: number, scope: PlaybackSpeedScope) => void;
  subtitleDelay?: number;
  onSubtitleDelayChange?: (seconds: number) => void;
  showTechnicalInfo?: boolean;
  onToggleTechnicalInfo?: () => void;
}

const DropdownView = ({
  playbackSpeed = 1.0,
  setPlaybackSpeed,
  subtitleDelay = 0,
  onSubtitleDelayChange,
  showTechnicalInfo = false,
  onToggleTechnicalInfo,
}: DropdownViewProps) => {
  const {
    subtitleTracks,
    audioTracks,
    getSessionPositionTicks,
    getSubtitleDelay,
  } = useVideoContext();
  const { item, mediaSource, downloadedItem } = usePlayerContext();
  const { settings, pluginSettings, updateSettings } = useSettings();
  const router = useRouter();
  const isOffline = useOfflineMode();
  const { t } = useTranslation();

  const { subtitleIndex, audioIndex, bitrateValue, playbackPosition } =
    useLocalSearchParams<{
      audioIndex: string;
      subtitleIndex: string;
      bitrateValue: string;
      playbackPosition: string;
    }>();

  const selected = resolveRouteTrackIndexes({
    audioIndex,
    subtitleIndex,
    offline: isOffline,
    downloaded: downloadedItem?.userData,
  });

  const [active, setActive] = useState<Menu | null>(null);
  const insets = useControlsSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const padding = HEADER_LAYOUT.CONTAINER_PADDING;
  const left = insets.left + padding;
  const top = insets.top + padding;
  const panelTop = top + STRIDE;
  const available = Math.max(0, windowWidth - left - insets.right - padding);
  const width = active ? Math.min(PANEL_WIDTH[active], available) : 0;
  const maxHeight = Math.min(
    PANEL_HEIGHT,
    Math.max(0, windowHeight - panelTop - insets.bottom - padding),
  );

  useEffect(() => {
    if (!active) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setActive(null);
        return true;
      },
    );
    return () => subscription.remove();
  }, [active]);

  const changeBitrate = (bitrate: string) => {
    const queryParams = new URLSearchParams({
      itemId: item.Id ?? "",
      audioIndex: audioIndex ?? "",
      subtitleIndex: subtitleIndex ?? "",
      mediaSourceId: mediaSource?.Id ?? "",
      bitrateValue: bitrate,
      // The route position is only refreshed periodically during playback.
      playbackPosition:
        getSessionPositionTicks?.().toString() ?? playbackPosition,
      ...subtitleDelayQuery(getSubtitleDelay?.() ?? subtitleDelay),
    }).toString();
    router.replace(`player/direct-player?${queryParams}` as any);
  };

  const labels = {
    speed: t("player.menu.speed"),
    audio: t("player.menu.audio"),
    subtitles: t("player.menu.subtitles"),
    quality: t("player.menu.quality"),
  };
  const icons = {
    subtitles: "closed-caption",
    quality: "high-quality",
  } as const;
  const disabled = {
    speed: !setPlaybackSpeed,
    audio: !audioTracks?.length,
    subtitles: false,
    quality: isOffline && !onToggleTechnicalInfo,
  };

  const choice = (
    key: number | string,
    label: string,
    checked: boolean,
    apply: () => void,
    accessibilityLabel = label,
  ) => (
    <Pressable
      key={key}
      accessibilityRole='radio'
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.row,
        active === "speed" && {
          height: Math.max(
            0,
            Math.min(44, (maxHeight - 14) / PLAYBACK_SPEEDS.length),
          ),
          minHeight: 0,
          paddingVertical: 0,
        },
        checked && styles.selected,
      ]}
      onPress={() => {
        setActive(null);
        if (!checked) apply();
      }}
    >
      <Text style={{ flex: 1, fontWeight: checked ? "700" : "400" }}>
        {label}
      </Text>
      {checked && <Ionicons name='checkmark' size={18} color='white' />}
    </Pressable>
  );

  return (
    <>
      {active && (
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole='button'
          accessibilityLabel={t("common.close")}
          onPress={() => setActive(null)}
        />
      )}
      <View
        style={{
          position: "absolute",
          left,
          top,
          flexDirection: "row",
          gap: GAP,
        }}
        pointerEvents='box-none'
      >
        {menus.map((menu) => (
          <Pressable
            key={menu}
            accessibilityRole='button'
            accessibilityLabel={labels[menu]}
            accessibilityState={{
              expanded: active === menu,
              disabled: disabled[menu],
            }}
            disabled={disabled[menu]}
            onPress={() => setActive(active === menu ? null : menu)}
            style={[
              styles.button,
              active === menu && styles.selected,
              disabled[menu] && { opacity: 0.45 },
            ]}
          >
            {menu === "speed" ? (
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                className='font-semibold'
              >
                {playbackSpeed}×
              </Text>
            ) : menu === "audio" ? (
              <Svg width={21} height={21} viewBox='0 0 30 30'>
                <Path
                  d='M3 4H27V22H12L6 27V22H3Z M7 11V15 M11 9V17 M15 7V19 M19 9V17 M23 11V15'
                  fill='none'
                  stroke='white'
                  strokeWidth={2}
                  strokeLinecap='round'
                  strokeLinejoin='round'
                />
              </Svg>
            ) : (
              <MaterialIcons name={icons[menu]} size={21} color='white' />
            )}
          </Pressable>
        ))}
      </View>
      {active && (
        <Animated.View
          key={active}
          entering={enter}
          exiting={exit}
          style={[
            styles.panel,
            {
              top: panelTop,
              left:
                left +
                Math.min(menus.indexOf(active) * STRIDE, available - width),
              width,
              maxHeight,
            },
          ]}
        >
          <ScrollView
            scrollEnabled={active !== "speed"}
            contentContainerStyle={{ padding: 6 }}
          >
            {active === "speed" &&
              PLAYBACK_SPEEDS.map((speed) =>
                choice(
                  speed.value,
                  speed.label,
                  playbackSpeed === speed.value,
                  () => setPlaybackSpeed?.(speed.value, PlaybackSpeedScope.All),
                ),
              )}
            {active === "audio" &&
              audioTracks?.map((track) =>
                choice(
                  track.index,
                  track.name,
                  selected.audioIndex === track.index,
                  track.setTrack,
                ),
              )}
            {active === "subtitles" && (
              <>
                <View className='flex-row flex-wrap items-center justify-between px-2 pt-1 pb-2 gap-2'>
                  <Text>{t("player.menu.subtitle_scale")}</Text>
                  <Stepper
                    value={settings.subtitleSize}
                    disabled={pluginSettings?.subtitleSize?.locked}
                    min={SUBTITLE_SCALE_MIN}
                    max={SUBTITLE_SCALE_MAX}
                    step={0.1}
                    appendValue='×'
                    formatValue={(value) => value.toFixed(1)}
                    onUpdate={(value) =>
                      updateSettings({
                        subtitleSize: Math.round(value * 10) / 10,
                      })
                    }
                  />
                </View>
                {subtitleTracks?.map((track) =>
                  choice(
                    track.index,
                    track.name,
                    selected.subtitleIndex === track.index,
                    track.setTrack,
                  ),
                )}
                {onSubtitleDelayChange && (
                  <>
                    <View style={styles.divider} />
                    {SUBTITLE_SYNC_OFFSETS.map((seconds) => {
                      const label = `${seconds > 0 ? "+" : ""}${seconds} s`;
                      return choice(
                        `sync-${seconds}`,
                        label,
                        subtitleDelay === seconds,
                        () => onSubtitleDelayChange(seconds),
                        `${t("player.subtitle_sync")}, ${label}`,
                      );
                    })}
                  </>
                )}
              </>
            )}
            {active === "quality" && (
              <>
                {onToggleTechnicalInfo && (
                  <Pressable
                    accessibilityRole='button'
                    style={styles.row}
                    onPress={() => {
                      setActive(null);
                      onToggleTechnicalInfo();
                    }}
                  >
                    <Text>
                      {showTechnicalInfo
                        ? t("player.menu.hide_technical_info")
                        : t("player.menu.show_technical_info")}
                    </Text>
                  </Pressable>
                )}
                {!isOffline &&
                  playerQualityOptions(
                    t,
                    bitrateValue,
                    settings.defaultBitrate,
                    item,
                  ).map((option) =>
                    choice(option.value, option.label, option.selected, () =>
                      changeBitrate(option.value),
                    ),
                  )}
              </>
            )}
          </ScrollView>
        </Animated.View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(55,55,60,0.8)",
  },
  selected: { backgroundColor: "rgba(255,255,255,0.24)" },
  panel: {
    position: "absolute",
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "rgba(22,22,25,0.94)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.18)",
  },
  row: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 10,
    marginVertical: 6,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
});

export default DropdownView;
