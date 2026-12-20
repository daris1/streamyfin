import { discoverAction, officialTrailer } from "./discoverDetails";
import { type MediaInfo, MediaRequestStatus, MediaStatus } from "./types";

test("existing requests take priority over an offer for additional seasons", () => {
  const media = {
    id: 1,
    tmdbId: 42,
    status: MediaStatus.UNKNOWN,
    requests: [{ status: MediaRequestStatus.PENDING }],
  } as MediaInfo;
  expect(discoverAction(media, true)).toBe("requested");
  expect(
    discoverAction({ ...media, status: MediaStatus.PROCESSING }, true),
  ).toBe("processing");
  expect(discoverAction({ ...media, jellyfinMediaId4k: "jf" }, true)).toBe(
    "play",
  );
  expect(discoverAction(undefined, false)).toBeUndefined();
  expect(discoverAction(undefined, true)).toBe("request");
});

test("only official YouTube trailers supply a video ID", () => {
  const video = {
    site: "YouTube",
    type: "Trailer",
    name: "Official Trailer",
    key: "123456789ab",
  } as const;
  expect(
    officialTrailer([
      { ...video, type: "Teaser" },
      { ...video, official: false },
      { ...video, name: "Fan edit" },
      { ...video, key: "invalid&url" },
    ]),
  ).toBeUndefined();
  expect(officialTrailer([video])).toBe(video.key);
  expect(
    officialTrailer([video, { ...video, official: true, key: "abcdefghijk" }]),
  ).toBe("abcdefghijk");
});
