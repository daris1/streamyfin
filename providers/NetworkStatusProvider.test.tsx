import NetInfo from "@react-native-community/netinfo";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { getDefaultStore } from "jotai";
import { Text } from "react-native";
import { apiAtom } from "@/providers/JellyfinProvider";
import { clearMmkv } from "@/test-utils/mmkv";
import { connectionQualityAtom } from "@/utils/jellyfin/connectionProfiles";
import { storage } from "@/utils/mmkv";
import { addServerToList } from "@/utils/secureCredentials";
import { jellyfinProbe } from "@/utils/serverUrl/probes/jellyfin";
import {
  NetworkStatusProvider,
  useNetworkStatus,
} from "./NetworkStatusProvider";

const mockSwitch = jest.fn();
const mockProbe = jest.mocked(jellyfinProbe);

let mockNetState = { isConnected: true };

const mockAddEventListener = NetInfo.addEventListener as jest.Mock;

jest.mock("@/providers/JellyfinProvider", () => ({
  userAtom: jest.requireActual("jotai").atom({ Id: "user" }),
  useJellyfin: () => ({ switchServerUrl: mockSwitch }),
  apiAtom: jest
    .requireActual("jotai")
    .atom({ basePath: "https://jellyfin.example.com" }),
}));

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const ServerState = () => {
  const { serverConnected, selected, retryCheck, switchAddress } =
    useNetworkStatus();
  return (
    <>
      <Text>{String(serverConnected)}</Text>
      <Text onPress={retryCheck}>Retry</Text>
      <Text onPress={switchAddress}>{selected}</Text>
    </>
  );
};

const mount = async () => {
  await render(
    <QueryClientProvider client={new QueryClient()}>
      <NetworkStatusProvider>
        <ServerState />
      </NetworkStatusProvider>
    </QueryClientProvider>,
  );
  await act(async () => {});
};

describe("NetworkStatusProvider", () => {
  beforeEach(() => {
    clearMmkv();
    getDefaultStore().set(apiAtom, {
      basePath: "https://jellyfin.example.com",
    } as never);
    mockSwitch.mockReset();
    mockProbe.mockReset();
    mockProbe.mockResolvedValue({ status: "ok" });
    mockNetState = { isConnected: true };
    // Like the real library, a new subscriber is handed the current state at once.
    mockAddEventListener.mockReset();
    mockAddEventListener.mockImplementation(
      (handler: (state: { isConnected: boolean }) => void) => {
        handler(mockNetState);
        return () => undefined;
      },
    );
  });

  // The subscription already delivers the current state, so a separate
  // NetInfo.fetch() sent every probe twice.
  it("probes the server once when it subscribes while connected", async () => {
    await mount();

    expect(mockProbe).toHaveBeenCalledTimes(1);
  });

  it("reports the server unreachable while the device is offline", async () => {
    mockNetState = { isConnected: false };

    await mount();

    expect(mockProbe).not.toHaveBeenCalled();
    expect(screen.getByText("false")).toBeTruthy();
  });

  it("shows the saved Local choice after offline startup even before NetInfo responds", async () => {
    const local = "http://192.168.1.2:8096";
    const tailscale = "https://media.ts.net";
    storage.set("serverUrl", tailscale);
    addServerToList(tailscale, "Media", {
      local,
      tailscale,
      selected: "local",
      id: "media",
    });
    getDefaultStore().set(apiAtom, null);
    mockAddEventListener.mockImplementation(() => () => undefined);
    await mount();
    expect(screen.getByText("false")).toBeTruthy();
    expect(screen.getByText("Retry")).toBeTruthy();
    expect(screen.getByText("local")).toBeTruthy();
    expect(mockSwitch).not.toHaveBeenCalled();
  });

  it("keeps Retry on the chosen route and attaches the session only after ID verification", async () => {
    const local = "https://jellyfin.example.com",
      tailscale = "https://media.ts.net";
    storage.set("serverUrl", local);
    addServerToList(local, "Media", { local, tailscale, id: "media" });
    const fetch = jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("offline"));
    try {
      await mount();
      await fireEvent.press(screen.getByText("Retry"));
      expect(fetch.mock.calls.map((call) => call[0])).toEqual(
        Array(2).fill(`${local}/System/Info/Public`),
      );
      expect(getDefaultStore().get(connectionQualityAtom)?.key).toBe("Max");
      await fireEvent.press(screen.getByText("local"));
      expect(getDefaultStore().get(connectionQualityAtom)?.key).toBe("Auto");
      expect(screen.getByText("tailscale")).toBeTruthy();
      expect(mockSwitch).not.toHaveBeenCalled();
      expect(getDefaultStore().get(apiAtom)).toBeNull();
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ Id: "media", Version: "10.11.0" }),
      } as Response);
      await fireEvent.press(screen.getByText("Retry"));
      expect(mockSwitch).toHaveBeenCalledWith(tailscale);
      expect(storage.getString("serverUrl")).toBe(local);
    } finally {
      fetch.mockRestore();
    }
  });
});
