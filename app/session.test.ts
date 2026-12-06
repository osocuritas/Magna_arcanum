import { describe, expect, it } from "vitest";
import { handleSession, hasSession, type AuthConfig, type SessionReply } from "./session.ts";

const auth: AuthConfig = { user: "valdemar", password: "clave-de-prueba", secret: "secreto-de-prueba-para-firmar" };

function login(user: string, password: string, now?: number): Promise<SessionReply> {
  return handleSession(auth, { method: "POST", secure: false, cookie: null, body: JSON.stringify({ user, password }) }, now);
}

function cookieOf(reply: SessionReply): string {
  return reply.headers["set-cookie"].split(";")[0];
}

describe("acceso a la biblioteca web", () => {
  it("abre sesión con el usuario y la contraseña correctos", async () => {
    const reply = await login("valdemar", "clave-de-prueba");
    expect(reply.status).toBe(204);
    expect(reply.headers["set-cookie"]).toContain("HttpOnly");
    expect(reply.headers["set-cookie"]).not.toContain("clave-de-prueba");
    expect(await hasSession(auth, cookieOf(reply))).toBe(true);
  });

  it("rechaza usuario o contraseña incorrectos con el mismo mensaje y sin cookie", async () => {
    const wrongPassword = await login("valdemar", "otra");
    const wrongUser = await login("otro", "clave-de-prueba");
    expect(wrongPassword.status).toBe(401);
    expect(wrongUser.status).toBe(401);
    expect(wrongPassword.body).toBe(wrongUser.body);
    expect(wrongPassword.headers["set-cookie"]).toBeUndefined();
  });

  it("no acepta una cookie alterada, caducada ni de otra contraseña", async () => {
    const now = Date.now();
    const cookie = cookieOf(await login("valdemar", "clave-de-prueba", now));
    const forged = cookie.replace(/\.(.)/, (_match, char: string) => `.${char === "0" ? "1" : "0"}`);
    expect(await hasSession(auth, forged, now)).toBe(false);
    expect(await hasSession(auth, cookie, now + 8 * 24 * 60 * 60 * 1000)).toBe(false);
    expect(await hasSession({ ...auth, password: "nueva" }, cookie, now)).toBe(false);
  });

  it("al salir borra la cookie", async () => {
    const reply = await handleSession(auth, { method: "DELETE", secure: true, cookie: null, body: "" });
    expect(reply.status).toBe(204);
    expect(reply.headers["set-cookie"]).toMatch(/^gran_session=; .*Max-Age=0.*Secure/);
  });
});
