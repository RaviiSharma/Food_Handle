import { CATEGORIES, type MenuCategory } from "./constants";
import { getDietaryType, type DietaryType } from "./format";

export type IngredientTag = "Veg" | "Egg" | "Non-Veg" | "Paneer" | "Mushroom";

export interface ResolvedCategoryInfo {
  /** Normalized category guaranteed to be one of the 8 official CATEGORIES. */
  category: MenuCategory;
  /** Original raw category string returned by the API/DB. */
  rawCategory: string;
  /** True when the raw category was a legacy value mapped on read/display. */
  isLegacy: boolean;
  /** FSSAI dietary dot type for visual indicators. */
  dietaryType: DietaryType;
  /** Human-readable dietary / ingredient tag. */
  tag: IngredientTag;
}

const OFFICIAL_CATEGORY_SET = new Set<string>(CATEGORIES);
const DEFAULT_FALLBACK_CATEGORY: MenuCategory = "Main Course";

const LEGACY_CATEGORY_MAP: Record<
  string,
  { category: MenuCategory; tag?: IngredientTag }
> = {
  egg: { category: "Main Course", tag: "Egg" },
  chicken: { category: "Main Course", tag: "Non-Veg" },
  paneer: { category: "Main Course", tag: "Paneer" },
  mushroom: { category: "Starters", tag: "Mushroom" },
  "fast food": { category: "Snacks & Fast Food" },
  snacks: { category: "Snacks & Fast Food" },
  snack: { category: "Snacks & Fast Food" },
  "pizza & burger": { category: "Snacks & Fast Food" },
  "ice cream": { category: "Desserts" },
  dessert: { category: "Desserts" },
  juice: { category: "Drinks" },
  beverages: { category: "Drinks" },
  roti: { category: "Breads" },
  naan: { category: "Breads" },
};

export function isOfficialCategory(value: string): value is MenuCategory {
  return OFFICIAL_CATEGORY_SET.has(value);
}

export function deriveIngredientTag(
  rawCategory?: string,
  itemName?: string,
): IngredientTag {
  const cat = (rawCategory ?? "").trim().toLowerCase();
  const name = (itemName ?? "").trim().toLowerCase();

  if (
    cat === "chicken" ||
    cat.includes("chicken") ||
    name.includes("chicken") ||
    name.includes("mutton") ||
    name.includes("fish") ||
    name.includes("prawn")
  ) {
    return "Non-Veg";
  }
  if (cat === "egg" || cat.includes("egg") || name.includes("egg")) {
    return "Egg";
  }
  if (cat === "paneer" || cat.includes("paneer") || name.includes("paneer")) {
    return "Paneer";
  }
  if (
    cat === "mushroom" ||
    cat.includes("mushroom") ||
    name.includes("mushroom")
  ) {
    return "Mushroom";
  }
  return "Veg";
}

function refineLegacyCategory(
  lowerCategory: string,
  lowerName: string,
  fallback: MenuCategory,
): MenuCategory {
  if (lowerCategory === "egg") {
    if (
      lowerName.includes("roll") ||
      lowerName.includes("burger") ||
      lowerName.includes("sandwich") ||
      lowerName.includes("poch") ||
      lowerName.includes("toast")
    ) {
      return "Snacks & Fast Food";
    }
    if (
      lowerName.includes("bhujia") ||
      lowerName.includes("bhurji") ||
      lowerName.includes("tikka") ||
      lowerName.includes("pakora") ||
      lowerName.includes("fry")
    ) {
      return "Starters";
    }
  }

  if (lowerCategory === "chicken") {
    if (
      lowerName.includes("momo") ||
      lowerName.includes("noodle") ||
      lowerName.includes("chilli") ||
      lowerName.includes("manchurian") ||
      lowerName.includes("fried rice")
    ) {
      return "Chinese";
    }
    if (
      lowerName.includes("tikka") ||
      lowerName.includes("fry") ||
      lowerName.includes("pakora") ||
      lowerName.includes("kebab") ||
      lowerName.includes("lollipop")
    ) {
      return "Starters";
    }
    if (
      lowerName.includes("roll") ||
      lowerName.includes("burger") ||
      lowerName.includes("pizza") ||
      lowerName.includes("sandwich")
    ) {
      return "Snacks & Fast Food";
    }
  }

  if (lowerCategory === "paneer") {
    if (lowerName.includes("chilli") || lowerName.includes("manchurian")) {
      return "Chinese";
    }
    if (
      lowerName.includes("tikka") ||
      lowerName.includes("pakora") ||
      lowerName.includes("fry")
    ) {
      return "Starters";
    }
  }

  if (lowerCategory === "mushroom") {
    if (lowerName.includes("chilli") || lowerName.includes("manchurian")) {
      return "Chinese";
    }
    if (
      lowerName.includes("curry") ||
      lowerName.includes("masala") ||
      lowerName.includes("kadhai") ||
      lowerName.includes("matar")
    ) {
      return "Main Course";
    }
  }

  return fallback;
}

/**
 * Maps any current or legacy category string to one of the 8 official categories
 * along with its FSSAI dietary indicator and ingredient tag for read/display.
 */
export function resolveCategoryDisplay(
  rawCategory?: string,
  itemName?: string,
): ResolvedCategoryInfo {
  const trimmed = (rawCategory ?? "").trim();
  const lower = trimmed.toLowerCase();
  const lowerName = (itemName ?? "").trim().toLowerCase();

  if (trimmed && isOfficialCategory(trimmed)) {
    return {
      category: trimmed,
      rawCategory: trimmed,
      isLegacy: false,
      dietaryType: getDietaryType(trimmed, itemName),
      tag: deriveIngredientTag(trimmed, itemName),
    };
  }

  const mapped = LEGACY_CATEGORY_MAP[lower];
  if (mapped) {
    return {
      category: refineLegacyCategory(lower, lowerName, mapped.category),
      rawCategory: trimmed,
      isLegacy: true,
      dietaryType: getDietaryType(trimmed, itemName),
      tag: mapped.tag ?? deriveIngredientTag(trimmed, itemName),
    };
  }

  const ciMatch = CATEGORIES.find((c) => c.toLowerCase() === lower);
  if (ciMatch) {
    return {
      category: ciMatch,
      rawCategory: trimmed,
      isLegacy: ciMatch !== trimmed,
      dietaryType: getDietaryType(ciMatch, itemName),
      tag: deriveIngredientTag(ciMatch, itemName),
    };
  }

  return {
    category: DEFAULT_FALLBACK_CATEGORY,
    rawCategory: trimmed,
    isLegacy: Boolean(trimmed),
    dietaryType: getDietaryType(trimmed, itemName),
    tag: deriveIngredientTag(trimmed, itemName),
  };
}
