import { FontAwesome, Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View, type ViewProps } from "react-native";
import { Text } from "@/components/common/Text";

interface FilterChipProps extends ViewProps {
  label: string;
  active: boolean;
  dimmed?: boolean;
  icon: "filter" | "sort" | "close";
  onPress: () => void;
}

export function FilterChip({
  label,
  active,
  dimmed,
  icon,
  onPress,
  accessibilityLabel,
  className = "",
  ...props
}: FilterChipProps) {
  const selected = icon === "close";
  return (
    <TouchableOpacity
      style={{ maxWidth: "100%" }}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
    >
      <View
        className={`
          px-3 py-1.5 rounded-full flex flex-row items-center space-x-1
          ${
            selected
              ? "bg-[#251A32] border border-[#251A32]"
              : active
                ? "bg-purple-600 border border-purple-700"
                : "bg-neutral-900 border border-neutral-900"
          }
          ${className}
          ${dimmed ? "opacity-50" : ""}
        `}
        {...props}
      >
        <Text
          className={`
            ${selected ? "text-[#BB9CDE]" : active ? "text-purple-100" : "text-neutral-100"}
            shrink text-xs font-semibold`}
        >
          {label}
        </Text>
        {icon !== "sort" ? (
          <Ionicons
            name={icon}
            size={14}
            color={selected ? "#BB9CDE" : "white"}
            style={selected ? undefined : { opacity: 0.5 }}
          />
        ) : (
          <FontAwesome
            name='sort'
            size={14}
            color='white'
            style={{ opacity: 0.5 }}
          />
        )}
      </View>
    </TouchableOpacity>
  );
}
