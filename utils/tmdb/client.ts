import { fetch } from "expo/fetch";
import * as SecureStore from "expo-secure-store";

const storageKey = "tmdb.apiKey";

export class InvalidTmdbKey extends Error {}
export class TmdbStorageError extends Error {}

export async function readKey() {
  try {
    return await SecureStore.getItemAsync(storageKey);
  } catch {
    throw new TmdbStorageError();
  }
}

export async function writeKey(key: string | null) {
  try {
    if (key === null) await SecureStore.deleteItemAsync(storageKey);
    else
      await SecureStore.setItemAsync(storageKey, key, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
  } catch {
    throw new TmdbStorageError();
  }
}

export async function tmdbGet<T>(
  path: string,
  params: Record<string, string>,
  signal?: AbortSignal,
  candidate?: string,
): Promise<T> {
  const key = candidate ?? (await readKey());
  if (!key) throw new InvalidTmdbKey();
  const query = new URLSearchParams(params);
  const headers: Record<string, string> = {};
  if (/^[a-f0-9]{32}$/i.test(key)) query.set("api_key", key);
  else if (/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key))
    headers.Authorization = `Bearer ${key}`;
  else throw new InvalidTmdbKey();

  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel);
  const timer = setTimeout(cancel, 12000);
  try {
    const response = await fetch(
      `https://api.themoviedb.org/3/${path}?${query}`,
      { headers, signal: controller.signal, credentials: "omit", redirect: "error" },
    );
    if (response.status === 401 || response.status === 403)
      throw new InvalidTmdbKey();
    if (!response.ok) throw new Error();
    return (await response.json()) as T;
  } catch (error) {
    // Never propagate native errors containing a request URL or headers.
    if (error instanceof InvalidTmdbKey) throw error;
    throw new Error("TMDB request failed");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

export async function checkKey(candidate?: string) {
  const result = await tmdbGet<{ images?: { secure_base_url?: string } }>(
    "configuration",
    {},
    undefined,
    candidate,
  );
  if (!result.images?.secure_base_url) throw new Error("Invalid TMDB response");
}
