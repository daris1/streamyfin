import { act, screen } from "@testing-library/react-native";
import { getDefaultStore } from "jotai";
import { measureRenders } from "reassure";
import { Home } from "@/components/home/Home";
import { apiAtom } from "@/providers/JellyfinProvider";
import { makeItems } from "@/test-utils/baseItems";
import type { makeApi } from "@/test-utils/jellyfinApi";
import { resetPerfRunState } from "@/test-utils/perfRun";
import { createPerfWrapper } from "@/test-utils/queryWrapper";

jest.mock("@/utils/atoms/settings", () =>
  jest.requireActual("@/test-utils/settings").makeSettingsModule(),
);
jest.mock(
  "@/providers/DownloadProvider",
  () => jest.requireActual("@/test-utils/appProviders").downloadModule,
);
jest.mock("@/providers/IntroSheetProvider", () => ({
  useIntroSheet: () => ({ showIntro: () => {} }),
}));
jest.mock(
  "@/hooks/useNetworkStatus",
  () => jest.requireActual("@/test-utils/appProviders").networkStatusModule,
);
jest.mock("@/hooks/useRefreshLibraryOnFocus", () => ({
  useRefreshLibraryOnFocus: () => {},
}));
jest.mock("@/hooks/useRevalidatePlaybackProgressCache", () => ({
  useInvalidatePlaybackProgressCache: () => () => {},
}));
jest.mock("@/hooks/useRemapHiddenLibraries", () => ({
  useRemapHiddenLibraries: () => {},
}));

jest.mock("@/hooks/usePlayMedia", () => ({ usePlayMedia: () => jest.fn() }));

const ROW_LENGTH = 10;
const items = (prefix: string, type: "Movie" | "Episode") =>
  makeItems(ROW_LENGTH, prefix, type);

const api = getDefaultStore().get(apiAtom) as ReturnType<typeof makeApi>;

const stubServer = () => {
  api.mock.reset();
  api.mock.onGet(/\/UserViews\?/).reply(200, {
    Items: [
      { Id: "movies", Name: "Movies", CollectionType: "movies" },
      { Id: "shows", Name: "Shows", CollectionType: "tvshows" },
    ],
  });
  api.mock
    .onGet(/\/UserItems\/Resume/)
    .reply(200, { Items: items("Resume", "Movie") });
  api.mock
    .onGet(/\/Shows\/NextUp/)
    .reply(200, { Items: items("NextUp", "Episode") });
  api.mock.onGet(/\/Items\?/).reply(200, { Items: items("Poster", "Movie") });
};

describe("Home Mobile Performance", () => {
  beforeEach(() => {
    stubServer();
  });

  test("Home mounts and loads its rows", async () => {
    const { Wrapper } = createPerfWrapper();

    await measureRenders(<Home />, {
      wrapper: Wrapper,
      beforeEach: resetPerfRunState,
      scenario: async () => {
        await screen.findAllByText("Resume 0");
        await act(async () => {
          jest.advanceTimersByTime(500);
        });
      },
    });
  });
});
