const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export function formatCurrency(value: number | string | undefined | null): string {
  const amount = Number(value ?? 0);
  return inrFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatMoney(value: number | string | undefined | null): string {
  const amount = Number(value ?? 0);
  return `₹${(Number.isFinite(amount) ? amount : 0).toFixed(2)}`;
}

export function formatDateTimeIST(value: string | number | Date): string {
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export function formatTimeIST(value: string | number | Date): string {
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export function tableLabel(tableNumber: number | null | undefined): string {
  return tableNumber ? `Table ${tableNumber}` : "Guest";
}

export function capitalize(value: string): string {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function isSafeHttpUrl(value: string | undefined | null): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const RASTER_IMAGE_DATA_URL_PATTERN =
  /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeRasterDataUrl(value: string | undefined | null): boolean {
  if (!value) return false;
  return RASTER_IMAGE_DATA_URL_PATTERN.test(value);
}

export function isSafeImageSrc(value: string | undefined | null): boolean {
  return isSafeHttpUrl(value) || isSafeRasterDataUrl(value);
}

export function thumb(url: string | undefined | null, width = 500): string {
  if (!url) return "";
  if (isSafeRasterDataUrl(url)) return url;
  if (!isSafeHttpUrl(url)) return "";
  if (!url.includes("commons.wikimedia.org/wiki/Special:Redirect/file/")) {
    return url;
  }
  return `${url}${url.includes("?") ? "&" : "?"}width=${width}`;
}

export function neutralizeSpreadsheetFormula(value: string): string {
  const trimmed = String(value ?? "");
  return /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
}

export function extractList<T>(payload: T[] | { data?: T[] } | undefined): T[] {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.data)) return payload.data;
  return [];
}

export function splitGstAmount(gstAmount: number): { cgst: number; sgst: number } {
  const totalPaise = Math.round(gstAmount * 100);
  const cgstPaise = Math.floor(totalPaise / 2);
  return {
    cgst: cgstPaise / 100,
    sgst: (totalPaise - cgstPaise) / 100,
  };
}

export type DietaryType = "veg" | "nonveg" | "egg";

export function getDietaryType(category?: string, name?: string): DietaryType {
  const cat = (category ?? "").toLowerCase();
  const title = (name ?? "").toLowerCase();
  if (cat.includes("chicken") || title.includes("chicken") || title.includes("mutton") || title.includes("fish")) {
    return "nonveg";
  }
  if (cat.includes("egg") || title.includes("egg")) {
    return "egg";
  }
  return "veg";
}
