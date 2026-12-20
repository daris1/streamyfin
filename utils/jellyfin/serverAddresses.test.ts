import { clearMmkv } from "@/test-utils/mmkv";
import { addServerToList, getPreviousServers } from "@/utils/secureCredentials";
import {
  connectServer,
  resolveServer,
  switchConnection,
} from "./serverAddresses";

const local = "http://192.168.1.2:8096";
const tailscale = "https://media.example.ts.net";
const info = (Id: string) =>
  ({
    ok: true,
    json: async () => ({ Id, Version: "10.11.0", ServerName: "Media" }),
  }) as Response;
beforeEach(clearMmkv);
afterEach(() => jest.restoreAllMocks());

it.each([
  [local, "", local],
  ["", tailscale, tailscale],
  [local, tailscale, local],
])("connects with local %s and Tailscale %s", async (lan, remote, url) => {
  const fetch = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(info("media"));
  expect(await connectServer(lan, remote)).toMatchObject({ url });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toBe(`${url}/System/Info/Public`);
});

it("ignores empty fields and reports failure when neither address works", async () => {
  const fetch = jest
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new TypeError("offline"));
  expect(await connectServer(" ", " ")).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
  expect(await connectServer(local, tailscale)).toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("persists manual choices even on failure and refuses another server", async () => {
  const fetch = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(info("media"));
  const result = await connectServer(local, tailscale, undefined, "tailscale");
  expect(result?.url).toBe(tailscale);
  addServerToList(tailscale, result?.name, result?.addresses);
  expect(await resolveServer(tailscale)).toBe(tailscale);
  switchConnection(tailscale);
  fetch.mockResolvedValueOnce(info("different"));
  expect(await resolveServer(tailscale)).toBeUndefined();
  expect(getPreviousServers()[0].addresses?.selected).toBe("local");
  expect(await resolveServer(tailscale)).toBe(local);
  switchConnection(tailscale);
  expect(await resolveServer(tailscale)).toBe(tailscale);
  expect(fetch).toHaveBeenCalledTimes(5);
});
