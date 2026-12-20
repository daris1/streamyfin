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

it("bounds both unreachable routes and retries only Local after restart", async () => {
  jest.useFakeTimers();
  try {
    addServerToList(tailscale, "Media", {
      local,
      tailscale,
      id: "media",
      selected: "tailscale",
    });
    const fetch = jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(() => new Promise<Response>(() => {}));
    fetch.mockResolvedValueOnce({
      ok: true,
      json: () => new Promise(() => {}),
    } as Response);
    for (const target of [tailscale, local, local]) {
      const result = resolveServer(tailscale);
      await jest.advanceTimersByTimeAsync(3000);
      expect(await result).toBeUndefined();
      expect(fetch).toHaveBeenLastCalledWith(
        `${target}/System/Info/Public`,
        expect.objectContaining({
          signal: expect.objectContaining({ aborted: true }),
        }),
      );
      if (target === tailscale) switchConnection(tailscale);
    }
    expect(fetch).toHaveBeenCalledTimes(3);
  } finally {
    jest.useRealTimers();
  }
});

it("keeps the original account key and independent quality profiles across switches", () => {
  const profiles = {
    local: { key: "Max", value: undefined },
    tailscale: { key: "2 Mb/s", value: 2000000 },
  };
  addServerToList(local, "Media", { local, tailscale, id: "media", profiles });
  switchConnection(local);
  expect(getPreviousServers()).toMatchObject([
    {
      address: local,
      addresses: {
        selected: "tailscale",
        profiles: { tailscale: { value: 2000000 } },
      },
    },
  ]);
  switchConnection(local);
  expect(getPreviousServers()[0].addresses?.profiles?.local.key).toBe("Max");
});
it("remembers a Tailscale-only login without offering a blank Local endpoint", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue(info("media"));
  const result = await connectServer("", tailscale);
  addServerToList(tailscale, "Media", result?.addresses);
  switchConnection(tailscale);
  expect(getPreviousServers()[0].addresses?.selected).toBe("tailscale");
});
