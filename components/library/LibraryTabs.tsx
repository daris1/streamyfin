import { useTranslation } from "react-i18next";
import { Platform, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";
import { MOBILE_PILL } from "@/constants/MobileNavigation";
import type { VideoView } from "@/utils/library/libraryItemsQuery";
import {
  LIBRARY_TAB_LABEL_KEYS,
  type LibraryTab,
} from "@/utils/library/libraryTabs";

// @expo/ui's SwiftUI native module (ExpoUI) does not exist in tvOS builds.
// A static top-level import crashes the route tree on tvOS at module load.
// Load it lazily and only off-TV; TV has its own tabs.
const {
  Host,
  Picker,
  Text: SwiftUIText,
} = Platform.isTV
  ? ({} as typeof import("@expo/ui/swift-ui"))
  : require("@expo/ui/swift-ui");
const { pickerStyle, tag } = Platform.isTV
  ? ({} as typeof import("@expo/ui/swift-ui/modifiers"))
  : require("@expo/ui/swift-ui/modifiers");

/**
 * The height the system gives a segmented control. A Host cannot size itself
 * to its content, so it is told.
 */
const SEGMENTED_CONTROL_HEIGHT = 36;

const videoTrack = {
  padding: MOBILE_PILL.padding,
  borderWidth: MOBILE_PILL.borderWidth,
  borderColor: "transparent",
};

const LABELS = {
  ...LIBRARY_TAB_LABEL_KEYS,
  all: "library.filters.all",
  movies: "library.item_types.movies",
  series: "library.item_types.series",
} as const;
interface Props<T extends LibraryTab | VideoView> {
  tabs: readonly T[];
  activeTab: T;
  onSelect: (tab: T) => void;
}

/** The segmented control that switches a library between its tabs. */
export const LibraryTabs = <T extends LibraryTab | VideoView>({
  tabs,
  activeTab,
  onSelect,
}: Props<T>) => {
  const { t } = useTranslation();
  const label = (tab: LibraryTab | VideoView) => t(LABELS[tab]);

  // The system's own control on iOS, which is glass from iOS 26 like the
  // header buttons and the tab bar around it.
  const video = tabs[0] === "all";
  if (!video && Platform.OS === "ios" && !Platform.isTV) {
    return (
      <View className='mx-4 mt-4'>
        <Host style={{ height: SEGMENTED_CONTROL_HEIGHT }}>
          <Picker
            selection={activeTab}
            onSelectionChange={onSelect}
            modifiers={[pickerStyle("segmented")]}
          >
            {tabs.map((tab) => (
              <SwiftUIText key={tab} modifiers={[tag(tab)]}>
                {label(tab)}
              </SwiftUIText>
            ))}
          </Picker>
        </Host>
      </View>
    );
  }

  return (
    <View
      accessibilityRole='tablist'
      style={video ? videoTrack : undefined}
      className={`flex flex-row mx-4 mt-4 bg-neutral-900 ${video ? "rounded-full" : "p-1 rounded-xl"}`}
    >
      {tabs.map((tab) => {
        const selected = tab === activeTab;
        const labelStyle = selected
          ? MOBILE_PILL.selectedLabel
          : MOBILE_PILL.inactiveLabel;
        return (
          <TouchableOpacity
            key={tab}
            accessibilityRole='tab'
            accessibilityState={{ selected }}
            onPress={() => !selected && onSelect(tab)}
            style={
              video ? { minHeight: MOBILE_PILL.segmentHeight } : undefined
            }
            className={`flex-1 items-center justify-center ${video ? "rounded-full" : "py-1.5 rounded-lg"} ${
              selected ? "bg-neutral-700" : ""
            }`}
          >
            <Text
              numberOfLines={1}
              // Three segments share a phone's width, and a translation can be
              // twice as long as "Playlists".
              adjustsFontSizeToFit
              minimumFontScale={video ? undefined : 0.75}
              className={video ? labelStyle : `text-sm font-semibold ${selected ? "text-white" : "text-neutral-400"}`}
            >
              {label(tab)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};
