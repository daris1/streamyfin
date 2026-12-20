import { render, screen } from "@testing-library/react-native";
import Settings from "@/app/(auth)/(tabs)/(more)/settings";

jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);

jest.mock("@/providers/NetworkStatusProvider", () => ({
  useNetworkStatus: () => ({ active: "local", serverConnected: true }),
}));
jest.mock("@/utils/version", () => ({
  getVersionInfo: () => ({ version: "1.2.3" }),
}));
test("groups settings and keeps SyncPlay, sessions and technical tools out of the menu", async () => {
  await render(<Settings />);
  for (const label of [
    "preferences.account",
    "preferences.playback",
    "preferences.audio",
    "home.settings.appearance.title",
    "preferences.language",
    "home.settings.network.title",
    "preferences.pairing",
    "preferences.storage",
    "home.settings.plugins.plugins_title",
    "preferences.about",
  ]) {
    expect(screen.getByText(label)).toBeTruthy();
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
