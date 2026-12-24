import type { OrderStatus } from "@/types";
import type { IconName } from "./iconNames";

export const RESTAURANT = {
  name: "G.VEG",
  address: "Dhanbad",
  phone: "9102901737",
  tagline: "Fresh • Tasty • Affordable",
} as const;

export const CATEGORIES = [
  "Starters",
  "Main Course",
  "Breads",
  "Snacks & Fast Food",
  "South Indian",
  "Chinese",
  "Drinks",
  "Desserts",
] as const;

export type MenuCategory = (typeof CATEGORIES)[number];

export const ORDER_STATUSES: readonly OrderStatus[] = [
  "new",
  "accepted",
  "preparing",
  "ready",
  "completed",
  "cancelled",
] as const;

export interface StatusMeta {
  value: OrderStatus;
  label: string;
  icon: IconName;
  hint: string;
  customerMessage: string;
}

export const STATUS_META: readonly StatusMeta[] = [
  {
    value: "new",
    label: "New",
    icon: "bell",
    hint: "Order received",
    customerMessage: "Your order has been received.",
  },
  {
    value: "accepted",
    label: "Accepted",
    icon: "check",
    hint: "Kitchen has confirmed it",
    customerMessage: "The restaurant has accepted your order.",
  },
  {
    value: "preparing",
    label: "Preparing",
    icon: "chefHat",
    hint: "Being cooked now",
    customerMessage: "Your food is being prepared.",
  },
  {
    value: "ready",
    label: "Ready",
    icon: "package",
    hint: "Ready to serve",
    customerMessage: "Your order is ready.",
  },
  {
    value: "completed",
    label: "Completed",
    icon: "checkCircle",
    hint: "Served to the customer",
    customerMessage: "Your order is complete.",
  },
  {
    value: "cancelled",
    label: "Cancelled",
    icon: "x",
    hint: "Order will not be made",
    customerMessage: "Your order was cancelled.",
  },
] as const;

export const TRACKING_STEPS = STATUS_META.filter((step) => step.value !== "cancelled");

export const STORAGE_KEYS = {
  ADMIN_TOKEN: "adminToken",
  ADMIN_USER: "adminUser",
  CART: "foodCenterCart",
  TABLE: "foodCenterTable",
  MENU_CACHE: "gvegMenuCache",
  TRACKING_TOKEN: "foodCenterOrderTrackingToken",
  GST_RATE: "foodCenterGstRate",
  GSTIN: "foodCenterGstin",
} as const;

export const LIMITS = {
  MIN_TABLE_NUMBER: 1,
  MAX_TABLE_NUMBER: 10,
  MAX_QR_TABLES: 500,
  MIN_USERNAME_LENGTH: 3,
  MAX_USERNAME_LENGTH: 50,
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_LENGTH: 128,
  MAX_NAME_LENGTH: 100,
  MAX_DESCRIPTION_LENGTH: 500,
  MAX_IMAGE_LENGTH: 2000,
  MAX_IMAGE_DATA_LENGTH: 900_000,
  MAX_IMAGE_FILE_BYTES: 5 * 1024 * 1024,
  MAX_PRICE: 100_000,
  MAX_GST_RATE: 28,
  MAX_GSTIN_LENGTH: 15,
  HISTORY_PAGE_SIZE: 20,
  MENU_PAGE_SIZE: 20,
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const USERNAME_PATTERN = /^[a-z0-9._-]+$/;
export const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;
export const HISTORY_SORT_OPTIONS = [
  ["newest", "Newest"],
  ["oldest", "Oldest"],
  ["name_asc", "Name A–Z"],
  ["name_desc", "Name Z–A"],
  ["price_asc", "Price Low–High"],
  ["price_desc", "Price High–Low"],
] as const;
