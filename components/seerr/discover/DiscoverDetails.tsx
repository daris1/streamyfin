import { Ionicons } from "@expo/vector-icons";
import { getLibraryApi, getShowApi } from "@jellyfin/sdk/lib/utils/api";
import { useNavigation } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useAtomValue } from "jotai";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { toast } from "sonner-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { DiskovarrDetails } from "@/components/diskovarr/Feed";
import { SeerrRequestIcon } from "@/components/seerr/SeerrRequestIcon";
import { Colors } from "@/constants/Colors";
import { BACKGROUND_IMAGE_TRANSITION } from "@/constants/Values";
import useRouter from "@/hooks/useAppRouter";
import { useDiscoverMedia } from "@/hooks/useDiscoverMedia";
import { usePlayMedia } from "@/hooks/usePlayMedia";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { discoverAction } from "@/utils/seerr/discoverDetails";
import {
  MediaType,
  type MovieDetails,
  type TvDetails,
} from "@/utils/seerr/types";

type Props = {
  id: number;
  mediaType: MediaType;
  details?: MovieDetails | TvDetails;
  title: string;
  year?: number;
  overview?: string;
  backdrop?: string;
  poster?: string;
  offersRequest: boolean;
  requestMore: boolean;
  busy: boolean;
  error: boolean;
  retry: () => void;
  request: () => void;
  children?: ReactNode;
};

function Action({
  label,
  icon,
  onPress,
  color = "#212121",
}: {
  label: string;
  icon: ReactNode;
  onPress?: () => void;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      className='flex-row items-center justify-center rounded-2xl px-4 py-3 active:opacity-75'
      style={{ backgroundColor: color, gap: 9, minHeight: 56 }}
    >
      {icon}
      <Text className='text-lg shrink'>{label}</Text>
    </Pressable>
  );
}

export function DiscoverDetails({
  id,
  mediaType,
  details,
  title,
  year,
  overview,
  backdrop,
  poster,
  offersRequest,
  requestMore,
  busy,
  error,
  retry,
  request,
  children,
}: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const headerHeight = useHeaderHeight();
  const playMedia = usePlayMedia();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const [resolving, setResolving] = useState(false);
  const movie = mediaType === MediaType.MOVIE;
  const minutes = movie
    ? (details as MovieDetails | undefined)?.runtime
    : (details as TvDetails | undefined)?.episodeRunTime?.find((m) => m > 0);
  const rating = details?.voteAverage;
  const genres = details?.genres
    ?.map((g) => g.name)
    .filter(Boolean)
    .join(" · ");
  const info = details?.mediaInfo;
  const action = discoverAction(info, offersRequest);
  const media = useDiscoverMedia(id, mediaType, details);
  const { trailer } = media;
  const [failed, setFailed] = useState<string[]>([]);
  const usable = (url?: string | null) =>
    url && !failed.includes(url) ? url : undefined;
  const logo = usable(media.logo);
  const background = usable(media.background) || usable(backdrop);
  const cover = usable(media.cover);
  const showLogo = !cover && !!background && !!logo;
  const hero =
    cover || (showLogo && background) || usable(poster) || usable(media.poster);
  const portrait = !cover && !showLogo;

  async function play() {
    if (!api || !user?.Id || resolving) return;
    setResolving(true);
    try {
      let itemId = info?.jellyfinMediaId || info?.jellyfinMediaId4k;
      // Only search on tap if Seerr reports availability without a library ID.
      if (!itemId && title) {
        const { data } = await getLibraryApi(api).getItems({
          userId: user.Id,
          recursive: true,
          searchTerm: title,
          includeItemTypes: [movie ? "Movie" : "Series"],
          fields: ["ProviderIds"],
          collapseBoxSetItems: false,
          limit: 20,
        });
        itemId = data.Items?.find(
          (i) => Number(i.ProviderIds?.Tmdb) === id,
        )?.Id;
      }
      if (!navigation.isFocused()) return;
      if (!itemId) {
        toast.error(t("seerr.library_match_missing"));
        return;
      }
      if (!movie) {
        const { data } = await getShowApi(api).getNextUp({
          userId: user.Id,
          seriesId: itemId,
          enableResumable: true,
          disableFirstEpisode: false,
          limit: 1,
        });
        if (!navigation.isFocused()) return;
        const episode = data.Items?.[0];
        if (!episode?.Id) {
          router.push({
            pathname: "/(auth)/(tabs)/(search)/series/[id]",
            params: { id: itemId },
          });
          return;
        }
        itemId = episode.Id;
      }
      await playMedia({ itemId, offline: false });
    } catch {
      toast.error(t("seerr.library_match_missing"));
    } finally {
      setResolving(false);
    }
  }

  async function watchTrailer() {
    if (!trailer) return;
    const app =
      Platform.OS === "android"
        ? `vnd.youtube:${trailer}`
        : `youtube://www.youtube.com/watch?v=${trailer}`;
    try {
      await Linking.openURL(app);
    } catch {
      Linking.openURL(`https://www.youtube.com/watch?v=${trailer}`).catch(() =>
        toast.error(t("common.no_trailer_available")),
      );
    }
  }

  function primary() {
    if (busy || resolving)
      return (
        <ActivityIndicator style={{ height: 56 }} color={Colors.primary} />
      );
    if (error)
      return (
        <Action
          label={t("home.retry")}
          icon={<Ionicons name='refresh' size={20} color='white' />}
          onPress={retry}
        />
      );
    switch (action) {
      case "play":
      case "available":
      case "partial":
        return (
          <Action
            label={t("common.play")}
            icon={
              <Ionicons name='play-circle-outline' size={23} color='white' />
            }
            color='#157347'
            onPress={play}
          />
        );
      case "request":
        return (
          <Action
            label={movie ? t("seerr.request_movie") : t("seerr.request_series")}
            icon={<SeerrRequestIcon />}
            color={Colors.primary}
            onPress={request}
          />
        );
      case "requested":
        return (
          <Action
            label={t("seerr.request_status.requested")}
            icon={<Ionicons name='time-outline' size={22} color='white' />}
          />
        );
      case "processing":
        return (
          <Action
            label={t("seerr.request_status.processing")}
            icon={<ActivityIndicator color='white' />}
          />
        );
      case "blocklisted":
        return (
          <Action
            label={t("seerr.request_status.blocklisted")}
            icon={<Ionicons name='ban-outline' size={22} color='white' />}
          />
        );
      default:
        return null;
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: "#0a0a0a" }}
      contentContainerStyle={{
        paddingTop: portrait && Platform.OS === "ios" ? headerHeight : 0,
        paddingBottom: 36,
      }}
    >
      {hero && (
        <View style={{ width: "100%", aspectRatio: 16 / 9 }}>
          <Image
            cachePolicy='memory-disk'
            transition={BACKGROUND_IMAGE_TRANSITION}
            contentFit='contain'
            source={{ uri: hero }}
            onError={() => setFailed((urls) => [...urls, hero])}
            style={{ width: "100%", height: "100%" }}
          />
          {showLogo && logo && (
            <Image
              cachePolicy='memory-disk'
              contentFit='contain'
              contentPosition={{ bottom: 0, left: 0 }}
              source={{ uri: logo }}
              onError={() => setFailed((urls) => [...urls, logo])}
              style={{
                position: "absolute",
                left: "6%",
                bottom: "9%",
                width: "58%",
                height: "35%",
              }}
            />
          )}
        </View>
      )}
      <View className='px-4 pt-5' style={{ gap: 16 }}>
        <Text selectable style={{ fontSize: 32 }}>
          {title}
        </Text>
        <View className='flex-row items-center flex-wrap' style={{ gap: 14 }}>
          {!!year && <Text className='text-base text-neutral-400'>{year}</Text>}
          {!!minutes && minutes > 0 && (
            <Text className='text-base text-neutral-400'>
              {minutes >= 60 ? `${Math.floor(minutes / 60)}h ` : ""}
              {minutes % 60}m
            </Text>
          )}
          {!!rating && rating > 0 && (
            <View className='flex-row items-center' style={{ gap: 5 }}>
              <Ionicons name='star-outline' size={17} color='#eabf36' />
              <Text className='text-lg'>{rating.toFixed(1)}</Text>
            </View>
          )}
        </View>
        {!!genres && (
          <Text className='text-base text-neutral-400'>{genres}</Text>
        )}
        {primary()}
        {trailer && (
          <Action
            label={t("seerr.watch_trailer")}
            icon={<Ionicons name='logo-youtube' size={20} color='white' />}
            onPress={watchTrailer}
          />
        )}
        {!!overview && (
          <Text selectable className='text-base leading-6'>
            {overview}
          </Text>
        )}
      </View>
      {id > 0 && (
        <DiskovarrDetails
          diskovarr={media.diskovarr}
          target={{ tmdbId: id, mediaType }}
        />
      )}
      <View className='px-4'>
        {requestMore && !busy && !error && action !== "request" && (
          <Pressable
            accessibilityRole='button'
            onPress={request}
            className='py-4'
          >
            <Text className='text-center text-purple-400'>
              {t("seerr.request_more")}
            </Text>
          </Pressable>
        )}
        {children}
      </View>
    </ScrollView>
  );
}
