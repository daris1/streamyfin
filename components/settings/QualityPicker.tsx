import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { type Bitrate, bitrateOptions } from "@/components/BitrateSelector";
import { Text } from "@/components/common/Text";
import { PlatformDropdown } from "@/components/PlatformDropdown";
import { isAutoBitrate, MAX_BITRATE, PLAYBACK_BITRATES } from "@/utils/bitrate";

type Props = { disabled?: boolean } & (
  | { download: true; value?: Bitrate; onChange: (value?: Bitrate) => void }
  | { download?: false; value: Bitrate; onChange: (value: Bitrate) => void }
);
export function QualityPicker(props: Props) {
  const { t } = useTranslation();
  const title = props.download
    ? t("preferences.quality")
    : t("home.settings.other.default_quality");
  const options = bitrateOptions(
    t,
    props.value,
    props.download ? PLAYBACK_BITRATES : undefined,
  ).map(
    ({ label, value, selected }) => {
      const follow = props.download && isAutoBitrate(value);
      return {
        type: "radio" as const,
        value: value.key,
        selected: follow ? !props.value : selected,
        label: follow
          ? t("preferences.follow")
          : props.download && value.key === MAX_BITRATE.key
            ? t("preferences.original")
            : label,
        onPress: () => {
          if (props.download && isAutoBitrate(value)) props.onChange(undefined);
          else props.onChange(value);
        },
      };
    },
  );
  const selected = options.find((option) => option.selected);
  return (
    <PlatformDropdown
      title={title}
      accessibilityLabel={title}
      disabled={props.disabled}
      groups={[{ options }]}
      trigger={
        <View className='flex-row items-center py-2'>
          <Text className='shrink text-neutral-400'>
            {selected?.label ??
              (props.disabled ? t("home.settings.disabled_by_admin") : null)}
          </Text>
          <Ionicons name='chevron-expand' size={18} color='#9899A1' />
        </View>
      }
    />
  );
}
