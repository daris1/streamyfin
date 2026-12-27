import { Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { ChartRow, TmdbContent } from "@/components/seerr/discover/Charts";
import { useRatingFilter } from "@/hooks/useDiscoverMode";

// Keep the grid mounted beneath details so both back actions preserve its list.
export default function GenreGrid() {
  const { id, name, kind } = useLocalSearchParams<{
    id: string;
    name: string;
    kind: string;
  }>();
  const { enabled, rating } = useRatingFilter();
  const genreId = Number(id);
  if (
    !Number.isSafeInteger(genreId) ||
    genreId <= 0 ||
    !name ||
    (kind !== "movie" && kind !== "tv" && kind !== "all")
  )
    return null;

  return (
    <View className='flex-1 bg-black'>
      <Stack.Screen
        options={{
          title: name,
          headerStyle: { backgroundColor: "black" },
          headerTransparent: false,
          headerShadowVisible: false,
        }}
      />
      <TmdbContent>
        {(tmdb) => (
          <ChartRow
            grid
            chart={{
              id: genreId,
              name,
              kinds: kind === "all" ? ["movie", "tv"] : [kind],
            }}
            filter={kind}
            minimum={enabled ? rating : undefined}
            tmdb={tmdb}
          />
        )}
      </TmdbContent>
    </View>
  );
}
