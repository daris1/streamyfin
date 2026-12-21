import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import { useNetworkAwareQueryClient } from "@/hooks/useNetworkAwareQueryClient";

// Query keys that depend on the set of library items. Kept in sync with the
// LibraryChanged handler in WebSocketProvider.
const PRELOADED_KEYS = [
  ["library-items", "combined-video"],
  ["hidden-video-ids"],
  ["video-genres"],
];

const LIBRARY_QUERY_KEYS = [
  ["home"],
  ["library-items"],
  ["hidden-video-ids"],
  ["nextUp-all"],
  ["nextUp"],
  ["resumeItems"],
];

/**
 * Fallback refresh for newly added/removed content.
 *
 * The primary path is the server's `LibraryChanged` WebSocket event (handled in
 * WebSocketProvider). This hook is a safety net for cases where the socket was
 * down or the change happened while the screen was unfocused: when the screen
 * regains focus, it invalidates the library-dependent queries so React Query
 * refetches the latest content.
 *
 * A preloaded tab may first gain focus long after mount. Recheck only its
 * stale queries then, without invalidating Home or cancelling ongoing fetches.
 */
export function useRefreshLibraryOnFocus({
  preloaded = false,
  throttleMs = 30_000,
} = {}) {
  const queryClient = useNetworkAwareQueryClient();
  const lastRefreshRef = useRef<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      const last = lastRefreshRef.current;
      if (last !== null && now - last < throttleMs) {
        return;
      }
      lastRefreshRef.current = now;

      if (last === null && !preloaded) return;
      const keys = last === null ? PRELOADED_KEYS : LIBRARY_QUERY_KEYS;
      for (const queryKey of keys) {
        queryClient.invalidateQueries(
          {
            queryKey,
            predicate: (query) =>
              (last !== null &&
                query.queryKey[1] !== "combined-video" &&
                query.queryKey[0] !== "hidden-video-ids") ||
              (query.isActive() &&
                query.state.fetchStatus === "idle" &&
                query.isStale()),
          },
          { cancelRefetch: false },
        );
      }
    }, [queryClient, preloaded, throttleMs]),
  );
}
