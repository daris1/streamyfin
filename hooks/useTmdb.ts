import { useQuery, useQueryClient } from "@tanstack/react-query";
import { InvalidTmdbKey, readKey, tmdbGet, writeKey } from "@/utils/tmdb/client";

const statusKey = ["tmdb", "credentialStatus"] as const;
type Status = { configured: boolean; invalid: boolean; version: number };

// Only the presence and revision of the credential belong in React Query.
export function useTmdb() {
  const client = useQueryClient();
  const status = useQuery({
    queryKey: statusKey,
    queryFn: async (): Promise<Status> => ({
      configured: !!(await readKey()),
      invalid: false,
      version: Date.now(),
    }),
    networkMode: "always",
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
  const version = status.data?.version;
  function markInvalid() {
    client.setQueryData<Status>(statusKey, (previous) =>
      previous && previous.version === version
        ? { ...previous, invalid: true }
        : previous,
    );
  }
  async function request<T>(
    path: string,
    params: Record<string, string>,
    signal: AbortSignal,
  ) {
    try {
      return await tmdbGet<T>(path, params, signal);
    } catch (error) {
      if (error instanceof InvalidTmdbKey && !signal.aborted) markInvalid();
      throw error;
    }
  }
  async function update(key: string | null) {
    await writeKey(key);
    client.setQueryData<Status>(statusKey, {
      configured: !!key,
      invalid: false,
      version: Date.now(),
    });
  }
  return {
    ...status.data,
    ready: !!status.data?.configured && !status.data.invalid,
    pending: status.isPending,
    storageError: status.isError,
    reload: status.refetch,
    request,
    update,
    markInvalid,
  };
}

export type Tmdb = ReturnType<typeof useTmdb>;
