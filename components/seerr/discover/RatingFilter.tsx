import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Switch, View } from "react-native";
import { Slider } from "react-native-awesome-slider";
import { useSharedValue } from "react-native-reanimated";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { useRatingFilter } from "@/hooks/useDiscoverMode";

const THUMB_WIDTH = 36;

function GlassThumb({ enabled }: { enabled: boolean }) {
  return (
    <LinearGradient
      colors={[
        "rgba(255,255,255,0.54)",
        "rgba(255,255,255,0.14)",
        "rgba(255,255,255,0.03)",
        "rgba(255,255,255,0.21)",
      ]}
      locations={[0, 0.3, 0.62, 1]}
      style={{
        width: THUMB_WIDTH,
        height: 20,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.55)",
        backgroundColor: enabled
          ? "rgba(142,99,188,0.38)"
          : "rgba(125,125,125,0.32)",
        opacity: enabled ? 1 : 0.65,
      }}
    />
  );
}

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
    ? `${Number(preview.toFixed(1))} / 10`
    : t("diskovarr.any_rating");

  function commit(next: number) {
    progress.value = next;
    setPreview(next);
    setRating(next);
  }

  return (
    <View className='mt-4'>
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
        <View className='mt-3 flex-row justify-center items-center gap-2'>
          <Ionicons name='star' size={21} color={color} />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            className='shrink text-center font-medium'
            style={{
              color: enabled ? "white" : "#a3a3a3",
              fontSize: enabled ? 27 : 18,
              lineHeight: 34,
              fontVariant: ["tabular-nums"],
              includeFontPadding: false,
            }}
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
            sliderHeight={5}
            thumbWidth={THUMB_WIDTH}
            renderThumb={() => <GlassThumb enabled={enabled} />}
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
        <View className='flex-row justify-between pb-1'>
          {["5", "7.5", "10"].map((mark) => (
            <Text
              key={mark}
              className='text-xs text-neutral-400 text-center'
              style={{ width: THUMB_WIDTH }}
            >
              {mark}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}
