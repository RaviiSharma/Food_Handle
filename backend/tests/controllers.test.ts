import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import QRCode from "qrcode";

vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn(async (url: string) => `data:image/png;base64,${Buffer.from(url).toString("base64")}`) },
}));

vi.mock("../src/models/MenuItem.js", () => ({
  default: {
    find: vi.fn(),
    create: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    findByIdAndDelete: vi.fn(),
    collection: { name: "menuitems" },
  },
}));

vi.mock("../src/models/Order.js", () => ({
  default: {
    create: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    findById: vi.fn(),
    findOneAndUpdate: vi.fn(),
    findOneAndDelete: vi.fn(),
    updateMany: vi.fn(),
    exists: vi.fn(),
    aggregate: vi.fn(),
  },
}));

vi.mock("../src/models/Invoice.js", () => ({
  default: {
    create: vi.fn(),
    findById: vi.fn(),
  },
}));

vi.mock("../src/models/Counter.js", () => ({
  default: {
    findOneAndUpdate: vi.fn(),
  },
}));

import MenuItem from "../src/models/MenuItem.js";
import Order from "../src/models/Order.js";
import Invoice from "../src/models/Invoice.js";
import Counter from "../src/models/Counter.js";
import { createItem, updateItem } from "../src/controllers/menuController.js";
import { createOrder, getTrackedOrder, updateOrderStatus } from "../src/controllers/orderController.js";
import { createInvoice, updateInvoice } from "../src/controllers/invoiceController.js";
import { getTableQRCodes } from "../src/controllers/tableController.js";

function mockRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    set(key: string, value: string) {
      this.headers[key] = value;
      return this;
    },
  };
  return res as unknown as Response & typeof res;
}

const VALID_ID = "507f1f77bcf86cd799439011";
const VALID_ID_2 = "507f1f77bcf86cd799439012";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("menuController", () => {
  it("accepts Pizza & Burger and Snacks categories", async () => {
    vi.mocked(MenuItem.create).mockResolvedValueOnce({ _id: VALID_ID, name: "Margherita", category: "Pizza & Burger", price: 180 } as never);
    const res = mockRes();
    await createItem(
      { body: { name: "Margherita", category: "Pizza & Burger", price: 180, available: true } } as Request,
      res,
    );
    expect(res.statusCode).toBe(201);
  });

  it("rejects singular Snack and javascript: image URLs", async () => {
    const res1 = mockRes();
    await createItem({ body: { name: "Samosa", category: "Snack", price: 40 } } as Request, res1);
    expect(res1.statusCode).toBe(400);

    const res2 = mockRes();
    await createItem(
      { body: { name: "Samosa", category: "Snacks", price: 40, image: "javascript:alert(1)" } } as Request,
      res2,
    );
    expect(res2.statusCode).toBe(400);
  });

  it("rejects empty update payloads", async () => {
    const res = mockRes();
    await updateItem({ params: { id: VALID_ID }, body: {} } as unknown as Request, res);
    expect(res.statusCode).toBe(400);
  });
});

describe("orderController", () => {
  it("rejects duplicate items, invalid table numbers, and unavailable items", async () => {
    const rDup = mockRes();
    await createOrder(
      {
        body: {
          tableNumber: 2,
          items: [
            { menuItem: VALID_ID, quantity: 1 },
            { menuItem: VALID_ID, quantity: 2 },
          ],
        },
      } as Request,
      rDup,
    );
    expect(rDup.statusCode).toBe(400);

    const rTable = mockRes();
    await createOrder(
      { body: { tableNumber: 11, items: [{ menuItem: VALID_ID, quantity: 1 }] } } as Request,
      rTable,
    );
    expect(rTable.statusCode).toBe(400);

    vi.mocked(MenuItem.find).mockResolvedValueOnce([] as never);
    const rUnavailable = mockRes();
    await createOrder(
      { body: { tableNumber: null, items: [{ menuItem: VALID_ID, quantity: 1 }] } } as Request,
      rUnavailable,
    );
    expect(rUnavailable.statusCode).toBe(400);
  });

  it("recomputes totals from DB prices and strips trackingTokenHash", async () => {
    vi.mocked(MenuItem.find).mockResolvedValueOnce([
      { _id: VALID_ID, name: "Dosa", category: "South Indian", price: 100 },
    ] as never);
    vi.mocked(Order.create).mockImplementationOnce((async (doc: unknown) => ({
      toObject: () => ({ _id: VALID_ID_2, ...(doc as Record<string, unknown>) }),
    })) as never);

    const res = mockRes();
    await createOrder(
      {
        body: {
          tableNumber: 5,
          items: [{ menuItem: VALID_ID, quantity: 3, price: 1 }],
        },
      } as Request,
      res,
    );

    expect(res.statusCode).toBe(201);
    const body = res.body as { data: { totalAmount: number; trackingTokenHash?: string }; trackingToken: string };
    expect(body.data.totalAmount).toBe(300);
    expect(body.data.trackingTokenHash).toBeUndefined();
    expect(body.trackingToken).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects malformed tracking tokens without hitting MongoDB", async () => {
    const res = mockRes();
    await getTrackedOrder({ get: () => "not-a-valid-token" } as unknown as Request, res);
    expect(res.statusCode).toBe(404);
    expect(Order.findOne).not.toHaveBeenCalled();
  });

  it("blocks status updates on already-billed orders with 409", async () => {
    vi.mocked(Order.findOneAndUpdate).mockResolvedValueOnce(null as never);
    vi.mocked(Order.exists).mockResolvedValueOnce({ _id: VALID_ID } as never);

    const res = mockRes();
    await updateOrderStatus(
      { params: { id: VALID_ID }, body: { status: "cancelled" } } as unknown as Request,
      res,
    );
    expect(res.statusCode).toBe(409);
  });
});

describe("invoiceController", () => {
  it("prevents billing non-completed orders and modifying paid invoices", async () => {
    vi.mocked(Order.find).mockResolvedValueOnce([
      { _id: VALID_ID, status: "preparing", tableNumber: 2, invoiceId: null, items: [] },
    ] as never);

    const res = mockRes();
    await createInvoice(
      { params: { id: VALID_ID }, body: { gstRate: 5, paymentStatus: "unpaid" } } as unknown as Request,
      res,
    );
    expect(res.statusCode).toBe(409);

    vi.mocked(Invoice.findById).mockResolvedValueOnce({
      _id: VALID_ID,
      paymentStatus: "paid",
      subtotal: 200,
    } as never);

    const res2 = mockRes();
    await updateInvoice(
      { params: { id: VALID_ID }, body: { gstRate: 0, paymentStatus: "unpaid" } } as unknown as Request,
      res2,
    );
    expect(res2.statusCode).toBe(409);
  });

  it("combines duplicate dishes across same-table completed orders atomically", async () => {
    vi.mocked(Order.find).mockResolvedValueOnce([
      { _id: VALID_ID, status: "completed", tableNumber: 4, invoiceId: null, items: [{ name: "Idli", price: 80, quantity: 2 }] },
      { _id: VALID_ID_2, status: "completed", tableNumber: 4, invoiceId: null, items: [{ name: "Idli", price: 80, quantity: 1 }] },
    ] as never);
    vi.mocked(Order.updateMany).mockResolvedValueOnce({ modifiedCount: 2 } as never);
    vi.mocked(Counter.findOneAndUpdate).mockResolvedValueOnce({ value: 7 } as never);
    vi.mocked(Invoice.create).mockImplementationOnce(async (doc: unknown) => doc as never);

    const res = mockRes();
    await createInvoice(
      {
        params: { id: VALID_ID },
        body: { orderIds: [VALID_ID, VALID_ID_2], gstRate: 5, gstin: "27abcde1234f1z5", paymentStatus: "paid", paymentMethod: "upi" },
      } as unknown as Request,
      res,
    );

    expect(res.statusCode).toBe(201);
    const body = res.body as { data: { subtotal: number; gstAmount: number; total: number; items: Array<{ quantity: number }>; invoiceNumber: string } };
    expect(body.data.items).toHaveLength(1);
    expect(body.data.items[0].quantity).toBe(3);
    expect(body.data.subtotal).toBe(240);
    expect(body.data.gstAmount).toBe(12);
    expect(body.data.total).toBe(252);
    expect(body.data.invoiceNumber).toMatch(/^GV-\d{4}-0007$/);
  });
});

describe("tableController", () => {
  it("uses only the first valid origin when CLIENT_URL has multiple comma-separated origins", async () => {
    process.env.CLIENT_URL = "https://gveg.vercel.app/, http://localhost:3000";
    const res = mockRes();
    await getTableQRCodes({ query: { count: "2" } } as unknown as Request, res);

    expect(res.statusCode).toBe(200);
    expect(QRCode.toDataURL).toHaveBeenCalledWith(
      "https://gveg.vercel.app/menu?table=1",
      expect.any(Object),
    );
    expect(QRCode.toDataURL).toHaveBeenCalledWith(
      "https://gveg.vercel.app/menu?table=2",
      expect.any(Object),
    );
  });

  it("rejects out-of-range and non-integer counts", async () => {
    const r1 = mockRes();
    await getTableQRCodes({ query: { count: "501" } } as unknown as Request, r1);
    expect(r1.statusCode).toBe(400);

    const r2 = mockRes();
    await getTableQRCodes({ query: { count: "3.5" } } as unknown as Request, r2);
    expect(r2.statusCode).toBe(400);
  });
});
