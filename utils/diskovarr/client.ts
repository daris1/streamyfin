import { fetch } from "expo/fetch";
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import type { PickItem, Pool, Target, Taste } from "./model";

export function serverAddress(value: string) {
  try {
    const url = new URL(value.trim());
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.password ||
      url.username ||
      url.search ||
      url.hash
    )
      return "";
    return url.toString().replace(/\/+$/, "");
  } catch {
    return "";
  }
}
export function createDiskovarr(
  address: string,
  account: string,
  username: string,
  userId: string,
) {
  const key = () =>
    digestStringAsync(
      CryptoDigestAlgorithm.SHA256,
      JSON.stringify([account, address]),
    ).then((hash) => `diskovarr.${hash}`);
  async function request(
    path: string,
    method = "GET",
    body?: unknown,
    cookie?: string,
  ) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(address + path, {
        method,
        credentials: "omit",
        redirect: "error",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) throw Error(`Diskovarr HTTP ${response.status}`);
      return { data: await response.json(), headers: response.headers };
    } finally {
      clearTimeout(timer);
    }
  }
  async function api(path: string, method?: string, body?: unknown) {
    const cookie = await SecureStore.getItemAsync(await key());
    if (!cookie) throw Error("Diskovarr session required");
    return (await request(`/api${path}`, method, body, cookie)).data;
  }
  async function check(cookie: string) {
    const { data } = await request(
      "/auth/check-auth",
      "GET",
      undefined,
      cookie,
    );
    if (
      !data.authenticated ||
      data.user?.provider !== "jellyfin" ||
      !data.user.hasJellyfin
    )
      return false;
    const id = String(data.user.id);
    if (id.startsWith("jf_"))
      return (
        id.slice(3).replaceAll("-", "").toLowerCase() ===
        userId.replaceAll("-", "").toLowerCase()
      );
    const link = await request("/api/user/link", "GET", undefined, cookie);
    return (
      link.data.jellyfin?.username?.toLowerCase() === username.toLowerCase()
    );
  }
  return {
    async supportsJellyfin() {
      const { data } = await request("/auth/providers");
      return data.jellyfin === true;
    },
    async login(password: string) {
      const { data, headers } = await request("/auth/jellyfin/login", "POST", {
        username,
        password,
      });
      const cookie = headers
        .get("set-cookie")
        ?.match(/(?:^|,\s*)(diskovarr\.react\.sid=[^;,\s]+)/)?.[1];
      if (data.status !== "authorized" || !cookie || !(await check(cookie)))
        throw Error("Diskovarr login failed");
      await SecureStore.setItemAsync(await key(), cookie, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    },
    async connected() {
      const cookie = await SecureStore.getItemAsync(await key());
      return cookie ? check(cookie) : false;
    },
    async blacklist(): Promise<string[]> {
      const { items } = await api("/blacklist");
      return items
        .filter((i: { source: string }) => i.source === "explore")
        .map((i: Target) => `${i.mediaType}-${i.tmdbId}`);
    },
    async taste(): Promise<Taste[]> {
      const { entries } = await api("/user/taste");
      if (
        !Array.isArray(entries) ||
        entries.some(
          (e) =>
            typeof e?.entity_name !== "string" ||
            !["love", "avoid"].includes(e.sentiment) ||
            typeof e.kind !== "string",
        )
      )
        throw Error("Invalid taste");
      return entries.map((e) =>
        typeof e.metadata === "string"
          ? { ...e, metadata: JSON.parse(e.metadata) }
          : e,
      );
    },
    async save(entries: Taste[]) {
      if (!(await api("/user/taste", "PUT", { entries })).ok)
        throw Error("Taste save failed");
    },
    async genres(): Promise<string[]> {
      const { results } = await api("/user/taste/suggest?type=genre");
      return results
        .map((g: { name: string }) => g.name)
        .filter((name: unknown) => typeof name === "string");
    },
    async pool(): Promise<Pool | null> {
      const data = await api("/explore/recommendations");
      if (data.status === "building") return null;
      const { topPicks, movies, tvShows, anime } = data;
      if (![topPicks, movies, tvShows, anime].every(Array.isArray))
        throw Error("Invalid recommendations");
      return { topPicks, movies, tvShows, anime };
    },
    async trailer({ tmdbId, mediaType }: Target): Promise<string | null> {
      const { trailerKey } = await api(
        `/trailer?tmdbId=${tmdbId}&mediaType=${mediaType}`,
      );
      return typeof trailerKey === "string" && /^[\w-]{11}$/.test(trailerKey)
        ? trailerKey
        : null;
    },
    async similar({ tmdbId, mediaType }: Target): Promise<PickItem[]> {
      const data = await api(
        "/search/similar?tmdbId=" +
          tmdbId +
          "&type=" +
          mediaType +
          "&hideLibrary=true",
      );
      if (!Array.isArray(data.similar)) throw Error("Invalid similar");
      return data.similar;
    },
    async dismiss({ tmdbId, mediaType }: Target) {
      if (
        !(await api("/explore/dismiss", "POST", { tmdbId, mediaType })).success
      )
        throw Error("Dismiss failed");
    },
  };
}
