import { View } from "react-native";
import { DiskovarrFeed } from "@/components/diskovarr/Feed";
import RecentRequestsSlide from "@/components/seerr/discover/RecentRequestsSlide";
import { SEERR_DISCOVER_ROW_GAP } from "@/constants/Seerr";
import { DiscoverSliderType } from "@/utils/seerr/types";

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
      <DiskovarrFeed />
    </View>
  );
}
