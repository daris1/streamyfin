import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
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
  const { filter } = useLocalSearchParams<{ filter?: string }>();
  const media = filter === "movie" || filter === "tv" ? filter : "all";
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
      <TmdbContent>{(tmdb) => <List filter={media} tmdb={tmdb} />}</TmdbContent>
    </View>
  );
}
