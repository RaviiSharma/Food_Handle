import mongoose from "mongoose";
import {
  DATE_PARAM_PATTERN,
  LIMITS,
  POSITIVE_INT_PATTERN,
} from "../config/constants.js";

export function isValidObjectId(id: unknown): id is string {
  return typeof id === "string" && mongoose.Types.ObjectId.isValid(id);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isValidPrice(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= LIMITS.MAX_PRICE
  );
}

const RASTER_IMAGE_DATA_URL_PATTERN =
  /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function isValidImageUrl(value: unknown): boolean {
  if (value === undefined || value === null || value === "") {
    return true;
  }
  if (typeof value !== "string") {
    return false;
  }
  if (value.startsWith("data:")) {
    return (
      value.length <= LIMITS.MAX_IMAGE_DATA_LENGTH &&
      RASTER_IMAGE_DATA_URL_PATTERN.test(value)
    );
  }
  if (value.length > LIMITS.MAX_IMAGE_LENGTH) {
    return false;
  }
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeUsername(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parsePositiveInteger(
  value: unknown,
  name: string,
  defaultValue: number,
  maximum: number,
): { value: number } | { error: string } {
  if (value === undefined) {
    return { value: defaultValue };
  }
  if (typeof value !== "string" || !POSITIVE_INT_PATTERN.test(value)) {
    return { error: `${name} must be a positive whole number.` };
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum) {
    return { error: `${name} cannot exceed ${maximum}.` };
  }
  return { value: parsed };
}

export function parsePriceParam(
  value: unknown,
  name: string,
): { value: number | undefined } | { error: string } {
  if (value === undefined || value === "") {
    return { value: undefined };
  }
  if (typeof value !== "string") {
    return { error: `${name} must be a valid number.` };
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { error: `${name} must be a non-negative number.` };
  }
  return { value: parsed };
}

export function parseIstDate(value: unknown, endOfDay = false): Date | null {
  if (typeof value !== "string" || !DATE_PARAM_PATTERN.test(value)) {
    return null;
  }
  const [year, month, day] = value.split("-").map(Number);
  const calendarDate = new Date(0);
  calendarDate.setUTCHours(0, 0, 0, 0);
  calendarDate.setUTCFullYear(year, month - 1, day);

  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day
  ) {
    return null;
  }

  const istMidnight = calendarDate.getTime() - LIMITS.IST_OFFSET_MS;
  return new Date(istMidnight + (endOfDay ? LIMITS.DAY_MS - 1 : 0));
}

export function hasDangerousKeys(value: unknown, depth = 0): boolean {
  if (depth > 10 || value === null || typeof value !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((entry) => hasDangerousKeys(entry, depth + 1));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (key.startsWith("$") || key.includes(".") || key === "__proto__" || key === "constructor" || key === "prototype") {
      return true;
    }
    if (hasDangerousKeys((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}
