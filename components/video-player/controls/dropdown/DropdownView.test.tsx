import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "@/test-utils/expoRouter";
import { PlaybackSpeedScope } from "../utils/playback-speed-settings";
import DropdownView from "./DropdownView";

let mockParams: Record<string, string> = {};
let mockOffline = false;
const mockUpdate = jest.fn();
const mockTrack = jest.fn();
let mockLocked = false;
let mockSubtitleDelay = 0;

jest.mock("expo-router", () => ({
  ...jest.requireActual("@/test-utils/expoRouter").expoRouterModule,
  useLocalSearchParams: () => mockParams,
}));
jest.mock(
  "expo-router/react-navigation",
  () => jest.requireActual("@/test-utils/expoRouter").reactNavigationModule,
);
jest.mock("@/components/PlatformDropdown", () => ({}));
jest.mock("@/hooks/useControlsSafeAreaInsets", () => ({
  useControlsSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("react-native-reanimated", () => ({
  ...jest.requireActual("@/test-utils/reanimated").reanimatedModule,
  FadeInDown: { duration: jest.fn() },
  FadeOutUp: { duration: jest.fn() },
}));
jest.mock("../contexts/VideoContext", () => ({
  useVideoContext: () => ({
    subtitleTracks: [
      { name: "Disable", index: -1 },
      { name: "English", index: 2, setTrack: mockTrack },
    ],
    audioTracks: [
      { name: "AAC", index: 1 },
      { name: "German", index: 3, setTrack: mockTrack },
    ],
    getSessionPositionTicks: () => 123456789,
    getSubtitleDelay: () => mockSubtitleDelay,
  }),
}));
jest.mock("../contexts/PlayerContext", () => ({
  usePlayerContext: () => ({
    item: { Id: "item-1" },
    mediaSource: { Id: "source-1" },
    downloadedItem: {
      userData: {
        audioStreamIndex: 1,
        subtitleStreamIndex: 2,
        isTranscoded: false,
      },
    },
  }),
}));
jest.mock("@/providers/OfflineModeProvider", () => ({
  useOfflineMode: () => mockOffline,
}));
// The real settings atom loads the screens that edit it.
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({
    settings: { subtitleSize: 1 },
    pluginSettings: { subtitleSize: { locked: mockLocked } },
    updateSettings: mockUpdate,
  }),
}));

const open = (menu: string) =>
  fireEvent.press(screen.getByRole("button", { name: `player.menu.${menu}` }));
const checked = (name: string) =>
  expect(screen.getByRole("radio", { name, checked: true })).toBeTruthy();

beforeEach(() => {
  jest.clearAllMocks();
  mockLocked = false;
  mockOffline = false;
  mockParams = { itemId: "item-1", audioIndex: "1", subtitleIndex: "-1" };
  mockSubtitleDelay = 0;
});

test("checks downloaded tracks and disables streaming quality offline", async () => {
  mockOffline = true;
  mockParams = { itemId: "item-1", audioIndex: "", subtitleIndex: "" };
  await render(<DropdownView />);
  await open("audio");
  checked("AAC");
  await open("subtitles");
  checked("English");
  expect(screen.queryByText("AAC")).toBeNull();
  expect(screen.getByLabelText("player.menu.quality")).toBeDisabled();
});

test("checks route tracks and immediately applies a subtitle and size", async () => {
  await render(<DropdownView />);
  await open("audio");
  checked("AAC");
  await open("subtitles");
  checked("Disable");
  await fireEvent.press(screen.getByText("+"));
  expect(mockUpdate).toHaveBeenCalledWith({ subtitleSize: 1.1 });
  await fireEvent.press(screen.getByText("English"));
  expect(mockTrack).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("English")).toBeNull();
});

test("respects the server lock on subtitle size", async () => {
  mockLocked = true;
  await render(<DropdownView />);
  await open("subtitles");
  await fireEvent.press(screen.getByText("+"));
  expect(mockUpdate).not.toHaveBeenCalled();
});

test("dismisses on outside tap and applies speed only on selection", async () => {
  const change = jest.fn();
  await render(<DropdownView setPlaybackSpeed={change} />);
  await open("speed");
  checked("1x");
  expect(screen.getAllByRole("radio")).toHaveLength(5);
  for (const rate of ["1.25x", "1.5x", "1.75x", "2x"])
    expect(screen.getByText(rate)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("common.close"));
  expect(screen.queryByText("1x")).toBeNull();
  expect(change).not.toHaveBeenCalled();
  await open("speed");
  await fireEvent.press(screen.getByText("1.5x"));
  expect(change).toHaveBeenCalledWith(1.5, PlaybackSpeedScope.All);
});

test("carries the live subtitle delay through a quality change", async () => {
  await render(
    <DropdownView
      onSubtitleDelayChange={(seconds) => {
        mockSubtitleDelay = seconds;
      }}
    />,
  );
  await open("subtitles");
  await fireEvent.press(screen.getByText("-0.5 s"));
  await open("quality");
  await fireEvent.press(screen.getByText("Medium"));
  expect(router.replace).toHaveBeenCalledTimes(1);
  const [href] = router.replace.mock.calls[0];
  const params = new URLSearchParams(String(href).split("?")[1]);
  expect(params.get("subtitleDelay")).toBe("-0.5");
  expect(params.get("playbackPosition")).toBe("123456789");
  expect(params.get("bitrateValue")).toBe("4000000");
});

test("keeps technical information available on downloads without offering a stream change", async () => {
  mockOffline = true;
  const toggle = jest.fn();
  await render(<DropdownView onToggleTechnicalInfo={toggle} />);
  await open("quality");
  expect(screen.queryByText("Medium")).toBeNull();
  await fireEvent.press(screen.getByText("player.menu.show_technical_info"));
  expect(toggle).toHaveBeenCalledTimes(1);
});

test("switches audio without navigating away", async () => {
  await render(<DropdownView />);
  await open("audio");
  await fireEvent.press(screen.getByText("German"));
  expect(mockTrack).toHaveBeenCalledTimes(1);
  expect(router.replace).not.toHaveBeenCalled();
});
