import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import type { BaseItemDto, MediaSourceInfo } from "@jellyfin/sdk/lib/generated-client";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, TouchableOpacity, View } from "react-native";
import { toast } from "sonner-native";
import { Text } from "@/components/common/Text";
import { subtitleFileName, type SubtitleSearchResult, useRemoteSubtitles } from "@/hooks/useRemoteSubtitles";
import { useSettings } from "@/utils/atoms/settings";
import { subtitleErrorKey } from "@/utils/opensubtitles/api";
import { movieHash } from "@/utils/opensubtitles/bestMatch";
import { savedSubtitleFiles } from "@/utils/subtitles/savedSubtitles";
import { localSubtitleIndex, SUBTITLES_OFF } from "@/utils/subtitles/subtitleIndex";

// A sheet can be dismissed and reopened while its request is still in flight.
const pendingItems = new Set<string>();

export function OpenSubtitlesSearch({ item, mediaSource, selected, onSelect }: {
  item: BaseItemDto;
  mediaSource?: MediaSourceInfo;
  selected: number;
  onSelect: (index: number, path?: string) => void;
}) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const itemId = item.Id ?? "";
  const remote = useRemoteSubtitles({ item, itemId, mediaSource, saveForPlayback: true });
  const [files, setFiles] = useState(() => savedSubtitleFiles(itemId));
  const [picked, setPicked] = useState(selected);
  const [busy, setBusy] = useState<string>();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const identified = /^(tt)?\d+$/i.test(item.ProviderIds?.Imdb ?? "");
  const searchable =
    itemId &&
    (movieHash(mediaSource) || identified ||
      (item.Type === "Episode"
        ? item.SeriesName && item.ParentIndexNumber != null && item.IndexNumber != null
        : item.Name));

  function hint() {
    if (settings.openSubtitlesEnabled === false) return t("open_subtitles.disabled");
    if (remote.keyFailed) return t("open_subtitles.storage");
    if (!remote.hasOpenSubtitlesApiKey) return t("open_subtitles.missing");
    if (!searchable) return t("open_subtitles.metadata");
    return null;
  }

  function select(index: number, path?: string) {
    setPicked(index);
    onSelect(index, path);
  }

  async function run(result?: SubtitleSearchResult) {
    if (busy || hint()) return;
    if (pendingItems.has(itemId)) {
      toast.info(t("open_subtitles.pending"));
      return;
    }
    pendingItems.add(itemId);
    setBusy(result?.id ?? "search");
    try {
      if (!result) {
        const matches = await remote.searchAsync({
          language: remote.language,
          preferOpenSubtitles: true,
        });
        if (!mounted.current) return;
        if (matches.length) toast.success(t("open_subtitles.found"));
        else toast.error(t("open_subtitles.no_match"));
        return;
      }
      const download = await remote.downloadAsync(result);
      if (!mounted.current || download.type !== "local") return;
      const saved = savedSubtitleFiles(itemId);
      const position = saved.findIndex((file) => file.filePath === download.path);
      if (position < 0) throw new Error("Subtitle not saved");
      setFiles(saved);
      select(localSubtitleIndex(position), download.path);
      toast.success(t("open_subtitles.downloaded"));
    } catch (error) {
      if (mounted.current)
        toast.error(t(subtitleErrorKey(error, result ? "download_error" : "api")));
    } finally {
      pendingItems.delete(itemId);
      if (mounted.current) setBusy(undefined);
    }
  }

  const searching = busy === "search";
  const message = hint();
  const result = remote.searchResults?.[0];
  const fileId = result?.fileId;
  const downloaded = fileId && files.some(({ filePath }) =>
    filePath.endsWith(`/${subtitleFileName(itemId, fileId)}`),
  );
  const languageLabel = t(remote.language === "de" ? "open_subtitles.german" : "open_subtitles.english");
  return (
    <View style={{ padding: 16, rowGap: 12 }}>
      {files.length > 0 && [
        { name: t("common.none"), filePath: "" },
        ...files,
      ].map(({ name, filePath }, row) => {
        const index = row ? localSubtitleIndex(row - 1) : SUBTITLES_OFF;
        return (
          <TouchableOpacity
            key={filePath}
            accessibilityRole='radio'
            accessibilityState={{ checked: picked === index }}
            disabled={!!busy}
            onPress={() => select(index, filePath || undefined)}
            className='flex-row items-center py-2'
            style={{ columnGap: 12 }}
          >
            <Text className='flex-1'>{name}</Text>
            <Ionicons name={picked === index ? "checkmark-circle" : "ellipse-outline"}
              color={picked === index ? "#ad65ef" : "#aaa"} size={22} />
          </TouchableOpacity>
        );
      })}
      {(searching || !files.length) && (
        <View className='flex-row items-center' style={{ columnGap: 16 }}>
          <MaterialIcons name='closed-caption' size={26} color='#d8b4fe' />
          <View style={{ flex: 1, minWidth: 0, rowGap: 4 }}>
            <Text>{t(searching ? "open_subtitles.searching" : "open_subtitles.empty")}</Text>
            <Text className='text-sm text-neutral-400'>
              {t(searching ? "open_subtitles.looking" : "open_subtitles.description")}
            </Text>
          </View>
          {searching && <ActivityIndicator color='#c084fc' />}
        </View>
      )}
      {remote.keyPending ? <ActivityIndicator color='#c084fc' /> : message ? (
        <Text className='text-sm text-purple-300'>{message}</Text>
      ) : !searching && (
        <View style={{ rowGap: 12 }}>
          <TouchableOpacity
            accessibilityRole='button'
            disabled={!!busy}
            onPress={() => void run()}
            className='flex-row items-center justify-center bg-purple-800 rounded-xl p-3'
            style={{ columnGap: 8 }}
          >
            <Ionicons name='search' color='white' size={20} />
            <Text style={{ flexShrink: 1, textAlign: "center" }}>
              {t("open_subtitles.search")}
            </Text>
          </TouchableOpacity>
          {remote.searchResults?.length === 0 && (
            <Text className='text-sm text-neutral-400'>
              {t("open_subtitles.no_match")}
            </Text>
          )}
          {result && !downloaded && (
            <TouchableOpacity
              accessibilityRole='button'
              disabled={!!busy}
              accessibilityLabel={`${t("player.download")}, ${languageLabel}, ${t("open_subtitles.best_match")}`}
              onPress={() => void run(result)}
              className='flex-row items-center border-t border-neutral-700 pt-3'
              style={{ columnGap: 8 }}
            >
              <Text className='flex-1'>
                {languageLabel} · {t("open_subtitles.best_match")}
              </Text>
              {busy === result.id ? <ActivityIndicator color='#c084fc' /> : (
                <Ionicons name='download-outline' color='#c084fc' size={22} />
              )}
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}
