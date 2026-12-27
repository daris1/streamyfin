import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";

export const POSTER_RADIUS = 7;
export const POSTER_ASPECT_RATIO = 2 / 3;
export const GAP = 8;
export const INSET = 16;
export const GRID_COLUMNS = 3;
export const GRID_GAP = 12;

export function usePosterLayout(largePosters = false) {
  const insets = useSafeAreaInsets();
  const available =
    useWindowDimensions().width - insets.left - insets.right - 2 * INSET;
  const columns = largePosters
    ? Math.max(3, Math.round((available + GAP) / 148))
    : Math.max(4, Math.round((available + GAP) / 112));
  const posterWidth = Math.floor((available + GAP) / columns) - GAP;
  const gridWidth = (available - (GRID_COLUMNS - 1) * GRID_GAP) / GRID_COLUMNS;
  return { insets, available, columns, posterWidth, gridWidth };
}
