import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { FilterChip } from "./FilterChip";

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
    <View
      className='flex-row items-center mx-[15px] pb-1 border-neutral-800'
      style={{ borderTopWidth: StyleSheet.hairlineWidth }}
    >
      <View className='flex-1 flex-row flex-wrap gap-y-1'>
        {chips.map(({ key, label, remove }) => (
          <FilterChip
            key={key}
            className='mr-1'
            active
            label={label}
            icon='close'
            accessibilityLabel={t("library.filters.remove_filter", { label })}
            onPress={remove}
          />
        ))}
      </View>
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
