/**
 * Test doubles shared by the API route tests.
 * - fakeDb: in-memory stand-in for src/lib/db.ts (no Supabase needed).
 * - cookieJar: stand-in for next/headers cookies().
 */
import { AppError } from "@/lib/app-error";

interface FakeUser {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: "user" | "admin";
  createdAt: string;
}

export const store = {
  users: [] as FakeUser[],
  balances: new Map<string, number>(),
  generations: [] as { userId: string | null; studio: string; format: string; tokens: number }[],
  reset() {
    this.users = [];
    this.balances.clear();
    this.generations = [];
  },
};

let nextId = 1;

export const fakeDb = {
  async getUserByEmail(email: string) {
    return store.users.find((u) => u.email === email.trim().toLowerCase());
  },
  async createUser(email: string, passwordHash: string, name: string, role: "user" | "admin" = "user") {
    const e = email.trim().toLowerCase();
    if (store.users.some((u) => u.email === e)) throw new AppError("Email already registered", 409);
    const user: FakeUser = { id: `user-${nextId++}`, email: e, passwordHash, name, role, createdAt: new Date().toISOString() };
    store.users.push(user);
    store.balances.set(user.id, 10);
    return user;
  },
  async getBalance(userId: string) {
    return store.balances.get(userId) ?? 0;
  },
  async adjustBalance(userId: string, delta: number) {
    const cur = store.balances.get(userId) ?? 0;
    const next = cur + delta;
    if (next < 0) return { ok: false, balance: cur, error: "insufficient_tokens" };
    store.balances.set(userId, next);
    return { ok: true, balance: next };
  },
  async recordGeneration(r: { userId: string | null; studio: string; format: string; tokens: number }) {
    store.generations.push(r);
    return { id: "g", createdAt: "", ...r };
  },
  isAdminEmail(email: string) {
    return email.trim().toLowerCase() === "admin@example.com";
  },
};

/** A minimal cookies() replacement that keeps values between calls. */
export const cookieJar = {
  values: new Map<string, string>(),
  clear() {
    this.values.clear();
  },
  api() {
    return {
      get: (name: string) => (cookieJar.values.has(name) ? { name, value: cookieJar.values.get(name)! } : undefined),
      set: (name: string, value: string) => {
        if (value) cookieJar.values.set(name, value);
        else cookieJar.values.delete(name);
      },
    };
  },
};

let ip = 0;
/** Build a JSON POST request; each call uses a new IP so rate limits don't interfere. */
export function post(url: string, body: unknown, sameIp?: string) {
  return new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": sameIp ?? `10.0.0.${++ip}` },
    body: JSON.stringify(body),
  });
}
