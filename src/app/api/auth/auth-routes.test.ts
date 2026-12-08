// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.JWT_SECRET = "test-secret-only-for-vitest";
});
vi.mock("@/lib/db", async () => (await import("@/test/fakes")).fakeDb);
vi.mock("next/headers", async () => {
  const { cookieJar } = await import("@/test/fakes");
  return { cookies: async () => cookieJar.api() };
});

import { POST as register } from "./register/route";
import { POST as login } from "./login/route";
import { POST as logout } from "./logout/route";
import { GET as me } from "./me/route";
import { cookieJar, post, store } from "@/test/fakes";

beforeEach(() => {
  store.reset();
  cookieJar.clear();
});

describe("POST /api/auth/register", () => {
  it("creates an account and signs the user in", async () => {
    const res = await register(post("/api/auth/register", { email: "Jane@Example.com", password: "password123", name: "Jane" }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.user).toMatchObject({ email: "jane@example.com", name: "Jane", role: "user" });
    expect(cookieJar.values.get("auth_token")).toBeTruthy();
    expect(store.users[0].passwordHash).not.toBe("password123");
  });

  it("gives the admin role to emails in the admin list", async () => {
    const res = await register(post("/api/auth/register", { email: "admin@example.com", password: "password123", name: "A" }));
    expect((await res.json()).user.role).toBe("admin");
  });

  it("rejects passwords shorter than 8 characters", async () => {
    const res = await register(post("/api/auth/register", { email: "a@example.com", password: "short", name: "A" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/at least 8/);
    expect(store.users).toHaveLength(0);
  });

  it("rejects missing fields", async () => {
    const res = await register(post("/api/auth/register", { email: "a@example.com" }));
    expect(res.status).toBe(400);
  });

  it("returns 409 for an email that is already registered", async () => {
    await register(post("/api/auth/register", { email: "a@example.com", password: "password123", name: "A" }));
    const res = await register(post("/api/auth/register", { email: "A@example.com", password: "password123", name: "A" }));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("Email already registered");
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await register(post("/api/auth/register", { email: "jane@example.com", password: "password123", name: "Jane" }));
    cookieJar.clear();
  });

  it("signs in with the right password and sets the cookie", async () => {
    const res = await login(post("/api/auth/login", { email: "jane@example.com", password: "password123" }));
    expect(res.status).toBe(200);
    expect((await res.json()).user.email).toBe("jane@example.com");
    expect(cookieJar.values.get("auth_token")).toBeTruthy();
  });

  it("rejects a wrong password without setting a cookie", async () => {
    const res = await login(post("/api/auth/login", { email: "jane@example.com", password: "wrong-password" }));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("Invalid email or password");
    expect(cookieJar.values.has("auth_token")).toBe(false);
  });

  it("gives the same error for an unknown email", async () => {
    const res = await login(post("/api/auth/login", { email: "nobody@example.com", password: "password123" }));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("Invalid email or password");
  });

  it("blocks a 6th attempt from the same IP within 15 minutes", async () => {
    for (let i = 0; i < 5; i++) {
      await login(post("/api/auth/login", { email: "jane@example.com", password: "wrong-password" }, "10.9.9.9"));
    }
    const res = await login(post("/api/auth/login", { email: "jane@example.com", password: "password123" }, "10.9.9.9"));
    expect(res.status).toBe(429);
  }, 30_000); // 6 bcrypt checks at cost 12 take several seconds
});

describe("session: /api/auth/me and logout", () => {
  it("returns the signed-in user and balance, then nothing after logout", async () => {
    await register(post("/api/auth/register", { email: "jane@example.com", password: "password123", name: "Jane" }));
    const before = await (await me()).json();
    expect(before.user).toMatchObject({ email: "jane@example.com", name: "Jane", tokenBalance: 10 });

    await logout();
    expect(cookieJar.values.has("auth_token")).toBe(false);
    expect((await (await me()).json()).user).toBeNull();
  });

  it("ignores a forged token", async () => {
    cookieJar.values.set("auth_token", "forged.token.value");
    expect((await (await me()).json()).user).toBeNull();
  });
});
