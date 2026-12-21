import { useState } from "react";
import { View } from "react-native";
import { DiskovarrFeed } from "@/components/diskovarr/Feed";
import { LibraryTabs } from "@/components/library/LibraryTabs";
import { SEERR_DISCOVER_ROW_GAP } from "@/constants/Seerr";
import { useDiscoverMode, useRatingFilter } from "@/hooks/useDiscoverMode";
import { GAP } from "@/hooks/usePosterLayout";
import { VIDEO_VIEWS, type VideoView } from "@/utils/library/libraryItemsQuery";
import { DiscoverSliderType } from "@/utils/seerr/types";
import { Charts } from "./Charts";
import RecentRequestsSlide from "./RecentRequestsSlide";

const filters = { all: "all", movies: "movie", series: "tv" } as const;

function Recommendations() {
  const { mode } = useDiscoverMode();
  const { enabled, rating } = useRatingFilter();
  const minimum = enabled ? rating : undefined;
  const [view, setView] = useState<VideoView>("all");
  return (
    <View style={{ gap: GAP }}>
      <LibraryTabs tabs={VIDEO_VIEWS} activeTab={view} onSelect={setView} />
      {mode === "charts" ? (
        <Charts key={view} filter={filters[view]} minimum={minimum} />
      ) : (
        <DiskovarrFeed filter={filters[view]} minimum={minimum} />
      )}
    </View>
  );
}

export default function Discover() {
  return (
    <View style={{ gap: SEERR_DISCOVER_ROW_GAP, marginBottom: 32 }}>
      <RecentRequestsSlide
        slide={{
          type: DiscoverSliderType.RECENT_REQUESTS,
          title: null,
          data: null,
          enabled: true,
          isBuiltIn: true,
        }}
      />
      <Recommendations />
    </View>
  );
}
