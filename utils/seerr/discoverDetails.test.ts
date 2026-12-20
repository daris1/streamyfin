import {
  discoverAction,
  officialTrailer,
  selectArtwork,
} from "./discoverDetails";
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

test("valid YouTube trailers remain available without an official flag", () => {
  const video = {
    site: "YouTube",
    type: "Trailer",
    name: "Official Trailer",
    key: "123456789ab",
  } as const;
  expect(
    officialTrailer([
      { ...video, type: "Teaser" },
      { ...video, site: "Vimeo" },
      { ...video, key: "invalid&url" },
    ]),
  ).toBeUndefined();
  expect(officialTrailer([{ ...video, name: "Trailer" }])).toBe(video.key);
  expect(officialTrailer([{ ...video, official: false }])).toBe(video.key);
  expect(
    officialTrailer([
      { ...video, iso_639_1: "ja" },
      { ...video, key: "abcdefghijk", iso_639_1: "en" },
    ]),
  ).toBe("abcdefghijk");
  expect(
    officialTrailer([{ type: "Trailer", url: "https://youtu.be/abcdefghijk" }]),
  ).toBe("abcdefghijk");
  expect(
    officialTrailer([video, { ...video, official: true, key: "abcdefghijk" }]),
  ).toBe("abcdefghijk");
});

test("wide title artwork stays separate from a clean backdrop and transparent logo", () => {
  const plain = {
    width: 1920,
    height: 1080,
    iso_639_1: null,
    file_path: "/scene.jpg",
  };
  const cover = { ...plain, iso_639_1: "en", file_path: "/cover.jpg" };
  expect(
    selectArtwork(
      {
        backdrops: [
          plain,
          { ...cover, width: 640, height: 360, file_path: "/small.jpg" },
          cover,
        ],
        logos: [{ ...cover, file_path: "/title.png" }],
      },
      ["en"],
    ),
  ).toEqual({
    cover: "/cover.jpg",
    backdrop: "/scene.jpg",
    logo: "/title.png",
  });
});
