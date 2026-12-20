import { CardRowSkeleton } from "@/components/cards/CardRowSkeleton";
import type React from "react";
import { useWindowDimensions, type ViewProps } from "react-native";
import { RequestCard } from "@/components/seerr/discover/RequestCard";
import Slide, { type SlideProps } from "@/components/seerr/discover/Slide";
import { useSeerrRecentRequests } from "@/hooks/useSeerrDiscoverData";
import type { MediaRequest } from "@/utils/seerr/types";

/**
 * Seerr's recent requests row (RecentRequestsSlider): the ten requests added
 * last, each as Seerr's request card.
 */
const RecentRequestsSlide: React.FC<SlideProps & ViewProps> = ({
  slide,
  ...props
}) => {
  const { data: requests, isLoading } = useSeerrRecentRequests();
  const { width: screenWidth } = useWindowDimensions();
  const width = Math.min(320, Math.round(screenWidth * 0.78));
  if (isLoading)
    return (
      <CardRowSkeleton
        kind='wide'
        count={Math.ceil(screenWidth / width)}
        width={width}
        height={104}
        gap={12}
      />
    );

  return (
    requests &&
    requests.results.length > 0 && (
      <Slide
        {...props}
        slide={slide}
        data={requests.results}
        keyExtractor={(item) => item.id.toString()}
        renderItem={(item: MediaRequest) => (
          <RequestCard width={width} request={item} />
        )}
      />
    )
  );
};

export default RecentRequestsSlide;
