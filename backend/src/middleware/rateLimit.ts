import type { NextFunction, Request, Response } from "express";
import { sendError } from "../utils/errors.js";

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: string;
  keyOf?: (req: Request) => string;
  onlyFailures?: boolean;
}

interface HitEntry {
  count: number;
  reset: number;
}

// In-memory rate limiter (resets on restart)
export function rateLimit({
  windowMs,
  max,
  message,
  keyOf = (req) => req.ip || "unknown",
  onlyFailures = false,
}: RateLimitOptions) {
  const hits = new Map<string, HitEntry>();

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.reset <= now) {
        hits.delete(key);
      }
    }
  }, windowMs);

  timer.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = keyOf(req);
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }

    if (entry.count >= max) {
      const retryAfter = Math.max(1, Math.ceil((entry.reset - now) / 1000));
      res.set("Retry-After", String(retryAfter));
      sendError(res, 429, message);
      return;
    }

    entry.count += 1;

    if (onlyFailures) {
      res.on("finish", () => {
        if (res.statusCode < 400) {
          hits.delete(key);
        }
      });
    }

    next();
  };
}
