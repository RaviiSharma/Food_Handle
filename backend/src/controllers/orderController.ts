import { createHash, randomBytes } from "node:crypto";
import mongoose, { type PipelineStage } from "mongoose";
import type { Request, Response } from "express";
import Order from "../models/Order.js";
import MenuItem from "../models/MenuItem.js";
import {
  LIMITS,
  ORDER_STATUSES,
  TRACKING_TOKEN_PATTERN,
  type OrderStatus,
} from "../config/constants.js";
import { sendError, validationError } from "../utils/errors.js";
import {
  escapeRegex,
  isValidObjectId,
  parseIstDate,
  parsePositiveInteger,
  parsePriceParam,
  roundMoney,
} from "../utils/validation.js";

const VALID_SORTS: Record<string, Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name_asc: { orderName: 1, createdAt: -1, _id: -1 },
  name_desc: { orderName: -1, createdAt: -1, _id: -1 },
  price_asc: { "items.price": 1, createdAt: -1, _id: -1 },
  price_desc: { "items.price": -1, createdAt: -1, _id: -1 },
};

function hashTrackingToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// POST /api/orders
export async function createOrder(req: Request, res: Response): Promise<Response> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const { tableNumber, items } = body;

    const hasTable =
      tableNumber !== undefined && tableNumber !== null && tableNumber !== "";

    if (hasTable) {
      if (typeof tableNumber !== "number") {
        return validationError(res, "Table number must be a number.", "tableNumber");
      }
      if (!Number.isInteger(tableNumber)) {
        return validationError(
          res,
          "Table number must be a whole number.",
          "tableNumber",
        );
      }
      if (
        tableNumber < LIMITS.MIN_TABLE_NUMBER ||
        tableNumber > LIMITS.MAX_TABLE_NUMBER
      ) {
        return validationError(
          res,
          `Table number must be between ${LIMITS.MIN_TABLE_NUMBER} and ${LIMITS.MAX_TABLE_NUMBER}.`,
          "tableNumber",
        );
      }
    }

    if (!Array.isArray(items)) {
      return validationError(res, "Order items must be an array.", "items");
    }
    if (items.length === 0) {
      return validationError(res, "Your cart is empty.", "items");
    }
    if (items.length > LIMITS.MAX_CART_ITEMS) {
      return validationError(
        res,
        `You can order a maximum of ${LIMITS.MAX_CART_ITEMS} different items.`,
        "items",
      );
    }

    const menuItemIds = new Set<string>();
    const validatedInputs: Array<{ menuItem: string; quantity: number }> = [];

    for (const rawItem of items) {
      if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
        return validationError(res, "Invalid item found in your cart.", "items");
      }

      const item = rawItem as Record<string, unknown>;
      if (!item.menuItem) {
        return validationError(res, "Menu item ID is required.", "menuItem");
      }
      if (!isValidObjectId(item.menuItem)) {
        return validationError(res, "Invalid menu item ID.", "menuItem");
      }

      const id = String(item.menuItem);
      if (menuItemIds.has(id)) {
        return validationError(res, "Duplicate item found in your cart.", "items");
      }
      menuItemIds.add(id);

      if (typeof item.quantity !== "number") {
        return validationError(res, "Quantity must be a number.", "quantity");
      }
      if (!Number.isInteger(item.quantity)) {
        return validationError(res, "Quantity must be a whole number.", "quantity");
      }
      if (item.quantity < 1 || item.quantity > LIMITS.MAX_QUANTITY) {
        return validationError(
          res,
          `Quantity must be between 1 and ${LIMITS.MAX_QUANTITY}.`,
          "quantity",
        );
      }

      validatedInputs.push({ menuItem: id, quantity: item.quantity });
    }

    const dbItems = await MenuItem.find({
      _id: { $in: [...menuItemIds] },
      available: true,
    });

    const menuMap = new Map(dbItems.map((item) => [String(item._id), item]));
    const normalizedItems = [];

    for (const input of validatedInputs) {
      const dbItem = menuMap.get(input.menuItem);
      if (!dbItem) {
        return validationError(
          res,
          "One or more selected food items are no longer available.",
        );
      }
      normalizedItems.push({
        menuItem: dbItem._id,
        name: dbItem.name,
        category: dbItem.category,
        price: dbItem.price,
        quantity: input.quantity,
      });
    }

    const totalAmount = roundMoney(
      normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    );

    if (!Number.isFinite(totalAmount) || totalAmount < 0) {
      return validationError(res, "Unable to calculate order total.");
    }

    const trackingToken = randomBytes(32).toString("hex");
    const order = await Order.create({
      tableNumber: hasTable ? (tableNumber as number) : null,
      items: normalizedItems,
      totalAmount,
      trackingTokenHash: hashTrackingToken(trackingToken),
    });

    const orderData = order.toObject() as unknown as Record<string, unknown>;
    delete orderData.trackingTokenHash;

    return res.status(201).json({
      success: true,
      message: hasTable
        ? `Order placed successfully for Table ${tableNumber}.`
        : "Order placed successfully.",
      data: orderData,
      trackingToken,
    });
  } catch (error) {
    console.error("CREATE ORDER ERROR:", error);
    if (error instanceof mongoose.Error.ValidationError) {
      return sendError(
        res,
        400,
        "Invalid order data. Please check your order details.",
      );
    }
    return sendError(
      res,
      500,
      "Unable to place your order right now. Please try again later.",
    );
  }
}

// GET /api/orders/track
export async function getTrackedOrder(req: Request, res: Response): Promise<Response> {
  try {
    const trackingToken = req.get("X-Order-Tracking-Token");

    if (
      typeof trackingToken !== "string" ||
      !TRACKING_TOKEN_PATTERN.test(trackingToken)
    ) {
      return sendError(res, 404, "Order not found.");
    }

    const order = await Order.findOne({
      trackingTokenHash: hashTrackingToken(trackingToken),
    })
      .select("status tableNumber createdAt updatedAt")
      .lean();

    if (!order) {
      return sendError(res, 404, "Order not found.");
    }

    res.set("Cache-Control", "no-store");

    return res.status(200).json({
      success: true,
      data: {
        status: order.status,
        tableNumber: order.tableNumber,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
    });
  } catch (error) {
    console.error("GET CUSTOMER ORDER STATUS ERROR:", error);
    return sendError(
      res,
      500,
      "Unable to load order status right now. Please try again.",
    );
  }
}

// GET /api/orders/history
export async function getOrderHistory(req: Request, res: Response): Promise<Response> {
  try {
    const {
      search,
      category,
      minPrice: rawMinPrice,
      maxPrice: rawMaxPrice,
      fromDate,
      toDate,
      sort = "newest",
      page: rawPage,
      limit: rawLimit,
      export: rawExport,
    } = req.query;

    if (
      (search !== undefined && typeof search !== "string") ||
      (category !== undefined && typeof category !== "string") ||
      (fromDate !== undefined && typeof fromDate !== "string") ||
      (toDate !== undefined && typeof toDate !== "string") ||
      (sort !== undefined && typeof sort !== "string") ||
      (rawExport !== undefined && typeof rawExport !== "string")
    ) {
      return validationError(res, "Invalid order history filters.");
    }

    const cleanSearch = (search || "").trim();
    if (cleanSearch.length > LIMITS.MAX_SEARCH_LENGTH) {
      return validationError(
        res,
        `Search cannot exceed ${LIMITS.MAX_SEARCH_LENGTH} characters.`,
      );
    }

    const cleanCategory = (category || "").trim();
    if (cleanCategory.length > LIMITS.MAX_CATEGORY_LENGTH) {
      return validationError(
        res,
        `Category cannot exceed ${LIMITS.MAX_CATEGORY_LENGTH} characters.`,
      );
    }

    const minPriceResult = parsePriceParam(rawMinPrice, "Minimum price");
    const maxPriceResult = parsePriceParam(rawMaxPrice, "Maximum price");
    const pageResult = parsePositiveInteger(rawPage, "Page", 1, LIMITS.MAX_PAGE);
    const limitResult = parsePositiveInteger(
      rawLimit,
      "Limit",
      LIMITS.HISTORY_DEFAULT_LIMIT,
      LIMITS.HISTORY_MAX_LIMIT,
    );

    for (const result of [minPriceResult, maxPriceResult, pageResult, limitResult]) {
      if ("error" in result) {
        return validationError(res, result.error);
      }
    }

    const minPrice = (minPriceResult as { value: number | undefined }).value;
    const maxPrice = (maxPriceResult as { value: number | undefined }).value;
    const page = (pageResult as { value: number }).value;
    const limit = (limitResult as { value: number }).value;

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      return validationError(
        res,
        "Minimum price cannot be greater than maximum price.",
      );
    }

    if (!Object.prototype.hasOwnProperty.call(VALID_SORTS, sort)) {
      return validationError(res, "Invalid order history sort option.");
    }

    let exportAll = false;
    if (rawExport !== undefined) {
      if (!["true", "false", "1", "0"].includes(rawExport)) {
        return validationError(res, "Export must be true or false.");
      }
      exportAll = rawExport === "true" || rawExport === "1";
    }

    const from = fromDate ? parseIstDate(fromDate) : null;
    const to = toDate ? parseIstDate(toDate, true) : null;

    if (fromDate && !from) {
      return validationError(
        res,
        "From date must be a valid date in YYYY-MM-DD format.",
      );
    }
    if (toDate && !to) {
      return validationError(
        res,
        "To date must be a valid date in YYYY-MM-DD format.",
      );
    }
    if (from && to && from > to) {
      return validationError(res, "From date cannot be after to date.");
    }

    const itemFilters: Record<string, unknown> = {};

    if (cleanSearch) {
      const searchRegex = escapeRegex(cleanSearch);
      itemFilters.$or = [
        { orderName: { $regex: searchRegex, $options: "i" } },
        { itemName: { $regex: searchRegex, $options: "i" } },
      ];
    }

    if (cleanCategory) {
      itemFilters.resolvedCategory = cleanCategory;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (minPrice !== undefined) priceFilter.$gte = minPrice;
      if (maxPrice !== undefined) priceFilter.$lte = maxPrice;
      itemFilters["items.price"] = priceFilter;
    }

    if (from || to) {
      const dateFilter: Record<string, Date> = {};
      if (from) dateFilter.$gte = from;
      if (to) dateFilter.$lte = to;
      itemFilters.createdAt = dateFilter;
    }

    const rowsPipeline: PipelineStage.FacetPipelineStage[] = [
      { $sort: VALID_SORTS[sort] },
      ...(exportAll
        ? []
        : [{ $skip: (page - 1) * limit }, { $limit: limit }]),
      {
        $project: {
          _id: 0,
          orderName: 1,
          date: "$createdAt",
          category: "$resolvedCategory",
          price: "$items.price",
          qty: "$items.quantity",
          amount: "$lineAmount",
        },
      },
    ];

    const pipeline: PipelineStage[] = [
      { $match: { status: "completed" } },
      { $unwind: "$items" },
      {
        $lookup: {
          from: MenuItem.collection.name,
          localField: "items.menuItem",
          foreignField: "_id",
          as: "menuItemData",
        },
      },
      {
        $addFields: {
          itemName: {
            $ifNull: ["$items.name", { $arrayElemAt: ["$menuItemData.name", 0] }],
          },
          orderName: {
            $ifNull: [
              "$orderName",
              {
                $ifNull: [
                  "$items.name",
                  { $arrayElemAt: ["$menuItemData.name", 0] },
                ],
              },
            ],
          },
          resolvedCategory: {
            $ifNull: [
              "$items.category",
              {
                $ifNull: [
                  { $arrayElemAt: ["$menuItemData.category", 0] },
                  "Uncategorized",
                ],
              },
            ],
          },
          lineAmount: {
            $multiply: ["$items.price", "$items.quantity"],
          },
        },
      },
      ...(Object.keys(itemFilters).length ? [{ $match: itemFilters }] : []),
      {
        $facet: {
          rows: rowsPipeline,
          kpis: [
            {
              $group: {
                _id: "$_id",
                orderRevenue: { $sum: "$lineAmount" },
              },
            },
            {
              $group: {
                _id: null,
                totalRevenue: { $sum: "$orderRevenue" },
                totalOrders: { $sum: 1 },
              },
            },
            {
              $project: {
                _id: 0,
                totalRevenue: 1,
                totalOrders: 1,
              },
            },
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const [result] = await Order.aggregate<{
      rows: Array<{
        orderName: string;
        date: Date;
        category: string;
        price: number;
        qty: number;
        amount: number;
      }>;
      kpis: Array<{ totalRevenue: number; totalOrders: number }>;
      totalCount: Array<{ count: number }>;
    }>(pipeline).allowDiskUse(true);

    const totalCount = result?.totalCount?.[0]?.count ?? 0;

    return res.status(200).json({
      success: true,
      data: {
        rows: result?.rows ?? [],
        kpis: result?.kpis?.[0] ?? {
          totalRevenue: 0,
          totalOrders: 0,
        },
        totalCount,
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("GET ORDER HISTORY ERROR:", error);
    return sendError(
      res,
      500,
      "Unable to load order history right now. Please try again.",
    );
  }
}

// GET /api/orders
export async function getOrders(_req: Request, res: Response): Promise<Response> {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    console.error("GET ORDERS ERROR:", error);
    return sendError(
      res,
      500,
      "Unable to load orders right now. Please try again later.",
    );
  }
}

// GET /api/orders/:id
export async function getOrder(req: Request, res: Response): Promise<Response> {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return validationError(res, "Invalid order ID.");
    }

    const order = await Order.findById(id);
    if (!order) {
      return sendError(res, 404, "Order not found.");
    }

    return res.status(200).json({ success: true, data: order });
  } catch (error) {
    console.error("GET ORDER ERROR:", error);
    return sendError(
      res,
      500,
      "Unable to load the order right now. Please try again later.",
    );
  }
}

// PATCH /api/orders/:id/status
export async function updateOrderStatus(req: Request, res: Response): Promise<Response> {
  try {
    const { id } = req.params;
    const { status } = (req.body ?? {}) as Record<string, unknown>;

    if (!isValidObjectId(id)) {
      return validationError(res, "Invalid order ID.");
    }
    if (typeof status !== "string") {
      return validationError(res, "Order status must be a string.", "status");
    }
    if (!(ORDER_STATUSES as readonly string[]).includes(status)) {
      return validationError(
        res,
        `Invalid order status. Allowed values are: ${ORDER_STATUSES.join(", ")}.`,
        "status",
      );
    }

    const order = await Order.findOneAndUpdate(
      { _id: id, invoiceId: null },
      { status: status as OrderStatus },
      { new: true, runValidators: true },
    );

    if (!order) {
      if (await Order.exists({ _id: id })) {
        return sendError(
          res,
          409,
          "This order is already billed and cannot be changed.",
        );
      }
      return sendError(res, 404, "Order not found.");
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      data: order,
    });
  } catch (error) {
    console.error("UPDATE ORDER STATUS ERROR:", error);
    if (error instanceof mongoose.Error.ValidationError) {
      return sendError(res, 400, "Invalid order status.");
    }
    return sendError(
      res,
      500,
      "Unable to update order status right now. Please try again later.",
    );
  }
}

// DELETE /api/orders/:id
export async function deleteOrder(req: Request, res: Response): Promise<Response> {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return validationError(res, "Invalid order ID.");
    }

    const order = await Order.findOneAndDelete({ _id: id, invoiceId: null });
    if (!order) {
      if (await Order.exists({ _id: id })) {
        return sendError(
          res,
          409,
          "This order is already billed and cannot be deleted.",
        );
      }
      return sendError(res, 404, "Order not found.");
    }

    return res.status(200).json({
      success: true,
      message: "Order deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE ORDER ERROR:", error);
    return sendError(
      res,
      500,
      "Unable to delete the order right now. Please try again later.",
    );
  }
}
