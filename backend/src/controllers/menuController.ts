import mongoose from "mongoose";
import type { Request, Response } from "express";
import MenuItem from "../models/MenuItem.js";
import { ALLOWED_CATEGORIES, LIMITS } from "../config/constants.js";
import { getMongoErrorCode, sendError, validationError } from "../utils/errors.js";
import {
  isNonEmptyString,
  isValidImageUrl,
  isValidObjectId,
  isValidPrice,
} from "../utils/validation.js";

const MENU_PROJECTION = {
  name: 1,
  category: 1,
  price: 1,
  description: 1,
  image: 1,
  available: 1,
} as const;

interface MenuPayload {
  name?: string;
  category?: string;
  price?: number;
  description?: string;
  image?: string;
  available?: boolean;
}

function validateMenuPayload(
  rawBody: unknown,
  requireAll: boolean,
): { data: MenuPayload } | { message: string; field?: string } {
  const body = (rawBody ?? {}) as Record<string, unknown>;

  if (!requireAll && Object.keys(body).length === 0) {
    return { message: "At least one field is required to update the food item." };
  }

  const data: MenuPayload = {};

  if (requireAll || body.name !== undefined) {
    if (!isNonEmptyString(body.name)) {
      return {
        message: requireAll ? "Food name is required." : "Food name cannot be empty.",
        field: "name",
      };
    }
    const trimmed = body.name.trim();
    if (trimmed.length > LIMITS.MAX_NAME_LENGTH) {
      return {
        message: `Food name cannot exceed ${LIMITS.MAX_NAME_LENGTH} characters.`,
        field: "name",
      };
    }
    data.name = trimmed;
  }

  if (requireAll || body.category !== undefined) {
    if (!isNonEmptyString(body.category)) {
      return {
        message: requireAll
          ? "Food category is required."
          : "Category cannot be empty.",
        field: "category",
      };
    }
    const trimmed = body.category.trim();
    if (trimmed.length > LIMITS.MAX_CATEGORY_LENGTH) {
      return {
        message: `Category cannot exceed ${LIMITS.MAX_CATEGORY_LENGTH} characters.`,
        field: "category",
      };
    }
    if (!(ALLOWED_CATEGORIES as readonly string[]).includes(trimmed)) {
      return {
        message: `Invalid category. Allowed categories are: ${ALLOWED_CATEGORIES.join(", ")}.`,
        field: "category",
      };
    }
    data.category = trimmed;
  }

  if (requireAll || body.price !== undefined) {
    if (!isValidPrice(body.price)) {
      if (typeof body.price !== "number") {
        return { message: "Price must be a number. Example: 60.", field: "price" };
      }
      if (!Number.isFinite(body.price)) {
        return { message: "Price must be a valid number.", field: "price" };
      }
      if (body.price < 0) {
        return { message: "Price cannot be negative.", field: "price" };
      }
      return {
        message: `Price cannot exceed ₹${LIMITS.MAX_PRICE}.`,
        field: "price",
      };
    }
    data.price = body.price;
  }

  if (body.description !== undefined) {
    if (body.description === null && requireAll) {
      data.description = "";
    } else if (typeof body.description !== "string") {
      return { message: "Description must be a string.", field: "description" };
    } else if (body.description.length > LIMITS.MAX_DESCRIPTION_LENGTH) {
      return {
        message: `Description cannot exceed ${LIMITS.MAX_DESCRIPTION_LENGTH} characters.`,
        field: "description",
      };
    } else {
      data.description = body.description.trim();
    }
  } else if (requireAll) {
    data.description = "";
  }

  if (requireAll || body.image !== undefined) {
    if (!isValidImageUrl(body.image)) {
      return {
        message: "Image must be a valid HTTP/HTTPS URL or uploaded JPG/PNG/WebP/GIF image.",
        field: "image",
      };
    }
    data.image = typeof body.image === "string" ? body.image.trim() : "";
  }

  if (body.available !== undefined) {
    if (typeof body.available !== "boolean") {
      return { message: "Available must be true or false.", field: "available" };
    }
    data.available = body.available;
  } else if (requireAll) {
    data.available = true;
  }

  return { data };
}

// GET /api/menu
export async function getMenu(_req: Request, res: Response): Promise<Response> {
  try {
    const items = await MenuItem.find({ available: true }, MENU_PROJECTION)
      .sort({ category: 1, name: 1 })
      .lean();

    res.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate",
    );

    return res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  } catch (error) {
    console.error("GET MENU ERROR:", error);
    return sendError(
      res,
      500,
      "Unable to load the menu right now. Please try again later.",
    );
  }
}

// GET /api/menu/admin/all
export async function getAllMenu(_req: Request, res: Response): Promise<Response> {
  try {
    const items = await MenuItem.find({}, MENU_PROJECTION)
      .sort({ category: 1, name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  } catch (error) {
    console.error("GET ADMIN MENU ERROR:", error);
    return sendError(
      res,
      500,
      "Unable to load the admin menu right now. Please try again later.",
    );
  }
}

// POST /api/menu
export async function createItem(req: Request, res: Response): Promise<Response> {
  try {
    const parsed = validateMenuPayload(req.body, true);
    if ("message" in parsed) {
      return validationError(res, parsed.message, parsed.field);
    }

    const item = await MenuItem.create(parsed.data);
    return res.status(201).json({
      success: true,
      message: "Food item created successfully.",
      data: item,
    });
  } catch (error) {
    console.error("CREATE MENU ITEM ERROR:", error);
    if (getMongoErrorCode(error) === 11000) {
      return sendError(res, 409, "A food item with the same details already exists.");
    }
    if (error instanceof mongoose.Error.ValidationError) {
      return sendError(res, 400, "Invalid food item data. Please check all fields.");
    }
    return sendError(
      res,
      500,
      "Unable to create the food item right now. Please try again later.",
    );
  }
}

// PUT /api/menu/:id
export async function updateItem(req: Request, res: Response): Promise<Response> {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return validationError(res, "Invalid food item ID.");
    }

    const parsed = validateMenuPayload(req.body, false);
    if ("message" in parsed) {
      return validationError(res, parsed.message, parsed.field);
    }

    const item = await MenuItem.findByIdAndUpdate(id, parsed.data, {
      new: true,
      runValidators: true,
    });

    if (!item) {
      return sendError(res, 404, "Food item not found.");
    }

    return res.status(200).json({
      success: true,
      message: "Food item updated successfully.",
      data: item,
    });
  } catch (error) {
    console.error("UPDATE MENU ITEM ERROR:", error);
    if (getMongoErrorCode(error) === 11000) {
      return sendError(res, 409, "Another food item with the same details already exists.");
    }
    if (error instanceof mongoose.Error.ValidationError) {
      return sendError(res, 400, "Invalid food item data. Please check all fields.");
    }
    return sendError(
      res,
      500,
      "Unable to update the food item right now. Please try again later.",
    );
  }
}

// DELETE /api/menu/:id
export async function deleteItem(req: Request, res: Response): Promise<Response> {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return validationError(res, "Invalid food item ID.");
    }

    const item = await MenuItem.findByIdAndDelete(id);
    if (!item) {
      return sendError(res, 404, "Food item not found.");
    }

    return res.status(200).json({
      success: true,
      message: "Food item deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE MENU ITEM ERROR:", error);
    return sendError(
      res,
      500,
      "Unable to delete the food item right now. Please try again later.",
    );
  }
}
