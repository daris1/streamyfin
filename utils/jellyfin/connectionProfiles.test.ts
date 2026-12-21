import { AUTO_BITRATE, MAX_BITRATE } from "@/utils/bitrate";
import { endpoint, profilesFor } from "./connectionProfiles";

it("defaults both connections to Auto and migrates caps independently", () => {
  expect(profilesFor(undefined)).toEqual({
    local: AUTO_BITRATE,
    tailscale: AUTO_BITRATE,
  });
  const cap = { key: "2 Mb/s", value: 2_000_000 };
  const low = { key: "Low", value: 1_000_000 };
  expect(profilesFor(undefined, cap)).toEqual({ local: low, tailscale: low });
  expect(
    profilesFor({
      local: "http://local",
      tailscale: "http://remote",
      selected: "local",
      id: "server",
      profiles: {
        local: { key: "Original", value: undefined },
        tailscale: { key: "8 Mb/s", value: 8_000_000 },
      },
    }),
  ).toEqual({
    local: MAX_BITRATE,
    tailscale: { key: "Medium", value: 4_000_000 },
  });
});
it.each([
  "ftp://media",
  "https://user:pass@media",
  "http://host:99999",
  "http://bad host",
  "http://",
  "https://media?token=x",
  "media:8096",
])("rejects %s", (input) => {
  expect(endpoint(input)).toBeUndefined();
});
it("preserves host, port and base path", () => {
  expect(endpoint(" https://jelly.example.ts.net:8096/base/ ")).toBe(
    "https://jelly.example.ts.net:8096/base",
  );
  expect(endpoint("http://192.168.1.1:8096")).toBe("http://192.168.1.1:8096");
});
