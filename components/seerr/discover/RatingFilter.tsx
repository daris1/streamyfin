import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Switch, View } from "react-native";
import { Slider } from "react-native-awesome-slider";
import { useSharedValue } from "react-native-reanimated";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { useRatingFilter } from "@/hooks/useDiscoverMode";

export function RatingFilter() {
  const { t } = useTranslation();
  const { enabled, setEnabled, rating, setRating } = useRatingFilter();
  const [preview, setPreview] = useState(rating);
  const progress = useSharedValue(rating);
  const min = useSharedValue(5);
  const max = useSharedValue(10);
  const color = enabled ? "#ad65ef" : "#737373";
  const label = t("diskovarr.minimum_rating");
  const toggle = t("diskovarr.enable_rating");
  const value = enabled
    ? `${preview.toFixed(1)} / 10`
    : t("diskovarr.any_rating");

  function commit(next: number) {
    progress.value = next;
    setPreview(next);
    setRating(next);
  }

  return (
    <View className='mt-5 gap-2'>
      <Text className='text-base font-semibold'>{label}</Text>
      <View className='rounded-[20px] bg-neutral-800 px-4 py-2'>
        <View className='flex-row items-center gap-3 border-b border-neutral-700 pb-1'>
          <Text className='flex-1 text-sm'>{toggle}</Text>
          <Switch
            trackColor={{ true: Colors.primary }}
            accessibilityLabel={toggle}
            thumbColor={enabled ? "white" : undefined}
            value={enabled}
            onValueChange={setEnabled}
          />
        </View>
        <View className='mt-2 flex-row justify-center items-center gap-2'>
          <Ionicons name='star-outline' size={16} color={color} />
          <Text
            className='shrink text-center text-xl'
            style={{ color: enabled ? "white" : "#a3a3a3" }}
          >
            {value}
          </Text>
        </View>
        <View
          accessible
          accessibilityRole='adjustable'
          accessibilityLabel={label}
          accessibilityState={{ disabled: !enabled }}
          accessibilityValue={{ text: value }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (!enabled) return;
            const delta = nativeEvent.actionName === "increment" ? 0.5 : -0.5;
            commit(Math.max(5, Math.min(10, rating + delta)));
          }}
          className='h-[40px] justify-center'
        >
          <Slider
            progress={progress}
            minimumValue={min}
            maximumValue={max}
            steps={10}
            forceSnapToStep
            markWidth={0}
            sliderHeight={4}
            thumbWidth={16}
            renderThumb={() => (
              <View
                className='h-[16px] w-[16px] rounded-full border border-neutral-600'
                style={{
                  backgroundColor: enabled ? "black" : "#525252",
                }}
              />
            )}
            disable={!enabled}
            onValueChange={setPreview}
            onSlidingComplete={commit}
            renderBubble={() => null}
            theme={{
              minimumTrackTintColor: color,
              disableMinTrackTintColor: color,
              maximumTrackTintColor: "#404040",
            }}
          />
        </View>
        <View className='flex-row justify-between'>
          {["5.0", "7.5", "10.0"].map((mark) => (
            <Text key={mark} className='text-xs text-neutral-400'>
              {mark}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}
