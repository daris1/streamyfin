import { pluginAddress } from "./pluginAddresses";

test("plugins follow Jellyfin while keeping single-address setups usable", () => {
  expect(pluginAddress("local", "lan", "vpn")).toBe("lan");
  expect(pluginAddress("tailscale", "lan", "vpn")).toBe("vpn");
  expect(pluginAddress("tailscale", "legacy")).toBe("legacy");
  expect(pluginAddress("local", "", "vpn")).toBe("vpn");
  expect(pluginAddress("tailscale")).toBe("");
});
