import { fireEvent, render, screen } from "@testing-library/react-native";
import Discover from "@/components/seerr/discover/Discover";
import { useDiskovarr } from "@/hooks/useDiskovarr";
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
  await fireEvent.press(screen.getByText("library.item_types.series"));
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
test("shows only the cached server reason without a dismissal or empty row", async () => {
  const view = await render(<Discover />, { wrapper: QueryWrapper });
  await screen.findByText("Seven");
  function Details() {
    const diskovarr = useDiskovarr();
    return (
      <DiskovarrDetails
        diskovarr={diskovarr}
        target={{ tmdbId: 7, mediaType: "movie" }}
      />
    );
  }
  await view.rerender(<Details />);
  expect(screen.getByText("Highly Rated")).toBeTruthy();
  expect(screen.queryByText("diskovarr.dismiss")).toBeNull();
  expect(screen.queryByText("diskovarr.more")).toBeNull();
  expect(mockPool).toHaveBeenCalledTimes(1);
});
