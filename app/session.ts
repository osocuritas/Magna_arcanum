export interface AuthConfig {
  user: string;
  password: string;
  secret: string;
}

export interface SessionRequest {
  method: string;
  secure: boolean;
  cookie: string | null;
  body: string;
}

export interface SessionReply {
  status: number;
  headers: Record<string, string>;
  body: string;
}

const COOKIE = "gran_session";
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const PLAIN = "text/plain; charset=utf-8";
const WRONG = "Usuario o contraseña incorrectos.";
export const SIGNED_OUT = "Tu sesión ha terminado. Vuelve a entrar.";

const encoder = new TextEncoder();

export function authConfig(env: { AUTH_USER?: string; AUTH_PASSWORD?: string; AUTH_SECRET?: string }): AuthConfig | null {
  const user = env.AUTH_USER?.trim();
  const password = env.AUTH_PASSWORD;
  const secret = env.AUTH_SECRET;
  if (!user || !password || !secret) return null;
  return { user, password, secret };
}

function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function sign(key: CryptoKey, value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

async function same(key: CryptoKey, given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([sign(key, given), sign(key, expected)]);
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a[index] ^ b[index];
  return diff === 0;
}

function sessionText(config: AuthConfig, expires: number): string {
  return `${expires}\n${config.user}\n${config.password}`;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[0-9a-f]{64}$/.test(text)) return null;
  const bytes = new Uint8Array(32);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = Number.parseInt(text.slice(index * 2, index * 2 + 2), 16);
  return bytes;
}

function readCookie(header: string | null): string | null {
  for (const part of header?.split(";") ?? []) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return rest.join("=");
  }
  return null;
}

function cookieHeader(value: string, maxAge: number, secure: boolean): string {
  return [`${COOKIE}=${value}`, "Path=/", `Max-Age=${maxAge}`, "HttpOnly", "SameSite=Lax", ...(secure ? ["Secure"] : [])].join("; ");
}

function reply(status: number, body = "", headers: Record<string, string> = {}): SessionReply {
  return { status, body, headers: { "content-type": PLAIN, ...headers } };
}

function credentials(body: string): { user: string; password: string } | null {
  try {
    const value: unknown = JSON.parse(body);
    if (typeof value !== "object" || value === null) return null;
    const { user, password } = value as Record<string, unknown>;
    return typeof user === "string" && typeof password === "string" ? { user: user.trim(), password } : null;
  } catch {
    return null;
  }
}

export async function hasSession(config: AuthConfig | null, cookie: string | null, now = Date.now()): Promise<boolean> {
  if (!config) return false;
  const [stamp, mac] = readCookie(cookie)?.split(".") ?? [];
  const expires = Number(stamp);
  const signature = fromHex(mac ?? "");
  if (!Number.isSafeInteger(expires) || expires <= now || !signature) return false;
  return crypto.subtle.verify("HMAC", await hmacKey(config.secret), signature, encoder.encode(sessionText(config, expires)));
}

export async function handleSession(config: AuthConfig | null, request: SessionRequest, now = Date.now()): Promise<SessionReply> {
  if (!config) return reply(503, "Falta configurar el acceso en el servidor.");
  if (request.method === "GET") {
    const open = await hasSession(config, request.cookie, now);
    return reply(200, JSON.stringify({ open }), { "content-type": "application/json; charset=utf-8" });
  }
  if (request.method === "DELETE") return reply(204, "", { "set-cookie": cookieHeader("", 0, request.secure) });
  if (request.method !== "POST") return reply(405, "Método no permitido.");

  const given = credentials(request.body);
  const key = await hmacKey(config.secret);
  const userMatches = await same(key, given?.user ?? "", config.user);
  const passwordMatches = await same(key, given?.password ?? "", config.password);
  if (!given || !userMatches || !passwordMatches) return reply(401, WRONG);

  const expires = now + MAX_AGE_SECONDS * 1000;
  const token = `${expires}.${toHex(await sign(key, sessionText(config, expires)))}`;
  return reply(204, "", { "set-cookie": cookieHeader(token, MAX_AGE_SECONDS, request.secure) });
}
