import { createHash, randomBytes } from "node:crypto";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import MenuItem from "../models/MenuItem.js";


// ======================================================
// CONSTANTS
// ======================================================

const MAX_QUANTITY = 50;
const MAX_CART_ITEMS = 50;
const MIN_TABLE_NUMBER = 1;
const MAX_TABLE_NUMBER = 10;

const ALLOWED_STATUSES = [
  "new",
  "accepted",
  "preparing",
  "ready",
  "completed",
  "cancelled",
];


// ======================================================
// HELPERS
// ======================================================

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function validationError(res, message, field = null) {
  return res.status(400).json({
    success: false,
    message,
    ...(field && { field }),
  });
}

function hashTrackingToken(token) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePositiveInteger(value, name, defaultValue, maximum) {
  if (value === undefined) {
    return { value: defaultValue };
  }

  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value)
  ) {
    return { error: `${name} must be a positive whole number.` };
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed > maximum) {
    return { error: `${name} cannot exceed ${maximum}.` };
  }

  return { value: parsed };
}

function parsePrice(value, name) {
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

function parseIstDate(value, endOfDay = false) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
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

  const istMidnight = calendarDate.getTime() - 330 * 60 * 1000;

  return new Date(
    istMidnight + (endOfDay ? 24 * 60 * 60 * 1000 - 1 : 0),
  );
}


// ======================================================
// CREATE ORDER
// POST /api/orders
// ======================================================

export async function createOrder(req, res) {
  try {
    const {
      tableNumber,
      items,
    } = req.body || {};


    // ==================================================
    // TABLE NUMBER
    // ==================================================

    // Optional: the checkout page sends null when it is left empty
    const hasTable =
      tableNumber !== undefined &&
      tableNumber !== null &&
      tableNumber !== "";


    // Strict number validation
    if (hasTable && typeof tableNumber !== "number") {
      return validationError(
        res,
        "Table number must be a number.",
        "tableNumber"
      );
    }


    if (hasTable && !Number.isInteger(tableNumber)) {
      return validationError(
        res,
        "Table number must be a whole number.",
        "tableNumber"
      );
    }


    if (
      hasTable &&
      (tableNumber < MIN_TABLE_NUMBER ||
        tableNumber > MAX_TABLE_NUMBER)
    ) {
      return validationError(
        res,
        `Table number must be between ${MIN_TABLE_NUMBER} and ${MAX_TABLE_NUMBER}.`,
        "tableNumber"
      );
    }


    // ==================================================
    // ITEMS
    // ==================================================

    if (!Array.isArray(items)) {
      return validationError(
        res,
        "Order items must be an array.",
        "items"
      );
    }


    if (items.length === 0) {
      return validationError(
        res,
        "Your cart is empty.",
        "items"
      );
    }


    if (items.length > MAX_CART_ITEMS) {
      return validationError(
        res,
        `You can order a maximum of ${MAX_CART_ITEMS} different items.`,
        "items"
      );
    }


    // ==================================================
    // VALIDATE EACH ITEM
    // ==================================================

    const menuItemIds = new Set();


    for (const item of items) {

      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item)
      ) {
        return validationError(
          res,
          "Invalid item found in your cart.",
          "items"
        );
      }


      // ----------------------------------------------
      // MENU ITEM ID
      // ----------------------------------------------

      if (!item.menuItem) {
        return validationError(
          res,
          "Menu item ID is required.",
          "menuItem"
        );
      }


      if (!isValidObjectId(item.menuItem)) {
        return validationError(
          res,
          "Invalid menu item ID.",
          "menuItem"
        );
      }


      // ----------------------------------------------
      // DUPLICATE ITEM
      // ----------------------------------------------

      const id = String(item.menuItem);

      if (menuItemIds.has(id)) {
        return validationError(
          res,
          "Duplicate item found in your cart.",
          "items"
        );
      }

      menuItemIds.add(id);


      // ----------------------------------------------
      // QUANTITY
      // ----------------------------------------------

      if (typeof item.quantity !== "number") {
        return validationError(
          res,
          "Quantity must be a number.",
          "quantity"
        );
      }


      if (!Number.isInteger(item.quantity)) {
        return validationError(
          res,
          "Quantity must be a whole number.",
          "quantity"
        );
      }


      if (
        item.quantity < 1 ||
        item.quantity > MAX_QUANTITY
      ) {
        return validationError(
          res,
          `Quantity must be between 1 and ${MAX_QUANTITY}.`,
          "quantity"
        );
      }
    }


    // ==================================================
    // FETCH REAL MENU ITEMS
    // ==================================================

    const dbItems = await MenuItem.find({
      _id: {
        $in: [...menuItemIds],
      },
      available: true,
    });


    const menuMap = new Map(
      dbItems.map((item) => [
        String(item._id),
        item,
      ])
    );


    // ==================================================
    // NORMALIZE ORDER
    // ==================================================

    const normalizedItems = [];


    for (const input of items) {

      const dbItem = menuMap.get(
        String(input.menuItem)
      );


      if (!dbItem) {
        return validationError(
          res,
          "One or more selected food items are no longer available."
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


    // ==================================================
    // TOTAL
    // ==================================================

    const totalAmount =
      normalizedItems.reduce(
        (sum, item) =>
          sum +
          item.price *
            item.quantity,
        0
      );


    if (
      !Number.isFinite(totalAmount) ||
      totalAmount < 0
    ) {
      return validationError(
        res,
        "Unable to calculate order total."
      );
    }


    // ==================================================
    // CREATE ORDER
    // ==================================================

    const trackingToken = randomBytes(32).toString("hex");

    const order = await Order.create({
      tableNumber: hasTable ? tableNumber : null,
      items: normalizedItems,
      totalAmount,
      trackingTokenHash: hashTrackingToken(trackingToken),
    });

    const orderData = order.toObject();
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


    if (
      error instanceof mongoose.Error.ValidationError
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid order data. Please check your order details.",
      });
    }


    return res.status(500).json({
      success: false,
      message:
        "Unable to place your order right now. Please try again later.",
    });
  }
}


// ======================================================
// GET CUSTOMER ORDER STATUS
// GET /api/orders/track
// ======================================================

export async function getTrackedOrder(req, res) {
  try {
    const trackingToken = req.get("X-Order-Tracking-Token");

    if (
      typeof trackingToken !== "string" ||
      !/^[a-f0-9]{64}$/i.test(trackingToken)
    ) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const order = await Order.findOne({
      trackingTokenHash: hashTrackingToken(trackingToken),
    })
      .select("status tableNumber createdAt updatedAt")
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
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

    return res.status(500).json({
      success: false,
      message: "Unable to load order status right now. Please try again.",
    });
  }
}


// ======================================================
// GET COMPLETED ORDER HISTORY
// GET /api/orders/history
// ======================================================

export async function getOrderHistory(req, res) {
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

    if (cleanSearch.length > 100) {
      return validationError(res, "Search cannot exceed 100 characters.");
    }

    const cleanCategory = (category || "").trim();

    if (cleanCategory.length > 50) {
      return validationError(res, "Category cannot exceed 50 characters.");
    }

    const minPriceResult = parsePrice(rawMinPrice, "Minimum price");
    const maxPriceResult = parsePrice(rawMaxPrice, "Maximum price");
    const pageResult = parsePositiveInteger(rawPage, "Page", 1, 1000000);
    const limitResult = parsePositiveInteger(rawLimit, "Limit", 20, 20);

    for (const result of [
      minPriceResult,
      maxPriceResult,
      pageResult,
      limitResult,
    ]) {
      if (result.error) {
        return validationError(res, result.error);
      }
    }

    if (
      minPriceResult.value !== undefined &&
      maxPriceResult.value !== undefined &&
      minPriceResult.value > maxPriceResult.value
    ) {
      return validationError(
        res,
        "Minimum price cannot be greater than maximum price.",
      );
    }

    const validSorts = {
      newest: { createdAt: -1, _id: -1 },
      oldest: { createdAt: 1, _id: 1 },
      name_asc: { orderName: 1, createdAt: -1, _id: -1 },
      name_desc: { orderName: -1, createdAt: -1, _id: -1 },
      price_asc: { "items.price": 1, createdAt: -1, _id: -1 },
      price_desc: { "items.price": -1, createdAt: -1, _id: -1 },
    };

    if (!Object.prototype.hasOwnProperty.call(validSorts, sort)) {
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
      return validationError(res, "From date must be a valid date in YYYY-MM-DD format.");
    }

    if (toDate && !to) {
      return validationError(res, "To date must be a valid date in YYYY-MM-DD format.");
    }

    if (from && to && from > to) {
      return validationError(res, "From date cannot be after to date.");
    }

    const itemFilters = {};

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

    if (minPriceResult.value !== undefined || maxPriceResult.value !== undefined) {
      itemFilters["items.price"] = {};

      if (minPriceResult.value !== undefined) {
        itemFilters["items.price"].$gte = minPriceResult.value;
      }

      if (maxPriceResult.value !== undefined) {
        itemFilters["items.price"].$lte = maxPriceResult.value;
      }
    }

    if (from || to) {
      itemFilters.createdAt = {};

      if (from) {
        itemFilters.createdAt.$gte = from;
      }

      if (to) {
        itemFilters.createdAt.$lte = to;
      }
    }

    const rowsPipeline = [
      { $sort: validSorts[sort] },
      ...(exportAll
        ? []
        : [
            { $skip: (pageResult.value - 1) * limitResult.value },
            { $limit: limitResult.value },
          ]),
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

    const pipeline = [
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
            $ifNull: [
              "$items.name",
              { $arrayElemAt: ["$menuItemData.name", 0] },
            ],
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
      ...(Object.keys(itemFilters).length
        ? [{ $match: itemFilters }]
        : []),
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

    const [result] = await Order.aggregate(pipeline).allowDiskUse(true);
    const totalCount = result?.totalCount?.[0]?.count || 0;

    return res.status(200).json({
      success: true,
      data: {
        rows: result?.rows || [],
        kpis: result?.kpis?.[0] || {
          totalRevenue: 0,
          totalOrders: 0,
        },
        totalCount,
        page: pageResult.value,
        limit: limitResult.value,
        totalPages: Math.ceil(totalCount / limitResult.value),
      },
    });
  } catch (error) {
    console.error("GET ORDER HISTORY ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load order history right now. Please try again.",
    });
  }
}


// ======================================================
// GET ALL ORDERS
// GET /api/orders
// ======================================================

export async function getOrders(req, res) {
  try {

    const orders = await Order.find()
      .sort({
        createdAt: -1,
      });


    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });

  } catch (error) {
    console.error("GET ORDERS ERROR:", error);

    return res.status(500).json({
      success: false,
      message:
        "Unable to load orders right now. Please try again later.",
    });
  }
}


// ======================================================
// GET SINGLE ORDER
// GET /api/orders/:id
// ======================================================

export async function getOrder(req, res) {
  try {

    const { id } = req.params;


    if (!isValidObjectId(id)) {
      return validationError(
        res,
        "Invalid order ID."
      );
    }


    const order =
      await Order.findById(id);


    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }


    return res.status(200).json({
      success: true,
      data: order,
    });

  } catch (error) {
    console.error("GET ORDER ERROR:", error);

    return res.status(500).json({
      success: false,
      message:
        "Unable to load the order right now. Please try again later.",
    });
  }
}


// ======================================================
// UPDATE ORDER STATUS
// PATCH /api/orders/:id/status
// ======================================================

export async function updateOrderStatus(req, res) {
  try {

    const { id } = req.params;
    const { status } = req.body || {};


    // ----------------------------------------------
    // ID
    // ----------------------------------------------

    if (!isValidObjectId(id)) {
      return validationError(
        res,
        "Invalid order ID."
      );
    }


    // ----------------------------------------------
    // STATUS TYPE
    // ----------------------------------------------

    if (typeof status !== "string") {
      return validationError(
        res,
        "Order status must be a string.",
        "status"
      );
    }


    // ----------------------------------------------
    // STATUS VALUE
    // ----------------------------------------------

    if (!ALLOWED_STATUSES.includes(status)) {
      return validationError(
        res,
        `Invalid order status. Allowed values are: ${ALLOWED_STATUSES.join(", ")}.`,
        "status"
      );
    }


    // ----------------------------------------------
    // UPDATE
    // ----------------------------------------------

    const order =
      await Order.findOneAndUpdate(
        // billed orders are locked
        { _id: id, invoiceId: null },
        {
          status,
        },
        {
          new: true,
          runValidators: true,
        }
      );


    if (!order) {
      if (await Order.exists({ _id: id })) {
        return res.status(409).json({
          success: false,
          message: "This order is already billed and cannot be changed.",
        });
      }

      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }


    return res.status(200).json({
      success: true,
      message:
        "Order status updated successfully.",
      data: order,
    });

  } catch (error) {
    console.error(
      "UPDATE ORDER STATUS ERROR:",
      error
    );


    if (
      error instanceof mongoose.Error.ValidationError
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid order status.",
      });
    }


    return res.status(500).json({
      success: false,
      message:
        "Unable to update order status right now. Please try again later.",
    });
  }
}


// ======================================================
// DELETE ORDER
// DELETE /api/orders/:id
// ======================================================

export async function deleteOrder(req, res) {
  try {

    const { id } = req.params;


    if (!isValidObjectId(id)) {
      return validationError(
        res,
        "Invalid order ID."
      );
    }


    const order =
      await Order.findOneAndDelete({ _id: id, invoiceId: null });


    if (!order) {
      if (await Order.exists({ _id: id })) {
        return res.status(409).json({
          success: false,
          message: "This order is already billed and cannot be deleted.",
        });
      }

      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }


    return res.status(200).json({
      success: true,
      message: "Order deleted successfully.",
    });

  } catch (error) {
    console.error("DELETE ORDER ERROR:", error);

    return res.status(500).json({
      success: false,
      message:
        "Unable to delete the order right now. Please try again later.",
    });
  }
}