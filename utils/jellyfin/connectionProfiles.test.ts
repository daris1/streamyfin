import { AUTO_BITRATE, MAX_BITRATE } from "@/utils/bitrate";
import { endpoint, profilesFor } from "./connectionProfiles";

it("defaults Local to original and Tailscale to auto, migrating an existing cap", () => {
  expect(profilesFor(undefined, AUTO_BITRATE)).toEqual({
    local: MAX_BITRATE,
    tailscale: AUTO_BITRATE,
  });
  const cap = { key: "2 Mb/s", value: 2000000 };
  expect(profilesFor(undefined, cap)).toEqual({ local: cap, tailscale: cap });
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
