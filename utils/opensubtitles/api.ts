/**
 * OpenSubtitles REST API Client
 * Docs: https://opensubtitles.stoplight.io/docs/opensubtitles-api
 *
 * This is a fallback for when the Jellyfin server doesn't have a subtitle provider configured.
 */

const OPENSUBTITLES_API_URL = "https://api.opensubtitles.com/api/v1";

export type OpenSubtitlesLanguage = "en" | "de";

export interface OpenSubtitlesSearchParams {
  type?: "movie" | "episode";
  /** IMDB ID (without "tt" prefix) */
  imdbId?: string;
  moviehash?: string;
  /** Title for text search */
  query?: string;
  /** Year of release */
  year?: number;
  languages: OpenSubtitlesLanguage;
  /** Season number for TV shows */
  seasonNumber?: number;
  /** Episode number for TV shows */
  episodeNumber?: number;
}

export interface OpenSubtitlesFile {
  file_id: number;
  file_name: string;
}

export interface OpenSubtitlesFeatureDetails {
  imdb_id: number;
  parent_title?: string;
  title: string;
  year: number;
  feature_type: string;
  season_number?: number;
  episode_number?: number;
}

export interface OpenSubtitlesAttributes {
  subtitle_id: string;
  moviehash_match?: boolean;
  language: string;
  download_count: number;
  hearing_impaired: boolean;
  ai_translated: boolean;
  machine_translated: boolean;
  fps: number;
  format: string;
  from_trusted: boolean;
  foreign_parts_only: boolean;
  release: string;
  files: OpenSubtitlesFile[];
  feature_details: OpenSubtitlesFeatureDetails;
  ratings: number;
}

export interface OpenSubtitlesResult {
  id: string;
  type: string;
  attributes: OpenSubtitlesAttributes;
}

export interface OpenSubtitlesSearchResponse {
  total_count: number;
  total_pages: number;
  page: number;
  data: OpenSubtitlesResult[];
}

export interface OpenSubtitlesDownloadResponse {
  link: string;
  file_name: string;
  requests: number;
  remaining: number;
  message: string;
  reset_time: string;
  reset_time_utc: string;
}

export function subtitleErrorKey(
  error: unknown,
  fallback: "storage" | "download_error" | "api",
) {
  if (error instanceof OpenSubtitlesNetworkError) return "open_subtitles.network";
  if (!(error instanceof OpenSubtitlesApiError))
    return `open_subtitles.${fallback}` as const;
  switch (error.statusCode) {
    case 401:
    case 403:
      return "open_subtitles.auth";
    case 406:
    case 429:
      return "open_subtitles.limit";
    default:
      return "open_subtitles.api";
  }
}

export class OpenSubtitlesNetworkError extends Error {}

export class OpenSubtitlesApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public stage = "API",
  ) {
    super(message);
    this.name = "OpenSubtitlesApiError";
  }
}

// Keep only known categories. Server text may echo credentials or signed links.
function rejection(status: number, body: unknown) {
  const { message, errors, error } = (body ?? {}) as Record<string, unknown>;
  const detail = [message, error, ...(Array.isArray(errors) ? errors : [])]
    .filter((value) => typeof value === "string").join(" ");
  if (status === 429) return "Rate limit reached";
  if (status === 406 || /quota|download limit|maximum downloads/i.test(detail))
    return "Daily download quota exhausted";
  if (/api[-_ ]?key|consumer/i.test(detail)) return "API key rejected";
  if (/user[-_ ]?agent/i.test(detail)) return "User-Agent rejected";
  if (/file[-_ ]?id/i.test(detail)) return "Invalid or unavailable file_id";
  if (/sub_format|unsupported format/i.test(detail)) return "Subtitle format rejected";
  if (/token|log ?in|authenticat/i.test(detail) || status === 401)
    return "Sign in again in Audio & subtitles";
  if (status === 403) return "Permission denied";
  if (status === 404) return "Resource not found";
  if (status >= 500) return "Service unavailable";
  return "Request rejected";
}

export function subtitleDiagnostic(error: unknown) {
  if (!(error instanceof OpenSubtitlesApiError)) return "";
  const status = error.statusCode ? ` HTTP ${error.statusCode}` : "";
  return ` (${error.stage}${status} · ${error.message})`;
}

export type OpenSubtitlesAccount = { username: string; password: string };
type Session = { token: string; base: string };

/**
 * Mapping between ISO 639-1 (2-letter) and ISO 639-2B (3-letter) language codes
 */
const ISO_639_MAPPING: Record<string, string> = {
  en: "eng",
  es: "spa",
  fr: "fre",
  de: "ger",
  it: "ita",
  pt: "por",
  ru: "rus",
  ja: "jpn",
  ko: "kor",
  zh: "chi",
  ar: "ara",
  pl: "pol",
  nl: "dut",
  sv: "swe",
  no: "nor",
  da: "dan",
  fi: "fin",
  tr: "tur",
  cs: "cze",
  el: "gre",
  he: "heb",
  hu: "hun",
  ro: "rum",
  th: "tha",
  vi: "vie",
  id: "ind",
  ms: "may",
  bg: "bul",
  hr: "hrv",
  sk: "slo",
  sl: "slv",
  uk: "ukr",
};

// Reverse mapping: 3-letter to 2-letter
const ISO_639_REVERSE: Record<string, string> = Object.fromEntries(
  Object.entries(ISO_639_MAPPING).map(([k, v]) => [v, k]),
);

/**
 * Convert ISO 639-2B (3-letter) to ISO 639-1 (2-letter) language code
 * OpenSubtitles REST API uses 2-letter codes
 */
function toIso6391(code: string): string {
  code = code.toLowerCase();
  if (code === "deu") return "de";
  if (code === "fra") return "fr";
  if (code === "zho") return "zh";
  if (code.length === 2) return code;
  return ISO_639_REVERSE[code.toLowerCase()] || code;
}

/**
 * OpenSubtitles API client for direct subtitle fetching
 */
export class OpenSubtitlesApi {
  private apiKey: string;
  private userAgent: string;

  private session?: Session;

  constructor(
    apiKey: string,
    userAgent = "Streamyfin v1.0",
    private account?: OpenSubtitlesAccount,
  ) {
    this.apiKey = apiKey;
    this.userAgent = userAgent;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    session?: Session,
  ): Promise<T> {
    const stage = endpoint.split("?")[0];
    const url = `${session?.base ?? OPENSUBTITLES_API_URL}${endpoint}`;
    const headers: HeadersInit = {
      "Api-Key": this.apiKey,
      Accept: "application/json",
      ...(options.body && { "Content-Type": "application/json" }),
      ...(session && { Authorization: `Bearer ${session.token}` }),
      "User-Agent": this.userAgent,
      ...options.headers,
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });
      const data = await response.json().catch(() => undefined);
      if (!response.ok)
        throw new OpenSubtitlesApiError(rejection(response.status, data), response.status, stage);
      if (!data || typeof data !== "object" || Array.isArray(data))
        throw new OpenSubtitlesApiError("Invalid JSON response", response.status, stage);
      if (stage === "/download" && !("link" in data))
        throw new OpenSubtitlesApiError(rejection(response.status, data), response.status, stage);
      return data as T;
    } catch (error) {
      if (error instanceof OpenSubtitlesApiError) throw error;
      throw new OpenSubtitlesNetworkError();
    } finally {
      clearTimeout(timeout);
    }
  }

  // Exercise the protected search endpoint without requesting a download.
  async verify(language: OpenSubtitlesLanguage) {
    await this.search({ imdbId: "0133093", languages: language, type: "movie" });
  }

  async search(
    params: OpenSubtitlesSearchParams,
  ): Promise<OpenSubtitlesSearchResponse> {
    const queryParams = new URLSearchParams();

    if (params.moviehash) {
      queryParams.set("moviehash", params.moviehash);
      queryParams.set("moviehash_match", "include");
    }
    if (params.type) queryParams.set("type", params.type);
    if (params.imdbId)
      queryParams.set("imdb_id", params.imdbId.replace(/^tt/i, ""));
    if (params.query) {
      queryParams.set("query", params.query);
    }
    if (params.year) {
      queryParams.set("year", params.year.toString());
    }
    queryParams.set("languages", params.languages);
    if (params.seasonNumber !== undefined) {
      queryParams.set("season_number", params.seasonNumber.toString());
    }
    if (params.episodeNumber !== undefined) {
      queryParams.set("episode_number", params.episodeNumber.toString());
    }

    const result = await this.request<OpenSubtitlesSearchResponse>(
      `/subtitles?${queryParams.toString()}`,
    );
    if (!Array.isArray(result?.data))
      throw new OpenSubtitlesApiError("Invalid search response");
    return {
      ...result,
      data: result.data.filter(
        (entry) => entry.attributes?.language === params.languages,
      ),
    };
  }

  async login() {
    if (!this.account) return;
    const { token, base_url } = await this.request<{ token: string; base_url?: string }>(
      "/login",
      { method: "POST", body: JSON.stringify(this.account) },
    );
    if (typeof token !== "string" || !token.trim())
      throw new OpenSubtitlesApiError("Missing access token", undefined, "/login");
    const host = typeof base_url === "string"
      ? base_url.replace(/^https?:\/\//i, "").split("/")[0] : "";
    const base = /^([a-z0-9-]+\.)+opensubtitles\.com$/i.test(host)
      ? `https://${host}/api/v1` : OPENSUBTITLES_API_URL;
    this.session = { token, base };
  }

  async download(fileId: number, asSrt = false): Promise<OpenSubtitlesDownloadResponse> {
    if (!Number.isSafeInteger(fileId) || fileId <= 0)
      throw new OpenSubtitlesApiError("Invalid file_id", undefined, "/download");
    const send = () => this.request<OpenSubtitlesDownloadResponse>("/download", {
      method: "POST",
      body: JSON.stringify({ file_id: fileId, sub_format: asSrt ? "srt" : undefined }),
    }, this.session);
    const previous = this.session;
    if (this.account && !previous) await this.login();
    // Only retry a rejected cached token. Replaying a timeout could spend quota twice.
    const response = await send().catch(async (error) => {
      if (!previous || !(error instanceof OpenSubtitlesApiError) || error.statusCode !== 401)
        throw error;
      await this.login();
      return send();
    });
    if (typeof response.link !== "string" || !/^https:\/\/[^/\s]+\//i.test(response.link))
      throw new OpenSubtitlesApiError("Missing or invalid HTTPS link", undefined, "/download");
    return response;
  }

  // Never send API credentials to the temporary file host.
  async fetchSrt(link: string) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(link, {
        headers: { "User-Agent": this.userAgent },
        credentials: "omit",
        signal: controller.signal,
      });
      if (!response.ok)
        throw new OpenSubtitlesApiError("File request failed", response.status, "GET file");
      const bytes = new Uint8Array(await response.arrayBuffer());
      // Check for a timed cue without re-encoding non-UTF8 subtitle text.
      const prefix = String.fromCharCode(...bytes.subarray(0, 4096));
      if (!/\d+:\d{2}:\d{2}[,.]\d+\s*-->\s*\d+:\d{2}:\d{2}/.test(prefix))
        throw new OpenSubtitlesApiError("Invalid SRT data", response.status, "GET file");
      return bytes;
    } catch (error) {
      if (error instanceof OpenSubtitlesApiError) throw error;
      throw new OpenSubtitlesNetworkError();
    } finally {
      clearTimeout(timeout);
    }
  }
}

/**
 * Convert ISO 639-2B (3-letter) to ISO 639-1 (2-letter) language code
 * Exported for external use
 */
export { toIso6391 };

/**
 * Convert ISO 639-1 (2-letter) to ISO 639-2B (3-letter) language code
 */
export function toIso6392B(code: string): string {
  if (code.length === 3) return code;
  return ISO_639_MAPPING[code.toLowerCase()] || code;
}

/**
 * Common subtitle languages for display
 */
export const COMMON_SUBTITLE_LANGUAGES = [
  { code: "eng", name: "English" },
  { code: "spa", name: "Spanish" },
  { code: "fre", name: "French" },
  { code: "ger", name: "German" },
  { code: "ita", name: "Italian" },
  { code: "por", name: "Portuguese" },
  { code: "rus", name: "Russian" },
  { code: "jpn", name: "Japanese" },
  { code: "kor", name: "Korean" },
  { code: "chi", name: "Chinese" },
  { code: "ara", name: "Arabic" },
  { code: "pol", name: "Polish" },
  { code: "dut", name: "Dutch" },
  { code: "swe", name: "Swedish" },
  { code: "nor", name: "Norwegian" },
  { code: "dan", name: "Danish" },
  { code: "fin", name: "Finnish" },
  { code: "tur", name: "Turkish" },
  { code: "cze", name: "Czech" },
  { code: "gre", name: "Greek" },
  { code: "heb", name: "Hebrew" },
  { code: "hun", name: "Hungarian" },
  { code: "rom", name: "Romanian" },
  { code: "tha", name: "Thai" },
  { code: "vie", name: "Vietnamese" },
  { code: "ind", name: "Indonesian" },
  { code: "may", name: "Malay" },
  { code: "bul", name: "Bulgarian" },
  { code: "hrv", name: "Croatian" },
  { code: "slo", name: "Slovak" },
  { code: "slv", name: "Slovenian" },
  { code: "ukr", name: "Ukrainian" },
];
