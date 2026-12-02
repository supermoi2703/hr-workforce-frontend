import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const SECRET = "test-secret";

function call(path: string[], init: RequestInit & { query?: string } = {}) {
  const url = `https://fe.example/llm-proxy/${path.join("/")}${init.query ?? ""}`;
  const request = new Request(url, { method: "POST", ...init });
  const handler = request.method === "GET" ? GET : POST;
  return handler(request, { params: Promise.resolve({ path }) });
}

describe("trạm chuyển tiếp Gemini", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("LLM_PROXY_SECRET", SECRET);
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("chưa cấu hình khóa bí mật thì trả 503 và không gọi Google", async () => {
    vi.stubEnv("LLM_PROXY_SECRET", "");
    const response = await call(["v1beta", "models", "m:generateContent"], { headers: { "x-proxy-secret": SECRET } });
    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("thiếu hoặc sai khóa bí mật thì trả 401", async () => {
    expect((await call(["v1beta", "models", "m:generateContent"])).status).toBe(401);
    const wrong = await call(["v1beta", "models", "m:generateContent"], { headers: { "x-proxy-secret": "nope" } });
    expect(wrong.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("đường dẫn ngoài Gemini API thì trả 404", async () => {
    const headers = { "x-proxy-secret": SECRET };
    for (const path of [["v2", "models"], ["v1beta"], ["v1beta", ".."], ["v1beta", "a b"], ["upload", "v1beta", "files"]]) {
      expect((await call(path, { headers })).status).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("chuyển đúng địa chỉ, chỉ các header cho phép, trả nguyên trạng thái và body", async () => {
    fetchMock.mockResolvedValue(
      new Response('{"error":"quota"}', { status: 429, headers: { "content-type": "application/json", "x-other": "1" } }),
    );
    const body = JSON.stringify({ contents: [] });
    const response = await call(["v1beta", "models", "gemini-3.1-flash-lite:generateContent"], {
      query: "?alt=sse",
      body,
      headers: {
        "x-proxy-secret": SECRET,
        "content-type": "application/json",
        "x-goog-api-key": "key-123",
        "x-goog-api-client": "google-genai-sdk/1.0",
        "user-agent": "java",
        cookie: "session=abc",
        authorization: "Bearer t",
      },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?alt=sse",
    );
    expect(init.method).toBe("POST");
    const sent = init.headers as Headers;
    expect([...sent.keys()].sort()).toEqual(["content-type", "user-agent", "x-goog-api-client", "x-goog-api-key"]);
    expect(sent.get("x-goog-api-key")).toBe("key-123");
    expect(new TextDecoder().decode(init.body as ArrayBuffer)).toBe(body);

    expect(response.status).toBe(429);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.headers.get("x-other")).toBeNull();
    expect(await response.text()).toBe('{"error":"quota"}');
  });

  it("GET không gửi body; lỗi mạng tới Google thì trả 502", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 200 }));
    const ok = await call(["v1beta", "models"], { method: "GET", headers: { "x-proxy-secret": SECRET } });
    expect(ok.status).toBe(200);
    expect((fetchMock.mock.calls[0] as [string, RequestInit])[1].body).toBeUndefined();

    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    const failed = await call(["v1beta", "models"], { method: "GET", headers: { "x-proxy-secret": SECRET } });
    expect(failed.status).toBe(502);
  });
});
