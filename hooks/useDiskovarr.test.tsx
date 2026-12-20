import { useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { useDiskovarr, useHistory, useSimilar } from "./useDiskovarr";

const mockItems = jest.fn();
const mockSession = jest.fn();
const mockPool = jest.fn();
const mockSimilar = jest.fn();
let mockId = "one";
jest.mock("@/utils/atoms/api", () => ({ apiAtom: "api", userAtom: "user" }));
jest.mock("jotai", () => ({
  ...jest.requireActual("jotai"),
  useAtomValue: (atom: string) =>
    atom === "user" ? { Name: "Name", Id: mockId, ServerId: "server" } : {},
}));
jest.mock("@/utils/mmkv", () => ({ storage: {} }));
jest.mock("react-native-mmkv", () => ({
  useMMKVString: (key: string) => [
    key.includes("enabled") ? "1" : "https://disk.test",
    jest.fn(),
  ],
}));
jest.mock("@jellyfin/sdk/lib/utils/api", () => ({
  getLibraryApi: () => ({ getItems: mockItems }),
}));
jest.mock("@/utils/diskovarr/client", () => ({
  serverAddress: (url: string) => url,
  createDiskovarr: () => ({
    connected: mockSession,
    pool: mockPool,
    similar: mockSimilar,
  }),
}));
beforeEach(() => {
  jest.resetAllMocks();
  mockId = "one";
  mockSession.mockResolvedValue(true);
  mockPool.mockResolvedValue({
    topPicks: [],
    movies: [],
    tvShows: [],
    anime: [],
  });
  mockSimilar.mockResolvedValue([]);
});
test("resolves watched episodes once per series and excludes episode TMDB ids", async () => {
  mockItems
    .mockResolvedValueOnce({
      data: {
        Items: [
          { Type: "Episode", SeriesId: "s", ProviderIds: { Tmdb: "5" } },
          { Type: "Episode", SeriesId: "s" },
        ],
      },
    })
    .mockResolvedValueOnce({
      data: {
        Items: [
          {
            Type: "Series",
            Name: "Series",
            Id: "s",
            ProviderIds: { Tmdb: "6" },
          },
        ],
      },
    });
  const view = await renderHook(
    () => {
      const disk = useDiskovarr();
      const history = useHistory(disk, "all");
      useSimilar(disk, history.seed);
      return { ...history, disk };
    },
    { wrapper: QueryWrapper },
  );
  await waitFor(() =>
    expect(mockSimilar).toHaveBeenCalledWith({
      mediaType: "tv",
      tmdbId: 6,
      title: "Series",
    }),
  );
  expect(view.result.current.watched).toEqual(["tv-6"]);
  expect(mockItems.mock.calls[0][0]).toMatchObject({
    userId: "one",
    isPlayed: true,
  });
  expect(mockItems.mock.calls[1][0].ids).toEqual(["s"]);
  const qc = view.result.current.disk.qc;
  await view.unmount();
  qc.clear();
});
test("shares the fresh pool, refreshes manually and isolates a different account", async () => {
  const view = await renderHook(
    () => {
      const disk = useDiskovarr();
      const pool = useQuery({ ...disk.poolOptions, enabled: disk.ready });
      return { pool, disk };
    },
    { wrapper: QueryWrapper },
  );
  await waitFor(() => expect(view.result.current.pool.isSuccess).toBe(true));
  const { disk } = view.result.current;
  expect(disk.poolOptions.staleTime).toBe(1800000);
  await disk.qc.fetchQuery(disk.poolOptions);
  expect(mockPool).toHaveBeenCalledTimes(1);
  await act(async () => {
    await disk.refresh();
  });
  expect(mockPool).toHaveBeenCalledTimes(2);
  mockId = "two";
  mockSession.mockResolvedValue(false);
  await view.rerender(undefined);
  await waitFor(() =>
    expect(view.result.current.disk.session.data).toBe(false),
  );
  expect(view.result.current.pool.data).toBeUndefined();
  expect(mockPool).toHaveBeenCalledTimes(2);
  await view.unmount();
  disk.qc.clear();
});
