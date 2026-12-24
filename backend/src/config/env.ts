import { LIMITS } from "./constants.js";

const DEFAULT_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173"];

export function getAllowedOrigins(rawClientUrl = process.env.CLIENT_URL): string[] {
  const source = rawClientUrl?.trim() ? rawClientUrl : DEFAULT_ORIGINS.join(",");
  return source
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter((origin) => {
      if (!origin) return false;
      try {
        const parsed = new URL(origin);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    });
}

export function getPrimaryClientUrl(rawClientUrl = process.env.CLIENT_URL): string {
  const origins = getAllowedOrigins(rawClientUrl);
  return origins[0] ?? DEFAULT_ORIGINS[0];
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < LIMITS.MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET is missing or too short. Use at least ${LIMITS.MIN_JWT_SECRET_LENGTH} characters.`,
    );
  }
  return secret;
}

export function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN || "1d";
}

export function getPort(): number {
  const parsed = Number(process.env.PORT || 5000);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : 5000;
}
