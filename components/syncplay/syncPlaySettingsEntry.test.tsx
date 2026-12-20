import { fireEvent, render, screen } from "@testing-library/react-native";
import Settings from "@/app/(auth)/(tabs)/(more)/settings";

const mockPush = jest.fn();
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: mockPush }),
}));

jest.mock("@/providers/NetworkStatusProvider", () => ({
  useNetworkStatus: () => ({ active: "local", serverConnected: true }),
}));
jest.mock("@/utils/version", () => ({
  getVersionInfo: () => ({ version: "1.2.3" }),
}));
test("groups settings and keeps SyncPlay, sessions and technical tools out of the menu", async () => {
  await render(<Settings />);
  for (const [label, page] of Object.entries({
    "home.settings.switch_user.account": "account",
    "home.settings.playback_controls.title": "playback-controls",
    "home.settings.audio_subtitles.title": "audio-subtitles",
    "home.settings.appearance.title": "appearance",
    "preferences.language": "language",
    "home.settings.network.title": "network",
    "preferences.pairing": "pairing",
    "preferences.storage": "storage",
    "home.settings.plugins.plugins_title": "plugins",
    "preferences.about": "about",
  })) {
    await fireEvent.press(screen.getByText(label));
    expect(mockPush).toHaveBeenLastCalledWith(`/settings/${page}/page`);
  }
  for (const label of [
    "syncplay.ignore_wait",
    "home.sessions.title",
    "home.settings.logs.logs_title",
    "home.settings.music.title",
    "home.settings.intro.title",
    "library.other_libraries",
  ]) {
    expect(screen.queryByText(label)).toBeNull();
  }
});
