import { View } from "react-native";
import { CARD_LAYOUTS, type CardKind } from "./CardData";

/** Placeholder cards shown while a row loads, sized like the real ones. */
export const CardRowSkeleton: React.FC<{
  kind: CardKind;
  count?: number;
  width?: number;
  height?: number;
  gap?: number;
}> = ({
  kind,
  count = 3,
  width = CARD_LAYOUTS[kind].cardWidth,
  height,
  gap,
}) => {
  const layout = CARD_LAYOUTS[kind];

  return (
    <View
      style={{
        flexDirection: "row",
        gap: gap ?? layout.spacing,
        paddingHorizontal: layout.contentInset,
        paddingVertical: layout.verticalPadding,
      }}
    >
      {Array.from({ length: count }, (_, i) => i).map((i) => (
        <View
          key={i}
          style={{
            width,
            height: height ?? width / layout.aspectRatio,
            borderRadius: layout.cornerRadius,
            backgroundColor: "#171717",
          }}
        />
      ))}
    </View>
  );
};
