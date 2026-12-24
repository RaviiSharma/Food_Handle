import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { Request, Response } from "express";
import Admin, { type IAdmin } from "../models/Admin.js";
import { LIMITS, USERNAME_PATTERN } from "../config/constants.js";
import { getJwtExpiresIn, getJwtSecret } from "../config/env.js";
import { getMongoErrorCode, sendError, validationError } from "../utils/errors.js";
import { normalizeUsername } from "../utils/validation.js";

// Precomputed dummy hash to equalize response time when a username does not exist
const DUMMY_PASSWORD_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEe.u6t9wN5tQ1t5r8jK7nE4h1uL6q2G1S2";

function createToken(admin: IAdmin): string {
  const options: SignOptions = {
    algorithm: "HS256",
    expiresIn: getJwtExpiresIn() as SignOptions["expiresIn"],
  };

  return jwt.sign(
    {
      id: admin._id.toString(),
      username: admin.username,
      role: admin.role || "admin",
    },
    getJwtSecret(),
    options,
  );
}

function safeAdmin(admin: IAdmin) {
  return {
    id: admin._id,
    username: admin.username,
    role: admin.role || "admin",
  };
}

function handleJwtConfigError(error: unknown, res: Response, fallbackMessage: string): Response {
  if (error instanceof Error && error.message.includes("JWT_SECRET")) {
    return sendError(res, 500, "Server authentication configuration is incomplete.");
  }
  return sendError(res, 500, fallbackMessage);
}

// GET /api/auth/setup-status
export async function getSetupStatus(_req: Request, res: Response): Promise<Response> {
  try {
    const adminExists = await Admin.exists({});
    return res.status(200).json({
      success: true,
      setupRequired: !adminExists,
    });
  } catch (error) {
    console.error("GET SETUP STATUS ERROR:", error);
    return sendError(res, 500, "Unable to check admin setup status.");
  }
}

// POST /api/auth/setup
export async function setupAdmin(req: Request, res: Response): Promise<Response> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const username = normalizeUsername(body.username);
    const password = typeof body.password === "string" ? body.password : "";
    const confirmPassword =
      typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    if (!username) {
      return validationError(res, "Username is required.", "username");
    }
    if (
      username.length < LIMITS.MIN_USERNAME_LENGTH ||
      username.length > LIMITS.MAX_USERNAME_LENGTH
    ) {
      return validationError(
        res,
        `Username must be between ${LIMITS.MIN_USERNAME_LENGTH} and ${LIMITS.MAX_USERNAME_LENGTH} characters.`,
        "username",
      );
    }
    if (!USERNAME_PATTERN.test(username)) {
      return validationError(
        res,
        "Username can contain only letters, numbers, dot, underscore and hyphen.",
        "username",
      );
    }

    if (!password) {
      return validationError(res, "Password is required.", "password");
    }
    if (password.length < LIMITS.MIN_PASSWORD_LENGTH) {
      return validationError(
        res,
        `Password must be at least ${LIMITS.MIN_PASSWORD_LENGTH} characters.`,
        "password",
      );
    }
    if (password.length > LIMITS.MAX_PASSWORD_LENGTH) {
      return validationError(
        res,
        `Password cannot exceed ${LIMITS.MAX_PASSWORD_LENGTH} characters.`,
        "password",
      );
    }
    if (password !== confirmPassword) {
      return validationError(res, "Passwords do not match.", "confirmPassword");
    }

    const existingAdmin = await Admin.findOne({}).select("_id").lean();
    if (existingAdmin) {
      return sendError(
        res,
        403,
        "Admin setup has already been completed. Please login.",
        { setupRequired: false },
      );
    }

    const usernameExists = await Admin.findOne({ username }).select("_id").lean();
    if (usernameExists) {
      return sendError(res, 409, "This username is already in use.", {
        field: "username",
      });
    }

    // Fail fast if JWT secret is misconfigured before writing to MongoDB
    getJwtSecret();

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await Admin.create({
      username,
      passwordHash,
      setupKey: "primary-admin",
      role: "admin",
    });

    const token = createToken(admin);
    return res.status(201).json({
      success: true,
      message: "Admin account created successfully.",
      token,
      admin: safeAdmin(admin),
    });
  } catch (error) {
    console.error("ADMIN SETUP ERROR:", error);

    if (getMongoErrorCode(error) === 11000) {
      return sendError(
        res,
        409,
        "Admin setup has already been completed. Please login.",
        { setupRequired: false },
      );
    }
    return handleJwtConfigError(
      error,
      res,
      "Unable to create admin account. Please try again.",
    );
  }
}

// POST /api/auth/login
export async function loginAdmin(req: Request, res: Response): Promise<Response> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const username = normalizeUsername(body.username);
    const password = typeof body.password === "string" ? body.password : "";

    if (!username || !password) {
      return sendError(res, 400, "Username and password are required.");
    }

    if (password.length > LIMITS.MAX_PASSWORD_LENGTH) {
      return sendError(res, 401, "Invalid username or password.");
    }

    const admin = await Admin.findOne({ username }).select("+passwordHash");
    const passwordMatches = await bcrypt.compare(
      password,
      admin?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    if (!admin || !passwordMatches) {
      return sendError(res, 401, "Invalid username or password.");
    }

    const token = createToken(admin);
    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      admin: safeAdmin(admin),
    });
  } catch (error) {
    console.error("ADMIN LOGIN ERROR:", error);
    return handleJwtConfigError(
      error,
      res,
      "Unable to login right now. Please try again.",
    );
  }
}

export async function seedAdmin(): Promise<void> {
  try {
    const adminExists = await Admin.exists({});
    if (adminExists) {
      console.log("Admin account already configured.");
    } else {
      console.log("No admin account found. Complete setup at /admin/setup");
    }
  } catch (error) {
    console.error("Admin setup status check failed:", (error as Error).message);
  }
}
