import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";

interface Props {
  genres: string[];
  genreLabel: (genre: string) => string;
  setGenres: (genres: string[]) => void;
  filterLabel?: string;
  clearFilter: () => void;
  favorites: boolean;
  clearFavorites: () => void;
}

export function ActiveLibraryFilters({
  genres,
  genreLabel,
  setGenres,
  filterLabel,
  clearFilter,
  favorites,
  clearFavorites,
}: Props) {
  const { t } = useTranslation();
  const chips = genres.map((genre) => ({
    key: `genre-${genre}`,
    label: genreLabel(genre),
    remove: () => setGenres(genres.filter((value) => value !== genre)),
  }));
  if (filterLabel)
    chips.push({ key: "filter", label: filterLabel, remove: clearFilter });
  if (favorites)
    chips.push({
      key: "favorites",
      label: t("tabs.favorites"),
      remove: clearFavorites,
    });
  if (!chips.length) return null;

  return (
    <View className='flex-row items-center gap-2 px-4 pb-3'>
      <ScrollView
        horizontal
        style={{ flexShrink: 1, flexGrow: 1 }}
        contentContainerStyle={{ alignItems: "center", paddingVertical: 2 }}
        showsHorizontalScrollIndicator={false}
      >
        {chips.map(({ key, label, remove }) => (
          <TouchableOpacity
            key={key}
            accessibilityRole='button'
            accessibilityLabel={t("library.filters.remove_filter", { label })}
            className='mr-2 min-h-[48px] flex-row items-center justify-center gap-2 rounded-full bg-purple-900/40 px-5 py-3'
            onPress={remove}
          >
            <Text className='text-sm text-white' numberOfLines={1}>
              {label}
            </Text>
            <Ionicons name='close' size={16} color='white' />
          </TouchableOpacity>
        ))}
      </ScrollView>
      <TouchableOpacity
        accessibilityRole='button'
        accessibilityLabel={t("library.filters.reset_filters")}
        className='h-[48px] w-[48px] shrink-0 items-center justify-center'
        onPress={() => {
          setGenres([]);
          clearFilter();
          clearFavorites();
        }}
      >
        <Ionicons name='refresh' size={18} color='#a855f7' />
      </TouchableOpacity>
    </View>
  );
}
