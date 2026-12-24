import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ALLOWED_CATEGORIES, LIMITS } from "../src/config/constants.js";
import { getAllowedOrigins, getPrimaryClientUrl } from "../src/config/env.js";
import {
  escapeRegex,
  hasDangerousKeys,
  isNonEmptyString,
  isValidImageUrl,
  isValidObjectId,
  isValidPrice,
  normalizeUsername,
  parseIstDate,
  parsePositiveInteger,
  parsePriceParam,
  roundMoney,
} from "../src/utils/validation.js";
import { rejectDangerousInput } from "../src/middleware/sanitize.js";
import { requireAdmin } from "../src/middleware/authMiddleware.js";
import { rateLimit } from "../src/middleware/rateLimit.js";
import seedMenu from "../src/data/SeedMenu.js";

interface MockResponse {
  statusCode: number;
  body: unknown;
  headers: Record<string, string>;
  eventListeners: Record<string, Array<() => void>>;
  status: (code: number) => MockResponse;
  json: (payload: unknown) => MockResponse;
  set: (key: string, value: string) => MockResponse;
  on: (event: string, cb: () => void) => MockResponse;
}

function mockRes(): Response & MockResponse {
  const res: MockResponse = {
    statusCode: 200,
    body: undefined,
    headers: {},
    eventListeners: {},
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    set(key: string, value: string) {
      this.headers[key] = value;
      return this;
    },
    on(event: string, cb: () => void) {
      this.eventListeners[event] ??= [];
      this.eventListeners[event].push(cb);
      return this;
    },
  };
  return res as unknown as Response & MockResponse;
}

describe("config/env", () => {
  it("parses comma-separated CLIENT_URL and drops invalid entries", () => {
    const origins = getAllowedOrigins(
      "https://gveg.vercel.app/, javascript:alert(1), http://localhost:3000 ",
    );
    expect(origins).toEqual(["https://gveg.vercel.app", "http://localhost:3000"]);
  });

  it("returns the first valid origin for QR code generation", () => {
    expect(
      getPrimaryClientUrl("https://gveg.vercel.app/, http://localhost:3000"),
    ).toBe("https://gveg.vercel.app");
  });

  it("falls back to localhost defaults when empty", () => {
    expect(getPrimaryClientUrl("")).toBe("http://localhost:3000");
  });
});

describe("SeedMenu consistency", () => {
  it("uses only allowed menu categories (Snacks plural, no Snack)", () => {
    expect(seedMenu.length).toBeGreaterThan(0);
    for (const item of seedMenu) {
      expect(ALLOWED_CATEGORIES).toContain(item.category);
      expect(item.category).not.toBe("Snack");
      expect(item.price).toBeGreaterThanOrEqual(0);
      expect(isValidImageUrl(item.image)).toBe(true);
    }
  });
});

describe("utils/validation", () => {
  it("validates ObjectId strictly", () => {
    expect(isValidObjectId("507f1f77bcf86cd799439011")).toBe(true);
    expect(isValidObjectId("invalid-id")).toBe(false);
    expect(isValidObjectId(12345)).toBe(false);
  });

  it("validates non-empty strings", () => {
    expect(isNonEmptyString("Paneer")).toBe(true);
    expect(isNonEmptyString("   ")).toBe(false);
    expect(isNonEmptyString(null)).toBe(false);
  });

  it("validates price boundaries", () => {
    expect(isValidPrice(0)).toBe(true);
    expect(isValidPrice(LIMITS.MAX_PRICE)).toBe(true);
    expect(isValidPrice(-1)).toBe(false);
    expect(isValidPrice(LIMITS.MAX_PRICE + 1)).toBe(false);
    expect(isValidPrice(Number.NaN)).toBe(false);
    expect(isValidPrice("100")).toBe(false);
  });

  it("allows http/https URLs and safe raster base64 images, rejects XSS protocols and SVG data URLs", () => {
    expect(isValidImageUrl("")).toBe(true);
    expect(isValidImageUrl("https://example.com/food.jpg")).toBe(true);
    expect(isValidImageUrl("http://example.com/food.jpg")).toBe(true);
    expect(
      isValidImageUrl("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
    ).toBe(true);
    expect(isValidImageUrl("data:image/jpeg;base64,/9j/4AAQSkZJRg==")).toBe(true);
    expect(isValidImageUrl("javascript:alert(1)")).toBe(false);
    expect(isValidImageUrl("data:image/svg+xml,<svg/>")).toBe(false);
    expect(isValidImageUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
    expect(isValidImageUrl("ftp://example.com/food.jpg")).toBe(false);
  });

  it("normalizes usernames and escapes regex metacharacters", () => {
    expect(normalizeUsername("  Admin.User ")).toBe("admin.user");
    expect(escapeRegex("pizza+(special)?.*$")).toBe("pizza\\+\\(special\\)\\?\\.\\*\\$");
  });

  it("rounds money cleanly to 2 decimal places", () => {
    expect(roundMoney(10.005)).toBe(10.01);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });

  it("parses positive integers and price query params safely", () => {
    expect(parsePositiveInteger(undefined, "Page", 1, 100)).toEqual({ value: 1 });
    expect(parsePositiveInteger("5", "Page", 1, 100)).toEqual({ value: 5 });
    expect("error" in parsePositiveInteger("0", "Page", 1, 100)).toBe(true);
    expect("error" in parsePositiveInteger("101", "Page", 1, 100)).toBe(true);
    expect("error" in parsePositiveInteger("1.5", "Page", 1, 100)).toBe(true);

    expect(parsePriceParam("", "Min")).toEqual({ value: undefined });
    expect(parsePriceParam("99.5", "Min")).toEqual({ value: 99.5 });
    expect("error" in parsePriceParam("-5", "Min")).toBe(true);
    expect("error" in parsePriceParam("abc", "Min")).toBe(true);
  });

  it("parses IST calendar dates and rejects invalid dates like Feb 30", () => {
    const start = parseIstDate("2026-12-23", false);
    const end = parseIstDate("2026-12-23", true);
    expect(start?.toISOString()).toBe("2026-12-22T18:30:00.000Z");
    expect(end?.toISOString()).toBe("2026-12-23T18:29:59.999Z");
    expect(parseIstDate("2026-02-30")).toBeNull();
    expect(parseIstDate("23-12-2026")).toBeNull();
  });

  it("detects NoSQL operator keys and prototype pollution keys", () => {
    expect(hasDangerousKeys({ name: "Dosa" })).toBe(false);
    expect(hasDangerousKeys({ $ne: "" })).toBe(true);
    expect(hasDangerousKeys({ nested: { "a.b": 1 } })).toBe(true);
    expect(hasDangerousKeys(JSON.parse('{"__proto__":{"polluted":true}}'))).toBe(true);
  });
});

describe("middleware/sanitize", () => {
  it("blocks dangerous keys with 400", () => {
    const req = { body: { $gt: "" }, query: {}, params: {} } as unknown as Request;
    const res = mockRes();
    const next = vi.fn() as unknown as NextFunction;

    rejectDangerousInput(req, res, next);
    expect(res.statusCode).toBe(400);
    expect(next).not.toHaveBeenCalled();
  });

  it("passes clean requests", () => {
    const req = { body: { name: "Idli" }, query: { search: "dosa" }, params: { id: "1" } } as unknown as Request;
    const res = mockRes();
    const next = vi.fn() as unknown as NextFunction;

    rejectDangerousInput(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });
});

describe("middleware/authMiddleware", () => {
  const SECRET = "a-very-long-test-jwt-secret-key-at-least-32-chars!";

  it("rejects missing, malformed, or wrong-role tokens", () => {
    process.env.JWT_SECRET = SECRET;
    const next = vi.fn() as unknown as NextFunction;

    const r1 = mockRes();
    requireAdmin({ headers: {} } as Request, r1, next);
    expect(r1.statusCode).toBe(401);

    const r2 = mockRes();
    requireAdmin({ headers: { authorization: "Basic abc" } } as Request, r2, next);
    expect(r2.statusCode).toBe(401);

    const wrongRole = jwt.sign({ id: "1", username: "u", role: "user" }, SECRET);
    const r3 = mockRes();
    requireAdmin({ headers: { authorization: `Bearer ${wrongRole}` } } as Request, r3, next);
    expect(r3.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("accepts valid HS256 admin JWT and attaches req.admin", () => {
    process.env.JWT_SECRET = SECRET;
    const token = jwt.sign({ id: "1", username: "admin", role: "admin" }, SECRET, {
      algorithm: "HS256",
    });
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const res = mockRes();
    const next = vi.fn() as unknown as NextFunction;

    requireAdmin(req, res, next);
    expect(next).toHaveBeenCalledOnce();
    expect(req.admin?.username).toBe("admin");
  });
});

describe("middleware/rateLimit", () => {
  it("blocks requests over max and clears counter on success when onlyFailures is true", () => {
    const limiter = rateLimit({
      windowMs: 60_000,
      max: 2,
      message: "Too many",
      onlyFailures: true,
    });
    const req = { ip: "127.0.0.1" } as Request;
    const next = vi.fn() as unknown as NextFunction;

    const r1 = mockRes();
    limiter(req, r1, next);
    r1.statusCode = 401;
    r1.eventListeners.finish?.forEach((fn) => fn());

    const r2 = mockRes();
    limiter(req, r2, next);
    r2.statusCode = 401;
    r2.eventListeners.finish?.forEach((fn) => fn());

    const r3 = mockRes();
    limiter(req, r3, next);
    expect(r3.statusCode).toBe(429);
    expect(r3.headers["Retry-After"]).toBeTruthy();

    // Verify success resets hits
    const resetLimiter = rateLimit({ windowMs: 60_000, max: 1, message: "Too many", onlyFailures: true });
    const okRes = mockRes();
    resetLimiter(req, okRes, next);
    okRes.statusCode = 200;
    okRes.eventListeners.finish?.forEach((fn) => fn());

    const afterOk = mockRes();
    resetLimiter(req, afterOk, next);
    expect(afterOk.statusCode).toBe(200);
  });
});
