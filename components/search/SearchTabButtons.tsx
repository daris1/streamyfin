import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Text } from "@/components/common/Text";
import type { SearchType } from "@/components/search/searchFilters";
import { Colors } from "@/constants/Colors";
import { MOBILE_PILL } from "@/constants/MobileNavigation";

export function Segments({
  labels,
  index,
  select,
  purple = false,
}: {
  labels: string[];
  index: number;
  select: (index: number) => void;
  purple?: boolean;
}) {
  const position = useSharedValue(index);
  useEffect(() => {
    position.value = withTiming(index, { duration: 280 });
  }, [index, position]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: `${position.value * 100}%` as const }],
  }));
  const radius = purple ? 32 : 14;
  return (
    <View
      style={{
        backgroundColor: purple ? "#111" : "#1c1c1e",
        borderColor: "#393939",
        borderWidth: purple ? MOBILE_PILL.borderWidth : 0,
        borderRadius: radius,
        padding: MOBILE_PILL.padding,
      }}
    >
      <View className='flex-row'>
        <Animated.View
          pointerEvents='none'
          style={[
            {
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: `${100 / labels.length}%`,
              borderRadius: radius - 2,
              backgroundColor: purple ? Colors.primary : "#444",
            },
            style,
          ]}
        />
        {labels.map((label, i) => (
          <Pressable
            key={label}
            accessibilityRole='tab'
            accessibilityState={{ selected: index === i }}
            onPress={() => select(i)}
            style={{
              flex: 1,
              minHeight: purple ? MOBILE_PILL.segmentHeight : 42,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className={
                index === i ? MOBILE_PILL.selectedLabel : MOBILE_PILL.inactiveLabel
              }
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export function SearchTabButtons({
  searchType,
  setSearchType,
  t,
}: {
  searchType: SearchType;
  setSearchType: (type: SearchType) => void;
  t: (key: string) => string;
}) {
  return (
    <View style={{ flex: 1, maxWidth: 230 }}>
      <Segments
        purple
        labels={[t("search.library"), t("search.discover")]}
        index={searchType === "Library" ? 0 : 1}
        select={(i) => setSearchType(i ? "Discover" : "Library")}
      />
    </View>
  );
}
