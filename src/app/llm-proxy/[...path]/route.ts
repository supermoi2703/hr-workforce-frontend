import { createHash, timingSafeEqual } from "node:crypto";

// Trạm chuyển tiếp lời gọi Gemini cho backend. Google từ chối Gemini API khi gọi từ server Render ở Singapore
// ("User location is not supported"), nên backend gọi qua route này; vercel.json ghim function ở iad1 (Mỹ).
// Chỉ backend dùng: phải có header x-proxy-secret khớp LLM_PROXY_SECRET, và chỉ chuyển tới Gemini API.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UPSTREAM = "https://generativelanguage.googleapis.com";
const FORWARDED_HEADERS = ["content-type", "x-goog-api-key", "x-goog-api-client", "user-agent"];
// Mỗi đoạn đường dẫn chỉ gồm chữ, số và . _ : - (vd. models/gemini-3.1-flash-lite:generateContent).
const SAFE_SEGMENT = /^[A-Za-z0-9._:-]+$/;

type Context = { params: Promise<{ path: string[] }> };

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

/** So khớp không lộ thời gian; băm trước để hai chuỗi luôn cùng độ dài. */
function secretMatches(given: string | null, expected: string) {
  return given !== null && timingSafeEqual(digest(given), digest(expected));
}

function upstreamPath(path: string[]): string | null {
  const [version] = path;
  if (version !== "v1beta" && version !== "v1") return null;
  if (path.length < 2) return null;
  if (path.some((segment) => !SAFE_SEGMENT.test(segment) || segment === "." || segment === "..")) return null;
  return path.join("/");
}

async function relay(request: Request, { params }: Context) {
  const expected = process.env.LLM_PROXY_SECRET;
  if (!expected) return new Response(null, { status: 503 });
  if (!secretMatches(request.headers.get("x-proxy-secret"), expected)) return new Response(null, { status: 401 });

  const path = upstreamPath((await params).path ?? []);
  if (!path) return new Response(null, { status: 404 });

  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${UPSTREAM}/${path}${new URL(request.url).search}`, {
      method: request.method,
      headers,
      body: request.method === "GET" ? undefined : await request.arrayBuffer(),
      cache: "no-store",
    });
  } catch {
    return new Response(null, { status: 502 });
  }

  const responseHeaders = new Headers({ "cache-control": "no-store" });
  const contentType = upstream.headers.get("content-type");
  if (contentType) responseHeaders.set("content-type", contentType);
  // Vùng chạy thực tế (Vercel tự đặt), để kiểm tra route có ở Mỹ không.
  if (process.env.VERCEL_REGION) responseHeaders.set("x-relay-region", process.env.VERCEL_REGION);
  // Trả nguyên luồng body (kể cả streamGenerateContent dạng SSE).
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export async function POST(request: Request, context: Context) {
  return relay(request, context);
}

export async function GET(request: Request, context: Context) {
  return relay(request, context);
}
