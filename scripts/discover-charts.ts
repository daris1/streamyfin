// Standalone server. Never import this module from the Expo app.
import type { Kind, PickItem } from "../utils/diskovarr/model";

const token = process.env.TMDB_READ_TOKEN;
if (!token) throw new Error("Set TMDB_READ_TOKEN on the charts server");

type Result = {
  id: number;
  media_type?: string;
  adult?: boolean;
  title?: string;
  name?: string;
  poster_path?: string;
  release_date?: string;
  first_air_date?: string;
};

async function load(path: string, kind: Kind | "all") {
  const response = await fetch(`https://api.themoviedb.org/3/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!response.ok) throw new Error("TMDB unavailable");
  const data = (await response.json()) as {
    results: Result[];
    total_pages: number;
  };
  const items: PickItem[] = [];
  for (const result of data.results) {
    const mediaType = kind === "all" ? result.media_type : kind;
    const title = result.title || result.name;
    if (
      (mediaType !== "movie" && mediaType !== "tv") ||
      result.adult ||
      !title ||
      !Number.isSafeInteger(result.id)
    ) continue;
    items.push({
      mediaType,
      title,
      tmdbId: result.id,
      posterUrl: result.poster_path,
      year: Number((result.release_date || result.first_air_date)?.slice(0, 4)) || undefined,
      genres: [],
    });
  }
  return { items, pages: Math.min(data.total_pages, 500) };
}

const cache = new Map<string, { expires: number; data: ReturnType<typeof load> }>();
const sixHours = 6 * 60 * 60 * 1000;

Bun.serve({
  hostname: process.env.CHARTS_HOST || "127.0.0.1",
  port: Number(process.env.PORT || 3233),
  async fetch(request) {
    const url = new URL(request.url);
    const [chart, kind, language] = ["chart", "kind", "language"].map((key) =>
      url.searchParams.get(key),
    );
    const page = Number(url.searchParams.get("page"));
    if (
      request.method !== "GET" ||
      url.pathname !== "/charts" ||
      (chart !== "weekly" && chart !== "popular" && chart !== "top_rated") ||
      (kind !== "movie" && kind !== "tv" && !(kind === "all" && chart === "weekly")) ||
      !language || !/^[a-z]{2}(-[A-Z]{2})?$/.test(language) ||
      !Number.isInteger(page) || page < 1 || page > (chart === "weekly" ? 1 : 500)
    ) return new Response(null, { status: 400 });

    const endpoint = chart === "weekly" ? `trending/${kind}/week` : `${kind}/${chart}`;
    const path = `${endpoint}?language=${language}&page=${page}`;
    let entry = cache.get(path);
    if (!entry || entry.expires <= Date.now()) {
      if (cache.size >= 512) cache.delete(cache.keys().next().value!);
      entry = { expires: Date.now() + sixHours, data: load(path, kind) };
      cache.set(path, entry);
    }
    try {
      return Response.json(await entry.data);
    } catch {
      if (cache.get(path) === entry) cache.delete(path);
      return new Response(null, { status: 502 });
    }
  },
});
