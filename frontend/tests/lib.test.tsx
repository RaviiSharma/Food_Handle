import { describe, expect, it, vi } from "vitest";
import { CATEGORIES } from "@/lib/constants";
import { resolveCategoryDisplay } from "@/lib/category";
import {
  capitalize,
  extractList,
  formatCurrency,
  formatDateTimeIST,
  formatMoney,
  isSafeHttpUrl,
  isSafeImageSrc,
  isSafeRasterDataUrl,
  neutralizeSpreadsheetFormula,
  splitGstAmount,
  tableLabel,
  thumb,
} from "@/lib/format";
import {
  readJsonStorage,
  readStorage,
  removeStorage,
  writeStorage,
} from "@/lib/storage";

describe("lib/format", () => {
  it("formats currency and money safely including invalid inputs", () => {
    expect(formatCurrency(120)).toContain("120");
    expect(formatCurrency(Number.NaN)).toContain("0");
    expect(formatMoney(45.5)).toBe("₹45.50");
    expect(formatMoney(undefined)).toBe("₹0.00");
  });

  it("formats dates in IST timezone", () => {
    expect(formatDateTimeIST("2026-12-23T12:00:00.000Z")).toMatch(/23/);
  });

  it("formats table labels and capitalization", () => {
    expect(tableLabel(8)).toBe("Table 8");
    expect(tableLabel(null)).toBe("Guest");
    expect(capitalize("preparing")).toBe("Preparing");
    expect(capitalize("")).toBe("");
  });

  it("validates safe http/https URLs and safe raster data URLs, rejects SVG/XSS", () => {
    const pngData =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    expect(isSafeHttpUrl("https://example.com/a.jpg")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:image/svg+xml,<svg/>")).toBe(false);
    expect(isSafeRasterDataUrl(pngData)).toBe(true);
    expect(isSafeRasterDataUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
    expect(isSafeImageSrc(pngData)).toBe(true);
    expect(thumb("javascript:alert(1)")).toBe("");
    expect(thumb(pngData)).toBe(pngData);

    const wikiUrl = "https://commons.wikimedia.org/wiki/Special:Redirect/file/Idli.jpg";
    expect(thumb(wikiUrl, 300)).toBe(`${wikiUrl}?width=300`);
    expect(thumb(`${wikiUrl}?a=1`, 200)).toBe(`${wikiUrl}?a=1&width=200`);
  });

  it("neutralizes spreadsheet formula injection characters", () => {
    expect(neutralizeSpreadsheetFormula("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(neutralizeSpreadsheetFormula("+cmd|'/C calc'!A0")).toBe("'+cmd|'/C calc'!A0");
    expect(neutralizeSpreadsheetFormula("-1+1")).toBe("'-1+1");
    expect(neutralizeSpreadsheetFormula("@evil")).toBe("'@evil");
    expect(neutralizeSpreadsheetFormula("\tformula")).toBe("'\tformula");
    expect(neutralizeSpreadsheetFormula("Paneer Tikka")).toBe("Paneer Tikka");
  });

  it("extracts arrays from plain or enveloped API responses", () => {
    expect(extractList([1, 2])).toEqual([1, 2]);
    expect(extractList({ data: [3, 4] })).toEqual([3, 4]);
    expect(extractList(undefined)).toEqual([]);
  });

  it("splits odd-paise GST amounts without losing a paisa", () => {
    expect(splitGstAmount(10.01)).toEqual({ cgst: 5, sgst: 5.01 });
    expect(splitGstAmount(12)).toEqual({ cgst: 6, sgst: 6 });
  });
});

describe("lib/category", () => {
  it("defines the exact 8 official categories", () => {
    expect(CATEGORIES).toEqual([
      "Starters",
      "Main Course",
      "Breads",
      "Snacks & Fast Food",
      "South Indian",
      "Chinese",
      "Drinks",
      "Desserts",
    ]);
  });

  it("maps legacy categories to valid categories and dietary/ingredient tags", () => {
    expect(resolveCategoryDisplay("Egg", "Egg Kadhai")).toMatchObject({
      category: "Main Course",
      tag: "Egg",
      dietaryType: "egg",
      isLegacy: true,
    });
    expect(resolveCategoryDisplay("Egg", "Egg Roll")).toMatchObject({
      category: "Snacks & Fast Food",
      tag: "Egg",
    });
    expect(resolveCategoryDisplay("Egg", "Egg Bhujia")).toMatchObject({
      category: "Starters",
      tag: "Egg",
    });
    expect(resolveCategoryDisplay("Chicken", "Chicken Momos")).toMatchObject({
      category: "Chinese",
      tag: "Non-Veg",
      dietaryType: "nonveg",
    });
    expect(resolveCategoryDisplay("Paneer", "Paneer Tikka")).toMatchObject({
      category: "Starters",
      tag: "Paneer",
      dietaryType: "veg",
    });
    expect(resolveCategoryDisplay("Mushroom", "Mushroom Fry")).toMatchObject({
      category: "Starters",
      tag: "Mushroom",
      dietaryType: "veg",
    });
    expect(resolveCategoryDisplay("Ice Cream", "Chocolate Ice Cream")).toMatchObject({
      category: "Desserts",
      tag: "Veg",
    });
    expect(resolveCategoryDisplay("Pizza & Burger", "Veg Pizza")).toMatchObject({
      category: "Snacks & Fast Food",
      tag: "Veg",
    });
    expect(resolveCategoryDisplay("Snacks", "Pani Puri")).toMatchObject({
      category: "Snacks & Fast Food",
      tag: "Veg",
    });
    expect(resolveCategoryDisplay("UnknownLegacy", "Mystery Dish")).toMatchObject({
      category: "Main Course",
      tag: "Veg",
      isLegacy: true,
    });
    expect(resolveCategoryDisplay("", "Plain Dish")).toMatchObject({
      category: "Main Course",
      tag: "Veg",
      isLegacy: false,
    });
  });
});

describe("lib/storage", () => {
  it("reads, writes, parses JSON, and handles corrupted JSON gracefully", () => {
    writeStorage("k", "v");
    expect(readStorage("k")).toBe("v");
    removeStorage("k");
    expect(readStorage("k")).toBeNull();

    writeStorage("bad-json", "{invalid");
    expect(readJsonStorage("bad-json", { ok: true })).toEqual({ ok: true });

    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readStorage("k")).toBeNull();
    spy.mockRestore();
  });
});
