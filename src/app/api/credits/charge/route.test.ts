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

import { POST as charge } from "./route";
import { POST as register } from "../../auth/register/route";
import { cookieJar, post, store } from "@/test/fakes";

async function signUp() {
  const res = await register(post("/api/auth/register", { email: "jane@example.com", password: "password123", name: "Jane" }));
  return (await res.json()).user.id as string;
}

beforeEach(() => {
  store.reset();
  cookieJar.clear();
});

describe("POST /api/credits/charge", () => {
  it("rejects requests that are not signed in", async () => {
    const res = await charge(post("/api/credits/charge", { studio: "aamva" }));
    expect(res.status).toBe(401);
  });

  it("charges exactly 1 credit and records the generation", async () => {
    const id = await signUp();
    const res = await charge(post("/api/credits/charge", { studio: "aamva", format: "pdf417" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, balance: 9 });
    expect(store.balances.get(id)).toBe(9);
    expect(store.generations).toEqual([{ userId: id, studio: "aamva", format: "pdf417", tokens: -1 }]);
  });

  it("ignores any amount sent by the browser", async () => {
    const id = await signUp();
    await charge(post("/api/credits/charge", { amount: -1000, studio: "aamva" }));
    await charge(post("/api/credits/charge", { amount: 50, studio: "aamva" }));
    expect(store.balances.get(id)).toBe(8);
  });

  it("returns 402 when the balance is used up", async () => {
    const id = await signUp();
    store.balances.set(id, 0);
    const res = await charge(post("/api/credits/charge", { studio: "aamva" }));
    expect(res.status).toBe(402);
    expect((await res.json()).error).toBe("Insufficient credits");
    expect(store.balances.get(id)).toBe(0);
    expect(store.generations).toHaveLength(0);
  });

  it("works with an empty or invalid body", async () => {
    await signUp();
    const res = await charge(
      new Request("http://localhost/api/credits/charge", { method: "POST", body: "not json" })
    );
    expect(res.status).toBe(200);
    expect(store.generations[0]).toMatchObject({ studio: "unknown", format: "unknown" });
  });
});
