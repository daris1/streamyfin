import { fetch } from "expo/fetch";
import * as SecureStore from "expo-secure-store";
import { createDiskovarr, serverAddress } from "./client";

jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "sha256" },
  digestStringAsync: async (_: string, s: string) => s,
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));
const http = jest.mocked(fetch);
const base = "https://example.org";
const client = createDiskovarr(base, "account", "Alice", "a-b");
const cookie = "diskovarr.react.sid=example";
const verified = {
  authenticated: true,
  user: { id: "jf_ab", provider: "jellyfin", hasJellyfin: true },
};
function reply(data: unknown, status = 200) {
  http.mockResolvedValueOnce({
    ok: status === 200,
    status,
    json: async () => data,
    headers: { get: () => `${cookie}; HttpOnly` },
  } as unknown as Awaited<ReturnType<typeof fetch>>);
}
beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(cookie);
});
test("only accepts HTTP(S) addresses without inline credentials", () => {
  expect(serverAddress(" https://example.org/disk/ ")).toBe(`${base}/disk`);
  for (const url of [
    "file:///a",
    "https://a:b@host",
    "http://host?secret=1",
    "bad",
  ])
    expect(serverAddress(url)).toBe("");
});
test("verifies Jellyfin identity before storing only the session and restores it", async () => {
  reply({ status: "authorized" });
  reply(verified);
  reply(verified);
  await client.login("test");
  expect(http).toHaveBeenNthCalledWith(
    1,
    `${base}/auth/jellyfin/login`,
    expect.objectContaining({
      method: "POST",
      credentials: "omit",
      redirect: "error",
      body: JSON.stringify({ username: "Alice", password: "test" }),
    }),
  );
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
    expect.any(String),
    cookie,
    expect.any(Object),
  );
  expect(await client.connected()).toBe(true);
  expect(http).toHaveBeenLastCalledWith(
    `${base}/auth/check-auth`,
    expect.objectContaining({
      headers: expect.objectContaining({ Cookie: cookie }),
    }),
  );
});
test("rejects mismatched and expired sessions", async () => {
  reply({ status: "authorized" });
  reply({ ...verified, user: { ...verified.user, id: "jf_other" } });
  reply({ authenticated: false });
  await expect(client.login("test")).rejects.toThrow();
  expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  expect(await client.connected()).toBe(false);
});
test("synchronizes the quiz and preserves metadata across a full PUT", async () => {
  const entry = {
    kind: "title",
    sentiment: "love",
    entity_name: "A",
    metadata: { year: 1998 },
  };
  reply({ results: [{ name: "Drama" }] });
  reply({ entries: [{ ...entry, metadata: JSON.stringify(entry.metadata) }] });
  reply({ ok: true });
  expect(await client.genres()).toEqual(["Drama"]);
  await client.save(await client.taste());
  expect(http).toHaveBeenLastCalledWith(
    `${base}/api/user/taste`,
    expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ entries: [entry] }),
    }),
  );
});
test("handles cold pools, ignores trending, requests external similarity and dismisses the typed id", async () => {
  const target = { mediaType: "tv" as const, tmdbId: 14 };
  const pool = { topPicks: [target], tvShows: [], movies: [], anime: [] };
  reply({ status: "building" });
  reply({ ...pool, trendingTV: [target] });
  reply({ similar: [target] });
  reply({ success: true });
  reply({ items: [{ source: "explore", ...target }] });
  expect(await client.pool()).toBeNull();
  expect(await client.pool()).toEqual(pool);
  expect(await client.similar(target)).toEqual([target]);
  expect(http).toHaveBeenLastCalledWith(
    `${base}/api/search/similar?tmdbId=14&type=tv&hideLibrary=true`,
    expect.anything(),
  );
  await client.dismiss(target);
  expect(http).toHaveBeenLastCalledWith(
    `${base}/api/explore/dismiss`,
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ tmdbId: 14, mediaType: "tv" }),
    }),
  );
  expect(await client.blacklist()).toEqual(["tv-14"]);
});
test("fails closed on proxy responses, missing keys and malformed preferences", async () => {
  reply("login");
  reply({}, 503);
  reply({ entries: [null] });
  await expect(client.pool()).rejects.toThrow();
  await expect(client.pool()).rejects.toThrow("503");
  await expect(client.taste()).rejects.toThrow();
});

test("tests the server's configured Jellyfin provider without sending credentials", async () => {
  reply({ jellyfin: true, plex: false });
  expect(await client.supportsJellyfin()).toBe(true);
  expect(http).toHaveBeenCalledWith(
    `${base}/auth/providers`,
    expect.objectContaining({ method: "GET", body: undefined }),
  );
});
