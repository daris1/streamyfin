import { Ionicons } from "@expo/vector-icons";
import { Stack } from "expo-router";
import { useState } from "react";
import { LibraryTabs } from "@/components/library/LibraryTabs";
import { VIDEO_VIEWS, type VideoView } from "@/utils/library/libraryItemsQuery";
import { GAP } from "@/hooks/usePosterLayout";
import { useTranslation } from "react-i18next";
import { TextInput, View } from "react-native";
import { useMMKVBoolean } from "react-native-mmkv";
import {
  HeaderButton,
  HeaderButtonGroup,
} from "@/components/common/HeaderButton";
import { FilterSheetContent } from "@/components/filters/FilterSheetContent";
import { TmdbContent } from "@/components/seerr/discover/Charts";
import {
  GenreList,
  PreferredGenres,
} from "@/components/seerr/discover/GenreList";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import { storage } from "@/utils/mmkv";

export default function ExploreGenres() {
  const { t } = useTranslation();
  const [view, setView] = useState<VideoView>("all");
  const [search, setSearch] = useState<string | null>(null);
  const media = view === "movies" ? "movie" : view === "series" ? "tv" : "all";
  const [selected = false, setSelected] = useMMKVBoolean(
    "discover.selectedGenres",
    storage,
  );
  const { showModal, hideModal } = useGlobalModal();
  const title = t("tmdb.explore");
  const List = selected ? PreferredGenres : GenreList;
  return (
    <View className='flex-1 bg-black'>
      <Stack.Screen
        options={{
          title,
          headerStyle: { backgroundColor: "black" },
          headerBackground: () => <View className='flex-1 bg-black' />,
          headerShadowVisible: false,
          headerTransparent: false,
          headerRight: () => (
            <HeaderButtonGroup>
              <HeaderButton
                accessibilityLabel={
                  search === null ? t("tmdb.search_genres") : t("common.close")
                }
                onPress={() => setSearch(search === null ? "" : null)}
              >
                <Ionicons
                  name={search === null ? "search-outline" : "close"}
                  size={24}
                  color='white'
                />
              </HeaderButton>
              <HeaderButton
                accessibilityLabel={t("tmdb.genre_settings")}
                accessibilityValue={{
                  text: selected
                    ? t("tmdb.selected_genres")
                    : t("tmdb.all_genres"),
                }}
                onPress={() =>
                  showModal(
                    <FilterSheetContent<boolean>
                      compact
                      title={title}
                      selectedColor='#ad65ef'
                      data={[false, true]}
                      initialValues={[selected]}
                      renderItemLabel={(chosen) =>
                        chosen
                          ? t("tmdb.selected_genres")
                          : t("tmdb.all_genres")
                      }
                      set={([chosen]) => setSelected(chosen)}
                      onClose={hideModal}
                    />,
                  )
                }
              >
                <Ionicons name='options-outline' size={24} color='#ad65ef' />
              </HeaderButton>
            </HeaderButtonGroup>
          ),
        }}
      />
      <View style={{ marginBottom: GAP }}>
        <LibraryTabs tabs={VIDEO_VIEWS} activeTab={view} onSelect={setView} />
        {search !== null && (
          <TextInput
            autoFocus
            autoCorrect={false}
            returnKeyType='search'
            accessibilityLabel={t("tmdb.search_genres")}
            placeholder={t("tmdb.search_genres")}
            placeholderTextColor='#a3a3a3'
            className='mx-4 mt-3 rounded-full bg-neutral-900 px-4 py-3 text-base text-white'
            value={search}
            onChangeText={setSearch}
          />
        )}
      </View>
      <TmdbContent>
        {(tmdb) => (
          <List key={view} filter={media} search={search ?? ""} tmdb={tmdb} />
        )}
      </TmdbContent>
    </View>
  );
}
