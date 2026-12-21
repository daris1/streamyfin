import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Slider } from "react-native-awesome-slider";
import { useSharedValue } from "react-native-reanimated";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { Text } from "@/components/common/Text";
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
    <View className='mt-6 gap-3'>
      <Text className='font-bold text-xl'>{label}</Text>
      <View className='rounded-[20px] bg-neutral-800 p-4'>
        <View className='flex-row items-center gap-3'>
          <Text className='flex-1'>{toggle}</Text>
          <SettingSwitch
            accessibilityLabel={toggle}
            value={enabled}
            onValueChange={setEnabled}
          />
        </View>
        <View className='mt-4 flex-row justify-center items-center gap-2'>
          <Ionicons name='star' size={22} color={color} />
          <Text className='text-xl font-semibold' style={{ color }}>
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
          className='h-12 justify-center'
        >
          <Slider
            progress={progress}
            minimumValue={min}
            maximumValue={max}
            steps={10}
            forceSnapToStep
            markStyle={{ backgroundColor: enabled ? "#d4d4d4" : "#737373" }}
            disable={!enabled}
            onValueChange={setPreview}
            onSlidingComplete={commit}
            renderBubble={() => null}
            theme={{
              minimumTrackTintColor: color,
              disableMinTrackTintColor: color,
              maximumTrackTintColor: "#525252",
            }}
          />
        </View>
        <View className='flex-row justify-between'>
          {["5.0", "7.5", "10.0"].map((mark) => (
            <Text key={mark} className='text-sm text-neutral-400'>
              {mark}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}
