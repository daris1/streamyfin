import { fireEvent, render, screen } from "@testing-library/react-native";
import Discover from "@/components/seerr/discover/Discover";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { appRouter } from "@/test-utils/stubModules";
import { DiskovarrDetails } from "./Feed";

jest.mock(
  "react-native-reanimated",
  () => jest.requireActual("@/test-utils/reanimated").reanimatedModule,
);
jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
jest.mock(
  "@/components/seerr/discover/RecentRequestsSlide",
  () => () =>
    jest
      .requireActual("react")
      .createElement(
        jest.requireActual("react-native").Text,
        null,
        "Recent requests",
      ),
);
jest.mock("@/hooks/useSeerr", () => ({ useSeerr: () => ({}) }));
jest.mock("@/components/common/ServerImage", () => ({ Image: () => null }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
const mockPool = jest.fn();
const mockDismiss = jest.fn();
let mockReady = true;
const mockMovie = {
  tmdbId: 7,
  mediaType: "movie",
  title: "Seven",
  genres: ["Crime"],
  reasons: ["Highly Rated"],
};
jest.mock("@/hooks/useDiskovarr", () => ({
  useDiskovarr: () => ({
    ready: mockReady,
    session: {},
    feed: ["diskovarr"],
    client: { dismiss: mockDismiss },
    qc: jest.requireActual("@tanstack/react-query").useQueryClient(),
    poolOptions: { queryKey: ["diskovarr", "pool"], queryFn: mockPool },
  }),
  useHidden: () => ({ data: [] }),
  useTaste: () => ({ data: [] }),
  useHistory: () => ({ watched: [] }),
  useSimilar: () => ({ data: [] }),
}));
beforeEach(() => {
  mockReady = true;
  mockPool.mockReset();
  mockPool.mockResolvedValue({
    topPicks: [mockMovie, { ...mockMovie, title: "Series", mediaType: "tv" }],
    movies: [],
    tvShows: [],
    anime: [],
  });
});
test("filtering leaves requests and routes a series to Seerr without fetching again", async () => {
  await render(<Discover />, { wrapper: QueryWrapper });
  await screen.findByText("Seven");
  expect(screen.queryByText("diskovarr.watched")).toBeNull();
  await fireEvent.press(screen.getByText("search.series"));
  expect(screen.queryByText("Seven")).toBeNull();
  expect(screen.getByText("Recent requests")).toBeTruthy();
  await fireEvent.press(screen.getByText("Series"));
  expect(appRouter.push).toHaveBeenCalledWith(
    expect.objectContaining({
      params: expect.objectContaining({ id: "7", mediaType: "tv" }),
    }),
  );
  expect(mockPool).toHaveBeenCalledTimes(1);
});
test("offline fallback keeps requests without old discovery rows", async () => {
  mockReady = false;
  await render(<Discover />, { wrapper: QueryWrapper });
  expect(screen.getByText("Recent requests")).toBeTruthy();
  expect(screen.getByText("diskovarr.connect")).toBeTruthy();
  expect(mockPool).not.toHaveBeenCalled();
});
test("shows the server reason and submits typed feedback", async () => {
  const view = await render(<Discover />, { wrapper: QueryWrapper });
  await screen.findByText("Seven");
  await view.rerender(
    <DiskovarrDetails target={{ tmdbId: 7, mediaType: "movie" }} />,
  );
  expect(screen.getByText("Highly Rated")).toBeTruthy();
  await fireEvent.press(screen.getByText("diskovarr.dismiss"));
  expect(mockDismiss).toHaveBeenCalledWith({ tmdbId: 7, mediaType: "movie" });
});
