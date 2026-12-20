import { fireEvent, render, screen } from "@testing-library/react-native";
import NetworkSettingsPage from "@/app/(auth)/(tabs)/(more)/settings/network/page";
import type { OptionGroup } from "@/components/PlatformDropdown";
import { clearMmkv } from "@/test-utils/mmkv";
import { savedAddresses } from "@/utils/jellyfin/serverAddresses";
import { storage } from "@/utils/mmkv";
import { addServerToList } from "@/utils/secureCredentials";

const mockReload = jest.fn();
const mockSwitch = jest.fn();
jest.mock("@/providers/NetworkStatusProvider", () => ({
  useNetworkStatus: () => ({
    active: "local",
    selected: "local",
    serverConnected: true,
    switchAddress: mockSwitch,
    reloadAddress: mockReload,
  }),
}));
jest.mock(
  "@/hooks/useAppRouter",
  () => jest.requireActual("@/test-utils/stubModules").appRouterModule,
);
jest.mock("@/utils/atoms/settings", () => ({
  settingsAtom: jest.requireActual("jotai").atom({}),
  useSettings: () => ({ settings: {} }),
}));
jest.mock("@/components/PlatformDropdown", () => {
  const { Text, View } = jest.requireActual("react-native");
  return {
    PlatformDropdown: ({ groups }: { groups: OptionGroup[] }) => (
      <View>
        {groups.flatMap((group) =>
          group.options.map((option) =>
            option.type === "radio" ? (
              <Text key={String(option.value)} onPress={option.onPress}>
                {option.label}
                {option.selected ? " ✓" : ""}
              </Text>
            ) : null,
          ),
        )}
      </View>
    ),
  };
});
const local = "http://192.168.1.1:8096";
const tailscale = "https://media.ts.net";
beforeEach(() => {
  clearMmkv();
  jest.clearAllMocks();
  storage.set("serverUrl", local);
  addServerToList(local, "Media", { local, tailscale, id: "media" });
});

test("saves a remote cap and URL together and restores both on reopening", async () => {
  const page = await render(<NetworkSettingsPage />);
  expect(screen.getByText("preferences.original ✓")).toBeTruthy();
  expect(screen.getByText("item_card.quality_auto ✓")).toBeTruthy();
  await fireEvent.press(screen.getAllByText("2 Mb/s")[1]);
  await fireEvent.changeText(
    screen.getByDisplayValue(tailscale),
    "https://other.ts.net:8096/base/",
  );
  expect(savedAddresses(local)?.profiles).toBeUndefined();
  await fireEvent.press(screen.getByText("preferences.save"));
  expect(mockReload).toHaveBeenCalledTimes(1);
  expect(mockSwitch).not.toHaveBeenCalled();
  await page.unmount();
  await render(<NetworkSettingsPage />);
  expect(
    screen.getByDisplayValue("https://other.ts.net:8096/base"),
  ).toBeTruthy();
  expect(screen.getByText("2 Mb/s ✓")).toBeTruthy();
  expect(screen.getByText("preferences.original ✓")).toBeTruthy();
  await fireEvent.press(screen.getByText("home.switch_to_tailscale"));
  expect(mockSwitch).toHaveBeenCalledTimes(1);
});
test("invalid addresses leave the saved pair untouched", async () => {
  await render(<NetworkSettingsPage />);
  await fireEvent.changeText(screen.getByDisplayValue(local), "ftp://host");
  await fireEvent.press(screen.getByText("preferences.save"));
  expect(savedAddresses(local)?.local).toBe(local);
  expect(mockReload).not.toHaveBeenCalled();
});
