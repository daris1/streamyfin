import { useState } from "react";
import { type LayoutChangeEvent, useWindowDimensions } from "react-native";
import { LOGO_HEIGHT } from "@/constants/Images";
import { MOBILE_TAB_BAR } from "@/constants/MobileNavigation";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";

// ParallaxScrollView starts its content 50 points inside the artwork.
const OVERLAP = 50;

export function useDetailCover() {
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [actions, setActions] = useState(360);
  const available = height - top - bottom - MOBILE_TAB_BAR.height;
  const space = available - actions + OVERLAP;
  const headerHeight =
    top + Math.max(OVERLAP + 48, Math.min(340, Math.round(available * 0.46), space));
  return {
    headerHeight,
    logoHeight: Math.max(
      0,
      Math.min(LOGO_HEIGHT, headerHeight - top - 48 - OVERLAP - 20),
    ),
    measureActions: (event: LayoutChangeEvent) =>
      setActions(Math.ceil(event.nativeEvent.layout.height)),
  };
}
