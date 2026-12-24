export const ALLOWED_CATEGORIES = [
  "Egg",
  "Chicken",
  "Paneer",
  "Mushroom",
  "Chinese",
  "South Indian",
  "Pizza & Burger",
  "Snacks",
  "Fast Food",
  "Ice Cream",
  "Drinks",
] as const;

export type MenuCategory = (typeof ALLOWED_CATEGORIES)[number];

export const ORDER_STATUSES = [
  "new",
  "accepted",
  "preparing",
  "ready",
  "completed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["unpaid", "paid"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["", "cash", "upi"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const LIMITS = {
  MIN_USERNAME_LENGTH: 3,
  MAX_USERNAME_LENGTH: 50,
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_LENGTH: 128,
  MIN_JWT_SECRET_LENGTH: 32,
  MAX_NAME_LENGTH: 100,
  MAX_CATEGORY_LENGTH: 50,
  MAX_DESCRIPTION_LENGTH: 500,
  MAX_IMAGE_LENGTH: 2000,
  MAX_IMAGE_DATA_LENGTH: 900_000,
  MAX_PRICE: 100_000,
  MAX_QUANTITY: 50,
  MAX_CART_ITEMS: 50,
  MIN_TABLE_NUMBER: 1,
  MAX_TABLE_NUMBER: 10,
  MAX_QR_TABLES: 500,
  MAX_INVOICE_ORDERS: 50,
  MAX_GST_RATE: 28,
  MAX_GSTIN_LENGTH: 15,
  MAX_SEARCH_LENGTH: 100,
  HISTORY_DEFAULT_LIMIT: 20,
  HISTORY_MAX_LIMIT: 20,
  MAX_PAGE: 1_000_000,
  IST_OFFSET_MS: 330 * 60 * 1000,
  DAY_MS: 24 * 60 * 60 * 1000,
} as const;

export const USERNAME_PATTERN = /^[a-z0-9._-]+$/;
export const TRACKING_TOKEN_PATTERN = /^[a-f0-9]{64}$/i;
export const DATE_PARAM_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;
export const GSTIN_PATTERN = /^[A-Z0-9]{0,15}$/;
