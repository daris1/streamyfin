import type { OpenSubtitlesResult, OpenSubtitlesSearchParams } from "./api";
import { bestMatch } from "./bestMatch";

const movie = { Type: "Movie", Name: "Example", ProductionYear: 2001 } as const;
const source = { Path: "/movies/Example.2001.WEB-DL.mkv" };
const params: OpenSubtitlesSearchParams = {
  languages: "de",
  imdbId: "0012345",
  moviehash: "0123456789abcdef",
};

function candidate(id: number, release: string) {
  return {
    id: String(id),
    attributes: {
      language: "de",
      release,
      files: [{ file_id: id, file_name: release }],
      feature_details: { imdb_id: 12345, year: 2001 },
      download_count: 1,
    },
  } as OpenSubtitlesResult;
}

test("language is mandatory and a verified hash outranks filename and popularity", () => {
  const exact = candidate(1, "Example.2001.WEB-DL");
  exact.attributes.download_count = 5000;
  const hash = candidate(2, "Example");
  hash.attributes.moviehash_match = true;
  const results = [exact, hash];
  expect(bestMatch(results, movie, source, params)?.id).toBe("2");
  hash.attributes.language = "en";
  expect(bestMatch(results, movie, source, params)?.id).toBe("1");
});

test("rejects incompatible sources and insufficient identity evidence", () => {
  const dvd = candidate(1, "Example.DVDRip");
  const unknown = candidate(2, "Other movie");
  unknown.attributes.feature_details.imdb_id = 0;
  expect(bestMatch([dvd, unknown], movie, source, params)).toBeUndefined();
});

test("selects the matching file within a release for a special", () => {
  const special = candidate(1, "Example");
  special.attributes.files = [
    { file_id: 5, file_name: "Example.S00E01.srt" },
    { file_id: 6, file_name: "Example.S00E02.srt" },
  ];
  const match = bestMatch([special], { Type: "Episode", SeriesName: "Example" },
    undefined, { languages: "de", seasonNumber: 0, episodeNumber: 2 });
  expect(match?.attributes.files[0].file_id).toBe(6);
});
