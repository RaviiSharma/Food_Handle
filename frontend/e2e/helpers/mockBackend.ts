import type { Page, Route } from "@playwright/test";

export interface MockMenuItem {
  _id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  available: boolean;
}

export interface MockOrderItem {
  menuItem: string;
  name: string;
  category: string;
  price: number;
  quantity: number;
}

export interface MockOrder {
  _id: string;
  tableNumber: number | null;
  items: MockOrderItem[];
  totalAmount: number;
  status: "new" | "accepted" | "preparing" | "ready" | "completed" | "cancelled";
  invoiceId: string | null;
  createdAt: string;
  updatedAt: string;
  trackingToken?: string;
}

export interface MockInvoice {
  _id: string;
  invoiceNumber: string;
  tableNumber: number | null;
  orderIds: string[];
  items: Array<{ name: string; price: number; quantity: number }>;
  subtotal: number;
  gstRate: number;
  gstin: string;
  gstAmount: number;
  total: number;
  paymentStatus: "unpaid" | "paid";
  paymentMethod: "" | "cash" | "upi";
  createdAt: string;
}

export interface MockBackendState {
  setupRequired: boolean;
  adminUsername: string;
  adminPassword: string;
  validToken: string;
  menu: MockMenuItem[];
  orders: MockOrder[];
  invoices: MockInvoice[];
  nextId: number;
}

// Minimal valid 1x1 PNG data URL for QR code & image tests
const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function createDefaultState(): MockBackendState {
  return {
    setupRequired: false,
    adminUsername: "admin",
    adminPassword: "password123",
    validToken: "e2e-valid-admin-jwt",
    nextId: 100,
    menu: [
      {
        _id: "menu-1",
        name: "Masala Dosa",
        category: "South Indian",
        price: 100,
        description: "Crispy dosa filled with spiced potato masala.",
        image: TINY_PNG_DATA_URL,
        available: true,
      },
      {
        _id: "menu-2",
        name: "Paneer Tikka",
        category: "Paneer",
        price: 180,
        description: "Smoky grilled paneer cubes with spices.",
        image: "",
        available: true,
      },
      {
        _id: "menu-3",
        name: "Pani Puri",
        category: "Snacks",
        price: 70,
        description: "Crispy puris with tangy spiced water.",
        image: "",
        available: true,
      },
      {
        _id: "menu-4",
        name: "Hidden Special",
        category: "Fast Food",
        price: 150,
        description: "Chef secret item currently hidden from menu.",
        image: "",
        available: false,
      },
    ],
    orders: [
      {
        _id: "ord-1",
        tableNumber: 2,
        items: [
          {
            menuItem: "menu-1",
            name: "Masala Dosa",
            category: "South Indian",
            price: 100,
            quantity: 2,
          },
        ],
        totalAmount: 200,
        status: "completed",
        invoiceId: null,
        createdAt: "2026-12-23T10:00:00.000Z",
        updatedAt: "2026-12-23T10:20:00.000Z",
      },
      {
        _id: "ord-2",
        tableNumber: 2,
        items: [
          {
            menuItem: "menu-3",
            name: "Pani Puri",
            category: "Snacks",
            price: 70,
            quantity: 1,
          },
        ],
        totalAmount: 70,
        status: "completed",
        invoiceId: null,
        createdAt: "2026-12-23T10:30:00.000Z",
        updatedAt: "2026-12-23T10:40:00.000Z",
      },
      {
        _id: "ord-3",
        tableNumber: null,
        items: [
          {
            menuItem: "menu-2",
            name: "Paneer Tikka",
            category: "Paneer",
            price: 180,
            quantity: 1,
          },
        ],
        totalAmount: 180,
        status: "new",
        invoiceId: null,
        createdAt: "2026-12-23T11:00:00.000Z",
        updatedAt: "2026-12-23T11:00:00.000Z",
      },
    ],
    invoices: [],
  };
}

function json(route: Route, status: number, payload: unknown) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(payload),
  });
}

function isAuthed(route: Route, state: MockBackendState): boolean {
  const auth = route.request().headers()["authorization"] ?? "";
  return auth === `Bearer ${state.validToken}`;
}

export async function installMockBackend(
  page: Page,
  overrides: Partial<MockBackendState> = {},
): Promise<MockBackendState> {
  const state: MockBackendState = {
    ...createDefaultState(),
    ...overrides,
  };

  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const method = req.method();
    const url = new URL(req.url());
    const pathname = url.pathname.replace(/^.*\/api/, "");

    const body = (() => {
      try {
        const raw = req.postData();
        return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      } catch {
        return {};
      }
    })();

    // ---------------- AUTH ----------------
    if (pathname === "/auth/setup-status" && method === "GET") {
      return json(route, 200, { success: true, setupRequired: state.setupRequired });
    }

    if (pathname === "/auth/setup" && method === "POST") {
      if (!state.setupRequired) {
        return json(route, 403, {
          success: false,
          message: "Admin setup has already been completed. Please login.",
        });
      }
      state.setupRequired = false;
      state.adminUsername = String(body.username || "").trim().toLowerCase();
      state.adminPassword = String(body.password || "");
      return json(route, 201, {
        success: true,
        token: state.validToken,
        admin: { id: "admin-1", username: state.adminUsername, role: "admin" },
      });
    }

    if (pathname === "/auth/login" && method === "POST") {
      const username = String(body.username || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (username !== state.adminUsername || password !== state.adminPassword) {
        return json(route, 401, {
          success: false,
          message: "Invalid username or password.",
        });
      }
      return json(route, 200, {
        success: true,
        token: state.validToken,
        admin: { id: "admin-1", username: state.adminUsername, role: "admin" },
      });
    }

    // ---------------- MENU ----------------
    if (pathname === "/menu" && method === "GET") {
      const available = state.menu.filter((item) => item.available);
      return json(route, 200, { success: true, count: available.length, data: available });
    }

    if (pathname === "/menu/admin/all" && method === "GET") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      return json(route, 200, { success: true, count: state.menu.length, data: state.menu });
    }

    if (pathname === "/menu" && method === "POST") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const created: MockMenuItem = {
        _id: `menu-${++state.nextId}`,
        name: String(body.name || "").trim(),
        category: String(body.category || "").trim(),
        price: Number(body.price || 0),
        description: String(body.description || "").trim(),
        image: String(body.image || "").trim(),
        available: body.available !== false,
      };
      state.menu.unshift(created);
      return json(route, 201, { success: true, data: created });
    }

    const menuItemMatch = pathname.match(/^\/menu\/([^/]+)$/);
    if (menuItemMatch && method === "PUT") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const target = state.menu.find((item) => item._id === menuItemMatch[1]);
      if (!target) {
        return json(route, 404, { success: false, message: "Food item not found." });
      }
      Object.assign(target, {
        name: body.name ?? target.name,
        category: body.category ?? target.category,
        price: body.price !== undefined ? Number(body.price) : target.price,
        description: body.description ?? target.description,
        image: body.image ?? target.image,
        available: body.available !== undefined ? Boolean(body.available) : target.available,
      });
      return json(route, 200, { success: true, data: target });
    }

    if (menuItemMatch && method === "DELETE") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const index = state.menu.findIndex((item) => item._id === menuItemMatch[1]);
      if (index === -1) {
        return json(route, 404, { success: false, message: "Food item not found." });
      }
      state.menu.splice(index, 1);
      return json(route, 200, { success: true, message: "Food item deleted successfully." });
    }

    // ---------------- ORDERS ----------------
    if (pathname === "/orders" && method === "POST") {
      const inputs = Array.isArray(body.items) ? body.items : [];
      if (inputs.length === 0) {
        return json(route, 400, { success: false, message: "Your cart is empty." });
      }
      const normalized: MockOrderItem[] = [];
      for (const raw of inputs) {
        const entry = raw as { menuItem: string; quantity: number };
        const dbItem = state.menu.find((m) => m._id === entry.menuItem && m.available);
        if (!dbItem) {
          return json(route, 400, {
            success: false,
            message: "One or more selected food items are no longer available.",
          });
        }
        normalized.push({
          menuItem: dbItem._id,
          name: dbItem.name,
          category: dbItem.category,
          price: dbItem.price,
          quantity: Number(entry.quantity),
        });
      }
      const totalAmount = roundMoney(
        normalized.reduce((sum, item) => sum + item.price * item.quantity, 0),
      );
      const token = `${(++state.nextId).toString(16)}`.padStart(64, "a");
      const now = new Date().toISOString();
      const order: MockOrder = {
        _id: `ord-${state.nextId}`,
        tableNumber:
          body.tableNumber === null || body.tableNumber === undefined || body.tableNumber === ""
            ? null
            : Number(body.tableNumber),
        items: normalized,
        totalAmount,
        status: "new",
        invoiceId: null,
        createdAt: now,
        updatedAt: now,
        trackingToken: token,
      };
      state.orders.unshift(order);
      const { trackingToken: _drop, ...safeOrder } = order;
      return json(route, 201, {
        success: true,
        data: safeOrder,
        trackingToken: token,
      });
    }

    if (pathname === "/orders/track" && method === "GET") {
      const token = req.headers()["x-order-tracking-token"];
      const found = state.orders.find((o) => o.trackingToken && o.trackingToken === token);
      if (!found) {
        return json(route, 404, { success: false, message: "Order not found." });
      }
      return json(route, 200, {
        success: true,
        data: {
          status: found.status,
          tableNumber: found.tableNumber,
          createdAt: found.createdAt,
          updatedAt: found.updatedAt,
        },
      });
    }

    if (pathname === "/orders/history" && method === "GET") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const search = (url.searchParams.get("search") || "").trim().toLowerCase();
      const category = (url.searchParams.get("category") || "").trim();
      const minPrice = url.searchParams.get("minPrice");
      const maxPrice = url.searchParams.get("maxPrice");
      const sort = url.searchParams.get("sort") || "newest";
      const page = Math.max(1, Number(url.searchParams.get("page") || 1));
      const limit = Math.max(1, Number(url.searchParams.get("limit") || 20));
      const exportAll = url.searchParams.get("export") === "true";

      const completed = state.orders.filter((o) => o.status === "completed");
      let rows = completed.flatMap((order) =>
        order.items.map((item) => ({
          orderId: order._id,
          orderName: item.name,
          date: order.createdAt,
          category: item.category || "Uncategorized",
          price: item.price,
          qty: item.quantity,
          amount: roundMoney(item.price * item.quantity),
        })),
      );

      if (search) {
        rows = rows.filter((r) => r.orderName.toLowerCase().includes(search));
      }
      if (category) {
        rows = rows.filter((r) => r.category === category);
      }
      if (minPrice) {
        rows = rows.filter((r) => r.price >= Number(minPrice));
      }
      if (maxPrice) {
        rows = rows.filter((r) => r.price <= Number(maxPrice));
      }

      if (sort === "oldest") rows.sort((a, b) => a.date.localeCompare(b.date));
      else if (sort === "name_asc") rows.sort((a, b) => a.orderName.localeCompare(b.orderName));
      else if (sort === "name_desc") rows.sort((a, b) => b.orderName.localeCompare(a.orderName));
      else if (sort === "price_asc") rows.sort((a, b) => a.price - b.price);
      else if (sort === "price_desc") rows.sort((a, b) => b.price - a.price);
      else rows.sort((a, b) => b.date.localeCompare(a.date));

      const uniqueOrders = new Set(rows.map((r) => r.orderId)).size;
      const totalRevenue = roundMoney(rows.reduce((sum, r) => sum + r.amount, 0));
      const totalCount = rows.length;
      const paged = exportAll ? rows : rows.slice((page - 1) * limit, page * limit);

      return json(route, 200, {
        success: true,
        data: {
          rows: paged.map(({ orderId: _id, ...rest }) => rest),
          kpis: { totalRevenue, totalOrders: uniqueOrders },
          totalCount,
          page,
          limit,
          totalPages: Math.ceil(totalCount / limit),
        },
      });
    }

    if (pathname === "/orders" && method === "GET") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      return json(route, 200, {
        success: true,
        count: state.orders.length,
        data: state.orders.map(({ trackingToken: _drop, ...safe }) => safe),
      });
    }

    const orderStatusMatch = pathname.match(/^\/orders\/([^/]+)\/status$/);
    if (orderStatusMatch && method === "PATCH") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const order = state.orders.find((o) => o._id === orderStatusMatch[1]);
      if (!order) return json(route, 404, { success: false, message: "Order not found." });
      if (order.invoiceId) {
        return json(route, 409, {
          success: false,
          message: "This order is already billed and cannot be changed.",
        });
      }
      order.status = body.status as MockOrder["status"];
      order.updatedAt = new Date().toISOString();
      const { trackingToken: _drop, ...safe } = order;
      return json(route, 200, { success: true, data: safe });
    }

    const orderInvoiceMatch = pathname.match(/^\/orders\/([^/]+)\/invoice$/);
    if (orderInvoiceMatch && method === "POST") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const extra = Array.isArray(body.orderIds) ? body.orderIds.map(String) : [];
      const ids = [...new Set([orderInvoiceMatch[1], ...extra])];
      const orders = state.orders.filter((o) => ids.includes(o._id));
      const main = orders.find((o) => o._id === orderInvoiceMatch[1]);
      if (!main || orders.length !== ids.length) {
        return json(route, 404, { success: false, message: "Order not found." });
      }
      if (orders.some((o) => o.status !== "completed")) {
        return json(route, 409, { success: false, message: "Only completed orders can be billed." });
      }

      const lines = new Map<string, { name: string; price: number; quantity: number }>();
      for (const order of orders) {
        for (const item of order.items) {
          const key = `${item.name}|${item.price}`;
          const line = lines.get(key) ?? { name: item.name, price: item.price, quantity: 0 };
          line.quantity += item.quantity;
          lines.set(key, line);
        }
      }
      const items = [...lines.values()];
      const subtotal = roundMoney(items.reduce((sum, i) => sum + i.price * i.quantity, 0));
      const gstRate = Number(body.gstRate || 0);
      const gstAmount = roundMoney((subtotal * gstRate) / 100);
      const paymentStatus = body.paymentStatus === "paid" ? "paid" : "unpaid";
      const invoice: MockInvoice = {
        _id: `inv-${++state.nextId}`,
        invoiceNumber: `GV-2026-${String(state.invoices.length + 1).padStart(4, "0")}`,
        tableNumber: main.tableNumber,
        orderIds: ids,
        items,
        subtotal,
        gstRate,
        gstin: gstRate > 0 ? String(body.gstin || "").trim().toUpperCase() : "",
        gstAmount,
        total: roundMoney(subtotal + gstAmount),
        paymentStatus,
        paymentMethod: paymentStatus === "paid" ? (body.paymentMethod as "cash" | "upi") : "",
        createdAt: new Date().toISOString(),
      };
      state.invoices.push(invoice);
      for (const order of orders) order.invoiceId = invoice._id;
      return json(route, 201, { success: true, data: invoice });
    }

    const orderDeleteMatch = pathname.match(/^\/orders\/([^/]+)$/);
    if (orderDeleteMatch && method === "DELETE") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const index = state.orders.findIndex((o) => o._id === orderDeleteMatch[1]);
      if (index === -1) return json(route, 404, { success: false, message: "Order not found." });
      if (state.orders[index].invoiceId) {
        return json(route, 409, {
          success: false,
          message: "This order is already billed and cannot be deleted.",
        });
      }
      state.orders.splice(index, 1);
      return json(route, 200, { success: true, message: "Order deleted successfully." });
    }

    // ---------------- INVOICES ----------------
    const invoiceMatch = pathname.match(/^\/invoices\/([^/]+)$/);
    if (invoiceMatch && method === "GET") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const inv = state.invoices.find((i) => i._id === invoiceMatch[1]);
      if (!inv) return json(route, 404, { success: false, message: "Bill not found." });
      return json(route, 200, { success: true, data: inv });
    }

    if (invoiceMatch && method === "PATCH") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const inv = state.invoices.find((i) => i._id === invoiceMatch[1]);
      if (!inv) return json(route, 404, { success: false, message: "Bill not found." });
      if (inv.paymentStatus === "paid") {
        return json(route, 409, { success: false, message: "A paid bill cannot be changed." });
      }
      inv.gstRate = Number(body.gstRate || 0);
      inv.gstin = inv.gstRate > 0 ? String(body.gstin || "").trim().toUpperCase() : "";
      inv.gstAmount = roundMoney((inv.subtotal * inv.gstRate) / 100);
      inv.total = roundMoney(inv.subtotal + inv.gstAmount);
      inv.paymentStatus = body.paymentStatus === "paid" ? "paid" : "unpaid";
      inv.paymentMethod =
        inv.paymentStatus === "paid" ? (body.paymentMethod as "cash" | "upi") : "";
      return json(route, 200, { success: true, data: inv });
    }

    // ---------------- TABLES QR ----------------
    if (pathname === "/tables/qr" && method === "GET") {
      if (!isAuthed(route, state)) {
        return json(route, 401, { success: false, message: "Admin login required." });
      }
      const count = Number(url.searchParams.get("count") || 0);
      if (!Number.isInteger(count) || count < 1 || count > 500) {
        return json(route, 400, { success: false, message: "Invalid table count." });
      }
      const tables = Array.from({ length: count }, (_, i) => ({
        tableNumber: i + 1,
        url: `http://127.0.0.1:3000/menu?table=${i + 1}`,
        dataUrl: TINY_PNG_DATA_URL,
      }));
      return json(route, 200, { success: true, count: tables.length, data: tables });
    }

    return json(route, 404, { success: false, message: "API endpoint not found." });
  });

  return state;
}

export async function seedAdminSession(
  page: Page,
  state: MockBackendState,
): Promise<void> {
  await page.addInitScript(
    ({ token, username }) => {
      window.localStorage.setItem("adminToken", token);
      window.localStorage.setItem(
        "adminUser",
        JSON.stringify({ id: "admin-1", username, role: "admin" }),
      );
    },
    { token: state.validToken, username: state.adminUsername },
  );
}
