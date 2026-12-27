import { useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "expo-router";
import { useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, RefreshControl, ScrollView, View } from "react-native";
import { HeaderButtonGroup } from "@/components/common/HeaderButton";
import { Text } from "@/components/common/Text";
import { SearchButton, SearchHeader } from "@/components/search/SearchHeader";
import TVSearchScreen from "@/components/search/TVSearchScreen";
import Discover from "@/components/seerr/discover/Discover";
import { ModeButton } from "@/components/seerr/discover/ModeButton";
import { SeerrIndexPage } from "@/components/seerr/SeerrIndexPage";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSeerr } from "@/hooks/useSeerr";
import { isSeerrQuery } from "@/utils/seerr/queries";

// Keep the shared route group after (home) in Expo Router's sort order.
export default function DiscoverTab() {
  return Platform.isTV ? <TVSearchScreen /> : <DiscoverScreen />;
}

function DiscoverScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const { t } = useTranslation();
  const { seerrApi } = useSeerr();
  const connected = !!seerrApi;
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const searching = query !== null;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTransparent: !searching && Platform.OS === "ios",
      header: searching
        ? () => <SearchHeader onQuery={setQuery} onClose={() => setQuery(null)} />
        : undefined,
      headerRight: connected ? () => (
        <HeaderButtonGroup>
          <SearchButton onPress={() => setQuery("")} />
          <ModeButton />
        </HeaderButtonGroup>
      ) : undefined,
    });
  }, [navigation, searching, connected]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await client.invalidateQueries({
        predicate: ({ queryKey }) =>
          query
            ? queryKey[0] === "search" && queryKey[1] === "seerr"
            : queryKey[0] === "diskovarr" ||
              queryKey[0] === "search" ||
              isSeerrQuery(queryKey),
      });
    } finally {
      setRefreshing(false);
    }
  };

  const contentContainerStyle = {
    paddingLeft: insets.left,
    paddingRight: insets.right,
    paddingTop: Platform.OS === "android" ? 10 : 0,
    paddingBottom: 60,
  };

  if (!seerrApi) {
    return (
      <View className='flex-1 items-center justify-center px-8'>
        <Text
          accessibilityRole='link'
          className='text-center text-purple-400'
          onPress={() => router.push("/settings/plugins/seerr/page")}
        >
          {t("search.connect_seerr")}
        </Text>
      </View>
    );
  }

  return (
    <>
      {/* Android wraps the ScrollView in a flexing RefreshControl. Hide the
          entire branch so it keeps its scroll position but takes no space. */}
      <View style={{ flex: 1, display: query ? "none" : "flex" }}>
        <ScrollView
          contentInsetAdjustmentBehavior='automatic'
          contentContainerStyle={contentContainerStyle}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} />
          }
        >
          <Discover />
        </ScrollView>
      </View>
      {!!query && (
        <ScrollView
          key={query}
          keyboardDismissMode='on-drag'
          keyboardShouldPersistTaps='handled'
          contentContainerStyle={contentContainerStyle}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} />
          }
        >
          <SeerrIndexPage searchQuery={query} />
        </ScrollView>
      )}
    </>
  );
}
