export type OrderStatus =
  | "new"
  | "accepted"
  | "preparing"
  | "ready"
  | "completed"
  | "cancelled";

export type PaymentStatus = "unpaid" | "paid";
export type PaymentMethod = "" | "cash" | "upi";

export interface MenuItem {
  _id: string;
  name: string;
  category: string;
  price: number;
  description?: string;
  image?: string;
  available?: boolean;
}

export interface CartItem extends MenuItem {
  quantity: number;
}

export interface OrderItem {
  menuItem?: string;
  name: string;
  category?: string;
  price: number;
  quantity: number;
}

export interface Order {
  _id: string;
  tableNumber: number | null;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  invoiceId: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface TrackedOrder {
  status: OrderStatus;
  tableNumber: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface InvoiceItem {
  name: string;
  price: number;
  quantity: number;
}

export interface Invoice {
  _id: string;
  invoiceNumber: string;
  tableNumber: number | null;
  orderIds: string[];
  items: InvoiceItem[];
  subtotal: number;
  gstRate: number;
  gstin: string;
  gstAmount: number;
  total: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminUser {
  id: string;
  username: string;
  role: "admin";
}

export interface TableQRCode {
  tableNumber: number;
  url: string;
  dataUrl?: string;
}

export interface OrderHistoryRow {
  orderName: string;
  date: string;
  category: string;
  price: number;
  qty: number;
  amount: number;
}

export interface OrderHistoryKpis {
  totalRevenue: number;
  totalOrders: number;
}

export interface OrderHistoryResponse {
  rows: OrderHistoryRow[];
  kpis: OrderHistoryKpis;
  totalCount: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  count?: number;
  data?: T;
  token?: string;
  admin?: AdminUser;
  setupRequired?: boolean;
  trackingToken?: string;
}
