import type { BaseItemDto, MediaSourceInfo } from "@jellyfin/sdk/lib/generated-client";
import { getSubtitleApi } from "@jellyfin/sdk/lib/utils/api";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Directory, File, Paths } from "expo-file-system";
import { useAtomValue } from "jotai";
import { useCallback, useMemo } from "react";
import { Platform } from "react-native";
import { useOpenSubtitlesKey } from "@/hooks/useOpenSubtitlesKey";
import { SAVED_SUBTITLES_CACHE_DIR } from "@/constants/Playback";
import { isPlainFileName, safeNamePart } from "@/providers/Downloads/utils";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import {
  addDownloadedSubtitle,
  type DownloadedSubtitle,
} from "@/utils/atoms/downloadedSubtitles";
import { useSettings } from "@/utils/atoms/settings";
import { markExpectedError } from "@/utils/errors";
import {
  canSearchServerSubtitles,
  SubtitleSearchNotAllowedError,
} from "@/utils/jellyfin/subtitleSearchAccess";
import {
  OpenSubtitlesApi,
  type OpenSubtitlesResult,
} from "@/utils/opensubtitles/api";
import { bestMatch, movieHash } from "@/utils/opensubtitles/bestMatch";
import { jellyfinToResult } from "@/utils/subtitles/subtitleSearchResults";

export interface SubtitleSearchResult {
  id: string;
  name: string;
  providerName: string;
  format: string;
  language: string;
  communityRating?: number;
  downloadCount?: number;
  isHashMatch?: boolean;
  hearingImpaired?: boolean;
  aiTranslated?: boolean;
  machineTranslated?: boolean;
  /** For OpenSubtitles: file ID to download */
  fileId?: number;
  /** Source: 'jellyfin' or 'opensubtitles' */
  source: "jellyfin" | "opensubtitles";
}

export function subtitleFileName(itemId: string, fileId: number) {
  return `${safeNamePart(itemId)}_${fileId}.srt`;
}

function metadataFor(
  itemId: string,
  result: SubtitleSearchResult,
  filePath: string,
  mobile = true,
): DownloadedSubtitle {
  return {
    id: mobile && result.fileId ? `opensubtitles-file-${result.fileId}` : result.id,
    itemId,
    filePath,
    name: mobile ? `${result.language.toUpperCase()} · ${result.name}` : result.name,
    language: result.language,
    format: mobile ? "srt" : result.format,
    source: "opensubtitles",
    downloadedAt: Date.now(),
  };
}

interface UseRemoteSubtitlesOptions {
  itemId: string;
  item: BaseItemDto;
  mediaSourceId?: string | null;
  mediaSource?: MediaSourceInfo | null;
  saveForPlayback?: boolean;
}

/**
 * Convert OpenSubtitles result to unified SubtitleSearchResult
 */
function openSubtitlesToResult(
  sub: OpenSubtitlesResult,
): SubtitleSearchResult | null {
  const firstFile = sub.attributes.files[0];
  if (
    !firstFile ||
    !Number.isSafeInteger(firstFile.file_id) ||
    firstFile.file_id <= 0 ||
    !sub.attributes.language
  )
    return null;

  return {
    id: sub.id,
    name:
      sub.attributes.release || sub.attributes.files[0]?.file_name || "Unknown",
    providerName: "OpenSubtitles",
    format: sub.attributes.format || "srt",
    language: sub.attributes.language,
    communityRating: sub.attributes.ratings,
    downloadCount: sub.attributes.download_count,
    isHashMatch: sub.attributes.moviehash_match === true,
    hearingImpaired: sub.attributes.hearing_impaired,
    aiTranslated: sub.attributes.ai_translated,
    machineTranslated: sub.attributes.machine_translated,
    fileId: firstFile.file_id,
    source: "opensubtitles",
  };
}

/**
 * Hook for searching and downloading remote subtitles
 *
 * Primary: Uses Jellyfin's subtitle API (server-side OpenSubtitles plugin)
 * Fallback: Direct OpenSubtitles API when server has no provider
 */
export function useRemoteSubtitles({
  itemId,
  item,
  mediaSourceId,
  mediaSource,
  saveForPlayback = false,
}: UseRemoteSubtitlesOptions) {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { settings } = useSettings();
  const credential = useOpenSubtitlesKey();
  // Turning the lookup off keeps a stored key but stops direct client lookups.
  const openSubtitlesApiKey =
    settings.openSubtitlesEnabled === false ? undefined : credential.key;

  // Check if we can use OpenSubtitles fallback
  const hasOpenSubtitlesApiKey = Boolean(openSubtitlesApiKey);

  // Create OpenSubtitles API client when API key is available
  const openSubtitlesApi = useMemo(() => {
    if (!openSubtitlesApiKey) return null;
    return credential.client ?? new OpenSubtitlesApi(openSubtitlesApiKey, undefined, credential.account);
  }, [openSubtitlesApiKey, credential.client, credential.account]);

  /**
   * Search for subtitles via Jellyfin API
   */
  const searchJellyfin = useCallback(
    async (language: string): Promise<SubtitleSearchResult[]> => {
      if (!api) throw new Error("API not available");

      const subtitleApi = getSubtitleApi(api);
      const response = await subtitleApi.searchRemoteSubtitles({
        itemId,
        language,
      });

      return (response.data || []).map(jellyfinToResult);
    },
    [api, itemId],
  );

  /**
   * Search for subtitles via OpenSubtitles direct API
   */
  const searchOpenSubtitles = useCallback(
    async (): Promise<SubtitleSearchResult[]> => {
      if (!openSubtitlesApi) {
        throw new Error("OpenSubtitles API key not configured");
      }

      const source = mediaSource ?? (mediaSourceId
        ? item.MediaSources?.find((entry) => entry.Id === mediaSourceId)
        : item.MediaSources?.length === 1 ? item.MediaSources[0] : undefined);
      const episode = item.Type === "Episode";
      const imdbId = item.ProviderIds?.Imdb?.replace(/^tt/i, "");
      const params: Parameters<OpenSubtitlesApi["search"]>[0] = {
        languages: credential.language,
        type: episode ? "episode" : item.Type === "Movie" ? "movie" : undefined,
      };
      const hash = movieHash(source);
      if (hash) params.moviehash = hash;
      if (imdbId && /^\d+$/.test(imdbId)) {
        params.imdbId = imdbId;
      } else if (episode) {
        params.query = item.SeriesName ?? undefined;
      } else {
        params.query = item.Name ?? undefined;
        params.year = item.ProductionYear ?? undefined;
      }
      if (episode) {
        params.seasonNumber = item.ParentIndexNumber ?? undefined;
        params.episodeNumber = item.IndexNumber ?? undefined;
      }
      const response = await openSubtitlesApi.search(params);

      const match = bestMatch(response.data, item, source, params);
      const selected = match && openSubtitlesToResult(match);
      return selected ? [selected] : [];
    },
    [openSubtitlesApi, item, credential.language, mediaSource, mediaSourceId],
  );

  /**
   * Download subtitle via Jellyfin API (saves to server library)
   */
  const downloadJellyfin = useCallback(
    async (subtitleId: string): Promise<void> => {
      if (!api) throw new Error("API not available");

      const subtitleApi = getSubtitleApi(api);
      await subtitleApi.downloadRemoteSubtitles({
        itemId,
        subtitleId,
      });
    },
    [api, itemId],
  );

  /**
   * Download subtitle via OpenSubtitles API (returns local file path)
   *
   * TV and Media options keep metadata so playback can resolve local tracks.
   */
  const downloadOpenSubtitles = useCallback(
    async (
      fileId: number,
      result: SubtitleSearchResult,
    ): Promise<{ path: string; subtitle?: DownloadedSubtitle }> => {
      if (!openSubtitlesApi) {
        throw new Error("OpenSubtitles API key not configured");
      }

      // Reusing a local file does not consume another daily download.
      const subtitlesDir = new Directory(Paths.cache, SAVED_SUBTITLES_CACHE_DIR);
      if (!subtitlesDir.exists) subtitlesDir.create();
      if (saveForPlayback) {
        const saved = new File(subtitlesDir, subtitleFileName(itemId, fileId));
        if (saved.exists && saved.size) {
          const subtitle = metadataFor(itemId, result, saved.uri);
          addDownloadedSubtitle(subtitle);
          return { path: saved.uri, subtitle };
        }
      }
      const response = await openSubtitlesApi.download(fileId, saveForPlayback);
      // Only accept the last path segment of a provider-supplied filename.
      const suggestedFileName = response.file_name?.split(/[/\\]/).pop();
      const originalFileName = isPlainFileName(suggestedFileName)
        ? suggestedFileName
        : `subtitle_${fileId}.srt`;

      const fileName = saveForPlayback
        ? subtitleFileName(itemId, fileId)
        : Platform.isTV
          ? `${safeNamePart(itemId)}_${originalFileName}`
          : originalFileName;
      const destination = new File(subtitlesDir, fileName);
      if (!response.link?.startsWith("https://"))
        throw new Error("Missing download URL");
      const bytes = saveForPlayback ? await openSubtitlesApi.fetchSrt(response.link) : null;
      if (destination.exists && (!saveForPlayback || !destination.size)) destination.delete();
      if (bytes) destination.create();
      try {
        if (bytes) destination.write(bytes);
        else await File.downloadFileAsync(response.link, destination);
        if (bytes && destination.size !== bytes.length) throw new Error("Incomplete subtitle");
      } catch (error) {
        if (destination.exists) destination.delete();
        throw error;
      }

      if (Platform.isTV || saveForPlayback) {
        const subtitleMetadata = metadataFor(itemId, result, destination.uri, saveForPlayback);
        addDownloadedSubtitle(subtitleMetadata);
        return { path: destination.uri, subtitle: subtitleMetadata };
      }

      return { path: destination.uri };
    },
    [openSubtitlesApi, itemId, saveForPlayback],
  );

  /**
   * Search mutation - tries Jellyfin first, falls back to OpenSubtitles
   */
  const searchMutation = useMutation({
    ...(saveForPlayback && { retry: false, networkMode: "always" as const }),
    mutationFn: async ({
      language,
      preferOpenSubtitles = false,
    }: {
      language: string;
      preferOpenSubtitles?: boolean;
    }) => {
      // If user prefers OpenSubtitles and has API key, use it
      if (preferOpenSubtitles && hasOpenSubtitlesApiKey) {
        return searchOpenSubtitles();
      }

      // A user without the subtitle management permission gets a 403 from
      // the server's search. That is an answer about the account, not a
      // failure: don't ask, and say so unless the client-side lookup can
      // take over.
      if (!canSearchServerSubtitles(user)) {
        if (hasOpenSubtitlesApiKey) return searchOpenSubtitles();
        throw markExpectedError(new SubtitleSearchNotAllowedError());
      }

      // Try Jellyfin first
      try {
        const results = await searchJellyfin(language);
        // If no results and we have OpenSubtitles fallback, try it
        if (results.length === 0 && hasOpenSubtitlesApiKey) {
          return searchOpenSubtitles();
        }
        return results;
      } catch (error) {
        // If Jellyfin fails (no provider configured) and we have fallback, use it
        if (hasOpenSubtitlesApiKey) {
          return searchOpenSubtitles();
        }
        // The stored policy can be older than the server's.
        if (isAxiosError(error) && error.response?.status === 403) {
          throw markExpectedError(new SubtitleSearchNotAllowedError());
        }
        throw error;
      }
    },
  });

  /**
   * Download mutation
   */
  const downloadMutation = useMutation({
    ...(saveForPlayback && { retry: false, networkMode: "always" as const }),
    mutationFn: async (result: SubtitleSearchResult) => {
      if (result.source === "jellyfin") {
        await downloadJellyfin(result.id);
        return { type: "server" as const };
      }
      if (result.fileId) {
        const { path, subtitle } = await downloadOpenSubtitles(
          result.fileId,
          result,
        );
        return { type: "local" as const, path, subtitle };
      }
      throw new Error("Invalid subtitle result");
    },
  });

  return {
    language: credential.language,
    keyPending: credential.pending,
    keyFailed: credential.failed,
    // State
    hasOpenSubtitlesApiKey,
    isSearching: searchMutation.isPending,
    isDownloading: downloadMutation.isPending,
    searchError: searchMutation.error,
    downloadError: downloadMutation.error,
    searchResults: searchMutation.data,

    // Actions
    search: searchMutation.mutate,
    searchAsync: searchMutation.mutateAsync,
    download: downloadMutation.mutate,
    downloadAsync: downloadMutation.mutateAsync,
    reset: () => {
      searchMutation.reset();
      downloadMutation.reset();
    },
  };
}
