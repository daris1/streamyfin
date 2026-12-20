import React from "react";
import { useTranslation } from "react-i18next";
import { FlatList, View } from "react-native";
import { Text } from "@/components/common/Text";
import { TVSeerrPosterCard } from "@/components/tv/TVSeerrPosterCard";
import { useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import type { MovieResult, TvResult } from "@/utils/seerr/types";

const SCALE_PADDING = 20;

interface TVSeerrMovieSectionProps {
  title: string;
  items: MovieResult[];
  isFirstSection?: boolean;
  onItemPress: (item: MovieResult) => void;
}

const TVSeerrMovieSection: React.FC<TVSeerrMovieSectionProps> = ({
  title,
  items,
  isFirstSection = false,
  onItemPress,
}) => {
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  if (!items || items.length === 0) return null;

  return (
    <View style={{ marginBottom: 24 }}>
      <Text
        style={{
          fontSize: typography.heading,
          fontWeight: "bold",
          color: "#FFFFFF",
          marginBottom: 16,
          marginLeft: sizes.padding.horizontal,
        }}
      >
        {title}
      </Text>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => item.id.toString()}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: sizes.padding.horizontal,
          paddingVertical: SCALE_PADDING,
          gap: 20,
        }}
        style={{ overflow: "visible" }}
        renderItem={({ item, index }) => (
          <TVSeerrPosterCard
            item={item}
            onPress={() => onItemPress(item)}
            hasTVPreferredFocus={isFirstSection && index === 0}
          />
        )}
      />
    </View>
  );
};

interface TVSeerrTvSectionProps {
  title: string;
  items: TvResult[];
  isFirstSection?: boolean;
  onItemPress: (item: TvResult) => void;
}

const TVSeerrTvSection: React.FC<TVSeerrTvSectionProps> = ({
  title,
  items,
  isFirstSection = false,
  onItemPress,
}) => {
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  if (!items || items.length === 0) return null;

  return (
    <View style={{ marginBottom: 24 }}>
      <Text
        style={{
          fontSize: typography.heading,
          fontWeight: "bold",
          color: "#FFFFFF",
          marginBottom: 16,
          marginLeft: sizes.padding.horizontal,
        }}
      >
        {title}
      </Text>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => item.id.toString()}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: sizes.padding.horizontal,
          paddingVertical: SCALE_PADDING,
          gap: 20,
        }}
        style={{ overflow: "visible" }}
        renderItem={({ item, index }) => (
          <TVSeerrPosterCard
            item={item}
            onPress={() => onItemPress(item)}
            hasTVPreferredFocus={isFirstSection && index === 0}
          />
        )}
      />
    </View>
  );
};

export interface TVSeerrSearchResultsProps {
  movieResults: MovieResult[];
  tvResults: TvResult[];
  loading: boolean;
  noResults: boolean;
  searchQuery: string;
  onMoviePress: (item: MovieResult) => void;
  onTvPress: (item: TvResult) => void;
}

export const TVSeerrSearchResults: React.FC<TVSeerrSearchResultsProps> = ({
  movieResults,
  tvResults,
  loading,
  noResults,
  searchQuery,
  onMoviePress,
  onTvPress,
}) => {
  const { t } = useTranslation();
  const typography = useScaledTVTypography();

  if (loading) {
    return null;
  }

  if (noResults && searchQuery.length > 0) {
    return (
      <View style={{ alignItems: "center", paddingTop: 40 }}>
        <Text
          style={{
            fontSize: typography.heading,
            fontWeight: "bold",
            color: "#FFFFFF",
            marginBottom: 8,
          }}
        >
          {t("search.no_results_found_for")}
        </Text>
        <Text
          style={{
            fontSize: typography.callout,
            color: "rgba(255,255,255,0.6)",
          }}
        >
          "{searchQuery}"
        </Text>
      </View>
    );
  }

  return (
    <View>
      {/* No section requests `hasTVPreferredFocus`: the native search field
          keeps focus while typing, otherwise the first result would re-grab
          focus on every keystroke as results re-render. The user navigates
          down to the grid manually. */}
      <TVSeerrMovieSection
        title={t("search.request_movies")}
        items={movieResults}
        isFirstSection={false}
        onItemPress={onMoviePress}
      />
      <TVSeerrTvSection
        title={t("search.request_series")}
        items={tvResults}
        isFirstSection={false}
        onItemPress={onTvPress}
      />
    </View>
  );
};
