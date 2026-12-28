import { OpenSubtitlesApi, subtitleDiagnostic } from "./api";

const reply = (status: number, body: object) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

afterEach(() => {
  jest.restoreAllMocks();
});

test("downloads the selected file on the assigned account host", async () => {
  const request = jest.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(reply(200, { token: "session", base_url: "vip-api.opensubtitles.com" }))
    .mockResolvedValueOnce(reply(200, { link: "https://example.org/file" }));
  const api = new OpenSubtitlesApi("key", undefined, { username: "user", password: "pass" });
  await api.download(73, true);
  expect(request).toHaveBeenNthCalledWith(2, "https://vip-api.opensubtitles.com/api/v1/download",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ file_id: 73, sub_format: "srt" }),
      headers: expect.objectContaining({ Authorization: "Bearer session", "Api-Key": "key" }),
    }),
  );
});

test("quota failures expose status without echoing the API response or replaying the POST", async () => {
  const request = jest.spyOn(globalThis, "fetch")
    .mockResolvedValue(reply(406, { message: "quota for private-user" }));
  const diagnostic = await new OpenSubtitlesApi("key").download(73).catch(subtitleDiagnostic);
  expect(diagnostic).toContain("/download HTTP 406");
  expect(diagnostic).not.toContain("private-user");
  expect(request).toHaveBeenCalledTimes(1);
});
