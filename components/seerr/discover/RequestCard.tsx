import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { TouchableSeerrRouter } from "@/components/common/SeerrItemRouter";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { useSeerrRequestCard } from "@/hooks/useSeerrRequestCard";
import {
  MediaRequestStatus,
  type MediaRequest,
  MediaType,
} from "@/utils/seerr/types";

const danger = ["#421f27", "#ffa2a8"];
const colors = {
  available: ["#143b2a", "#8de9b2"],
  partially_available: ["#153e39", "#82e5d3"],
  processing: ["#472c18", "#ffb477"],
  requested: ["#36254e", "#d7b7ff"],
  pending: ["#403616", "#ffe07b"],
  failed: danger,
  declined: danger,
  blocklisted: danger,
  deleted: ["#343434", "#ddd"],
  completed: ["#143b2a", "#8de9b2"],
};

export function RequestCard({
  request,
  width,
}: {
  request: MediaRequest;
  width: number;
}) {
  const { t } = useTranslation();
  const {
    details,
    current,
    mediaType,
    canRequest,
    badge,
    badgeText,
    title,
    year,
    posterSrc,
  } = useSeerrRequestCard(request);
  const card = {
    width,
    minHeight: 104,
    marginRight: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#1c1c1c",
  };
  if (!details) return <View style={card} />;

  // A request can have an approval state before Seerr knows the media state.
  const label =
    badge?.label ??
    (current.status === MediaRequestStatus.APPROVED
      ? "requested"
      : current.status === MediaRequestStatus.PENDING
        ? "pending"
        : current.status === MediaRequestStatus.COMPLETED
          ? "completed"
          : undefined);
  const type =
    mediaType === MediaType.TV ? t("search.series") : t("seerr.movie");
  return (
    <TouchableSeerrRouter
      result={details}
      mediaTitle={title}
      releaseYear={year}
      canRequest={canRequest}
      posterSrc={posterSrc}
      mediaType={mediaType}
      accessibilityRole='button'
      style={[card, { flexDirection: "row", alignItems: "center", gap: 12 }]}
    >
      <Image
        source={{ uri: posterSrc }}
        cachePolicy='memory-disk'
        contentFit='contain'
        transition={180}
        style={{ width: 56, height: 84, borderRadius: 5 }}
      />
      <View className='flex-1' style={{ gap: 4 }}>
        <Text className='text-base font-semibold text-white' numberOfLines={2}>
          {title}
        </Text>
        <Text className='text-sm text-neutral-400'>
          {[year, type].filter(Boolean).join(" · ")}
        </Text>
        {label && (
          <View
            className='self-start rounded-full px-2 py-1'
            style={{ backgroundColor: colors[label][0] }}
          >
            <Text
              className='text-xs font-semibold'
              style={{ color: colors[label][1] }}
            >
              {label === "completed"
                ? t("seerr.request_status.completed")
                : badgeText[label]}
            </Text>
          </View>
        )}
      </View>
    </TouchableSeerrRouter>
  );
}
